'use strict';
/* Budget Request Form – CAMT Navigator web prototype (vanilla JS, no build step) */

// ------------------------------------------------------------------ state & api
const S = { meta: null, user: null, draft: null, saveTimer: null, errors: {}, list: [], filters: { q: '', type: '', status: '', year: '' } };

const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } }
};

async function api(method, url, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (S.user) headers['X-User'] = S.user.id;
  const res = await fetch('/api' + url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let json = null;
  try { json = await res.json(); } catch (e) { json = { errors: ['ระบบไม่สามารถดำเนินการได้ กรุณาลองใหม่อีกครั้ง'] }; }
  if (!res.ok) { const err = new Error((json.errors || []).join('\n')); err.errors = json.errors || []; throw err; }
  return json;
}
const GET = u => api('GET', u), POST = (u, b) => api('POST', u, b || {}), PUT = (u, b) => api('PUT', u, b), DEL = u => api('DELETE', u);

// ------------------------------------------------------------------ helpers
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = v => { const x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; };
const fnum = v => n(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
// money: always 2 decimals (satang) followed by ฿
const fmt = v => n(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ฿';
const MONTHS = ['ต.ค.', 'พ.ย.', 'ธ.ค.', 'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.'];
const TH_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const QUARTERS = ['ไตรมาส 1 (ต.ค.–ธ.ค.)', 'ไตรมาส 2 (ม.ค.–มี.ค.)', 'ไตรมาส 3 (เม.ย.–มิ.ย.)', 'ไตรมาส 4 (ก.ค.–ก.ย.)'];
const STATUS = { draft: 'ฉบับร่าง', pending: 'รออนุมัติ', returned: 'ตีกลับ', approved: 'อนุมัติ', closed: 'ปิดโครงการ' };
const FORM = { project: 'แบบฟอร์มโครงการ', budget: 'แบบฟอร์มคำขอตั้งงบประมาณ' };
const FORM_SHORT = { project: 'โครงการ', budget: 'คำขอตั้งงบ' };
const ALIGN = ['ยุทธศาสตร์ที่ 1 พัฒนาบัณฑิต', 'ยุทธศาสตร์ที่ 2 สร้างเครือข่ายอุตสาหกรรม', 'ยุทธศาสตร์ที่ 3 วิจัยและนวัตกรรม', 'ยุทธศาสตร์ที่ 4 บริหารจัดการองค์กร'];
const EQUIP = ['ซื้อใหม่', 'ซื้อเพิ่มเติม', 'ทดแทนของเดิมที่ชำรุด', 'ซ่อมแซม'];
const QUICK_REASONS = ['ขาดใบเสนอราคา', 'เหตุผลประกอบไม่ชัดเจน', 'หมวดงบไม่ถูกต้อง', 'วงเงินสูงเกินความจำเป็น', 'ยอดรายไตรมาสไม่สอดคล้องกับแผน'];

function thDate(iso, withTime = true) {
  if (!iso) return '–';
  const d = new Date(iso);
  if (isNaN(d)) return esc(iso);
  const s = `${d.getDate()} ${TH_MONTHS[d.getMonth()]} ${d.getFullYear() + 543}`;
  return withTime ? `${s} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} น.` : s;
}
function beDate(isoDay) { // stored as "2570-01-10" (B.E.)
  if (!isoDay) return '–';
  const [y, m, d] = isoDay.split('-').map(Number);
  return `${d} ${TH_MONTHS[m - 1]} ${y}`;
}
const daysSince = iso => iso ? Math.max(0, Math.floor((Date.now() - new Date(iso)) / 86400000)) : 0;
const chip = st => `<span class="chip ${st}">${STATUS[st] || st}</span>`;
const unitOf = id => S.meta.units.find(u => u.id === id);
const userOf = id => S.meta.users.find(u => u.id === id);
const approverName = unitId => { const un = unitOf(unitId); const u = un && userOf(un.approverId); return u ? u.name : '–'; };
const myUnits = () => S.meta.units.filter(u => u.id === S.user.unitId || (S.user.role === 'approver' && u.approverId === S.user.id));
// the unit an approver with several units is looking at, chosen once in the top bar and kept for every page ('' = all units)
const scopeKey = () => 'br-scope-' + (S.user && S.user.id);
const getScope = () => { if (!isMultiUnit()) return ''; const v = store.get(scopeKey()) || ''; return myUnits().some(u => u.id === v) ? v : ''; };
const setScope = id => store.set(scopeKey(), id || null);
const pinKey = () => 'br-pins-' + (S.user && S.user.id);
const getPins = () => { try { return JSON.parse(store.get(pinKey()) || '[]'); } catch (e) { return []; } };
const isMultiUnit = () => S.user && S.user.role === 'approver' && myUnits().length > 1;
const scopeName = () => isMultiUnit() ? `หน่วยงานในความรับผิดชอบ ${myUnits().length} หน่วยงาน` : unitOf(S.user.unitId).name;
// every fiscal year from the first one the system keeps up to `to` (default: this year), plus any year found in the data; newest first
const fyList = (rows = [], to = S.meta.fiscalYear) => {
  const from = Math.min(S.meta.firstFiscalYear || S.meta.fiscalYear - 2, ...rows.map(r => r.fiscalYear));
  const ys = new Set(rows.map(r => r.fiscalYear)); for (let y = from; y <= to; y++) ys.add(y);
  return [...ys].filter(y => y <= Math.max(to, ...rows.map(r => r.fiscalYear))).sort((a, b) => b - a);
};
// a request of an earlier fiscal year moves to history once it is finished; one that is approved but not yet closed stays in play until closed
const isArchived = r => r.fiscalYear < S.meta.fiscalYear && r.status !== 'approved';
const carried = r => r.fiscalYear < S.meta.fiscalYear && r.status === 'approved';
const fyTag = r => carried(r) ? ` <span class="fy-tag" title="คำขอของปีงบประมาณก่อนหน้าที่ยังไม่ปิดโครงการ">ปีงบประมาณ ${r.fiscalYear}</span>` : '';
const initial = name => (name || '?').replace(/^(นางสาว|นาย|นาง|ผศ\.ดร\.|รศ\.ดร\.|ดร\.|อ\.)/, '').trim().charAt(0);

function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 2800);
}
function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }
function getPath(obj, path) { return path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj); }
function setPath(obj, path, val) {
  const ks = path.split('.'); let o = obj;
  for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]];
  o[ks[ks.length - 1]] = val;
}

// ------------------------------------------------------------------ calculations (same rules as the server)
const subAmt = s => n(s.qty) * n(s.price);
const itemPlanOk = it => Math.round(itemPlan(it)) === Math.round(itemTotal(it));
const itemTotal = it => (it.subs || []).reduce((a, s) => a + subAmt(s), 0);
const reqTotal = d => (d.items || []).reduce((a, it) => a + itemTotal(it), 0);
const monthTotal = (d, m) => (d.items || []).reduce((a, it) => a + n((it.monthly || [])[m]), 0);
const itemPlan = it => (it.monthly || []).reduce((a, v) => a + n(v), 0);
const planTotal = d => (d.items || []).reduce((a, it) => a + itemPlan(it), 0);
const quarterOfPlan = (d, q) => [0, 1, 2].reduce((a, k) => a + monthTotal(d, q * 3 + k), 0);
const rowQ = r => (r.q || []).reduce((a, v) => a + n(v), 0);
const catSum = (c, key) => c.rows.reduce((a, r) => a + (key === 'q' ? 0 : n(r[key])), 0);
const catQ = (c, k) => c.rows.reduce((a, r) => a + n(r.q[k]), 0);
const allSum = (d, key) => d.cats.reduce((a, c) => a + catSum(c, key), 0);
const allQ = (d, k) => d.cats.reduce((a, c) => a + catQ(c, k), 0);
const rowMismatch = r => Math.round(rowQ(r)) !== Math.round(n(r.req));

// ------------------------------------------------------------------ chrome
function renderChrome() {
  const u = S.user, un = u && unitOf(u.unitId);
  $('#who').innerHTML = u ? `<span>${esc(u.title)} · ${esc(isMultiUnit() ? `${myUnits().length} หน่วยงาน` : un.name)}</span><span class="strong">${esc(u.name)}</span>${isMultiUnit() ? `<div class="unit-wrap"><button class="unit-btn" data-action="unit-toggle" aria-label="เลือกหน่วยงาน"><span class="small muted">หน่วยงาน</span><b>${esc(getScope() ? unitOf(getScope()).name : `ทุกหน่วยงาน (${myUnits().length})`)}</b><span class="caret">▾</span><span class="unit-dot" id="unit-btn-dot" hidden></span></button><div class="unit-pop" id="unit-pop" hidden></div></div>` : ''}<div class="bell-wrap"><button class="bell" data-action="bell-toggle" aria-label="การแจ้งเตือน" title="การแจ้งเตือน"><svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M6 10a6 6 0 1 1 12 0c0 4 1.5 5.5 2 6H4c.5-.5 2-2 2-6Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M10 19a2 2 0 0 0 4 0" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span class="bell-badge" id="bell-badge" hidden></span></button><div class="bell-pop" id="bell-pop" hidden></div></div><div class="avatar">${esc(initial(u.name))}</div><a data-action="logout" class="small">ออกจากระบบ</a>` : '';
  const hash = location.hash || '';
  const navs = !u ? [] : u.role === 'requester'
    ? [['#/home', 'หน้าหลัก'], ['#/unit', 'ภาพรวมหน่วยงาน'], ['#/tracking', 'ติดตามการใช้งบ'], ['group', 'คำของบประมาณ'], ['#/my', 'รายการคำขอ'], ['#/history', 'ประวัติคำขอ']]
    : [['#/home', 'หน้าหลัก'], ['#/unit', 'ภาพรวมหน่วยงาน'], ['#/tracking', 'ติดตามการใช้งบ'], ['group', 'ผู้อนุมัติ'], ['#/inbox', 'รออนุมัติ', S.pendingCount], ['#/inbox?tab=all', 'คำขอทั้งหมดของหน่วยงาน'], ['#/history', 'ประวัติคำขอ']];
  $('#side').style.display = u ? '' : 'none';
  $('#side').innerHTML = navs.map(([h, label, count]) => {
    if (h === 'group') return `<div class="group">${label}</div>`;
    if (h === 'new') return `<a class="nav" data-action="new-request">${label}</a>`;
    const on = hash === h || (h === '#/unit' && hash.startsWith('#/unit')) || (h === '#/history' && S.fromHistory && (hash.startsWith('#/req') || hash.startsWith('#/review'))) || (h === '#/home' && (hash === '' || hash === '#/')) || (h === '#/my' && !S.fromHistory && hash.startsWith('#/req')) || (h === '#/inbox' && ((!S.fromHistory && hash.startsWith('#/review')) || hash === '#/inbox?tab=pending' || hash === '#/inbox?tab=decided'));
    return `<a class="nav ${on ? 'active' : ''}" href="${h}">${label}${count ? `<span class="count">${count}</span>` : ''}</a>`;
  }).join('') + `<div class="foot"><a data-action="reset" class="muted">คืนค่าข้อมูลตัวอย่าง</a></div>`;
}

// ------------------------------------------------------------------ router
window.addEventListener('hashchange', render);
async function render() {
  closeModal();
  S.doc = null;
  try {
    if (!S.meta) S.meta = await GET('/meta');
    if (!S.user) { const id = store.get('br-user'); S.user = id ? userOf(id) || null : null; }
    const hash = location.hash || '';
    if (!S.user || hash === '#/login') { renderChrome(); return renderLogin(); }
    if (S.user.role === 'approver') {
      const l = await GET('/requests'); S.pendingCount = l.filter(r => r.status === 'pending' && !r.archived).length;
    }
    const [path, query] = hash.replace(/^#/, '').split('?');
    const parts = path.split('/').filter(Boolean);
    const params = new URLSearchParams(query || '');
    const view = $('#app');
    if (parts[0] !== 'req' && parts[0] !== 'review') S.fromHistory = parts[0] === 'history';
    renderChrome();
    refreshBell();
    if (parts[0] === 'history') return await renderHistory();
    if (!parts[0] || parts[0] === 'home') return await renderHome();
    if (parts[0] === 'tracking') return await renderTracking();
    if (parts[0] === 'unit') { if (parts[1] && isMultiUnit()) { setScope(parts[1]); renderChrome(); } return await renderUnit(parts[1] || getScope() || S.user.unitId, params.get('tab') || 'overview'); }
    if (S.user.role === 'requester') {
      if (parts[0] === 'req' && parts[2] === 'fix') return await renderFix(parts[1]);
      if (parts[0] === 'req' && parts[2] === 'edit') return await renderEditor(parts[1], +parts[3] || 1, params.get('cat'));
      if (parts[0] === 'req' && parts[1]) return await renderDetail(parts[1]);
      return await renderMy();
    } else {
      if (parts[0] === 'review' && parts[2] === 'return') return await renderSandbox(parts[1]);
      if (parts[0] === 'review' && parts[1]) return await renderReview(parts[1]);
      return await renderInbox(params.get('tab') || 'pending');
    }
  } catch (e) {
    $('#app').innerHTML = `<div class="page"><div class="banner red"><div><b>เกิดข้อผิดพลาดในการดำเนินการ</b><br>${esc(e.message)}</div></div><a href="#/">กลับสู่หน้าหลัก</a></div>`;
  }
}

// ------------------------------------------------------------------ yearly cycle: request → quarterly tracking → closing
const pad2 = x => String(x).padStart(2, '0');
const realTodayBe = () => { const d = new Date(); return `${d.getFullYear() + 543}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const todayBe = () => store.get('br-demo-date') || realTodayBe();
const beToDate = be => { const [y, m, d] = be.split('-').map(Number); return new Date(y - 543, m - 1, d); };
const daysBetween = (a, b) => Math.round((beToDate(b) - beToDate(a)) / 86400000);
const fyOf = be => { const [y, m] = be.split('-').map(Number); return m >= 10 ? y + 1 : y; };
const qOf = be => { const m = +be.split('-')[1]; return m >= 10 ? 0 : m <= 3 ? 1 : m <= 6 ? 2 : 3; };
const Q_SHORT = ['ไตรมาส 1', 'ไตรมาส 2', 'ไตรมาส 3', 'ไตรมาส 4'];
function curQuarter(fy) { const t = todayBe(), f = fyOf(t); return f < fy ? -1 : f > fy ? 3 : qOf(t); }
function currentPhase() {
  const t = todayBe(), ph = S.meta.cycle.phases;
  return ph.find(p => t >= p.start && t <= p.end) || (t < ph[0].start ? ph[0] : ph[ph.length - 1]);
}
const DEMO_DATES = [['', 'วันที่ปัจจุบัน'], ['2570-05-15', '15 พ.ค. 2570'], ['2570-09-10', '10 ก.ย. 2570']];
// quarter plan / disbursement of a request (list summary carries them; full request is computed here)
const qPlanOf = r => r.qPlan || [0, 1, 2, 3].map(q => r.data.cats ? allQ(r.data, q) : quarterOfPlan(r.data, q));
const disbQOf = r => r.disbursedQ || [0, 1, 2, 3].map(q => (r.disbursements || []).filter(d => d.quarter === q).reduce((a, d) => a + n(d.amount), 0));
const disbOf = r => r.disbursed != null ? n(r.disbursed) : (r.disbursements || []).reduce((a, d) => a + n(d.amount), 0);
const cum = (arr, upto) => arr.slice(0, upto + 1).reduce((a, v) => a + n(v), 0);
const pct = (a, b) => b > 0 ? Math.min(100, Math.round(a / b * 100)) : 0;
const pbar = (a, b, cls = '') => `<div class="pbar ${cls}"><span style="width:${pct(a, b)}%"></span></div>`;

function buildAlerts(list, ov) {
  const t = todayBe(), fy = S.meta.fiscalYear, cq = curQuarter(fy), ph = currentPhase(), isReq = S.user.role === 'requester', out = [];
  const mine = ov.scope;
  if (ph.key === 'request') {
    const left = daysBetween(t, ph.end), remain = Math.max(0, mine.target - mine.requested);
    out.push({ type: 'request', level: left <= 14 ? 'red' : 'info', title: `${ph.name}สิ้นสุดวันที่ ${beDate(ph.end)} (อีก ${Math.max(0, left)} วัน)`,
      text: remain > 0 ? `กรอบวงเงินของหน่วยงานยังไม่ได้ยื่นคำขอ ${fmt(remain)} จาก ${fmt(mine.target)}` : 'ยื่นคำขอครบตามกรอบวงเงินของหน่วยงานแล้ว',
      actions: isReq ? [{ label: '+ สร้างคำขอใหม่', action: 'new-request', cls: 'primary' }] : [] });
  }
  const drafts = list.filter(r => r.status === 'draft');
  if (isReq && drafts.length) out.push({ type: 'request', level: 'amber', title: `ฉบับร่าง ${drafts.length} รายการยังไม่ได้ยื่นคำขอ`, text: `วงเงินรวม ${fmt(drafts.reduce((a, r) => a + n(r.total), 0))}`, actions: [{ label: 'รายการคำขอ', href: '#/my' }] });
  const pend = list.filter(r => r.status === 'pending');
  if (!isReq && pend.length) out.push({ type: 'request', level: 'amber', title: `คำขอรอการพิจารณา ${pend.length} รายการ`, text: `วงเงินรวม ${fmt(pend.reduce((a, r) => a + n(r.total), 0))}`, actions: [{ label: 'พิจารณาคำขอ', href: '#/inbox' }] });
  list.filter(r => r.status === 'approved').forEach(r => {
    const plan = qPlanOf(r), done = disbOf(r), cq = curQuarter(r.fiscalYear), fy = r.fiscalYear;
    if (cq >= 0) {
      const due = cum(plan, cq), gap = due - done, overdue = cum(plan, cq - 1) - done;
      if (gap > 0.5) out.push({ type: 'spend', level: overdue > 0.5 ? 'red' : 'amber', id: r.id,
        title: `ยังไม่ได้เบิกจ่าย ${fmt(gap)}`, ref: `${r.number} ${r.title}${carried(r) ? ` (ปีงบประมาณ ${r.fiscalYear})` : ''}`,
        text: `${carried(r) ? `เลยสิ้นปีงบประมาณ ${fy} แล้ว` : `เหลืออีก ${Math.max(0, daysBetween(t, qEndBe(fy, Math.min(3, cq))))} วันสิ้น${Q_SHORT[cq]}`} · ตามแผนต้องเบิกจ่ายสะสม ${fmt(due)} · เบิกจ่ายแล้ว ${fmt(done)}${overdue > 0.5 ? ` · ค้างจากไตรมาสก่อนหน้า ${fmt(overdue)}` : ''}`,
        actions: isReq ? [{ label: 'บันทึกการเบิกจ่าย', action: 'disburse-open', id: r.id, cls: 'primary' }] : [{ label: 'รายละเอียด', href: `#/review/${r.id}` }] });
    }
    const ended = r.formType === 'project' && r.end && r.end < t, yearEnd = ph.key === 'closing' && r.formType !== 'project';
    if (ended || yearEnd) out.push({ type: 'close', level: 'red', id: r.id,
      title: ended ? `สิ้นสุดโครงการแล้ว ${daysBetween(r.end, t)} วัน · กรุณาปิดโครงการ` : 'ถึงกำหนดปิดคำขอประจำปี', ref: `${r.number} ${r.title}`,
      text: `เบิกจ่ายแล้ว ${fmt(done)} จากวงเงิน ${fmt(r.total)}${n(r.total) - done > 0.5 ? ` · เงินเหลือจ่าย ${fmt(n(r.total) - done)}` : ''}`,
      actions: isReq ? [{ label: 'ปิดโครงการ', action: 'close-open', id: r.id, cls: 'secondary' }] : [{ label: 'รายละเอียด', href: `#/review/${r.id}` }] });
  });
  const rank = { red: 0, amber: 1, info: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level]);
}

const ALERT_TYPES = [['', 'ทั้งหมด'], ['close', 'ปิดโครงการ'], ['spend', 'การเบิกจ่าย'], ['request', 'คำขอ']];
function alertsCard(alerts) {
  const f = S.alertFilter || '', rows = alerts.filter(a => !f || a.type === f), multi = isMultiUnit();
  const cnt = k => alerts.filter(a => !k || a.type === k).length;
  return `<div class="bell-head"><h2>การแจ้งเตือน</h2><span class="count-pill ${alerts.some(a => a.level === 'red') ? 'red' : ''}">${alerts.length}</span><span class="spacer"></span><button class="icon-btn" data-action="bell-close" aria-label="ปิด">${X_ICON}</button></div>
    <div class="alert-filter">${ALERT_TYPES.map(([k, l]) => `<button class="afl ${f === k ? 'on' : ''}" data-action="alert-filter" data-k="${k}">${l}<span>${cnt(k)}</span></button>`).join('')}</div>
    ${rows.length ? `<div class="alert-list compact">${rows.map(a => `<div class="alert ${a.level}"><span class="alert-dot"></span><div class="alert-body">
        ${a.ref ? `<div class="alert-ref">${esc(a.ref)}${multi && a.unit ? ` · ${esc(a.unit)}` : ''}</div>` : ''}<div class="strong">${esc(a.title)}</div><div class="small muted">${esc(a.text)}</div>
        ${a.actions.length ? `<div class="alert-act">${a.actions.map(x => x.href ? `<a class="btn sm" href="${x.href}" data-action="bell-close">${x.label}</a>` : `<button class="btn sm ${x.cls || ''}" data-action="${x.action}" ${x.id ? `data-id="${x.id}"` : ''}>${x.label}</button>`).join('')}</div>` : ''}</div></div>`).join('')}</div>`
      : '<div class="empty">ไม่มีการแจ้งเตือน</div>'}`;
}

