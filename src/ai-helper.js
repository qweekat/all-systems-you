/* ---------- Your own AI (optional; source: shared-app/src/ai-helper.js, put into the app by build.py) ----------
   The app itself has no AI and never sends anything anywhere. This page is off until the person turns it on.
   Two ways to use an assistant the person already has:
   1. Copy for your AI: builds a plain-text summary of what the person picks, plus a question, to paste into
      Claude, ChatGPT or Gemini. No key, nothing sent by the app.
   2. Your own API key (advanced): the app sends that same text straight from this device to the one company
      picked, using the person's own key. The key is kept apart from settings, so it never goes into a backup,
      a settings copy or computer sync. Answers are only shown: nothing an AI says changes the app's settings. */
const AI_PROVIDERS = {
  claude: {name:"Claude", maker:"Anthropic", site:"https://claude.ai/new", keys:"https://console.anthropic.com/settings/keys", model:"claude-opus-5-5"},
  chatgpt:{name:"ChatGPT", maker:"OpenAI", site:"https://chatgpt.com/", keys:"https://platform.openai.com/api-keys", model:"gpt-5"},
  gemini: {name:"Gemini", maker:"Google", site:"https://gemini.google.com/app", keys:"https://aistudio.google.com/apikey", model:"gemini-flash-latest"}};
/* What can go into the text. [id, label, hint, on by default]. Health details that are more private start unticked. */
const AI_PARTS = [
  ["rules","My conditions and food rules","Starter lists, foods to flag, number limits, food breaks",true],
  ["supps","Medicines and supplements","Names, doses and times",true],
  ["meals","This week's planned meals","",true],
  ["pantry","What's in my pantry","",false],
  ["days","Last 14 days","Check-ins, rough days, what was missed",false],
  ["labs","Latest lab results","",false],
  ["notes","My notes and questions for my doctor","",false]];
/* Where the person types: selected when they pick that question, so typing replaces it. */
const AI_HOLE = "[type or paste here]";
const AI_ASKS = [
  ["meals","Ideas for meals","Suggest 5 lunches and 5 dinners I could make this week. Each one must fit every food rule above. Prefer what's in my pantry, and say what I'd need to buy."],
  ["recipe","Check a recipe","Check the recipe below against my food rules and medicines. Say which ingredients conflict and why, and suggest a swap for each.\n\nRecipe:\n"+AI_HOLE],
  ["visit","Questions for my visit","Help me write a short list of questions for my next care team visit, based on the summary above. Keep it to the 5 most useful."],
  ["explain","Explain something","Explain this in plain words, as it relates to my situation above:\n"+AI_HOLE],
  ["own","My own question",AI_HOLE]];
const AI_GUARD = "Please don't suggest changing any medicine or supplement dose. I'll check changes with my care team. If something above looks risky together, tell me plainly. Keep the answer short and easy to scan.";
const AI_KEY = "asy.ai.key."; /* + provider. Separate from the app's settings on purpose. */

function aiState(){ return S.ai = Object.assign({on:false, provider:"claude", parts:Object.fromEntries(AI_PARTS.map(p=>[p[0],p[3]])), ask:"meals", models:{}}, S.ai||{}); }
let AI_DRAFT = null, AI_ANSWER = null, AI_BUSY = false, AI_ADV = false; /* AI_ADV: "Ask from inside the app" is unfolded */

function aiKeyGet(p){ try{ return sessionStorage.getItem(AI_KEY+p) || localStorage.getItem(AI_KEY+p) || ""; }catch(_){ return ""; } }
function aiKeyRemembered(p){ try{ return !!localStorage.getItem(AI_KEY+p); }catch(_){ return false; } }
function aiKeySet(p, key, remember){
  try{ sessionStorage.removeItem(AI_KEY+p); localStorage.removeItem(AI_KEY+p); if(key) (remember ? localStorage : sessionStorage).setItem(AI_KEY+p, key); }catch(_){}
}
function aiForgetAll(){ for(const p of Object.keys(AI_PROVIDERS)) aiKeySet(p, ""); }

