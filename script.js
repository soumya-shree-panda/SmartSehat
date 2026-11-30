/* =========================================================
   SmartSehat – demo prototype (all data is FICTIONAL)
   Sections: 1 Data · 2 Rules engine · 3 Helpers · 4 Pages · 5 Events
   ========================================================= */

/* ---------- 1. DATA ---------- */
const TODAY = '2026-11-30';
// Simplified demo reference [height cm, weight kg] by age. NOT a clinical standard.
const REF = {3:[95,14],4:[102,16],5:[109,18],6:[115,20],7:[121,22],8:[127,25],9:[132,28],10:[138,31],11:[144,35],12:[150,40],13:[156,45],14:[161,49]};
const CENTERS = ['Khandagiri Anganwadi','Patia Anganwadi','Chandrasekhar School'];
const MONTHS = ['Jun','Jul','Aug','Sep','Oct','Nov'];

function mkKid(id, name, age, sex, center, h, w, hb, last) {
  // builds a fake 6-point history ending at current values
  const hist = MONTHS.map((m, i) => [m, +(h * (1 - 0.006 * (5 - i))).toFixed(1), +(w * (1 - 0.012 * (5 - i))).toFixed(1)]);
  return { id, name, age, sex, center, av: sex === 'F' ? (age < 8 ? '👧' : '👩‍🎓') : (age < 8 ? '👦' : '🧑‍🎓'),
    h, w, hb, last, hist, done: {}, ack: false,
    reports: [{ d: last, hb, note: 'Routine screening camp' }] };
}
let kids = [
  mkKid('SS-001','Aarav Das',5,'M',CENTERS[0],109,18,12.1,'2026-11-12'),
  mkKid('SS-002','Ananya Sahoo',4,'F',CENTERS[0],94,12.5,10.2,'2026-11-10'),
  mkKid('SS-003','Rohan Nayak',8,'M',CENTERS[1],127,24,12.4,'2026-11-18'),
  mkKid('SS-004','Priya Mishra',11,'F',CENTERS[2],128,27,10.8,'2026-11-08'),
  mkKid('SS-005','Kabir Behera',3,'M',CENTERS[0],95,14.5,11.5,'2026-11-20'),
  mkKid('SS-006','Meera Patra',7,'F',CENTERS[1],121,22,11.8,'2026-11-15'),
  mkKid('SS-007','Arjun Swain',9,'M',CENTERS[2],133,37,12.2,'2026-11-05'),
  mkKid('SS-008','Diya Panda',13,'F',CENTERS[2],156,44,11.6,'2026-10-28'),
  mkKid('SS-009','Ishaan Jena',6,'M',CENTERS[1],114,19.5,12.0,'2026-11-22'),
  mkKid('SS-010','Sana Khan',10,'F',CENTERS[1],138,30,12.3,'2026-11-25')
];

/* ---------- 2. RULES ENGINE (Growth-to-Action) ---------- */
function flagsOf(k) {
  const [rh, rw] = REF[k.age], hr = k.h / rh, wr = k.w / rw, f = [];
  if (hr < 0.90) f.push({ t: 'stunting', l: `Height is ${Math.round(hr * 100)}% of the expected demo range` });
  if (wr < 0.80) f.push({ t: 'under', l: `Weight is ${Math.round(wr * 100)}% of the expected demo range` });
  if (wr > 1.25) f.push({ t: 'over', l: `Weight is ${Math.round(wr * 100)}% of the expected demo range` });
  const cut = k.age < 6 ? 11 : k.age < 12 ? 11.5 : 12;
  if (k.hb < cut) f.push({ t: 'anemia', l: `Hemoglobin ${k.hb} g/dL is below the screening cut-off (${cut})` });
  return f;
}
const statusOf = k => { const n = flagsOf(k).length; return n === 0 ? 'ok' : n === 1 ? 'warn' : 'bad'; };
const STATUS_LABEL = { ok: 'Healthy growth', warn: 'Needs attention', bad: 'Priority follow-up' };
const BADGE = { ok: 'b-ok', warn: 'b-warn', bad: 'b-bad' };
const intervalOf = k => ({ ok: 90, warn: 30, bad: 14 })[statusOf(k)];
const nextDue = k => addDays(k.last, intervalOf(k));
const isDue = k => nextDue(k) <= addDays(TODAY, 7);