// bell: alerts of everything in the user's scope, refreshed on every page
function unitStats(all) {
  const list = all.filter(r => !isArchived(r)), st = {};
  myUnits().forEach(u => { st[u.id] = { pending: 0, alerts: 0, red: 0 }; });
  list.forEach(r => { if (r.status === 'pending' && st[r.unitId]) st[r.unitId].pending++; });
  buildAlerts(list, { units: [], scope: { target: 0, requested: 0, draft: 0 } }).forEach(a => {
    const r = a.id && list.find(x => x.id === a.id); if (r && st[r.unitId]) { st[r.unitId].alerts++; if (a.level === 'red') st[r.unitId].red++; } });
  return st;
}
async function refreshBell() {
  try {
    const [ov, all] = await Promise.all([GET('/overview'), GET('/requests')]);
    S.unitStats = unitStats(all);
    const sc = getScope(), units = ov.units.filter(u => !sc || u.id === sc);
    const list = all.filter(r => !isArchived(r) && (!sc || r.unitId === sc)), sum = k => units.reduce((a, u) => a + n(u[k]), 0);
    const scoped = { ...ov, units, scope: { target: sum('target'), requested: sum('requested'), draft: sum('draft') } };
    S.bellAlerts = buildAlerts(list, scoped).map(a => ({ ...a, unit: a.id ? (unitOf((list.find(r => r.id === a.id) || {}).unitId) || {}).name : '' }));
    const b = $('#bell-badge'); if (!b) return;
    const red = S.bellAlerts.filter(a => a.level === 'red').length;
    b.hidden = !S.bellAlerts.length; b.textContent = S.bellAlerts.length; b.classList.toggle('red', red > 0);
    const pop = $('#bell-pop'); if (pop && !pop.hidden) pop.innerHTML = alertsCard(S.bellAlerts);
    const up = $('#unit-pop'); if (up && !up.hidden) drawUnitPicker();
    const ub = $('#unit-btn-dot'); if (ub) { const tot = Object.values(S.unitStats).reduce((a, x) => a + x.pending + x.alerts, 0); ub.hidden = !tot; }
  } catch (e) { /* bell is best-effort */ }
}
function drawUnitPicker() {
  const pop = $('#unit-pop'); if (!pop) return;
  const q = (S.unitQ || '').trim().toLowerCase(), st = S.unitStats || {}, pins = getPins(), cur = getScope();
  const units = myUnits().filter(u => !q || u.name.toLowerCase().includes(q));
  const urgent = u => (st[u.id] || {}).pending + (st[u.id] || {}).alerts > 0;
  const score = u => { const x = st[u.id] || {}; return (x.red || 0) * 100 + (x.alerts || 0) * 10 + (x.pending || 0); };
  const row = u => { const x = st[u.id] || {}; return `<div class="up-row ${cur === u.id ? 'on' : ''}" data-action="set-scope" data-unit="${u.id}"><span class="up-name">${esc(u.name)}</span>
      ${x.pending ? `<span class="up-badge">รอ ${x.pending}</span>` : ''}${x.alerts ? `<span class="up-badge ${x.red ? 'red' : ''}">⏰ ${x.alerts}</span>` : ''}
      <button class="up-pin ${pins.includes(u.id) ? 'on' : ''}" data-action="pin-unit" data-unit="${u.id}" title="${pins.includes(u.id) ? 'เลิกปักหมุด' : 'ปักหมุด'}" aria-label="ปักหมุด">${pins.includes(u.id) ? '★' : '☆'}</button></div>`; };
  const pinned = units.filter(u => pins.includes(u.id)), act = units.filter(u => !pins.includes(u.id) && urgent(u)).sort((a, b) => score(b) - score(a));
  const rest = units.filter(u => !pins.includes(u.id) && !urgent(u));
  const group = (title, arr) => arr.length ? `<div class="up-group">${title}</div>${arr.map(row).join('')}` : '';
  const byType = t => rest.filter(u => u.type === t);
  pop.innerHTML = `<div class="up-search"><input class="in" id="unit-q" placeholder="พิมพ์ชื่อหน่วยงาน" value="${esc(S.unitQ || '')}"></div>
    <div class="up-list">${!q ? `<div class="up-row all ${!cur ? 'on' : ''}" data-action="set-scope" data-unit=""><span class="up-name">ทุกหน่วยงาน (${myUnits().length})</span></div>` : ''}
    ${group('★ ปักหมุด', pinned)}${group('⚠ ต้องดำเนินการ', act)}${group('หลักสูตร', byType('curriculum'))}${group('หน่วยงาน', byType('department'))}
    ${units.length ? '' : '<div class="empty">ไม่พบหน่วยงาน</div>'}</div>`;
  const inp = $('#unit-q'); inp.addEventListener('input', () => { S.unitQ = inp.value; const pos = inp.selectionStart; drawUnitPicker(); const i2 = $('#unit-q'); i2.focus(); i2.setSelectionRange(pos, pos); });
}
function closeBell() { const p = $('#bell-pop'); if (p) p.hidden = true; }
document.addEventListener('click', ev => { const u = $('#unit-pop'); if (u && !u.hidden && !ev.target.closest('.unit-wrap')) u.hidden = true; });
document.addEventListener('click', ev => { const p = $('#bell-pop'); if (p && !p.hidden && !ev.target.closest('.bell-wrap') && !ev.target.closest('.modal')) p.hidden = true; });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') closeBell(); });

function phaseCard() {
  const t = todayBe(), cur = currentPhase(), ph = S.meta.cycle.phases, ci = ph.indexOf(cur);
  return `<div class="card"><div class="card-title"><h2>รอบการดำเนินงาน ปีงบประมาณ ${S.meta.fiscalYear}</h2><span class="muted small">ขณะนี้: <b class="ink">${cur.name}</b> · สิ้นสุด ${beDate(cur.end)} (อีก ${Math.max(0, daysBetween(t, cur.end))} วัน)</span></div>
    <div class="phases">${ph.map((p, i) => `<div class="ph ${i < ci ? 'past' : i === ci ? 'cur' : ''}"><div><span class="ph-no">${i + 1}</span><b>${p.name}</b></div><div class="small">${beDate(p.start)} – ${beDate(p.end)}</div></div>`).join('')}</div></div>`;
}

function unitsCard(ov, single) {
  const F = ov.scope, multi = isMultiUnit(), all = multi && !getScope() && !single, remain = Math.max(0, F.target - F.requested);
  const seg = (v, cls, label) => v > 0 ? `<span class="${cls}" style="width:${v / Math.max(F.target, F.requested + F.draft, 1) * 100}%" title="${label} ${fmt(v)}"></span>` : '';
  const uid = !all && ov.units[0] && ov.units[0].id;
  return `<div class="card"><div class="card-title"><h2>สรุปงบประมาณ${all ? 'หน่วยงานในความรับผิดชอบ' : ` · ${esc(F.name)}`} ปีงบประมาณ ${ov.fiscalYear}</h2>${all ? `<span class="small muted">${ov.units.length} หน่วยงาน</span>` : ''}</div>
    <div class="stat-grid">
      <div class="stat big"><div class="lbl">กรอบวงเงิน${all ? 'รวม' : 'ของหน่วยงาน'}</div><div class="val">${fmt(F.target)}</div></div>
      <div class="stat"><div class="lbl">ยื่นคำขอแล้ว</div><div class="val">${fmt(F.requested)}</div><div class="small muted">${pct(F.requested, F.target)}% ของกรอบวงเงิน</div></div>
      <div class="stat"><div class="lbl">อนุมัติแล้ว</div><div class="val green">${fmt(F.approved)}</div><div class="small muted">รอพิจารณา ${fmt(F.pending)}</div></div>
      <div class="stat"><div class="lbl">เบิกจ่ายแล้ว</div><div class="val">${fmt(F.disbursed)}</div><div class="small muted">${pct(F.disbursed, F.approved)}% ของวงเงินอนุมัติ</div></div>
      <div class="stat"><div class="lbl">คงเหลือที่ต้องจัดทำคำขอ</div><div class="val orange">${fmt(remain)}</div><div class="small muted">ฉบับร่าง ${fmt(F.draft)}</div></div>
    </div>
    <div style="padding:0 24px ${all ? 8 : 24}px"><div class="stack">${seg(F.approved, 's-ok', 'อนุมัติแล้ว')}${seg(F.pending, 's-pend', 'รอพิจารณา')}${seg(F.draft, 's-draft', 'ฉบับร่าง')}</div>
      <div class="legend-row small"><span><i class="s-ok"></i>อนุมัติแล้ว</span><span><i class="s-pend"></i>รอพิจารณา/ตีกลับ</span><span><i class="s-draft"></i>ฉบับร่าง</span><span><i class="s-rest"></i>ยังไม่ได้จัดทำคำขอ</span></div></div>
    ${all ? `<div class="units-tools"><input class="in" id="units-q" placeholder="ค้นหาหน่วยงาน" value="${esc(S.unitsQ || '')}"><label class="check"><input type="checkbox" data-action="units-urgent" ${S.unitsUrgentOnly !== false ? 'checked' : ''}> แสดงเฉพาะหน่วยงานที่ต้องดำเนินการ</label><span class="spacer"></span><span class="small muted" id="units-count"></span></div>
      <div id="units-table"></div>` : ''}</div>`;
}
function drawUnitsTable() {
  const box = $('#units-table'); if (!box) return;
  const ov = S.homeOv, st = unitStats(S.homeAll || []), q = (S.unitsQ || '').trim().toLowerCase(), only = S.unitsUrgentOnly !== false;
  const score = u => { const x = st[u.id] || {}; return (x.red || 0) * 100 + (x.alerts || 0) * 10 + (x.pending || 0); };
  const all = ov.units.filter(u => !q || u.name.toLowerCase().includes(q));
  const rows = all.filter(u => !only || score(u) > 0).sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name, 'th'));
  $('#units-count').textContent = `แสดง ${rows.length} จาก ${ov.units.length} หน่วยงาน`;
  box.innerHTML = rows.length ? `<table class="t"><tr><th>หน่วยงาน</th><th class="num">รอพิจารณา</th><th class="num">แจ้งเตือน</th><th class="num">กรอบวงเงิน</th><th class="num">ยื่นคำขอแล้ว</th><th class="num">เบิกจ่ายแล้ว</th><th style="width:15%">ความคืบหน้าการยื่นคำขอ</th><th></th></tr>
    ${rows.map(u => { const x = st[u.id] || {}; return `<tr class="click" data-action="set-scope" data-unit="${u.id}"><td class="strong">${esc(u.name)}</td><td class="num">${x.pending ? `<span class="up-badge">${x.pending} รายการ</span>` : '–'}</td><td class="num">${x.alerts ? `<span class="up-badge ${x.red ? 'red' : ''}">⏰ ${x.alerts}</span>` : '–'}</td>
      <td class="num">${fmt(u.target)}</td><td class="num">${fmt(u.requested)}</td><td class="num">${fmt(u.disbursed)}</td><td><div class="row" style="gap:8px">${pbar(u.requested, u.target)}<span class="small nowrap">${pct(u.requested, u.target)}%</span></div></td><td class="nowrap"><span class="link-btn">ดูหน่วยงานนี้ →</span></td></tr>`; }).join('')}</table>`
    : `<div class="empty">${only ? 'ไม่มีหน่วยงานที่ต้องดำเนินการ · <a data-action="units-show-all">แสดงทุกหน่วยงาน</a>' : 'ไม่พบหน่วยงาน'}</div>`;
}

function curBadge(key) { return currentPhase().key === key ? '<span class="chip pending">ช่วงปัจจุบัน</span>' : ''; }

function requestPanel(ov, list) {
  const m = ov.scope, isReq = S.user.role === 'requester', remain = Math.max(0, m.target - m.requested);
  const by = st => list.filter(r => r.status === st).reduce((a, r) => a + n(r.total), 0);
  return `<div class="card">
    <div class="stat-grid four">
      <div class="stat"><div class="lbl">กรอบวงเงินของหน่วยงาน</div><div class="val">${fmt(m.target)}</div></div>
      <div class="stat"><div class="lbl">ยื่นคำขอแล้ว</div><div class="val">${fmt(m.requested)}</div><div class="small muted">${pct(m.requested, m.target)}% ของกรอบวงเงิน</div></div>
      <div class="stat"><div class="lbl">ฉบับร่าง</div><div class="val">${fmt(m.draft)}</div></div>
      <div class="stat"><div class="lbl">คงเหลือที่ต้องจัดทำคำขอ</div><div class="val orange">${fmt(remain)}</div></div>
    </div>
    <div style="padding:0 24px 24px">${pbar(m.requested, m.target)}
      <div class="row wrap" style="margin-top:14px">${['draft', 'pending', 'returned', 'approved', 'closed'].map(st => `<span class="mini">${chip(st)} ${fmt(by(st))}</span>`).join('')}<span class="spacer"></span>
      ${isReq ? '<a class="btn" href="#/my">รายการคำขอ</a><button class="btn primary" data-action="new-request">+ สร้างคำขอใหม่</button>' : '<a class="btn primary" href="#/inbox">พิจารณาคำขอ</a>'}</div></div></div>`;
}

function trackingPanel(list) {
  const fy = S.meta.fiscalYear, cq = curQuarter(fy), isReq = S.user.role === 'requester';
  const rows = list.filter(r => r.status === 'approved' || r.status === 'closed');
  const tot = rows.reduce((a, r) => a + n(r.total), 0), done = rows.reduce((a, r) => a + disbOf(r), 0);
  return `<div class="card"><div class="card-title slim"><span class="small muted">เบิกจ่ายแล้ว ${fmt(done)} จาก ${fmt(tot)} (${pct(done, tot)}%)</span></div>
    ${rows.length ? `<div style="overflow-x:auto"><table class="t"><tr><th>เลขที่คำขอ</th><th>ชื่อคำขอ</th><th class="num">วงเงินอนุมัติ</th>${Q_SHORT.map((q, i) => `<th class="num nowrap ${i === cq ? 'qcur' : ''}">${q}</th>`).join('')}<th style="width:150px">เบิกจ่ายรวม</th><th></th></tr>
    ${rows.map(r => { const plan = qPlanOf(r), dq = disbQOf(r), d = disbOf(r); return `<tr><td class="strong nowrap code">${r.number}</td><td>${esc(r.title)}<div>${chip(r.status)}</div></td><td class="num strong">${fmt(r.total)}</td>
      ${plan.map((p, q) => { const due = cum(plan, q), got = d; const st = !p && !dq[q] ? 'none' : q > cq ? 'future' : got + 0.5 >= due ? 'ok' : q < cq ? 'bad' : 'warn'; return `<td class="num qcell ${st} ${q === cq ? 'qcur' : ''}">${st === 'none' ? '–' : `${fnum(dq[q])}<div class="small">/ ${fnum(p)}</div>`}</td>`; }).join('')}
      <td>${pbar(d, r.total, d + 0.5 >= n(r.total) ? 'ok' : '')}<div class="small muted">${pct(d, r.total)}% · คงเหลือ ${fmt(n(r.total) - d)}</div></td>
      <td class="nowrap">${isReq && r.status === 'approved' ? `<button class="btn sm primary" data-action="disburse-open" data-id="${r.id}">บันทึกการเบิกจ่าย</button>` : `<a class="btn sm" href="#/${isReq ? 'req' : 'review'}/${r.id}">รายละเอียด</a>`}</td></tr>`; }).join('')}</table></div>
    <div class="legend-row small" style="padding:12px 24px 20px"><span><i class="q-ok"></i>เบิกจ่ายครบตามแผน</span><span><i class="q-warn"></i>ไตรมาสปัจจุบันยังเบิกไม่ครบ</span><span><i class="q-bad"></i>ค้างเบิกจากไตรมาสที่ผ่านมา</span></div>`
    : '<div class="empty">ยังไม่มีคำขอที่ได้รับอนุมัติ</div>'}</div>`;
}

function closingPanel(list) {
  const t = todayBe(), ph = currentPhase(), isReq = S.user.role === 'requester';
  const rows = list.filter(r => r.status === 'approved' || r.status === 'closed');
  return `<div class="card">
    ${rows.length ? `<table class="t"><tr><th>เลขที่คำขอ</th><th>ชื่อคำขอ</th><th>สิ้นสุดโครงการ</th><th class="num">เบิกจ่ายแล้ว</th><th class="num">เงินเหลือจ่าย</th><th>สถานะ</th><th></th></tr>
    ${rows.map(r => { const d = disbOf(r), due = r.status === 'approved' && ((r.formType === 'project' && r.end && r.end < t) || (ph.key === 'closing' && r.formType !== 'project'));
      const st = r.status === 'closed' ? chip('closed') : due ? '<span class="chip returned">ถึงกำหนดปิดโครงการ</span>' : '<span class="chip draft">อยู่ระหว่างดำเนินโครงการ</span>';
      return `<tr><td class="strong nowrap code">${r.number}</td><td>${esc(r.title)}</td><td class="nowrap">${r.formType === 'project' ? beDate(r.end) : 'สิ้นปีงบประมาณ'}</td><td class="num">${fmt(d)}<div class="small muted">จาก ${fmt(r.total)}</div></td><td class="num">${fmt(n(r.total) - d)}</td><td>${st}</td>
      <td class="nowrap">${isReq && r.status === 'approved' ? `<button class="btn sm ${due ? 'secondary' : ''}" data-action="close-open" data-id="${r.id}">ปิดโครงการ</button>` : `<a class="btn sm" href="#/${isReq ? 'req' : 'review'}/${r.id}">รายละเอียด</a>`}</td></tr>`; }).join('')}</table>`
    : '<div class="empty">ยังไม่มีคำขอที่ได้รับอนุมัติ</div>'}</div>`;
}

// ---- phase hero: the work of the current phase comes first
function heroStat(label, val, cls = '') { return `<div class="hstat"><div class="lbl">${label}</div><div class="val ${cls}">${val}</div></div>`; }
function heroCard(ph, body) {
  const t = todayBe(), left = Math.max(0, daysBetween(t, ph.end)), i = S.meta.cycle.phases.indexOf(ph) + 1;
  const all = S.meta.cycle.phases, ci = all.indexOf(ph);
  return `<div class="hero"><div class="hero-top"><span class="hero-no">${i}</span><div style="flex:1"><div class="hero-kicker">ช่วงปัจจุบัน · ${beDate(ph.start)} – ${beDate(ph.end)}</div><h2 class="hero-title">${ph.name}</h2></div>
    <div class="hero-left"><div class="val">${left}</div><div class="small">วันที่เหลือ</div></div></div>
    <div class="mini-phases">${all.map((p, k) => `<div class="mp ${k < ci ? 'past' : k === ci ? 'cur' : ''}"><b>${k + 1}. ${p.name}</b><span>${beDate(p.start)} – ${beDate(p.end)}</span></div>`).join('')}</div>${body}</div>`;
}
function requestHero(ov, list) {
  const ph = currentPhase(), m = ov.scope, isReq = S.user.role === 'requester';
  if (!isReq) {
    const pend = list.filter(r => r.status === 'pending');
    return heroCard(ph, `<div class="hero-stats">${heroStat('คำขอรอการพิจารณา', `${pend.length} รายการ`, 'orange')}${heroStat('วงเงินรอการพิจารณา', fmt(pend.reduce((a, r) => a + n(r.total), 0)))}${heroStat('ยื่นคำขอแล้ว', `${fmt(m.requested)}`)}${heroStat(isMultiUnit() && !getScope() ? 'กรอบวงเงินรวมทุกหน่วยงาน' : 'กรอบวงเงินของหน่วยงาน', fmt(m.target))}</div>
      <div class="hero-actions"><a class="btn primary lg" href="#/inbox">พิจารณาคำขอ (${pend.length})</a></div>`);
  }
  const remain = Math.max(0, m.target - m.requested);
  return heroCard(ph, `<div class="hero-stats">${heroStat('คงเหลือที่ต้องจัดทำคำขอ', fmt(remain), 'orange')}${heroStat('ยื่นคำขอแล้ว', fmt(m.requested))}${heroStat('ฉบับร่าง', fmt(m.draft))}${heroStat('กรอบวงเงินของหน่วยงาน', fmt(m.target))}</div>
    <div class="hero-progress">${pbar(m.requested, m.target)}<span class="small nowrap">ยื่นคำขอแล้ว ${pct(m.requested, m.target)}% ของกรอบวงเงิน</span></div>
    <div class="hero-actions"><button class="btn primary lg" data-action="new-request">+ สร้างคำขอใหม่</button><button class="btn lg" data-action="copy-open">สร้างจากคำขอเดิม</button></div>`);
}
function trackingHero(list) {
  const ph = currentPhase(), cq = curQuarter(S.meta.fiscalYear), rows = list.filter(r => r.status === 'approved');
  let due = 0, overdue = 0, qPlanNow = 0, qDoneNow = 0;
  rows.forEach(r => { const p = qPlanOf(r), d = disbOf(r); if (cq >= 0) { due += Math.max(0, cum(p, cq) - d); overdue += Math.max(0, cum(p, cq - 1) - d); qPlanNow += n(p[cq]); qDoneNow += n(disbQOf(r)[cq]); } });
  const late = rows.filter(r => cq >= 0 && cum(qPlanOf(r), cq) - disbOf(r) > 0.5).length;
  return heroCard(ph, `<div class="hero-stats">${heroStat(`ต้องเบิกจ่ายถึง${Q_SHORT[Math.max(0, cq)]}`, fmt(due), 'orange')}${heroStat('ค้างเบิกจากไตรมาสก่อนหน้า', fmt(overdue), overdue > 0.5 ? 'red' : '')}${heroStat(`แผน${Q_SHORT[Math.max(0, cq)]}`, fmt(qPlanNow))}${heroStat('คำขอที่ยังเบิกไม่ครบ', `${late} รายการ`)}</div>
    <div class="hero-actions"><a class="btn primary lg" href="#/tracking">ไปหน้าติดตามการใช้งบ →</a></div>`);
}
function closingHero(list) {
  const ph = currentPhase(), t = todayBe(), rows = list.filter(r => r.status === 'approved' || r.status === 'closed');
  const open = rows.filter(r => r.status === 'approved'), closed = rows.filter(r => r.status === 'closed');
  const left = open.reduce((a, r) => a + n(r.total) - disbOf(r), 0);
  return heroCard(ph, `<div class="hero-stats">${heroStat('รอปิดโครงการ', `${open.length} รายการ`, 'orange')}${heroStat('ปิดโครงการแล้ว', `${closed.length} รายการ`, 'green')}${heroStat('เงินเหลือจ่ายรวม (ยังไม่ปิด)', fmt(left))}${heroStat('กำหนดปิดโครงการ', beDate(ph.end))}</div>
    <div class="hero-progress">${pbar(closed.length, rows.length, 'ok')}<span class="small nowrap">ปิดแล้ว ${closed.length}/${rows.length} รายการ</span></div>`);
}
function homeRequestList(list) {
  const isReq = S.user.role === 'requester';
  const rank = isReq ? { returned: 0, draft: 1, pending: 2, approved: 3, closed: 4 } : { pending: 0, returned: 1, approved: 2, closed: 3 };
  const rows = list.filter(r => isReq || r.status !== 'draft').sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9));
  const act = r => isReq
    ? r.status === 'draft' ? `<a class="btn sm primary" href="#/req/${r.id}/edit/1">แก้ไข</a>` : r.status === 'returned' ? `<a class="btn sm danger-fill" href="#/req/${r.id}/fix">แก้ไข</a>` : `<a class="btn sm" href="#/req/${r.id}">รายละเอียด</a>`
    : r.status === 'pending' ? `<a class="btn sm primary" href="#/review/${r.id}">พิจารณา</a>` : `<a class="btn sm" href="#/review/${r.id}">รายละเอียด</a>`;
  const showUnit = isMultiUnit() && !getScope();
  return `<div class="card focus"><div class="card-title"><h2>รายการคำขอ ปีงบประมาณ ${S.meta.fiscalYear}</h2><div class="right"><a class="link-btn" href="${isReq ? '#/my' : '#/inbox?tab=all'}">ดูทั้งหมด →</a></div></div>
    ${rows.length ? `<table class="t"><tr><th>เลขที่คำขอ</th><th>ชื่อคำขอ</th>${showUnit ? '<th>หน่วยงาน</th>' : ''}<th>แบบฟอร์ม</th><th class="num">วงเงินที่ขอ</th><th>สถานะ</th><th>ปรับปรุงล่าสุด</th><th></th></tr>
    ${rows.map(r => `<tr><td class="strong nowrap code">${r.number}</td><td>${esc(r.title)}${fyTag(r)}</td>${showUnit ? `<td class="small">${esc(unitOf(r.unitId).name)}</td>` : ''}<td><span class="badge ${r.formType === 'budget' ? 'budget' : ''}">${FORM_SHORT[r.formType]}</span></td><td class="num">${fmt(r.total)}</td><td>${chip(r.status)}</td><td class="small nowrap">${thDate(r.updatedAt, false)}</td><td class="nowrap">${act(r)}</td></tr>`).join('')}</table>`
    : `<div class="empty">ยังไม่มีคำขอในปีงบประมาณนี้${isReq ? ' <a data-action="new-request">+ สร้างคำขอใหม่</a>' : ''}</div>`}</div>`;
}
const fold = (title, html) => `<details class="fold"><summary><span>ดูข้อมูล${title.replace(/^\d\.\s*/, '')}</span><span class="fold-btn"></span></summary>${html}</details>`;

