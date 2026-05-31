// ================================
// NEUROSCREEN — GAME ENGINE v3.0
// 3-Level System + Eye Tracking
// ================================

// ---------- LEVEL CONFIG ----------
const LEVELS = {
  1: { name:"Focus", time:30, spawnRate:1000, speed:0.02, targetSize:35, ballSize:18, accel:1.03, color:"#10b981" },
  2: { name:"Track", time:25, spawnRate:700,  speed:0.025, targetSize:28, ballSize:16, accel:1.035, color:"#f59e0b" },
  3: { name:"React", time:20, spawnRate:650,  speed:0.025, targetSize:24, ballSize:15, accel:1.04, color:"#ef4444" }
}

// ---------- STATE ----------
let score=0, shots=0, hits=0, time=30, gameRunning=false, controlMode="software"
let objects=[], accuracyHistory=[], intervals=[]
let currentLevel=1, selectedLevel=1
let levelResults={}, levelsUnlocked={1:true,2:false,3:false}
let gazePoints=[], eyeTrackingActive=false, gazeCount=0

// ---------- DOM ----------
const gameArea=document.getElementById("gameArea")
const circle=document.getElementById("targetCircle")
const scoreText=document.getElementById("score")
const timerText=document.getElementById("timer")
const timerFill=document.getElementById("timerFill")
const shotsCount=document.getElementById("shotsCount")
const hitsCount=document.getElementById("hitsCount")
const missesCount=document.getElementById("missesCount")
const gaugeText=document.getElementById("gaugeText")
const gaugeFill=document.getElementById("gaugeFill")
const gameBadge=document.getElementById("gameBadge")
const btnStart=document.getElementById("btnStart")
const btnShoot=document.getElementById("btnShoot")
const footerStatus=document.getElementById("footerStatus")
const bendFlash=document.getElementById("bendFlash")
const statusDot=document.getElementById("statusDot")
const statusTextEl=document.getElementById("statusText")
const modeLabelSW=document.getElementById("modeLabelSW")
const modeLabelHW=document.getElementById("modeLabelHW")
const modeToggle=document.getElementById("modeToggle")
const video=document.getElementById("camera")
const levelIndicator=document.getElementById("levelIndicator")

// ---------- SOUND ----------
const boomSound=new Audio("explosion.mp3")
boomSound.volume=0.4

// ---------- SVG GAUGE GRADIENT ----------
;(function(){
  const svg=document.querySelector(".gauge-svg")
  if(!svg)return
  const defs=document.createElementNS("http://www.w3.org/2000/svg","defs")
  const grad=document.createElementNS("http://www.w3.org/2000/svg","linearGradient")
  grad.id="gaugeGradient"
  const s1=document.createElementNS("http://www.w3.org/2000/svg","stop")
  s1.setAttribute("offset","0%");s1.setAttribute("stop-color","#6366f1")
  const s2=document.createElementNS("http://www.w3.org/2000/svg","stop")
  s2.setAttribute("offset","100%");s2.setAttribute("stop-color","#06b6d4")
  grad.appendChild(s1);grad.appendChild(s2)
  defs.appendChild(grad);svg.insertBefore(defs,svg.firstChild)
})()

// ================================
// CAMERA
// ================================
const webcamOverlay=document.getElementById("webcamOverlay")
let cameraStream=null

async function initCamera(){
  try{
    cameraStream=await navigator.mediaDevices.getUserMedia({video:true})
    video.srcObject=cameraStream
    webcamOverlay.classList.add("hidden")
    document.getElementById("cameraBadge").style.display="inline"
  }catch(err){
    console.warn("Camera unavailable:",err.message)
    webcamOverlay.innerHTML="<span>📷 Camera unavailable</span>"
  }
}

function stopCameraStream(){
  if(cameraStream){
    cameraStream.getTracks().forEach(t=>t.stop())
    cameraStream=null
    video.srcObject=null
  }
}

webcamOverlay.addEventListener("click",initCamera)
initCamera()


// ================================
// WEBSOCKET
// ================================
let ws=null, wsReconnectTimer=null

