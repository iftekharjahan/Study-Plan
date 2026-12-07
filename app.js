const subjects=["গণিত","বাংলা","ইংরেজি","বাংলাদেশ বিষয়াবলী","আন্তর্জাতিক বিষয়াবলী","আইসিটি","ভূগোল","সাধারণ বিজ্ঞান"];
const topics=[
  ["গণিত","বাস্তব সংখ্যা ও গুণনীয়ক","ভাগ ও গুণনীয়ক চর্চা","বাংলা ধ্বনি, বর্ণ ও শব্দ","ধ্বনি ও বর্ণ ডেইলি টেস্ট"],
  ["গণিত","বীজগণিতীয় রাশি","রাশি ও সমীকরণ","Noun ও Pronoun","Grammar test"],
  ["গণিত","দ্বিঘাত সমীকরণ","সমীকরণ অনুশীলন","প্রাচীন ও মধ্যযুগের সাহিত্য","Literature MCQ"],
  ["গণিত","লগারিদম ও সেট","সূচক ও সেট","Old & Middle English","English basics"],
  ["বাংলা","বাংলা ভাষার উৎপত্তি","ভাষার উৎপত্তি","Verb ও Tense","Tense practice"],
  ["ইংরেজি","Synonyms ও Antonyms","Vocabulary drill","সন্ধি ও সমাস","Grammar drill"],
  ["গণিত","Weekly revision","Weekly Exam ১","Vocabulary recap","Weak topic review"]
];

const routine=[];
for(let i=0;i<60;i++){
  const source=topics[i%topics.length];
  routine.push({day:i+1,subject:i<49?source[0]:"সব বিষয়",morning:i<49?source[1]:"Final Mock Practice",night:i<49?source[3]:"ভুলভাণ্ডার ও রিভিশন",morningExam:i<49?source[2]:"Full mock",nightExam:i<49?source[4]:"Final revision",exam:i%7===6?`Weekly Exam ${Math.ceil((i+1)/7)}`:""});
}

let appState=JSON.parse(localStorage.getItem("dailyGoalState")||"null");
if(!appState){
  appState={targetHours:4,studyHours:1,pomodoros:0,examScores:{job:[],topic:[]},days:Array.from({length:60},(_,i)=>({tasks:[
    {title:`সকাল: ${routine[i].morning}`,complete:false,solution:"",mark:"",examType:"topic",routineKey:`d${i+1}-m`},
    {title:`রাত: ${routine[i].night}`,complete:false,solution:"",mark:"",examType:"topic",routineKey:`d${i+1}-n`}
  ],dailyPlan:["ফজর","যোহর","আসর","মাগরিব","এশা"].map(title=>({title,complete:false})),missingTasks:[]}))};
}
appState.examScores=appState.examScores&&typeof appState.examScores=== "object"&&!Array.isArray(appState.examScores)?appState.examScores:{job:[],topic:[]};
appState.days.forEach((day,i)=>{day.tasks=day.tasks?.length?day.tasks:[{title:`সকাল: ${routine[i].morning}`,complete:false,solution:"",mark:"",examType:"topic",routineKey:`d${i+1}-m`},{title:`রাত: ${routine[i].night}`,complete:false,solution:"",mark:"",examType:"topic",routineKey:`d${i+1}-n`}];day.dailyPlan=(day.dailyPlan?.length?["ফজর","যোহর","আসর","মাগরিব","এশা"]:["ফজর","যোহর","আসর","মাগরিব","এশা"]).map(title=>({title,complete:!!day.dailyPlan?.find(item=>item.title===title)?.complete}));day.missingTasks=day.missingTasks||[];syncMissingTasks(i+1)});

function toBengaliNumber(value){return String(value).replace(/[0-9]/g,digit=>"০১২৩৪৫৬৭৮৯"[Number(digit)])}
const firebaseDatabaseUrl="https://study-plan-b7bc4-default-rtdb.asia-southeast1.firebasedatabase.app";
const firebaseApiKey="AIzaSyAwD53RDcQAyrqpXoehrAI_aX-RvMqt2hQ";
let cloudAccountId=null;
let cloudSaveTimer=null;

async function sha256(value){
  const bytes=new TextEncoder().encode(value);
  const hash=await crypto.subtle.digest("SHA-256",bytes);
  return Array.from(new Uint8Array(hash)).map(byte=>byte.toString(16).padStart(2,"0")).join("");
}

