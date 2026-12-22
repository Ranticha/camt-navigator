/* MVP pages: โหมดประชุม (69:2), รออนุมัติ/รอพิจารณา (2119:2), โหมดร่าง (2158:2), รายการร่าง (2176:2 / 2178:*). */
(function (g) {
  const { esc, money, baht, pct, mb } = U;
  const S = () => Store.get();
  const COLORS = ['#E87722', '#1A4D2E', '#D1C4B6', '#8A8F94', '#3E2723'];
  const urgPill = (u) => `<span class="pill u-${u}">${u}</span>`;
  function donut(parts, center, sub) {
    const tot = parts.reduce((a, p) => a + p.v, 0) || 1; let a0 = -Math.PI / 2;
    const arcs = parts.map((p) => { const a1 = a0 + p.v / tot * Math.PI * 2; const big = a1 - a0 > Math.PI ? 1 : 0;
      const d = `M ${60 + 50 * Math.cos(a0)} ${60 + 50 * Math.sin(a0)} A 50 50 0 ${big} 1 ${60 + 50 * Math.cos(a1 - 0.0001)} ${60 + 50 * Math.sin(a1 - 0.0001)}`; a0 = a1;
      return p.v ? `<path d="${d}" stroke="${p.c}" stroke-width="16" fill="none"/>` : ''; }).join('');
    return `<svg viewBox="0 0 120 120" width="140" height="140">${arcs}<text x="60" y="58" text-anchor="middle" class="dc">${center}</text><text x="60" y="74" text-anchor="middle" class="ds">${sub}</text></svg>`;
  }
  function header(title, tabKey) {
    const t = Store.totals(); const c = Store.counts(); const tab = tabKey || 'all';
    return `${C.pageHead('การบริหารงบประมาณ', 'งบประมาณ 2569 (เทียบกับปีก่อน 2568)', title + ' <span class="t12 slate">CAMT · ปีปัจจุบัน 2569 เทียบปีก่อน 2568</span>', [], '<button class="btn" data-action="printPage">ส่งออก PDF</button>')}
<div class="mstrip"><span>ยอดอนุมัติรวม ปี 2569: <b>${baht(t.approved)}</b> / กรอบ ${baht(t.fw)} <span class="tagb">รอพิจารณา ${Store.unresolved().length} รายการ</span></span>${t.over > 0 ? `<span class="red t12">คำขอ 2569 ยังเกินกรอบ ${baht(t.over)} ที่ต้องบริหารจัดการ</span>` : ''}</div>
<div class="row g16" style="margin:16px 0"><div class="search" style="width:320px"><img src="assets/search.svg" alt=""><input id="mq" data-input="setQ" value="${esc(S().ui.q)}" placeholder="ค้นหาชื่อโครงการ, รหัสคำขอ, หรือแท็ก..."></div></div>
<div class="tabs2">${[['all', 'ทั้งหมด', c.all], ['open', 'รออนุมัติ / รอพิจารณา', Store.unresolved().length], ['returned', 'ตีกลับแก้ไข', c.returned], ['hold', 'ชะลอ (Hold)', c.hold], ['reduced', 'ปรับลด รอยืนยัน', c.reduced], ['approved', 'อนุมัติแล้ว', c.approved]].map(([k, l, n]) => `<button class="${tab === k ? 'on' : ''}" data-action="setMTab" data-v="${k}">${l} <span>${n}</span></button>`).join('')}</div>
<div class="m4 flat"><div class="metric"><div class="metric-k">กรอบงบประมาณที่จัดสรร (2569)</div><b class="t24">${baht(t.fw)}</b><span class="t12 slate">วงเงินเพดานสูงสุดจากคณะกรรมการวิทยาลัย</span><div><a class="btn-soft" data-action="openModal" data-modal="framework">แก้ไขกรอบงบ</a></div></div>
<div class="metric"><div class="metric-k">ยอดที่ขอทั้งหมด (${t.count} รายการ)</div><b class="t24">${baht(t.requested)}</b><span class="t12 red">เกินกรอบ ${baht(Math.max(0, t.over))} (${pct(t.overPct)})</span></div>
<div class="metric"><div class="metric-k">ยอดอนุมัติแล้วสะสม (APPROVED SO FAR)</div><b class="t24">${baht(t.approved)}</b><span class="t12 slate">${pct(t.usedPct)} ของกรอบงบ</span><div class="prog-bar g"><i style="width:${Math.min(100, t.usedPct)}%"></i></div></div>
<div class="metric"><div class="metric-k">ยอดที่ต้องตัดเพื่อไม่ให้เกินกรอบ</div><b class="t24">${baht(Math.max(0, t.over))}</b><span class="t12 slate">ตัดแล้ว ${baht(t.cutSoFar)} · เหลือ ${baht(t.needCut)}</span></div></div>`;
  }
  function list(mode) {
    const u = S().ui; const P = S().projects.filter((p) => (u.urg === 'all' || p.urgency === u.urg) && (u.unit === 'all' || p.unit === u.unit) && (!u.q || (p.name + p.code).toLowerCase().includes(u.q.toLowerCase())));
    const dcat = mode === 'draft' ? (u.dcat || (window.__route && window.__route.cat) || 'all') : 'all';
    const base = P.filter((p) => p.status !== 'approved');
    const L = base.filter((p) => dcat === 'all' || (dcat === 'U' ? !p.type : p.cat === dcat));
    const per = 8, pages = Math.max(1, Math.ceil(L.length / per)), page = Math.min(u.mpage || 1, pages); const slice = L.slice((page - 1) * per, page * per);
    const sel = (u.msel || []); const allOn = slice.length && slice.every((p) => sel.includes(p.id));
    const amt = (p) => mode === 'draft' ? (S().draft.hold.includes(p.id) ? 0 : p.draftAmt != null ? p.draftAmt : p.approved != null ? p.approved : Math.round(p.req * (1 + (S().draft.pct[p.cat] || 0) / 100))) : (p.approved != null ? p.approved : p.draftAmt != null ? p.draftAmt : p.req);
    return `<div class="card"><div class="ch"><div class="row g16"><a class="btn" href="${mode === 'draft' ? '#/draft' : '#/meeting'}">← กลับภาพรวม</a><div class="col"><b class="t20">รายการรออนุมัติ / รอพิจารณา (${L.length} รายการ)</b><span class="t12 slate">${mode === 'draft' ? 'ตัวเลขตุ๊กตา — ปรับรายรายการเป็น % หรือบาทได้ ไม่แก้ข้อมูลจริงจนกว่าจะส่งเข้าประชุม' : 'ผู้ตรวจสอบปรับยอดแล้ว — ผู้บริหารพิจารณาอนุมัติ ตีกลับ หรือระงับรายการ'}</span></div></div>
<div class="row g8">${C.selectBox('ความเร่งด่วน: ' + (u.urg === 'all' ? 'ทั้งหมด' : u.urg), u.urg, [['all', 'ทั้งหมด']].concat(SEED.URG.map((x) => [x, x])), 'setUrgFilter')}${C.selectBox('หน่วยงาน: ' + (u.unit === 'all' ? 'ทั้งหมด' : u.unit), u.unit, [['all', 'ทั้งหมด']].concat(Store.unitRows().filter((x) => x.n).map((x) => [x.name, x.name])), 'setUnit')}</div></div>
${mode === 'draft' ? `<div class="row g8 wrap" style="padding:12px 24px"><span class="t12 slate">หมวด:</span>${[['all', 'ทั้งหมด', base.length]].concat(SEED.CATS.map((c) => [c.id, c.id + '. ' + c.name, base.filter((p) => p.cat === c.id).length]), [['U', 'ยังไม่จัดประเภท', base.filter((p) => !p.type).length]]).map(([k, l, n]) => `<button class="chip2 ${dcat === k ? 'on' : ''} ${k === 'U' ? 'redc' : ''}" data-action="setDCat" data-v="${k}">${esc(l)} <span>${n}</span></button>`).join('')}</div>` : ''}
${sel.length ? `<div class="bulk"><span class="bulk-t">เลือกแล้ว ${sel.length} รายการ</span><span class="flex1"></span>${mode === 'draft' ? `<button class="btn-sm" data-action="draftHoldSel">ชะลอ (ตุ๊กตา)</button><button class="btn-sm" data-action="draftPctSel">ปรับ −10% ที่เลือก</button><button class="btn-sm fill" data-action="draftAddSel">เพิ่มเข้าชุดร่าง (${sel.length})</button>` : `<button class="btn-sm" data-action="meetSet" data-v="hold">ระงับ (Hold)</button><button class="btn-sm" data-action="meetReturn">ตีกลับแก้ไข</button><button class="btn-sm fill" data-action="meetSet" data-v="approved">อนุมัติที่เลือก (${sel.length})</button>`}</div>` : ''}
<div class="tbl-h"><button class="cb head ${allOn ? 'on' : ''}" data-action="mToggleAll" data-ids="${slice.map((p) => p.id).join(',')}">${allOn ? '✓' : ''}</button><div class="w160" style="width:190px">หน่วยงาน / โครงการ</div><div class="flex1">เหตุผลความจำเป็น</div><div class="w88 r">ยอดขอ (บาท)</div><div class="w112 r">${mode === 'draft' ? 'ยอดตุ๊กตา (บาท)' : 'ยอดหลังปรับ (บาท)'}</div><div class="w112">ความเร่งด่วน</div><div class="w88"></div></div>
${slice.map((p) => { const on = sel.includes(p.id); const a = amt(p); return `<div class="tr ${on ? 'hl' : ''}" style="align-items:center;padding:12px 24px"><button class="cb ${on ? 'on' : ''}" style="top:50%;transform:translateY(-50%)" data-action="mToggle" data-id="${p.id}">${on ? '✓' : ''}</button>
<div class="col" style="width:190px"><b>${esc(p.name)}</b><span class="t12 slate">${esc(p.unitShort || p.unit)}</span>${mode === 'draft' ? `<span class="t12 ${p.type ? 'orange-d' : 'red'}">${p.type ? 'หมวด ' + p.cat + ' · ' + esc(Store.cat(p.cat).name) : 'ยังไม่จัดประเภท'}</span>` : ''}</div>
<div class="flex1 slate">${esc(p.why || '—')}</div><div class="w88 r slate">${money(p.req)}</div><div class="w112 r b ${a !== p.req ? 'orange-d' : ''}">${money(a)}</div><div class="w112">${urgPill(p.urgency)}</div><a class="w88 lnk" href="#/detail/${p.id}">ดูรายละเอียด</a></div>`; }).join('') || '<div class="empty">ไม่มีรายการ</div>'}
<div class="pager"><span class="slate">แสดง ${L.length ? (page - 1) * per + 1 : 0}-${(page - 1) * per + slice.length} จาก ${L.length} รายการ</span><div class="row g8"><button class="btn" data-action="mPage" data-v="${page - 1}" ${page <= 1 ? 'disabled' : ''}>ก่อนหน้า</button>${Array.from({ length: pages }, (_, i) => `<button class="num ${i + 1 === page ? 'on' : ''}" data-action="mPage" data-v="${i + 1}">${i + 1}</button>`).join('')}<button class="btn" data-action="mPage" data-v="${page + 1}" ${page >= pages ? 'disabled' : ''}>ถัดไป</button></div></div></div>`;
  }

  function meeting(route) {
    if (route && route.name === 'pending') return header('โหมดประชุม: นำเสนอผู้บริหาร (Executive Review)', 'open') + list('meeting');
    const P = S().projects; const c = Store.counts(); const done = c.approved + c.hold; const CT = Store.catTotals(); const t = Store.totals(); const fv = Store.fixedVariable(); const view = S().ui.mview || 'cat';
    let groups;
    if (view === 'unit') groups = Store.unitRows().filter((u) => u.n).map((u) => { const L = P.filter((p) => p.unit === u.name); return { name: u.name, bars: [['ขอ 2568', u.prev || 0, 'b1'], ['ขอ 2569', Store.sum(L, (p) => p.req), 'b3'], ['อนุมัติแล้ว 2569', Store.sum(L.filter(Store.isApproved), (p) => p.approved || 0), 'b4']] }; });
    else if (view === 'type') groups = [['F', SEED.TYPES.F], ['V', SEED.TYPES.V], [null, 'ยังไม่จัดประเภท']].map(([k, n]) => { const L = P.filter((p) => (p.type || null) === k); return { name: n, bars: [['ขอ 2569', Store.sum(L, (p) => p.req), 'b3'], ['อนุมัติแล้ว 2569', Store.sum(L.filter(Store.isApproved), (p) => p.approved || 0), 'b4']] }; });
    else if (view === 'year') groups = [{ name: 'ภาพรวมทุกหมวด', bars: [['ขอ 2568', Store.sum(SEED.CATS, (c2) => c2.r68), 'b1'], ['ใช้จริง 2568', Store.sum(SEED.CATS, (c2) => c2.a68), 'b2'], ['ขอ 2569', t.requested, 'b3'], ['อนุมัติแล้ว 2569', t.approved, 'b4']] }];
    else groups = CT.map((x) => ({ name: x.c.id + '. ' + x.c.name, note: x.c.a68 ? ((x.req - x.c.a68) / x.c.a68 * 100) : 0, bars: [['ขอ 2568', x.c.r68, 'b1'], ['ใช้จริง 2568', x.c.a68, 'b2'], ['ขอ 2569', x.req, 'b3'], ['อนุมัติแล้ว 2569', x.ap, 'b4']] }));
    const mx = Math.max(...groups.flatMap((g2) => g2.bars.map((b) => b[1])), 1);
    return `${header('โหมดประชุม: นำเสนอผู้บริหาร (Executive Review)')}
<div class="card2 pad20 col g12" style="margin:16px 0"><b class="t16">ผลสุดท้ายของคำขอ — ต้องสรุปให้ครบก่อนจบโมดูล 2</b><span class="t12 slate">ทุกคำขอต้องจบที่ อนุมัติ หรือ ชะลอ · รายการ "ปรับงบ" ต้องเคลียร์ได้เป็นอนุมัติหรือชะลอก่อนส่งต่อโมดูล 3</span>
<div class="fin"><div class="f1"><b>${c.approved}</b>อนุมัติ</div><div class="f2"><b>${c.hold}</b>ชะลอ (Hold)</div><div class="f3"><b>${c.reduced}</b>ปรับงบ (รอเคลียร์)</div><div class="f4"><b>${P.length - done - c.reduced}</b>ยังไม่สรุป</div></div>
<span class="t12 red">สรุปแล้ว ${done}/${P.length} รายการ · ${done === P.length ? 'ปิดโมดูล 2 ได้' : 'ยังปิดโมดูล 2 ไม่ได้'}</span></div>
<div class="row between" style="margin-bottom:16px"><div class="row g8"><span class="t12 slate">มุมมอง:</span><div class="seg" style="width:auto">${[['cat', 'ตามหมวดหมู่'], ['unit', 'ตามหน่วยงาน'], ['type', 'ตามประเภทค่าใช้จ่าย'], ['year', 'ตามปีงบประมาณ']].map(([k, l]) => `<button class="${view === k ? 'on' : ''}" data-action="setMView" data-v="${k}">${l}</button>`).join('')}</div></div></div>
<div class="mgrid"><div class="card2 pad20 col g16 minw0"><div><b class="t16">คำขอแยกตาม${{ cat: 'หมวดหมู่', unit: 'หน่วยงาน', type: 'ประเภทค่าใช้จ่าย', year: 'ปีงบประมาณ' }[view]}</b><p class="t12 slate"><i class="lg2 b1"></i> ขอ 2568 <i class="lg2 b2"></i> ใช้จริง 2568 <i class="lg2 b3"></i> ขอ 2569 <i class="lg2 b4"></i> อนุมัติแล้ว 2569</p></div>
${groups.map((g2) => `<div class="col g4"><div class="row between"><b>${esc(g2.name)}</b>${g2.note ? `<span class="t12 ${g2.note > 0 ? 'red' : 'green'}">${g2.note > 0 ? '+' : ''}${g2.note.toFixed(2)}% (ขอ 2569 เทียบ ใช้จริง 2568)</span>` : ''}</div>
${g2.bars.map((b) => `<div class="bar"><span class="t12 slate">${b[0]}</span><div class="bt"><i class="${b[2]}" style="width:${b[1] / mx * 100}%"></i></div><span class="t12 r">${money(b[1])}</span></div>`).join('')}</div>`).join('')}</div>
<div class="col g16"><div class="card2 pad20 col g12"><b class="t16">สัดส่วนยอดที่ขอตามหมวด (2569)</b><div class="center">${donut(CT.map((x, i) => ({ v: x.req, c: COLORS[i] })), (t.requested / 1e6).toFixed(2) + ' ล้านบาท', '100.00% (' + P.length + ' รายการ)')}</div>
${CT.map((x, i) => `<div class="row between t12"><span class="row g8"><i class="sq" style="background:${COLORS[i]}"></i>${x.c.id}. ${esc(x.c.name)}</span><span>${pct(x.req / t.requested * 100)} (${(x.req / 1e6).toFixed(2)} ล้านบาท)</span></div>`).join('')}</div>
<div class="card2 pad20 col g8"><b class="t16">Fixed Cost vs Variable Cost</b><span class="t12 slate">คำนวณจากรายการที่จัดประเภทแล้ว (ยังไม่จัด ${baht(fv.unclassified)})</span><div class="row g16">${donut([{ v: fv.F, c: '#E87722' }, { v: fv.V, c: '#1A4D2E' }], pct(fv.fPct), '')}<div class="col g4 t12"><span>● Fixed Cost: ${pct(fv.fPct)}</span><span>● Variable: ${pct(fv.vPct)}</span></div></div><div class="row between t12 slate"><span>Fixed Cost: ${money(fv.F)}</span><span>Variable: ${money(fv.V)}</span></div></div>
<div class="card2 pad20 col g8"><div class="row between"><b class="t16">สถานะการพิจารณา (Review Status)</b><span class="t12 slate">รวม ${P.length} รายการ</span></div><div class="row between">${[['pending', 'รอพิจารณา'], ['hold', 'ชะลอ'], ['returned', 'ตีกลับ'], ['reduced', 'ปรับลด'], ['approved', 'อนุมัติ']].map(([k, l]) => `<div class="col"><b class="t20">${c[k]}</b><span class="t12 slate">${l}</span></div>`).join('')}</div></div></div></div>
<div class="card2 pad20 col g8" style="margin-top:16px"><div class="row between"><b class="t16">คำขอ 2569 เทียบกรอบงบ</b><span class="t12 red">${t.over > 0 ? 'เกิน ' + mb(t.over) : ''}</span></div><div class="fwbar"><i style="width:${Math.min(100, t.fw / t.requested * 100)}%"></i></div>
<div class="row between t12"><span class="slate">ในกรอบ ${mb(Math.min(t.fw, t.requested))} (${pct(Math.min(t.fw, t.requested) / t.requested * 100)})</span><span class="red">${t.over > 0 ? `เกินกรอบ ${mb(t.over)} (${pct(t.over / t.requested * 100)})` : ''}</span></div></div>`;
  }
  const pending = (route) => meeting(route);

  function draftNumbers(d) {
    const CT = Store.catTotals(); const held = Store.sum(S().projects.filter((p) => (d.hold || []).includes(p.id)), (p) => p.req);
    const rows = CT.map((x) => { const pc = (d.pct || {})[x.c.id] || 0; const heldC = Store.sum(S().projects.filter((p) => p.cat === x.c.id && (d.hold || []).includes(p.id)), (p) => p.req); return { x, pc, nw: (x.req - heldC) * (1 + pc / 100) }; });
    return { rows, tot: rows.reduce((a, r) => a + r.nw, 0), held };
  }
  function draft() {
    const D = S().draft; const { rows, tot } = draftNumbers(D); const t = Store.totals(); const over = tot - t.fw;
    return `${header('โหมดร่าง (Draft): เตรียมตัวเลขก่อนประชุม')}
<div class="card2 pad24 col g16" style="margin-top:16px"><div class="row between"><div class="col"><b class="t20">โหมดร่าง: จำลองการปรับงบ (Load-out)</b><span class="t12 slate">ตัวเลขตุ๊กตาสำหรับเตรียมประชุม ปรับเป็นบาทหรือ % แล้วภาพรวมเปลี่ยนทันที — ไม่แก้ข้อมูลจริงจนกว่าจะส่งเข้าประชุม</span></div>
<div class="row g8"><button class="btn" data-action="draftReset">รีเซ็ต</button><a class="btn od" href="#/draft/list" data-action="setDCatNav" data-v="all">ส่งกลับแก้ไข / พิจารณาใหม่</a><button class="btn-sm fill" data-action="draftUse">ใช้แผนจำลองนี้ในการนำเสนอ</button></div></div>
<div class="dgrid2"><div><div class="drow h"><span class="flex1">หมวดหมู่</span><span class="w64 r">ขอ (ล้านบาท)</span><span class="w160 center">ปรับ</span><span class="w88 r">ใหม่ (ล้านบาท)</span><span class="w64 r">สัดส่วน</span></div>
${rows.map((r, i) => `<div class="drow"><a class="flex1 row g8" href="#/draft/list/${r.x.c.id}" data-action="setDCatNav" data-v="${r.x.c.id}"><i class="sq r" style="background:${COLORS[i]}"></i>${r.x.c.id}. ${esc(r.x.c.name)}</a><span class="w64 r slate">${(r.x.req / 1e6).toFixed(2)}</span>
<span class="w160 row g8 center"><button class="stp" data-action="draftPct" data-cat="${r.x.c.id}" data-v="-5">−</button><span class="adjv ${r.pc ? 'on' : ''}">${r.pc > 0 ? '+' : ''}${pct(r.pc)}</span><button class="stp" data-action="draftPct" data-cat="${r.x.c.id}" data-v="5">+</button></span>
<b class="w88 r ${r.pc ? 'orange-d' : ''}">${(r.nw / 1e6).toFixed(2)}</b><span class="w64 r slate">${pct(r.nw / (tot || 1) * 100)}</span></div>`).join('')}</div>
<div class="col g8"><div class="center">${donut(rows.map((r, i) => ({ v: r.nw, c: COLORS[i] })), (tot / 1e6).toFixed(2) + ' ล้านบาท', 'หลังปรับ')}</div>
<div class="row between t12"><span class="slate">ยอดขอเดิม</span><b>${mb(t.requested)}</b></div><div class="row between t12"><span class="slate">ยอดหลังปรับ</span><b class="orange-d">${mb(tot)}</b></div><div class="row between t12"><span class="slate">กรอบงบประมาณ</span><b>${mb(t.fw)}</b></div><div class="row between t12"><span class="slate">${over > 0 ? 'ยังเกินกรอบ' : 'อยู่ในกรอบ เหลือ'}</span><b class="${over > 0 ? 'red' : 'green'}">${mb(Math.abs(over))}</b></div></div></div></div>
<div class="card2 pad24 col g12" style="margin-top:16px"><div class="row between"><b class="t20">ชุดร่างที่บันทึกไว้เปรียบเทียบ (Draft sets)</b><button class="btn od" data-action="draftSave">+ สร้างชุดร่างใหม่</button></div><span class="t12 slate">ร่างทุกชุดเป็นตัวเลขตุ๊กตา ไม่แก้ข้อมูลจริง — เลือกชุดที่ดีที่สุดไปใช้ในโหมดประชุม</span>
<div class="tbl-h"><div class="flex1">ชุดร่าง</div><div class="w160">ยอดหลังปรับ (ล้านบาท)</div><div class="flex1">ผลเทียบกรอบ ${mb(t.fw)}</div><div style="width:220px"></div></div>
${D.sets.map((s2) => { const n = draftNumbers(s2).tot; const o = n - t.fw; return `<div class="tr" style="align-items:center;padding:12px 16px"><div class="flex1">${esc(s2.name)}</div><div class="w160">${(n / 1e6).toFixed(2)}</div><div class="flex1 ${o > 0 ? 'red' : 'green'}">${o > 0 ? 'เกินกรอบ ' + mb(o) : 'อยู่ในกรอบ เหลือ ' + mb(-o)}</div>
<div class="row g8" style="width:220px;justify-content:flex-end"><button class="btn-sm" data-action="draftOpen" data-id="${s2.id}">เปิดแก้ไข</button><button class="btn-sm ${D.used === s2.id ? 'fill' : 'or'}" data-action="draftUseSet" data-id="${s2.id}">${D.used === s2.id ? '✓ ใช้ในโหมดประชุม' : 'ใช้ในโหมดประชุม'}</button></div></div>`; }).join('')}</div>`;
  }
  function draftList(route) { return header('โหมดร่าง: เตรียมตัวเลขก่อนประชุม', 'open') + '<div style="height:16px"></div>' + list('draft'); }
  g.Pages = Object.assign(g.Pages || {}, { meeting, pending, draft, draftList });
})(typeof window !== 'undefined' ? window : globalThis);