/* The summary text, made only from what's ticked. Built from the same pieces as "For my visit". */
function aiContext(){
  const A = aiState(), on = id=>!!A.parts[id], secs = [];
  const all = Object.fromEntries(visitSections().map(([h,ls])=>[h,ls]));
  const pick = (title, h)=>{ if(all[h]) secs.push([title, all[h]]); };
  if(on("rules")){
    const cond = [...SETUP_CONDITIONS.filter(c=>(S.rules.packs||[]).includes(c[2])).map(c=>c[1]), ...Object.entries(allDiag()).filter(([k])=>diagOn(k)).map(([,D])=>D.name)];
    if((S.profile||{}).other) cond.push(S.profile.other);
    secs.push(["What I'm managing", cond]);
    pick("My food rules", "My food rules");
  }
  if(on("supps")) pick("Medicines and supplements I take", "Medicines and supplements I take");
  if(on("meals")){
    const lines = [];
    for(let k=0;k<7;k++){ const d = addDays(new Date(),k), ids = pfDayIds(d);
      const ms = SLOTS.filter(([s])=>s!=="e").map(([s,l])=>{ const r = ids[s] && recipe(ids[s]); return r ? l+": "+r.n : ""; }).filter(Boolean);
      if(ms.length) lines.push(DAYS_LONG[d.getDay()]+": "+ms.join("; ")); }
    secs.push(["This week's planned meals", lines]);
  }
  if(on("pantry")){ const have = setupPantryHave(); secs.push(["In my pantry", SETUP_PANTRY.filter(x=>have[x[0]]).map(x=>x[1])]); }
  if(on("days")){ pick("Last 14 days", "Last 14 days"); pick("Rough days (any rating 1 or 2)", "Rough days (any rating 1 or 2)"); pick("Most often missed (last 14 days)", "Most often missed (last 14 days)"); }
  if(on("labs")) pick("Latest lab results", "Latest lab results (out of range or to check listed first)");
  if(on("notes")){ pick("My notes (last 14 days)", "My notes (last 14 days)"); pick("My questions for my doctor", "My questions"); }
  return secs.filter(([,ls])=>ls && ls.length);
}
function aiText(){
  const A = aiState(), ask = AI_ASKS.find(x=>x[0]===A.ask) || AI_ASKS[0], secs = aiContext();
  return ["I'm using a health planning app and want your help. Here is my information from it.", "",
    ...secs.flatMap(([h,ls])=>[h.toUpperCase(), ...ls.map(l=>"- "+l), ""]),
    "MY QUESTION", ask[2], "", AI_GUARD].join("\n").replace(/\n{3,}/g,"\n\n");
}
function aiDraft(){ return AI_DRAFT!=null ? AI_DRAFT : aiText(); }

function aiStyle(){
  if(document.getElementById("ai-style")) return;
  const st = document.createElement("style"); st.id = "ai-style";
  st.textContent = `.ai input[type="password"]{font:inherit;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:7px 9px;width:100%;min-width:0}
.ai textarea#ai-text{min-height:220px;font-size:.92rem} .ai .ai-answer{white-space:pre-wrap;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:10px 12px;max-height:60vh;overflow:auto}
.ai .chips .btn.ghost[aria-pressed="true"]{background:var(--accent);color:var(--surface);border-color:var(--accent)}`;
  document.head.appendChild(st);
}