async function cloudRequest(path,method="GET",body){
  const url=`${firebaseDatabaseUrl}/${path}.json?apiKey=${encodeURIComponent(firebaseApiKey)}`;
  const response=await fetch(url,{method,headers:body?{"Content-Type":"application/json"}:undefined,body:body?JSON.stringify(body):undefined});
  if(!response.ok){
    const detail=await response.text();
    throw new Error(`Firebase HTTP ${response.status}${detail?`: ${detail}`:""}`);
  }
  return response.json();
}

async function syncStateToCloud(){
  if(!cloudAccountId)return;
  try{await cloudRequest(`accounts/${cloudAccountId}/state`,"PUT",appState)}
  catch(error){console.error("Cloud progress sync failed",error)}
}

function saveState(){
  localStorage.setItem("dailyGoalState",JSON.stringify(appState));
  if(cloudAccountId){
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer=setTimeout(syncStateToCloud,300);
  }
}
function escapeHtml(value){return String(value).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}
function isDayComplete(day){const d=appState.days[day-1];return d.tasks.length>0&&d.tasks.every(task=>task.complete)&&d.dailyPlan.every(item=>item.complete)}
function isDayUnlocked(day){if(day===1)return true;for(let previous=1;previous<day;previous++){if(!isDayComplete(previous))return false}return true}
function getCurrentDay(){for(let day=1;day<=60;day++){if(isDayUnlocked(day)&&!isDayComplete(day))return day}for(let day=60;day>=1;day--){if(isDayComplete(day))return day}return 1}

function syncMissingTasks(dayNumber){const day=appState.days[dayNumber-1];const custom=(day.missingTasks||[]).filter(item=>item.sourceKey=== "custom");const missing=[];day.tasks.forEach((task,index)=>{if(!task.complete)missing.push({title:task.title,complete:false,sourceKey:task.routineKey||`task-${index}`})});day.dailyPlan.forEach((item,index)=>{if(!item.complete)missing.push({title:item.title,complete:false,sourceKey:`daily-${index}`})});day.missingTasks=[...missing,...custom]}

function switchView(name){document.querySelectorAll(".view").forEach(view=>view.classList.remove("active"));document.querySelectorAll(".nav-item").forEach(item=>item.classList.toggle("active",item.dataset.view===name));const view=document.getElementById(name);if(view)view.classList.add("active");window.scrollTo({top:0,behavior:"smooth"});if(name=== "student")renderStudentPortal();if(name=== "analytics")renderAnalytics();if(name=== "exam")renderExamCharts();if(name=== "task")renderTaskSummary()}
document.querySelectorAll(".nav-item").forEach(item=>item.addEventListener("click",()=>switchView(item.dataset.view)));

document.querySelectorAll("[data-view-jump]").forEach(button=>button.addEventListener("click",()=>switchView(button.dataset.viewJump)));

let globalTaskQuery="";
function renderTaskTable(){const day=getCurrentDay(),data=appState.days[day-1];document.getElementById("homeDayTitle").textContent=`দিন ${toBengaliNumber(String(day).padStart(2,"0"))} Task`;const visible=data.tasks.map((task,index)=>({task,index})).filter(({task})=>!globalTaskQuery||task.title.toLowerCase().includes(globalTaskQuery));document.getElementById("taskRows").innerHTML=visible.length?visible.map(({task,index})=>`<tr><td><input class="edit-name task-name" data-index="${index}" value="${escapeHtml(task.title)}"></td><td><input type="checkbox" class="status-check task-check" data-index="${index}" ${task.complete?"checked":""}></td><td><input class="edit-input" data-index="${index}" data-field="solution" value="${escapeHtml(task.solution||"")}" placeholder="লিখুন"></td><td><select class="exam-type-select" data-index="${index}" data-field="examType"><option value="topic" ${task.examType!=="job"?"selected":""}>Topic</option><option value="job" ${task.examType=== "job"?"selected":""}>Job Solution</option></select></td><td><input class="edit-input edit-input-number" type="number" min="0" max="100" data-index="${index}" data-field="mark" value="${escapeHtml(task.mark||"")}" placeholder="Mark"></td><td><button class="remove-btn task-remove" data-index="${index}">×</button></td></tr>`).join(""):`<tr><td colspan="6" class="empty">কোনো matching task নেই</td></tr>`;bindTaskInputs()}

