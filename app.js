// ===================== 夜のしずく app.js =====================
// データはlocalStorageに保存（同一ブラウザ内で永続化）
const STORAGE_KEY = "yorunoshizuku_entries_v1";
const SETTINGS_KEY = "yorunoshizuku_settings_v1";

const todayStr = (d = new Date()) => {
  const y = d.getFullYear(), m = String(d.getMonth()+1).padStart(2,"0"), day = String(d.getDate()).padStart(2,"0");
  return `${y}-${m}-${day}`;
};

function loadEntries(){
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; }
  catch(e){ return {}; }
}
function saveEntries(data){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}
function loadSettings(){
  try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; }
  catch(e){ return {}; }
}
function saveSettings(s){
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

let entries = loadEntries();
let settings = Object.assign({
  sleepTime: "23:00",
  wakeTime: "07:00",
  notifyBefore: "20",
  notifyNight: true,
  notifyMorning: true
}, loadSettings());

let currentRating = 0;
let currentTodos = []; // {text, done}
let calViewDate = new Date(); // month being viewed in calendar

// ---------------- background stars ----------------
function renderBgStars(){
  const wrap = document.getElementById("bgStars");
  const frag = document.createDocumentFragment();
  for(let i=0;i<40;i++){
    const s = document.createElement("span");
    s.style.left = Math.random()*100+"%";
    s.style.top = Math.random()*100+"%";
    s.style.animationDelay = (Math.random()*3)+"s";
    s.style.opacity = Math.random();
    frag.appendChild(s);
  }
  wrap.appendChild(frag);
}

// ---------------- tab navigation ----------------
function setupTabs(){
  document.querySelectorAll(".tab-btn").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      document.querySelectorAll(".tab-btn").forEach(b=>b.classList.remove("active"));
      document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById("page-"+btn.dataset.page).classList.add("active");
      if(btn.dataset.page === "calendar") renderCalendar();
    });
  });
}

// ---------------- good-things inputs (with mic) ----------------
function renderGoodInputs(existing){
  const wrap = document.getElementById("goodInputs");
  wrap.innerHTML = "";
  const vals = existing || ["", "", ""];
  vals.forEach((val, idx)=>{
    const row = document.createElement("div");
    row.className = "good-item";
    row.innerHTML = `
      <div class="star-mark">✦</div>
      <textarea data-idx="${idx}" placeholder="${idx+1}つ目の良かったこと">${val}</textarea>
      <button class="mic-btn" data-idx="${idx}" type="button">🎤</button>
    `;
    wrap.appendChild(row);
  });
  // add a 4th optional slot
  if(vals.length < 4){
    const addRow = document.createElement("button");
    addRow.className = "btn ghost";
    addRow.style.marginTop = "4px";
    addRow.textContent = "＋ もう1つ追加する";
    addRow.onclick = ()=>{
      const cur = collectGoodValues();
      cur.push("");
      renderGoodInputs(cur);
    };
    wrap.appendChild(addRow);
  }
  setupMicButtons();
}

function collectGoodValues(){
  return Array.from(document.querySelectorAll("#goodInputs textarea")).map(t=>t.value);
}

function setupMicButtons(){
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  document.querySelectorAll(".mic-btn").forEach(btn=>{
    btn.onclick = ()=>{
      if(!SpeechRecognition){
        showToast("この端末では音声入力に対応していません");
        return;
      }
      const idx = btn.dataset.idx;
      const ta = document.querySelector(`#goodInputs textarea[data-idx="${idx}"]`);
      const rec = new SpeechRecognition();
      rec.lang = "ja-JP";
      rec.interimResults = false;
      rec.onstart = ()=> btn.classList.add("listening");
      rec.onend = ()=> btn.classList.remove("listening");
      rec.onerror = ()=> { btn.classList.remove("listening"); showToast("聞き取れませんでした"); };
      rec.onresult = (e)=>{
        const text = e.results[0][0].transcript;
        ta.value = ta.value ? ta.value + " " + text : text;
      };
      rec.start();
    };
  });
}