function connectWebSocket(){
  const protocol=location.protocol==="https:"?"wss:":"ws:"
  const url=`${protocol}//${location.host}`
  try{
    ws=new WebSocket(url)
    ws.onopen=()=>{ws.send("REGISTER_BROWSER");showToast("Connected to server","success")}
    ws.onmessage=(event)=>{
      try{
        const data=JSON.parse(event.data)
        if(data.type==="BEND") handleBendTrigger()
        else if(data.type==="ESP_STATUS") updateESPStatus(data.connected)
        else if(data.type==="MODE_CHANGE"){controlMode=data.mode;updateModeUI()}
        else if(data.type==="INIT_STATUS"){controlMode=data.mode;updateESPStatus(data.espConnected);updateModeUI()}
      }catch(e){}
    }
    ws.onclose=()=>scheduleReconnect()
    ws.onerror=()=>{}
  }catch(e){scheduleReconnect()}
}

function scheduleReconnect(){
  if(wsReconnectTimer)return
  wsReconnectTimer=setTimeout(()=>{wsReconnectTimer=null;connectWebSocket()},3000)
}
connectWebSocket()

// ================================
// ESP32 STATUS
// ================================
let espConnected=false
function updateESPStatus(connected){
  espConnected=connected
  statusDot.className="status-dot "+(connected?"connected":"disconnected")
  statusTextEl.textContent=connected?"ESP32 Connected":"ESP32 Disconnected"
}

// ================================
// MODE SWITCHING
// ================================
function toggleMode(){
  const newMode=modeToggle.checked?"hardware":"software"
  controlMode=newMode
  fetch("/api/mode",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:newMode})}).catch(()=>{})
  updateModeUI()
  showToast(`Switched to ${newMode} mode`,newMode==="hardware"?"success":"warning")
}

function updateModeUI(){
  modeToggle.checked=controlMode==="hardware"
  modeLabelSW.classList.toggle("active",controlMode==="software")
  modeLabelHW.classList.toggle("active",controlMode==="hardware")
  btnShoot.style.display=controlMode==="hardware"?"none":""
}
updateModeUI()

// ================================
// BEND TRIGGER
// ================================
function handleBendTrigger(){
  if(controlMode!=="hardware"||!gameRunning)return
  bendFlash.classList.add("show")
  setTimeout(()=>bendFlash.classList.remove("show"),300)
  shoot()
}

// ================================
// KEYBOARD INPUT
// ================================
document.addEventListener("keydown",(e)=>{
  if(e.code==="Space"&&gameRunning&&controlMode==="software"){e.preventDefault();shoot()}
})

// ================================
// INFO CARD TOGGLE
// ================================
function toggleInfoCard(){
  document.getElementById("infoCardBody").classList.toggle("hidden")
  document.getElementById("infoCardToggle").classList.toggle("collapsed")
}

// ================================
// LEVEL SELECTION
// ================================
function selectLevel(lvl){
  if(!levelsUnlocked[lvl]){showToast("Complete the previous level first!","warning");return}
  selectedLevel=lvl
  updateLevelUI()
}

function updateLevelUI(){
  for(let i=1;i<=3;i++){
    const card=document.getElementById("levelCard"+i)
    const status=document.getElementById("levelStatus"+i)
    card.className="level-card"
    if(i===selectedLevel) card.classList.add("selected")
    if(!levelsUnlocked[i]) card.classList.add("locked")
    if(levelResults[i]) card.classList.add("completed")

    if(i===selectedLevel) status.innerHTML='<span class="level-badge selected">Selected</span>'
    else if(levelResults[i]) status.innerHTML='<span class="level-badge completed">✓ Done</span>'
    else if(!levelsUnlocked[i]) status.innerHTML='<span class="level-badge locked">🔒 Locked</span>'
    else status.innerHTML='<span class="level-badge">Available</span>'
  }
  levelIndicator.textContent="Level "+selectedLevel
}
updateLevelUI()

