const express = require("express")
const cors = require("cors")
const http = require("http")
const { WebSocketServer } = require("ws")
const path = require("path")

const generateReport = require("./reportGenerator")
const sendReportEmail = require("./mailer")

// ========================
// EXPRESS + HTTP SERVER
// ========================

const app = express()
const server = http.createServer(app)

app.use(cors())
app.use(express.json())

// Serve frontend static files
app.use(express.static(path.join(__dirname, "..", "frontend")))

// ========================
// STATE
// ========================

let currentMode = "software"    // "hardware" or "software"
let espConnected = false
let espSocket = null
let browserSockets = []

// ========================
// REST API ENDPOINTS
// ========================

// Get hardware status
app.get("/api/hardware-status", (req, res) => {
  res.json({
    connected: espConnected,
    mode: currentMode
  })
})

// Set mode
app.post("/api/mode", (req, res) => {
  const { mode } = req.body

  if (mode === "hardware" || mode === "software") {
    currentMode = mode
    console.log(`[MODE] Switched to: ${mode}`)

    // Notify all browser clients
    browserSockets.forEach(ws => {
      if (ws.readyState === 1) {
        ws.send(JSON.stringify({
          type: "MODE_CHANGE",
          mode: currentMode,
          espConnected
        }))
      }
    })

    res.json({ success: true, mode: currentMode })
  } else {
    res.status(400).json({ error: "Invalid mode. Use 'hardware' or 'software'." })
  }
})

// Submit session and send report
app.post("/submit-session", async (req, res) => {
  try {
    const sessionData = {
      ...req.body,
      inputMode: currentMode,
      hardwareConnected: espConnected,
      sessionDate: new Date().toISOString()
    }

    const reportHTML = generateReport(sessionData)

    const recipientEmail = req.body.email || "karthikeyant1885@gmail.com"

    await sendReportEmail(recipientEmail, reportHTML, sessionData)

    console.log(`[REPORT] Sent to ${recipientEmail}`)

    res.json({ report: reportHTML, success: true })
  } catch (err) {
    console.error("[REPORT ERROR]", err.message)
    res.status(500).json({ error: "Failed to generate/send report", details: err.message })
  }
})

// ========================
// WEBSOCKET SERVER (BRIDGE)
// ========================
// 
// This bridges ESP32 ↔ Browser clients
// ESP32 sends "BEND" → server forwards to browser clients
// Browser clients also get status updates
//

const wss = new WebSocketServer({ server })

wss.on("connection", (ws, req) => {
  const ip = req.socket.remoteAddress
  console.log(`[WS] New connection from ${ip}`)

  ws.isAlive = true
  ws.clientType = "browser" // default

  ws.on("message", (data) => {
    const msg = data.toString().trim()

    // ESP32 identification
    if (msg === "CONNECTED" || msg === "BEND" || msg === "PONG_ESP") {

      if (ws.clientType !== "esp") {
        ws.clientType = "esp"
        espSocket = ws
        espConnected = true
        console.log("[ESP32] Glove connected!")

        // Remove from browser list if it was there
        browserSockets = browserSockets.filter(s => s !== ws)

        // Notify browsers
        broadcastToBrowsers({
          type: "ESP_STATUS",
          connected: true
        })
      }

      // Forward BEND to all browser clients
      if (msg === "BEND") {
        console.log("[ESP32] Bend detected — forwarding to browsers")
        broadcastToBrowsers({
          type: "BEND"
        })
      }

    } else if (msg === "REGISTER_BROWSER") {
      ws.clientType = "browser"
      if (!browserSockets.includes(ws)) {
        browserSockets.push(ws)
      }
      console.log(`[BROWSER] Client registered (total: ${browserSockets.length})`)

      // Send current status
      ws.send(JSON.stringify({
        type: "INIT_STATUS",
        mode: currentMode,
        espConnected
      }))

    } else if (msg === "PING") {
      ws.send("PONG")
    }
  })

  ws.on("close", () => {
    if (ws.clientType === "esp") {
      espConnected = false
      espSocket = null
      console.log("[ESP32] Glove disconnected")

      broadcastToBrowsers({
        type: "ESP_STATUS",
        connected: false
      })
    } else {
      browserSockets = browserSockets.filter(s => s !== ws)
      console.log(`[BROWSER] Client disconnected (remaining: ${browserSockets.length})`)
    }
  })

  ws.on("error", (err) => {
    console.error("[WS ERROR]", err.message)
  })
})

function broadcastToBrowsers(obj) {
  const msg = JSON.stringify(obj)
  browserSockets.forEach(ws => {
    if (ws.readyState === 1) {
      ws.send(msg)
    }
  })
}

// Heartbeat — clean up dead connections
setInterval(() => {
  wss.clients.forEach(ws => {
    if (!ws.isAlive) {
      ws.terminate()
      return
    }
    ws.isAlive = false
    ws.ping()
  })
}, 30000)

wss.on("connection", (ws) => {
  ws.isAlive = true
  ws.on("pong", () => { ws.isAlive = true })
})

// ========================
// START SERVER
// ========================

const PORT = 5000

server.listen(PORT, () => {
  console.log()
  console.log("╔══════════════════════════════════════════╗")
  console.log("║  Behavioral Screening Server — Running   ║")
  console.log(`║  HTTP  → http://localhost:${PORT}            ║`)
  console.log(`║  WS    → ws://localhost:${PORT}              ║`)
  console.log("║  Mode  → " + currentMode.padEnd(30) + " ║")
  console.log("╚══════════════════════════════════════════╝")
  console.log()
})