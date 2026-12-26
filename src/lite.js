/* ---- Lite view: just what's next, by what you're doing (ported from the personal app). ---- */
const QM_DONE = {b:"meal:b", l:"meal:l", d:"meal:d", s:"snack"};
/* Meals you save from Lite, so you can pick them again. */
function myMeals(){ return S.myMeals = S.myMeals||[]; }
function addMyMeal(slot, name){
  name = String(name||"").trim(); if(!name) return "";
  const ex = myMeals().find(m=>m.t===slot && m.n.toLowerCase()===name.toLowerCase()); if(ex) return ex.id;
  const id = "my_"+Date.now().toString(36); myMeals().push({id, t:slot, n:name}); return id;
}
function liteRecipe(id){ const mm = (S.myMeals||[]).find(r=>r.id===id); return mm ? {n:mm.n} : recipe(id); }
/* A tick on Today or Quick updates Lite too: meals start their countdowns, Kitchen closes shows as closed, and unticking a supplement puts it back. */
function syncFromTick(key, id, on){
  const lg = dayLog(key), ev = lg.ev = lg.ev||{}, now = fromMins(new Date().getHours()*60+new Date().getMinutes());
  const slot = id==="snack" ? "s" : /^meal:[bld]$/.test(id) ? id.slice(5) : "";
  if(slot){ if(on){ if(!ev[slot]) ev[slot] = now; } else if(!(lg.ate||[]).some(a=>a.m===slot)) delete ev[slot]; }
  if(id==="fastclose"){ if(on){ if(!ev.closed) ev.closed = now; } else delete ev.closed; }
  if(id.startsWith("supp:") && !on && lg.lite){ const sid = id.split(":")[1], ks = Object.keys(lg.lite).filter(x=>x.split("@")[0]===sid);
    const order = x=>{ const a = x.split("@")[1]; const i = LITE_ANCHORS.findIndex(v=>v[0]===a); return i<0?99:i; };
    ks.sort((a,b)=>order(a)-order(b)); if(ks.length) delete lg.lite[ks[ks.length-1]]; }
}
/* An alert while the app is open: a banner, a chime, a buzz where allowed, and a notification if you allowed them. */
let AUDIO = null;
document.addEventListener("pointerdown", ()=>{ try{ if(!AUDIO){ const C = window.AudioContext||window.webkitAudioContext; if(C) AUDIO = new C(); } if(AUDIO && AUDIO.state==="suspended") AUDIO.resume(); }catch(_){} }, true);
function chime(){
  if(S.alertSound===false || !AUDIO) return;
  try{ const t0 = AUDIO.currentTime; [[880,0],[1175,0.18],[880,0.36]].forEach(([f,d])=>{ const o = AUDIO.createOscillator(), g = AUDIO.createGain(); o.type = "sine"; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t0+d); g.gain.exponentialRampToValueAtTime(0.35, t0+d+0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0+d+0.16); o.connect(g); g.connect(AUDIO.destination); o.start(t0+d); o.stop(t0+d+0.18); }); }catch(_){}
}
function alertNow(title, body){
  if(S.alertsOn===false) return;
  let bar = document.getElementById("dueBanner");
  if(!bar){ bar = document.createElement("div"); bar.id = "dueBanner"; bar.setAttribute("role","alert");
    bar.style.cssText = "position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 10px);z-index:9999;background:var(--juniper,#2f6b57);color:#fff;border-radius:14px;padding:14px 16px;box-shadow:0 8px 24px rgba(0,0,0,.25);display:flex;gap:12px;align-items:center;justify-content:space-between;font-weight:600";
    document.body.appendChild(bar); }
  const prev = bar.dataset.lines ? JSON.parse(bar.dataset.lines) : [];
  prev.push(title + (body ? " · " + body : "")); bar.dataset.lines = JSON.stringify(prev.slice(-4));
  bar.innerHTML = `<div>${prev.slice(-4).map(x=>`<div>${esc(x)}</div>`).join("")}</div><button type="button" style="background:#fff;color:#1d3b31;border:0;border-radius:10px;padding:8px 14px;font:inherit;font-weight:700">OK</button>`;
  bar.querySelector("button").onclick = ()=>bar.remove();
  chime(); try{ if(navigator.vibrate) navigator.vibrate([200,100,200]); }catch(_){}
  if("Notification" in window && Notification.permission==="granted"){
    const opts = {body: body||"", tag: "dh-"+title};
    if(navigator.serviceWorker && navigator.serviceWorker.getRegistration) navigator.serviceWorker.getRegistration().then(r=>{ if(r && r.showNotification) r.showNotification(title, opts); else { try{ new Notification(title, opts); }catch(_){} } }).catch(()=>{});
    else { try{ new Notification(title, opts); }catch(_){} }
  }
}
/* Quick tab: what you've eaten today, and a button to log more. */
function quickMealHtml(key){ return `${ateListHtml(key)}<div><button class="btn" data-liteeat="1">Log what I ate</button></div>`; }
const LITE_ANCHORS = [["wake","On waking"],["b","Breakfast"],["l","Lunch"],["s","Snack"],["sunset","Sunset"],["d","Dinner"],["bed","Bedtime"]];
/* Sunset from your location (NOAA's sun equations). With no location set, it guesses from your time zone, so it can be off by half an hour. */
function sunsetMins(d){
  const L = S.loc||{}, lat = L.lat!=null ? Number(L.lat) : 40, lon = L.lon!=null ? Number(L.lon) : -d.getTimezoneOffset()/4;
  const N = Math.round((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()) - Date.UTC(d.getFullYear(),0,1))/864e5)+1, g = 2*Math.PI/365*(N-1), R = Math.PI/180;
  const eq = 229.18*(0.000075+0.001868*Math.cos(g)-0.032077*Math.sin(g)-0.014615*Math.cos(2*g)-0.040849*Math.sin(2*g));
  const dec = 0.006918-0.399912*Math.cos(g)+0.070257*Math.sin(g)-0.006758*Math.cos(2*g)+0.000907*Math.sin(2*g)-0.002697*Math.cos(3*g)+0.00148*Math.sin(3*g);
  const c = Math.cos(90.833*R)/(Math.cos(lat*R)*Math.cos(dec)) - Math.tan(lat*R)*Math.tan(dec);
  if(c<-1 || c>1) return null;
  const ha = Math.acos(c)/R, utc = 720 - 4*(lon - ha) - eq;
  const offset = -new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTimezoneOffset();
  return Math.round(((utc + offset) % 1440 + 1440) % 1440);
}
const liteAt = (a, ev, d)=> a==="sunset" ? (()=>{ const m = sunsetMins(d); return m==null ? null : fromMins(m); })() : ev[a];
const LITE_MEALS = [["b","Breakfast"],["l","Lunch"],["s","Snack"],["d","Dinner"]];
const LITE_AFTER = [[-1,"1 h before"],[-0.5,"30 min before"],[0,"with it"],[0.5,"30 min after"],[1,"1 h after"],[2,"2 h after"],[3,"3 h after"]];
/* "Before" can't wait for you to tap Eating now, so it counts down from the planned time of that meal (or bedtime) on the full app's schedule. */
function litePlanned(a, d){ if(a==="sunset") return sunsetMins(d); const t = a==="bed" ? parseTime((S.rhythm||{}).bed||"") : parseTime((S.times||{})[{b:"breakfast", l:"lunch", s:"snack", d:"dinner"}[a]]||""); return t ? mins(t) : null; }
const PANTRY_NAMES = Object.fromEntries((/*LITEPANTRY*/[]).map(x=>[x[0], x[1]]));
let LITE_SET_OPEN = false;
let LITE = {eat:null, pick:{}, other:"", meal:"", edit:-1, time:"", day:""};
const liteReset = ()=>{ LITE = {eat:null, pick:{}, other:"", meal:"", edit:-1, time:"", day:""}; };
const liteName = a=>(LITE_ANCHORS.find(x=>x[0]===a)||[a,a])[1];
function liteItemName(id, plist){
  if(id.startsWith("n:")) return id.slice(2);
  if(id.startsWith("meal:")){ const r = liteRecipe(id.slice(5)); return r ? r.n : id.slice(5); }
  return ((plist||pantryList()).find(p=>p.id===id)||{n:id}).n;
}
function liteMealOpts(slot){
  const opts = [...(S.myMeals||[]).filter(m=>m.t===slot).map(m=>[m.id, m.n+" (yours)"]), ...recipeOptions(slot)], seen = new Set(opts.map(o=>o[0]));
  const mine = opts.filter(o=>(S.myMeals||[]).some(m=>m.id===o[0])), rest = opts.filter(o=>!mine.includes(o));
  const other = (S.myMeals||[]).filter(m=>!seen.has(m.id) && (m.items||[]).length).map(m=>[m.id, m.n+" (yours, "+((LITE_MEALS.find(x=>x[0]===m.t)||[0,"other"])[1]).toLowerCase()+")"]);
  const all = [...mine, ...rest, ...other], plan = pfDayIds(new Date())[slot], i = all.findIndex(o=>o[0]===plan);
  if(i>0) all.unshift(all.splice(i,1)[0]);
  if(i>=0) all[0] = [all[0][0], all[0][1]+" (planned)"];
  return all;
}
/* Folded Lite sections you opened stay open while you use the page. */
const LITE_FOLDS = new Set();
document.addEventListener("toggle", e=>{ const d = e.target; if(d && d.dataset && d.dataset.litefold){ if(d.open) LITE_FOLDS.add(d.dataset.litefold); else LITE_FOLDS.delete(d.dataset.litefold); } }, true);
function ateListHtml(key, panel){
  const lg = S.log[key]||{}, ate = lg.ate||[];
  if(!ate.length) return "";
  const rows = ate.map((a,i)=>`<div class="lrow"><div><b>${esc((LITE_MEALS.find(m=>m[0]===a.m)||[0,"Meal"])[1])}</b> <small class="muted">${niceTime(a.t)}</small><br><small>${esc(a.items.map(x=>x.n+qLabel(x.q)).join(", ")||"(nothing listed)")}</small></div><span class="chips" style="gap:10px"><button class="linkbtn" data-liteedit="${i}" data-day="${key}">Edit</button><button class="linkbtn" data-liteatedel="${i}" data-day="${key}">Remove</button></span></div>`).join("");
  const lbl = key===ymd(new Date()) ? "Eaten today" : "Eaten that day";
  return panel ? `<details class="panel" data-litefold="ate" ${LITE_FOLDS.has("ate")?"open":""}><summary><b>${lbl}</b> <small class="muted">${ate.length}</small></summary>${rows}</details>` : `<div class="stack" style="gap:4px"><b>${lbl}</b>${rows}</div>`;
}
const liteMealPicks = id=>{ const mm = (S.myMeals||[]).find(x=>x.id===id), o = {}; if(!id) return o;
  if(mm && (mm.items||[]).length) for(const x of mm.items){ const k = x.id||("n:"+x.n); o[k] = (o[k]||0)+(x.q||1); } else o["meal:"+id] = 1; return o; };