// ================================
// EYE TRACKING (WebGazer.js)
// ================================
function toggleEyeTracking(){
  const toggle=document.getElementById("eyeTrackToggle")
  const statusEl=document.getElementById("eyeStatus")
  if(toggle.checked){
    startEyeTracking(statusEl)
  }else{
    stopEyeTracking(statusEl)
  }
}

let eyeTrackRetries=0
const MAX_EYE_TRACK_RETRIES=5

async function startEyeTracking(statusEl){
  if(typeof webgazer==="undefined"){
    eyeTrackRetries++
    if(eyeTrackRetries>MAX_EYE_TRACK_RETRIES){
      statusEl.textContent="Failed"
      statusEl.className="eye-status"
      showToast("Eye tracking library failed to load. Check your internet connection.","error")
      document.getElementById("eyeTrackToggle").checked=false
      eyeTrackRetries=0
      return
    }
    showToast("Eye tracking library loading... (attempt "+eyeTrackRetries+")","warning")
    statusEl.textContent="Loading..."
    setTimeout(()=>startEyeTracking(statusEl),2000)
    return
  }
  eyeTrackRetries=0
  statusEl.textContent="Initializing..."
  statusEl.className="eye-status"
  try{
    // IMPORTANT: Release our camera stream so WebGazer can access the webcam
    stopCameraStream()

    // Configure WebGazer before starting
    webgazer.showPredictionPoints(false)
    webgazer.showVideo(false)
    webgazer.showFaceOverlay(false)
    webgazer.showFaceFeedbackBox(false)

    // Set gaze listener
    webgazer.setGazeListener((data,elapsedTime)=>{
      if(!data||data.x==null||data.y==null)return
      gazePoints.push({x:data.x,y:data.y,t:Date.now()})
      gazeCount++
      const badge=document.getElementById("heatmapBadge")
      if(badge) badge.textContent=gazeCount+" gaze points"
      updateGazeDot(data.x,data.y)
      if(gameRunning) updateHeatmapLive(data.x,data.y)
    })

    statusEl.textContent="Calibrating..."

    // Begin returns a promise — await it
    await webgazer.begin()

    // Hide all WebGazer-created UI elements
    const wgIds=["webgazerVideoFeed","webgazerVideoCanvas","webgazerFaceFeedbackBox","webgazerFaceOverlay","webgazerGazeDot"]
    wgIds.forEach(id=>{const el=document.getElementById(id);if(el)el.style.display="none"})

    // Pipe WebGazer's camera stream to our preview video element
    const wgVideo=document.getElementById("webgazerVideoFeed")
    if(wgVideo&&wgVideo.srcObject){
      video.srcObject=wgVideo.srcObject
      webcamOverlay.classList.add("hidden")
      document.getElementById("cameraBadge").style.display="inline"
    }

    eyeTrackingActive=true
    statusEl.textContent="Active"
    statusEl.className="eye-status active"
    showToast("👁️ Eye tracking active — look around the screen to calibrate","success")
  }catch(e){
    console.error("Eye tracking error:",e)
    statusEl.textContent="Error"
    statusEl.className="eye-status"
    document.getElementById("eyeTrackToggle").checked=false
    showToast("Eye tracking failed: "+(e.message||"camera access denied"),"error")
    // Try to restore the camera feed
    initCamera()
  }
}

function stopEyeTracking(statusEl){
  if(typeof webgazer!=="undefined"&&eyeTrackingActive){
    try{webgazer.end()}catch(e){console.warn("WebGazer end error:",e)}
  }
  eyeTrackingActive=false
  statusEl.textContent="Off"
  statusEl.className="eye-status"
  const dot=document.getElementById("gazeDot")
  if(dot) dot.classList.remove("visible")
  // Restore our own camera feed
  initCamera()
}

function updateGazeDot(x,y){
  const dot=document.getElementById("gazeDot")
  const container=document.getElementById("webcamContainer")
  if(!dot||!container)return
  const rect=container.getBoundingClientRect()
  const relX=((x-rect.left)/rect.width)*100
  const relY=((y-rect.top)/rect.height)*100
  if(relX>=0&&relX<=100&&relY>=0&&relY<=100){
    dot.style.left=relX+"%"
    dot.style.top=relY+"%"
    dot.classList.add("visible")
  }else{
    dot.classList.remove("visible")
  }
}

