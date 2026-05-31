# ESP32 Flex Sensor Glove — Wiring Guide

## Components Required

| Component | Quantity | Notes |
|-----------|----------|-------|
| ESP32 DevKit V1 | 1 | Any ESP32 board with ADC |
| Flex Sensor (2.2") | 1 | Spectra Symbol or similar |
| 10kΩ Resistor | 1 | For voltage divider |
| Jumper Wires | 4 | Male-to-male |
| Breadboard | 1 | Optional, for prototyping |
| Glove | 1 | Any fabric glove |

## Wiring Diagram

```
                    3.3V
                     │
                     │
               ┌─────┤
               │     │
          FLEX SENSOR │
               │     │
               └──┬──┘
                  │
                  ├──────── GPIO 34 (ADC Input)
                  │
              ┌───┤
              │   │
          10kΩ RESISTOR
              │   │
              └───┤
                  │
                 GND
```

## Pin Connections

| ESP32 Pin | Connection | Description |
|-----------|------------|-------------|
| **3.3V** | Flex Sensor (Pin 1) | Power supply to sensor |
| **GPIO 34** | Junction of Flex + Resistor | Analog reading point |
| **GND** | 10kΩ Resistor (other end) | Ground reference |
| **GPIO 2** | Built-in LED | Bend indicator (built-in, no wiring needed) |

## How It Works

1. The flex sensor and 10kΩ resistor form a **voltage divider**
2. When the flex sensor is **straight** → high resistance → analog reading ~3500-4095
3. When the flex sensor is **bent** → lower resistance → analog reading drops below ~2000
4. The ESP32 reads this analog value on GPIO 34
5. When the value drops below the threshold (2000), a `"BEND"` message is sent via WebSocket

## Assembly on Glove

1. Attach the flex sensor along the **index finger** or **middle finger** of the glove using tape or stitching
2. Route wires along the back of the hand to the wrist area
3. Mount the ESP32 on the **wrist/forearm** using a velcro strap
4. Connect the breadboard circuit or solder directly

## Calibration

The bend threshold is set to `2000` in the firmware. To calibrate:

1. Upload the firmware and open Serial Monitor (115200 baud)
2. Keep hand **flat** — note the analog reading (should be ~3500+)
3. **Bend** your finger fully — note the analog reading (should be ~1000-1500)
4. Set `BEND_THRESHOLD` to a value between the two readings
5. Re-upload firmware

## Troubleshooting

| Issue | Solution |
|-------|----------|
| No readings | Check 3.3V and GND connections |
| Always triggering | Increase `BEND_THRESHOLD` value |
| Never triggering | Decrease `BEND_THRESHOLD` value |
| Erratic readings | Add a 100nF capacitor between GPIO 34 and GND |
| WiFi not visible | Ensure ESP32 is powered and firmware uploaded |