async function renderHome() {
  const [ov0, all] = await Promise.all([GET('/overview'), GET('/requests')]);
  const multi = isMultiUnit();
  const sel = getScope(), t = todayBe(), ph = currentPhase();
  S.homeAll = all; S.homeOv = ov0;
  const list = all.filter(r => !isArchived(r) && (!sel || r.unitId === sel));
  const units = ov0.units.filter(u => !sel || u.id === sel);
  const sum = k => units.reduce((a, u) => a + n(u[k]), 0);
  const ov = { ...ov0, units, scope: { name: sel ? unitOf(sel).name : multi ? 'หน่วยงานในความรับผิดชอบ' : (units[0] || {}).name, target: sum('target'), requested: sum('requested'), approved: sum('approved'), disbursed: sum('disbursed'), draft: sum('draft'), pending: sum('pending') } };
  const focus = {
    request: requestHero(ov, list) + homeRequestList(list),
    tracking: trackingHero(list) + trackingPanel(list),
    closing: closingHero(list) + closingPanel(list)
  }[ph.key];
  const others = {
    request: [['2. ช่วงติดตามการใช้งบรายไตรมาส', trackingPanel(list)], ['3. ช่วงปิดโครงการ', closingPanel(list)]],
    tracking: [['รายการคำขอ', homeRequestList(list)], ['3. ช่วงปิดโครงการ', closingPanel(list)]],
    closing: [['2. ช่วงติดตามการใช้งบรายไตรมาส', trackingPanel(list)], ['รายการคำขอ', homeRequestList(list)]]
  }[ph.key];
  $('#app').innerHTML = `<div class="page">
    <div class="head"><div><h1>ภาพรวมงบประมาณ ปีงบประมาณ ${S.meta.fiscalYear}</h1><div class="sub">${esc(sel ? unitOf(sel).name : scopeName())} · วันที่ ${beDate(t)}</div></div>
      <label class="f demo-date no-print"><span class="small muted">จำลองวันที่</span><select class="in" id="demo-date">${DEMO_DATES.map(([v, l]) => `<option value="${v}" ${(store.get('br-demo-date') || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
    ${unitsCard(ov)}
    ${focus}
    <div class="folds">${others.map(([t, h]) => fold(t, h)).join('')}</div>
  </div>`;
  $('#demo-date').addEventListener('change', e => { store.set('br-demo-date', e.target.value || null); renderHome(); refreshBell(); });
  drawUnitsTable();
  const uq = $('#units-q'); if (uq) uq.addEventListener('input', () => { S.unitsQ = uq.value; drawUnitsTable(); });
}

// ------------------------------------------------------------------ unit page: overview · finance · documents of one unit
function unitScope(ov0, id) {
  const u = ov0.units.find(x => x.id === id) || { target: 0, requested: 0, approved: 0, disbursed: 0, draft: 0, pending: 0 };
  return { ...ov0, units: [u], scope: { ...u, name: unitOf(id).name } };
}
const UNIT_TABS = [['overview', 'ภาพรวม'], ['finance', 'การเงิน'], ['docs', 'เอกสารคำขอ']];

async function renderUnit(id, tab) {
  const mine = myUnits();
  if (!mine.some(u => u.id === id)) id = (mine[0] || {}).id;
  const [ov0, all] = await Promise.all([GET('/overview'), GET('/requests')]);
  const un = unitOf(id), ov = unitScope(ov0, id);
  const rowsAll = all.filter(r => r.unitId === id), cur = rowsAll.filter(r => !isArchived(r));
  const isReq = S.user.role === 'requester';
  const head = `<div class="head"><div><h1>ภาพรวมหน่วยงาน</h1><div class="sub">${esc(un.name)} · ${un.type === 'curriculum' ? 'หลักสูตร' : 'หน่วยงาน'} · ผู้อนุมัติ ${esc(approverName(id))}</div></div></div>
    <div class="tabs">${UNIT_TABS.map(([k, l]) => `<a class="tab ${tab === k ? 'on' : ''}" href="#/unit/${id}?tab=${k}">${l}${k === 'docs' ? ` (${rowsAll.length})` : ''}</a>`).join('')}</div>`;
  let body = '';
  if (tab === 'finance') body = unitFinance(cur, ov);
  else if (tab === 'docs') body = unitDocs(rowsAll, id);
  else {
    const by = st => cur.filter(r => r.status === st);
    body = `${unitsCard(ov, true)}
      <div class="card"><div class="card-title"><h2>สถานะคำขอ ปีงบประมาณ ${S.meta.fiscalYear}</h2><a class="link-btn" href="#/unit/${id}?tab=docs">ดูเอกสารคำขอทั้งหมด →</a></div>
        <div class="status-grid">${['draft', 'pending', 'returned', 'approved', 'closed'].filter(st => !(st === 'draft' && !isReq)).map(st => `<a class="status-tile" href="#/unit/${id}?tab=docs&status=${st}">${chip(st)}<div class="val">${by(st).length} รายการ</div><div class="small muted">${fmt(by(st).reduce((a, r) => a + n(r.total), 0))}</div></a>`).join('')}</div></div>
`;
  }
  $('#app').innerHTML = `<div class="page">${head}${body}</div>`;
  bindUnitDocs(rowsAll, id);
}

function unitFinance(cur, ov) {
  const sent = cur.filter(r => r.status !== 'draft'), appr = cur.filter(r => r.status === 'approved' || r.status === 'closed');
  const cats = {};
  sent.forEach(r => Object.entries(r.catTotals || {}).forEach(([c, v]) => { const x = cats[c] || (cats[c] = { req: 0, appr: 0 }); x.req += n(v); if (appr.includes(r)) x.appr += n(v); }));
  const catRows = Object.entries(cats).sort((a, b) => b[1].req - a[1].req), catMax = Math.max(1, ...catRows.map(([, v]) => v.req));
  const plan = [0, 1, 2, 3].map(q => appr.reduce((a, r) => a + n(qPlanOf(r)[q]), 0)), disb = [0, 1, 2, 3].map(q => appr.reduce((a, r) => a + n(disbQOf(r)[q]), 0));
  const cq = curQuarter(S.meta.fiscalYear), qMax = Math.max(1, ...plan, ...disb);
  const top = sent.slice().sort((a, b) => n(b.total) - n(a.total)).slice(0, 5);
  const totApprPlan = plan.reduce((a, v) => a + v, 0), totDisb = disb.reduce((a, v) => a + v, 0);
  return `<div class="card"><div class="card-title"><h2>วงเงินตามหมวดรายจ่าย</h2><span class="small muted">คำขอที่ยื่นแล้ว ปีงบประมาณ ${S.meta.fiscalYear}</span></div>
      ${catRows.length ? `<table class="t"><tr><th>หมวดรายจ่าย</th><th class="num">ยื่นคำขอ</th><th class="num">อนุมัติแล้ว</th><th style="width:34%">สัดส่วน</th></tr>
      ${catRows.map(([c, v]) => `<tr><td class="strong">${esc(c)}</td><td class="num">${fmt(v.req)}</td><td class="num">${fmt(v.appr)}</td><td><div class="hbar"><span class="h-req" style="width:${v.req / catMax * 100}%"></span><span class="h-ok" style="width:${v.appr / catMax * 100}%"></span></div></td></tr>`).join('')}
      <tr class="sum"><td>รวม</td><td class="num">${fmt(catRows.reduce((a, [, v]) => a + v.req, 0))}</td><td class="num">${fmt(catRows.reduce((a, [, v]) => a + v.appr, 0))}</td><td></td></tr></table>
      <div class="legend-row small" style="padding:10px 24px 20px"><span><i class="h-req"></i>ยื่นคำขอ</span><span><i class="h-ok"></i>อนุมัติแล้ว</span></div>` : '<div class="empty">ยังไม่มีคำขอที่ยื่นแล้ว</div>'}</div>
    <div class="card"><div class="card-title"><h2>แผนการใช้จ่ายและการเบิกจ่ายรายไตรมาส</h2><span class="small muted">เบิกจ่ายแล้ว ${fmt(totDisb)} จากแผน ${fmt(totApprPlan)} (${pct(totDisb, totApprPlan)}%)</span></div>
      <div class="qchart">${plan.map((p, q) => `<div class="qcol ${q === cq ? 'cur' : ''}"><div class="qbars"><span class="qb plan" style="height:${p / qMax * 100}%" title="แผน ${fmt(p)}"></span><span class="qb disb ${q <= cq && disb[q] + 0.5 < p ? 'late' : ''}" style="height:${disb[q] / qMax * 100}%" title="เบิกจ่าย ${fmt(disb[q])}"></span></div>
        <div class="strong">${Q_SHORT[q]}${q === cq ? ' (ปัจจุบัน)' : ''}</div><div class="small muted">แผน ${fmt(p)}</div><div class="small">เบิกจ่าย ${fmt(disb[q])}</div></div>`).join('')}</div>
      <div class="legend-row small" style="padding:0 24px 20px"><span><i class="qb-plan"></i>แผนการใช้จ่าย</span><span><i class="qb-disb"></i>เบิกจ่ายแล้ว</span><span><i class="qb-late"></i>เบิกจ่ายต่ำกว่าแผน</span></div></div>
    <div class="card"><div class="card-title"><h2>คำขอที่ใช้วงเงินสูงสุด</h2></div>
      ${top.length ? `<table class="t"><tr><th>เลขที่คำขอ</th><th>ชื่อคำขอ</th><th>สถานะ</th><th class="num">วงเงินที่ขอ</th><th class="num">เบิกจ่ายแล้ว</th><th style="width:20%">สัดส่วนของกรอบวงเงิน</th></tr>
      ${top.map(r => `<tr class="click" data-action="open-doc" data-id="${r.id}"><td class="strong nowrap code">${r.number}</td><td>${esc(r.title)}</td><td>${chip(r.status)}</td><td class="num">${fmt(r.total)}</td><td class="num">${fmt(disbOf(r))}</td><td><div class="row" style="gap:8px">${pbar(r.total, ov.scope.target)}<span class="small">${pct(r.total, ov.scope.target)}%</span></div></td></tr>`).join('')}</table>` : '<div class="empty">ยังไม่มีคำขอที่ยื่นแล้ว</div>'}</div>`;
}

function unitDocs(rows, id) {
  const f = S.udoc || (S.udoc = { q: '', year: '', type: '', status: '' });
  const qs = new URLSearchParams((location.hash.split('?')[1]) || ''); if (qs.get('status') != null && S.udocFrom !== location.hash) { f.status = qs.get('status'); S.udocFrom = location.hash; }
  const years = fyList(rows);
  return `<div class="card card-pad"><div class="row wrap">
      <label class="f" style="flex:2;min-width:220px">ค้นหา<input class="in" id="ud-q" placeholder="ระบุชื่อคำขอหรือเลขที่คำขอ" value="${esc(f.q)}"></label>
      <label class="f" style="flex:1">ปีงบประมาณ<select class="in" id="ud-year"><option value="">ทุกปี</option>${years.map(y => `<option ${f.year === String(y) ? 'selected' : ''}>${y}</option>`).join('')}</select></label>
      <label class="f" style="flex:1">แบบฟอร์ม<select class="in" id="ud-type"><option value="">ทั้งหมด</option>${Object.keys(FORM).map(k => `<option value="${k}" ${f.type === k ? 'selected' : ''}>${FORM[k]}</option>`).join('')}</select></label>
      <label class="f" style="flex:1">สถานะ<select class="in" id="ud-status"><option value="">ทั้งหมด</option>${Object.keys(STATUS).map(k => `<option value="${k}" ${f.status === k ? 'selected' : ''}>${STATUS[k]}</option>`).join('')}</select></label>
    </div></div>
    <div class="card" id="ud-list"></div>`;
}
function bindUnitDocs(rows, id) {
  const box = $('#ud-list'); if (!box) return;
  const f = S.udoc;
  const draw = () => {
    const q = f.q.trim().toLowerCase();
    const list = rows.filter(r => (!f.year || String(r.fiscalYear) === f.year) && (!f.type || r.formType === f.type) && (!f.status || r.status === f.status) && (!q || (r.title + ' ' + r.number).toLowerCase().includes(q)))
      .sort((a, b) => b.fiscalYear - a.fiscalYear || String(b.updatedAt).localeCompare(String(a.updatedAt)));
    box.innerHTML = `<div class="card-title"><h2>เอกสารคำขอ</h2><span class="small muted">พบ ${list.length} รายการ จากทั้งหมด ${rows.length} รายการ</span></div>
      ${list.length ? `<table class="t"><tr><th>เลขที่คำขอ</th><th>ชื่อคำขอ</th><th>ปีงบประมาณ</th><th>แบบฟอร์ม</th><th>ผู้ยื่นคำขอ</th><th class="num">วงเงินที่ขอ</th><th>สถานะ</th><th>เอกสารแนบ</th><th>ปรับปรุงล่าสุด</th></tr>
      ${list.map(r => `<tr class="click" data-action="open-doc" data-id="${r.id}"><td class="strong nowrap code">${r.number}</td><td>${esc(r.title)}</td><td>${r.fiscalYear}</td><td><span class="badge ${r.formType === 'budget' ? 'budget' : ''}">${FORM_SHORT[r.formType]}</span></td><td class="small">${esc(r.createdByName)}</td><td class="num">${fmt(r.total)}</td><td>${chip(r.status)}</td>
        <td class="small">${(r.attachments || []).length ? (r.attachments || []).map(a => `<div class="att">📎 ${esc(a)}</div>`).join('') : '–'}</td><td class="small">${thDate(r.updatedAt)}</td></tr>`).join('')}</table>`
      : '<div class="empty">ไม่พบข้อมูลคำขอตามเงื่อนไขที่ระบุ</div>'}`;
  };
  $('#ud-q').addEventListener('input', e => { f.q = e.target.value; draw(); });
  [['ud-year', 'year'], ['ud-type', 'type'], ['ud-status', 'status']].forEach(([el, k]) => $('#' + el).addEventListener('change', e => { f[k] = e.target.value; draw(); }));
  draw();
}

// ------------------------------------------------------------------ tracking page: money requested vs disbursed, quarter countdown
const qStartBe = (fy, q) => [`${fy - 1}-10-01`, `${fy}-01-01`, `${fy}-04-01`, `${fy}-07-01`][q];
const qEndBe = (fy, q) => [`${fy - 1}-12-31`, `${fy}-03-31`, `${fy}-06-30`, `${fy}-09-30`][q];
function ring(p, size = 120, stroke = 12, cls = '') {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, p));
  return `<svg class="ring ${cls}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-bg" stroke-width="${stroke}" fill="none"/>
    ${v > 0 ? '' : '<!--'}<circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-fg" stroke-width="${stroke}" fill="none" stroke-dasharray="${c * v / 100} ${c}" transform="rotate(-90 ${size / 2} ${size / 2})" stroke-linecap="round"/>${v > 0 ? '' : '-->'}
    <text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" class="ring-txt" style="font-size:${size / 4.6}px">${Math.round(v)}%</text></svg>`;
}
// budget lines of a full request, with plan per quarter and what has been drawn from each
function budgetLines(r) {
  const d = r.data, recs = r.disbursements || [];
  const used = key => recs.filter(x => x.itemKey === key).reduce((a, x) => a + n(x.amount), 0);
  if (r.formType === 'project') return d.items.map((it, i) => ({ key: 'i' + i, name: it.name, cat: it.category, total: itemTotal(it), plan: [0, 1, 2, 3].map(q => (it.monthly || []).slice(q * 3, q * 3 + 3).reduce((a, v) => a + n(v), 0)), used: used('i' + i) }));
  const out = [];
  d.cats.forEach((c, ci) => c.rows.forEach((row, ri) => { if (n(row.req) > 0) out.push({ key: `c${ci}r${ri}`, name: `${c.no}.${ri + 1} ${row.name}`, cat: c.name, total: n(row.req), plan: (row.q || []).map(n), used: used(`c${ci}r${ri}`) }); }));
  return out;
}

async function renderTracking() {
  const multi = isMultiUnit(), uf = getScope();
  const all = (await GET('/requests')).filter(r => !isArchived(r) && (r.status === 'approved' || r.status === 'closed') && (!uf || r.unitId === uf));
  const fy = S.meta.fiscalYear, t = todayBe(), cq = curQuarter(fy), isReq = S.user.role === 'requester';
  const qi = Math.max(0, Math.min(3, cq)), qEnd = qEndBe(fy, qi), daysLeft = daysBetween(t, qEnd);
  const total = all.reduce((a, r) => a + n(r.total), 0), done = all.reduce((a, r) => a + disbOf(r), 0);
  const plan = [0, 1, 2, 3].map(q => all.reduce((a, r) => a + n(qPlanOf(r)[q]), 0)), disb = [0, 1, 2, 3].map(q => all.reduce((a, r) => a + n(disbQOf(r)[q]), 0));
  const open = all.filter(r => r.status === 'approved');
  const dueNow = open.reduce((a, r) => a + Math.max(0, cum(qPlanOf(r), qi) - disbOf(r)), 0);
  const overdue = open.reduce((a, r) => a + Math.max(0, cum(qPlanOf(r), qi - 1) - disbOf(r)), 0);
  const qMax = Math.max(1, ...plan, ...disb), cumPlan = plan.map((_, q) => cum(plan, q)), cumDisb = disb.map((_, q) => cum(disb, q));
  const urg = r => { if (r.status === 'closed') return 4; const p = qPlanOf(r), dd = disbOf(r); return cum(p, qi - 1) - dd > 0.5 ? 0 : cum(p, qi) - dd > 0.5 ? 1 : n(r.total) - dd > 0.5 ? 2 : 3; };
  const qProgress = cq < 0 ? 0 : Math.round((daysBetween(qStartBe(fy, qi), t) + 1) / (daysBetween(qStartBe(fy, qi), qEnd) + 1) * 100);
  $('#app').innerHTML = `<div class="page">
    <div class="head"><div><h1>ติดตามการใช้งบรายไตรมาส</h1><div class="sub">${esc(uf ? unitOf(uf).name : scopeName())} · ปีงบประมาณ ${fy} · วันที่ ${beDate(t)}</div></div></div>

    <div class="countdown ${daysLeft <= 14 ? 'urgent' : ''}">
      <div class="cd-num"><div class="val">${Math.max(0, daysLeft)}</div><div>วัน</div></div>
      <div style="flex:1"><div class="cd-kicker">นับถอยหลังสิ้น${Q_SHORT[qi]}</div><div class="cd-title">${Q_SHORT[qi]} สิ้นสุดวันที่ ${beDate(qEnd)}</div>
        <div class="cd-bar"><span style="width:${qProgress}%"></span></div><div class="small muted">${beDate(qStartBe(fy, qi))} – ${beDate(qEnd)} · ผ่านไปแล้ว ${qProgress}% ของไตรมาส</div></div>
      <div class="cd-due"><div class="lbl">ต้องเบิกจ่ายภายในสิ้นไตรมาสนี้</div><div class="val">${fmt(dueNow)}</div>${overdue > 0.5 ? `<div class="small bad">รวมค้างจากไตรมาสก่อน ${fmt(overdue)}</div>` : '<div class="small muted">ไม่มียอดค้างจากไตรมาสก่อน</div>'}</div>
    </div>

    <div class="card"><div class="track-kpi">
      <div class="ring-box">${ring(pct(done, total), 150, 14)}<div class="small muted">เบิกจ่ายแล้วของวงเงินอนุมัติ</div></div>
      <div class="kpi-cols">
        <div class="stat"><div class="lbl">วงเงินที่ได้รับอนุมัติ</div><div class="val">${fmt(total)}</div><div class="small muted">${all.length} รายการ</div></div>
        <div class="stat"><div class="lbl">เบิกจ่ายแล้ว</div><div class="val green">${fmt(done)}</div><div class="small muted">${all.reduce((a, r) => a + n(r.disbCount), 0)} ครั้ง</div></div>
        <div class="stat"><div class="lbl">คงเหลือที่ต้องเบิกจ่าย</div><div class="val orange">${fmt(total - done)}</div><div class="small muted">ต้องใช้ให้ครบตามที่ขอ</div></div>
        <div class="stat"><div class="lbl">ค้างเบิกจ่ายตามแผน</div><div class="val ${overdue > 0.5 ? 'red' : ''}">${fmt(overdue)}</div><div class="small muted">ณ สิ้นไตรมาสก่อนหน้า</div></div>
      </div></div>
      <div class="card-title" style="padding-top:0"><h2>แผนการใช้จ่ายเทียบการเบิกจ่ายรายไตรมาส</h2></div>
      <div class="qchart big">${plan.map((p, q) => { const late = q <= cq && cumDisb[q] + 0.5 < cumPlan[q]; return `<div class="qcol ${q === cq ? 'cur' : ''}">
        <div class="qbars"><div class="qb-wrap"><span class="qv">${fnum(p)}</span><span class="qb plan" style="height:${p / qMax * 100}%"></span></div><div class="qb-wrap"><span class="qv">${fnum(disb[q])}</span><span class="qb disb ${late ? 'late' : ''}" style="height:${disb[q] / qMax * 100}%"></span></div></div>
        <div class="strong">${Q_SHORT[q]}${q === cq ? ' (ปัจจุบัน)' : ''}</div><div class="small muted">${beDate(qStartBe(fy, q))} – ${beDate(qEndBe(fy, q))}</div>
        <div class="small">สะสม: แผน ${fmt(cumPlan[q])}</div><div class="small ${late ? 'bad' : ''}">เบิกจ่ายสะสม ${fmt(cumDisb[q])}</div></div>`; }).join('')}</div>
      <div class="legend-row small" style="padding:0 24px 20px"><span><i class="qb-plan"></i>แผนการใช้จ่าย</span><span><i class="qb-disb"></i>เบิกจ่ายแล้ว</span><span><i class="qb-late"></i>เบิกจ่ายสะสมต่ำกว่าแผน</span></div>
    </div>

    <h2 style="margin:8px 0 -8px">รายละเอียดรายคำขอ (${all.length})</h2>
    ${all.length ? all.slice().sort((a, b) => urg(a) - urg(b)).map(r => trackRequestCard(r, cq, t)).join('') : '<div class="card"><div class="empty">ยังไม่มีคำขอที่ได้รับอนุมัติ</div></div>'}
  </div>`;
  if (S.trackOpen) all.filter(r => S.trackOpen[r.id]).forEach(r => fillTrackDetail(r.id));
}

function trackRequestCard(r, cq0, t) {
  const cq = curQuarter(r.fiscalYear), fy = r.fiscalYear, plan = qPlanOf(r), dq = disbQOf(r), d = disbOf(r), qi = Math.max(0, Math.min(3, cq)), isReq = S.user.role === 'requester';
  const due = Math.max(0, cum(plan, qi) - d), overdue = Math.max(0, cum(plan, qi - 1) - d), days = daysBetween(t, qEndBe(fy, qi));
  const st = r.status === 'closed' ? '' : due > 0.5 ? (overdue > 0.5 ? 'red' : 'amber') : 'ok';
  const msg = r.status === 'closed' ? 'ปิดโครงการแล้ว' : due > 0.5 ? `ต้องเบิกจ่ายอีก ${fmt(due)} ภายใน ${beDate(qEndBe(fy, qi))} (อีก ${Math.max(0, days)} วัน)` : 'เบิกจ่ายครบตามแผนถึงไตรมาสปัจจุบัน';
  const open = S.trackOpen && S.trackOpen[r.id];
  return `<div class="card track-card ${st}">
    <div class="tc-head">${ring(pct(d, r.total), 84, 9, d + 0.5 >= n(r.total) ? 'ok' : '')}
      <div style="flex:1;min-width:0"><div class="small muted"><span class="code">${r.number}</span>${isMultiUnit() && !getScope() ? ` · ${esc(unitOf(r.unitId).name)}` : ''} · ${FORM_SHORT[r.formType]}${r.formType === 'project' && r.end ? ` · โครงการ ${beDate(r.start)} – ${beDate(r.end)}` : ''}</div>
        <h3 style="margin:2px 0 6px">${esc(r.title)} ${chip(r.status)}${fyTag(r)}</h3>
        <div class="tc-msg ${st}">${st === 'red' || st === 'amber' ? '⏰ ' : st === 'ok' ? '✓ ' : ''}${msg}</div></div>
      <div class="tc-nums"><div><span class="lbl">วงเงินอนุมัติ</span><b>${fmt(r.total)}</b></div><div><span class="lbl">เบิกจ่ายแล้ว</span><b class="green">${fmt(d)}</b></div><div><span class="lbl">คงเหลือ</span><b class="orange">${fmt(n(r.total) - d)}</b></div></div>
      <div class="tc-act">${isReq && r.status === 'approved' && n(r.total) - d > 0.5 ? `<button class="btn primary" data-action="disburse-open" data-id="${r.id}">+ บันทึกการเบิกจ่าย</button>` : ''}<button class="btn" data-action="track-toggle" data-id="${r.id}">${open ? 'ซ่อนรายละเอียด' : 'ดูรายละเอียด'}</button></div></div>
    <div class="tc-quarters">${plan.map((p, q) => { const s2 = !p && !dq[q] ? 'none' : d + 0.5 >= n(r.total) ? 'ok' : q > cq ? 'future' : cum(dq, q) + 0.5 >= cum(plan, q) ? 'ok' : q < cq ? 'bad' : 'warn';
      return `<div class="tq ${s2} ${q === cq ? 'cur' : ''}"><div class="tq-h">${Q_SHORT[q]}${q === cq ? ' · ปัจจุบัน' : ''}</div><div class="tq-v">${fmt(dq[q])}</div><div class="small">จากแผน ${fmt(p)}</div>${p > 0 ? `<div class="pbar ${s2 === 'ok' ? 'ok' : ''}"><span style="width:${pct(dq[q], p)}%"></span></div>` : ''}</div>`; }).join('')}</div>
    ${open ? `<div class="tc-detail" id="tc-${r.id}"><div class="empty">กำลังโหลด...</div></div>` : ''}
  </div>`;
}

async function fillTrackDetail(id) {
  const box = $('#tc-' + id); if (!box) return;
  const r = await GET('/requests/' + id), lines = budgetLines(r), recs = (r.disbursements || []).slice().sort((a, b) => a.date < b.date ? 1 : -1);
  box.innerHTML = `<div class="tc-grid"><div><h3>รายการงบประมาณ</h3><table class="t compact"><tr><th>รายการ</th><th class="num">วงเงิน</th><th class="num">เบิกจ่ายแล้ว</th><th class="num">คงเหลือ</th><th style="width:22%"></th></tr>
      ${lines.map(l => `<tr><td>${esc(l.name)}<div class="small muted">${esc(l.cat || '')}</div></td><td class="num">${fmt(l.total)}</td><td class="num">${fmt(l.used)}</td><td class="num ${l.total - l.used > 0.5 ? 'orange' : ''}">${fmt(l.total - l.used)}</td><td>${pbar(l.used, l.total, l.used + 0.5 >= l.total ? 'ok' : '')}</td></tr>`).join('')}</table></div>
    <div><h3>ประวัติการเบิกจ่าย (${recs.length})</h3>${recs.length ? `<div class="disb-list">${recs.map(x => `<div class="disb-item"><div class="row"><b>${fmt(x.amount)}</b><span class="spacer"></span><span class="small muted">${beDate(x.date)} · ${Q_SHORT[x.quarter]}</span></div>
      <div class="small">${esc(x.itemName || '–')}${x.note ? ` · ${esc(x.note)}` : ''}</div><div class="small muted">${x.docNo ? `เลขที่เอกสาร ${esc(x.docNo)}` : ''}${x.payee ? ` · ผู้รับเงิน ${esc(x.payee)}` : ''} · บันทึกโดย ${esc(x.by)}</div>
      ${(x.evidence || []).length ? `<div class="row wrap" style="margin-top:4px">${x.evidence.map(e => `<span class="tag">📎 ${esc(e.type ? e.type + ': ' : '')}${esc(e.name)}</span>`).join('')}</div>` : ''}</div>`).join('')}</div>` : '<div class="empty">ยังไม่มีรายการเบิกจ่าย</div>'}</div></div>`;
}

// ---- disbursement wizard: line → details → evidence → confirm
const EVIDENCE_TYPES = ['ใบเสร็จรับเงิน', 'ใบสำคัญรับเงิน', 'ใบแจ้งหนี้/ใบกำกับภาษี', 'ใบเสนอราคา', 'รูปถ่ายกิจกรรม', 'อื่นๆ'];
const WIZ_STEPS = ['เลือกรายการงบประมาณ', 'รายละเอียดการเบิกจ่าย', 'แนบหลักฐาน', 'ตรวจสอบและยืนยัน'];
async function openDisburse(id) {
  const r = await GET('/requests/' + id);
  const lines = budgetLines(r), firstOpen = lines.find(l => l.total - l.used > 0.5);
  S.wiz = { r, lines, step: 0, key: firstOpen ? firstOpen.key : '', date: todayBe(), amount: '', payee: '', docNo: '', note: '', evidence: [], evType: EVIDENCE_TYPES[0], err: '' };
  drawWiz();
}
function drawWiz() {
  const W = S.wiz, r = W.r, line = W.lines.find(l => l.key === W.key), left = line ? line.total - line.used : 0, reqLeft = n(r.total) - disbOf(r);
  const qd = W.date ? qOf(W.date) : 0;
  const steps = `<div class="wiz-steps">${WIZ_STEPS.map((s, i) => `<div class="ws ${i < W.step ? 'done' : i === W.step ? 'on' : ''}"><span>${i < W.step ? '✓' : i + 1}</span>${s}</div>`).join('')}</div>`;
  let body = '';
  if (W.step === 0) body = `<p class="muted small" style="margin:0 0 8px">วงเงินคงเหลือของคำขอ ${fmt(reqLeft)}</p><div class="line-pick">${W.lines.map(l => { const lf = l.total - l.used; return `<label class="lp ${W.key === l.key ? 'on' : ''} ${lf <= 0.5 ? 'full' : ''}"><input type="radio" name="wz-line" value="${l.key}" ${W.key === l.key ? 'checked' : ''} ${lf <= 0.5 ? 'disabled' : ''}>
      <div style="flex:1"><b>${esc(l.name)}</b><div class="small muted">${esc(l.cat || '')} · แผนรายไตรมาส ${l.plan.map(fnum).join(' / ')}</div>${pbar(l.used, l.total, lf <= 0.5 ? 'ok' : '')}</div>
      <div class="num"><div class="small muted">คงเหลือ</div><b>${fmt(lf)}</b><div class="small muted">จาก ${fmt(l.total)}</div></div></label>`; }).join('')}</div>`;
  else if (W.step === 1) body = `<div class="wiz-line"><b>${esc(line.name)}</b> · คงเหลือ ${fmt(left)}</div>
      <div class="grid2"><label class="f">${lbl('วันที่เบิกจ่าย', true)}<input class="in" type="date" id="wz-date" value="${beToIso(W.date)}"><span class="hint">บันทึกเข้า${Q_SHORT[qd]}</span></label>
      <label class="f">${lbl('จำนวนเงิน (฿)', true)}<input class="in" id="wz-amount" inputmode="numeric" value="${esc(W.amount)}" placeholder="ไม่เกิน ${fnum(Math.min(left, reqLeft))}"><span class="hint"><a data-action="wz-full">เบิกเต็มจำนวนคงเหลือ (${fmt(Math.min(left, reqLeft))})</a></span></label>
      <label class="f">${lbl('เลขที่เอกสาร', true)}<input class="in" id="wz-doc" value="${esc(W.docNo)}" placeholder="ระบุเลขที่ใบเสร็จหรือใบสำคัญรับเงิน"></label>
      <label class="f">ผู้รับเงิน / ร้านค้า<input class="in" id="wz-payee" value="${esc(W.payee)}" placeholder="ระบุชื่อผู้รับเงิน"></label></div>
      <label class="f" style="margin-top:12px">รายละเอียด<textarea class="in" id="wz-note" rows="2" placeholder="ระบุรายละเอียดการเบิกจ่าย">${esc(W.note)}</textarea></label>`;
  else if (W.step === 2) body = `<div class="wiz-line"><b>${esc(line.name)}</b> · ${fmt(W.amount)} · เลขที่เอกสาร ${esc(W.docNo)}</div>
      <div class="ev-add"><label class="f" style="width:220px;margin:0">ประเภทเอกสาร<select class="in" id="wz-evtype">${EVIDENCE_TYPES.map(e => `<option ${W.evType === e ? 'selected' : ''}>${e}</option>`).join('')}</select></label>
        <label class="btn outline" style="align-self:flex-end">+ เลือกไฟล์หลักฐาน<input type="file" id="wz-file" multiple hidden accept=".pdf,.jpg,.jpeg,.png"></label></div>
      <div class="ev-list">${W.evidence.length ? W.evidence.map((e, i) => `<div class="ev-item"><span class="ev-ic">📎</span><div style="flex:1"><b>${esc(e.name)}</b><div class="small muted">${esc(e.type)}</div></div><button class="minus-btn" data-action="wz-del-ev" data-i="${i}" title="ลบไฟล์นี้" aria-label="ลบไฟล์นี้">−</button></div>`).join('') : '<div class="ev-empty">ยังไม่ได้แนบหลักฐาน · ต้องแนบอย่างน้อย 1 ไฟล์ เช่น ใบเสร็จรับเงิน (PDF, JPG, PNG)</div>'}</div>`;
  else {
    const after = left - n(W.amount);
    body = `<table class="t compact sum-table">
      <tr><td>คำขอ</td><td><b>${r.number}</b> ${esc(r.title)}</td></tr><tr><td>รายการงบประมาณ</td><td>${esc(line.name)}</td></tr>
      <tr><td>วันที่เบิกจ่าย</td><td>${beDate(W.date)} · บันทึกเข้า<b>${Q_SHORT[qd]}</b></td></tr><tr><td>จำนวนเงิน</td><td class="big-amt">${fmt(W.amount)}</td></tr>
      <tr><td>เลขที่เอกสาร</td><td>${esc(W.docNo)}</td></tr><tr><td>ผู้รับเงิน / ร้านค้า</td><td>${esc(W.payee || '–')}</td></tr><tr><td>รายละเอียด</td><td>${esc(W.note || '–')}</td></tr>
      <tr><td>หลักฐาน</td><td>${W.evidence.map(e => `<span class="tag">📎 ${esc(e.type)}: ${esc(e.name)}</span>`).join(' ')}</td></tr></table>
      <div class="before-after"><div><div class="small muted">คงเหลือของรายการก่อนเบิก</div><b>${fmt(left)}</b></div><span>→</span><div><div class="small muted">คงเหลือหลังเบิก</div><b class="orange">${fmt(after)}</b></div>
        <span class="spacer"></span><div><div class="small muted">คงเหลือของคำขอหลังเบิก</div><b>${fmt(reqLeft - n(W.amount))}</b></div></div>
      <label class="check"><input type="checkbox" id="wz-confirm"> ข้าพเจ้าขอรับรองว่าข้อมูลการเบิกจ่ายและหลักฐานที่แนบถูกต้องครบถ้วน</label>`;
  }
  const back = W.step > 0 ? '<button class="btn" data-action="wz-back">← ย้อนกลับ</button>' : '<button class="btn" data-action="close-modal">ยกเลิก</button>';
  const next = W.step < 3 ? `<button class="btn primary" data-action="wz-next">ถัดไป: ${WIZ_STEPS[W.step + 1]} →</button>` : '<button class="btn success" data-action="wz-save">ยืนยันบันทึกการเบิกจ่าย</button>';
  openModal(`<div class="mh"><div><h2>บันทึกการเบิกจ่าย</h2><div class="small muted">${r.number} · ${esc(r.title)}</div></div><button class="icon-btn" data-action="close-modal" aria-label="ปิด">${X_ICON}</button></div>
    ${steps}<div class="wiz-body">${body}</div><div class="ferr" id="wz-err" style="margin-top:8px">${esc(W.err)}</div>
    <div class="row" style="justify-content:space-between;margin-top:16px">${back}${next}</div>`, 'wide');
  bindWiz();
}
function bindWiz() {
  const W = S.wiz;
  $$('input[name=wz-line]').forEach(el => el.addEventListener('change', () => { W.key = el.value; W.err = ''; drawWiz(); }));
  const on = (id, k, f = v => v) => { const el = $('#' + id); if (el) el.addEventListener('input', () => { W[k] = f(el.value); }); };
  on('wz-amount', 'amount'); on('wz-doc', 'docNo'); on('wz-payee', 'payee'); on('wz-note', 'note');
  const dt = $('#wz-date'); if (dt) dt.addEventListener('change', () => { W.date = isoToBe(dt.value); drawWiz(); });
  const et = $('#wz-evtype'); if (et) et.addEventListener('change', () => { W.evType = et.value; });
  const fi = $('#wz-file'); if (fi) fi.addEventListener('change', () => { for (const f of fi.files) W.evidence.push({ name: f.name, type: W.evType }); W.err = ''; drawWiz(); });
}
function wizCheck() {
  const W = S.wiz, line = W.lines.find(l => l.key === W.key), reqLeft = n(W.r.total) - disbOf(W.r);
  if (W.step === 0 && !line) return 'กรุณาเลือกรายการงบประมาณ';
  if (W.step === 1) {
    const a = n(W.amount), left = Math.min(line.total - line.used, reqLeft);
    if (!W.date) return 'กรุณาระบุวันที่เบิกจ่าย';
    if (fyOf(W.date) !== W.r.fiscalYear) return `วันที่เบิกจ่ายต้องอยู่ในปีงบประมาณ ${W.r.fiscalYear}`;
    if (a <= 0) return 'กรุณาระบุจำนวนเงินที่เบิกจ่าย';
    if (a > left + 0.001) return `จำนวนเงินเกินวงเงินคงเหลือ (${fmt(left)})`;
    if (!W.docNo.trim()) return 'กรุณาระบุเลขที่เอกสาร';
  }
  if (W.step === 2 && !W.evidence.length) return 'กรุณาแนบหลักฐานการเบิกจ่ายอย่างน้อย 1 ไฟล์';
  return '';
}

// disbursement & closing
function disbCard(r) {
  if (r.status !== 'approved' && r.status !== 'closed') return '';
  const plan = qPlanOf(r), dq = disbQOf(r), d = disbOf(r), cq = curQuarter(r.fiscalYear), isReq = S.user.role === 'requester';
  const recs = (r.disbursements || []).slice().sort((a, b) => a.date < b.date ? -1 : 1);
  return `<div class="card"><div class="card-title"><h2>การเบิกจ่ายงบประมาณ</h2><div class="right"><span class="small muted">เบิกจ่ายแล้ว ${fmt(d)} จาก ${fmt(r.total)} (${pct(d, r.total)}%)</span>
      ${isReq && r.status === 'approved' ? `<button class="btn sm primary no-print" data-action="disburse-open" data-id="${r.id}">บันทึกการเบิกจ่าย</button><button class="btn sm secondary no-print" data-action="close-open" data-id="${r.id}">ปิดโครงการ</button>` : ''}</div></div>
    <table class="t"><tr><th></th>${Q_SHORT.map((q, i) => `<th class="num nowrap ${i === cq ? 'qcur' : ''}">${q}</th>`).join('')}<th class="num">รวม</th></tr>
      <tr><td>แผนการใช้จ่าย</td>${plan.map((p, i) => `<td class="num ${i === cq ? 'qcur' : ''}">${fmt(p)}</td>`).join('')}<td class="num strong">${fmt(r.total)}</td></tr>
      <tr><td>เบิกจ่ายแล้ว</td>${dq.map((x, i) => `<td class="num ${i === cq ? 'qcur' : ''}">${fmt(x)}</td>`).join('')}<td class="num strong">${fmt(d)}</td></tr>
      <tr class="sum"><td>คงเหลือ (สะสม)</td>${plan.map((p, i) => { const g = cum(plan, i) - cum(dq, i); return `<td class="num ${g > 0.5 && i <= cq ? 'bad' : ''} ${i === cq ? 'qcur' : ''}">${fmt(g)}</td>`; }).join('')}<td class="num">${fmt(n(r.total) - d)}</td></tr></table>
    ${recs.length ? `<table class="t" style="margin-top:8px"><tr><th>วันที่เบิกจ่าย</th><th>ไตรมาส</th><th>รายการงบประมาณ</th><th>เลขที่เอกสาร</th><th>หลักฐาน</th><th class="num">จำนวนเงิน</th><th>ผู้บันทึก</th></tr>${recs.map(x => `<tr><td class="nowrap">${beDate(x.date)}</td><td class="nowrap">${Q_SHORT[x.quarter]}</td><td>${esc(x.itemName || '–')}${x.note ? `<div class="small muted">${esc(x.note)}</div>` : ''}${x.payee ? `<div class="small muted">ผู้รับเงิน ${esc(x.payee)}</div>` : ''}</td><td class="small">${esc(x.docNo || '–')}</td><td class="small">${(x.evidence || []).map(e => `<div class="att">📎 ${esc(e.name)}</div>`).join('') || '–'}</td><td class="num">${fmt(x.amount)}</td><td class="small">${esc(x.by)}</td></tr>`).join('')}</table>` : '<div class="empty">ยังไม่มีรายการเบิกจ่าย</div>'}
  </div>`;
}

async function openClose(id) {
  const r = await GET('/requests/' + id), d = disbOf(r), remain = n(r.total) - d;
  openModal(`<div class="mh"><div><h2>ปิดโครงการ</h2><div class="small muted">${r.number} · ${esc(r.title)}</div></div><button class="icon-btn" data-action="close-modal" aria-label="ปิด">${X_ICON}</button></div>
    <div class="stat-grid three compact"><div class="stat"><div class="lbl">วงเงินอนุมัติ</div><div class="val">${fmt(r.total)}</div></div><div class="stat"><div class="lbl">เบิกจ่ายรวม</div><div class="val">${fmt(d)}</div></div><div class="stat"><div class="lbl">เงินเหลือจ่าย</div><div class="val orange">${fmt(remain)}</div></div></div>
    ${remain > 0.5 ? `<div class="banner amber" style="margin-bottom:12px"><div>มีเงินเหลือจ่าย ${fmt(remain)} ซึ่งจะส่งคืนงานแผนเมื่อปิดโครงการ</div></div>` : ''}
    <label class="f">${lbl('สรุปผลการดำเนินงาน', true)}<textarea class="in" id="cl-note" rows="3" placeholder="ระบุผลการดำเนินงานโดยสรุป"></textarea></label>
    <div class="ferr" id="cl-err" style="margin-top:8px"></div>
    <div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn" data-action="close-modal">ยกเลิก</button><button class="btn secondary" data-action="close-save" data-id="${r.id}">ยืนยันการปิดโครงการ</button></div>`);
  $('#cl-note').focus();
}

// ------------------------------------------------------------------ login (stands in for CMU account sign-in)
function renderLogin() {
  $('#app').innerHTML = `<div class="login">
    <h1>เข้าสู่ระบบด้วย CMU Account</h1>
    <div class="users">${S.meta.users.map(u => {
      const un = unitOf(u.unitId);
      return `<button class="card user-card" data-action="login" data-id="${u.id}"><div class="avatar">${esc(initial(u.name))}</div>
        <div><div class="strong">${esc(u.name)}</div><div class="small">${esc(u.title)} · ${esc(un.name)}</div><div class="small muted">${esc(u.email)} · ${u.role === 'requester' ? 'ผู้ยื่นคำขอ' : 'ผู้อนุมัติ'}</div></div></button>`;
    }).join('')}</div></div>`;
}

// ------------------------------------------------------------------ requester: my requests (A1)
async function renderMy() {
  const all = await GET('/requests');
  S.list = all.filter(r => !isArchived(r));
  const archivedCount = all.length - S.list.length;
  const un = unitOf(S.user.unitId), f = S.filters;
  const years = [...new Set(S.list.map(r => r.fiscalYear))].sort((a, b) => b - a);
  const counts = st => S.list.filter(r => r.status === st).length;
  const rows = S.list.filter(r => (!f.status || r.status === f.status) && (!f.type || r.formType === f.type)
    && (!f.q || (r.title + ' ' + r.number).toLowerCase().includes(f.q.toLowerCase())));
  $('#app').innerHTML = `<div class="page">
    <div class="head"><div><h1>รายการคำของบประมาณ ปีงบประมาณ ${S.meta.fiscalYear}</h1><div class="sub">${esc(un.name)} · ปีงบประมาณ ${S.meta.fiscalYear} (ต.ค. ${S.meta.fiscalYear - 1} – ก.ย. ${S.meta.fiscalYear})</div></div>
      <div class="row"><button class="btn outline" data-action="copy-open">สร้างจากคำขอเดิม</button><button class="btn primary" data-action="new-request">+ สร้างคำขอใหม่</button></div></div>
    <div class="grid4">${['draft', 'pending', 'returned', 'approved'].map(st => `<div class="card kpi ${f.status === st ? 'on' : ''}" data-action="kpi" data-st="${st}"><div class="small">${chip(st)}</div><div class="n">${counts(st)}</div></div>`).join('')}</div>
    <div class="card card-pad"><div class="row wrap">
      <label class="f" style="flex:2;min-width:220px">ค้นหา<input class="in" id="f-q" placeholder="ระบุชื่อคำขอหรือเลขที่คำขอ" value="${esc(f.q)}"></label>
      <label class="f" style="flex:1">แบบฟอร์ม<select class="in" id="f-type"><option value="">ทั้งหมด</option>${Object.keys(FORM).map(k => `<option value="${k}" ${f.type === k ? 'selected' : ''}>${FORM[k]}</option>`).join('')}</select></label>
      <label class="f" style="flex:1">สถานะ<select class="in" id="f-status"><option value="">ทั้งหมด</option>${Object.keys(STATUS).map(k => `<option value="${k}" ${f.status === k ? 'selected' : ''}>${STATUS[k]}</option>`).join('')}</select></label>

    </div></div>
    <div class="card">${rows.length ? `<table class="t"><tr><th>เลขที่คำขอ</th><th>ชื่อคำขอ</th><th>แบบฟอร์ม</th><th class="num">วงเงินที่ขอ</th><th>สถานะ</th><th>ผู้ดำเนินการ</th><th>ปรับปรุงล่าสุด</th><th></th></tr>
      ${rows.map(r => `<tr class="click" data-action="open-req" data-id="${r.id}" data-st="${r.status}"><td class="strong nowrap code">${r.number}</td><td>${esc(r.title)}${fyTag(r)}</td><td><span class="badge ${r.formType === 'budget' ? 'budget' : ''}">${FORM_SHORT[r.formType]}</span></td><td class="num strong">${fmt(r.total)}</td><td>${chip(r.status)}</td><td>${esc(r.holder)}</td><td class="small">${thDate(r.updatedAt)}</td><td>${r.status === 'draft' ? `<button class="minus-btn" data-action="del-draft" data-id="${r.id}" data-no="${r.number}" data-title="${esc(r.title)}" title="ลบฉบับร่างนี้" aria-label="ลบฉบับร่างนี้">−</button>` : ''}</td></tr>`).join('')}</table>`
      : `<div class="empty">ไม่พบข้อมูลคำขอตามเงื่อนไขที่ระบุ <a data-action="clear-filters">ล้างเงื่อนไขการค้นหา</a></div>`}</div>
  </div>`;
  $('#f-q').addEventListener('input', e => { f.q = e.target.value; clearTimeout(S.qt); S.qt = setTimeout(() => { renderMy().then(() => { const i = $('#f-q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }); }, 250); });
  for (const [id, key] of [['f-type', 'type'], ['f-status', 'status']]) $('#' + id).addEventListener('change', e => { f[key] = e.target.value; renderMy(); });
}

// ------------------------------------------------------------------ modal helpers
function openModal(html, cls = '') {
  $('#modal-root').innerHTML = `<div class="overlay" data-action="overlay"><div class="modal ${cls}" role="dialog" aria-modal="true">${html}</div></div>`;
}
function closeModal() { const m = $('#modal-root'); if (m) m.innerHTML = ''; }
const X_ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

function openNewPopup(selected = 'project') {
  S.newChoice = selected;
  const un = unitOf(S.user.unitId);
  const choice = (k, title, desc) => `<button class="choice ${S.newChoice === k ? 'on' : ''}" data-action="pick-form" data-k="${k}"><span class="radio"></span><span><span class="strong">${title}</span><br><span class="small muted">${desc}</span></span></button>`;
  openModal(`<div class="mh"><div><h2>สร้างคำขอใหม่</h2></div><button class="icon-btn" data-action="close-modal" aria-label="ปิด">${X_ICON}</button></div>
    <div class="locked-bar"><span class="small muted">หน่วยงาน</span><span class="strong">${un.type === 'curriculum' ? 'หลักสูตร' : 'หน่วยงาน'} · ${esc(un.name)}</span></div>
    <div class="choices">${choice('project', 'แบบฟอร์มโครงการ', 'เสนอโครงการพร้อมรายละเอียดงบประมาณ')}${choice('budget', 'แบบฟอร์มคำขอตั้งงบประมาณ', 'เสนอขอตั้งงบประมาณตามหมวดรายจ่าย')}</div>
    <div class="row" style="justify-content:flex-end"><button class="btn primary" data-action="start-form">ดำเนินการกรอก${S.newChoice === 'project' ? 'แบบฟอร์มโครงการ' : 'แบบฟอร์มคำขอตั้งงบ'} →</button></div>`);
}

async function openCopyPopup() {
  const list = await GET('/requests');
  const f = { q: '', year: '', type: '' };
  const years = fyList(list);
  openModal(`<div class="mh"><div><h2>สร้างคำขอจากคำขอเดิม</h2></div><button class="icon-btn" data-action="close-modal" aria-label="ปิด">${X_ICON}</button></div>
    <div class="row wrap" style="margin-bottom:12px">
      <label class="f" style="flex:2;min-width:200px">ค้นหา<input class="in" id="c-q" placeholder="ระบุชื่อคำขอหรือเลขที่คำขอ"></label>
      <label class="f" style="flex:1;min-width:150px">ปีงบประมาณ<select class="in" id="c-year"><option value="">ทุกปี</option>${years.map(y => `<option>${y}</option>`).join('')}</select></label>
      <label class="f" style="flex:1;min-width:170px">แบบฟอร์ม<select class="in" id="c-type"><option value="">ทั้งหมด</option>${Object.keys(FORM).map(k => `<option value="${k}">${FORM[k]}</option>`).join('')}</select></label>
    </div>
    <div class="small muted" id="c-count" style="margin-bottom:6px"></div>
    <div style="max-height:46vh;overflow:auto;border:1px solid var(--line, #eee);border-radius:10px"><table class="t" id="c-list"></table></div>`);
  const draw = () => {
    const q = f.q.trim().toLowerCase();
    const rows = list.filter(r => (!f.year || String(r.fiscalYear) === f.year) && (!f.type || r.formType === f.type) && (!q || (r.title + ' ' + r.number).toLowerCase().includes(q)));
    $('#c-count').textContent = `พบ ${rows.length} รายการ จากทั้งหมด ${list.length} รายการ`;
    $('#c-list').innerHTML = rows.length
      ? rows.map(r => `<tr><td class="strong nowrap code">${r.number}</td><td>${esc(r.title)}<div class="small muted">${FORM_SHORT[r.formType]} · ปีงบ ${r.fiscalYear}${isArchived(r) ? ' · ปีงบประมาณที่ผ่านมา' : ''}</div></td><td class="num">${fmt(r.total)}</td><td>${chip(r.status)}</td><td><button class="btn sm outline" data-action="copy-req" data-id="${r.id}">เลือก</button></td></tr>`).join('')
      : `<tr><td><div class="empty">ไม่พบข้อมูลคำขอตามเงื่อนไขที่ระบุ</div></td></tr>`;
  };
  $('#c-q').addEventListener('input', e => { f.q = e.target.value; draw(); });
  $('#c-year').addEventListener('change', e => { f.year = e.target.value; draw(); });
  $('#c-type').addEventListener('change', e => { f.type = e.target.value; draw(); });
  draw(); $('#c-q').focus();
}

// ------------------------------------------------------------------ editor (project A2–A4, budget A7–A8)
const STEPS = { project: ['ข้อมูลโครงการ', 'รายการงบและแผนรายเดือน', 'ตรวจสอบและยื่นคำขอ'], budget: ['รายการตามหมวดรายจ่าย', 'ตรวจสอบและยื่นคำขอ'] };

function stepper(formType, active) {
  return `<div class="stepper">${STEPS[formType].map((s, i) => {
    const st = i + 1 < active ? 'done' : i + 1 === active ? 'active' : '';
    return `<div class="step ${st}"><div class="h"><span class="dot">${i + 1}</span>${s}${st === 'done' ? ' <span class="d">· ดำเนินการแล้ว</span>' : ''}</div><div class="bar"></div></div>`;
  }).join('')}</div>`;
}

async function renderEditor(id, step, cat) {
  const r = await GET('/requests/' + id);
  if ((r.status !== 'draft' && r.status !== 'returned') || isArchived(r)) return go('#/req/' + id);
  S.draft = r; S.step = step; S.errors = {};
  normalizeProject(r);
  const un = unitOf(r.unitId);
  const title = r.formType === 'project' ? 'แบบคำของบประมาณโครงการ' : 'คำขอตั้งงบประมาณรายจ่ายจากเงินรายได้';
  const returned = r.status === 'returned' && r.lastReturn ? `<div class="banner red"><div style="flex:1"><b>ตีกลับ</b> โดย ${esc(r.lastReturn.by)} · ${thDate(r.lastReturn.at)}${r.lastReturn.reason ? `<br>เหตุผล: ${esc(r.lastReturn.reason)}` : ''}</div><a class="btn" href="#/req/${r.id}/fix">ดูรายการเสนอแก้ไข</a></div>` : '';
  $('#app').innerHTML = `<div class="page">
    <a class="back" href="#/my">← รายการคำขอ</a>
    <div class="head"><div><h1>${title}</h1><div class="sub">${r.number} · ${esc(un.name)} · ปีงบประมาณ ${r.fiscalYear} · <span id="savestate">บันทึกฉบับร่างล่าสุด ${thDate(r.updatedAt)}</span></div></div>${r.status === 'draft' ? `<button class="btn danger" data-action="del-draft" data-id="${r.id}" data-no="${r.number}" data-title="${esc(r.title)}">ลบฉบับร่าง</button>` : ''}</div>
    ${returned}
    ${stepper(r.formType, step)}
    <div id="step"></div>
  </div><div class="footbar" id="footbar"></div>`;
  renderStep();
  if (cat) setTimeout(() => { const el = $('#cat-' + cat); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50);
}

function renderStep() {
  const r = S.draft, d = r.data;
  let body = '', foot = '';
  if (r.formType === 'project') {
    if (S.step === 1) { body = projectStep1(d); foot = footer(reqTotal(d), [['go-my', '← รายการคำขอ'], ['save', 'บันทึกฉบับร่าง']], ['next', 'ถัดไป: รายการงบประมาณ →']); }
    else if (S.step === 2) { body = projectStep2(d); foot = footer(reqTotal(d), [['prev', '← ย้อนกลับ'], ['save', 'บันทึกฉบับร่าง']], ['next', 'ถัดไป: ตรวจสอบข้อมูล →']); }
    else { body = projectReview(r, true) + confirmCard(r); foot = footer(reqTotal(d), [['prev', '← ย้อนกลับ'], ['save', 'บันทึกฉบับร่าง']], ['submit', `เสนอ${unitOf(r.unitId).approverTitle}พิจารณา →`]); }
  } else {
    if (S.step === 1) { body = budgetStep1(d); foot = footer(allSum(d, 'req'), [['go-my', '← รายการคำขอ'], ['save', 'บันทึกฉบับร่าง']], ['next', 'ถัดไป: ตรวจสอบข้อมูล →']); }
    else { body = budgetReview(r, true) + confirmCard(r); foot = footer(allSum(d, 'req'), [['prev', '← ย้อนกลับ'], ['save', 'บันทึกฉบับร่าง']], ['submit', `เสนอ${unitOf(r.unitId).approverTitle}พิจารณา →`]); }
  }
  $('#step').innerHTML = `<div class="page" style="gap:20px">${body}</div>`;
  $('#footbar').innerHTML = foot;
  recalc();
}

function footer(total, left, primary) {
  return `<div><div class="small muted">วงเงินที่ขอรวม</div><div class="total"><span data-calc="grand">${fmt(total)}</span></div></div><div class="spacer"></div>
    ${left.map(([a, l]) => `<button class="btn" data-action="${a}">${l}</button>`).join('')}<button class="btn primary" data-action="${primary[0]}">${primary[1]}</button>`;
}

// calendar inputs use Gregorian ISO dates; requests store Buddhist-era dates (e.g. 2570-01-10)
const beToIso = be => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(be || ''); return m ? `${+m[1] - 543}-${m[2]}-${m[3]}` : ''; };
const isoToBe = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? `${+m[1] + 543}-${m[2]}-${m[3]}` : ''; };
const lbl = (text, req) => `<span class="lbl">${text}${req ? '<span class="req">*</span>' : ''}</span>`;

function field(label, path, opts = {}) {
  const v = getPath(S.draft.data, path);
  const err = S.errors[path];
  const cls = `in ${err ? 'err' : ''}`;
  let input;
  if (opts.type === 'textarea') input = `<textarea class="${cls}" data-path="${path}" placeholder="${esc(opts.ph || '')}">${esc(v)}</textarea>`;
  else if (opts.type === 'select') input = `<select class="${cls}" data-path="${path}"><option value="">-- กรุณาเลือก --</option>${opts.options.map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  else if (opts.type === 'date') input = `<input class="${cls}" data-path="${path}" data-date-be type="date" value="${beToIso(v)}">`;
  else input = `<input class="${cls}" data-path="${path}" ${opts.num ? 'data-num inputmode="numeric"' : ''} type="${opts.type || 'text'}" value="${esc(v)}" placeholder="${esc(opts.ph || '')}">`;
  return `<label class="f ${opts.full ? 'full' : ''}">${lbl(label, opts.req)}${input}${err ? `<span class="ferr">${esc(err)}</span>` : opts.hint ? `<span class="hint">${opts.hint}</span>` : ''}</label>`;
}

function selectedFormBar(r) {
  const un = unitOf(r.unitId);
  return `<div class="card card-pad row"><div style="flex:1"><div class="small muted">แบบฟอร์มที่เลือก</div><div class="strong">${FORM[r.formType]}</div><div class="small muted">${un.type === 'curriculum' ? 'หลักสูตร' : 'หน่วยงาน'} · ${esc(un.name)}</div></div><button class="link-btn" data-action="change-form">เปลี่ยนแบบฟอร์ม</button></div>`;
}

function normalizeProject(r) {
  if (r.formType !== 'project') return;
  const p = r.data.project;
  if (!Array.isArray(p.alignments)) p.alignments = [p.alignment || ''];
  if (!p.alignments.length) p.alignments = [''];
  if (p.background == null) p.background = p.justification || '';
  if (p.approveBy == null) p.approveBy = '';
  if (!p.owner) p.owner = r.createdByName;
}

// ---- project step 1
function alignmentsField(p) {
  const list = p.alignments;
  return `<div class="f full"><span class="lbl strong" style="font-weight:500">ความสอดคล้องกับยุทธศาสตร์/แผน</span>
    ${list.map((a, i) => `<div class="row" style="margin-top:6px"><select class="in" data-path="project.alignments.${i}" data-rerender style="flex:1"><option value="">-- กรุณาเลือกยุทธศาสตร์ --</option>${ALIGN.filter(o => o === a || !list.includes(o)).map(o => `<option ${o === a ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>${list.length > 1 ? `<button class="minus-btn" data-action="del-align" data-i="${i}" title="ลบยุทธศาสตร์นี้" aria-label="ลบยุทธศาสตร์นี้">−</button>` : ''}</div>`).join('')}
    ${list.length < ALIGN.length ? '<div style="margin-top:8px"><button class="link-btn" data-action="add-align">+ เพิ่มยุทธศาสตร์</button></div>' : ''}</div>`;
}
function dateHint(v, empty) { return v ? 'วันที่ ' + beDate(v) : empty; }
function projectStep1(d) {
  const p = d.project;
  return `${selectedFormBar(S.draft)}
  <div class="card"><div class="card-title"><h2>ข้อมูลโครงการ</h2></div><div class="grid2" style="padding:0 20px 20px">
    ${field('ชื่อโครงการ', 'project.name', { req: true, ph: 'ระบุชื่อโครงการ' })}
    <label class="f">${lbl('ปีงบประมาณ')}<input class="in" readonly value="${S.draft.fiscalYear}"><span class="hint">ต.ค. ${S.draft.fiscalYear - 1} – ก.ย. ${S.draft.fiscalYear}</span></label>
    ${field('วันเริ่มต้นโครงการ', 'project.start', { req: true, type: 'date', hint: dateHint(p.start, 'เลือกวันที่จากปฏิทิน') })}
    ${field('วันสิ้นสุดโครงการ', 'project.end', { req: true, type: 'date', hint: dateHint(p.end, 'เลือกวันที่จากปฏิทิน') })}
    ${field('กำหนดวันพิจารณาอนุมัติ', 'project.approveBy', { req: true, type: 'date', hint: dateHint(p.approveBy, 'เลือกวันที่จากปฏิทิน') })}
    <label class="f">${lbl('ผู้รับผิดชอบโครงการ')}<input class="in" readonly value="${esc(p.owner)}"></label>
    ${alignmentsField(p)}
    ${field('หลักการและเหตุผล', 'project.background', { type: 'textarea', req: true, full: true, ph: 'ระบุหลักการและเหตุผลของโครงการ' })}
    ${field('วัตถุประสงค์', 'project.objective', { type: 'textarea', req: true, full: true, ph: 'ระบุวัตถุประสงค์ของโครงการ' })}
    ${field('จำนวนผู้เข้าร่วมโครงการ (คน)', 'project.participants', { num: true })}
    ${field('กลุ่มเป้าหมาย', 'project.target', { ph: 'ระบุกลุ่มเป้าหมาย' })}
  </div></div>
  <div class="card"><div class="card-title"><h2>เอกสารแนบ <span class="muted small">(ถ้ามี)</span></h2></div><div style="padding:0 20px 20px" class="row wrap">
    ${(S.draft.data.attachments || []).map((a, i) => `<span class="tag">${esc(a)} <button class="minus-btn" data-action="remove-att" data-i="${i}" title="ลบเอกสารแนบนี้" aria-label="ลบเอกสารแนบนี้">−</button></span>`).join('')}
    <label class="btn sm outline">+ แนบเอกสาร<input type="file" id="att" multiple hidden></label>
  </div></div>`;
}

function validateStep1() {
  const p = S.draft.data.project, e = {};
  if (!p.name.trim()) e['project.name'] = 'กรุณาระบุชื่อโครงการ';
  const re = /^\d{4}-\d{2}-\d{2}$/;
  if (!re.test(p.start)) e['project.start'] = 'กรุณาระบุวันเริ่มต้นโครงการ';
  if (!re.test(p.end)) e['project.end'] = 'กรุณาระบุวันสิ้นสุดโครงการ';
  if (re.test(p.start) && re.test(p.end) && p.start > p.end) e['project.end'] = 'วันสิ้นสุดโครงการต้องไม่ก่อนวันเริ่มต้นโครงการ';
  if (!re.test(p.approveBy || '')) e['project.approveBy'] = 'กรุณาระบุกำหนดวันพิจารณาอนุมัติ';
  else if (re.test(p.start) && p.approveBy > p.start) e['project.approveBy'] = 'ต้องไม่เกินวันเริ่มต้นโครงการ';
  if (!(p.background || '').trim()) e['project.background'] = 'กรุณาระบุหลักการและเหตุผล';
  if (!p.objective.trim()) e['project.objective'] = 'กรุณาระบุวัตถุประสงค์';
  return e;
}

// ---- project step 2
function suggestCategory(name) {
  const t = (name || '').toLowerCase();
  return S.meta.projectCategories.find(c => c.keywords.some(k => t.includes(k.toLowerCase())));
}
function projectStep2(d) {
  const cats = S.meta.projectCategories;
  const items = d.items.map((it, i) => {
    const c = cats.find(x => x.name === it.category);
    return `<div class="ditem">
      <div class="ditem-head wrap"><span class="ditem-no">${i + 1}</span>
        <label class="f" style="flex:2;min-width:200px">ชื่อรายการ<input class="in" data-path="items.${i}.name" value="${esc(it.name)}"></label>
        <label class="f" style="flex:1;min-width:150px">หมวดงบประมาณ<select class="in ${it.category ? '' : 'err'}" data-path="items.${i}.category" data-rerender><option value="">-- กรุณาเลือก --</option>${cats.map(x => `<option ${x.name === it.category ? 'selected' : ''}>${x.name}</option>`).join('')}</select></label>
        <label class="f" style="flex:1;min-width:150px">หมวดย่อย<select class="in" data-path="items.${i}.sub"><option value="">–</option>${(c ? c.subs : []).map(s => `<option ${s === it.sub ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
        <label class="check small"><input type="checkbox" data-path="items.${i}.procurement" ${it.procurement ? 'checked' : ''}>ต้องดำเนินการจัดซื้อจัดจ้าง</label>
        <div class="ditem-total"><div class="small muted">รวมรายการนี้</div><div><span data-calc="item:${i}"></span></div></div>
        <button class="minus-btn" data-action="del-item" data-i="${i}" title="ลบรายการงบประมาณนี้" aria-label="ลบรายการงบประมาณนี้">−</button>
      </div>
      ${c && c.askEquipment ? `<div class="grid2" style="padding:12px 16px 0"><label class="f">${lbl('สถานะครุภัณฑ์', true)}<select class="in ${it.equipStatus ? '' : 'err'}" data-path="items.${i}.equipStatus" data-rerender><option value="">-- กรุณาเลือก --</option>${EQUIP.map(x => `<option ${x === it.equipStatus ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label class="f">${lbl('เหตุผล')}<input class="in" data-path="items.${i}.equipReason" value="${esc(it.equipReason)}" placeholder="ระบุเหตุผล"></label></div>` : ''}
      <div class="ditem-subs"><div class="ditem-subtitle">รายการย่อย (${it.subs.length})</div>
      <table class="t compact sub-t"><tr><th style="width:24%">ชื่อรายการย่อย</th><th class="num">จำนวน</th><th>หน่วย</th><th class="num">ราคาต่อหน่วย (฿)</th><th style="width:24%">รายละเอียด</th><th class="num">จำนวนเงิน</th><th></th></tr>
      ${it.subs.map((s, k) => `<tr><td><input class="cell text" data-path="items.${i}.subs.${k}.name" value="${esc(s.name)}"></td><td><input class="cell" data-num data-path="items.${i}.subs.${k}.qty" value="${s.qty}"></td><td><input class="cell text" data-path="items.${i}.subs.${k}.unit" value="${esc(s.unit)}" style="width:80px"></td><td><input class="cell" data-num data-path="items.${i}.subs.${k}.price" value="${s.price}"></td><td><input class="cell text" data-path="items.${i}.subs.${k}.detail" value="${esc(s.detail || '')}" placeholder="ระบุรายละเอียดการคำนวณ"></td><td class="num strong" data-calc="sub:${i}:${k}"></td><td>${it.subs.length > 1 ? `<button class="minus-btn" data-action="del-sub" data-i="${i}" data-k="${k}" title="ลบรายการย่อยนี้" aria-label="ลบรายการย่อยนี้">−</button>` : ''}</td></tr>`).join('')}
      <tr class="sum"><td colspan="5"><button class="link-btn" data-action="add-sub" data-i="${i}">+ เพิ่มรายการย่อย</button></td><td class="num" data-calc="item:${i}"></td><td></td></tr></table></div>
    </div>`;
  }).join('');
  return `<div class="card card-pad"><h2>เพิ่มรายการงบประมาณ</h2>
    <div class="row" style="margin-top:12px;align-items:flex-end">
      <label class="f" style="flex:2">ชื่อรายการ<input class="in" id="new-name" placeholder="ระบุชื่อรายการ"></label>
      <label class="f" style="flex:1">หมวดงบประมาณ<select class="in" id="new-cat"><option value="">-- กรุณาเลือก --</option>${cats.map(c => `<option>${c.name}</option>`).join('')}</select></label>
      <button class="btn outline" data-action="add-item">+ เพิ่มรายการ</button>
    </div><div id="suggest" style="margin-top:10px"></div></div>
  <div class="card"><div class="card-title"><h2>รายการงบประมาณ (${d.items.length})</h2></div>
    ${items ? `<div class="ditems">${items}</div>` : '<div class="empty">ยังไม่มีรายการงบประมาณ</div>'}</div>
  <div class="card"><div class="card-title"><h2>แผนการใช้จ่ายงบประมาณรายเดือน</h2><span data-calc="planStatus"></span></div>
    <div style="overflow-x:auto"><table class="t compact"><tr><th>รายการ</th>${MONTHS.map(m => `<th class="num">${m}</th>`).join('')}<th class="num">รวม</th><th></th></tr>
    ${d.items.map((it, i) => `<tr data-rowcheck="plan:${i}"><td style="min-width:150px">${esc(it.name)}<div class="small muted">วงเงิน <span data-calc="item:${i}"></span> · <span data-calc="left:${i}"></span></div></td>${MONTHS.map((m, k) => `<td><input class="cell" style="width:72px" data-num data-path="items.${i}.monthly.${k}" value="${n(it.monthly[k]) || ''}"></td>`).join('')}<td class="num strong" data-calc="planRow:${i}"></td><td><button class="link-btn small" data-action="split12" data-i="${i}">เฉลี่ย 12 เดือน</button></td></tr>`).join('')}
    <tr class="sum"><td>รวมรายเดือน</td>${MONTHS.map((m, k) => `<td class="num" data-calc="month:${k}"></td>`).join('')}<td class="num" data-calc="plan"></td><td></td></tr></table></div>
    <div class="grid4" style="padding:16px 20px">${QUARTERS.map((q, k) => `<div class="card card-pad"><div class="small muted">${q}</div><div class="strong" data-calc="pq:${k}"></div></div>`).join('')}</div></div>`;
}

// ---- budget step 1
function budgetStep1(d) {
  return `${selectedFormBar(S.draft)}
  <div class="card card-pad row wrap" style="gap:36px">
    <div><div class="small muted">งบจัดสรรปี ${S.draft.fiscalYear - 1}</div><div class="strong" data-calc="bA"></div></div>
    <div><div class="small muted">ใช้จริงปี ${S.draft.fiscalYear - 1}</div><div class="strong" data-calc="bU"></div></div>
    <div><div class="small muted">ขอตั้งงบปี ${S.draft.fiscalYear}</div><div class="strong" data-calc="bR"></div></div>
    <div><div class="small muted">แยกตามไตรมาส</div><div class="strong" data-calc="bQ"></div></div>
    <div class="spacer"></div><span data-calc="bStatus"></span>
  </div>
  ${d.cats.map((c, ci) => `<div class="card" id="cat-${c.no}"><div class="card-title"><h2>หมวดรายจ่าย ${c.no} · ${esc(c.name)}</h2><span class="strong">ขอตั้ง <span data-calc="cR:${ci}"></span></span></div>
    <div style="overflow-x:auto"><table class="t compact"><tr><th style="width:44px">ลำดับ</th><th style="min-width:220px">ชื่อโครงการ / กิจกรรม / รายการ</th><th class="num">งบจัดสรร ${S.draft.fiscalYear - 1}</th><th class="num">ใช้จริง ${S.draft.fiscalYear - 1}</th><th class="num">ขอตั้งงบ ${S.draft.fiscalYear}</th>${[1, 2, 3, 4].map(q => `<th class="num">ไตรมาส ${q}</th>`).join('')}<th style="min-width:180px">เหตุผลประกอบคำขอ</th><th></th></tr>
    ${c.rows.map((r, ri) => `<tr data-rowcheck="b:${ci}:${ri}"><td>${c.no}.${ri + 1}</td><td><input class="cell text" data-path="cats.${ci}.rows.${ri}.name" value="${esc(r.name)}"></td>
      <td class="num muted">${n(r.a69) ? fmt(r.a69) : '–'}</td><td class="num muted">${n(r.u69) ? fmt(r.u69) : '–'}</td>
      <td><input class="cell" style="width:100px" data-num data-path="cats.${ci}.rows.${ri}.req" value="${n(r.req) || ''}"></td>
      ${[0, 1, 2, 3].map(k => `<td><input class="cell" style="width:88px" data-num data-path="cats.${ci}.rows.${ri}.q.${k}" value="${n(r.q[k]) || ''}"></td>`).join('')}
      <td><input class="cell text" data-path="cats.${ci}.rows.${ri}.reason" value="${esc(r.reason)}" placeholder="${n(r.req) ? 'กรุณาระบุ' : ''}"></td>
      <td><button class="minus-btn" data-action="del-row" data-c="${ci}" data-r="${ri}" title="ลบรายการนี้" aria-label="ลบรายการนี้">−</button></td></tr>`).join('')}
    <tr><td colspan="11"><button class="link-btn" data-action="add-row" data-c="${ci}">+ เพิ่มรายการในหมวดนี้</button></td></tr>
    <tr class="sum"><td></td><td>รวมหมวด ${c.no}</td><td class="num">${fmt(catSum(c, 'a69'))}</td><td class="num">${fmt(catSum(c, 'u69'))}</td><td class="num" data-calc="cR:${ci}"></td>${[0, 1, 2, 3].map(k => `<td class="num" data-calc="cQ:${ci}:${k}"></td>`).join('')}<td colspan="2"></td></tr>
    </table></div></div>`).join('')}`;
}

function budgetProblems(d) {
  const out = [];
  d.cats.forEach(c => c.rows.forEach((r, i) => {
    if (rowMismatch(r)) out.push(`${c.no}.${i + 1} ${r.name}: ยอดรายไตรมาสรวม ${fmt(rowQ(r))} ไม่เท่ากับวงเงินที่ขอตั้ง ${fmt(r.req)}`);
    else if (n(r.req) > 0 && !String(r.reason || '').trim()) out.push(`${c.no}.${i + 1} ${r.name}: ยังไม่ได้ระบุเหตุผลประกอบคำขอ`);
  }));
  if (allSum(d, 'req') <= 0) out.push('ยังไม่ได้ระบุวงเงินที่ขอตั้งงบประมาณ');
  return out;
}

// ---- live recalculation without re-rendering inputs
function recalc() {
  const r = S.draft; if (!r) return;
  const d = r.data;
  const set = (key, html, cls) => $$(`[data-calc="${key}"]`).forEach(el => { el.innerHTML = html; if (cls !== undefined) el.className = cls; });
  if (r.formType === 'project') {
    d.items.forEach((it, i) => {
      it.subs.forEach((s, k) => set(`sub:${i}:${k}`, fmt(subAmt(s))));
      set(`item:${i}`, fmt(itemTotal(it)));
      set(`planRow:${i}`, fmt(itemPlan(it)));
      const row = $(`[data-rowcheck="plan:${i}"]`);
      if (row) row.classList.toggle('mis', !itemPlanOk(it));
      const left = itemTotal(it) - itemPlan(it);
      set(`left:${i}`, Math.round(left) === 0 ? '<span class="ok">จัดสรรครบตามวงเงินแล้ว</span>' : left > 0 ? `<span class="bad">คงเหลือที่ต้องจัดสรร ${fmt(left)}</span>` : `<span class="bad">เกินวงเงิน ${fmt(-left)}</span>`);
    });
    MONTHS.forEach((m, k) => set(`month:${k}`, fmt(monthTotal(d, k))));
    [0, 1, 2, 3].forEach(k => set(`pq:${k}`, fmt(quarterOfPlan(d, k))));
    set('plan', fmt(planTotal(d)));
    const bad = d.items.filter(it => !itemPlanOk(it)).length;
    set('planStatus', !d.items.length ? '' : bad === 0 ? `<span class="ok">● แผนการใช้จ่ายรายเดือนครบตามวงเงินทุกรายการ</span>` : `<span class="bad">● มี ${bad} รายการที่แผนการใช้จ่ายรายเดือนไม่เท่ากับวงเงินที่ขอ</span>`);
    set('grand', fmt(reqTotal(d)));
  } else {
    d.cats.forEach((c, ci) => {
      set(`cR:${ci}`, fmt(catSum(c, 'req')));
      [0, 1, 2, 3].forEach(k => set(`cQ:${ci}:${k}`, fmt(catQ(c, k))));
      c.rows.forEach((row, ri) => { const tr = $(`[data-rowcheck="b:${ci}:${ri}"]`); if (tr) tr.classList.toggle('mis', rowMismatch(row)); });
    });
    set('bA', fmt(allSum(d, 'a69'))); set('bU', fmt(allSum(d, 'u69'))); set('bR', fmt(allSum(d, 'req')));
    set('bQ', [0, 1, 2, 3].map(k => `Q${k + 1} ${fmt(allQ(d, k))}`).join(' · '));
    const mis = d.cats.reduce((a, c) => a + c.rows.filter(rowMismatch).length, 0);
    set('bStatus', mis ? `<span class="bad">● มี ${mis} รายการที่ยอดรายไตรมาสไม่เท่ากับวงเงินที่ขอตั้ง</span>` : `<span class="ok">● ยอดรายไตรมาสตรงกับวงเงินที่ขอตั้งทุกรายการ</span>`);
    set('grand', fmt(allSum(d, 'req')));
  }
}

// ---- autosave
function markDirty() {
  const s = $('#savestate'); if (s) s.textContent = 'กำลังบันทึก...';
  clearTimeout(S.saveTimer); S.saveTimer = setTimeout(() => saveNow(), 1200);
}
async function saveNow(showToast) {
  clearTimeout(S.saveTimer);
  if (!S.draft) return;
  const saved = await PUT('/requests/' + S.draft.id, { data: S.draft.data });
  S.draft.total = saved.total; S.draft.title = saved.title; S.draft.updatedAt = saved.updatedAt;
  const s = $('#savestate'); if (s) s.textContent = 'บันทึกฉบับร่างอัตโนมัติแล้ว ' + thDate(saved.updatedAt);
  if (showToast) toast('บันทึกฉบับร่างเรียบร้อยแล้ว');
}

// ------------------------------------------------------------------ review renderers (used by editor, detail and approver)
function card(title, body, editStep, cat) {
  const edit = editStep ? `<button class="link-btn" data-action="edit-step" data-step="${editStep}" ${cat ? `data-cat="${cat}"` : ''}>${cat ? 'แก้ไขหมวดนี้' : 'แก้ไข'}</button>` : '';
  return `<div class="card"><div class="card-title"><h2>${title}</h2><div class="right">${edit}</div></div>${body}</div>`;
}
function signers(r) {
  const un = unitOf(r.unitId);
  return card('ผู้ลงนาม', `<div class="signers"><div class="signer"><div class="small muted">1. ผู้จัดทำ</div><div class="v">${esc(r.createdByName)}</div></div><div class="signer"><div class="small muted">2. ${esc(un.approverTitle)}</div><div class="v">${esc(approverName(r.unitId))}</div></div></div>`);
}
function projectReview(r, editable) {
  const d = r.data, p = d.project, e = editable;
  const catTotals = {};
  d.items.forEach(it => { catTotals[it.category || '(ยังไม่เลือก)'] = (catTotals[it.category || '(ยังไม่เลือก)'] || 0) + itemTotal(it); });
  return [
    card('ข้อมูลโครงการ', `<div class="info">
      ${[['ชื่อโครงการ', p.name || '–'], ['ระยะเวลา', `${beDate(p.start)} – ${beDate(p.end)}`], ['กำหนดวันพิจารณาอนุมัติ', beDate(p.approveBy)], ['ผู้รับผิดชอบ', p.owner || r.createdByName], ['ผู้เข้าร่วม', n(p.participants) ? fnum(p.participants) + ' คน' : '–'], ['กลุ่มเป้าหมาย', p.target || '–']].map(([k, v]) => `<div><div class="k">${k}</div><div class="v">${esc(v)}</div></div>`).join('')}
      </div><div style="padding:0 20px 14px"><div class="small muted">ความสอดคล้องกับยุทธศาสตร์/แผน</div><div class="row wrap" style="margin-top:4px">${(p.alignments || [p.alignment]).filter(Boolean).map(a => `<span class="tag">${esc(a)}</span>`).join('') || '–'}</div></div>
      <div style="padding:0 20px 18px" class="grid2"><div><div class="small muted">หลักการและเหตุผล</div><div style="color:var(--ink)">${esc(p.background != null ? p.background : p.justification) || '–'}</div></div><div><div class="small muted">วัตถุประสงค์</div><div style="color:var(--ink)">${esc(p.objective) || '–'}</div></div></div>`, e && 1),
    card(`รายการงบประมาณ (${d.items.length})`, `<table class="t"><tr><th>รายการ</th><th>หมวดงบประมาณ</th><th>รายละเอียดการคำนวณ</th><th class="num">จำนวนเงิน</th></tr>
      ${d.items.map(it => `<tr><td class="strong">${esc(it.name)}${it.procurement ? ' <span class="tag">จัดซื้อจัดจ้าง</span>' : ''}${it.equipStatus ? `<div class="small muted">สถานะครุภัณฑ์: ${esc(it.equipStatus)}${it.equipReason ? ' · ' + esc(it.equipReason) : ''}</div>` : ''}</td><td>${esc(it.category)}${it.sub ? ' › ' + esc(it.sub) : ''}</td>
        <td class="small">${it.subs.map(s => `${esc(s.name)}: ${fnum(s.qty)} ${esc(s.unit)} × ${fmt(s.price)} = ${fmt(subAmt(s))}${s.detail ? ` <span class="muted">(${esc(s.detail)})</span>` : ''}`).join('<br>')}</td><td class="num strong">${fmt(itemTotal(it))}</td></tr>`).join('')}
      <tr class="sum"><td colspan="3">รวมทั้งสิ้น · รายการจัดซื้อจัดจ้าง ${d.items.filter(i => i.procurement).length} รายการ</td><td class="num">${fmt(reqTotal(d))}</td></tr></table>
      <div class="row wrap" style="padding:14px 20px">${Object.entries(catTotals).map(([k, v]) => `<span class="tag">${esc(k)} ${fmt(v)}</span>`).join('')}</div>`, e && 2),
    card('แผนการใช้จ่ายงบประมาณ', `<div class="grid4" style="padding:0 20px 16px">${QUARTERS.map((q, k) => `<div class="card card-pad"><div class="small muted">${q}</div><div class="strong">${fmt(quarterOfPlan(d, k))}</div></div>`).join('')}</div>
      <div style="overflow-x:auto;padding:0 0 4px"><table class="t compact"><tr><th>รายการ</th>${MONTHS.map(m => `<th class="num">${m}</th>`).join('')}<th class="num">รวม</th></tr>
      ${d.items.map(it => `<tr class="${itemPlanOk(it) ? '' : 'mis'}"><td>${esc(it.name)}</td>${MONTHS.map((m, k) => `<td class="num">${n(it.monthly[k]) ? fmt(it.monthly[k]) : '–'}</td>`).join('')}<td class="num strong">${fmt(itemPlan(it))}</td></tr>`).join('')}</table></div>
      <div style="padding:12px 20px">${d.items.every(itemPlanOk) ? '<span class="ok">● แผนการใช้จ่ายรายเดือนครบตามวงเงินทุกรายการ</span>' : `<span class="bad">● ${d.items.filter(it => !itemPlanOk(it)).map(it => esc(it.name)).join(', ')}: แผนการใช้จ่ายรายเดือนไม่เท่ากับวงเงินที่ขอ</span>`}</div>`, e && 2),
    card('เอกสารแนบ', `<div style="padding:0 20px 18px" class="row wrap">${(d.attachments || []).length ? d.attachments.map(a => `<span class="tag">${esc(a)}</span>`).join('') : '<span class="muted">ไม่มีเอกสารแนบ</span>'}</div>`, e && 1),
    signers(r)
  ].join('');
}

function budgetReview(r, editable) {
  const d = r.data, un = unitOf(r.unitId), e = editable, fy = r.fiscalYear;
  const head = `<tr><th>ลำดับ</th><th>รายการ และเหตุผลประกอบคำขอ</th><th class="num">งบจัดสรร ${fy - 1}</th><th class="num">ใช้จริง ${fy - 1}</th><th class="num">ขอตั้งงบ ${fy}</th>${[1, 2, 3, 4].map(q => `<th class="num">ไตรมาส ${q}</th>`).join('')}</tr>`;
  const v = x => n(x) ? fmt(x) : '–';
  return [
    card('ข้อมูลคำขอ', `<div class="info">${[['หน่วยงาน', `${un.type === 'curriculum' ? 'หลักสูตร' : 'หน่วยงาน'} · ${un.name}`], ['แบบฟอร์ม', 'คำขอตั้งงบประมาณรายจ่ายจากเงินรายได้'], ['ปีงบประมาณ', fy], ['ผู้จัดทำ', r.createdByName]].map(([k, x]) => `<div><div class="k">${k}</div><div class="v">${esc(x)}</div></div>`).join('')}</div>`),
    card('สรุปยอดตามหมวดรายจ่าย', `<table class="t"><tr><th>หมวดรายจ่าย</th><th class="num">งบจัดสรร ${fy - 1}</th><th class="num">ใช้จริง ${fy - 1}</th><th class="num">ขอตั้งงบ ${fy}</th>${[1, 2, 3, 4].map(q => `<th class="num">ไตรมาส ${q}</th>`).join('')}</tr>
      ${d.cats.map(c => `<tr><td>${c.no}. ${esc(c.name)}</td><td class="num">${v(catSum(c, 'a69'))}</td><td class="num">${v(catSum(c, 'u69'))}</td><td class="num strong">${v(catSum(c, 'req'))}</td>${[0, 1, 2, 3].map(k => `<td class="num">${v(catQ(c, k))}</td>`).join('')}</tr>`).join('')}
      <tr class="sum"><td>รวมงบประมาณทั้งสิ้น</td><td class="num">${fmt(allSum(d, 'a69'))}</td><td class="num">${fmt(allSum(d, 'u69'))}</td><td class="num">${fmt(allSum(d, 'req'))}</td>${[0, 1, 2, 3].map(k => `<td class="num">${fmt(allQ(d, k))}</td>`).join('')}</tr></table>
      <div style="padding:12px 20px">${budgetProblems(d).length ? `<span class="bad">● ยังมี ${budgetProblems(d).length} รายการที่ต้องแก้ไข</span>` : '<span class="ok">● ยอดรายไตรมาสรวมตรงกับวงเงินที่ขอตั้ง</span>'}</div>`),
    ...d.cats.map(c => card(`หมวดรายจ่าย ${c.no} · ${esc(c.name)} <span class="muted small" style="font-weight:400">ขอตั้ง ${fmt(catSum(c, 'req'))}</span>`,
      `<table class="t compact">${head}${c.rows.map((row, i) => `<tr class="${rowMismatch(row) ? 'mis' : ''}"><td>${c.no}.${i + 1}</td><td><div class="strong" style="font-weight:500">${esc(row.name)}</div><div class="small muted">เหตุผล: ${row.reason ? esc(row.reason) : 'ยังไม่ระบุ'}</div></td><td class="num muted">${v(row.a69)}</td><td class="num muted">${v(row.u69)}</td><td class="num strong">${v(row.req)}</td>${[0, 1, 2, 3].map(k => `<td class="num">${v(row.q[k])}</td>`).join('')}</tr>`).join('')}
      <tr class="sum"><td></td><td>รวมหมวด ${c.no}</td><td class="num">${fmt(catSum(c, 'a69'))}</td><td class="num">${fmt(catSum(c, 'u69'))}</td><td class="num">${fmt(catSum(c, 'req'))}</td>${[0, 1, 2, 3].map(k => `<td class="num">${fmt(catQ(c, k))}</td>`).join('')}</tr></table>`, e && 1, e && c.no)),
    signers(r)
  ].join('');
}

function confirmCard(r) {
  const probs = r.formType === 'budget' ? budgetProblems(r.data) : [];
  return `${probs.length ? `<div class="banner amber"><div><b>ไม่สามารถยื่นคำขอได้ กรุณาแก้ไขรายการต่อไปนี้</b><ul class="errors">${probs.map(p => `<li>${esc(p)}</li>`).join('')}</ul></div></div>` : ''}
  <div id="submit-errors"></div>
  <div class="card card-pad"><label class="check"><input type="checkbox" id="confirm"><span><span class="strong">ข้าพเจ้าขอรับรองว่าได้ตรวจสอบข้อมูลถูกต้องครบถ้วน และยืนยันการยื่นคำขอ</span></span></label></div>`;
}

function logCard(r) {
  return card('ประวัติการดำเนินการ', `<ul class="log">${[...r.log].reverse().map(l => `<li><span class="t">${thDate(l.at)}</span><span><span class="strong">${esc(l.action)}</span> · ${esc(l.userName)}${l.note ? `<br><span class="small">“${esc(l.note)}”</span>` : ''}</span></li>`).join('')}</ul>`);
}

function trackCard(r) {
  const un = unitOf(r.unitId);
  const idx = { draft: 0, pending: 1, returned: 1, approved: 3, closed: 3 }[r.status];
  const steps = ['สร้างฉบับร่าง', 'ยื่นคำขอ', `${un.approverTitle}พิจารณา`, 'ส่งงานแผน'];
  return card('ขั้นตอนของคำขอ', `<div class="track">${steps.map((s, i) => `<div class="s ${i <= idx ? 'on' : ''} ${r.status === 'returned' && i === 2 ? 'red' : ''} ${(r.status === 'approved' || r.status === 'closed') && i === 3 ? 'green' : ''} ${r.status === 'pending' && i === 2 ? 'cur' : ''}"><div class="bar"></div><div class="small ${i <= idx ? 'strong' : 'muted'}">${s}${r.status === 'returned' && i === 2 ? ' · ตีกลับ' : ''}${r.status === 'pending' && i === 2 ? ' · อยู่ระหว่างพิจารณา' : ''}</div></div>`).join('')}</div>`);
}

// ------------------------------------------------------------------ request detail (A5)
async function renderDetail(id) {
  const r = await GET('/requests/' + id);
  S.draft = null;
  const un = unitOf(r.unitId);
  const archived = isArchived(r);
  const editable = !archived && (r.status === 'draft' || r.status === 'returned');
  $('#app').innerHTML = `<div class="page">
    ${archived || S.fromHistory ? '<a class="back" href="#/history">← ประวัติคำขอ</a>' : '<a class="back" href="#/my">← รายการคำขอ</a>'}
    ${archived ? archiveBanner(r) : ''}
    <div class="head"><div><div class="row">${chip(r.status)}<span class="muted">${r.number} · ${FORM[r.formType]}</span></div><h1 style="margin-top:6px">${esc(r.title)}</h1><div class="sub">${esc(un.name)} · ปีงบประมาณ ${r.fiscalYear} · วงเงินที่ขอ ${fmt(r.total)} · ผู้ดำเนินการ ${esc(r.holder)}</div></div>
      <div class="row no-print"><button class="btn" data-action="print">พิมพ์ / ส่งออก PDF</button>${editable ? `<a class="btn ${r.status === 'returned' ? 'danger-fill' : 'primary'}" href="#/req/${r.id}/${r.status === 'returned' ? 'fix' : 'edit/1'}">${r.status === 'returned' ? 'แก้ไข' : 'แก้ไข'}</a>` : ''}</div></div>
    ${!archived && r.status === 'returned' && r.lastReturn ? `<div class="banner red"><div style="flex:1"><b>ตีกลับ</b> โดย ${esc(r.lastReturn.by)} · ${thDate(r.lastReturn.at)}${r.lastReturn.reason ? `<br>เหตุผล: ${esc(r.lastReturn.reason)}` : ''}${r.lastReturn.suggestion ? `<div class="small" style="margin-top:6px">ผู้อนุมัติเสนอแก้ไข ${r.lastReturn.suggestion.changes.length} รายการ และหมายเหตุ ${Object.keys(r.lastReturn.suggestion.notes || {}).length} รายการ</div>` : ''}</div></div>` : ''}
    ${!archived && r.status === 'approved' ? '<div class="banner green"><div><b>อนุมัติแล้ว</b> · ส่งงานแผนเพื่อดำเนินการจัดสรรงบประมาณ</div></div>' : ''}
    ${r.status === 'closed' && r.closure ? `<div class="banner green"><div><b>ปิดโครงการแล้ว</b> โดย ${esc(r.closure.by)} · ${thDate(r.closure.at)}<br>เบิกจ่ายรวม ${fmt(r.closure.spent)} · เงินเหลือจ่าย ${fmt(r.closure.remaining)}<br>สรุปผล: ${esc(r.closure.note)}</div></div>` : ''}
    ${trackCard(r)}
    ${disbCard(r)}
    ${r.formType === 'project' ? projectReview(r, false) : budgetReview(r, false)}
    ${logCard(r)}
  </div>`;
}

// ------------------------------------------------------------------ history (requests of earlier fiscal years)
async function renderHistory() {
  const sc = getScope(), list = (await GET('/requests')).filter(r => isArchived(r) && (!sc || r.unitId === sc));
  const un = unitOf(S.user.unitId), h = S.hist || (S.hist = { q: '', type: '', year: '' });
  const years = fyList(list, S.meta.fiscalYear - 1);
  const rows = list.filter(r => (!h.type || r.formType === h.type) && (!h.year || String(r.fiscalYear) === h.year) && (!h.q || (r.title + ' ' + r.number).toLowerCase().includes(h.q.toLowerCase())));
  const isReq = S.user.role === 'requester';
  const groups = [...new Set(rows.map(r => r.fiscalYear))].sort((a, b) => b - a);
  $('#app').innerHTML = `<div class="page">
    <div class="head"><div><h1>ประวัติคำขอ</h1><div class="sub">${esc(sc ? unitOf(sc).name : scopeName())} · คำขอของปีงบประมาณที่ผ่านมา</div></div></div>
    <div class="card card-pad"><div class="row wrap">
      <label class="f" style="flex:2;min-width:220px">ค้นหา<input class="in" id="h-q" placeholder="ระบุชื่อคำขอหรือเลขที่คำขอ" value="${esc(h.q)}"></label>
      <label class="f" style="flex:1">แบบฟอร์ม<select class="in" id="h-type"><option value="">ทั้งหมด</option>${Object.keys(FORM).map(k => `<option value="${k}" ${h.type === k ? 'selected' : ''}>${FORM[k]}</option>`).join('')}</select></label>
      <label class="f" style="flex:1">ปีงบประมาณ<select class="in" id="h-year"><option value="">ทุกปี</option>${years.map(y => `<option ${h.year === String(y) ? 'selected' : ''}>${y}</option>`).join('')}</select></label>
    </div></div>
    ${groups.length ? groups.map(y => `<div class="card"><div class="card-title"><h2>ปีงบประมาณ ${y}</h2><span class="muted small">ต.ค. ${y - 1} – ก.ย. ${y} · ${rows.filter(r => r.fiscalYear === y).length} รายการ</span></div>
      <table class="t"><tr><th>เลขที่คำขอ</th><th>ชื่อคำขอ</th><th>แบบฟอร์ม</th><th class="num">วงเงินที่ขอ</th><th>สถานะ</th><th>ปรับปรุงล่าสุด</th><th></th></tr>
      ${rows.filter(r => r.fiscalYear === y).map(r => `<tr><td class="strong nowrap code">${r.number}</td><td>${esc(r.title)}<div class="small muted">${esc(r.createdByName)}</div></td><td><span class="badge ${r.formType === 'budget' ? 'budget' : ''}">${FORM_SHORT[r.formType]}</span></td><td class="num strong">${fmt(r.total)}</td><td>${chip(r.status)}</td><td class="small">${thDate(r.updatedAt)}</td>
        <td class="nowrap"><button class="btn sm" data-action="open-history" data-id="${r.id}">รายละเอียด</button>${isReq ? ` <button class="btn sm outline" data-action="copy-req" data-id="${r.id}">สร้างคำขอจากฉบับนี้</button>` : ''}</td></tr>`).join('')}</table></div>`).join('')
      : `<div class="card"><div class="empty">${list.length ? 'ไม่พบข้อมูลคำขอตามเงื่อนไขที่ระบุ' : 'ไม่มีข้อมูลคำขอในปีงบประมาณที่ผ่านมา'}</div></div>`}
  </div>`;
  $('#h-q').addEventListener('input', e => { h.q = e.target.value; clearTimeout(S.qt); S.qt = setTimeout(() => renderHistory().then(() => { const i = $('#h-q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }), 250); });
  $('#h-type').addEventListener('change', e => { h.type = e.target.value; renderHistory(); });
  $('#h-year').addEventListener('change', e => { h.year = e.target.value; renderHistory(); });
}

function archiveBanner(r) {
  return `<div class="banner amber"><div style="flex:1"><b>คำขอปีงบประมาณ ${r.fiscalYear}</b> · เปิดดูได้เท่านั้น ไม่สามารถแก้ไขได้</div>${S.user.role === 'requester' ? `<button class="btn primary no-print" data-action="copy-req" data-id="${r.id}">สร้างคำขอจากฉบับนี้</button>` : ''}</div>`;
}

// ------------------------------------------------------------------ approver inbox (D1) and review (D2)
function daysUntilBe(be) { const iso = beToIso(be); if (!iso) return null; const d = new Date(iso + 'T23:59:59'); return Math.ceil((d - Date.now()) / 86400000); }
function deadlineCell(r) {
  if (!r.approveBy) return '<span class="muted">–</span>';
  const left = daysUntilBe(r.approveBy);
  const note = r.status !== 'pending' ? '' : left < 0 ? `<div class="bad">เลยกำหนด ${-left} วัน</div>` : left <= 3 ? `<div class="bad">เหลือ ${left} วัน</div>` : `<div class="muted">เหลือ ${left} วัน</div>`;
  return `${beDate(r.approveBy)}${note}`;
}
async function renderInbox(tab) {
  const multi = isMultiUnit() && !getScope(), uf = getScope();
  const list = (await GET('/requests')).filter(r => !isArchived(r) && (!uf || r.unitId === uf));
  const pending = list.filter(r => r.status === 'pending').sort((a, b) => String(a.submittedAt).localeCompare(String(b.submittedAt)));
  const decided = list.filter(r => r.status === 'approved' || r.status === 'returned');
  const rows = tab === 'pending' ? pending : tab === 'decided' ? decided : list;
  $('#app').innerHTML = `<div class="page">
    <div class="head"><div><h1>${tab === 'all' ? 'คำขอทั้งหมดของหน่วยงาน' : 'คำขอรอการพิจารณา'}</h1><div class="sub">${esc(S.user.title)} · ${esc(uf ? unitOf(uf).name : scopeName())}</div></div></div>
    <div class="tabs">${[['pending', `รออนุมัติ (${pending.length})`], ['decided', `พิจารณาแล้ว (${decided.length})`], ['all', `ทั้งหมด (${list.length})`]].map(([k, l]) => `<a class="tab ${tab === k ? 'on' : ''}" href="#/inbox?tab=${k}">${l}</a>`).join('')}</div>
    <div class="card">${rows.length ? `<table class="t"><tr><th>เลขที่คำขอ</th><th>ชื่อคำขอ</th>${multi ? '<th>หน่วยงาน</th>' : ''}<th>แบบฟอร์ม</th><th>ผู้ยื่นคำขอ</th><th class="num">วงเงินที่ขอ</th><th>ส่งเมื่อ</th><th>ต้องพิจารณาภายใน</th><th>สถานะ</th><th></th></tr>
      ${rows.map(r => `<tr class="click" data-action="open-review" data-id="${r.id}"><td class="strong nowrap code">${r.number}</td><td>${esc(r.title)}${fyTag(r)}</td>${multi ? `<td class="small">${esc(unitOf(r.unitId).name)}</td>` : ''}<td><span class="badge ${r.formType === 'budget' ? 'budget' : ''}">${FORM_SHORT[r.formType]}</span></td><td>${esc(r.createdByName)}</td><td class="num strong">${fmt(r.total)}</td><td class="small">${thDate(r.submittedAt)}${r.status === 'pending' ? `<div class="muted">รอพิจารณา ${daysSince(r.submittedAt)} วัน</div>` : ''}</td><td class="small">${deadlineCell(r)}</td><td>${chip(r.status)}</td><td><button class="btn sm ${r.status === 'pending' ? 'primary' : ''}">${r.status === 'pending' ? 'พิจารณา' : 'รายละเอียด'}</button></td></tr>`).join('')}</table>`
      : `<div class="empty">${tab === 'pending' ? 'ไม่มีคำขอที่รอการพิจารณา' : 'ยังไม่มีคำขอ'}</div>`}</div></div>`;
}

async function renderReview(id) {
  const r = await GET('/requests/' + id);
  const un = unitOf(r.unitId);
  S.review = { id, decision: 'approve' };
  const pending = r.status === 'pending' && !isArchived(r);
  $('#app').innerHTML = `<div class="page">
    ${isArchived(r) || S.fromHistory ? '<a class="back" href="#/history">← ประวัติคำขอ</a>' : '<a class="back" href="#/inbox">← รายการรอพิจารณา</a>'}
    ${isArchived(r) ? archiveBanner(r) : ''}
    <div class="head"><div><div class="row">${chip(r.status)}<span class="muted">${r.number} · ${FORM[r.formType]} · ส่งเมื่อ ${thDate(r.submittedAt)} โดย ${esc(r.createdByName)}</span></div><h1 style="margin-top:6px">${esc(r.title)}</h1><div class="sub">${esc(un.name)} · ปีงบประมาณ ${r.fiscalYear} · วงเงินที่ขอ ${fmt(r.total)}${r.round > 1 ? ` · ยื่นครั้งที่ ${r.round}` : ''}${pending && r.formType === 'project' && r.data.project.approveBy ? ` · <b class="${daysUntilBe(r.data.project.approveBy) <= 3 ? 'bad' : ''}">ต้องพิจารณาภายใน ${beDate(r.data.project.approveBy)}</b>` : ''}</div></div>
      <button class="btn no-print" data-action="print">พิมพ์ / ส่งออก PDF</button></div>
    ${pending && r.lastReturn && r.lastReturn.suggestion && r.lastReturn.suggestion.changes.length ? (() => { const cs = fixKinds(r.lastReturn.suggestion).changes, ok = cs.filter(c => dEq(getPath(r.data, c.path), c.to, c.kind)); return `<div class="banner ${ok.length === cs.length ? 'green' : 'amber'}"><div><b>ยื่นคำขออีกครั้งหลังตีกลับ</b> · ผู้ยื่นคำขอปรับตามข้อเสนอ ${ok.length}/${cs.length} รายการ${ok.length < cs.length ? `<ul class="errors">${cs.filter(c => !ok.includes(c)).map(c => `<li>${esc(c.label)}: เสนอ ${dShow(c.to, c.kind)} · ผู้ยื่นคำขอระบุ ${dShow(getPath(r.data, c.path), c.kind)}</li>`).join('')}</ul>` : ''}</div></div>`; })() : ''}
    ${r.formType === 'project' ? projectReview(r, false) : budgetReview(r, false)}
    ${pending ? `<div class="card card-pad" id="decision"><h2>ผลการพิจารณา</h2>
      <div class="choices" style="margin-top:12px">
        <button class="choice on" data-action="decide" data-k="approve"><span class="radio"></span><span><span class="strong">อนุมัติ</span><br><span class="small muted">ส่งงานแผนเพื่อจัดสรรงบประมาณ</span></span></button>
        <button class="choice" data-action="decide" data-k="return"><span class="radio"></span><span><span class="strong">ตีกลับ</span><br><span class="small muted">ส่งคืนผู้ยื่นคำขอพร้อมข้อเสนอแก้ไข</span></span></button>
      </div>
      <label class="f" style="margin-top:14px" id="note-wrap"><span>หมายเหตุ (ถ้ามี)</span><textarea class="in" id="note" placeholder="ระบุหมายเหตุ"></textarea></label>
      <div id="ret-info" style="display:none"></div>
      <div class="row" style="justify-content:flex-end;margin-top:14px"><span class="spacer"></span><button class="btn success" data-action="confirm-decision" id="decide-btn">ยืนยันการอนุมัติ</button></div></div>`
      : `<div class="banner ${r.status === 'approved' ? 'green' : 'red'}"><div><b>${STATUS[r.status]}</b>${r.lastReturn && r.status === 'returned' && r.lastReturn.reason ? ` · เหตุผล: ${esc(r.lastReturn.reason)}` : ''}</div></div>`}
    ${trackCard(r)}
    ${disbCard(r)}
    ${logCard(r)}
  </div>`;
}

// ------------------------------------------------------------------ trial copy for returning (approver) and fixing by highlights (requester)
// S.doc = { mode: 'approver'|'requester', r, data (edited), base (as submitted), sug (approver suggestion), notes, labels, kinds }
const clone = o => JSON.parse(JSON.stringify(o));
const isNumKind = k => k === 'num' || k === 'qty';
const dEq = (a, b, kind) => isNumKind(kind) ? n(a) === n(b) : String(a == null ? '' : a) === String(b == null ? '' : b);
const dShow = (v, kind) => kind === 'qty' ? fnum(v) : kind === 'num' ? fmt(v) : kind === 'date' ? beDate(v) : (String(v == null ? '' : v).trim() ? esc(v) : '<i>(ไม่ได้ระบุ)</i>');
const docTotal = d => d.cats ? allSum(d, 'req') : reqTotal(d);
// older suggestions stored counts as 'num'; treat quantities and participants as counts
const fixKinds = sug => { ((sug && sug.changes) || []).forEach(c => { if (/\.qty$|participants$/.test(c.path)) c.kind = 'qty'; }); return sug; };
const sugMap = () => { const m = {}; ((S.doc.sug && S.doc.sug.changes) || []).forEach(c => { m[c.path] = c; }); return m; };

function df(path, kind, label, opts = {}) {
  const D = S.doc; D.labels[path] = label; D.kinds[path] = kind;
  const v = getPath(D.data, path);
  const cls = opts.cell ? 'cell' + (isNumKind(kind) ? '' : ' text') : 'in';
  const st = opts.w ? ` style="width:${opts.w}px"` : '';
  let input;
  if (kind === 'textarea') input = `<textarea class="in" data-dpath="${path}" rows="2">${esc(v)}</textarea>`;
  else if (kind === 'date') input = `<input class="${cls}" type="date" data-dpath="${path}" value="${beToIso(v)}"${st}>`;
  else input = `<input class="${cls}" data-dpath="${path}" ${isNumKind(kind) ? 'inputmode="numeric"' : ''} value="${esc(isNumKind(kind) ? (n(v) || (v === 0 ? 0 : '')) : v)}"${st}>`;
  return `<span class="dv" data-dkey="${path}">${input}<span class="was"></span></span>`;
}
function noteBtn(key) { return S.doc.mode === 'approver' ? `<button class="note-btn no-print" data-action="note-toggle" data-key="${key}" title="เพิ่มหมายเหตุ">✎ หมายเหตุ</button>` : ''; }
function noteBody(key) {
  const t = S.doc.notes[key];
  if (S.doc.mode === 'approver') return `<div class="note-box" data-notebox="${key}" ${t ? '' : 'hidden'}><span class="note-ic">✎</span><textarea class="in" rows="1" data-note="${key}" placeholder="ระบุหมายเหตุ">${esc(t || '')}</textarea></div>`;
  return t ? `<div class="note-view"><span class="note-ic">✎</span><span><b>หมายเหตุผู้อนุมัติ:</b> ${esc(t)}</span></div>` : '';
}
function noteRow(key, cols) {
  const has = S.doc.notes[key];
  if (S.doc.mode !== 'approver' && !has) return '';
  return `<tr class="note-row" data-noterow="${key}" ${S.doc.mode === 'approver' && !has ? 'hidden' : ''}><td colspan="${cols}">${noteBody(key)}</td></tr>`;
}
function fld(label, path, kind, full) {
  return `<div class="dfield ${full ? 'full' : ''}"><div class="dlbl"><span>${label}</span>${noteBtn(path)}</div>${df(path, kind, label)}${noteBody(path)}</div>`;
}

function projectDoc(d) {
  const p = d.project;
  d.items.forEach(it => { if (!Array.isArray(it.monthly)) it.monthly = []; while (it.monthly.length < 12) it.monthly.push(0); });
  const info = `<div class="card"><div class="card-title"><h2>ข้อมูลโครงการ</h2></div><div class="dgrid">
    ${fld('ชื่อโครงการ', 'project.name', 'text', true)}
    ${fld('วันเริ่มต้นโครงการ', 'project.start', 'date')}${fld('วันสิ้นสุดโครงการ', 'project.end', 'date')}
    ${fld('กำหนดวันพิจารณาอนุมัติ', 'project.approveBy', 'date')}<div class="dfield"><div class="dlbl">ผู้รับผิดชอบ</div><div class="strong" style="padding:8px 0">${esc(p.owner || S.doc.r.createdByName)}</div></div>
    ${fld('จำนวนผู้เข้าร่วมโครงการ (คน)', 'project.participants', 'qty')}${fld('กลุ่มเป้าหมาย', 'project.target', 'text')}
    <div class="dfield full"><div class="dlbl">ความสอดคล้องกับยุทธศาสตร์/แผน</div><div class="row wrap">${(p.alignments || []).filter(Boolean).map(a => `<span class="tag">${esc(a)}</span>`).join('') || '–'}</div></div>
    ${fld('หลักการและเหตุผล', 'project.background', 'textarea', true)}${fld('วัตถุประสงค์', 'project.objective', 'textarea', true)}
  </div></div>`;
  const items = `<div class="card"><div class="card-title"><h2>รายการงบ (${d.items.length})</h2><span class="strong">รวม <span data-dcalc="grand"></span></span></div>
    <div class="ditems">${d.items.map((it, i) => `<div class="ditem" data-drow="items.${i}">
      <div class="ditem-head"><span class="ditem-no">${i + 1}</span><div class="ditem-name">${df(`items.${i}.name`, 'text', `รายการที่ ${i + 1} · ชื่อรายการ`)}<div class="small muted">${esc(it.category)}${it.sub ? ' › ' + esc(it.sub) : ''}</div></div><span class="spacer"></span><div class="ditem-total"><div class="small muted">รวมรายการนี้</div><div><span data-dcalc="item:${i}"></span></div></div>${noteBtn(`items.${i}`)}</div>
      ${S.doc.notes[`items.${i}`] || S.doc.mode === 'approver' ? `<div style="padding:0 16px">${noteBody(`items.${i}`)}</div>` : ''}
      <div class="ditem-subs"><div class="ditem-subtitle">รายการย่อย (${it.subs.length})</div>
      <table class="t compact sub-t"><tr><th style="width:22%">ชื่อรายการย่อย</th><th class="num">จำนวน</th><th>หน่วย</th><th class="num">ราคาต่อหน่วย</th><th style="width:26%">รายละเอียด</th><th class="num">จำนวนเงิน</th><th></th></tr>
      ${it.subs.map((s, k) => { const L = `${it.name} › ${s.name || 'รายการย่อย ' + (k + 1)}`; return `<tr data-drow="items.${i}.subs.${k}"><td>${df(`items.${i}.subs.${k}.name`, 'text', L + ' · ชื่อ', { cell: true })}</td><td>${df(`items.${i}.subs.${k}.qty`, 'qty', L + ' · จำนวน', { cell: true, w: 80 })}</td><td>${df(`items.${i}.subs.${k}.unit`, 'text', L + ' · หน่วย', { cell: true, w: 80 })}</td><td>${df(`items.${i}.subs.${k}.price`, 'num', L + ' · ราคาต่อหน่วย', { cell: true, w: 96 })}</td><td>${df(`items.${i}.subs.${k}.detail`, 'text', L + ' · รายละเอียด', { cell: true })}</td><td class="num strong" data-dcalc="sub:${i}:${k}"></td><td>${noteBtn(`items.${i}.subs.${k}`)}</td></tr>${noteRow(`items.${i}.subs.${k}`, 7)}`; }).join('')}</table></div></div>`).join('')}</div>
    <div class="row" style="padding:14px 20px;border-top:1px solid var(--line)"><span class="strong">รวมทั้งสิ้น</span><span class="spacer"></span><span class="strong" data-dcalc="grand"></span><span class="small muted" data-dcalc="grandWas" style="margin-left:8px"></span></div></div>`;
  const plan = `<div class="card"><div class="card-title"><h2>แผนการใช้จ่ายงบประมาณรายเดือน</h2><span data-dcalc="planStatus"></span></div>
    <div style="overflow-x:auto"><table class="t compact"><tr><th>รายการ</th>${MONTHS.map(m => `<th class="num">${m}</th>`).join('')}<th class="num">รวม</th><th></th></tr>
    ${d.items.map((it, i) => `<tr data-drow="plan.${i}" data-dplan="${i}"><td style="min-width:150px">${esc(it.name)}<div class="small" data-dcalc="left:${i}"></div></td>${MONTHS.map((m, k) => `<td>${df(`items.${i}.monthly.${k}`, 'num', `แผนรายเดือน · ${it.name} · ${m}`, { cell: true, w: 70 })}</td>`).join('')}<td class="num strong" data-dcalc="planRow:${i}"></td><td>${noteBtn(`plan.${i}`)}</td></tr>${noteRow(`plan.${i}`, 15)}`).join('')}
    <tr class="sum"><td>รวมรายเดือน</td>${MONTHS.map((m, k) => `<td class="num" data-dcalc="month:${k}"></td>`).join('')}<td class="num" data-dcalc="plan"></td><td></td></tr></table></div>
    <div class="grid4" style="padding:16px 20px">${QUARTERS.map((q, k) => `<div class="card card-pad"><div class="small muted">${q}</div><div class="strong" data-dcalc="pq:${k}"></div></div>`).join('')}</div></div>`;
  return info + items + plan;
}

function budgetDoc(d) {
  const fy = S.doc.r.fiscalYear;
  return d.cats.map((c, ci) => `<div class="card"><div class="card-title"><h2>หมวดรายจ่าย ${c.no} · ${esc(c.name)}</h2><span class="strong">ขอตั้ง <span data-dcalc="cR:${ci}"></span></span></div>
    <div style="overflow-x:auto"><table class="t compact"><tr><th>ลำดับ</th><th style="min-width:200px">รายการ</th><th class="num">งบจัดสรร ${fy - 1}</th><th class="num">ใช้จริง ${fy - 1}</th><th class="num">ขอตั้งงบ ${fy}</th>${[1, 2, 3, 4].map(q => `<th class="num">ไตรมาส ${q}</th>`).join('')}<th style="min-width:180px">เหตุผลประกอบคำขอ</th><th></th></tr>
    ${c.rows.map((row, ri) => { const L = `${c.no}.${ri + 1} ${row.name}`; return `<tr data-drow="cats.${ci}.rows.${ri}" data-dbrow="${ci}:${ri}"><td>${c.no}.${ri + 1}</td><td>${df(`cats.${ci}.rows.${ri}.name`, 'text', L + ' · ชื่อรายการ', { cell: true })}</td><td class="num muted">${n(row.a69) ? fmt(row.a69) : '–'}</td><td class="num muted">${n(row.u69) ? fmt(row.u69) : '–'}</td>
      <td>${df(`cats.${ci}.rows.${ri}.req`, 'num', L + ' · ขอตั้งงบ', { cell: true, w: 96 })}</td>${[0, 1, 2, 3].map(k => `<td>${df(`cats.${ci}.rows.${ri}.q.${k}`, 'num', `${L} · ไตรมาส ${k + 1}`, { cell: true, w: 84 })}</td>`).join('')}
      <td>${df(`cats.${ci}.rows.${ri}.reason`, 'text', L + ' · เหตุผล', { cell: true })}</td><td>${noteBtn(`cats.${ci}.rows.${ri}`)}</td></tr>${noteRow(`cats.${ci}.rows.${ri}`, 11)}`; }).join('')}
    <tr class="sum"><td></td><td>รวมหมวด ${c.no}</td><td class="num">${fmt(catSum(c, 'a69'))}</td><td class="num">${fmt(catSum(c, 'u69'))}</td><td class="num" data-dcalc="cR:${ci}"></td>${[0, 1, 2, 3].map(k => `<td class="num" data-dcalc="cQ:${ci}:${k}"></td>`).join('')}<td colspan="2"></td></tr></table></div></div>`).join('')
    + `<div class="card card-pad row"><span class="strong">รวมงบประมาณทั้งสิ้น</span><span class="spacer"></span><span class="strong" data-dcalc="grand"></span><span class="small muted" data-dcalc="grandWas" style="margin-left:8px"></span><span data-dcalc="bStatus" style="margin-left:16px"></span></div>`;
}

function docBody() { const d = S.doc.data; S.doc.labels = {}; S.doc.kinds = {}; return d.cats ? budgetDoc(d) : projectDoc(d); }
function docChanges() {
  const D = S.doc;
  return Object.keys(D.labels).filter(p => !dEq(getPath(D.data, p), getPath(D.base, p), D.kinds[p]))
    .map(p => ({ path: p, label: D.labels[p], from: getPath(D.base, p), to: getPath(D.data, p), kind: D.kinds[p] }));
}

// update highlights and totals in place, so the input being typed in keeps focus
function docRefresh() {
  const D = S.doc; if (!D) return;
  const d = D.data, sm = D.mode === 'requester' ? sugMap() : {};
  const set = (k, html) => $$(`[data-dcalc="${k}"]`).forEach(el => { el.innerHTML = html; });
  $$('[data-dkey]').forEach(el => {
    const p = el.dataset.dkey, kind = D.kinds[p], cur = getPath(d, p), base = getPath(D.base, p), was = el.querySelector('.was');
    el.classList.remove('chg', 'sug', 'done');
    let html = '';
    if (D.mode === 'approver') {
      if (!dEq(cur, base, kind)) { el.classList.add('chg'); html = `เดิม: ${dShow(base, kind)} <button class="link-btn" data-action="undo-field" data-path="${p}">ยกเลิกการแก้ไข</button>`; }
    } else if (sm[p]) {
      const c = sm[p];
      if (dEq(cur, c.to, kind)) { el.classList.add('sug', 'done'); html = `✓ ปรับตามข้อเสนอแล้ว · เดิม ${dShow(c.from, kind)}`; }
      else { el.classList.add('sug'); html = `ข้อเสนอผู้อนุมัติ: <b>${dShow(c.to, kind)}</b> <button class="link-btn" data-action="use-sug" data-path="${p}">ปรับตามข้อเสนอ</button>`; }
    } else if (!dEq(cur, base, kind)) { el.classList.add('chg'); html = `แก้ไขแล้ว · เดิม ${dShow(base, kind)}`; }
    was.innerHTML = html;
  });
  $$('[data-drow]').forEach(tr => {
    const k = tr.dataset.drow;
    tr.classList.toggle('has-chg', !!tr.querySelector(':scope > td > .dv.chg, :scope > td > .dv.sug:not(.done), :scope > .ditem-head .dv.chg, :scope > .ditem-head .dv.sug:not(.done)') || !!D.notes[k]);
  });
  if (d.cats) {
    d.cats.forEach((c, ci) => {
      set(`cR:${ci}`, fmt(catSum(c, 'req'))); [0, 1, 2, 3].forEach(k => set(`cQ:${ci}:${k}`, fmt(catQ(c, k))));
      c.rows.forEach((row, ri) => { const tr = $(`[data-dbrow="${ci}:${ri}"]`); if (tr) tr.classList.toggle('mis', rowMismatch(row)); });
    });
    const mis = d.cats.reduce((a, c) => a + c.rows.filter(rowMismatch).length, 0);
    set('bStatus', mis ? `<span class="bad">● ${mis} รายการที่ยอดรายไตรมาสไม่เท่ากับวงเงินที่ขอตั้ง</span>` : '<span class="ok">● ยอดรายไตรมาสตรงกับวงเงินที่ขอตั้งทุกรายการ</span>');
  } else {
    d.items.forEach((it, i) => {
      it.subs.forEach((s, k) => set(`sub:${i}:${k}`, fmt(subAmt(s))));
      set(`item:${i}`, fmt(itemTotal(it))); set(`planRow:${i}`, fmt(itemPlan(it)));
      const left = itemTotal(it) - itemPlan(it);
      set(`left:${i}`, Math.round(left) === 0 ? '<span class="ok">จัดสรรครบตามวงเงินแล้ว</span>' : left > 0 ? `<span class="bad">วงเงิน ${fmt(itemTotal(it))} · คงเหลือที่ต้องจัดสรร ${fmt(left)}</span>` : `<span class="bad">วงเงิน ${fmt(itemTotal(it))} · เกินวงเงิน ${fmt(-left)}</span>`);
      const tr = $(`[data-dplan="${i}"]`); if (tr) tr.classList.toggle('mis', !itemPlanOk(it));
    });
    MONTHS.forEach((m, k) => set(`month:${k}`, fmt(monthTotal(d, k)))); [0, 1, 2, 3].forEach(k => set(`pq:${k}`, fmt(quarterOfPlan(d, k))));
    set('plan', fmt(planTotal(d)));
    const bad = d.items.filter(it => !itemPlanOk(it)).length;
    set('planStatus', bad ? `<span class="bad">● ${bad} รายการที่แผนการใช้จ่ายรายเดือนไม่เท่ากับวงเงินที่ขอ</span>` : '<span class="ok">● แผนการใช้จ่ายรายเดือนครบตามวงเงินทุกรายการ</span>');
  }
  const now = docTotal(d), was = docTotal(D.base), diff = now - was;
  set('grand', fmt(now));
  set('grandWas', Math.round(diff) ? `(เดิม ${fmt(was)} · ${diff > 0 ? '+' : '−'}${fmt(Math.abs(diff))})` : '');
  set('footWas', Math.round(diff) ? `เดิม ${fmt(was)} · <b class="${diff > 0 ? 'bad' : 'ok'}">${diff > 0 ? '+' : '−'}${fmt(Math.abs(diff))}</b>` : 'ยอดเท่าเดิม');
  if (D.mode === 'approver') {
    const ch = docChanges(), nn = Object.keys(D.notes).length;
    set('chgCount', `เสนอแก้ไข ${ch.length} รายการ · หมายเหตุ ${nn} รายการ`);
    if (ch.length || nn) { const e = $('#ret-err'); if (e) e.textContent = ''; }
    set('chgList', ch.length || nn ? `<ul class="chg-list">${ch.map(c => `<li><span class="mark"></span><span>${esc(c.label)}: <s class="muted">${dShow(c.from, c.kind)}</s> → <b>${dShow(c.to, c.kind)}</b></span></li>`).join('')}${Object.entries(D.notes).map(([k, t]) => `<li><span class="note-ic">✎</span><span>${esc(noteLabel(k))}: ${esc(t)}</span></li>`).join('')}</ul>`
      : '<div class="muted small">ยังไม่มีรายการเสนอแก้ไขหรือหมายเหตุ</div>');
  } else {
    const cs = (D.sug && D.sug.changes) || [], done = cs.filter(c => dEq(getPath(d, c.path), c.to, c.kind)).length;
    set('sugProgress', cs.length ? `ดำเนินการตามข้อเสนอแล้ว <b>${done}/${cs.length}</b> รายการ` : '');
  }
}
function noteLabel(k) {
  const d = S.doc.data, m = k.split('.');
  if (m[0] === 'project') return S.doc.labels[k] || k;
  if (m[0] === 'plan') return `แผนรายเดือน · ${d.items[+m[1]] ? d.items[+m[1]].name : ''}`;
  if (m[0] === 'items') { const it = d.items[+m[1]]; return m[2] === 'subs' ? `${it.name} › ${it.subs[+m[3]].name}` : it.name; }
  if (m[0] === 'cats') { const c = d.cats[+m[1]], row = c.rows[+m[3]]; return `${c.no}.${+m[3] + 1} ${row.name}`; }
  return k;
}

function onDocInput(ev) {
  const el = ev.target, D = S.doc; if (!D) return;
  if (el.dataset.note != null) {
    const v = el.value.trim(); if (v) D.notes[el.dataset.note] = el.value; else delete D.notes[el.dataset.note];
    docRefresh(); return;
  }
  const p = el.dataset.dpath; if (!p) return;
  const kind = D.kinds[p];
  let v = el.value;
  if (isNumKind(kind)) v = n(v); else if (kind === 'date') v = isoToBe(v);
  setPath(D.data, p, v);
  docRefresh();
  if (D.mode === 'requester') markDirty();
}
document.addEventListener('input', onDocInput);

async function renderSandbox(id) {
  const r = await GET('/requests/' + id);
  if (r.status !== 'pending' || isArchived(r)) return go('#/review/' + id);
  normalizeProject(r);
  S.draft = null;
  S.doc = { mode: 'approver', r, data: clone(r.data), base: clone(r.data), notes: {}, labels: {}, kinds: {} };
  $('#app').innerHTML = `<div class="page">
    <a class="back" href="#/review/${id}">← กลับสู่หน้าพิจารณา</a>
    <div class="head"><div><div class="row"><span class="chip returned">ข้อเสนอแก้ไข</span><span class="muted">${r.number} · ${FORM[r.formType]} · โดย ${esc(r.createdByName)}</span></div><h1 style="margin-top:6px">${esc(r.title)}</h1></div></div>
    <div id="doc">${docBody()}</div>
    <div class="card card-pad" id="ret-card"><div class="row"><h2>สรุปข้อเสนอแก้ไข</h2><span class="spacer"></span><span class="muted" data-dcalc="chgCount"></span></div>
      <div data-dcalc="chgList" style="margin-top:10px"></div>
      <span class="ferr" id="ret-err"></span>
    </div>
  </div><div class="footbar"><div><div class="small muted">วงเงินรวมตามข้อเสนอ</div><div class="total"><span data-dcalc="grand"></span></div><div class="small muted" data-dcalc="footWas"></div></div><div class="spacer"></div>
    <button class="btn" data-action="reset-sandbox">ยกเลิกการแก้ไขทั้งหมด</button><a class="btn" href="#/review/${id}">ยกเลิก</a><button class="btn danger" data-action="confirm-return">ยืนยันตีกลับ</button></div>`;
  docRefresh();
}

async function renderFix(id) {
  const r = await GET('/requests/' + id);
  if (r.status !== 'returned' || isArchived(r)) return go('#/req/' + id);
  normalizeProject(r);
  S.draft = r; S.errors = {};
  const sug = fixKinds(r.lastReturn && r.lastReturn.suggestion);
  S.doc = { mode: 'requester', r, data: r.data, base: clone(r.data), sug, notes: (sug && sug.notes) || {}, labels: {}, kinds: {} };
  const nc = sug ? sug.changes.length : 0, nn = sug ? Object.keys(sug.notes || {}).length : 0;
  $('#app').innerHTML = `<div class="page">
    <a class="back" href="#/req/${id}">← กลับสู่หน้ารายละเอียด</a>
    <div class="head"><div><div class="row">${chip(r.status)}<span class="muted">${r.number} · ${FORM[r.formType]}</span></div><h1 style="margin-top:6px">แก้ไขตามข้อเสนอของผู้อนุมัติ</h1><div class="sub">${esc(r.title)} · <span id="savestate">บันทึกฉบับร่างล่าสุด ${thDate(r.updatedAt)}</span></div></div></div>
    <div class="banner red"><div style="flex:1"><b>ตีกลับ</b> โดย ${esc(r.lastReturn.by)} · ${thDate(r.lastReturn.at)}${r.lastReturn.reason ? `<br>เหตุผล: ${esc(r.lastReturn.reason)}` : ''}
      ${sug ? `<div class="small" style="margin-top:6px">ผู้อนุมัติเสนอแก้ไข ${nc} รายการ และหมายเหตุ ${nn} รายการ · <span data-dcalc="sugProgress"></span></div>` : ''}</div>
      ${nc ? '<button class="btn primary" data-action="apply-all-sug">ปรับตามข้อเสนอทั้งหมด</button>' : ''}</div>
    <div id="doc">${docBody()}</div>
    ${signers(r)}
    ${confirmCard(r)}
  </div><div class="footbar"><div><div class="small muted">วงเงินที่ขอรวม</div><div class="total"><span data-dcalc="grand"></span></div><div class="small muted" data-dcalc="footWas"></div></div><div class="spacer"></div>
    <button class="btn" data-action="save">บันทึกฉบับร่าง</button><button class="btn primary" data-action="submit">เสนอ${unitOf(r.unitId).approverTitle}พิจารณาอีกครั้ง →</button></div>`;
  docRefresh();
}

// ------------------------------------------------------------------ events
const ACTIONS = {
  login: el => { S.user = userOf(el.dataset.id); store.set('br-user', S.user.id); S.filters = { q: '', type: '', status: '', year: '' }; go('#/home'); },
  logout: () => { S.user = null; store.set('br-user', null); go('#/login'); },
  reset: () => openModal(`<div class="mh"><h2>ยืนยันการคืนค่าข้อมูลตัวอย่าง</h2><button class="icon-btn" data-action="close-modal">${X_ICON}</button></div><p>ข้อมูลคำขอทั้งหมดจะถูกลบและคืนค่าเป็นข้อมูลตัวอย่างเริ่มต้น</p><div class="row" style="justify-content:flex-end"><button class="btn danger" data-action="reset-yes">ยืนยันการคืนค่า</button></div>`),
  'reset-yes': async () => { await POST('/reset'); S.meta = null; closeModal(); toast('คืนค่าข้อมูลตัวอย่างเรียบร้อยแล้ว'); render(); },
  overlay: (el, ev) => { if (ev.target === el) closeModal(); },
  'close-modal': () => closeModal(),
  'new-request': () => openNewPopup('project'),
  'change-form': () => openNewPopup(S.draft && S.draft.formType === 'project' ? 'budget' : 'project'),
  'pick-form': el => openNewPopup(el.dataset.k),
  'start-form': async () => { const r = await POST('/requests', { formType: S.newChoice }); closeModal(); toast(`สร้างฉบับร่าง ${r.number} เรียบร้อยแล้ว`); go(`#/req/${r.id}/edit/1`); },
  'copy-open': () => openCopyPopup(),
  'copy-req': async el => { const r = await POST(`/requests/${el.dataset.id}/copy`); closeModal(); toast(`สร้างฉบับร่าง ${r.number} จากคำขอเดิมเรียบร้อยแล้ว`); go(`#/req/${r.id}/edit/1`); },
  kpi: el => { S.filters.status = S.filters.status === el.dataset.st ? '' : el.dataset.st; renderMy(); },
  'clear-filters': () => { S.filters = { q: '', type: '', status: '', year: '' }; renderMy(); },
  'open-req': el => go(el.dataset.st === 'draft' ? `#/req/${el.dataset.id}/edit/1` : `#/req/${el.dataset.id}`),
  'open-history': el => { S.fromHistory = true; go(S.user.role === 'requester' ? `#/req/${el.dataset.id}` : `#/review/${el.dataset.id}`); },
  'open-review': el => go(`#/review/${el.dataset.id}`),
  print: () => window.print(),
  'del-draft': el => openModal(`<div class="mh"><h2>ยืนยันการลบฉบับร่าง</h2><button class="icon-btn" data-action="close-modal" aria-label="ปิด">${X_ICON}</button></div>
    <p>คำขอเลขที่ <b>${esc(el.dataset.no)}</b> ${esc(el.dataset.title)}<br>ข้อมูลทั้งหมดของฉบับร่างนี้จะถูกลบ และไม่สามารถกู้คืนได้</p>
    <div class="row" style="justify-content:flex-end"><button class="btn" data-action="close-modal">ยกเลิก</button><button class="btn danger" data-action="del-draft-yes" data-id="${el.dataset.id}" data-no="${esc(el.dataset.no)}">ยืนยันการลบ</button></div>`),
  'del-draft-yes': async el => {
    clearTimeout(S.saveTimer); S.draft = null;
    await DEL('/requests/' + el.dataset.id); closeModal(); toast(`ลบฉบับร่าง ${el.dataset.no} เรียบร้อยแล้ว`);
    if (location.hash === '#/my') renderMy(); else go('#/my');
  },
  'open-doc': el => go(S.user.role === 'requester' ? `#/req/${el.dataset.id}` : `#/review/${el.dataset.id}`),
  'alert-filter': el => { S.alertFilter = el.dataset.k || ''; $('#bell-pop').innerHTML = alertsCard(S.bellAlerts || []); },
  'bell-toggle': () => { const p = $('#bell-pop'); p.hidden = !p.hidden; if (!p.hidden) p.innerHTML = alertsCard(S.bellAlerts || []); },
  'bell-close': () => closeBell(),
  'unit-toggle': () => { const p = $('#unit-pop'); p.hidden = !p.hidden; closeBell(); if (!p.hidden) { S.unitQ = ''; drawUnitPicker(); $('#unit-q').focus(); } },
  'set-scope': (el, ev) => {
    if (ev && ev.target.closest('.up-pin')) return;
    const id = el.dataset.unit || ''; setScope(id); S.unitQ = '';
    if (location.hash.startsWith('#/unit')) { if (id) go(`#/unit/${id}`); else go('#/home'); } else render();
    window.scrollTo(0, 0);
  },
  'pin-unit': el => { const id = el.dataset.unit, p = getPins(); const i = p.indexOf(id); if (i >= 0) p.splice(i, 1); else p.push(id); store.set(pinKey(), JSON.stringify(p)); drawUnitPicker(); },
  'units-show-all': () => { S.unitsUrgentOnly = false; const c = $('[data-action=units-urgent]'); if (c) c.checked = false; drawUnitsTable(); },
  'units-urgent': el => { S.unitsUrgentOnly = el.checked; drawUnitsTable(); },
  'disburse-open': el => { closeBell(); return openDisburse(el.dataset.id); },
  'close-open': el => { closeBell(); return openClose(el.dataset.id); },
  'wz-next': () => { const e = wizCheck(); if (e) { S.wiz.err = e; $('#wz-err').textContent = e; return; } S.wiz.err = ''; S.wiz.step++; drawWiz(); },
  'wz-back': () => { S.wiz.err = ''; S.wiz.step--; drawWiz(); },
  'wz-full': () => { const W = S.wiz, l = W.lines.find(x => x.key === W.key); W.amount = String(Math.min(l.total - l.used, n(W.r.total) - disbOf(W.r))); drawWiz(); },
  'wz-del-ev': el => { S.wiz.evidence.splice(+el.dataset.i, 1); drawWiz(); },
  'wz-save': async () => {
    const W = S.wiz;
    if (!$('#wz-confirm').checked) { $('#wz-err').textContent = 'กรุณาให้คำรับรองข้อมูลการเบิกจ่ายก่อนบันทึก'; return; }
    try {
      await POST(`/requests/${W.r.id}/disburse`, { itemKey: W.key, amount: n(W.amount), date: W.date, docNo: W.docNo, payee: W.payee, note: W.note, evidence: W.evidence });
      closeModal(); toast(`บันทึกการเบิกจ่าย ${fmt(W.amount)} เข้า${Q_SHORT[qOf(W.date)]}เรียบร้อยแล้ว`); render();
    } catch (e) { $('#wz-err').textContent = e.message; }
  },
  'track-toggle': async el => { const id = el.dataset.id, y = window.scrollY; S.trackOpen = S.trackOpen || {}; S.trackOpen[id] = !S.trackOpen[id]; await renderTracking(); window.scrollTo(0, y); },
  'close-save': async el => {
    const err = $('#cl-err');
    try {
      await POST(`/requests/${el.dataset.id}/close`, { note: $('#cl-note').value });
      closeModal(); toast('ปิดโครงการเรียบร้อยแล้ว'); render();
    } catch (e) { err.textContent = e.message; }
  },
  'go-my': async () => { await saveNow(); go('#/my'); },
  save: async () => { await saveNow(true); },
  prev: async () => { await saveNow(); go(`#/req/${S.draft.id}/edit/${S.step - 1}`); },
  'edit-step': async el => { await saveNow(); go(`#/req/${S.draft.id}/edit/${el.dataset.step}${el.dataset.cat ? '?cat=' + el.dataset.cat : ''}`); },
  next: async () => {
    const r = S.draft;
    if (r.formType === 'project' && S.step === 1) {
      S.errors = validateStep1();
      if (Object.keys(S.errors).length) { renderStep(); toast('กรุณาระบุข้อมูลที่จำเป็นให้ครบถ้วน'); const f = $('.in.err'); if (f) f.focus(); return; }
    }
    if (r.formType === 'project' && S.step === 2) {
      const d = r.data;
      if (!d.items.length) return toast('กรุณาระบุรายการงบประมาณอย่างน้อย 1 รายการ');
      if (d.items.some(i => !i.category)) return toast('มีรายการที่ยังไม่ได้ระบุหมวดงบประมาณ');
      const off = d.items.find(it => !itemPlanOk(it));
      if (off) return toast(`"${off.name}": แผนการใช้จ่ายรายเดือนต้องเท่ากับวงเงินที่ขอ (${fmt(itemTotal(off))})`);
    }
    if (r.formType === 'budget' && S.step === 1 && budgetProblems(r.data).length) {
      const mis = budgetProblems(r.data);
      return toast(mis[0] + (mis.length > 1 ? ` (และอีก ${mis.length - 1} รายการ)` : ''));
    }
    await saveNow(); go(`#/req/${r.id}/edit/${S.step + 1}`);
  },
  submit: async () => {
    const box = $('#confirm');
    if (!box || !box.checked) { toast('กรุณาให้คำรับรองการตรวจสอบข้อมูลก่อนยื่นคำขอ'); box && box.focus(); return; }
    try {
      await saveNow();
      const r = await POST(`/requests/${S.draft.id}/submit`, { confirm: true });
      toast(`ส่ง ${r.number} ให้${unitOf(r.unitId).approverTitle}พิจารณาแล้ว`);
      S.draft = null; go('#/req/' + r.id);
    } catch (e) {
      $('#submit-errors').innerHTML = `<div class="banner red"><div><b>ไม่สามารถยื่นคำขอได้</b><ul class="errors">${e.errors.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></div>`;
      $('#submit-errors').scrollIntoView({ behavior: 'smooth' });
    }
  },
  'add-align': () => { S.draft.data.project.alignments.push(''); renderStep(); markDirty(); },
  'del-align': el => { S.draft.data.project.alignments.splice(+el.dataset.i, 1); renderStep(); markDirty(); },
  'remove-att': el => { S.draft.data.attachments.splice(+el.dataset.i, 1); renderStep(); markDirty(); },
  'add-item': () => {
    const name = $('#new-name').value.trim();
    if (!name) { toast('กรุณาระบุชื่อรายการ'); $('#new-name').focus(); return; }
    const sug = suggestCategory(name);
    const catName = $('#new-cat').value || (sug ? sug.name : '');
    const c = S.meta.projectCategories.find(x => x.name === catName);
    S.draft.data.items.push({ name, category: catName, sub: c ? c.subs[0] : '', equipStatus: '', equipReason: '', procurement: !!(c && c.procurement), subs: [{ name, qty: 1, unit: 'หน่วย', price: 0, detail: '' }], monthly: Array(12).fill(0) });
    renderStep(); markDirty();
  },
  'accept-suggest': el => { $('#new-cat').value = el.dataset.c; },
  'del-item': el => { S.draft.data.items.splice(+el.dataset.i, 1); renderStep(); markDirty(); },
  'add-sub': el => { S.draft.data.items[+el.dataset.i].subs.push({ name: '', qty: 1, unit: 'หน่วย', price: 0, detail: '' }); renderStep(); markDirty(); },
  'del-sub': el => { S.draft.data.items[+el.dataset.i].subs.splice(+el.dataset.k, 1); renderStep(); markDirty(); },
  split12: el => {
    const it = S.draft.data.items[+el.dataset.i], t = itemTotal(it);
    const base = Math.floor(t / 12); it.monthly = Array(12).fill(base); it.monthly[11] = t - base * 11;
    renderStep(); markDirty();
  },
  split4: el => {
    const row = S.draft.data.cats[+el.dataset.c].rows[+el.dataset.r], t = n(row.req);
    const base = Math.floor(t / 4); row.q = [base, base, base, t - base * 3];
    renderStep(); markDirty();
  },
  'add-row': el => { S.draft.data.cats[+el.dataset.c].rows.push({ name: '', a69: 0, u69: 0, req: 0, q: [0, 0, 0, 0], reason: '', added: true }); renderStep(); markDirty(); },
  'del-row': el => { S.draft.data.cats[+el.dataset.c].rows.splice(+el.dataset.r, 1); renderStep(); markDirty(); },
  decide: el => {
    S.review.decision = el.dataset.k;
    $$('#decision .choice').forEach(c => c.classList.toggle('on', c.dataset.k === el.dataset.k));
    const ret = el.dataset.k === 'return';
    $('#note-wrap').style.display = ret ? 'none' : '';
    $('#ret-info').style.display = ret ? '' : 'none';
    $('#decide-btn').textContent = ret ? 'จัดทำข้อเสนอแก้ไข →' : 'ยืนยันการอนุมัติ';
    $('#decide-btn').className = ret ? 'btn danger' : 'btn success';
  },
  quick: el => { const t = $('#note'); t.value = t.value ? t.value + ' · ' + el.dataset.q : el.dataset.q; },
  'note-toggle': el => {
    const k = el.dataset.key, box = $(`[data-notebox="${k}"]`), row = $(`[data-noterow="${k}"]`);
    if (row) row.hidden = false;
    if (box) { box.hidden = false; box.querySelector('textarea').focus(); }
  },
  'undo-field': el => { const p = el.dataset.path; setPath(S.doc.data, p, clone(getPath(S.doc.base, p))); $('#doc').innerHTML = docBody(); docRefresh(); },
  'reset-sandbox': () => { S.doc.data = clone(S.doc.base); S.doc.notes = {}; $('#doc').innerHTML = docBody(); docRefresh(); toast('ยกเลิกการแก้ไขทั้งหมดแล้ว'); },
  'quick-ret': el => { const t = $('#ret-reason'); t.value = t.value ? t.value + ' · ' + el.dataset.q : el.dataset.q; },
  'confirm-return': async () => {
    const changes = docChanges(), D = S.doc;
    if (!changes.length && !Object.keys(D.notes).length) { $('#ret-err').textContent = 'กรุณาระบุข้อเสนอแก้ไขหรือหมายเหตุอย่างน้อย 1 รายการ'; $('#ret-card').scrollIntoView({ behavior: 'smooth' }); return; }
    const reason = '';
    await POST(`/requests/${D.r.id}/return`, { reason, suggestion: { data: D.data, changes, notes: D.notes, totalFrom: docTotal(D.base), totalTo: docTotal(D.data) } });
    toast(`ตีกลับเรียบร้อยแล้ว · เสนอแก้ไข ${changes.length} รายการ · หมายเหตุ ${Object.keys(D.notes).length} รายการ`);
    go('#/inbox');
  },
  'use-sug': el => { const c = sugMap()[el.dataset.path]; setPath(S.doc.data, c.path, clone(c.to)); $('#doc').innerHTML = docBody(); docRefresh(); markDirty(); },
  'apply-all-sug': () => { (S.doc.sug.changes || []).forEach(c => setPath(S.doc.data, c.path, clone(c.to))); $('#doc').innerHTML = docBody(); docRefresh(); markDirty(); toast('ปรับตามข้อเสนอของผู้อนุมัติทั้งหมดแล้ว'); },
  'confirm-decision': async () => {
    const note = $('#note').value.trim();
    try {
      if (S.review.decision === 'return') return go(`#/review/${S.review.id}/return`);
      else {
        await POST(`/requests/${S.review.id}/approve`, { note }); toast('อนุมัติคำขอเรียบร้อยแล้ว');
      }
      go('#/inbox');
    } catch (e) { toast(e.message); }
  }
};

document.addEventListener('click', async ev => {
  const el = ev.target.closest('[data-action]');
  if (!el) return;
  const fn = ACTIONS[el.dataset.action];
  if (!fn) return;
  if (el.tagName === 'A' && !el.getAttribute('href')) ev.preventDefault();
  try { await fn(el, ev); } catch (e) { toast(e.message || 'เกิดข้อผิดพลาด'); }
});

function onEdit(ev) {
  const el = ev.target;
  if (el.id === 'new-name') {
    const sug = suggestCategory(el.value);
    $('#suggest').innerHTML = sug ? `<span class="suggest">หมวดงบประมาณที่เหมาะสม: <b>${sug.name}</b> <button class="btn sm outline" data-action="accept-suggest" data-c="${sug.name}">เลือกหมวดนี้</button></span>` : '';
    return;
  }
  if (el.id === 'att' && ev.type === 'change') {
    for (const f of el.files) S.draft.data.attachments.push(f.name);
    renderStep(); markDirty(); return;
  }
  const path = el.dataset && el.dataset.path;
  if (!path || !S.draft) return;
  let val = el.type === 'checkbox' ? el.checked : el.value;
  if (el.hasAttribute('data-num')) val = n(val);
  if (el.hasAttribute('data-date-be')) { val = isoToBe(val); let h = el.parentElement.querySelector('.hint'); if (!h) { h = document.createElement('span'); h.className = 'hint'; el.parentElement.appendChild(h); } h.textContent = val ? 'วันที่ ' + beDate(val) : 'เลือกวันที่จากปฏิทิน'; }
  setPath(S.draft.data, path, val);
  if (S.errors[path]) { delete S.errors[path]; el.classList.remove('err'); const e = el.parentElement.querySelector('.ferr'); if (e) e.remove(); }
  if (el.hasAttribute('data-rerender') && ev.type === 'change') {
    const m = path.match(/^items\.(\d+)\.category$/);
    if (m) { const it = S.draft.data.items[+m[1]], c = S.meta.projectCategories.find(x => x.name === val); it.sub = c ? c.subs[0] : ''; it.procurement = !!(c && c.procurement); if (!c || !c.askEquipment) it.equipStatus = ''; }
    renderStep();
  } else recalc();
  markDirty();
}
document.addEventListener('input', onEdit);
document.addEventListener('change', ev => { if (ev.target.type === 'checkbox' || ev.target.tagName === 'SELECT' || ev.target.type === 'file' || ev.target.type === 'date') onEdit(ev); });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') closeModal(); });

render();