const FOODS = {
  anemia: ['Palak (spinach) dal', 'Jaggery with roasted chana', 'Ragi roti or porridge', 'Egg or lentils daily', 'Lemon/amla with meals'],
  under: ['One egg a day', 'Milk + banana', 'Dal-rice with a little ghee', 'Groundnut chikki', 'Ragi malt'],
  stunting: ['Dal, paneer or eggs daily', 'Milk or curd twice a day', 'Soya chunks, rajma', 'Seasonal fruit', 'Green leafy vegetables'],
  over: ['Fruit instead of sweets', 'Baked/roasted not fried snacks', 'Roti + sabzi + dal plate', 'Water instead of sugary drinks', '60 minutes of outdoor play'],
  ok: ['Rainbow plate (5 food groups)', 'Dal or egg for protein', 'Seasonal fruit daily', 'Milk or curd', 'Millets like ragi']
};
const STEPS = {
  anemia: ['Repeat hemoglobin test at the health centre', 'Serve an iron-rich meal every day', 'Ask ANM/doctor about IFA supplements'],
  under: ['Add one extra energy-rich snack daily', 'Re-weigh in 2 weeks', 'Ask about appetite, worms or recent illness'],
  stunting: ['Re-measure height carefully (no shoes, flat wall)', 'Protein at every main meal', 'Refer for assessment if height stays low'],
  over: ['Cut sugary snacks and drinks', 'Add daily active play', 'Re-check weight in 1 month'],
  ok: ['Keep the balanced plate going', 'Measure again at the next visit']
};
function actionPlan(k) {
  const f = flagsOf(k), types = f.length ? f.map(x => x.t) : ['ok'];
  const foods = [...new Set(types.flatMap(t => FOODS[t]))].slice(0, 6);
  const steps = [...new Set(types.flatMap(t => STEPS[t]))];
  const pro = f.length >= 2 || f.some(x => x.t === 'stunting') || k.hb < 10;
  const done = steps.filter((_, i) => k.done[i]).length;
  return { f, foods, steps, pro, done, pct: Math.round(done / steps.length * 100) };
}

