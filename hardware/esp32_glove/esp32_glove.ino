/*
 * ================================================
 * BEHAVIORAL SCREENING — ESP32 FLEX SENSOR GLOVE
 * ================================================
 * 
 * This firmware connects the ESP32 to your WiFi
 * network and then connects as a WebSocket CLIENT
 * to the backend server running on your PC.
 * 
 * When the flex sensor detects a hand bend, it
 * sends a "BEND" message to the backend server,
 * which forwards it to the browser game.
 * 
 * WIRING:
 *   Flex Sensor → Voltage Divider → GPIO 34 (ADC)
 *   LED Indicator → GPIO 2 (built-in LED)
 * 
 * LIBRARIES REQUIRED (install via Library Manager):
 *   - WiFi (built-in)
 *   - WebSockets by Markus Sattler
 *     (Search "WebSockets" in Library Manager)
 */

#include <WiFi.h>
#include <WebSocketsClient.h>

// ========================
// CONFIGURATION — CHANGE THESE!
// ========================

// Your WiFi network credentials (same network as your PC)
const char* WIFI_SSID     = "YOUR_WIFI_NAME";     // <-- Change this!
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";  // <-- Change this!

// Your PC's IP address running the backend server
// Find it by running 'ipconfig' in PowerShell and look for IPv4 Address
const char* SERVER_IP   = "192.168.1.100";  // <-- Change this!
const int   SERVER_PORT = 5000;

// Flex sensor settings
const int FLEX_PIN        = 34;     // Analog input pin
const int LED_PIN         = 2;      // Built-in LED
const int BEND_THRESHOLD  = 2000;   // Below this = bent (calibrate!)
const int DEBOUNCE_MS     = 300;    // Min ms between triggers

// ========================
// GLOBALS
// ========================

WebSocketsClient webSocket;

unsigned long lastBendTime = 0;
bool wasBent = false;
bool serverConnected = false;

// ========================
// WEBSOCKET EVENTS
// ========================

void webSocketEvent(WStype_t type, uint8_t * payload, size_t length) {
  
  switch(type) {
    
    case WStype_DISCONNECTED:
      Serial.println("[WS] Disconnected from server");
      serverConnected = false;
      digitalWrite(LED_PIN, LOW);
      break;
    
    case WStype_CONNECTED:
      Serial.println("[WS] Connected to backend server!");
      serverConnected = true;
      
      // Identify ourselves as ESP32
      webSocket.sendTXT("CONNECTED");
      
      // Solid LED = connected
      digitalWrite(LED_PIN, HIGH);
      break;
    
    case WStype_TEXT:
      Serial.printf("[WS] Received: %s\n", payload);
      
      // Respond to PING with PONG
      if (strcmp((char*)payload, "PING") == 0) {
        webSocket.sendTXT("PONG_ESP");
      }
      break;
    
    case WStype_PING:
      // Auto-handled by library
      break;
    
    case WStype_PONG:
      break;
  }
}

// ========================
// SETUP
// ========================

void setup() {
  
  Serial.begin(115200);
  delay(500);
  
  Serial.println();
  Serial.println("========================================");
  Serial.println(" Behavioral Screening — Flex Glove v2.0");
  Serial.println("========================================");
  
  // Configure pins
  pinMode(FLEX_PIN, INPUT);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);
  
  // ---- Connect to WiFi ----
  Serial.printf("[WiFi] Connecting to: %s", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
    attempts++;
    
    if (attempts > 30) {  // 15 second timeout
      Serial.println("\n[WiFi] FAILED to connect! Check SSID and password.");
      Serial.println("[WiFi] Restarting in 5 seconds...");
      delay(5000);
      ESP.restart();
    }
  }
  
  Serial.println(" OK!");
  Serial.print("[WiFi] IP Address: ");
  Serial.println(WiFi.localIP());
  
  // ---- Connect WebSocket to backend server ----
  Serial.printf("[WS] Connecting to server: %s:%d\n", SERVER_IP, SERVER_PORT);
  
  webSocket.begin(SERVER_IP, SERVER_PORT, "/");
  webSocket.onEvent(webSocketEvent);
  webSocket.setReconnectInterval(3000);  // Auto-reconnect every 3s
  
  // Ready indicator — blink LED 3 times
  for (int i = 0; i < 3; i++) {
    digitalWrite(LED_PIN, HIGH);
    delay(150);
    digitalWrite(LED_PIN, LOW);
    delay(150);
  }
  
  Serial.println("[READY] Glove initialized. Waiting for server connection...");
  Serial.println();
}

// ========================
// MAIN LOOP
// ========================

void loop() {
  
  // Handle WebSocket communication
  webSocket.loop();
  
  // Read flex sensor
  int flexValue = analogRead(FLEX_PIN);
  
  unsigned long now = millis();
  
  // Check for bend
  bool isBent = (flexValue < BEND_THRESHOLD);
  
  if (isBent && !wasBent && (now - lastBendTime > DEBOUNCE_MS)) {
    
    lastBendTime = now;
    
    Serial.printf("[BEND] Detected! Flex: %d | Connected: %s\n", 
                  flexValue, serverConnected ? "YES" : "NO");
    
    if (serverConnected) {
      // Send BEND to backend server
      webSocket.sendTXT("BEND");
      
      // Quick LED flash
      digitalWrite(LED_PIN, LOW);
      delay(50);
      digitalWrite(LED_PIN, HIGH);
    }
  }
  
  wasBent = isBent;
  
  // Print flex value every 2 seconds for debugging
  static unsigned long lastPrint = 0;
  if (now - lastPrint > 2000) {
    lastPrint = now;
    Serial.printf("[DEBUG] Flex: %d | Bent: %s | Server: %s\n", 
                  flexValue, 
                  isBent ? "YES" : "NO",
                  serverConnected ? "CONNECTED" : "DISCONNECTED");
  }
  
  delay(20);
}