const liteMealOut = id=>{ for(const [k,q] of Object.entries(liteMealPicks(id))){ const v = (LITE.pick[k]||0)-q; if(v>0.001) LITE.pick[k] = v; else delete LITE.pick[k]; } };
const liteSavedMeal = ()=> LITE.meal ? (S.myMeals||[]).find(m=>m.id===LITE.meal && (m.items||[]).length) : null;
const liteItems = ()=>{ const plist = pantryList(); return Object.entries(LITE.pick).map(([id,q])=>({id: id.startsWith("n:")?"":id, n:liteItemName(id, plist), q})); };
const LITE_STEPS = [0.25,0.5,0.75,1,1.5,2,2.5,3,4,5,6,8,10];
function fmtQ(q){ q = Number(q)||0; const w = Math.floor(q), f = Math.round((q-w)*4); const fr = ["","¼","½","¾"][f]||""; return (w?String(w):"")+fr || "0"; }
const qLabel = q=> Number(q)===1 ? "" : " × "+fmtQ(q);
function liteStep(q, dir){ q = Number(q)||0; if(dir>0) return LITE_STEPS.find(v=>v>q+1e-9) || q+1; const lower = LITE_STEPS.filter(v=>v<q-1e-9); return lower.length ? lower[lower.length-1] : 0; }
function liteNowM(){ const n = new Date(); return n.getHours()*60+n.getMinutes(); }
function pantryList(){
  let p = null; try{ p = JSON.parse(localStorage.getItem("pantryplanner.v1")||"null"); }catch(_){}
  const have = (p&&p.pantry)||{}, out = [];
  for(const [id,n] of Object.entries(PANTRY_NAMES)) out.push({id, n, have:!!have[id]});
  for(const c of ((p&&p.custom)||[])) out.push({id:c.id, n:c.n, have:!!have[c.id]});
  for(const f of (S.myFoods||[])) if(!out.some(o=>o.n.toLowerCase()===f.n.toLowerCase())) out.push({id:f.id, n:f.n, have:true, mine:true});
  return out.sort((a,b)=>(b.have-a.have) || a.n.localeCompare(b.n));
}
/* Today's supplements by moment. due = minutes after midnight once its moment has happened. */
/* Where each item shows. Unset means the usual: supplements on Lite and Quick; routine steps on Lite when they have a moment or no clock time and aren't waiting on a provider, and not on Quick. */
function showIn(x, where){
  const v = x["in"+where]; if(v===true || v===false) return v;
  const rt = !(S.supplements||[]).includes(x);
  if(where==="Quick") return !rt;
  return !rt || (!x.pending && (!!(x.whens||[]).length || !parseTimes(x.times).length));
}
/* A dose tied to a meal you skip moves to your next meal (breakfast to lunch, lunch to dinner).
   It never moves onto a meal that already has its own dose of the same thing, so nothing doubles up.
   If the day's eating is over and it still isn't taken, it says so; one that goes with food says to eat something first. */
/* "High fiber now": fiber can bind supplements and medicines, so anything not yet taken that falls within the gap after it
   waits until the gap is over. The gap is S.rules.fiberMealMin. It starts blank, and the button only shows once you set it.
   Binders and fiber supplements themselves don't move, and neither does anything you untick "Avoid with fiber" on. */