/* ---------- 3. HELPERS ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const days = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); }
const getKid = id => kids.find(k => k.id === id);
let charts = [];
function chart(id, cfg) {
  const c = document.getElementById(id);
  if (!c) return;
  if (typeof Chart === 'undefined') { c.parentNode.innerHTML = '<p class="muted">Chart.js could not load (check internet connection).</p>'; return; }
  cfg.options = Object.assign({ responsive: true, maintainAspectRatio: false }, cfg.options);
  charts.push(new Chart(c, cfg));
}
const COL = { ok: '#7fd8a6', warn: '#ffd166', bad: '#ff8f85', sky: '#8ccbff', lav: '#b9a4ff' };
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(t.h); t.h = setTimeout(() => t.classList.add('hidden'), 2500); }
function openModal(html) { $('#modalBox').innerHTML = html; $('#modal').classList.remove('hidden'); }
function closeModal() { $('#modal').classList.add('hidden'); }
const kidCard = (k, i) => `<a class="card kid lift c${i % 5}" href="#/child/${k.id}">
  <div class="avatar">${k.av}</div><h3>${esc(k.name)}</h3>
  <p class="muted">${k.age} yrs · ${k.sex === 'F' ? 'Girl' : 'Boy'} · ${k.id}</p>
  <p class="muted">📏 ${k.h} cm · ⚖️ ${k.w} kg</p>
  <span class="badge ${BADGE[statusOf(k)]}">${STATUS_LABEL[statusOf(k)]}</span></a>`;
const badge = k => `<span class="badge ${BADGE[statusOf(k)]}">${STATUS_LABEL[statusOf(k)]}</span>`;

function actionCard(k) {
  const p = actionPlan(k);
  return `<div class="card action" id="ac-${k.id}">
    <h3>🎯 Growth Action Card · ${esc(k.name)}</h3>
    <p><b>What the data shows:</b></p>
    <ul>${p.f.length ? p.f.map(x => `<li>${x.l}</li>`).join('') : '<li>Recorded values are within the demo expected ranges.</li>'}</ul>
    <p><b>Nutrition suggestions:</b></p><p>${p.foods.map(x => `<span class="tag">🍽️ ${x}</span>`).join('')}</p>
    <p style="margin-top:10px"><b>Next steps (tick as done):</b></p>
    ${p.steps.map((s, i) => `<label class="step"><input type="checkbox" data-step="${k.id}|${i}" ${k.done[i] ? 'checked' : ''}> <span>${s}</span></label>`).join('')}
    <div class="progress"><i style="width:${p.pct}%"></i></div><p class="muted">Progress: ${p.done}/${p.steps.length} steps (${p.pct}%)</p>
    <p><b>Professional assessment:</b> ${p.pro ? '<span class="badge b-bad">Advised – please refer to a doctor / health centre</span>' : '<span class="badge b-ok">Not urgent – monitor at next visit</span>'}</p>
    <p><b>Follow-up:</b> every ${intervalOf(k)} days · next on <b>${nextDue(k)}</b></p>
    <p class="muted" style="margin-top:8px">Screening guidance only – not a medical diagnosis.</p></div>`;
}

/* ---------- 4. PAGES ---------- */
const pages = {
  home() {
    const bad = kids.filter(k => statusOf(k) !== 'ok').length;
    const feats = [['📏', 'Growth Tracking', 'Record height and weight and watch every little step on a chart.', '#/children'],
      ['🥭', 'Smart Nutrition', 'Age-wise Indian food guidance: dal, ragi, eggs, fruits and more.', '#/nutrition'],
      ['🔔', 'Health Alerts', 'Gentle screening alerts that tell workers who needs follow-up.', '#/alerts'],
      ['🗺️', 'Personalized Growth Roadmap', 'A Growth Action Card for every child, built from their own data.', '#/alerts']];
    return `<section class="hero"><div><h1>Little Steps, Healthier Futures!</h1>
      <p>SmartSehat helps Anganwadi workers and schools track the growth and nutrition of children aged 3–14, spot early signs and turn them into simple, local, doable actions.</p>
      <a class="btn" href="#/dashboard">Explore Dashboard</a><a class="btn alt" href="#about">Meet SmartSehat</a></div>
      <div class="stage"><span style="left:5%;top:10%">🧒</span><span style="left:40%;top:0;animation-delay:.5s">🍎</span><span style="left:70%;top:15%;animation-delay:1s">👧</span>
      <span style="left:15%;top:55%;animation-delay:1.5s">🥦</span><span style="left:48%;top:50%;animation-delay:.8s">🌱</span><span style="left:75%;top:60%;animation-delay:.3s">🥕</span><span style="left:30%;top:30%;font-size:2rem">📏</span></div></section>
    <section class="section"><h2>What SmartSehat does</h2><div class="grid">${feats.map((f, i) => `<a href="${f[3]}" class="card feature lift c${i + 1}"><div class="ic">${f[0]}</div><h3>${f[1]}</h3><p>${f[2]}</p></a>`).join('')}</div></section>
    <section class="section"><h2>Demo numbers</h2><div class="grid">
      <div class="card stat c0"><div class="big">${kids.length}</div>children in this demo</div>
      <div class="card stat c1"><div class="big">${CENTERS.length}</div>demo centers</div>
      <div class="card stat c2"><div class="big">${bad}</div>children with screening alerts</div>
      <div class="card stat c4"><div class="big">${kids.filter(isDue).length}</div>follow-ups due this week</div></div></section>
    <section class="section about" id="about"><div class="card c3"><h2>Meet SmartSehat 🌈</h2><p>Built for workers who already do so much. Enter a child's measurements, and SmartSehat's simple rule-based engine flags growth or hemoglobin concerns, suggests local foods and builds a follow-up schedule. No AI services and no server: everything runs in your browser.</p></div>
      <div class="card c4" style="font-size:2.4rem;text-align:center">🥛 🥚 🍌 🌾 🥬 🍋</div></section>`;
  },

  dashboard() {
    const ok = kids.filter(k => statusOf(k) === 'ok').length, att = kids.length - ok;
    const recent = [...kids].sort((a, b) => b.last.localeCompare(a.last)).slice(0, 5);
    const al = kids.filter(k => statusOf(k) !== 'ok').slice(0, 4);
    setTimeout(() => chart('cStatus', { type: 'doughnut', data: { labels: Object.values(STATUS_LABEL), datasets: [{ data: ['ok', 'warn', 'bad'].map(s => kids.filter(k => statusOf(k) === s).length), backgroundColor: [COL.ok, COL.warn, COL.bad] }] } }));
    return `<div class="bar"><h2 style="flex:1;margin:0">Good morning, Anganwadi worker! ☀️</h2><button class="btn" data-act="addChild">➕ Add New Child</button></div>
    <div class="grid">
      <div class="card stat-card c0"><span class="ic">👧</span><div><div class="big">${kids.length}</div>Children registered</div></div>
      <div class="card stat-card c2"><span class="ic">💚</span><div><div class="big">${ok}</div>Healthy growth</div></div>
      <div class="card stat-card c3"><span class="ic">👀</span><div><div class="big">${att}</div>Need attention</div></div>
      <div class="card stat-card c1"><span class="ic">📅</span><div><div class="big">${kids.filter(isDue).length}</div>Follow-ups due</div></div></div>
    <div class="grid2 section">
      <div class="card"><h3>Growth status distribution</h3><div class="chartbox"><canvas id="cStatus"></canvas></div></div>
      <div class="card"><h3>🔔 Alerts</h3>${al.map(k => `<a class="list-item" href="#/child/${k.id}"><span class="avatar" style="width:44px;height:44px;font-size:1.4rem">${k.av}</span><span class="grow"><b>${esc(k.name)}</b><br><span class="muted">${flagsOf(k)[0].l}</span></span>${badge(k)}</a>`).join('') || '<p class="muted">No alerts 🎉</p>'}<p style="margin-top:10px"><a class="btn sm" href="#/alerts">See all alerts</a></p></div>
      <div class="card" style="grid-column:1/-1"><h3>Recent child records</h3>${recent.map(k => `<a class="list-item" href="#/child/${k.id}"><span class="avatar" style="width:44px;height:44px;font-size:1.4rem">${k.av}</span><span class="grow"><b>${esc(k.name)}</b> · ${k.age} yrs<br><span class="muted">${k.center} · measured ${k.last}</span></span><span class="muted">${k.h} cm / ${k.w} kg</span>${badge(k)}</a>`).join('')}</div></div>`;
  },

  children() { return `<h2>Children 🧒👧</h2><div class="bar"><input id="q" placeholder="🔍 Search by name…" aria-label="Search"><select id="fs"><option value="all">All statuses</option><option value="ok">Healthy growth</option><option value="warn">Needs attention</option><option value="bad">Priority follow-up</option></select><button class="btn sm" data-act="addChild">➕ Add child</button></div><div class="grid" id="kidGrid">${kidsGrid()}</div>`; },

  child(id) {
    const k = getKid(id); if (!k) return '<p>Child not found. <a href="#/children">Back</a></p>';
    const s = statusOf(k);
    setTimeout(() => chart('cGrow', { type: 'line', data: { labels: k.hist.map(x => x[0]), datasets: [
      { label: 'Height (cm)', data: k.hist.map(x => x[1]), borderColor: '#34a56f', backgroundColor: COL.ok, yAxisID: 'y', tension: .35 },
      { label: 'Weight (kg)', data: k.hist.map(x => x[2]), borderColor: '#f0a030', backgroundColor: COL.warn, yAxisID: 'y1', tension: .35 }] },
      options: { scales: { y: { position: 'left', title: { display: true, text: 'cm' } }, y1: { position: 'right', grid: { drawOnChartArea: false }, title: { display: true, text: 'kg' } } } } }));
    const nd = nextDue(k), late = nd < TODAY;
    return `<a href="#/children" class="muted">← All children</a>
    <div class="card profile-head c${kids.indexOf(k) % 5}" style="margin:10px 0 18px"><div class="avatar">${k.av}</div>
      <div style="flex:1"><h2 style="margin:0">${esc(k.name)}</h2><p>${k.age} years · ${k.sex === 'F' ? 'Girl' : 'Boy'} · ID ${k.id}<br><span class="muted">${k.center}</span></p>${badge(k)}</div>
      <button class="btn" data-act="update" data-id="${k.id}">✏️ Update measurements</button></div>
    <div class="grid"><div class="card measure c2"><div class="big">${k.h}</div>Height (cm)<br><span class="muted">expected ≈ ${REF[k.age][0]}</span></div>
      <div class="card measure c1"><div class="big">${k.w}</div>Weight (kg)<br><span class="muted">expected ≈ ${REF[k.age][1]}</span></div>
      <div class="card measure c3"><div class="big">${(k.w / ((k.h / 100) ** 2)).toFixed(1)}</div>BMI<br><span class="muted">indicator only</span></div>
      <div class="card measure c4"><div class="big">${k.hb}</div>Hemoglobin (g/dL)<br><span class="muted">latest report</span></div></div>
    <div class="grid2 section"><div class="card"><h3>Growth chart</h3><div class="chartbox"><canvas id="cGrow"></canvas></div></div>
      <div class="card"><h3>Growth history</h3><table><tr><th>Month</th><th>Height</th><th>Weight</th></tr>${[...k.hist].reverse().map(x => `<tr><td>${x[0]}</td><td>${x[1]} cm</td><td>${x[2]} kg</td></tr>`).join('')}</table></div>
      <div class="card"><h3>🍎 Nutrition status</h3><p>${badge(k)}</p><ul style="padding-left:18px;margin-top:8px">${(flagsOf(k).map(f => f.l).concat(flagsOf(k).length ? [] : ['No concerns in recorded data'])).map(x => `<li>${x}</li>`).join('')}</ul></div>
      <div class="card"><h3>🩺 Health reports</h3>${k.reports.map(r => `<div class="list-item"><span class="grow">${r.d}<br><span class="muted">${esc(r.note)}</span></span><b>Hb ${r.hb}</b></div>`).join('')}<p class="muted">Screening alerts, not diagnoses.</p></div>
      ${actionCard(k)}
      <div class="card"><h3>📅 Follow-up timeline</h3><div class="timeline"><div><b>${k.last}</b><br><span class="muted">Last measurement</span></div>
        <div class="${late ? 'late' : 'future'}"><b>${nd}</b> ${late ? '<span class="badge b-bad">Overdue</span>' : ''}<br><span class="muted">Next check-up (every ${intervalOf(k)} days)</span></div>
        <div class="future"><b>${addDays(nd, 90)}</b><br><span class="muted">Quarterly growth review</span></div></div>
        ${s !== 'ok' ? '<p class="muted">Tip: tick steps in the action card as they are completed.</p>' : ''}</div></div>`;
  },

  nutrition() {
    const groups = [
      ['🫘', 'Protein', 'Dal, eggs, paneer, soya, rajma, curd', 'Include at every main meal.'],
      ['🥬', 'Iron-rich foods', 'Spinach, drumstick leaves, beetroot, jaggery, ragi', 'Pair with lemon or amla for better absorption.'],
      ['🍌', 'Fruits', 'Banana, guava, papaya, orange, seasonal fruit', '1–2 servings daily.'],
      ['🥕', 'Vegetables', 'Carrot, pumpkin, brinjal, beans, local greens', 'Aim for 2 or more colours daily.'],
      ['🥛', 'Milk & dairy', 'Milk, curd, buttermilk, paneer', '2 servings daily.'],
      ['🌾', 'Grains & millets', 'Rice, roti, ragi, jowar, bajra', 'Mix millets with rice or wheat.']];
    const age = { '3–5 years': 'Small, frequent meals (5 a day). ~4 food groups minimum; egg or dal daily.', '6–9 years': 'Three meals plus 2 snacks. Protein with each meal; limit packet snacks.', '10–14 years': 'Growth spurt: extra iron (especially girls), milk, nuts and daily fruit.' };
    return `<h2>Smart Nutrition 🥗</h2><div class="tabs">${Object.keys(age).map((a, i) => `<button class="tab ${i ? '' : 'on'}" data-act="ageTab" data-a="${a}">${a}</button>`).join('')}</div>
      <div class="card c1" id="ageTxt" style="margin-bottom:18px">${age['3–5 years']}</div>
      <p class="muted" style="margin-bottom:10px">Dietary diversity goal: at least 5 of 8 food groups a day. Tap a card to open it.</p>
      <div class="grid">${groups.map((g, i) => `<div class="card food lift c${i % 5}" data-act="flip"><span class="em">${g[0]}</span><h3>${g[1]}</h3><div class="more hidden"><p><b>Try:</b> ${g[2]}</p><p>${g[3]}</p></div></div>`).join('')}</div>
      <h2 class="section">Food ideas for a child</h2><select id="nk" style="max-width:300px">${kids.map(k => `<option value="${k.id}">${esc(k.name)} (${k.age})</option>`).join('')}</select><div id="nOut" class="section" style="margin-top:14px"></div>`;
  },

  reports() {
    const rows = kids.flatMap(k => k.reports.map(r => ({ k, r }))).sort((a, b) => b.r.d.localeCompare(a.r.d));
    return `<h2>Health Reports 🩺</h2><div class="grid2"><div class="card c2"><h3>Add a demo report</h3>
      <form id="repForm"><label>Child</label><select name="id">${kids.map(k => `<option value="${k.id}">${esc(k.name)}</option>`).join('')}</select>
      <label>Hemoglobin (g/dL)</label><input name="hb" type="number" step="0.1" min="3" max="20" required>
      <label>Date</label><input name="d" type="date" value="${TODAY}" required><label>Note (optional)</label><input name="note" maxlength="60" placeholder="e.g. School health camp">
      <p style="margin-top:14px"><button class="btn">Save report</button></p></form><p class="muted">Screening alerts only, not diagnoses.</p></div>
      <div class="card"><h3>Report history</h3><table><tr><th>Date</th><th>Child</th><th>Hb</th><th>Screen</th></tr>${rows.map(({ k, r }) => { const cut = k.age < 6 ? 11 : k.age < 12 ? 11.5 : 12; const low = r.hb < cut; return `<tr class="${low ? 'hl' : ''}"><td>${r.d}</td><td><a href="#/child/${k.id}">${esc(k.name)}</a></td><td>${r.hb}</td><td>${low ? '<span class="badge b-bad">Follow-up advised</span>' : '<span class="badge b-ok">In range</span>'}</td></tr>`; }).join('')}</table></div></div>
      <div class="card c4 section"><h3>📅 Follow-up reminders</h3>${kids.filter(isDue).map(k => `<div class="list-item"><span class="grow"><b>${esc(k.name)}</b> · due ${nextDue(k)}</span>${nextDue(k) < TODAY ? '<span class="badge b-bad">Overdue</span>' : '<span class="badge b-warn">This week</span>'}</div>`).join('') || '<p>Nothing due this week 🎉</p>'}</div>`;
  },

  alerts() {
    const list = kids.filter(k => statusOf(k) !== 'ok' || isDue(k));
    return `<h2>Alerts & Action Plans 🔔</h2><p class="muted" style="margin-bottom:14px">Open an alert to see the child's personalised Growth Action Card.</p>
    <div class="tabs">${['all', 'open', 'done'].map((f, i) => `<button class="tab ${i ? '' : 'on'}" data-act="alertTab" data-f="${f}">${{ all: 'All', open: 'Open', done: 'Acknowledged' }[f]}</button>`).join('')}</div>
    <div id="alertList">${alertList(list, 'all')}</div>`;
  },

  analytics() {
    setTimeout(() => {
      chart('aRisk', { type: 'bar', data: { labels: ['Anaemia screen', 'Low weight', 'Low height', 'High weight'], datasets: [{ label: 'Children', data: ['anemia', 'under', 'stunting', 'over'].map(t => kids.filter(k => flagsOf(k).some(f => f.t === t)).length), backgroundColor: [COL.bad, COL.warn, COL.sky, COL.lav] }] }, options: { plugins: { legend: { display: false } }, scales: { y: { ticks: { stepSize: 1 } } } } });
      chart('aCenter', { type: 'bar', data: { labels: CENTERS, datasets: ['ok', 'warn', 'bad'].map(s => ({ label: STATUS_LABEL[s], data: CENTERS.map(c => kids.filter(k => k.center === c && statusOf(k) === s).length), backgroundColor: COL[s] })) }, options: { scales: { x: { stacked: true }, y: { stacked: true, ticks: { stepSize: 1 } } } } });
      drawChildChart(kids[0].id);
    });
    return `<h2>Growth Analytics 📊</h2><div class="grid2">
      <div class="card"><h3>Nutrition risk distribution</h3><div class="chartbox"><canvas id="aRisk"></canvas></div></div>
      <div class="card"><h3>Center-wise status</h3><div class="chartbox"><canvas id="aCenter"></canvas></div></div>
      <div class="card" style="grid-column:1/-1"><h3>Child-wise growth progression</h3><select id="ak" style="max-width:300px">${kids.map(k => `<option value="${k.id}">${esc(k.name)}</option>`).join('')}</select><div class="chartbox" style="margin-top:10px"><canvas id="aChild"></canvas></div></div>
      <div class="card c1" style="grid-column:1/-1"><h3>Follow-up tracking</h3><table><tr><th>Child</th><th>Center</th><th>Next follow-up</th><th>Action progress</th></tr>${kids.map(k => `<tr><td><a href="#/child/${k.id}">${esc(k.name)}</a></td><td>${k.center}</td><td>${nextDue(k)} ${nextDue(k) < TODAY ? '<span class="badge b-bad">Overdue</span>' : ''}</td><td>${actionPlan(k).pct}%</td></tr>`).join('')}</table></div></div>`;
  }
};