function bindTaskInputs(){document.querySelectorAll(".task-check").forEach(input=>input.onchange=()=>{const day=getCurrentDay(),task=appState.days[day-1].tasks[Number(input.dataset.index)];task.complete=input.checked;syncMissingTasks(day);saveState();renderAll()});document.querySelectorAll(".task-name").forEach(input=>input.oninput=()=>{const day=getCurrentDay(),task=appState.days[day-1].tasks[Number(input.dataset.index)];task.title=input.value;syncMissingTasks(day);saveState();renderEditableList("missingTasks","missingTaskList")});document.querySelectorAll("[data-field]").forEach(input=>{const apply=()=>{const day=getCurrentDay(),task=appState.days[day-1].tasks[Number(input.dataset.index)];task[input.dataset.field]=input.value;syncTaskExamScores();saveState();updateProgress();if(document.getElementById("exam").classList.contains("active"))renderExamCharts()};input.oninput=apply;input.onchange=apply});document.querySelectorAll(".task-remove").forEach(button=>button.onclick=()=>{const day=getCurrentDay();appState.days[day-1].tasks.splice(Number(button.dataset.index),1);syncMissingTasks(day);saveState();renderAll()})}

function renderEditableList(type,id){const day=getCurrentDay(),items=appState.days[day-1][type];document.getElementById(id).innerHTML=items.map((item,index)=>`<div class="editable-chip"><input type="checkbox" class="list-check" data-type="${type}" data-index="${index}" ${item.complete?"checked":""}><input type="text" class="edit-name list-name" data-type="${type}" data-index="${index}" value="${escapeHtml(item.title)}"><button class="remove-btn list-remove" data-type="${type}" data-index="${index}">×</button></div>`).join("");document.querySelectorAll(".list-check").forEach(input=>input.onchange=()=>{const day=getCurrentDay(),items=appState.days[day-1][input.dataset.type];items[Number(input.dataset.index)].complete=input.checked;syncMissingTasks(day);saveState();renderAll()});document.querySelectorAll(".list-name").forEach(input=>input.oninput=()=>{const day=getCurrentDay(),items=appState.days[day-1][input.dataset.type];items[Number(input.dataset.index)].title=input.value;syncMissingTasks(day);saveState();renderEditableList("missingTasks","missingTaskList")});document.querySelectorAll(".list-remove").forEach(button=>button.onclick=()=>{const day=getCurrentDay(),items=appState.days[day-1][button.dataset.type];items.splice(Number(button.dataset.index),1);syncMissingTasks(day);saveState();renderAll()})}

function addItem(type,title){const day=getCurrentDay();const items=appState.days[day-1][type];items.push(type=== "tasks"?{title,complete:false,solution:"",mark:"",examType:"topic"}:{title,complete:false,sourceKey:type=== "missingTasks"?"custom":undefined});syncMissingTasks(day);saveState();renderAll()}
document.getElementById("addTask").addEventListener("click",()=>addItem("tasks","নতুন Task"));document.getElementById("addDailyPlan").addEventListener("click",()=>addItem("dailyPlan","নতুন নামাজ"));document.getElementById("addMissingTask").addEventListener("click",()=>addItem("missingTasks","নতুন Missing Task"));

function renderTaskSummary(){const day=getCurrentDay(),tasks=appState.days[day-1].tasks.filter(task=>!globalTaskQuery||task.title.toLowerCase().includes(globalTaskQuery));document.getElementById("taskBoard").innerHTML=tasks.length?tasks.map(task=>`<article class="card summary-card ${task.complete?"done":""}"><span class="summary-status ${task.complete?"done":""}">${task.complete?"✓ Complete":"○ Pending"}</span><h3>${escapeHtml(task.title)}</h3><p>${escapeHtml(task.solution||"No job solution added")}</p><p><b>${task.examType=== "job"?"Job Solution":"Topic"} Exam</b> • Mark: ${escapeHtml(task.mark||"—")}</p></article>`).join(""):`<div class="empty">কোনো matching task নেই</div>`}

