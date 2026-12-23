/* Home · รายการคำขอ (Figma 36:2) — also provides the shared request table used by จัดประเภทโครงการ. */
(function (g) {
  const { esc, money, baht, pct } = U;
  const S = () => Store.get();
  const STATUS_LABEL = { pending: 'รออนุมัติ', returned: 'ตีกลับแก้ไข', hold: 'ชะลอ', reduced: 'ปรับลด - รอยืนยัน', approved: 'อนุมัติแล้ว' };
  const catPath = (p) => { const c = Store.cat(p.cat); return 'หมวด: ' + c.name + (p.sub ? ' › ' + p.sub : ''); };

  function quickLinks() {
    const sentUnits = Store.unitRows().filter((u) => u.state !== 'missing').length;
    const openFindings = S().findings.filter((f) => f.status === 'open').length;
    return `<div class="quick">
<a href="#/completeness">ตรวจความครบถ้วนหน่วยงาน<span class="badge">ส่งแล้ว ${sentUnits}/${SEED.UNITS.length}</span></a>
<a href="#/ai">เปรียบเทียบปีก่อน &amp; AI ช่วยตรวจ<span class="badge">${openFindings} ข้อสังเกต</span></a>
<a href="#/classify">จัดประเภทโครงการ<span class="badge">ยังไม่จัด ${Store.unclassified().length}</span></a></div>`;
  }

  function metrics() {
    const t = Store.totals();
    return `<div class="metrics">
<div class="metric g13"><div class="metric-k">กรอบงบประมาณที่จัดสรร (Framework)</div><div class="col g4"><div class="metric-v"><b>${money(t.fw)}</b><span>บาท</span></div><div class="metric-s">วงเงินสูงสุดของวิทยาลัยศิลปะ สื่อ และเทคโนโลยี</div></div>
  <div><a class="btn-soft" data-action="openModal" data-modal="framework">แก้ไขกรอบงบ</a></div></div>
<div class="metric"><div class="metric-k">ยื่นคำขอทั้งหมด (Total Requested)</div><div class="col g4"><div class="metric-v"><b>${money(t.requested)}</b><span>บาท</span></div>
  ${t.over > 0 ? `<div class="metric-s red">เกินกรอบ ${baht(t.over)} (${pct(t.overPct)})</div>` : `<div class="metric-s green b">อยู่ในกรอบ (${pct(t.overPct)})</div>`}</div></div>
<div class="metric"><div class="metric-k">อนุมัติเบื้องต้น (Approved so far)</div><div class="col g4"><div class="metric-v"><b>${money(t.approved)}</b><span>บาท</span></div>
  <div class="prog"><div class="prog-bar"><i style="width:${Math.min(100, t.usedPct)}%"></i></div><span class="metric-s">${pct(t.usedPct)}</span></div></div></div></div>`;
  }

  function banner() {
    const A = Store.actionItems(); if (!A.length) return '';
    const ret = A.filter((p) => p.status === 'returned').length, red = A.filter((p) => p.status === 'reduced').length;
    const parts = []; if (ret) parts.push(`${ret} รายการถูกตีกลับเพื่อแก้ไขเอกสารแนบ`); if (red) parts.push(`${red} รายการรอยืนยันงบที่ถูกปรับลดจำนวน`);
    return `<div class="banner"><div class="col flex1"><div class="banner-t">มี ${A.length} รายการที่ต้องดำเนินการทันที (Action Required)</div><div class="banner-s">${parts.join(' • ')}</div></div>
<a class="btn od" href="#/action">ดูรายการที่ต้องดำเนินการ<img src="assets/arrow-right.svg" alt=""></a></div>`;
  }

  function tabs() {
    const c = Store.counts(); const u = S().ui;
    return `<div class="tabbar">${SEED.TABS.map(([k, l]) => `<button class="${u.tab === k ? 'on' : ''}" data-action="setTab" data-v="${k}"><span>${l}</span><span class="c">${c[k]}</span></button>`).join('')}</div>`;
  }

  function filters(mode) {
    const u = S().ui;
    const units = [['all', 'ทั้งหมด']].concat(Store.unitRows().filter((x) => x.n).map((x) => [x.name, x.name]));
    const unitLabel = 'หน่วยงาน: ' + (u.unit === 'all' ? 'ทั้งหมด' : u.unit);
    const typeOpts = [['all', 'ทั้งหมด'], ['F', SEED.TYPES.F], ['V', SEED.TYPES.V], ['U', 'ยังไม่จัดประเภท']];
    const typeLabel = 'ประเภทค่าใช้จ่าย: ' + typeOpts.find((o) => o[0] === u.type)[1];
    const catLabel = 'หมวดหมู่: ' + (u.cat === 'all' ? 'ทั้งหมด' : u.sub !== 'all' ? u.sub : Store.cat(u.cat).name);
    const urgLabel = 'ความเร่งด่วน: ' + (u.urg === 'all' ? 'ทั้งหมด' : u.urg);
    const pop = u.pop && u.pop.kind === 'cat' && u.pop.mode === 'filter';
    return `<div class="filters"><div class="filters-row">
<div class="search"><img src="assets/search.svg" alt=""><input id="q" data-input="setQ" value="${esc(u.q)}" placeholder="ค้นหาโครงการ / รหัสคำขอ"></div>
${C.selectBox(unitLabel, u.unit, units, 'setUnit')}${C.selectBox(typeLabel, u.type, typeOpts, 'setType')}
<div class="anchor"><button class="select" data-action="toggleCatPop" data-mode="filter"><span>${esc(catLabel)}</span><img src="assets/chevron-down-small.svg" alt=""></button>${pop ? C.catPopup('filter') : ''}</div>
${C.selectBox(urgLabel, u.urg, [['all', 'ทั้งหมด']].concat(SEED.URG.map((x) => [x, x])), 'setUrgFilter', 'g8')}</div>
<p class="filters-note">ตัวกรองความเร่งด่วนอ้างอิงเกณฑ์จาก Module 1 · เมื่อมีหลายร้อยรายการ ใช้ตัวกรองหน่วยงาน/ประเภท/หมวดหมู่ร่วมกัน · ประเภท คงที่/ไม่คงที่ เห็นเฉพาะงานแผน หน่วยงานมองไม่เห็น</p></div>`;
  }

  function bulkBar(mode) {
    const sel = S().selected; if (!sel.length) return '';
    const pop = S().ui.pop && S().ui.pop.kind === 'cat' && S().ui.pop.mode === 'assign';
    return `<div class="bulk"><span class="bulk-t">เลือกแล้ว ${sel.length} รายการ</span><span class="flex1"></span>
<div class="anchor"><button class="btn-sm" data-action="toggleCatPop" data-mode="assign">กำหนดประเภทค่าใช้จ่าย ▾</button>${pop ? C.catPopup('assign') : ''}</div>
<button class="btn-sm fill" data-action="openModal" data-modal="returnM1" data-scope="selected">ส่งกลับ M1 (${sel.length})</button>

<button class="bulk-clear" data-action="clearSel">${mode === 'classify' ? 'ยกเลิกการเลือก' : 'ล้างการเลือก'}</button></div>`;
  }

  function typeCell(p) {
    const label = p.type ? SEED.TYPES[p.type] : 'ยังไม่จัดประเภท';
    const pop = S().ui.pop && S().ui.pop.kind === 'urg' && S().ui.pop.id === p.id;
    return `<div class="cell w112 col g8">
<label class="pill type ${p.type ? '' : 'none'}" style="position:relative"><span>${label} ▾</span><select data-change="setType1" data-id="${p.id}" style="position:absolute;inset:0;opacity:0;cursor:pointer">
${p.type ? '' : '<option value="" selected>ยังไม่จัดประเภท</option>'}<option value="F" ${p.type === 'F' ? 'selected' : ''}>${SEED.TYPES.F}</option><option value="V" ${p.type === 'V' ? 'selected' : ''}>${SEED.TYPES.V}</option></select></label>
${p.typeFromPrior ? '<p class="t12 md slate" style="line-height:17px">✦ จากข้อมูลปีก่อน</p>' : '<p class="t12 md red" style="line-height:17px">ไม่พบข้อมูลปีก่อน</p>'}
<div class="anchor"><button class="pill u-${p.urgency}" data-action="toggleUrgPop" data-id="${p.id}">${p.urgency} ▾</button>${pop ? C.urgPopup(p) : ''}</div></div>`;
  }

  function row(p, mode) {
    const full = mode !== 'classify';
    const on = S().selected.includes(p.id);
    const ap = Store.isApproved(p) && p.approved != null;
    return `<div class="tr ${on ? 'hl' : ''}">
<button class="cb ${on ? 'on' : ''}" style="top:59px" data-action="toggleSel" data-id="${p.id}" aria-label="เลือก">${on ? '✓' : ''}</button>
<div class="cell flex1 col g4"><div class="pname">${esc(p.name)}</div><div class="t12 slate">${esc(catPath(p))} • ${esc(p.unitLabel)}</div><div class="t12 md slate" style="letter-spacing:.22px">${esc(p.code)}</div>
${p.revision ? `<a class="rev-flag" href="#/revised/${p.id}">✎ หน่วยงานแก้ไขแล้ว: ${money(p.revision.before.reduce((t, l) => t + l.total, 0))} → ${money(p.req)}</a>` : ''}
${p.ai ? `<a class="ai-flag" href="#/ai">✦ AI พบ 1 ข้อสังเกต: ${esc(p.ai)}</a>` : ''}</div>
${typeCell(p)}
<div class="cell w88 r b">${money(p.req)}</div>
${full ? `<div class="cell w88 col g4 r">${ap ? `<div class="b">${money(p.approved)}</div>${p.approved < p.req ? `<div class="t12 red" style="letter-spacing:.22px">${money(p.approved - p.req)}</div>` : ''}` : '<div class="slate">—</div>'}</div>
<div class="cell w112 col g4 r">${p.prevReq != null ? `<div>ขอ ${money(p.prevReq)}</div><div class="t12 slate" style="letter-spacing:.22px">ใช้จริง ${money(p.prevActual)} (${pct(p.prevPct)})</div>` : '<div class="slate">—</div>'}</div>` : ''}
<div class="cell w112"><div class="status"><i class="st-${p.status}"></i><span>${STATUS_LABEL[p.status]}</span></div></div>
${full ? `<div class="cell w88 col g4"><div>${esc(p.date)}</div><div class="t12 slate" style="letter-spacing:.22px">${esc(p.time)}</div></div>
<div class="w96 row" style="justify-content:flex-end"><a class="lnk-btn" href="#/detail/${p.id}">ดูรายละเอียด</a></div>` : ''}</div>`;
  }

  function table(list, mode) {
    const u = S().ui; const per = u.perPage; const pages = Math.max(1, Math.ceil(list.length / per)); const page = Math.min(u.page, pages);
    const slice = list.slice((page - 1) * per, page * per);
    const allOn = slice.length && slice.every((p) => S().selected.includes(p.id));
    return `${bulkBar(mode)}<div class="tbl-h"><button class="cb head ${allOn ? 'on' : ''}" data-action="toggleAll" aria-label="เลือกทั้งหมด">${allOn ? '✓' : ''}</button>
<div class="flex1">ชื่อโครงการและหมวดหมู่</div><div class="w112">ลักษณะค่าใช้จ่าย / ระดับความเร่งด่วน</div><div class="w88 r">ยอดที่ขอ (บาท)</div>${mode !== 'classify' ? '<div class="w88 r">ยอดอนุมัติ (บาท)</div><div class="w112 r">งบปีก่อน (ขอ/จริง, บาท)</div>' : ''}<div class="w112">สถานะ</div>${mode !== 'classify' ? '<div class="w88">อัปเดตล่าสุด</div><div class="w96 r">การจัดการ</div>' : ''}</div>
${slice.length ? slice.map((p) => row(p, mode)).join('') : '<div class="empty">ไม่พบรายการตามตัวกรอง</div>'}
<div class="pager"><div class="row g16"><span class="slate">แสดง ${list.length ? (page - 1) * per + 1 : 0}-${(page - 1) * per + slice.length} จาก ${list.length} รายการ</span>
<div class="row g8"><span class="t12 slate">แสดงต่อหน้า:</span>${C.selectBox(per + ' รายการต่อหน้า', per, [[10, '10 รายการต่อหน้า'], [20, '20 รายการต่อหน้า'], [50, '50 รายการต่อหน้า']], 'setPerPage', 'pp')}</div></div>
<div class="row g8"><button class="btn-fill" data-action="goPage" data-v="${page - 1}" ${page <= 1 ? 'disabled' : ''}>ก่อนหน้า</button>
${Array.from({ length: pages }, (_, i) => `<button class="num ${i + 1 === page ? 'on' : ''}" data-action="goPage" data-v="${i + 1}">${i + 1}</button>`).join('')}
<button class="btn-fill" data-action="goPage" data-v="${page + 1}" ${page >= pages ? 'disabled' : ''}>ถัดไป</button></div></div>`;
  }

  function home() {
    return `${C.pageHead('ทะเบียนคำขอ', 'งบประมาณ 2569', 'รายการคำขอ', ['วิทยาลัยศิลปะ สื่อ และเทคโนโลยี (CAMT)', 'งบประมาณ 2569'], '<label class="btn" style="cursor:pointer" title="เลือกไฟล์คำขอที่หน่วยงานอนุมัติแล้วจากระบบขอตั้งงบประมาณ (โมดูล 1) เพื่อเพิ่มเข้ารายการนี้">รับคำขอจากหน่วยงาน<input type="file" accept="application/json,.json" data-change="importM1" hidden></label><button class="btn" data-action="exportSmartOffice" title="ดาวน์โหลดไฟล์ของคำขอที่อนุมัติแล้ว เพื่อนำเข้า Smart Office">ส่งเข้า Smart Office</button><button class="btn" data-action="exportCsv" title="ดาวน์โหลดรายการที่แสดงอยู่เป็นไฟล์ Excel">ดาวน์โหลดรายการ</button>')}
${quickLinks()}${metrics()}${banner()}<div class="card">${tabs()}${filters()}${table(Store.filtered(), 'home')}</div>`;
  }
  g.Pages = Object.assign(g.Pages || {}, { home });
  g.HomeParts = { quickLinks, metrics, banner, tabs, filters, table, catPath, STATUS_LABEL };
})(typeof window !== 'undefined' ? window : globalThis);