function kidsGrid() {
  const q = ($('#q') || {}).value || '', f = ($('#fs') || {}).value || 'all';
  const r = kids.filter(k => k.name.toLowerCase().includes(q.toLowerCase().trim()) && (f === 'all' || statusOf(k) === f));
  return r.map(kidCard).join('') || '<p class="muted">No children match. Try another search 🔍</p>';
}
function alertList(list, f) {
  const r = list.filter(k => f === 'all' || (f === 'open' ? !k.ack : k.ack));
  return r.map(k => `<div class="card" style="margin-bottom:12px"><div class="list-item" style="border:0"><span class="avatar" style="width:48px;height:48px;font-size:1.5rem">${k.av}</span>
    <span class="grow"><b>${esc(k.name)}</b> ${badge(k)}<br><span class="muted">${flagsOf(k).map(x => x.l)[0] || 'Follow-up due ' + nextDue(k)}</span></span>
    <button class="btn sm alt" data-act="toggleCard" data-id="${k.id}">View plan</button> <button class="btn sm" data-act="ack" data-id="${k.id}">${k.ack ? '✔ Done' : 'Acknowledge'}</button></div>
    <div class="hidden" id="pl-${k.id}" style="margin-top:10px">${actionCard(k)}</div></div>`).join('') || '<p class="muted">Nothing here 🎉</p>';
}
function drawChildChart(id) {
  const k = getKid(id), old = charts.findIndex(c => c.canvas.id === 'aChild');
  if (old > -1) { charts[old].destroy(); charts.splice(old, 1); }
  chart('aChild', { type: 'line', data: { labels: k.hist.map(x => x[0]), datasets: [{ label: 'Height (cm)', data: k.hist.map(x => x[1]), borderColor: '#34a56f', tension: .35 }, { label: 'Weight (kg)', data: k.hist.map(x => x[2]), borderColor: '#f0a030', tension: .35 }] } });
}
function drawFoodIdeas(id) {
  const k = getKid(id), p = actionPlan(k);
  $('#nOut').innerHTML = `<div class="card c0"><h3>${k.av} ${esc(k.name)}'s plate</h3><p class="muted">${p.f.length ? 'Chosen to support: ' + p.f.map(x => x.l.split(' is ')[0].split(' (')[0]).join('; ') : 'Balanced eating for healthy growth'}</p><p>${p.foods.map(x => `<span class="tag">🍽️ ${x}</span>`).join('')}</p></div>`;
}