function updateProgress(){const current=getCurrentDay(),day=appState.days[current-1];const allItems=appState.days.flatMap(d=>[...d.tasks,...d.dailyPlan,...d.missingTasks]);const checked=allItems.filter(item=>item.complete).length;const overall=allItems.length?Math.round(checked/allItems.length*100):0;const dailyItems=[...day.tasks,...day.dailyPlan,...day.missingTasks];const dailyDone=dailyItems.filter(item=>item.complete).length;const dailyPercent=dailyItems.length?Math.round(dailyDone/dailyItems.length*100):0;const targetPercent=Math.min(100,Math.round(Number(appState.studyHours||0)/Number(appState.targetHours||4)*100));setText("progressBig",overall+"%");setWidth("progressFill",overall+"%");setText("analyticsOverall",overall+"%");setWidth("analyticsOverallFill",overall+"%");setText("completedStat",`Daily ${dailyPercent}% • Overall ${overall}%`);setText("unlockedStat",`দিন ${toBengaliNumber(current)}`);setText("dayFilter",`দিন ${toBengaliNumber(String(current).padStart(2,"0"))}`);setText("targetPercent",targetPercent+"%");setWidth("targetFill",targetPercent+"%");updateTopUtilities()}
function setText(id,text){const element=document.getElementById(id);if(element)element.textContent=text}function setWidth(id,width){const element=document.getElementById(id);if(element)element.style.width=width}

function updateTopUtilities(){const date=new Intl.DateTimeFormat("bn-BD",{day:"numeric",month:"short",weekday:"short"}).format(new Date());setText("todayDate",date);let streak=0;for(let day=1;day<=60;day++){if(isDayComplete(day))streak++;else break}setText("studyStreak",`🔥 ${String(streak).replace(/[0-9]/g,d=>"০১২৩৪৫৬৭৮৯"[Number(d)])} দিন স্ট্রিক`)}

document.getElementById("globalTaskSearch").addEventListener("input",event=>{globalTaskQuery=event.target.value.trim().toLowerCase();renderTaskTable();renderTaskSummary()});

document.getElementById("targetHours").addEventListener("input",event=>{appState.targetHours=Number(event.target.value)||1;saveState();updateProgress()});
document.getElementById("studyHours").addEventListener("input",event=>{appState.studyHours=Number(event.target.value)||0;saveState();updateProgress()});

document.querySelectorAll(".nav-item").forEach(item=>item.addEventListener("click",()=>switchView(item.dataset.view)));
document.getElementById("notifyBtn").addEventListener("click",()=>{document.getElementById("notifyBtn").classList.add("read");switchView("analytics")});

function syncTaskExamScores(){appState.examScores.job=(appState.examScores.job||[]).filter(score=>score.source!== "task");appState.examScores.topic=(appState.examScores.topic||[]).filter(score=>score.source!== "task");appState.days.forEach((day,index)=>{const groups={job:[],topic:[]};day.tasks.forEach(task=>{const mark=Number(task.mark);if(mark>0)groups[task.examType=== "job"?"job":"topic"].push(mark)});["job","topic"].forEach(type=>{if(groups[type].length){const mark=Math.round(groups[type].reduce((sum,value)=>sum+value,0)/groups[type].length);appState.examScores[type].push({day:index+1,name:type=== "job"?"Job Solution Exam":"Topic Exam",mark,source:"task"})}})});saveState()}

function renderExamCharts(){syncTaskExamScores();function draw(svgId,series,color){const svg=document.getElementById(svgId);if(!svg)return;const width=760,height=260,padding=35;const points=Array.from({length:60},(_,index)=>{const saved=series.find(item=>item.day===index+1);return{day:index+1,mark:Number(saved?.mark||0),name:saved?.name||"Exam"}});const coords=points.map((point,index)=>({x:padding+index*(width-padding*2)/59,y:height-padding-point.mark*(height-padding*2)/100,...point}));const path=coords.map((point,index)=>`${index?"L":"M"}${point.x},${point.y}`).join(" ");svg.innerHTML=`<defs><linearGradient id="${svgId}Fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".25"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${path} L${coords[59].x},${height-padding} L${coords[0].x},${height-padding} Z" fill="url(#${svgId}Fill)"/><path d="${path}" fill="none" stroke="${color}" stroke-width="3"/>`+coords.map(point=>`<circle class="exam-point" cx="${point.x}" cy="${point.y}" r="4" fill="${point.mark>=60?"#21af62":"#ef5961"}" data-day="${point.day}" data-mark="${point.mark}" data-name="${point.name}"></circle>`).join("");svg.querySelectorAll(".exam-point").forEach(point=>{point.onmousemove=event=>{const tooltip=document.getElementById("examTooltip");tooltip.style.display="block";tooltip.style.left=event.clientX+10+"px";tooltip.style.top=event.clientY-35+"px";tooltip.textContent=`Day ${point.dataset.day} • ${point.dataset.name}: ${point.dataset.mark} marks`};point.onmouseleave=()=>document.getElementById("examTooltip").style.display="none"})}draw("jobExamChart",appState.examScores.job,"#377df2");draw("topicExamChart",appState.examScores.topic,"#8b5cf6")}
document.getElementById("saveExamMark").addEventListener("click",()=>{const type=document.getElementById("examTypeInput").value;const name=document.getElementById("examNameInput").value||"Exam";const mark=Number(document.getElementById("examMarkInput").value||0);const day=getCurrentDay();const found=appState.examScores[type].findIndex(score=>score.day===day&&!score.source);if(found>=0)appState.examScores[type][found]={day,name,mark};else appState.examScores[type].push({day,name,mark});saveState();renderExamCharts()});