const liteFiberGap = ()=> Number((S.rules||{}).fiberMealMin)||0;
const isFiberish = s=> !!s.binder || /psyllium|fiber|fibre|inulin|chia|flax|bran/i.test(s.name||"");
const fiberOk = s=> s.fiberOk!=null ? !!s.fiberOk : /sublingual|under the tongue/i.test([s.name,s.how,s.dose].join(" "));
function liteFiberWait(mine, ev){
  if(!ev.fiber || !liteFiberGap()) return; const F = mins(ev.fiber), until = F + liteFiberGap();
  for(const x of mine){
    if(x.rt || x.done || !x.s || isFiberish(x.s) || fiberOk(x.s) || x.due==null || x.due>=until) continue;
    x.due = until; x.wait = false; x.late = false;
    x.note = "High fiber at "+niceTime(ev.fiber)+", so this waits until "+niceTime(fromMins(until))+".";
  }
}
const CARRY_MEALS = ["b","l","d"];
function liteCarry(mine, ev, d){
  const now = liteNowM(), lc = a=> liteName(a).toLowerCase(), over = !!(ev.closed || ev.bed), M = CARRY_MEALS;
  const last = Math.max(-1, ...M.map((m,i)=> ev[m] ? i : -1)); // the latest meal eaten so far today
  for(const x of mine){
    const i = M.indexOf(x.a);
    if(x.done || x.due!=null || i<0 || ev[x.a]) continue;
    const food = typeof withFood==="function" && !x.rt && withFood(x.s);
    const late = msg=>{ x.due = now; x.late = true; x.note = msg; };
    if(last > i){ // a later meal was eaten, so this meal was skipped
      const own = new Set(mine.filter(y=>y!==x && !y.moved).map(y=>y.a)), free = M.slice(i+1).filter(m=>!own.has(m) && !mine.some(y=>y.moved===m));
      const to = free.find(m=>ev[m]);
      if(to){ x.due = mins(ev[to]) + Math.round(Math.max(0, x.h||0)*60); x.moved = to; x.note = "You skipped "+lc(x.a)+", so this moved to "+lc(to)+"."; continue; }
      const next = free.find(m=>M.indexOf(m)>last);
      if(next && !over){ x.wait = true; x.note = "You skipped "+lc(x.a)+", so this moves to "+lc(next)+"."; continue; }
      late(!M.slice(i+1).some(m=>ev[m] && own.has(m)) ? "Not taken yet today"+(food ? ". It goes with food: eat something, then take it." : ".")
        : "You skipped "+lc(x.a)+", and your later meals have their own dose. Don't double up unless your provider says to.");
      continue; }
    if(over){ late("Not taken yet today"+(food ? ". It goes with food: eat something, then take it." : ".")); continue; }
    const pl = litePlanned(x.a, d);
    if(pl!=null && now>=pl){ x.wait = true; x.note = liteName(x.a)+" isn't logged yet. "+(i<M.length-1 ? "If you skip it, this moves to your next meal." : food ? "If you skip it, eat something before bed and take it then." : "Tap Done eating for today if you're skipping it."); }
  }
}
function liteSupps(key){
  const d = parseYmd(key), lg = S.log[key]||{}, ev = lg.ev||{}, done = lg.lite||{}, fdone = lg.done||{}, out = [];
  const {timed, untimed} = itemsFor(d), full = [...timed, ...untimed];
  const rts = (S.on && S.on.routine===false) ? [] : (S.routine||[]).filter(r=>r.active && dueOn(r,d) && showIn(r,"Lite"));
  for(const s of [...S.supplements.filter(x=>showIn(x,"Lite")), ...rts]){
    const rt = !S.supplements.includes(s), pre = rt ? "rt:" : "supp:";
    if(!s.active || s.asNeeded || !dueOn(s,d)) continue;
    const ws = s.whens||[], h = Number(s.afterH)||0, mine = [];
    const kp = (rt?"rt:":"")+s.id;
    if(!ws.length){ const n = rt ? Math.max(1,Math.min(4,parseTimes(s.times).length||Number(s.perDay)||1)) : 1; for(let j=1;j<=n;j++){ const k = kp+"@any"+(j>1?j:""); mine.push({s, rt, a:"", k, due:null, h:0, done:!!done[k]}); } }
    for(const a of ws){ const at = liteAt(a, ev, d); let due, hh = h;
      if(h<0 && a!=="wake"){ const pl = litePlanned(a, d); due = pl!=null ? pl+Math.round(h*60) : null; if(at) due = due==null ? mins(at) : Math.min(due, mins(at)); }
      else { if(h<0) hh = 0; due = at ? mins(at)+Math.round(hh*60) : null; }
      mine.push({s, rt, a, k:kp+"@"+a, due, h:hh, done:!!done[kp+"@"+a]}); }
    liteCarry(mine, ev, d); liteFiberWait(mine, ev);
    /* Ticks on the full checklist count too: each one covers one more of today's doses, earliest first. */
    const fi = full.filter(i=>i.id===pre+s.id || i.id.startsWith(pre+s.id+":")), fd = fi.filter(i=>fdone[i.id]).length;
    let extra = (fi.length && fd===fi.length) ? mine.length : fd - mine.filter(x=>x.done).length;
    for(const x of mine) if(extra>0 && !x.done){ x.done = true; x.viaFull = true; extra--; }
    out.push(...mine);
  }
  return out;
}
/* The routine steps on Today that aren't on Lite (and their catch-ups), folded to one line. Ticks match Today. */
let LITE_REST_OPEN = false;
document.addEventListener("toggle", e=>{ const d = e.target; if(d && d.dataset && d.dataset.literest) LITE_REST_OPEN = d.open; }, true);
function liteRestHtml(key){
  if(typeof qRow!=="function") return "";
  const {timed, untimed} = itemsFor(parseYmd(key)), lg = {done:(S.log[key]||{}).done||{}};
  const rest = [...timed, ...untimed].filter(i=>{ if(i.kind!=="routine" || i.skip) return false;
    const rid = i.routineId || ((/^rt:([^:]+)/.exec(i.id)||[])[1]), r = (S.routine||[]).find(x=>x.id===rid);
    return r && !showIn(r,"Lite"); });
  const left = rest.filter(i=>!lg.done[i.id]);
  if(!left.length) return "";
  return `<details class="panel" data-literest="1" ${LITE_REST_OPEN?"open":""}><summary><b>Rest of today's routine</b> <small class="muted">${left.length} left</small></summary><div class="qlist" style="margin-top:8px">${left.map(i=>qRow(i,key,lg)).join("")}</div></details>`;
}
function liteWhy(x){ return x.a ? (x.h ? (LITE_AFTER.find(v=>v[0]===x.h)||[0,Math.abs(x.h)+(x.h<0?" h before":" h after")])[1]+" "+liteName(x.a).toLowerCase()+(x.h<0&&x.due!=null?" (around "+niceTime(fromMins(x.due))+")":"") : (x.a==="wake"||x.a==="bed" ? liteName(x.a).toLowerCase() : x.a==="sunset" ? "at sunset" : "with "+liteName(x.a).toLowerCase())) : "any time today"; }
function liteIn(m){ const n = Math.max(0, m - liteNowM()), h = Math.floor(n/60); return "in "+(h?h+" h ":"")+(n%60)+" min"; }
/* Also tick it off on the full checklist, so both views agree. */
function liteMarkFull(key, sid){
  const lg = dayLog(key), {timed, untimed} = itemsFor(parseYmd(key));
  const pre = sid.startsWith("rt:") ? "" : "supp:";
  const it = [...timed, ...untimed].find(i=>(i.id===pre+sid || i.id.startsWith(pre+sid+":")) && !lg.done[i.id]);
  if(it) lg.done[it.id] = true;
}
/* A meal's moment (what "with lunch" reminders go by) is the first time you logged that meal. */
function liteEvSync(lg){
  if(!lg || !(lg.ate||[]).length) return;
  const ev = lg.ev = lg.ev||{}, first = {};
  for(const a of lg.ate) if(a.t && (!first[a.m] || a.t < first[a.m])) first[a.m] = a.t;
  for(const m in first) ev[m] = first[m];
}
function liteKitchen(key, on){
  const lg = dayLog(key), {timed, untimed} = itemsFor(parseYmd(key));
  for(const i of [...timed, ...untimed]) if(i.id==="fastclose" || i.id.startsWith("rt:fast")){ if(on) lg.done[i.id] = true; else delete lg.done[i.id]; }
}
function liteRow(x, key, btn){
  return `<div class="lrow"><div><b>${esc(x.s.name)}</b>${suppDose(x.s,new Date())?` <small class="muted">${esc(suppDose(x.s,new Date()))}</small>`:""}<br><small class="muted">${esc(liteWhy(x))}${x.due!=null&&x.due>liteNowM()?" · "+liteIn(x.due):""}${x.note?`<br><span style="${x.late?"color:var(--rust,#a4462e);font-weight:600":""}">${esc(x.note)}</span>`:""}</small></div>${btn?`<button class="btn" data-litedone="${esc(x.k)}" data-sid="${x.rt?"rt:":""}${esc(x.s.id)}" data-day="${key}">Done</button>`:""}</div>`;
}
/* The same "when" settings on Lite, Today and Quick. Full edits and removing live on Supplements & routine. */
const LITE_ROW_OPEN = new Set();
function liteWhenSummary(s){ const ws = s.whens||[]; if(!ws.length) return "not set (any time)"; const h = Number(s.afterH)||0;
  return ws.map(a=>liteName(a)).join(", ") + (h ? " · "+((LITE_AFTER.find(v=>v[0]===h)||[0,""])[1]) : ""); }
document.addEventListener("toggle", e=>{ const d = e.target; if(d && d.dataset && d.dataset.sw){ if(d.open) LITE_ROW_OPEN.add(d.dataset.sw); else LITE_ROW_OPEN.delete(d.dataset.sw); } }, true);
function liteSumRefresh(sid){ const s = S.supplements.find(x=>x.id===sid) || (S.routine||[]).find(x=>x.id===sid), el = document.querySelector(`[data-swsum="${CSS.escape(sid)}"]`); if(s && el) el.textContent = liteWhenSummary(s); }
function liteFeelHtml(key){ return S.checkin ? checkinPanel(key, S.log[key]||{done:{}}) : ""; }
function liteSetWhenHtml(){
  return `<details class="panel" ${LITE_SET_OPEN?"open":""}><summary><b>Set when you do each one</b></summary>
      <small class="muted">Pick the moments for each supplement or routine step, like a walk on waking and at sunset. Routine steps with no moment and no clock time show under Today, whenever it happens. "After" waits that long after you tap the moment, for things like psyllium. "Before" a meal or bedtime counts down from the time planned for it in the full app, and moves up if you eat early.</small>
      <div class="row" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><small class="muted">Sunset today: about ${(()=>{ const m = sunsetMins(new Date()); return m==null?"not known":niceTime(fromMins(m)); })()}${S.loc&&S.loc.lat!=null?" (from your location)":" (a guess from your time zone)"}.</small> <button class="linkbtn" data-liteloc="1">${S.loc&&S.loc.lat!=null?"Update my location":"Use my location"}</button></div>
      ${[...S.supplements.filter(s=>s.active&&!s.asNeeded), ...(S.routine||[]).filter(r=>r.active)].map(s=>`<details data-sw="${esc(s.id)}" ${LITE_ROW_OPEN.has(s.id)?"open":""} style="border-top:1px solid var(--line,#ddd);padding-top:8px"><summary><b>${esc(s.name)}</b> <small class="muted" data-swsum="${esc(s.id)}">${esc(liteWhenSummary(s))}</small></summary><div class="stack" style="gap:4px;margin-top:6px">
        <div class="chips" style="gap:4px 12px">${LITE_ANCHORS.map(([a,n])=>`<label class="inline" style="font-weight:400"><input type="checkbox" data-litewhen="${esc(s.id)}:${a}" ${(s.whens||[]).includes(a)?"checked":""}> ${n}</label>`).join("")}</div>
        ${liteFiberGap() && S.supplements.includes(s) && !isFiberish(s) ? `<label class="inline" style="font-weight:400"><input type="checkbox" data-litefiberok="${esc(s.id)}" ${fiberOk(s)?"":"checked"}> Avoid with fiber <small class="muted">(waits after High fiber now)</small></label>` : ""}
        <label class="inline" style="font-weight:400">Take it <select data-liteafter="${esc(s.id)}">${LITE_AFTER.map(([v,n])=>`<option value="${v}" ${(Number(s.afterH)||0)===v?"selected":""}>${n}</option>`).join("")}</select></label></div></details>`).join("")}
      <div class="stack" style="gap:6px;border-top:1px solid var(--line,#ddd);padding-top:8px"><b>Add a supplement, powder or routine step</b>
        <small class="muted">For something you take every day, like a fiber powder with lunch. Add it here, then tick when you take it.</small>
        <label>Name<input type="text" id="lite-sname" placeholder="e.g. Fiber powder"></label>
        <label>How much<input type="text" id="lite-sdose" placeholder="e.g. 1 scoop in water"></label>
        <label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" id="lite-srt"> It's a routine step, like a walk (not something you take)</label>
        <label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" id="lite-sprn"> Only as needed (no reminders, log it with Took it)</label>
        <label class="inline" style="font-weight:400">Most a day, if there's a limit <input type="number" id="lite-smax" min="0" max="12" style="width:5em" placeholder="none"></label>
        <div><button class="btn" data-liteaddsupp="1">Add it</button></div></div>
      <small class="muted">To remove one or change everything about it, go to <button class="linkbtn" data-goto="supps">More, then Supplements &amp; routine</button>.</small>
    </details>`;
}
/* What you ate vs. what a day needs, with foods from your pantry to add.
   Counts servings from the eaten log (lg.ate): vegetables, protein at each main meal, and fiber foods
   (beans, whole grains, seeds, berries). Goals are yours to change. Suggestions come only from foods
   ticked in your pantry that fit your food rules (the Pantry page writes the ones that don't).
   Grains (quinoa, buckwheat) are suggested for dinner; anything else can go with any meal. */
const ECK_GROUP = {
  veg: "chard spinach zucchini cucumber snappeas asparagus artichoke leeks beets butternut acorn piepumpkin pumpkincan mesclun edamame m_roastveg romaine dandelion endive radicchio microgreens yellowsquash chayote okra scallions chives shallots redonion tomato tomatillo jicama artichokefresh delicata kabocha nopales purslane",
  prot: "chicken bison lamb sablefish trout salmoncan sardines steak beefcheek soupbones m_shredded m_bison m_patties m_meatballs m_barbacoa m_chickenstew m_lambstew peaprotein edamame eggs driedbeans blackbeans chickpeas m_beans beefliver chickenliver groundbeef beefstew elk groundlamb duck salmon cod mackerel anchovies tuna tofu cranberrybeans adzuki",
  /* Beans and lentils count as protein too (about 7 g per ½ cup), as well as fiber. */
  fib: "driedbeans blackbeans chickpeas m_beans quinoa m_quinoa buckwheat m_buckwheat chia m_chiajam psyllium flax pacha sesame sunflower pepitas walnuts raspberries kiwi m_lambstew cranberrybeans adzuki millet amaranth teff gfoats hemp pecansshell walnutsshell hazelnutsshell blueberries blackberries strawberries cacaonibs"
};
/* Mixed dishes count toward more than one group. */
const ECK_ALSO = { m_chickenstew: ["veg"], m_lambstew: ["veg"], m_bison: ["veg"] };
const ECK_WORDS = {
  prot: /\b(chicken|beef|bison|lamb|pork|turkey|fish|salmon|trout|cod|halibut|sardines?|tuna|eggs?|elk|venison|steak|meat|meatballs?|patt(?:y|ies)|shrimp|scallops?|protein|lentils?|chickpeas?|garbanzos?|tofu|tempeh)\b|(?<!green |snap |string )\bbeans?\b/i,
  veg: /\b(salad|greens|kale|chard|spinach|zucchini|squash|cucumbers?|broccoli|cauliflower|cabbage|bok choy|asparagus|lettuce|arugula|celery|veg(?:gie|etable)?s?|sweet potato(?:es)?|yams?|leeks?|beets?|mushrooms?|okra|brussels|green beans|snap peas|radish(?:es)?|fennel|artichokes?|collards?|onions?|shallots?|tomato(?:es)?|carrots?|bell peppers?|eggplants?|jicama|turnips?|rutabagas?)\b/i,
  fib: /\b(beans?|lentils?|chickpeas?|garbanzos?|chia|flax(?:seed)?|psyllium|quinoa|buckwheat|seeds?|berr(?:y|ies)|kiwi|pacha|walnuts?|pecans?|almonds?|hazelnuts?|nuts?|pepitas|oats?|oatmeal)\b/i
};
const ECK_NAMES = { veg: "Vegetables", prot: "Protein", fib: "Fiber" };
/* grainsDinner: grains and oats are only suggested for dinner. On in this app; the shared app starts with it off (any food, any meal). */
const ECK_DEF = { veg: 5, protMeals: 3, fiberG: 0, grainsDinner: 0, protG: 15 };
function eckGoals(){ return Object.assign({}, ECK_DEF, S.eatGoals||{}); }
function eckGroups(it){
  const id = it.id||"", out = new Set();
  for(const [g, ids] of Object.entries(ECK_GROUP)) if((" "+ids+" ").includes(" "+id+" ")) out.add(g);
  for(const g of (ECK_ALSO[id]||[])) out.add(g);
  if(!out.size && !/\b(broth|stock|bouillon|powder|seasoning|sauce)\b/i.test(it.n||"")) for(const [g, re] of Object.entries(ECK_WORDS)) if(re.test(it.n||"")) out.add(g);
  return [...out];
}
/* Your own foods worked out from your recipes (per piece): ECK_MY_FOODS, optional: a copy can define it. Pantry label details do the same job. */
function ECK_KNOWN(){ return typeof ECK_MY_FOODS!=="undefined" ? ECK_MY_FOODS : []; }
const ECK_BAKED = /\b(muffins?|bread|loaf|loaves|cakes?|cupcakes?|cookies?|crackers?|brownies?|pancakes?|waffles?|scones?|biscuits?|bars?|granola|chips)\b/i;
/* Seasonings and liquids aren't a food group, so they aren't listed as "not counted". */
const ECK_SEASON = /\b(garlic|broth|stock|salt|pepper|oil|ghee|butter|lime|lemon|vinegar|herbs?|spices?|cilantro|parsley|basil|ginger|cumin|oregano|thyme|sage|turmeric|sauce|dressing|water|tea|coffee)\b/i;
function ECK_ID_GROUP(id){ return Object.keys(ECK_GROUP).filter(g=>(" "+ECK_GROUP[g]+" ").includes(" "+id+" ")); }
/* A pantry item with label numbers counts by them: 15 g protein or more in what you ate counts as protein for that meal
   (a snack too), and its fiber grams are added. Found by id, or by the same name when typed in. */
/* The protein threshold is a settable goal (protG). */
const ECK_PROT_G_ = ()=>Number(eckGoals().protG)||15;
/* Fiber grams in one serving (½ cup cooked, 1 cup raw leafy, 1 tbsp seeds, 1 slice bread), rounded from USDA FoodData Central.
   Used for foods without a label. */
const ECK_FIBER_ID = { driedbeans:7, m_beans:7, blackbeans:7.5, chickpeas:6, quinoa:2.6, m_quinoa:2.6, buckwheat:2.3, m_buckwheat:2.3,
  chia:4, m_chiajam:4, psyllium:5, flax:2, pacha:2, sesame:1, sunflower:3, pepitas:1.7, walnuts:2, raspberries:4, kiwi:2, persimmon:6,
  artichoke:3, spinach:2, chard:1.8, zucchini:1, cucumber:0.5, snappeas:1.3, asparagus:1.8, leeks:0.5, onion:1, beets:1.7, butternut:3.4,
  acorn:4.5, piepumpkin:3, pumpkincan:3.5, sweetpotato:3.3, m_roastveg:3, edamame:4, mesclun:1, m_chickenstew:4, m_lambstew:6, m_bison:1,
  inulin:3, chickpeaflour:2.5,
  romaine:1, dandelion:1.9, endive:1.6, radicchio:0.4, microgreens:0.5, yellowsquash:1.2, chayote:2.2, okra:2, scallions:0.5, chives:0.1,
  shallots:0.5, redonion:1, tomato:1.2, tomatillo:1.3, jicama:3, artichokefresh:7, delicata:2.5, kabocha:2.5, nopales:2, purslane:0.4,
  cranberrybeans:7.5, adzuki:8, millet:1.1, amaranth:2.6, teff:3.5, gfoats:4, hemp:1, pecansshell:2.7, walnutsshell:2, hazelnutsshell:2.7,
  blueberries:1.8, blackberries:4, strawberries:1.5, cherries:1.5, orange:3, mango:1.5, papaya:1.4, plums:1, apricots:1, figs:1.5,
  watermelon:0.5, honeydew:0.7, banana:1.5, cacaonibs:4.5, bitterchoc:3, buckwheatflour:3, peaprotein:0 };
const ECK_FIBER_WORD = { bean:7, lentil:7.8, chickpea:6, garbanzo:6, chia:4, flax:2, flaxseed:2, psyllium:5, quinoa:2.6, buckwheat:2.3, seed:2, berry:4, berri:4,
  kiwi:2, pacha:2, walnut:2, pecan:2.7, almond:3.5, hazelnut:2.7, nut:2.5, pepita:1.7, oat:4, oatmeal:4, spinach:2, chard:1.8, kale:1.3, collard:2.6, zucchini:1, squash:3.4, cucumber:0.5, broccoli:2.6, cauliflower:1.4, cabbage:1,
  "bok choy":1, asparagu:1.8, lettuce:0.5, arugula:0.3, celery:0.8, leek:0.5, beet:1.7, mushroom:0.9, okra:2, brussel:2, "green bean":2, "snap pea":1.3,
  radish:0.9, fennel:1.4, artichoke:3, onion:1, shallot:0.5, tomato:1.2, carrot:2.3, "bell pepper":1.3, eggplant:1.2, jicama:3, turnip:1.5,
  rutabaga:2, "sweet potato":3.3, yam:3, salad:1.5, green:1.5, veg:2, veggie:2, vegetable:2, edamame:4 };
/* Protein grams in one serving (3 oz cooked meat or fish, 1 egg, ½ cup beans, 1 scoop powder, 1 oz seeds), rounded from USDA FoodData Central.
   An estimate, shown with "about". A label wins over these. */
const ECK_PROT_ID = { chicken:22, bison:22, lamb:22, steak:23, beefcheek:22, groundbeef:21, beefstew:22, elk:23, groundlamb:21, duck:20, beefliver:23, chickenliver:21,
  sablefish:16, trout:20, salmon:20, salmoncan:20, sardines:21, cod:19, mackerel:20, anchovies:20, tuna:22,
  m_shredded:22, m_bison:20, m_patties:15, m_meatballs:20, m_barbacoa:22, m_chickenstew:20, m_lambstew:20, soupbones:5,
  eggs:6, peaprotein:20, edamame:9, tofu:10, driedbeans:7.5, m_beans:7.5, blackbeans:7.5, chickpeas:7, cranberrybeans:8, adzuki:8.5,
  quinoa:4, m_quinoa:4, buckwheat:3, m_buckwheat:3, yogurt:7, feta:4, mozz:6, creamcheese:1, hemp:10, pepitas:9, sunflower:6, walnuts:4, chia:2, sesame:1.6 };
const ECK_PROT_WORD = { chicken:22, beef:22, bison:22, lamb:22, pork:22, turkey:22, steak:23, meat:22, elk:23, venison:23, duck:20, liver:23,
  fish:20, salmon:20, trout:20, cod:19, halibut:20, tuna:22, sardine:21, shrimp:20, scallop:17, egg:6, bean:7.5, lentil:9, chickpea:7, garbanzo:7,
  tofu:10, tempeh:15, meatball:20, patty:15, patti:15, protein:20 };
/* Nuts and seeds add a little protein but don't make a protein meal on their own. */
const ECK_NUT_PROT = { walnut:4, pecan:3, almond:6, hazelnut:4, nut:5, pepita:9, seed:5, oat:5, oatmeal:5, quinoa:4, lentil:9, bean:7.5 };
const eckStem = w=>String(w).toLowerCase().replace(/(?:es|s)$/, "");
/* Fiber grams in one serving of a pantry food: its label, else the table, else the words in its name. */
function eckFiberOf(p){
  const lab = ECK_LABEL(p); if(lab && lab.fiber!=null) return Number(lab.fiber)||0;
  if(ECK_FIBER_ID[p.id]!=null) return ECK_FIBER_ID[p.id];
  const ws = (String(p.n||"").match(new RegExp(ECK_WORDS.veg.source+"|"+ECK_WORDS.fib.source, "gi"))||[]).map(eckStem);
  return ws.length ? Math.max(...ws.map(w=>ECK_FIBER_WORD[w]||0)) : 0;
}
/* The day's fiber goal in grams: yours if you set one, else your fiber ramp for that day, else 30. */
function eckFiberGoal(key){
  const G = eckGoals(); if(G.fiberG) return G.fiberG;
  if(typeof fiberInfo==="function"){ const n = parseInt(fiberInfo(parseYmd(key)).target); if(n) return n; }
  return 30;
}
function ECK_LABEL(it){
  let c = []; try{ c = (JSON.parse(localStorage.getItem("pantryplanner.v1")||"{}").custom)||[]; }catch(_){}
  const n = String(it.n||"").trim().toLowerCase();
  const x = c.find(x=>x.id===it.id) || c.find(x=>x.n && x.n.trim().toLowerCase()===n);
  const l = x && x.label; return l && (l.protein!=null || l.fiber!=null || l.veg!=null) ? l : null;
}
function ECK_READY(){ try{ return JSON.parse(localStorage.getItem("pantryplanner.ready")||"{}")||{}; }catch(_){ return {}; } }
function eckTally(key){
  const ate = ((S.log[key]||{}).ate)||[], t = { veg:0, fib:0, protG:0, protMeals:new Set(), meals:new Set(), ids:new Set(), words:new Set(), unknown:[], labeled:[], rows:[] };
  /* rec: one line per food for the "By meal" list. Protein at any meal or snack counts toward meals with protein (each snack once). */
  const mk = a=>a.m==="s" ? "s"+ate.indexOf(a) : a.m;
  const rec = (a, n, tags, pg, fg, veg, unk)=>{ t.rows.push({m:a.m, t:a.t||"", n, tags:[...new Set(tags)], pg, fg, veg, unk:!!unk}); t.protG += pg; if(tags.includes("prot")) t.protMeals.add(mk(a)); };
  for(const a of ate){
    if(a.m!=="s") t.meals.add(a.m);
    for(const it of (a.items||[])){
      const q = Number(it.q)||1, gs0 = eckGroups(it);
      if(it.id) t.ids.add(it.id);
      const lab = ECK_LABEL(it);
      if(lab){
        // Label numbers win. A label with no protein number falls back to what the food is (bison is still protein).
        const pg = lab.protein!=null ? (Number(lab.protein)||0)*q : (ECK_PROT_ID[it.id]!=null ? ECK_PROT_ID[it.id]*q : gs0.includes("prot") ? 20*q : 0);
        const isP = lab.protein!=null ? pg >= ECK_PROT_G_() : gs0.includes("prot");
        const fg = lab.fiber!=null ? (Number(lab.fiber)||0)*q : eckFiberOf(it)*q, v = lab.veg!=null ? (Number(lab.veg)||0)*q : gs0.includes("veg") ? q : 0;
        t.fib += fg; t.veg += v; t.labeled.push(it.n);
        if(isP) t.protMeals.add(mk(a));
        t.rows.push({m:a.m, t:a.t||"", n:it.n, tags:[...(isP?["prot"]:[]), ...(v?["veg"]:[]), ...(fg>=2?["fib"]:[])], pg, fg, veg:v, label:true}); t.protG += pg;
        continue;
      }
      // A whole meal from your plan counts what's in it: each vegetable about one serving (up to 3), fiber foods up to 2.
      const r = /^meal:/.test(it.id||"") && ECK_READY().r ? (ECK_READY().r[it.id.slice(5)]||null) : null;
      if(r && (r.ids||[]).length){
        const parts = r.ids.map(id=>({id, n:""})), has = g=>parts.filter(x=>eckGroups(x).includes(g)).length;
        for(const id of r.ids) t.ids.add(id);
        const v = Math.min(3, has("veg"))*q, fg = r.ids.reduce((s,id)=>s+(ECK_FIBER_ID[id]||0), 0)*q, pg = r.ids.reduce((s,id)=>s+(ECK_PROT_ID[id]||0), 0)*q;
        t.veg += v; t.fib += fg;
        if(!has("veg") && !has("fib") && !has("prot")) t.unknown.push(it.n);
        rec(a, it.n, [...(has("prot")?["prot"]:[]), ...(v?["veg"]:[]), ...(has("fib")?["fib"]:[])], pg, fg, v);
        continue;
      }
      // Baked goods (squash muffins, crackers) aren't a vegetable serving, and their protein and fiber depend on the recipe:
      // counted only from a label, otherwise shown as unknown rather than guessed.
      const kn = ECK_KNOWN().find(k=>k.re.test(it.n||""));
      if(kn){ const pg = kn.protein*q, fg = kn.fiber*q, v = (kn.veg||0)*q; t.veg += v; t.fib += fg;
        rec(a, it.n, [...(pg>=ECK_PROT_G_()?["prot"]:[]), ...(v?["veg"]:[]), ...(fg>=2?["fib"]:[])], pg, fg, v); t.rows[t.rows.length-1].src = kn.src; continue; }
      if(ECK_BAKED.test(it.n||"") && !ECK_WORDS.prot.test(it.n||"") && !ECK_ID_GROUP(it.id||"").length){ rec(a, it.n, [], 0, 0, 0, true); continue; }
      // Typed foods: find every food word, with or without commas ("beef spinach chard in bone broth" counts beef, spinach and chard).
      // Broth and stock are left out, so "chicken bone broth" isn't counted as chicken.
      if(!it.id || !ECK_ID_GROUP(it.id).length){
        const txt = String(it.n||"").replace(/\b(?:[a-z]+\s+){0,2}(?:broth|stock|bouillon)\b/gi, " ");
        const found = g=>[...new Set((txt.match(new RegExp(ECK_WORDS[g].source, "gi"))||[]).map(w=>w.toLowerCase().replace(/(?:es|s)$/, "")))];
        const v = found("veg"), f = found("fib"), p = found("prot");
        for(const w of [...v, ...f, ...p]) t.words.add(w);
        const vq = Math.min(4, v.length)*q, fg = [...new Set([...v, ...f])].reduce((s,w)=>s+(ECK_FIBER_WORD[w]||0), 0)*q;
        const pg = (p.length ? Math.max(...p.map(w=>ECK_PROT_WORD[w]||ECK_PROT_WORD[eckStem(w)]||15)) : Math.max(0, ...f.map(w=>ECK_NUT_PROT[w]||ECK_NUT_PROT[eckStem(w)]||0)))*q;
        t.veg += vq; t.fib += fg;
        if(!v.length && !f.length && !p.length && !ECK_SEASON.test(txt)) t.unknown.push(it.n);
        rec(a, it.n, [...(p.length?["prot"]:[]), ...(vq?["veg"]:[]), ...(fg>=2?["fib"]:[])], pg, fg, vq);
        continue;
      }
      const gs = gs0, fg = eckFiberOf(it)*q, v = gs.includes("veg") ? q : 0, pg = gs.includes("prot") ? (ECK_PROT_ID[it.id]!=null ? ECK_PROT_ID[it.id] : 20)*q : (ECK_PROT_ID[it.id]||0)*q;
      if(!gs.length) t.unknown.push(it.n);
      t.veg += v; t.fib += fg;
      rec(a, it.n, [...(gs.includes("prot")?["prot"]:[]), ...(v?["veg"]:[]), ...(gs.includes("fib")||fg>=2?["fib"]:[])], pg, fg, v);
    }
  }
  return t;
}
/* One line per meal: what each food counted as, with about how much protein and fiber. */
const ECK_TAGW = { prot:"protein", veg:"vegetable", fib:"fiber" };
function eckByMealHtml(t){
  if(!t.rows.length) return "";
  const order = ["b","l","s","d"], by = {};
  for(const r of t.rows) (by[r.m] = by[r.m]||[]).push(r);
  const ms = Object.keys(by).sort((x,y)=>order.indexOf(x)-order.indexOf(y));
  return `<details style="margin-top:8px"><summary><small>By meal: what counted</small></summary><div class="stack" style="gap:6px;margin-top:4px">${ms.map(m=>{
    const rs = by[m], pg = rs.reduce((s,r)=>s+r.pg,0), fg = rs.reduce((s,r)=>s+r.fg,0), v = rs.reduce((s,r)=>s+r.veg,0);
    return `<div><b>${esc((ECK_SLOTN[m]||m).replace(/^a /,"").replace(/^./,c=>c.toUpperCase()))}</b> <small class="muted">${rs.every(r=>r.unk)?`protein and fiber unknown · ${fmtQ(v)} veg`:`${rs.some(r=>r.unk)?"at least ":"about "}${Math.round(pg)} g protein · ${Math.round(fg)} g fiber · ${fmtQ(v)} veg`}</small>
      <ul style="margin:2px 0 0;padding-left:18px">${rs.map(r=>`<li><small>${esc(r.n||"")}${r.tags.length?` <span class="muted">(${r.tags.map(g=>ECK_TAGW[g]).join(", ")}${r.pg>=1?", about "+Math.round(r.pg)+" g protein":""}${r.label?", from its label":""}${r.src?", "+esc(r.src):""})</span>`:r.unk?` <span class="muted">(protein and fiber unknown: add its label in Pantry to count it)</span>`:` <span class="muted">(not counted)</span>`}</small></li>`).join("")}</ul></div>`; }).join("")}
    <small class="muted">Grams are estimates for one serving (3 oz meat or fish, 1 egg, ½ cup beans), from USDA FoodData Central. A food's label wins.</small></div></details>`;
}
/* Foods you said you don't eat (S.noEat, plus the pantry's list) are left out quietly. */
function eckNoEat(){ const o = Object.assign({}, S.noEat||{}); try{ Object.assign(o, (JSON.parse(localStorage.getItem("pantryplanner.v1")||"{}").noEat)||{}); }catch(_){} return o; }
/* How often each food was logged in the last 30 days, so foods you actually eat come first. */
function eckUsed(){ const u = {}, from = ymd(new Date(Date.now()-30*864e5)); for(const [k,l] of Object.entries(S.log||{})) if(k>=from) for(const a of ((l||{}).ate||[])) for(const it of (a.items||[])) if(it.id) u[it.id] = (u[it.id]||0)+1; return u; }
/* Pantry foods for a group: ticked in the pantry, fit your rules, not already eaten that day. At most 3, the ones you eat most first. */
function eckPantry(g, t){
  const NE = eckNoEat(), U = eckUsed(), byUse = (a,b)=>(U[b.id]||0)-(U[a.id]||0);
  let bad = []; try{ bad = (JSON.parse(localStorage.getItem("pantryplanner.ready")||"{}").bad)||[]; }catch(_){}
  const ok = pantryList().filter(p=>p.have && !p.mine && !NE[p.id] && !bad.includes(p.id) && !t.ids.has(p.id) && ![...t.words].some(w=>new RegExp("\\b"+w+"(?:es|s)?\\b","i").test(p.n)));
  // Fiber: the foods with the most fiber per serving first.
  if(g==="fib") return ok.map(p=>Object.assign({}, p, {fg:eckFiberOf(p)})).filter(p=>p.fg>=2).sort((a,b)=>byUse(a,b) || b.fg-a.fg).slice(0, 3);
  // Protein: skip foods that need hours first (dried beans, flours); ready-to-eat (canned, eggs, cooked, freezer meals) first, then meat and fish, then beans.
  if(g==="prot"){
    const rank = p=>/\b(canned|cooked|leftovers?|smoked|jerky)\b|^(eggs|tuna|sardines|salmoncan|anchovies|yogurt|m_)/i.test(p.id+" "+p.n) ? 0 : (ECK_PROT_ID[p.id]||0)>=15 || /\b(meat|chicken|beef|bison|lamb|fish|turkey|elk)\b/i.test(p.n) ? 1 : 2;
    return ok.filter(p=>eckGroups(p).includes(g) && !/\b(dried|dry|flour)\b/i.test(p.n) && !/^(driedbeans|cranberrybeans|adzuki|chickpeaflour)$/.test(p.id)).sort((a,b)=>byUse(a,b) || rank(a)-rank(b)).slice(0, 3);
  }
  return ok.filter(p=>eckGroups(p).includes(g)).sort(byUse).slice(0, 3);
}
/* Which meal a food goes with: heavier carbs at dinner, cucumber at breakfast, chia and psyllium any time. */
function eckSlot(id, g, t, n){
  if(g==="prot") return ["b","l","d"].find(m=>!t.protMeals.has(m)) || "l";
  if(/^(cucumber|pacha)$/.test(id)) return "b";
  if(/^(chia|psyllium|flax|m_chiajam)$/.test(id)) return "";
  if(g==="fib") return /^(raspberries|kiwi|walnuts|sesame|sunflower|pepitas)$/.test(id) ? "s" : (eckGoals().grainsDinner && /quinoa|buckwheat|oat|rice|millet|grain/i.test(id+" "+(n||""))) ? "d" : "";
  return /^(cucumber|mesclun|snappeas)$/.test(id) ? "l" : "d";
}
const ECK_SLOTN = { b:"breakfast", l:"lunch", s:"a snack", d:"dinner", "":"any time" };
function eckTarget(key){
  const ev = ((S.log[key]||{}).ev)||{}, late = new Date().getHours() >= 19;
  return (ev.closed || late || key!==ymd(new Date())) ? ymd(new Date(parseYmd(key).getTime()+864e5)) : key;
}
function eatCheckHtml(key){
  eckSync(key);
  const ate = ((S.log[key]||{}).ate)||[];
  const plan = ((S.addPlan||{})[key]||[]).filter(x=>!x.done);
  const planHtml = plan.length ? `<section class="panel"><h2>Planned to add today</h2><div class="chips" style="gap:8px">${plan.map(x=>`<button class="btn ghost" data-eckdone="${esc(x.id)}" data-day="${key}" aria-label="Done: ${esc(x.n)}">${esc(x.n)} <small class="muted">${esc(ECK_SLOTN[x.m]||"")}</small></button>`).join("")}</div><small class="muted">Tap one when you've had it. Logging it with Eating now ticks it off too.</small></section>` : "";
  if(!ate.length) return planHtml;
  const G = eckGoals(), t = eckTally(key), tgt = eckTarget(key), isTmrw = tgt!==key;
  const rows = [
    ["veg", t.veg, G.veg, "servings"],
    ["prot", t.protMeals.size, G.protMeals, "meals"],
    ["fib", Math.round(t.fib), eckFiberGoal(key), "g"]
  ];
  const short = rows.filter(r=>r[1] < r[2]);
  const have = new Set(((S.addPlan||{})[tgt]||[]).map(x=>x.id));
  const sum = rows.map(([g,v,goal,u])=>`${ECK_NAMES[g]} ${fmtQ(v)}/${goal}${u==="g"?" g":u==="meals"?" meals":""}`).join(" · ")+` · about ${Math.round(t.protG)} g protein`+(typeof ECK_EXTRA_SUM==="function"?ECK_EXTRA_SUM(key):"");
  const body = short.length ? short.map(([g,v,goal,u])=>{
    const opts = eckPantry(g, t);
    const need = goal - v;
    return `<div class="stack" style="gap:4px;margin-top:8px"><b>${esc(ECK_NAMES[g])}: ${fmtQ(v)} of ${goal} ${u}</b>
      <small class="muted">${g==="prot" ? `Add protein to ${need===1?"one more meal or snack":need+" more meals or snacks"}${(m=>m.length?`, such as ${m.map(x=>ECK_SLOTN[x]).join(" or ")}`:"")(["l","d"].filter(m=>!t.protMeals.has(m)&&!t.meals.has(m)))}.` : u==="g" ? `About ${need} g to go.` : `About ${fmtQ(need)} more ${need===1?"serving":"servings"}.`} ${opts.length ? `Tap to add ${isTmrw?"to tomorrow":"later today"}:` : "Nothing for this is ticked in your pantry yet."}</small>
      ${opts.length?`<div class="chips" style="gap:8px">${opts.map(p=>{ let m = eckSlot(p.id, g, t, p.n); if(!isTmrw && m && t.meals.has(m)) m = ["l","d"].find(x=>!t.meals.has(x)) || ""; return `<button class="btn ${have.has(p.id)?"":"ghost"}" data-eckadd="${esc(p.id)}" data-eckm="${m}" data-day="${key}">${have.has(p.id)?"✓ ":""}${esc(p.n)} <small style="opacity:.75;font-weight:400">${p.fg?`about ${Math.round(p.fg)} g, `:""}${esc(ECK_SLOTN[m])}</small></button><button class="linkbtn" data-ecknoeat="${esc(p.id)}" data-day="${key}" aria-label="I don't eat ${esc(p.n)}" title="I don't eat this">✕</button>`; }).join("")}</div>`:""}</div>`;
  }).join("") : `<p>All three goals met. Nice work.</p>`;
  const fibOpts = [0, 15, 20, 25, 30, 35, 40, 45, 50], rampG = typeof fiberInfo==="function" ? parseInt(fiberInfo(parseYmd(key)).target)||0 : 0;
  const goalsHtml = `<details style="margin-top:8px"><summary><small>Change the goals</small></summary><div class="stack" style="gap:6px">
    ${[["veg","Vegetable servings a day",1,10],["protMeals","Meals with protein",1,4],["protG","Grams of protein (from a label) that count as a protein meal",5,40]].map(([k,l,a,b])=>`<label style="display:flex;gap:8px;align-items:center;font-weight:400">${l}<select data-eckgoal="${k}" style="width:auto">${Array.from({length:b-a+1},(_,i)=>a+i).map(v=>`<option ${v===G[k]?"selected":""}>${v}</option>`).join("")}</select></label>`).join("")}
    <label style="display:flex;gap:8px;align-items:center;font-weight:400">Fiber a day<select data-eckgoal="fiberG" style="width:auto">${fibOpts.map(v=>`<option value="${v}" ${v===(G.fiberG||0)?"selected":""}>${v ? v+" g" : rampG ? `Follow my fiber ramp (${rampG} g)` : "30 g"}</option>`).join("")}</select></label>
    <label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" data-eckgrain="1" ${G.grainsDinner?"checked":""}> Suggest grains and oats for dinner only</label>
    <small class="muted">A vegetable serving is ½ cup cooked or 1 cup raw leafy. Fiber for foods without a label is an estimate for one serving (½ cup beans, grains or vegetables, 1 tbsp seeds), from USDA FoodData Central.</small>
    ${Object.keys(S.noEat||{}).length?`<small class="muted">Not suggested, because you don't eat them: ${Object.entries(S.noEat).map(([id,n])=>`${esc(n)} <button class="linkbtn" data-eckback="${esc(id)}">bring back</button>`).join(", ")}</small>`:""}
    <small class="muted">Foods with a label count by its numbers: ${ECK_PROT_G_()} g protein or more in what you ate counts as a protein meal, and its fiber grams are added. Fiber grams for other foods: ${srcNote("usda-fdc")}${t.labeled.length?` Counted from labels today: ${esc([...new Set(t.labeled)].join(", "))}.`:""}</small>
    ${t.unknown.length?`<small class="muted">Not counted (I couldn't tell what group): ${esc([...new Set(t.unknown)].join(", "))}.</small>`:""}</div></details>`;
  const open = LITE_FOLDS.has("eck");
  return planHtml + `<details class="panel" data-litefold="eck" ${open?"open":""}><summary><b>${isTmrw?"How today looked":"How today is going"}</b><br><small class="muted" style="white-space:normal">${sum}</small></summary>${body}${typeof ECK_EXTRA==="function"?ECK_EXTRA(key):""}${eckByMealHtml(t)}${goalsHtml}</details>`;
}
function eckClick(t){
  const key = t.dataset.day || ymd(new Date());
  if(t.dataset.eckadd){
    const tgt = eckTarget(key), P = (S.addPlan = S.addPlan||{}), list = (P[tgt] = P[tgt]||[]), i = list.findIndex(x=>x.id===t.dataset.eckadd);
    if(i>=0){ list.splice(i,1); toast("Taken off"); }
    else { const p = pantryList().find(x=>x.id===t.dataset.eckadd); list.push({id:t.dataset.eckadd, n:p?p.n:t.dataset.eckadd, m:t.dataset.eckm||""}); toast(`Added for ${tgt===ymd(new Date())?"later today":"tomorrow"}. It shows on Lite.`); }
    for(const k of Object.keys(P)) if(k < ymd(new Date(Date.now()-7*864e5))) delete P[k];
    save(); render(); return true;
  }
  if(t.dataset.ecknoeat){ const id = t.dataset.ecknoeat, p = pantryList().find(x=>x.id===id); (S.noEat = S.noEat||{})[id] = p ? p.n : id;
    for(const l of Object.values(S.addPlan||{})) for(let i=l.length-1;i>=0;i--) if(l[i].id===id && !l[i].done) l.splice(i,1);
    save(); render(); toast(`Won't suggest ${p?p.n:"it"} again`); return true; }
  if(t.dataset.eckback){ delete (S.noEat||{})[t.dataset.eckback]; save(); render(); toast("Back in your suggestions"); return true; }
  if(t.dataset.eckdone){ const it = ((S.addPlan||{})[key]||[]).find(x=>x.id===t.dataset.eckdone); if(it){ it.done = 1; save(); render(); toast(`${it.n}: done`); } return true; }
  return false;
}
function eckChange(t){
  if(t.dataset.eckgrain){ S.eatGoals = Object.assign({}, S.eatGoals||{}, {grainsDinner: t.checked?1:0}); save(); render(); return true; }
  if(!t.dataset.eckgoal) return false;
  S.eatGoals = Object.assign({}, S.eatGoals||{}, {[t.dataset.eckgoal]: Number(t.value)}); save(); render(); return true;
}
/* Logging a planned food with Eating now ticks it off. */
function eckSync(key){
  const list = (S.addPlan||{})[key]; if(!list) return;
  const ids = new Set((((S.log[key]||{}).ate)||[]).flatMap(a=>(a.items||[]).map(x=>x.id)));
  for(const x of list) if(ids.has(x.id)) x.done = 1;
}
/* Foods planned for today go first in the Eating now list. */
function eckFirst(list, key){
  const ids = new Set(((S.addPlan||{})[key]||[]).filter(x=>!x.done).map(x=>x.id));
  return ids.size ? [...list.filter(p=>ids.has(p.id)).map(p=>Object.assign({}, p, {planned:true})), ...list.filter(p=>!ids.has(p.id))] : list;
}

function renderLite(){
  const key = ymd(new Date()), lg = S.log[key]||{done:{}}, ev = lg.ev||{}, now = liteNowM();
  const all = liteSupps(key), open = all.filter(x=>!x.done);
  const dueNow = open.filter(x=>x.due!=null && x.due<=now), soon = [...open.filter(x=>x.due!=null && x.due>now).sort((a,b)=>a.due-b.due), ...open.filter(x=>x.wait)], unset = open.filter(x=>!x.a && !x.rt), rtAny = open.filter(x=>!x.a && x.rt);
  const oz = waterOz(lg), goal = Number(waterGoalNow())||64;
  if(LITE.eat){
    const plist = eckFirst(pantryList(), LITE.day||key), picked = LITE.pick;
    view.innerHTML = `<div class="stack lite">
      <section class="panel"><h2>${LITE.edit>=0?"Change what you ate":LITE.day?"What you ate":"Eating now"}</h2>${LITE.day?`<small class="muted">For ${esc(DAYS_LONG[parseYmd(LITE.day).getDay()])}, ${esc(parseYmd(LITE.day).toLocaleDateString(undefined,{month:"long",day:"numeric"}))}</small>`:""}
        <div class="chips" style="gap:8px">${LITE_MEALS.map(([m,n])=>`<button class="btn ${LITE.eat===m?"":"ghost"}" data-liteslot="${m}">${n}</button>`).join("")}</div>
        <label style="display:flex;gap:8px;align-items:center">What time<input type="time" id="lite-time" value="${esc(LITE.time||fromMins(liteNowM()))}" style="width:auto"></label>
        ${Object.keys(picked).length?`<div class="stack" style="gap:6px">${Object.entries(picked).map(([id,q])=>`<div class="lrow"><b>${esc(liteItemName(id, plist))}</b><span class="chips" style="gap:6px;align-items:center;flex-wrap:nowrap;flex-shrink:0"><button class="btn ghost" data-liteminus="${esc(id)}" aria-label="Less">−</button><select data-liteq="${esc(id)}" aria-label="How much" style="width:auto;min-width:64px">${[...new Set([...LITE_STEPS, Number(q)])].sort((a,b)=>a-b).map(v=>`<option value="${v}" ${v===Number(q)?"selected":""}>${fmtQ(v)}</option>`).join("")}</select><button class="btn ghost" data-liteplus="${esc(id)}" aria-label="More">+</button></span></div>`).join("")}</div>`:`<small class="muted">Pick one of your meals, or tap foods from your pantry. Change the amount with − and +, or pick ¼, ½ and so on.</small>`}
        <label for="lite-other">Something not on the list</label>
        <div style="display:flex;gap:8px"><input type="text" id="lite-other" style="flex:1" value="${esc(LITE.other)}" placeholder="e.g. leftover stew" enterkeyhint="done"><button class="btn" data-liteadd="1">Add</button></div>
        <small class="muted">Added foods stay on your list for next time.</small>
        ${liteSavedMeal()?`<div class="stack" style="gap:6px;border-top:1px solid var(--line,#ddd);padding-top:8px"><small class="muted">This is your saved meal "${esc(liteSavedMeal().n)}". Change foods or amounts above, then:</small><label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" id="lite-upd"> Also update my saved meal</label><div class="chips" style="gap:12px"><button class="linkbtn" data-litemealupd="1">Update the saved meal only (don't log)</button><button class="linkbtn" data-litemealdel="1">Remove it from my meals</button></div></div>`:""}
        ${Object.keys(picked).length && !liteSavedMeal()?`<label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" id="lite-keep"> Save this as a meal I can pick next time</label><input type="text" id="lite-keepname" placeholder="Name it (optional)" aria-label="Meal name">`:""}
        <div class="chips" style="gap:8px"><button class="btn" data-litesave="1">Save</button><button class="btn ghost" data-litecancel="1">Cancel</button></div>
      </section>
      ${(()=>{ const mo = liteMealOpts(LITE.eat); return `<section class="panel"><h2>Your meals</h2>${mo.length?`<div class="stack" style="gap:4px">${mo.map(([id,n])=>`<button class="lpick ${LITE.meal===id?"on":""}" data-litemeal="${esc(id)}">${esc(n)}</button>`).join("")}</div>`:`<small class="muted">None yet for this meal. Pick foods below and tick "Save this as a meal".</small>`}</section>`; })()}
      <section class="panel"><h2>From your pantry</h2>
        <input type="search" id="lite-q" style="width:100%;padding:10px;font-size:16px;border-radius:10px;border:1px solid var(--line,#ccc)" placeholder="Find a food…" aria-label="Find a food">
        <div class="stack" style="gap:4px" id="lite-plist">${plist.map(p=>`<button class="lpick ${picked[p.id]?"on":""}" data-litepick="${esc(p.id)}" data-n="${esc(p.n.toLowerCase())}">${esc(p.n)}${p.planned?` <small class="muted">planned</small>`:""}${p.mine?` <small class="muted">yours</small>`:p.have?"":` <small class="muted">not in pantry</small>`}${picked[p.id]?` <b>× ${esc(fmtQ(picked[p.id]))}</b>`:""}</button>`).join("")}</div>
      </section></div>`;
    return;
  }
  // One chip per thing you ate, at its own time, plus the other moments (on waking, sunset, bedtime, kitchen closed).
  liteEvSync(lg);
  const ateL = lg.ate||[], evChips = [];
  ateL.forEach((a,i)=>{ const n = (LITE_ANCHORS.find(([k])=>k===a.m)||[,"Ate"])[1]; evChips.push([a.t||"", `<span class="chip">${esc(n)} <input type="time" class="evtime" data-liteatetime="${i}" value="${esc(a.t||"")}" aria-label="${esc(n)} time, tap to change"></span>`]); });
  for(const [a,n] of [...LITE_ANCHORS, ["closed","Kitchen closed"], ["fiber","High fiber"]]) if(ev[a] && !ateL.some(x=>x.m===a)) evChips.push([ev[a], `<span class="chip">${esc(n)} <input type="time" class="evtime" data-liteevtime="${a}" value="${esc(ev[a])}" aria-label="${esc(n)} time, tap to change"> <button class="linkbtn" data-liteunev="${a}" aria-label="Undo ${esc(n)}" style="margin-left:6px;font-size:1.5rem;line-height:1;font-weight:700;min-width:32px;min-height:32px;padding:0 4px;text-decoration:none">×</button></span>`]);
  const evLine = evChips.sort((x,y)=>x[0].localeCompare(y[0])).map(x=>x[1]).join(" ");
  view.innerHTML = `<div class="stack lite">
    <section class="panel"><div class="lbig">
      ${ev.wake?"":`<button class="btn" data-liteev="wake">I'm up</button>`}
      <button class="btn" data-liteeat="1">Eating now</button>
      ${ev.closed?"":`<button class="btn ghost" data-liteclosed="1">Done eating for today</button>`}
      ${ev.bed?"":`<button class="btn ghost" data-liteev="bed">Going to bed</button>`}
      ${liteFiberGap() ? `<button class="btn ghost" data-liteev="fiber" title="Supplements and medicines not yet taken wait until ${esc(String(liteFiberGap()))} minutes after now">High fiber now</button>` : ""}
    </div>${evLine?`<div class="chips" style="gap:6px;margin-top:8px">${evLine}</div>`:""}</section>
    ${typeof backupNudge==="function"?backupNudge():""}
    <section class="panel"><h2>${dueNow.length?"Take now":"Nothing due right now"}</h2>
      ${dueNow.map(x=>liteRow(x,key,true)).join("")}
      ${soon.length?`<h3 style="margin:8px 0 0">Coming up</h3>${soon.map(x=>liteRow(x,key,false)).join("")}`:""}
      ${!dueNow.length&&!soon.length?`<small class="muted">Tap I'm up or Eating now, and what goes with it shows here.</small>`:""}
    </section>
    ${waterPanel(lg, waterGoalNow())}
    ${liteFeelHtml(key)}
    ${bmHtml(key, lg)}
    ${prnHtml(key, lg)}
    ${ateListHtml(key, true)}
    ${eatCheckHtml(key)}
    ${rtAny.length?`<details class="panel" data-litefold="any" ${LITE_FOLDS.has("any")?"open":""}><summary><b>Today, whenever it happens</b> <small class="muted">${rtAny.length} left</small></summary>${rtAny.map(x=>liteRow(x,key,true)).join("")}</details>`:""}
    ${unset.length?`<details class="panel"><summary><b>Any time today (${unset.length})</b></summary>${unset.map(x=>liteRow(x,key,true)).join("")}</details>`:""}
    ${liteRestHtml(key)}
    ${liteSetWhenHtml()}
    <details class="panel"><summary><b>Alerts while the app is open</b></summary>
      <label class="inline" style="font-weight:400"><input type="checkbox" data-alert="alertsOn" ${S.alertsOn===false?"":"checked"}> Show a banner when something comes due</label>
      <label class="inline" style="font-weight:400"><input type="checkbox" data-alert="alertSound" ${S.alertSound===false?"":"checked"}> Play a chime</label>
      <div class="chips" style="gap:8px"><button class="btn ghost" id="notifyBtn">Allow notifications</button><button class="btn ghost" data-alerttest="1">Test it</button></div>
      <small class="muted">This only works while the app is open on screen. iPhone doesn't let web apps buzz, and the chime follows your ringer switch. If you allow notifications, iPhone also shows one at the top.</small>
    </details>
    ${typeof openOnHtml==="function"?`<div>${openOnHtml("lite")}</div>`:""}
  </div>`;
}
function liteAddFood(){
  const el = document.getElementById("lite-other"), n = ((el||{}).value||"").trim(); if(!n) return false;
  const ex = pantryList().find(o=>o.n.toLowerCase()===n.toLowerCase());
  let id = ex ? ex.id : "";
  if(!id){ id = "f_"+Date.now().toString(36); (S.myFoods = S.myFoods||[]).push({id, n}); save(); }
  LITE.pick[id] = (LITE.pick[id]||0)+1; LITE.other = ""; el.value = ""; return true;
}
function liteClick(t){
  const key = LITE.day || (t.dataset && t.dataset.day) || ymd(new Date());
  if(t.dataset.liteev){ const lg = dayLog(key); (lg.ev=lg.ev||{})[t.dataset.liteev] = fromMins(liteNowM()); save(); render(); toast((t.dataset.liteev==="wake"?"Good morning":t.dataset.liteev==="fiber"?"Supplements and medicines not taken yet wait "+liteFiberGap()+" minutes":"Good night")+". Wrong time? Tap the time under the buttons to change it, or × to undo."); return true; }
  if(t.dataset.liteclosed){ const lg = dayLog(key); (lg.ev=lg.ev||{}).closed = fromMins(liteNowM()); liteKitchen(key, true); save(); render(); toast("Kitchen closed. Ticked in the full app too."); return true; }
  if(t.dataset.liteunev){ const lg = dayLog(key); if(lg.ev) delete lg.ev[t.dataset.liteunev]; if(t.dataset.liteunev==="closed") liteKitchen(key, false); if(QM_DONE[t.dataset.liteunev] && !(lg.ate||[]).some(a=>a.m===t.dataset.liteunev)) delete lg.done[QM_DONE[t.dataset.liteunev]]; save(); render(); return true; }
  if(t.dataset.liteloc){ if(!navigator.geolocation){ toast("This phone can't share its location"); return true; }
    navigator.geolocation.getCurrentPosition(pos=>{ S.loc = {lat:Math.round(pos.coords.latitude*100)/100, lon:Math.round(pos.coords.longitude*100)/100}; LITE_SET_OPEN = true; save(); render(); LITE_SET_OPEN = false; toast("Sunset is now set for where you are"); },
      ()=>toast("Couldn't get your location. Sunset stays a guess."), {timeout:15000, maximumAge:864e5}); return true; }
  if(t.dataset.liteeat){ const ev = (S.log[key]||{}).ev||{}; LITE = {eat:(LITE_MEALS.find(([m])=>!ev[m])||["s"])[0], pick:{}, other:"", meal:"", edit:-1, time:"", day:(key===ymd(new Date())?"":key)}; render(); window.scrollTo(0,0); return true; }
  if(t.dataset.liteslot){ LITE.eat = t.dataset.liteslot; if(LITE.meal && LITE.edit<0){ liteMealOut(LITE.meal); LITE.meal = ""; } LITE.other = (document.getElementById("lite-other")||{}).value||""; render(); return true; }
  const pk = t.closest && t.closest("[data-litepick]");
  if(pk){ const id = pk.dataset.litepick; LITE.pick[id] = (LITE.pick[id]||0)+1; LITE.other = (document.getElementById("lite-other")||{}).value||""; const y = window.scrollY; render(); window.scrollTo(0,y); return true; }
  const mp = t.closest && t.closest("[data-litemeal]");
  if(mp){ const id = mp.dataset.litemeal, mm = (S.myMeals||[]).find(x=>x.id===id), r = liteRecipe(id);
    LITE.other = (document.getElementById("lite-other")||{}).value||"";
    /* Picking a meal adds its foods to what you already picked; picking another (or the same again) swaps out only that meal's foods. */
    liteMealOut(LITE.meal);
    if(LITE.meal===id) LITE.meal = "";
    else { LITE.meal = id; for(const [k,q] of Object.entries(liteMealPicks(id))) LITE.pick[k] = (LITE.pick[k]||0)+q; }
    render(); window.scrollTo(0,0); return true; }
  if(t.dataset.liteplus||t.dataset.liteminus){ const id = t.dataset.liteplus||t.dataset.liteminus; LITE.pick[id] = liteStep(LITE.pick[id], t.dataset.liteplus?1:-1); if(LITE.pick[id]<=0) delete LITE.pick[id]; LITE.other = (document.getElementById("lite-other")||{}).value||""; render(); return true; }
  if(t.dataset.liteedit!==undefined){ const a = ((S.log[key]||{}).ate||[])[+t.dataset.liteedit]; if(!a) return true;
    LITE = {eat:a.m, pick:{}, other:"", meal:a.meal||"", edit:+t.dataset.liteedit, time:a.t, day:(key===ymd(new Date())?"":key)}; for(const x of a.items) LITE.pick[x.id||("n:"+x.n)] = (LITE.pick[x.id||("n:"+x.n)]||0)+(x.q||1);
    render(); window.scrollTo(0,0); return true; }
  if(t.dataset.litemealupd){ const sm = liteSavedMeal(); if(sm){ liteAddFood(); sm.items = liteItems(); save(); toast("Updated \u201c"+sm.n+"\u201d"); } liteReset(); render(); return true; }
  if(t.dataset.litemealdel){ const sm = liteSavedMeal(); if(sm){ S.myMeals = S.myMeals.filter(m=>m!==sm); save(); toast("Removed \u201c"+sm.n+"\u201d from your meals"); } LITE.meal = ""; render(); return true; }
  if(t.dataset.alerttest){ alertNow("Test alert", "This is how a due item looks"); return true; }
  if(t.dataset.liteaddsupp){ const g = id=>((document.getElementById(id)||{}).value||"").trim(), name = g("lite-sname");
    if(!name){ toast("Type a name first"); return true; }
    if((document.getElementById("lite-srt")||{}).checked){ const id = "r"+Date.now(); (S.routine=S.routine||[]).push({id, name, how:g("lite-sdose"), times:"", days:[], active:true, pending:false, notes:"", where:"home", whens:[]});
      LITE_ROW_OPEN.add(id); LITE_SET_OPEN = true; save(); render(); LITE_SET_OPEN = false; const el = document.querySelector(`[data-sw="${CSS.escape(id)}"]`); if(el) el.scrollIntoView({block:"center"}); toast("Added. Tick when you do it, like On waking or Sunset."); return true; }
    const prn = !!(document.getElementById("lite-sprn")||{}).checked, mx = Number(g("lite-smax"))||0;
    S.supplements.push(Object.assign({id:"s"+Date.now(), name, dose:g("lite-sdose"), times:"", how:"", binder:false, active:true, pending:false, notes:"", where:"home", whens:[]}, prn?{asNeeded:true, maxPerDay:mx||""}:{}));
    if(prn){ save(); render(); toast("Added. Tap Took it under As needed when you take it."); return true; }
    LITE_ROW_OPEN.add(S.supplements[S.supplements.length-1].id); LITE_SET_OPEN = true; save(); render(); LITE_SET_OPEN = false;
    const row = [...document.querySelectorAll("[data-litewhen]")].pop(); if(row) row.scrollIntoView({block:"center"});
    toast("Added. Now tick when you take it."); return true; }
  if(t.dataset.liteadd){ if(liteAddFood()){ render(); toast("Added"); } else toast("Type a food first"); return true; }
  if(t.dataset.litecancel){ liteReset(); render(); return true; }
  if(t.dataset.litesave){
    const other = ((document.getElementById("lite-other")||{}).value||"").trim(), plist = pantryList();
    const items = liteItems();
    if(other && liteAddFood()) return liteClick(t);
    const lg = dayLog(key), m = LITE.eat, t0 = ((document.getElementById("lite-time")||{}).value||"").slice(0,5) || fromMins(liteNowM());
    const old = LITE.edit>=0 && (lg.ate||[])[LITE.edit] ? lg.ate[LITE.edit] : null;
    lg.ev = lg.ev||{};
    if(old && old.m!==m && lg.ev[old.m]===old.t && !(lg.ate||[]).some((a,i)=>i!==LITE.edit && a.m===old.m)) delete lg.ev[old.m];
    if(!lg.ev[m] || (old && lg.ev[m]===old.t) || !(lg.ate||[]).some((a,i)=>i!==LITE.edit && a.m===m)) lg.ev[m] = t0;
    const entry = LITE.meal ? {m, t:t0, items, meal:LITE.meal} : {m, t:t0, items};
    if(old) lg.ate[LITE.edit] = entry; else (lg.ate=lg.ate||[]).push(entry);
    lg.ate.sort((a,b)=>(a.t||"").localeCompare(b.t||""));
    liteEvSync(lg);
    // Eating after the kitchen closed opens it again, so "Done eating for today" is back.
    let reopened = false;
    if(lg.ev.closed && t0 > lg.ev.closed){ delete lg.ev.closed; liteKitchen(key, false); if(typeof closedSync==="function") closedSync(key, ""); reopened = true; }
    const upd = document.getElementById("lite-upd"), sm = liteSavedMeal(); if(upd && upd.checked && sm) sm.items = items.map(x=>({id:x.id, n:x.n, q:x.q}));
    if(QM_DONE[m]) lg.done[QM_DONE[m]] = true;
    const keep = document.getElementById("lite-keep"), kname = ((document.getElementById("lite-keepname")||{}).value||"").trim();
    let kept = "";
    if(keep && keep.checked && items.length){ const nm = kname || items.map(x=>x.n).join(", "); const id = addMyMeal(m, nm); const mm = myMeals().find(x=>x.id===id); if(mm){ mm.items = items.map(x=>({id:x.id, n:x.n, q:x.q})); kept = nm; } }
    liteReset(); save(); render(); window.scrollTo(0,0); toast(kept ? "Saved, and \u201c"+kept+"\u201d is now one of your meals." : reopened ? "Saved. Kitchen is open again; tap Done eating for today when you're finished." : (TAB==="lite" ? "Saved. What goes with it is at the top." : "Saved.")); return true; }
  if(t.dataset.litedone){ const lg = dayLog(t.dataset.day); (lg.lite=lg.lite||{})[t.dataset.litedone] = true; liteMarkFull(t.dataset.day, t.dataset.sid); save(); render(); return true; }
  if(t.dataset.liteatedel!==undefined){ const lg = dayLog(key), gone = (lg.ate||[]).splice(+t.dataset.liteatedel,1)[0];
    if(gone && !(lg.ate||[]).some(a=>a.m===gone.m)){ if(QM_DONE[gone.m]) delete lg.done[QM_DONE[gone.m]]; if(lg.ev) delete lg.ev[gone.m]; }
    liteEvSync(lg); save(); render(); return true; }
  if(t.dataset.litefull){ TAB = "today"; render(); window.scrollTo(0,0); return true; }
  return false;
}
function liteChange(t){
  if(t.dataset.liteatetime!==undefined){ const key = LITE.day || ymd(new Date()), lg = dayLog(key), a = (lg.ate||[])[+t.dataset.liteatetime]; if(!a || !t.value) return true;
    a.t = t.value; lg.ate.sort((x,y)=>(x.t||"").localeCompare(y.t||"")); liteEvSync(lg); save(); render(); toast("Changed to "+niceTime(t.value)); return true; }
  if(t.dataset.liteevtime){ const a = t.dataset.liteevtime, key = LITE.day || ymd(new Date()), lg = dayLog(key); if(!t.value) return true; (lg.ev=lg.ev||{})[a] = t.value; save(); render(); toast("Changed to "+niceTime(t.value)); return true; }
  if(t.dataset.alert){ S[t.dataset.alert] = t.checked; save(); return true; }
  if(t.dataset.liteq){ const v = Number(t.value); if(v>0) LITE.pick[t.dataset.liteq] = v; LITE.other = (document.getElementById("lite-other")||{}).value||""; render(); return true; }
  if(t.dataset.litefiberok){ const s = S.supplements.find(x=>x.id===t.dataset.litefiberok); if(s){ s.fiberOk = !t.checked; save(); render(); toast(t.checked ? s.name+" waits after high fiber" : s.name+" stays put after high fiber"); } return true; }
  if(t.dataset.litewhen){ const [sid,a] = t.dataset.litewhen.split(":"), s = S.supplements.find(x=>x.id===sid) || (S.routine||[]).find(x=>x.id===sid); if(!s) return true;
    s.whens = (s.whens||[]).filter(x=>x!==a); if(t.checked) s.whens.push(a); s.whens.sort((x,y)=>LITE_ANCHORS.findIndex(v=>v[0]===x)-LITE_ANCHORS.findIndex(v=>v[0]===y)); save(); liteSumRefresh(sid); return true; }
  if(t.dataset.liteafter){ const s = S.supplements.find(x=>x.id===t.dataset.liteafter) || (S.routine||[]).find(x=>x.id===t.dataset.liteafter); if(s){ s.afterH = Number(t.value)||0; save(); liteSumRefresh(s.id); } return true; }
  return false;
}
view.addEventListener("keydown", e=>{ if(e.target.id==="lite-other" && e.key==="Enter"){ e.preventDefault(); if(liteAddFood()){ render(); const o = document.getElementById("lite-other"); if(o) o.focus(); } } });
view.addEventListener("input", e=>{ if(e.target.id==="lite-time"){ LITE.time = e.target.value; return; } if(e.target.id!=="lite-q") return; const q = e.target.value.trim().toLowerCase();
  for(const b of document.querySelectorAll("#lite-plist [data-litepick]")) b.style.display = !q || b.dataset.n.includes(q) ? "" : "none"; });
setInterval(()=>{ if(TAB==="lite" && !LITE.eat && !document.querySelector("#view input:focus, #view select:focus") && !document.querySelector("#view details[open]")) render(); }, 60000);
/* Saturated fat and the week's protein mix. Off until you set a daily limit (eatGoals.satFatG); the weekly counts show only once you set them.
   Grams per serving (3 to 4 oz meat or fish, 1 oz cheese, 2 tbsp cream cheese, 1 egg, 1 tbsp butter), rounded from USDA FoodData Central.
   A label's saturated fat wins. kind: red = red meat meal, fish, cheese = a cheese serving. */
const SAT_ID = { chicken:1, bison:3.5, lamb:8, steak:5, beefcheek:5, groundbeef:7, beefstew:5, elk:1.5, groundlamb:9, duck:4, beefliver:1.5, chickenliver:1,
  sablefish:3, trout:1.5, salmon:2.5, salmoncan:1.5, sardines:1.5, cod:0.2, mackerel:3, anchovies:1, tuna:0.3,
  m_shredded:5, m_bison:3.5, m_patties:6, m_meatballs:6, m_barbacoa:5, m_chickenstew:1.5, m_lambstew:6, soupbones:1,
  eggs:1.6, yogurt:2.5, feta:4, mozz:4, creamcheese:6, tofu:1, edamame:0.5, walnuts:1.7, pepitas:1.7, sunflower:1.3, hemp:1, cacaonibs:4, bitterchoc:5 };
const SAT_KIND = { bison:"red", lamb:"red", steak:"red", beefcheek:"red", groundbeef:"red", beefstew:"red", elk:"red", groundlamb:"red", beefliver:"red",
  m_shredded:"red", m_bison:"red", m_patties:"red", m_meatballs:"red", m_barbacoa:"red", m_lambstew:"red",
  sablefish:"fish", trout:"fish", salmon:"fish", salmoncan:"fish", sardines:"fish", cod:"fish", mackerel:"fish", anchovies:"fish", tuna:"fish",
  feta:"cheese", mozz:"cheese", creamcheese:"cheese" };
/* Typed words, most specific first; each match is taken out before the next is looked for. */
const SAT_WORDS = [
  [/\bcream cheese\b/i, 6, "cheese"], [/\b(?:fresh )?mozzarella\b/i, 4, "cheese"], [/\bfeta\b/i, 4, "cheese"], [/\b(?:goat|parmesan|cheddar|swiss|jack)? ?cheese\b/i, 5, "cheese"],
  [/\bgyros?(?: meat)?\b/i, 8, "red"], [/\bground (?:beef|lamb)\b|\bburgers?\b/i, 7, "red"], [/\blamb\b/i, 8, "red"], [/\b(?:bacon|sausages?|pork belly)\b/i, 6, "red"],
  [/\bsteak\b|\bbeef\b|\bpork\b/i, 5, "red"], [/\bbison\b|\bbuffalo\b/i, 3.5, "red"], [/\belk\b|\bvenison\b/i, 1.5, "red"],
  [/\bsalmon\b|\bmackerel\b|\bsablefish\b/i, 2.5, "fish"], [/\bsardines?\b|\btrout\b|\banchov(?:y|ies)\b/i, 1.5, "fish"], [/\btuna\b|\bcod\b|\bhalibut\b|\bshrimp\b|\bscallops?\b|\bfish\b/i, 0.5, "fish"],
  [/\bchicken thighs?\b|\bdark meat\b|\bduck\b/i, 3, ""], [/\bchicken\b|\bturkey\b/i, 1, ""], [/\beggs?\b/i, 1.6, ""],
  [/\bbutter\b|\bghee\b/i, 7, ""], [/\bcoconut\b/i, 10, ""], [/\byogurt\b/i, 2.5, ""], [/\bwalnuts?\b|\bpecans?\b|\bnuts\b/i, 1.7, ""]
];
function satLabel(it){
  let c = []; try{ c = (JSON.parse(localStorage.getItem("pantryplanner.v1")||"{}").custom)||[]; }catch(_){}
  const n = String(it.n||"").trim().toLowerCase(), x = c.find(x=>x.id===it.id) || c.find(x=>x.n && x.n.trim().toLowerCase()===n);
  const v = x && x.label && x.label.satFat; return v==null || v==="" || isNaN(+v) ? null : +v;
}
/* One food: [grams, kinds]. */
function satOf(it){
  const q = Number(it.q)||1, lab = satLabel(it);
  if(lab!=null) return [lab*q, []];
  if(SAT_ID[it.id]!=null) return [SAT_ID[it.id]*q, SAT_KIND[it.id] ? [SAT_KIND[it.id]] : []];
  let txt = String(it.n||"").replace(/\b(?:[a-z]+\s+){0,2}(?:broth|stock|bouillon)\b/gi, " "), g = 0; const kinds = [];
  for(const [re, v, k] of SAT_WORDS) if(re.test(txt)){ g += v; if(k) kinds.push(k); txt = txt.replace(new RegExp(re.source, "gi"), " "); }
  return [g*q, kinds];
}
function satDay(key){
  const ate = ((S.log[key]||{}).ate)||[], out = { g:0, red:0, fish:0, cheese:0, top:[] };
  for(const a of ate){ const kinds = new Set();
    for(const it of (a.items||[])){ const [g, ks] = satOf(it); out.g += g; if(g>=3) out.top.push([it.n, g]);
      for(const k of ks){ if(k==="cheese") out.cheese += Number(it.q)||1; else kinds.add(k); } }
    for(const k of kinds) out[k]++; }
  return out;
}
function satGoals(){ const G = S.eatGoals||{}; return { sat:Number(G.satFatG)||0, red:Number(G.weekRed)||0, fish:Number(G.weekFish)||0, cheese:Number(G.weekCheese)||0 }; }
function satWeek(key){
  const w = { red:0, fish:0, cheese:0, cheeseRedDays:0 }, d0 = parseYmd(key);
  for(let i=0;i<7;i++){ const k = ymd(new Date(d0.getTime()-i*864e5)), d = satDay(k); w.red += d.red; w.fish += d.fish; w.cheese += d.cheese; if(d.cheese && d.red) w.cheeseRedDays++; }
  return w;
}
function satExtraSum(key){ const G = satGoals(); if(!G.sat) return ""; return ` · about ${Math.round(satDay(key).g)}/${G.sat} g sat fat`; }
function satExtra(key){
  const G = satGoals();
  const sel = (k, lab, opts, v)=>`<label style="display:flex;gap:8px;align-items:center;font-weight:400">${lab}<select data-eckgoal="${k}" style="width:auto">${opts.map(o=>`<option value="${o}" ${o===v?"selected":""}>${o===0?(k==="satFatG"?"Off":"Not set"):o}</option>`).join("")}</select></label>`;
  const setHtml = `<details><summary><small>Saturated fat and the week's mix${G.sat?": change":" (optional)"}</small></summary><div class="stack" style="gap:6px">
    ${sel("satFatG","Saturated fat a day (g)",[0,8,10,12,13,15,18,20],G.sat)}
    ${sel("weekRed","Red meat meals a week, at most",[0,1,2,3,4,5,7],G.red)}
    ${sel("weekFish","Fish meals a week, at least",[0,1,2,3,4,5,7],G.fish)}
    ${sel("weekCheese","Cheese servings a week, at most",[0,1,2,3,4,5,7],G.cheese)}
    <small class="muted">Off until you pick a number. Ask your care team what fits you. Grams are estimates per serving (4 oz meat or fish, 1 oz cheese, 2 tbsp cream cheese) from USDA FoodData Central, and a label's saturated fat wins. Oils aren't counted.</small></div></details>`;
  if(!G.sat) return `<div style="margin-top:8px">${setHtml}</div>`;
  const d = satDay(key), w = satWeek(key), over = d.g > G.sat;
  const line = (lab, v, goal, max)=>goal ? `${lab} ${v} of ${goal}${max ? (v>goal?" (over)":" at most") : (v>=goal?" ✓":"")}` : `${lab} ${v}`;
  const top = d.top.sort((a,b)=>b[1]-a[1]).slice(0,3).map(([n,g])=>`${esc(n)} about ${Math.round(g)} g`).join(", ");
  return `<div class="stack" style="gap:4px;margin-top:8px"><b>Saturated fat: about ${Math.round(d.g)} of ${G.sat} g${over?" (over)":""}</b>
    ${top?`<small class="muted">Most from: ${top}.${over?" Fish, skinless chicken or beans usually keep it lower.":""}</small>`:""}
    <small class="muted">Last 7 days: ${line("red meat meals", w.red, G.red, true)} · ${line("fish meals", w.fish, G.fish, false)} · ${line("cheese", w.cheese, G.cheese, true)}${w.cheeseRedDays?` · cheese and red meat on the same day ${w.cheeseRedDays} time${w.cheeseRedDays>1?"s":""}`:""}</small>
    ${setHtml}</div>`;
}

/* Sodium. Off until you set a daily limit (eatGoals.sodiumMg). A label's sodium wins; otherwise a rough amount per serving for
   foods that are usually salty, rounded from USDA FoodData Central. Foods you salt yourself aren't counted, so it's a floor, not a total. */
const SOD_WORDS = [
  [/\bfish sauce\b/i, 1400], [/\b(?:soy sauce|tamari)\b/i, 900], [/\bmiso\b/i, 600], [/\bteriyaki\b/i, 600], [/\b(?:bouillon|stock cubes?)\b/i, 900],
  [/\bcanned soup\b|\bsoup\b|\bramen\b|\binstant noodles\b/i, 800], [/\bbroth\b|\bstock\b/i, 700], [/\bfrozen (?:dinner|meal)s?\b/i, 700],
  [/\bham\b|\bcorned beef\b|\bpastrami\b/i, 900], [/\b(?:deli|lunch) ?meats?\b|\bcold cuts\b|\bsalami\b|\bpepperoni\b|\bprosciutto\b/i, 500],
  [/\bhot dogs?\b|\bsausages?\b/i, 500], [/\bbacon\b/i, 350], [/\bsmoked salmon\b|\blox\b/i, 600], [/\bjerky\b/i, 450],
  [/\bpizza\b/i, 650], [/\bburritos?\b/i, 900], [/\bfrench fries\b|\bfries\b/i, 300], [/\bflour tortillas?\b/i, 400],
  [/\bpickles?\b/i, 300], [/\bolives\b/i, 250], [/\bsauerkraut\b|\bkimchi\b/i, 450],
  [/\bcottage cheese\b/i, 400], [/\bfeta\b/i, 320], [/\bparmesan\b/i, 450], [/\bblue cheese\b/i, 350], [/\bcheese\b/i, 180],
  [/\bcanned beans\b/i, 400], [/\bcanned tuna\b|\btuna\b/i, 300], [/\bsardines?\b/i, 300], [/\bcanned salmon\b/i, 300],
  [/\bchips\b|\bpretzels\b|\bcrackers\b/i, 200], [/\bsalsa\b/i, 200], [/\bketchup\b|\bbarbecue sauce\b|\bbbq sauce\b/i, 170], [/\bbread\b|\btoast\b/i, 150]
];
function sodLabel(it){
  let c = []; try{ c = (JSON.parse(localStorage.getItem("pantryplanner.v1")||"{}").custom)||[]; }catch(_){}
  const n = String(it.n||"").trim().toLowerCase(), x = c.find(x=>x.id===it.id) || c.find(x=>x.n && x.n.trim().toLowerCase()===n);
  const v = x && x.label && x.label.sodium; return v==null || v==="" || isNaN(+v) ? null : +v;
}
function sodOf(it){
  const q = Number(it.q)||1, lab = sodLabel(it); if(lab!=null) return lab*q;
  let txt = String(it.n||"").replace(/\b(?:low|reduced)[- ]sodium\b[^,;]*|\bno salt added\b[^,;]*|\bunsalted\b[^,;]*/gi, " "), mg = 0;
  for(const [re, v] of SOD_WORDS) if(re.test(txt)){ mg += v; txt = txt.replace(new RegExp(re.source, "gi"), " "); }
  return mg*q;
}
function sodDay(key){
  const out = { mg:0, top:[] };
  for(const a of (((S.log[key]||{}).ate)||[])) for(const it of (a.items||[])){ const mg = sodOf(it); out.mg += mg; if(mg>=200) out.top.push([it.n, mg]); }
  return out;
}
const sodGoal = ()=> Number((S.eatGoals||{}).sodiumMg)||0;
function sodExtra(key){
  const G = sodGoal(), opts = [0,1000,1500,2000,2300,3000];
  const setHtml = `<details><summary><small>Sodium${G?": change":" (optional)"}</small></summary><div class="stack" style="gap:6px">
    <label style="display:flex;gap:8px;align-items:center;font-weight:400">Sodium a day (mg), at most<select data-eckgoal="sodiumMg" style="width:auto">${opts.map(o=>`<option value="${o}" ${o===G?"selected":""}>${o?o:"Off"}</option>`).join("")}</select></label>
    <small class="muted">Off until you pick a number. Ask your care team what fits you. A label's sodium wins. Other amounts are rough, per serving, for foods that are usually salty (USDA FoodData Central). Salt you add yourself isn't counted.</small></div></details>`;
  if(!G) return `<div style="margin-top:8px">${setHtml}</div>`;
  const d = sodDay(key), over = d.mg > G, top = d.top.sort((a,b)=>b[1]-a[1]).slice(0,3).map(([n,mg])=>`${esc(n)} about ${Math.round(mg/10)*10} mg`).join(", ");
  return `<div class="stack" style="gap:4px;margin-top:8px"><b>Sodium: at least ${Math.round(d.mg/10)*10} of ${G} mg${over?" (over)":""}</b>
    ${top?`<small class="muted">Most from: ${top}.${over?" Fresh foods you season yourself, and \"no salt added\" cans, usually keep it lower.":""}</small>`:""}
    ${setHtml}</div>`;
}
function ECK_EXTRA_SUM(key){ const G = sodGoal(); return satExtraSum(key) + (G ? ` · at least ${Math.round(sodDay(key).mg/10)*10}/${G} mg sodium` : ""); }
function ECK_EXTRA(key){ return satExtra(key) + sodExtra(key); }