// ================================
// HEATMAP RENDERING
// ================================
const heatmapData={}

function updateHeatmapLive(x,y){
  const canvas=document.getElementById("heatmapCanvas")
  if(!canvas)return
  const rect=canvas.getBoundingClientRect()
  const gx=Math.floor(((x/window.innerWidth)*canvas.width)/10)*10
  const gy=Math.floor(((y/window.innerHeight)*canvas.height)/10)*10
  const key=gx+","+gy
  heatmapData[key]=(heatmapData[key]||0)+1
}

function renderHeatmap(){
  const canvas=document.getElementById("heatmapCanvas")
  if(!canvas)return
  const ctx=canvas.getContext("2d")
  canvas.width=canvas.clientWidth
  canvas.height=300
  ctx.clearRect(0,0,canvas.width,canvas.height)

  // Background
  ctx.fillStyle="#111827"
  ctx.fillRect(0,0,canvas.width,canvas.height)

  if(gazePoints.length===0){
    ctx.fillStyle="#64748b"
    ctx.font="14px Inter, sans-serif"
    ctx.textAlign="center"
    ctx.fillText("No gaze data collected. Enable eye tracking before starting the game.",canvas.width/2,canvas.height/2)
    return
  }

  // Find max
  let maxVal=1
  for(const k in heatmapData) if(heatmapData[k]>maxVal) maxVal=heatmapData[k]

  // Draw heatmap dots
  for(const k in heatmapData){
    const [gx,gy]=k.split(",").map(Number)
    const intensity=heatmapData[k]/maxVal
    const radius=10+intensity*25

    const gradient=ctx.createRadialGradient(gx,gy,0,gx,gy,radius)
    if(intensity>0.7){
      gradient.addColorStop(0,"rgba(239,68,68,"+intensity*0.8+")")
      gradient.addColorStop(0.5,"rgba(245,158,11,"+intensity*0.4+")")
    }else if(intensity>0.3){
      gradient.addColorStop(0,"rgba(6,182,212,"+intensity*0.7+")")
      gradient.addColorStop(0.5,"rgba(59,130,246,"+intensity*0.3+")")
    }else{
      gradient.addColorStop(0,"rgba(99,102,241,"+intensity*0.5+")")
      gradient.addColorStop(0.5,"rgba(30,41,59,"+intensity*0.2+")")
    }
    gradient.addColorStop(1,"rgba(0,0,0,0)")

    ctx.beginPath()
    ctx.arc(gx,gy,radius,0,Math.PI*2)
    ctx.fillStyle=gradient
    ctx.fill()
  }

  // Label
  ctx.fillStyle="#94a3b8"
  ctx.font="11px Inter, sans-serif"
  ctx.textAlign="left"
  ctx.fillText("Screen attention distribution — "+gazePoints.length+" data points",10,canvas.height-10)
}

// ================================
// GAME START
// ================================
function startGame(){
  const name=document.getElementById("childName").value.trim()
  if(!name){showToast("Please enter child's name first","warning");return}

  currentLevel=selectedLevel
  const cfg=LEVELS[currentLevel]

  score=0;shots=0;hits=0;time=cfg.time
  accuracyHistory=[]

  objects.forEach(o=>{if(o.el)o.el.remove()})
  objects=[]
  intervals.forEach(id=>clearInterval(id))
  intervals=[]

  // Apply level config to game area
  const tgt=circle
  tgt.style.width=cfg.targetSize+"%"
  tgt.style.height=cfg.targetSize+"%"

  // Update UI
  scoreText.textContent="0"
  shotsCount.textContent="0"
  hitsCount.textContent="0"
  missesCount.textContent="0"
  timerText.textContent=cfg.time+"s"
  timerFill.style.width="100%"
  timerFill.className="timer-fill"
  updateGauge(0)
  levelIndicator.textContent="Level "+currentLevel+" — "+cfg.name

  gameBadge.textContent="Level "+currentLevel
  gameBadge.className="badge badge-active"
  btnStart.disabled=true
  btnShoot.disabled=false

  footerStatus.textContent=controlMode==="hardware"
    ?"🧤 Level "+currentLevel+": Bend your hand to shoot!"
    :"⌨️ Level "+currentLevel+": Press SPACE or click SHOOT"

  gameRunning=true
  spawnBalls(cfg)
  startTimer(cfg)

  if(window.accChartInstance){window.accChartInstance.destroy();window.accChartInstance=null}
  if(window.cmpChartInstance){window.cmpChartInstance.destroy();window.cmpChartInstance=null}

  // Reset gaze data for this session
  if(currentLevel===1){
    gazePoints=[]
    gazeCount=0
    Object.keys(heatmapData).forEach(k=>delete heatmapData[k])
  }

  showToast("Level "+currentLevel+" started! "+cfg.time+" seconds","success")
}