// ---------------- rating stars ----------------
function setupRatingStars(){
  const buttons = document.querySelectorAll("#ratingStars .star-btn");
  buttons.forEach(btn=>{
    btn.addEventListener("click", ()=>{
      currentRating = parseInt(btn.dataset.v, 10);
      paintRatingStars();
    });
  });
}
function paintRatingStars(){
  document.querySelectorAll("#ratingStars .star-btn").forEach(btn=>{
    btn.classList.toggle("on", parseInt(btn.dataset.v,10) <= currentRating);
  });
}

// ---------------- todo list (today's input page -> tomorrow's todo) ----------------
function renderTodoList(){
  const wrap = document.getElementById("todoList");
  wrap.innerHTML = "";
  if(currentTodos.length === 0){
    wrap.innerHTML = `<div class="empty-state">明日やることを追加しましょう</div>`;
    return;
  }
  currentTodos.forEach((todo, idx)=>{
    const row = document.createElement("div");
    row.className = "todo-item";
    row.innerHTML = `
      <input type="checkbox" ${todo.done ? "checked":""} data-idx="${idx}">
      <span class="${todo.done ? "done":""}">${escapeHtml(todo.text)}</span>
      <button class="del" data-idx="${idx}">✕</button>
    `;
    wrap.appendChild(row);
  });
  wrap.querySelectorAll("input[type=checkbox]").forEach(cb=>{
    cb.onchange = ()=>{
      currentTodos[cb.dataset.idx].done = cb.checked;
      renderTodoList();
    };
  });
  wrap.querySelectorAll(".del").forEach(b=>{
    b.onclick = ()=>{
      currentTodos.splice(parseInt(b.dataset.idx,10),1);
      renderTodoList();
    };
  });
}
function escapeHtml(str){
  const d = document.createElement("div");
  d.textContent = str;
  return d.innerHTML;
}

function setupAddTodo(){
  const input = document.getElementById("newTodoInput");
  const btn = document.getElementById("addTodoBtn");
  const add = ()=>{
    const v = input.value.trim();
    if(!v) return;
    currentTodos.push({text:v, done:false});
    input.value = "";
    renderTodoList();
  };
  btn.onclick = add;
  input.addEventListener("keydown", e=>{ if(e.key === "Enter") add(); });
}

// ---------------- load today's existing entry (if editing same day again) ----------------
function loadTodayIntoForm(){
  const key = todayStr();
  const e = entries[key];
  if(e){
    renderGoodInputs(e.goods && e.goods.length ? e.goods : ["","",""]);
    currentRating = e.rating || 0;
    currentTodos = (e.todos || []).map(t=>({...t}));
  } else {
    renderGoodInputs(["","",""]);
    currentRating = 0;
    currentTodos = [];
  }
  paintRatingStars();
  renderTodoList();
}

// ---------------- save today ----------------
function setupSave(){
  document.getElementById("saveTodayBtn").onclick = ()=>{
    const goods = collectGoodValues().map(v=>v.trim()).filter(v=>v.length>0);
    if(goods.length < 3){
      showToast("良かったことを3つ入力してください");
      return;
    }
    const key = todayStr();
    entries[key] = {
      date: key,
      goods,
      rating: currentRating,
      todos: currentTodos,
      savedAt: new Date().toISOString()
    };
    saveEntries(entries);
    showToast("今日の記録を保存しました ✦");
  };
}

// ---------------- toast ----------------
let toastTimer = null;
function showToast(msg){
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=> t.classList.remove("show"), 2400);
}

// ---------------- calendar ----------------
function renderCalendar(){
  const y = calViewDate.getFullYear();
  const m = calViewDate.getMonth();
  document.getElementById("monthLabel").textContent = `${y}年 ${m+1}月`;

  const grid = document.getElementById("calGrid");
  grid.innerHTML = "";
  ["日","月","火","水","木","金","土"].forEach(d=>{
    const el = document.createElement("div");
    el.className = "dow";
    el.textContent = d;
    grid.appendChild(el);
  });

  const firstDay = new Date(y, m, 1);
  const startWeekday = firstDay.getDay();
  const daysInMonth = new Date(y, m+1, 0).getDate();

  for(let i=0;i<startWeekday;i++){
    const el = document.createElement("div");
    el.className = "cal-day empty";
    grid.appendChild(el);
  }

  const todayKey = todayStr();
  for(let d=1; d<=daysInMonth; d++){
    const dateObj = new Date(y, m, d);
    const key = todayStr(dateObj);
    const entry = entries[key];
    const el = document.createElement("div");
    el.className = "cal-day" + (entry ? " has-entry":"") + (key === todayKey ? " today":"");
    el.innerHTML = `<span>${d}</span>${entry ? '<span class="dot"></span>' : ""}`;
    el.onclick = ()=> openDayModal(key);
    grid.appendChild(el);
  }

  renderWeekSummary();
}