/* ---------- Modals ---------- */
function addChildForm() {
  openModal(`<h3>➕ Add New Child</h3><form id="addForm"><label>Name</label><input name="name" required maxlength="40">
    <div class="row"><div><label>Age (3–14)</label><input name="age" type="number" min="3" max="14" required></div><div><label>Gender</label><select name="sex"><option value="F">Girl</option><option value="M">Boy</option></select></div></div>
    <label>Center</label><select name="center">${CENTERS.map(c => `<option>${c}</option>`).join('')}</select>
    <div class="row"><div><label>Height (cm)</label><input name="h" type="number" step="0.1" min="60" max="200" required></div><div><label>Weight (kg)</label><input name="w" type="number" step="0.1" min="8" max="100" required></div><div><label>Hb (g/dL)</label><input name="hb" type="number" step="0.1" min="3" max="20" required></div></div>
    <p style="margin-top:16px"><button class="btn">Save child</button> <button type="button" class="btn alt" data-act="close">Cancel</button></p></form>`);
}
function updateForm(id) {
  const k = getKid(id);
  openModal(`<h3>✏️ Update measurements · ${esc(k.name)}</h3><form id="updForm" data-id="${id}"><div class="row"><div><label>Height (cm)</label><input name="h" type="number" step="0.1" value="${k.h}" required></div><div><label>Weight (kg)</label><input name="w" type="number" step="0.1" value="${k.w}" required></div></div>
    <p style="margin-top:16px"><button class="btn">Save & refresh plan</button> <button type="button" class="btn alt" data-act="close">Cancel</button></p></form>`);
}

