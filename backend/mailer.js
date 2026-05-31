const nodemailer = require("nodemailer")

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: "autismscreening18@gmail.com",
    pass: "gopbgvpbccmmihht"
  }
})

async function sendReportEmail(toEmail, reportHTML, sessionData) {

  const childName = sessionData?.name || "Patient"
  const dateStr = new Date().toLocaleDateString("en-US", {
    year: "numeric", month: "short", day: "numeric"
  })

  const inputMode = sessionData?.inputMode || "software"
  const risk = getRiskLevel(sessionData?.accuracy)

  // Build subject line
  let subject = `🧠 NeuroScreen Report — ${childName} — ${dateStr}`

  if (inputMode === "software") {
    subject += " [Software Mode]"
  }

  // Build plain text fallback
  const plainText = [
    `NeuroScreen — Behavioral Screening Report`,
    ``,
    `Child: ${childName}`,
    `Date: ${dateStr}`,
    `Mode: ${inputMode === "hardware" ? "Hardware Glove" : "Software Only"}`,
    ``,
    `Performance Summary:`,
    `  Total Shots: ${sessionData?.shots || 0}`,
    `  Correct Hits: ${sessionData?.hits || 0}`,
    `  Accuracy: ${sessionData?.accuracy || 0}%`,
    `  Risk Level: ${risk}`,
    ``,
    `Please view the HTML version of this email for the full formatted report.`,
    ``,
    `---`,
    `NeuroScreen — Behavioral Screening System`,
    `This is an automated report. Do not reply.`
  ].join("\n")

  const mailOptions = {
    from: {
      name: "NeuroScreen Reports",
      address: "autismscreening18@gmail.com"
    },
    to: toEmail,
    subject: subject,
    text: plainText,
    html: reportHTML
  }

  // Retry logic (up to 3 attempts)
  let lastError = null

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const info = await transporter.sendMail(mailOptions)
      console.log(`[MAIL] Sent successfully to ${toEmail} (attempt ${attempt})`)
      return info
    } catch (err) {
      lastError = err
      console.error(`[MAIL] Attempt ${attempt} failed:`, err.message)

      if (attempt < 3) {
        await new Promise(r => setTimeout(r, 1000 * attempt))
      }
    }
  }

  throw lastError
}

function getRiskLevel(accuracy) {
  const acc = parseFloat(accuracy) || 0
  if (acc < 40) return "High"
  if (acc < 70) return "Moderate"
  return "Low"
}

module.exports = sendReportEmail