// ================================
// BALL SPAWNING
// ================================
function spawnBalls(cfg){
  const id=setInterval(()=>{if(!gameRunning)return;createBall(cfg)},cfg.spawnRate)
  intervals.push(id)
}

function createBall(cfg){
  const el=document.createElement("div")
  el.classList.add("object")
  el.style.width=cfg.ballSize+"px"
  el.style.height=cfg.ballSize+"px"

  const areaW=gameArea.clientWidth
  const areaH=gameArea.clientHeight
  const side=Math.floor(Math.random()*4)
  let x,y
  if(side===0){x=0;y=Math.random()*areaH}
  else if(side===1){x=areaW;y=Math.random()*areaH}
  else if(side===2){x=Math.random()*areaW;y=0}
  else{x=Math.random()*areaW;y=areaH}

  el.style.left=x+"px"
  el.style.top=y+"px"
  gameArea.appendChild(el)

  const obj={el,x,y,alive:true}
  objects.push(obj)
  moveBall(obj,areaW,areaH,cfg)
}

// ================================
// BALL MOVEMENT
// ================================
function moveBall(obj,areaW,areaH,cfg){
  const cx=areaW/2, cy=areaH/2
  let vx=(cx-obj.x)*cfg.speed
  let vy=(cy-obj.y)*cfg.speed
  let passedCenter=false

  const id=setInterval(()=>{
    if(!obj.alive){clearInterval(id);return}
    obj.x+=vx;obj.y+=vy
    obj.el.style.left=obj.x+"px"
    obj.el.style.top=obj.y+"px"
    const dx=obj.x-cx, dy=obj.y-cy
    if(Math.sqrt(dx*dx+dy*dy)<40) passedCenter=true
    if(passedCenter){vx*=cfg.accel;vy*=cfg.accel}
    if(obj.x<-50||obj.x>areaW+50||obj.y<-50||obj.y>areaH+50){
      obj.alive=false;obj.el.remove();clearInterval(id)
    }
  },20)
  intervals.push(id)
}

// ================================
// SHOOT
// ================================
function shoot(){
  if(!gameRunning)return
  shots++
  const circleRect=circle.getBoundingClientRect()
  objects.forEach(obj=>{
    if(!obj.alive)return
    const rect=obj.el.getBoundingClientRect()
    if(rect.left>circleRect.left&&rect.right<circleRect.right&&rect.top>circleRect.top&&rect.bottom<circleRect.bottom){
      hits++;score++;obj.alive=false
      createExplosion(obj);obj.el.remove()
      try{boomSound.currentTime=0;boomSound.play()}catch(e){}
    }
  })
  updateStats()
}

function createExplosion(obj){
  const boom=document.createElement("div")
  boom.classList.add("explosion")
  boom.style.left=(obj.x-18)+"px"
  boom.style.top=(obj.y-18)+"px"
  gameArea.appendChild(boom)
  setTimeout(()=>boom.remove(),400)
}

// ================================
// STATS
// ================================
function updateStats(){
  const acc=shots>0?((hits/shots)*100):0
  scoreText.textContent=score
  shotsCount.textContent=shots
  hitsCount.textContent=hits
  missesCount.textContent=shots-hits
  updateGauge(acc)
  accuracyHistory.push(acc)
  updateAccuracyChart()
}