/* ---------- Router ---------- */
function route() {
  charts.forEach(c => c.destroy()); charts = [];
  const [, page = 'home', arg] = location.hash.split('/');
  const name = (page === 'child' ? 'children' : page);
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#/' + name));
  $('#nav').classList.remove('open');
  if (location.hash === '#about') { return; }
  $('#view').innerHTML = (pages[page] || pages.home)(arg);
  $('#alertCount').textContent = kids.filter(k => statusOf(k) !== 'ok' && !k.ack).length;
  if (page === 'nutrition') drawFoodIdeas(kids[0].id);
  window.scrollTo(0, 0);
}

/* ---------- 5. EVENTS ---------- */
window.addEventListener('hashchange', route);
$('#burger').onclick = () => $('#nav').classList.toggle('open');
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const a = t.dataset.act, id = t.dataset.id;
  if (a === 'addChild') addChildForm();
  else if (a === 'close') closeModal();
  else if (a === 'update') updateForm(id);
  else if (a === 'flip') t.querySelector('.more').classList.toggle('hidden');
  else if (a === 'ageTab') { document.querySelectorAll('.tab').forEach(b => b.classList.toggle('on', b === t)); const m = { '3–5 years': 'Small, frequent meals (5 a day). ~4 food groups minimum; egg or dal daily.', '6–9 years': 'Three meals plus 2 snacks. Protein with each meal; limit packet snacks.', '10–14 years': 'Growth spurt: extra iron (especially girls), milk, nuts and daily fruit.' }; $('#ageTxt').textContent = m[t.dataset.a]; }
  else if (a === 'toggleCard') $('#pl-' + id).classList.toggle('hidden');
  else if (a === 'ack') { const k = getKid(id); k.ack = !k.ack; t.textContent = k.ack ? '✔ Done' : 'Acknowledge'; $('#alertCount').textContent = kids.filter(x => statusOf(x) !== 'ok' && !x.ack).length; toast(k.ack ? 'Alert acknowledged' : 'Alert re-opened'); }
  else if (a === 'alertTab') { document.querySelectorAll('.tab').forEach(b => b.classList.toggle('on', b === t)); $('#alertList').innerHTML = alertList(kids.filter(k => statusOf(k) !== 'ok' || isDue(k)), t.dataset.f); }
});