function renderAnalytics(){const completed=appState.days.map((day,index)=>{const items=[...day.tasks,...day.dailyPlan];const done=items.filter(item=>item.complete).length;return{day:index+1,done,total:items.length,percent:items.length?Math.round(done/items.length*100):0}});document.getElementById("dailyCompletedLog").innerHTML=`<div>${completed.filter(item=>item.done>0).map(item=>`<div class="leader-row"><strong>Day ${item.day}</strong><span>${item.done}/${item.total} task</span><b>${item.percent}%</b></div>`).join("")}</div>`;const svg=document.getElementById("overallChart");const points=completed.map((item,index)=>({x:28+index*704/59,y:222-item.percent*194/100,...item}));const path=points.map((point,index)=>`${index?"L":"M"}${point.x},${point.y}`).join(" ");svg.innerHTML=`<path d="${path}" fill="none" stroke="#377df2" stroke-width="3"/>`+points.map(point=>`<circle cx="${point.x}" cy="${point.y}" r="3" fill="#377df2"><title>Day ${point.day}: ${point.percent}%</title></circle>`).join("")}

function renderStudentPortal(){const session=JSON.parse(localStorage.getItem("dailyGoalSession")||"null");const name=session?.name||"Student";setText("portalName",name);setText("portalAvatar",name.charAt(0).toUpperCase());const all=[...appState.days.flatMap(day=>day.tasks),...appState.days.flatMap(day=>day.dailyPlan)];const overall=all.length?Math.round(all.filter(item=>item.complete).length/all.length*100):0;let streak=0;for(let day=1;day<=60;day++){if(isDayComplete(day))streak++;else break}setText("portalProgress",overall+"%");setText("portalStreak",streak);setText("portalRank",overall>=80?"#01":overall>=50?"#12":"#24");const attendanceItems=appState.days.flatMap(day=>day.dailyPlan);const attendance=attendanceItems.length?Math.round(attendanceItems.filter(item=>item.complete).length/attendanceItems.length*100):0;setText("attendancePercent",attendance+"%");const ring=document.getElementById("attendanceRing");if(ring)ring.style.background=`conic-gradient(var(--green) ${attendance*3.6}deg,#edf1f6 0deg)`;const scores=[...(appState.examScores.job||[]),...(appState.examScores.topic||[])];const average=scores.length?Math.round(scores.reduce((sum,score)=>sum+Number(score.mark||0),0)/scores.length):0;setText("examAverage",average+"%");setWidth("examAverageFill",average+"%");document.getElementById("subjectProgress").innerHTML=subjects.map(subject=>{const matching=appState.days.flatMap(day=>day.tasks).filter(task=>task.title.includes(subject));const percent=matching.length?Math.round(matching.filter(task=>task.complete).length/matching.length*100):0;return`<div class="subject-row"><div><strong>${subject}</strong><span>${percent}%</span></div><div class="subject-track"><div style="width:${percent}%"></div></div></div>`}).join("");const leaders=[{name,progress:overall},{name:"Tasnim",progress:92},{name:"Sakib",progress:84},{name:"Maya",progress:76},{name:"Rafi",progress:69}].sort((a,b)=>b.progress-a.progress);document.getElementById("leaderboardList").innerHTML=leaders.map((student,index)=>`<div class="leader-row ${index===0?"me":""}"><span>${index+1}</span><strong>${student.name}</strong><b>${student.progress}%</b></div>`).join("");document.getElementById("recentExamList").innerHTML=scores.length?scores.sort((a,b)=>b.day-a.day).slice(0,6).map(score=>`<div class="recent-row"><div><strong>${escapeHtml(score.name||"Exam")}</strong><span>Day ${score.day}</span></div><b class="${Number(score.mark)>=60?"pass":"fail"}">${score.mark}%</b></div>`).join(""):`<div class="empty">এখনও exam score নেই</div>`}