function updateGauge(acc){
  const circumference=2*Math.PI*52
  const offset=circumference-(acc/100)*circumference
  if(gaugeFill)gaugeFill.style.strokeDashoffset=offset
  if(gaugeText)gaugeText.textContent=acc.toFixed(1)+"%"
}

// ================================
// TIMER
// ================================
function startTimer(cfg){
  const totalTime=cfg.time
  const id=setInterval(()=>{
    time--
    timerText.textContent=time+"s"
    const pct=(time/totalTime)*100
    timerFill.style.width=pct+"%"
    if(time<=totalTime*0.33) timerFill.className="timer-fill danger"
    else if(time<=totalTime*0.66) timerFill.className="timer-fill warning"
    if(time<=0){clearInterval(id);gameRunning=false;endLevel()}
  },1000)
  intervals.push(id)
}

// ================================
// CHARTS
// ================================
function updateAccuracyChart(){
  const ctx=document.getElementById("accuracyChart")
  if(!ctx)return
  if(window.accChartInstance){
    window.accChartInstance.data.labels=accuracyHistory.map((_,i)=>i+1)
    window.accChartInstance.data.datasets[0].data=accuracyHistory
    window.accChartInstance.update("none")
  }else{
    window.accChartInstance=new Chart(ctx,{
      type:"line",
      data:{labels:accuracyHistory.map((_,i)=>i+1),datasets:[{label:"Accuracy %",data:accuracyHistory,borderColor:"#6366f1",backgroundColor:"rgba(99,102,241,0.1)",fill:true,tension:0.4,pointRadius:3,pointBackgroundColor:"#6366f1",borderWidth:2}]},
      options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{min:0,max:100,grid:{color:"rgba(255,255,255,0.05)"},ticks:{color:"#64748b",font:{size:10}}},x:{grid:{display:false},ticks:{color:"#64748b",font:{size:10}}}}}
    })
  }
}

function generateComparison(userAcc){
  const ctx=document.getElementById("compareChart")
  if(!ctx)return
  if(window.cmpChartInstance)window.cmpChartInstance.destroy()
  window.cmpChartInstance=new Chart(ctx,{
    type:"bar",
    data:{labels:["User","Typical Child"],datasets:[{data:[userAcc,75],backgroundColor:["rgba(99,102,241,0.7)","rgba(100,116,139,0.4)"],borderColor:["#6366f1","#64748b"],borderWidth:2,borderRadius:6}]},
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{min:0,max:100,grid:{color:"rgba(255,255,255,0.05)"},ticks:{color:"#64748b"}},x:{grid:{display:false},ticks:{color:"#94a3b8",font:{weight:"600"}}}}}
  })
}