document.addEventListener("DOMContentLoaded", ()=>{
  document.getElementById("prevMonth").onclick = ()=>{
    calViewDate.setMonth(calViewDate.getMonth()-1);
    renderCalendar();
  };
  document.getElementById("nextMonth").onclick = ()=>{
    calViewDate.setMonth(calViewDate.getMonth()+1);
    renderCalendar();
  };
});

function openDayModal(key){
  const entry = entries[key];
  const modal = document.getElementById("dayModal");
  const dateLabel = key.replace(/-/g,"/");
  document.getElementById("modalDate").textContent = dateLabel;
  const body = document.getElementById("modalBody");
  if(!entry){
    body.innerHTML = `<div class="empty-state">この日の記録はありません</div>`;
  } else {
    const starsHtml = "★".repeat(entry.rating||0) + "☆".repeat(5-(entry.rating||0));
    const goodsHtml = (entry.goods||[]).map(g=>`<li>${escapeHtml(g)}</li>`).join("");
    const todosHtml = (entry.todos||[]).map(t=>`<li style="${t.done?'text-decoration:line-through;color:var(--text-sub);':''}">${escapeHtml(t.text)}</li>`).join("") || `<li style="color:var(--text-sub);list-style:none;padding-left:0;">なし</li>`;
    body.innerHTML = `
      <p style="color:var(--star);font-size:18px;margin:0 0 14px;">${starsHtml}</p>
      <h4 style="margin:0 0 8px;font-size:13px;color:var(--text-sub);">良かったこと</h4>
      <ul class="goods" style="margin:0 0 18px;padding:0;">${goodsHtml}</ul>
      <h4 style="margin:0 0 8px;font-size:13px;color:var(--text-sub);">この日のTODO</h4>
      <ul class="goods" style="margin:0;padding:0;">${todosHtml}</ul>
    `;
  }
  modal.classList.add("show");
}
document.getElementById("closeModal").onclick = ()=>{
  document.getElementById("dayModal").classList.remove("show");
};
document.getElementById("dayModal").addEventListener("click", (e)=>{
  if(e.target.id === "dayModal") e.target.classList.remove("show");
});

// ---------------- week averages ----------------
function getWeekStart(date){
  // Week starts on Sunday
  const d = new Date(date);
  d.setDate(d.getDate() - d.getDay());
  d.setHours(0,0,0,0);
  return d;
}

function renderWeekSummary(){
  const list = document.getElementById("weekList");
  const allKeys = Object.keys(entries).sort().reverse(); // most recent first
  if(allKeys.length === 0){
    list.innerHTML = `<div class="empty-state">まだ記録がありません</div>`;
    return;
  }

  // group by week start
  const weeks = {}; // weekStartKey -> {sum, count}
  allKeys.forEach(k=>{
    const entry = entries[k];
    if(!entry || !entry.rating) return;
    const d = new Date(k+"T00:00:00");
    const ws = getWeekStart(d);
    const wsKey = todayStr(ws);
    if(!weeks[wsKey]) weeks[wsKey] = {sum:0,count:0,start:ws};
    weeks[wsKey].sum += entry.rating;
    weeks[wsKey].count += 1;
  });

  const sortedWeeks = Object.keys(weeks).sort().reverse().slice(0,8); // last 8 weeks
  if(sortedWeeks.length === 0){
    list.innerHTML = `<div class="empty-state">星評価のある記録がまだありません</div>`;
    return;
  }

  list.innerHTML = "";
  sortedWeeks.forEach(wsKey=>{
    const w = weeks[wsKey];
    const avg = w.sum / w.count;
    const end = new Date(w.start);
    end.setDate(end.getDate()+6);
    const fmt = (d)=> `${d.getMonth()+1}/${d.getDate()}`;
    const row = document.createElement("div");
    row.className = "week-row";
    const fullStars = Math.round(avg);
    row.innerHTML = `
      <span>${fmt(w.start)} 〜 ${fmt(end)}</span>
      <span><span class="stars-mini">${"★".repeat(fullStars)}${"☆".repeat(5-fullStars)}</span><span class="avg">${avg.toFixed(1)}</span></span>
    `;
    list.appendChild(row);
  });
}