const loginOverlay=document.getElementById("loginOverlay");
const loginForm=document.getElementById("loginForm");
const loginName=document.getElementById("loginName");
const loginPin=document.getElementById("loginPin");
const loginError=document.getElementById("loginError");
let loginMode="login";

function setLoginMode(mode){
  loginMode=mode;
  document.getElementById("loginTitle").textContent=mode==="register"?"নতুন Account":"স্বাগতম";
  document.getElementById("loginDescription").textContent=mode==="register"?"নাম ও PIN দিয়ে account তৈরি করুন":"আপনার account দিয়ে workspace খুলুন";
  document.getElementById("loginSubmit").textContent=mode==="register"?"Account তৈরি করুন":"প্রবেশ করুন";
  document.getElementById("accountModeButton").textContent=mode==="register"?"আগের Account দিয়ে Login":"নতুন Account তৈরি করুন";
  loginError.textContent="";
}

async function applyCloudSession(name,accountId){
  cloudAccountId=accountId;
  localStorage.setItem("dailyGoalSession",JSON.stringify({name,accountId}));
  const cloudState=await cloudRequest(`accounts/${accountId}/state`);
  if(cloudState){
    appState=cloudState;
    localStorage.setItem("dailyGoalState",JSON.stringify(appState));
  }else{
    await syncStateToCloud();
  }
  loginOverlay.classList.add("hidden");
  document.getElementById("profileAvatar").textContent=name.charAt(0).toUpperCase();
  renderAll();
}

async function lookupCloudAccount(name,pin){
  const pinHash=await sha256(pin);
  const accounts=await cloudRequest("accounts");
  if(!accounts)return null;
  return Object.entries(accounts).map(([id,account])=>({id,...account}))
    .find(account=>account.name?.trim().toLowerCase()===name.trim().toLowerCase()&&account.pinHash===pinHash)||null;
}

document.getElementById("accountModeButton").addEventListener("click",()=>setLoginMode(loginMode==="register"?"login":"register"));
loginForm.addEventListener("submit",async event=>{
  event.preventDefault();
  const name=loginName.value.trim(),pin=loginPin.value.trim();
  if(!name||!pin){loginError.textContent="নাম এবং PIN দিন";return}
  const submit=document.getElementById("loginSubmit");
  submit.disabled=true;
  loginError.textContent="Firebase account যাচাই হচ্ছে...";
  try{
    if(loginMode==="register"){
      const existing=await lookupCloudAccount(name,pin);
      if(existing){loginError.textContent="এই নামের account আগেই আছে";return}
      const allAccounts=await cloudRequest("accounts")||{};
      const duplicate=Object.values(allAccounts).some(account=>account.name?.trim().toLowerCase()===name.toLowerCase());
      if(duplicate){loginError.textContent="এই নামের account আগেই আছে";return}
      const pinHash=await sha256(pin);
      const accountId=await sha256(name.trim().toLowerCase());
      await cloudRequest(`accounts/${accountId}`,"PUT",{name:name.trim(),pinHash,state:appState});
      await applyCloudSession(name.trim(),accountId);
    }else{
      const account=await lookupCloudAccount(name,pin);
      if(!account){loginError.textContent="নাম বা PIN সঠিক নয়";loginPin.select();return}
      await applyCloudSession(account.name,account.id);
    }
  }catch(error){
    console.error(error);
    const message=error instanceof Error?error.message:String(error);
    if(message.includes("Firebase HTTP 401")||message.includes("Permission denied")){
      loginError.textContent="Firebase Database-এর Rules-এ read/write permission নেই।";
    }else if(message.includes("crypto.subtle")||message.includes("secure context")){
      loginError.textContent="PIN verification-এর জন্য HTTPS website ব্যবহার করুন।";
    }else if(message.includes("Failed to fetch")||message.includes("NetworkError")){
      loginError.textContent="Network/browser Firebase request আটকাচ্ছে। Internet ও browser permission পরীক্ষা করুন।";
    }else{
      loginError.textContent=`Firebase error: ${message}`;
    }
  }finally{
    submit.disabled=false;
  }
});