// ================================
// END LEVEL
// ================================
async function endLevel(){
  const acc=shots>0?((hits/shots)*100).toFixed(1):"0.0"

  gameBadge.textContent="Finished"
  gameBadge.className="badge"
  btnStart.disabled=false
  btnShoot.disabled=true

  intervals.forEach(id=>clearInterval(id))
  intervals=[]
  objects.forEach(o=>{if(o.el&&o.el.parentNode)o.el.remove()})

  // Save level result
  levelResults[currentLevel]={score,shots,hits,accuracy:parseFloat(acc)}

  // Unlock next level if accuracy >= 30%
  if(currentLevel<3&&parseFloat(acc)>=30){
    levelsUnlocked[currentLevel+1]=true
  }

  generateComparison(parseFloat(acc))
  renderHeatmap()
  renderLevelResults()

  // Risk
  let risk="Low",riskClass="low",riskTextVal="Good response patterns detected."
  if(acc<40){risk="High";riskClass="high";riskTextVal="Lower response accuracy. Professional screening recommended."}
  else if(acc<70){risk="Moderate";riskClass="moderate";riskTextVal="Some inconsistency observed. Additional monitoring suggested."}

  // Modal
  const isLastLevel=currentLevel===3||!levelsUnlocked[currentLevel+1]
  document.getElementById("modalTitle").textContent=isLastLevel?"🏁 Session Complete":"🏁 Level "+currentLevel+" Complete"
  document.getElementById("resultScore").textContent=score
  document.getElementById("resultAccuracy").textContent=acc+"%"
  document.getElementById("resultShots").textContent=shots
  document.getElementById("resultHits").textContent=hits
  const badge=document.getElementById("riskBadge")
  badge.textContent=risk;badge.className="risk-badge "+riskClass
  document.getElementById("riskText").textContent=riskTextVal

  // Next level button
  const btnNext=document.getElementById("btnNextLevel")
  if(currentLevel<3&&levelsUnlocked[currentLevel+1]){
    btnNext.style.display=""
    btnNext.textContent="➡️ Start Level "+(currentLevel+1)
  }else{
    btnNext.style.display="none"
  }

  const email=document.getElementById("recipientEmail").value||"karthikeyant1885@gmail.com"
  document.getElementById("emailTarget").textContent=email

  // Only send report on last level or if all levels done
  if(isLastLevel||currentLevel===3){
    footerStatus.textContent="Session complete — generating report..."
    document.getElementById("emailNotice").style.display=""
    try{
      const res=await fetch("/submit-session",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          name:document.getElementById("childName").value,
          age:document.getElementById("childAge").value,
          gender:document.getElementById("childGender").value,
          email,shots,hits,accuracy:acc,
          levelResults,gazePointCount:gazePoints.length,
          currentLevel,totalLevelsPlayed:Object.keys(levelResults).length
        })
      })
      const result=await res.json()
      if(result.report)localStorage.setItem("reportHTML",result.report)
      footerStatus.textContent="✅ Report sent successfully!"
      showToast("📧 Report sent to "+email,"success")
    }catch(err){
      footerStatus.textContent="⚠️ Failed to send report"
      showToast("Failed to send report","error")
    }
  }else{
    footerStatus.textContent="Level "+currentLevel+" complete! Ready for next level."
    document.getElementById("emailNotice").style.display="none"
  }

  document.getElementById("resultsModal").classList.add("show")
  updateLevelUI()
}

// ================================
// NEXT LEVEL
// ================================
function startNextLevel(){
  closeModal()
  selectedLevel=currentLevel+1
  updateLevelUI()
  setTimeout(()=>startGame(),500)
}

// ================================
// LEVEL RESULTS DISPLAY
// ================================
function renderLevelResults(){
  const container=document.getElementById("levelResultsGrid")
  const row=document.getElementById("levelResultsRow")
  if(!container||!row)return
  container.innerHTML=""
  let hasAny=false
  for(let i=1;i<=3;i++){
    const r=levelResults[i]
    const card=document.createElement("div")
    card.className="level-result-card"+(r?" completed":"")
    if(r){
      hasAny=true
      card.innerHTML=`<h4>${LEVELS[i].name} (Level ${i})</h4><div class="level-result-stats"><div class="level-result-stat"><span class="val">${r.score}</span><span class="lbl">Score</span></div><div class="level-result-stat"><span class="val">${r.accuracy}%</span><span class="lbl">Accuracy</span></div><div class="level-result-stat"><span class="val">${r.hits}/${r.shots}</span><span class="lbl">Hits</span></div></div>`
    }else{
      card.innerHTML=`<h4>${LEVELS[i].name} (Level ${i})</h4><p style="color:var(--text-muted);font-size:12px;">Not played yet</p>`
    }
    container.appendChild(card)
  }
  row.style.display=hasAny?"":"none"
}

// ================================
// MODAL / REPORT / TOAST
// ================================
function closeModal(){document.getElementById("resultsModal").classList.remove("show")}
function viewReport(){window.open("report.html","_blank")}

function showToast(message,type=""){
  const container=document.getElementById("toastContainer")
  const toast=document.createElement("div")
  toast.className="toast "+type
  toast.textContent=message
  container.appendChild(toast)
  setTimeout(()=>{toast.style.animation="toastOut 0.3s forwards";setTimeout(()=>toast.remove(),300)},3000)
}