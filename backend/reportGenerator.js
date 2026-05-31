function generateReport(data) {

  const name = data.name || "Unknown"
  const age = data.age || "-"
  const gender = data.gender || "-"
  const email = data.email || "-"

  const shots = data.shots || 0
  const hits = data.hits || 0
  const accuracy = parseFloat(data.accuracy) || 0

  const misses = shots - hits

  const inputMode = data.inputMode || "software"
  const hardwareConnected = data.hardwareConnected || false
  const sessionDate = data.sessionDate ? new Date(data.sessionDate) : new Date()

  const dateStr = sessionDate.toLocaleDateString("en-US", {
    weekday: "long", year: "numeric", month: "long", day: "numeric"
  })
  const timeStr = sessionDate.toLocaleTimeString("en-US", {
    hour: "2-digit", minute: "2-digit"
  })

  // Risk assessment
  let risk = "Low"
  let riskColor = "#10b981"
  let riskBg = "#ecfdf5"

  if (accuracy < 40) {
    risk = "High"
    riskColor = "#ef4444"
    riskBg = "#fef2f2"
  } else if (accuracy < 70) {
    risk = "Moderate"
    riskColor = "#f59e0b"
    riskBg = "#fffbeb"
  }

  // Behavioral summary
  let summary = ""
  let recommendations = ""

  if (risk === "Low") {
    summary = "The child demonstrated strong response timing, consistent visual attention, and good motor coordination during the interactive screening session. Performance metrics indicate age-appropriate behavioral responses."
    recommendations = `
      <li>Continue regular developmental check-ups as scheduled</li>
      <li>Encourage interactive play activities that promote hand-eye coordination</li>
      <li>Re-screen in 6 months for continued monitoring</li>
    `
  } else if (risk === "Moderate") {
    summary = "The child showed moderate response accuracy with some inconsistency in reaction timing. While not necessarily indicative of a developmental concern, the variability in attention and motor response warrants additional observation."
    recommendations = `
      <li>Schedule a follow-up screening session within 2-3 months</li>
      <li>Monitor attention patterns during daily activities and play</li>
      <li>Consider consulting with a pediatric developmental specialist if patterns persist</li>
      <li>Engage in structured activities that reinforce focus and reaction skills</li>
    `
  } else {
    summary = "The child displayed lower-than-expected response accuracy, with notable difficulty in sustained visual attention and motor response timing. These patterns may suggest the need for further professional developmental evaluation."
    recommendations = `
      <li><strong>Recommended:</strong> Schedule an appointment with a developmental pediatrician or child psychologist</li>
      <li>Request a comprehensive developmental assessment</li>
      <li>Document any similar attention or response patterns observed at home and school</li>
      <li>Consider occupational therapy evaluation for motor coordination support</li>
      <li>Re-screen after professional consultation for progress tracking</li>
    `
  }

  // Hardware mode notice
  let modeNotice = ""
  if (inputMode === "software") {
    modeNotice = `
      <tr>
        <td colspan="2" style="padding:12px 20px;background:#fff7ed;border-left:4px solid #f59e0b;font-size:13px;color:#92400e;">
          ⚠️ <strong>Software-Only Mode:</strong> This session was conducted without the hardware glove sensor. 
          Input was registered via keyboard/touchscreen. The hardware device may require maintenance or was unavailable during this session.
        </td>
      </tr>
    `
  }

  // Accuracy bar width
  const accBarWidth = Math.min(accuracy, 100)

  // Level results
  const levelResults = data.levelResults || {}
  const levelsPlayed = data.totalLevelsPlayed || 1
  const gazePointCount = data.gazePointCount || 0
  const levelNames = { 1: "Focus", 2: "Track", 3: "React" }
  const levelColors = { 1: "#10b981", 2: "#f59e0b", 3: "#ef4444" }

  let levelRowsHTML = ""
  for (let i = 1; i <= 3; i++) {
    const lr = levelResults[i]
    if (lr) {
      levelRowsHTML += `
        <tr>
          <td style="padding:10px 12px;font-size:13px;font-weight:600;color:#1e293b;border-bottom:1px solid #f1f5f9;">
            <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${levelColors[i]};margin-right:6px;"></span>
            Level ${i} — ${levelNames[i]}
          </td>
          <td style="padding:10px 12px;text-align:center;font-size:13px;color:#1e293b;border-bottom:1px solid #f1f5f9;">${lr.score}</td>
          <td style="padding:10px 12px;text-align:center;font-size:13px;color:#1e293b;border-bottom:1px solid #f1f5f9;">${lr.accuracy}%</td>
          <td style="padding:10px 12px;text-align:center;font-size:13px;color:#1e293b;border-bottom:1px solid #f1f5f9;">${lr.hits}/${lr.shots}</td>
        </tr>`
    }
  }

  let eyeTrackNotice = ""
  if (gazePointCount > 0) {
    eyeTrackNotice = `<p style="font-size:12px;color:#64748b;margin-top:8px;">👁️ Eye tracking was active during this session (${gazePointCount} gaze data points collected).</p>`
  }

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:'Segoe UI',Roboto,Arial,sans-serif;">

  <!-- Main Container -->
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:30px 0;">
    <tr>
      <td align="center">
        <table width="640" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#1e3a5f 0%,#2563eb 50%,#7c3aed 100%);padding:30px 40px;text-align:center;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="text-align:center;">
                    <div style="font-size:28px;margin-bottom:4px;">🧠</div>
                    <h1 style="color:#ffffff;font-size:22px;margin:0;font-weight:700;letter-spacing:0.5px;">
                      NeuroScreen
                    </h1>
                    <p style="color:#c7d2fe;font-size:13px;margin:4px 0 0;">
                      Behavioral Screening Report
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Report ID & Date -->
          <tr>
            <td style="padding:20px 40px 0;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border-radius:8px;padding:12px 16px;">
                <tr>
                  <td style="font-size:12px;color:#64748b;">
                    📅 ${dateStr} &nbsp;•&nbsp; 🕐 ${timeStr}
                  </td>
                  <td style="font-size:12px;color:#64748b;text-align:right;">
                    Mode: <strong>${inputMode === "hardware" ? "🧤 Hardware Glove" : "💻 Software"}</strong>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Software Mode Warning -->
          ${modeNotice ? `
          <tr>
            <td style="padding:16px 40px 0;">
              <table width="100%" cellpadding="0" cellspacing="0" style="border-radius:8px;overflow:hidden;">
                ${modeNotice}
              </table>
            </td>
          </tr>` : ""}

          <!-- Child Information -->
          <tr>
            <td style="padding:24px 40px 0;">
              <h2 style="font-size:16px;color:#1e293b;margin:0 0 12px;padding-bottom:8px;border-bottom:2px solid #e2e8f0;">
                👤 Child Information
              </h2>
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td width="33%" style="padding:8px 0;">
                    <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:0.5px;">Name</div>
                    <div style="font-size:15px;color:#1e293b;font-weight:600;margin-top:2px;">${name}</div>
                  </td>
                  <td width="33%" style="padding:8px 0;">
                    <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:0.5px;">Age</div>
                    <div style="font-size:15px;color:#1e293b;font-weight:600;margin-top:2px;">${age} years</div>
                  </td>
                  <td width="33%" style="padding:8px 0;">
                    <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:0.5px;">Gender</div>
                    <div style="font-size:15px;color:#1e293b;font-weight:600;margin-top:2px;">${gender}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Performance Metrics -->
          <tr>
            <td style="padding:24px 40px 0;">
              <h2 style="font-size:16px;color:#1e293b;margin:0 0 12px;padding-bottom:8px;border-bottom:2px solid #e2e8f0;">
                📊 Session Performance
              </h2>
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td width="25%" style="padding:8px;text-align:center;">
                    <div style="background:#f0f9ff;border-radius:10px;padding:16px 8px;">
                      <div style="font-size:24px;font-weight:700;color:#2563eb;">${shots}</div>
                      <div style="font-size:11px;color:#64748b;margin-top:4px;">Total Shots</div>
                    </div>
                  </td>
                  <td width="25%" style="padding:8px;text-align:center;">
                    <div style="background:#f0fdf4;border-radius:10px;padding:16px 8px;">
                      <div style="font-size:24px;font-weight:700;color:#16a34a;">${hits}</div>
                      <div style="font-size:11px;color:#64748b;margin-top:4px;">Correct Hits</div>
                    </div>
                  </td>
                  <td width="25%" style="padding:8px;text-align:center;">
                    <div style="background:#fef2f2;border-radius:10px;padding:16px 8px;">
                      <div style="font-size:24px;font-weight:700;color:#dc2626;">${misses}</div>
                      <div style="font-size:11px;color:#64748b;margin-top:4px;">Missed</div>
                    </div>
                  </td>
                  <td width="25%" style="padding:8px;text-align:center;">
                    <div style="background:#faf5ff;border-radius:10px;padding:16px 8px;">
                      <div style="font-size:24px;font-weight:700;color:#7c3aed;">${accuracy}%</div>
                      <div style="font-size:11px;color:#64748b;margin-top:4px;">Accuracy</div>
                    </div>
                  </td>
                </tr>
              </table>

              <!-- Accuracy Bar -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;">
                <tr>
                  <td style="padding:4px 8px;">
                    <div style="font-size:12px;color:#64748b;margin-bottom:6px;">Accuracy Score</div>
                    <div style="background:#e2e8f0;border-radius:20px;height:10px;overflow:hidden;">
                      <div style="background:linear-gradient(90deg,${riskColor},${riskColor}dd);width:${accBarWidth}%;height:100%;border-radius:20px;"></div>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Level Performance Breakdown -->
          ${levelRowsHTML ? `
          <tr>
            <td style="padding:24px 40px 0;">
              <h2 style="font-size:16px;color:#1e293b;margin:0 0 12px;padding-bottom:8px;border-bottom:2px solid #e2e8f0;">
                🎮 Level Performance Breakdown
              </h2>
              <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
                <tr style="background:#f8fafc;">
                  <td style="padding:8px 12px;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;">Level</td>
                  <td style="padding:8px 12px;text-align:center;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;">Score</td>
                  <td style="padding:8px 12px;text-align:center;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;">Accuracy</td>
                  <td style="padding:8px 12px;text-align:center;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;">Hits</td>
                </tr>
                ${levelRowsHTML}
              </table>
              <p style="font-size:12px;color:#64748b;margin-top:8px;">Levels played: ${levelsPlayed}/3</p>
              ${eyeTrackNotice}
            </td>
          </tr>
          ` : ""}

          <!-- Risk Level -->
          <tr>
            <td style="padding:24px 40px 0;">
              <h2 style="font-size:16px;color:#1e293b;margin:0 0 12px;padding-bottom:8px;border-bottom:2px solid #e2e8f0;">
                ⚡ Risk Classification
              </h2>
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding:16px;background:${riskBg};border-radius:10px;border-left:4px solid ${riskColor};">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td width="80">
                          <div style="display:inline-block;background:${riskColor};color:#fff;padding:6px 16px;border-radius:20px;font-size:14px;font-weight:700;">
                            ${risk}
                          </div>
                        </td>
                        <td style="padding-left:12px;font-size:13px;color:#475569;line-height:1.5;">
                          ${summary}
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Recommendations -->
          <tr>
            <td style="padding:24px 40px 0;">
              <h2 style="font-size:16px;color:#1e293b;margin:0 0 12px;padding-bottom:8px;border-bottom:2px solid #e2e8f0;">
                📋 Recommendations
              </h2>
              <ul style="margin:0;padding:0 0 0 20px;color:#475569;font-size:13px;line-height:2;">
                ${recommendations}
              </ul>
            </td>
          </tr>

          <!-- Disclaimer -->
          <tr>
            <td style="padding:24px 40px 0;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;border-radius:8px;padding:16px;">
                <tr>
                  <td style="padding:16px;font-size:12px;color:#64748b;line-height:1.6;">
                    <strong style="color:#475569;">⚕️ Important Disclaimer:</strong><br>
                    This interactive screening tool evaluates visual attention, reaction timing, and motor response accuracy through 
                    gamified behavioral observation. The results are intended solely for preliminary behavioral screening and early 
                    observation purposes. <strong>This report does not constitute a medical diagnosis.</strong> 
                    If concerns persist regarding attention, response patterns, or developmental behavior, consultation with a 
                    qualified developmental specialist, pediatrician, or child psychologist is strongly recommended.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:24px 40px 30px;text-align:center;border-top:1px solid #e2e8f0;margin-top:20px;">
              <p style="font-size:11px;color:#94a3b8;margin:0;">
                🧠 NeuroScreen — Behavioral Screening System v2.0
              </p>
              <p style="font-size:11px;color:#94a3b8;margin:4px 0 0;">
                Generated on ${dateStr} at ${timeStr} &nbsp;•&nbsp; ${inputMode === "hardware" ? "Hardware Glove" : "Software"} Mode
              </p>
              <p style="font-size:10px;color:#cbd5e1;margin:8px 0 0;">
                This is an automated report. Please do not reply to this email.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>

</body>
</html>
  `
}

module.exports = generateReport