document.addEventListener('input', e => { if (e.target.id === 'q' || e.target.id === 'fs') $('#kidGrid').innerHTML = kidsGrid(); });
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'fs') $('#kidGrid').innerHTML = kidsGrid();
  if (t.id === 'nk') drawFoodIdeas(t.value);
  if (t.id === 'ak') drawChildChart(t.value);
  if (t.dataset.step) { const [id, i] = t.dataset.step.split('|'), k = getKid(id); k.done[i] = t.checked; const c = document.getElementById('ac-' + id); const open = c.parentNode.classList.contains('hidden'); c.outerHTML = actionCard(k); toast('Progress saved'); }
});

document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, d = Object.fromEntries(new FormData(f));
  if (f.id === 'addForm') {
    const id = 'SS-' + String(kids.length + 1).padStart(3, '0');
    const k = mkKid(id, d.name.trim(), +d.age, d.sex, d.center, +d.h, +d.w, +d.hb, TODAY); kids.push(k);
    closeModal(); toast(`${k.name} added`); location.hash = '#/child/' + id; route();
  } else if (f.id === 'updForm') {
    const k = getKid(f.dataset.id); k.h = +d.h; k.w = +d.w; k.last = TODAY; k.done = {};
    k.hist.push(['Dec', k.h, k.w]); closeModal(); toast('Measurements updated – action plan refreshed'); route();
  } else if (f.id === 'repForm') {
    const k = getKid(d.id); k.hb = +d.hb; k.reports.unshift({ d: d.d, hb: +d.hb, note: d.note || 'Demo report' }); k.done = {};
    toast('Report saved – plan updated'); route();
  }
});

route();