document.getElementById("profileButton").addEventListener("click",()=>{
  if(confirm("Logout করতে চান?")){
    localStorage.removeItem("dailyGoalSession");
    cloudAccountId=null;
    loginOverlay.classList.remove("hidden");
    setLoginMode("login");
  }
});

const existingSession=JSON.parse(localStorage.getItem("dailyGoalSession")||"null");
if(existingSession?.name&&existingSession?.accountId){
  loginOverlay.classList.add("hidden");
  applyCloudSession(existingSession.name,existingSession.accountId).catch(error=>{
    console.error(error);
    loginOverlay.classList.remove("hidden");
  });
}

let seconds=25*60,timerId=null;
function updatePomodoroRing(){const done=Math.max(0,Math.min(4,appState.pomodoros));const ring=document.getElementById("pomodoroRing");if(ring)ring.style.background=`conic-gradient(var(--green) ${done*90}deg,#e8edf3 0deg)`}
document.getElementById("pomodoroStart").addEventListener("click",function(){if(timerId){clearInterval(timerId);timerId=null;this.textContent="▶ Start";return}this.textContent="Ⅱ Pause";timerId=setInterval(()=>{seconds--;const minutes=String(Math.floor(seconds/60)).padStart(2,"0"),remaining=String(seconds%60).padStart(2,"0");document.getElementById("pomodoroTime").textContent=`${minutes}:${remaining}`;if(seconds<=0){clearInterval(timerId);timerId=null;appState.pomodoros=Math.min(4,appState.pomodoros+1);document.getElementById("pomodoroCount").textContent=appState.pomodoros;updatePomodoroRing();saveState();seconds=25*60;document.getElementById("pomodoroTime").textContent="25:00";this.textContent="▶ Start"}},1000)});
document.getElementById("pomodoroReset").addEventListener("click",()=>{if(timerId){clearInterval(timerId);timerId=null}seconds=25*60;appState.pomodoros=0;document.getElementById("pomodoroTime").textContent="25:00";document.getElementById("pomodoroCount").textContent="0";document.getElementById("pomodoroStart").textContent="▶ Start";updatePomodoroRing();saveState()});
document.getElementById("resetProgress").addEventListener("click",async()=>{
  if(confirm("সব progress reset করবেন?")){
    localStorage.removeItem("dailyGoalState");
    if(cloudAccountId)await cloudRequest(`accounts/${cloudAccountId}/state`,"DELETE");
    location.reload();
  }
});

function renderAll(){renderTaskTable();renderEditableList("dailyPlan","dailyPlanList");renderEditableList("missingTasks","missingTaskList");renderTaskSummary();renderAnalytics();renderStudentPortal();renderExamCharts();updateProgress();showSuccessStory()}
let successIndex=0;
function showSuccessStory(){const stories=document.querySelectorAll(".success-story");stories.forEach((story,index)=>story.classList.toggle("active",index===successIndex));successIndex=(successIndex+1)%stories.length}
const dailySuccessQuotes=["সফলতা শুরু হয় প্রথম পদক্ষেপ থেকে।","আজকের পরিশ্রমই আগামী দিনের পরিচয়।","সময়ের মূল্য বুঝে এগোলেই জয় আসবে।","নিজের ওপর বিশ্বাস রাখতে শেখো।","কঠিন পথই বড় গন্তব্যের দরজা।","অল্প অল্প চেষ্টা একদিন বিশাল ফল দেয়।","আজকেও পড়া বন্ধ না করে সামনে এগোও।","মনোযোগই সবচেয়ে বড় শক্তি।","ভুল থেকে শেখা সফলতার যোগ্যতা।","প্রতিদিন একটু একটু বেশি চেষ্টা করো."]; 
function updateSuccessQuote(){const day=getCurrentDay();const quote=dailySuccessQuotes[(day-1)%dailySuccessQuotes.length];document.querySelectorAll(".success-story p").forEach(p=>p.textContent=`“${quote}”`)}
document.getElementById("pomodoroCount").textContent=appState.pomodoros;updatePomodoroRing();renderAll();setInterval(showSuccessStory,30000);
