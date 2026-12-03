/* After a visit: one page to write down what changed at an appointment, no AI needed.
   Saves the visit (so Since my last visit starts over), answers on the doctor list, supplement and medicine changes, new items, to-dos and the next visit. */
let AV_NEW = 1;
function avNewRow(n){ return `<div class="stack" data-avnew="${n}" style="gap:6px;border-top:1px solid var(--line,#ddd);padding-top:8px">
      <div class="grid2"><label>Name<input type="text" data-avn="name" placeholder="e.g. a new prescription"></label><label>Dose<input type="text" data-avn="dose" placeholder="e.g. 1 tablet"></label></div>
      <label>How and when<input type="text" data-avn="how" placeholder="e.g. Mon, Wed, Fri on an empty stomach"></label>
      <div class="chips" style="gap:4px 14px"><label class="inline"><input type="radio" name="avstart${n}" value="now" checked> Start now</label><label class="inline"><input type="radio" name="avstart${n}" value="later"> Start later</label>
        <label class="inline"><input type="checkbox" data-avn="med"> It's a medicine</label></div>
      <label>Notes<input type="text" data-avn="notes" placeholder="e.g. start after the first one sits well"></label></div>`; }
function renderAfterVisit(){
  const today = ymd(new Date());
  const qs = (S.doctor||[]).filter(q=>q.status!=="answered");
  const items = [...(S.supplements||[])].sort((a,b)=>(b.active?2:b.pending?1:0)-(a.active?2:a.pending?1:0));
  const row = (s)=>`<details class="foldbox" data-avitem="${esc(s.id)}"><summary><b>${esc(s.name)}</b> <small class="muted">${esc(s.dose||"")}${s.pending?" · waiting on provider":s.active?"":" · not taking now"}</small></summary>
    <div class="stack" style="gap:6px;margin-top:6px">
      <label>Dose<input type="text" data-avf="dose" value="${esc(s.dose||"")}"></label>
      <label>How to take it<input type="text" data-avf="how" value="${esc(s.how||"")}"></label>
      <div class="chips" style="gap:4px 14px">
        <label class="inline"><input type="checkbox" data-avf="active" ${s.active?"checked":""}> Taking it now</label>
        <label class="inline"><input type="checkbox" data-avf="pending" ${s.pending?"checked":""}> Waiting on my provider</label></div>
      <label>What they said (added to its notes)<input type="text" data-avf="note" placeholder="e.g. lower to 1 a day, take with food"></label></div></details>`;
  view.innerHTML = `<div class="stack" id="avForm"><section class="panel"><h2>After a visit</h2>
    <p class="muted" style="margin:0">Write down what changed while it's fresh. Fill in only what applies, then tap Save at the bottom. Nothing leaves your device.</p>
    <div class="grid2"><label>Visit date<input type="date" id="av-date" value="${today}"></label><label>With<input type="text" id="av-who" placeholder="e.g. my doctor"></label></div>
    <label>What it was about<textarea id="av-sum" placeholder="A few words, for your own records"></textarea></label></section>
  <section class="panel"><h2>Answers to my questions</h2>${qs.length?qs.map(q=>`<div class="stack" data-avq="${esc(q.id)}" style="gap:4px;border-top:1px solid var(--line,#ddd);padding-top:8px"><b>${esc(q.text)}</b>
      <textarea data-avqa placeholder="Their answer">${esc(q.answer||"")}</textarea>
      <label class="inline"><input type="checkbox" data-avqdone> Answered, take it off the open list</label></div>`).join(""):`<p class="muted" style="margin:0">No open questions.</p>`}</section>
  <section class="panel"><h2>Supplements and medicines</h2><small class="muted">Tap one to change it. Untick Taking it now to stop one.</small>
    ${items.map(row).join("")||`<p class="muted" style="margin:0">None yet.</p>`}
    <h3 style="margin-bottom:0">Something new</h3><div id="av-news">${Array.from({length:AV_NEW},(_,i)=>avNewRow(i)).join("")}</div>
    <div><button class="linkbtn" data-av="more">Add another</button></div></section>
  <section class="panel"><h2>To do</h2><label>One per line<textarea id="av-todo" placeholder="e.g. Get fasting labs&#10;Ask primary care for an MRI"></textarea></label>
    <div class="grid2"><label>Next visit<input type="date" id="av-next"></label><label>Time<input type="time" id="av-nexttime"></label></div></section>
  <section class="panel"><h2>New questions for next time</h2><label>One per line<textarea id="av-newq"></textarea></label></section>
  <div><button class="btn" data-av="save">Save</button> <button class="linkbtn" data-goto="more">Cancel</button></div></div>`;
}
function afterVisitSave(){
  const v = id=>((document.getElementById(id)||{}).value||"").trim(), date = v("av-date")||ymd(new Date()), who = v("av-who"), tag = (who||"Provider")+" ("+date.slice(5).replace("-","/")+")";
  const changes = [];
  for(const el of document.querySelectorAll("[data-avq]")){ const q = (S.doctor||[]).find(x=>x.id===el.dataset.avq); if(!q) continue;
    const a = el.querySelector("[data-avqa]").value.trim(), done = el.querySelector("[data-avqdone]").checked;
    if(a && a!==(q.answer||"")) q.answer = a;
    if(done) q.status = "answered"; }
  for(const el of document.querySelectorAll("[data-avitem]")){ const s = S.supplements.find(x=>x.id===el.dataset.avitem); if(!s) continue;
    const f = k=>el.querySelector(`[data-avf="${k}"]`), dose = f("dose").value.trim(), how = f("how").value.trim(), act = f("active").checked, pend = f("pending").checked, note = f("note").value.trim();
    const ch = [];
    if(dose!==(s.dose||"")){ ch.push("dose "+(dose||"(none)")); s.dose = dose; }
    if(how!==(s.how||"")){ s.how = how; ch.push("how: "+how); }
    if(act!==!!s.active){ s.active = act; ch.push(act?"started":"stopped"); }
    if(pend!==!!s.pending) s.pending = pend;
    if(note){ s.notes = ((s.notes||"")+" "+tag+": "+note).trim(); ch.push(note); }
    if(ch.length) changes.push(s.name+": "+ch.join(", ")); }
  for(const el of document.querySelectorAll("[data-avnew]")){ const g = k=>el.querySelector(`[data-avn="${k}"]`), name = g("name").value.trim(); if(!name) continue;
    const later = (el.querySelector('input[type="radio"]:checked')||{}).value==="later";
    S.supplements.push({id:"s"+Date.now()+Math.random().toString(36).slice(2,5), name, dose:g("dose").value.trim(), times:"", how:g("how").value.trim(), binder:false, active:!later, pending:false, med:g("med").checked, where:"home",
      notes:[tag+": "+(later?"start later.":"new."), g("notes").value.trim()].join(" ").trim()});
    changes.push(name+(later?": new, starts later":": new")); }
  const todos = v("av-todo").split(/\n+/).map(x=>x.trim()).filter(Boolean), nx = v("av-next"), nt = v("av-nexttime");
  if(nx) todos.push("Next visit"+(who?" with "+who:"")+": "+new Date(nx+"T12:00").toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"})+(nt?" at "+niceTime(nt):""));
  for(const t of todos) (S.todo=S.todo||[]).push({id:"td"+Date.now()+Math.random().toString(36).slice(2,5), text:t});
  for(const t of v("av-newq").split(/\n+/).map(x=>x.trim()).filter(Boolean)) (S.doctor=S.doctor||[]).push({id:"q"+Date.now()+Math.random().toString(36).slice(2,5), text:t, status:"ask", answer:"", added:ymd(new Date())});
  (S.visits=S.visits||[]).push({id:"v"+Date.now(), date, who, summary:v("av-sum"), changes:changes.join(". ")});
  delete S.sinceFrom; AV_NEW = 1;
  save(); TAB = "more"; render(); window.scrollTo(0,0);
  toast("Visit saved"+(changes.length?" with "+changes.length+" change"+(changes.length>1?"s":""):"")+". Since my last visit starts over.");
}
document.addEventListener("click", e=>{ const t = e.target.closest && e.target.closest("[data-av]"); if(!t || !document.getElementById("avForm")) return;
  e.preventDefault(); e.stopPropagation();
  if(t.dataset.av==="more"){ document.getElementById("av-news").insertAdjacentHTML("beforeend", avNewRow(AV_NEW++)); return; }
  if(t.dataset.av==="save") afterVisitSave();
}, true);