function renderAI(){
  aiStyle();
  const A = aiState(), P = AI_PROVIDERS[A.provider] || AI_PROVIDERS.claude, key = aiKeyGet(A.provider);
  if(!A.on){
    view.innerHTML = `<div class="stack ai"><section class="panel"><h2>Your own AI (optional)</h2>
      <p>all systems you has no AI built in, and it doesn't send your information anywhere.</p>
      <p>If you already use Claude, ChatGPT or Gemini, this page can make a summary of the parts you pick, ready to paste into it, so it can help with meal ideas, checking a recipe, or questions for your visit.</p>
      <p class="muted">It's off until you turn it on. You choose what goes in each time, and nothing is sent unless you paste it or press Ask.</p>
      <div><button class="btn" id="aiOn">Turn on</button></div></section></div>`;
    return;
  }
  view.innerHTML = `<div class="stack ai">
  <section class="panel"><h2>Your own AI</h2>
    <p class="muted" style="margin:0">Pick what to share and what to ask. Then copy it into the AI app you already use. What you paste goes to that company, under your account with them.</p>
    <h3>What to include</h3>
    <div class="su-grid">${AI_PARTS.map(([id,l,h])=>suCk(`data-ai-part="${id}"`, A.parts[id], esc(l), h&&esc(h))).join("")}</div>
    <h3>What to ask</h3>
    <div class="chips" style="gap:8px">${AI_ASKS.map(([id,l])=>`<button class="btn ghost" data-ai-ask="${id}" aria-pressed="${A.ask===id}">${esc(l)}</button>`).join("")}</div>
    <label style="margin-top:10px">The text <small class="muted" style="font-weight:400">read it and change anything before you copy it</small>
      <textarea id="ai-text">${esc(aiDraft())}</textarea></label>
    <div class="row"><button class="btn" id="aiCopy">Copy</button>${AI_DRAFT!=null?`<button class="btn ghost" id="aiReset">Start the text over</button>`:""}</div>
    <p class="muted" style="margin:8px 0 4px">Copy, then open your AI and paste:</p>
    <div class="chips" style="gap:8px">${Object.entries(AI_PROVIDERS).map(([id,p])=>`<button class="btn ghost" data-ai-open="${id}">Copy and open ${esc(p.name)}</button>`).join("")}</div>
    <small class="muted">An AI can be wrong. Check what it says against your food rules, and ask your care team before changing medicines or doses. Nothing it says changes this app.</small>
  </section>
  <section class="panel"><details id="ai-adv" ${AI_ADV||key||AI_ANSWER?"open":""}><summary><b>Ask from inside the app</b> <small class="muted">needs your own API key (advanced)</small></summary>
    <p class="muted">For people who have a developer API key. The app sends the text above straight from this device to the company you pick, and shows the answer here. Use costs money on your account with them. Most people should use Copy instead.</p>
    <div class="grid2">
      <label>AI<select id="ai-prov">${Object.entries(AI_PROVIDERS).map(([id,p])=>`<option value="${id}" ${id===A.provider?"selected":""}>${esc(p.name)} (${esc(p.maker)})</option>`).join("")}</select></label>
      <label>Model <small class="muted" style="font-weight:400">any model your account has</small><input type="text" id="ai-model" value="${esc(A.models[A.provider]||P.model)}" placeholder="${esc(P.model)}"></label>
      <label>Your ${esc(P.maker)} API key <small class="muted" style="font-weight:400"><a href="${esc(P.keys)}" target="_blank" rel="noopener">get one</a></small><input type="password" id="ai-key" autocomplete="off" spellcheck="false" value="${esc(key)}" placeholder="Paste your key"></label>
      <div style="align-self:end">${suCk('id="ai-remember"', aiKeyRemembered(A.provider), "Remember the key on this device")}</div>
    </div>
    <small class="muted">Without Remember, the key is forgotten when you close the app. Either way it stays on this device only. It is never put in backups, copied settings, or sync with a computer.</small>
    <div class="row"><button class="btn" id="aiAsk" ${AI_BUSY?"disabled":""}>${AI_BUSY?"Asking...":"Ask "+esc(P.name)}</button>${key?`<button class="btn ghost" id="aiForget">Forget my keys</button>`:""}</div>
    ${AI_ANSWER?`<h3>Answer</h3>${AI_ANSWER.error?`<p class="next">${esc(AI_ANSWER.error)}</p>`:`<div class="ai-answer">${esc(AI_ANSWER.text)}</div>
      <small class="muted">From ${esc(AI_ANSWER.from)}. An AI can be wrong. Check it before you act on it.</small>
      <div class="row"><button class="btn ghost" id="aiAnsCopy">Copy answer</button><button class="btn ghost" id="aiAnsNote">Save to my notes</button></div>`}`:""}
  </details></section>
  <section class="panel"><button class="linkbtn" id="aiOff">Turn this page off</button> <small class="muted">Hides it and forgets any saved keys.</small></section>
  </div>`;
}

/* Each company's own web API, called straight from this device. Only the text above is sent. */
async function aiCall(provider, model, key, text){
  let r, j;
  if(provider==="claude"){
    const body = {model, max_tokens:16000, messages:[{role:"user", content:text}]};
    const headers = {"content-type":"application/json", "x-api-key":key, "anthropic-version":"2026-10-21", "anthropic-dangerous-direct-browser-access":"true"};
    // Newer models can decline a request for safety reasons; this lets Anthropic answer with another model instead.
    if(/^claude-(fable-5-[12]|opus-5-5|opus-5|sonnet-5-5)$/.test(model)){ body.fallbacks = "default"; headers["anthropic-beta"] = "server-side-fallback-2026-07-01"; }
    r = await fetch("https://api.anthropic.com/v1/messages", {method:"POST", headers, body:JSON.stringify(body)});
    j = await r.json().catch(()=>({}));
    if(!r.ok) throw new Error((j.error&&j.error.message) || "HTTP "+r.status);
    if(j.stop_reason==="refusal") throw new Error("Claude declined to answer this one. Try rewording the question.");
    return (j.content||[]).filter(b=>b.type==="text").map(b=>b.text).join("\n").trim();
  }
  if(provider==="chatgpt"){
    r = await fetch("https://api.openai.com/v1/chat/completions", {method:"POST", headers:{"content-type":"application/json", "authorization":"Bearer "+key}, body:JSON.stringify({model, messages:[{role:"user", content:text}]})});
    j = await r.json().catch(()=>({}));
    if(!r.ok) throw new Error((j.error&&j.error.message) || "HTTP "+r.status);
    return String((((j.choices||[])[0]||{}).message||{}).content||"").trim();
  }
  r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(model)+":generateContent", {method:"POST", headers:{"content-type":"application/json", "x-goog-api-key":key}, body:JSON.stringify({contents:[{role:"user", parts:[{text}]}]})});
  j = await r.json().catch(()=>({}));
  if(!r.ok) throw new Error((j.error&&j.error.message) || "HTTP "+r.status);
  return ((((j.candidates||[])[0]||{}).content||{}).parts||[]).map(p=>p.text||"").join("").trim();
}
async function aiAsk(){
  const A = aiState(), P = AI_PROVIDERS[A.provider], key = (document.getElementById("ai-key")||{}).value.trim();
  const model = ((document.getElementById("ai-model")||{}).value||"").trim() || P.model, text = (document.getElementById("ai-text")||{}).value || aiText();
  if(!key){ toast("Paste your API key first, or use Copy instead"); return; }
  if(text.includes(AI_HOLE)){ toast("Type your words where it says "+AI_HOLE+" first"); return; }
  if(!navigator.onLine){ toast("You're offline. Asking needs the internet"); return; }
  aiKeySet(A.provider, key, (document.getElementById("ai-remember")||{}).checked);
  AI_DRAFT = text; AI_BUSY = true; AI_ANSWER = null; renderAI();
  try{ const out = await aiCall(A.provider, model, key, text); AI_ANSWER = out ? {text:out, from:P.name+" ("+model+")"} : {error:"The answer came back empty. Try again."}; }
  catch(err){ AI_ANSWER = {error:P.name+" said: "+(err && err.message || "it couldn't be reached")+". Check the key and model name, or use Copy instead."}; }
  AI_BUSY = false; if(TAB==="ai") renderAI();
}