// ---------------- settings ----------------
function loadSettingsIntoForm(){
  document.getElementById("sleepTime").value = settings.sleepTime;
  document.getElementById("wakeTime").value = settings.wakeTime;
  document.getElementById("notifyBefore").value = settings.notifyBefore;
  document.getElementById("notifyNightToggle").checked = settings.notifyNight;
  document.getElementById("notifyMorningToggle").checked = settings.notifyMorning;
  updatePermStatus();
}

function setupSettingsForm(){
  const persist = ()=>{
    settings.sleepTime = document.getElementById("sleepTime").value;
    settings.wakeTime = document.getElementById("wakeTime").value;
    settings.notifyBefore = document.getElementById("notifyBefore").value;
    settings.notifyNight = document.getElementById("notifyNightToggle").checked;
    settings.notifyMorning = document.getElementById("notifyMorningToggle").checked;
    saveSettings(settings);
    scheduleNotifications();
    showToast("設定を保存しました");
  };
  ["sleepTime","wakeTime","notifyBefore"].forEach(id=>{
    document.getElementById(id).addEventListener("change", persist);
  });
  document.getElementById("notifyNightToggle").addEventListener("change", persist);
  document.getElementById("notifyMorningToggle").addEventListener("change", persist);

  document.getElementById("permBtn").onclick = async ()=>{
    if(!("Notification" in window)){
      showToast("この端末では通知に対応していません");
      return;
    }
    const result = await Notification.requestPermission();
    updatePermStatus();
    if(result === "granted"){
      showToast("通知を許可しました");
      scheduleNotifications();
    }
  };

  document.getElementById("exportBtn").onclick = ()=>{
    const blob = new Blob([JSON.stringify(entries, null, 2)], {type:"application/json"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `yorunoshizuku_export_${todayStr()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };
}

function updatePermStatus(){
  const el = document.getElementById("permStatus");
  if(!("Notification" in window)){
    el.textContent = "この端末・ブラウザは通知に対応していません。";
    return;
  }
  const map = {granted:"通知は許可されています ✓", denied:"通知がブロックされています。端末の設定から許可してください。", default:"まだ通知が許可されていません。"};
  el.textContent = map[Notification.permission] || "";
}

// ---------------- notification scheduling (best-effort, while app/tab is open) ----------------
let notifyTimers = [];
function clearNotifyTimers(){
  notifyTimers.forEach(t=>clearTimeout(t));
  notifyTimers = [];
}
function scheduleNotifications(){
  clearNotifyTimers();
  if(!("Notification" in window) || Notification.permission !== "granted") return;

  const now = new Date();

  function msUntil(hhmm, offsetMinutes=0){
    const [h,m] = hhmm.split(":").map(Number);
    const target = new Date();
    target.setHours(h, m, 0, 0);
    target.setMinutes(target.getMinutes() - offsetMinutes);
    if(target <= now) target.setDate(target.getDate()+1);
    return target - now;
  }

  if(settings.notifyNight){
    const ms = msUntil(settings.sleepTime, parseInt(settings.notifyBefore,10));
    notifyTimers.push(setTimeout(()=>{
      new Notification("そろそろおやすみの時間です", {
        body: "今日の良かったことを3つ、記録してみましょう ✦",
        icon: "icon-192.png"
      });
    }, ms));
  }
  if(settings.notifyMorning){
    const ms = msUntil(settings.wakeTime, 0);
    notifyTimers.push(setTimeout(()=>{
      new Notification("おはようございます", {
        body: "今日のTODOリストを確認しましょう ☀",
        icon: "icon-192.png"
      });
    }, ms));
  }
}

// ---------------- init ----------------
function init(){
  renderBgStars();
  setupTabs();
  setupRatingStars();
  setupAddTodo();
  setupSave();
  setupSettingsForm();
  loadTodayIntoForm();
  loadSettingsIntoForm();
  scheduleNotifications();

  if("serviceWorker" in navigator){
    navigator.serviceWorker.register("sw.js").catch(()=>{});
  }
}
document.addEventListener("DOMContentLoaded", init);