view.addEventListener("click", e=>{
  if(TAB!=="ai") return;
  const t = e.target.closest("button"); if(!t) return;
  const A = aiState(), d = t.dataset, box = document.getElementById("ai-text");
  if(t.id==="aiOn"){ A.on = true; save(); renderAI(); return; }
  if(t.id==="aiOff"){ A.on = false; aiForgetAll(); AI_DRAFT = AI_ANSWER = null; save(); renderAI(); toast("Turned off"); return; }
  if(d.aiAsk){ A.ask = d.aiAsk; AI_DRAFT = null; save(); renderAI();
    // Questions that need typing: select the spot where the person's own words go.
    const b = document.getElementById("ai-text");
    const at = b ? b.value.indexOf(AI_HOLE) : -1;
    if(at>=0){ b.focus(); b.setSelectionRange(at, at+AI_HOLE.length); }
    return; }
  if(t.id==="aiReset"){ AI_DRAFT = null; renderAI(); return; }
  const unfilled = ()=>{ const v = box ? box.value : aiText(); if(!v.includes(AI_HOLE)) return false; toast("Type your words where it says "+AI_HOLE+" first"); return true; };
  if(t.id==="aiCopy"){ if(!unfilled()) copyText(box ? box.value : aiText()); return; }
  if(d.aiOpen){ if(unfilled()) return; copyText(box ? box.value : aiText()); window.open(AI_PROVIDERS[d.aiOpen].site, "_blank", "noopener"); return; }
  if(t.id==="aiAsk"){ aiAsk(); return; }
  if(t.id==="aiForget"){ aiForgetAll(); renderAI(); toast("Keys forgotten on this device"); return; }
  if(t.id==="aiAnsCopy" && AI_ANSWER){ copyText(AI_ANSWER.text); return; }
  if(t.id==="aiAnsNote" && AI_ANSWER && AI_ANSWER.text){
    const now = new Date();
    (S.notes = S.notes||[]).push({id:"n"+Date.now(), date:ymd(now), time:String(now.getHours()).padStart(2,"0")+":"+String(now.getMinutes()).padStart(2,"0"), about:"From "+AI_ANSWER.from, feel:"", text:AI_ANSWER.text});
    save(); toast("Saved to Notes"); return; }
});
view.addEventListener("toggle", e=>{ if(TAB==="ai" && e.target.id==="ai-adv") AI_ADV = e.target.open; }, true);
view.addEventListener("input", e=>{ if(TAB==="ai" && e.target.id==="ai-text") AI_DRAFT = e.target.value; });
view.addEventListener("change", e=>{
  if(TAB!=="ai") return;
  const t = e.target, A = aiState();
  if(t.dataset.aiPart){ A.parts[t.dataset.aiPart] = t.checked; AI_DRAFT = null; save(); renderAI(); return; }
  if(t.id==="ai-prov"){ A.provider = t.value; AI_ANSWER = null; save(); renderAI(); return; }
  if(t.id==="ai-model"){ A.models[A.provider] = t.value.trim(); save(); return; }
  if(t.id==="ai-remember"){ const k = (document.getElementById("ai-key")||{}).value.trim(); if(k) aiKeySet(A.provider, k, t.checked); return; }
});
