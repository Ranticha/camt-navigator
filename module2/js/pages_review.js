/* MVP pages: ต้องดำเนินการ (36:534), การแจ้งเตือน (81:953), ตรวจความครบถ้วน (2120:2), AI ช่วยตรวจ (2120:511). */
(function (g) {
  const { esc, money, baht, pct } = U;
  const S = () => Store.get();
  const urgPill = (u) => `<span class="pill u-${u}">${u}</span>`;

  function action() {
    const A = Store.actionItems(); const tab = S().ui.actTab || 'all';
    const list = A.filter((p) => tab === 'all' || p.status === tab);
    const card = (p) => { const red = p.status === 'reduced'; const cut = (p.approved || 0) - p.req;
      return `<div class="card2 act"><div class="flex1 col g8"><div class="row g12 t12"><span class="${red ? 'orange-d' : 'red'}">● ${red ? 'รอยืนยันการปรับลดงบประมาณ' : 'ถูกตีกลับให้แก้ไขเอกสาร'}</span><span class="slate">${esc(Store.cat(p.cat).name)}${p.sub ? ' › ' + esc(p.sub) : ''}</span>${urgPill(p.urgency)}</div>
<b class="t16">${esc(p.name)}</b><span class="slate">หน่วยงานผู้ขอ: ${esc(p.unitLabel)}</span>
<blockquote class="quote">${esc(red ? (Details.get(p).committee || {}).note || 'ปรับลดตามมติที่ประชุม' : p.returnMsg || 'กรุณาแนบใบเสนอราคาและเอกสารให้ครบถ้วนตามระเบียบพัสดุ')}</blockquote></div>
<div class="act-r col g8"><span class="t12 b slate">${red ? 'การเปลี่ยนแปลงงบประมาณ' : 'สถานะงบประมาณที่ขอรับจัดสรร'}</span><div class="row between"><span class="slate">ยอดเดิมที่เสนอ:</span><span>${baht(p.req)}</span></div>
${red ? `<div class="row between"><span class="slate">ส่วนต่างปรับลด:</span><b>${money(cut)} บาท (${pct(cut / p.req * 100)})</b></div>` : ''}
<div class="row between"><span class="t12 b slate">${red ? 'ยอดอนุมัติใหม่:' : 'งบประมาณที่เสนอ:'}</span><b class="t20">${baht(red ? p.approved : p.req)}</b></div>
<a class="mbtn ${red ? 'fill' : ''} center" href="${red ? '#/reduced/' + p.id : '#/detail/' + p.id}">ดูรายละเอียดโครงการ</a></div></div>`; };
    return `${C.pageHead('รายการคำขอ', 'รายการที่ต้องดำเนินการ (Action Required)', `รายการที่ต้องดำเนินการทันที <span class="t14 slate">${A.length} งานเร่งด่วน</span>`, ['โครงการที่ต้องส่งคำตอบรับหรือแก้ไขเอกสารเร่งด่วนตามรอบพิจารณางบประมาณ 2569'], '<a class="btn" href="#/home">← กลับไปรายการคำขอ</a>')}
<div class="tabs2">${[['all', 'ทั้งหมดที่ต้องดำเนินการ', A.length], ['reduced', 'รอยืนยันการปรับลด', A.filter((p) => p.status === 'reduced').length], ['returned', 'ตีกลับให้แก้ไข', A.filter((p) => p.status === 'returned').length]].map(([k, l, n]) => `<button class="${tab === k ? 'on' : ''}" data-action="setActTab" data-v="${k}">${l} <span>${n}</span></button>`).join('')}</div>
<div class="col g16">${list.length ? list.map(card).join('') : '<div class="empty">ไม่มีรายการที่ต้องดำเนินการ</div>'}</div>
<a class="lnk sb" href="#/home" style="display:inline-block;margin-top:24px">← คำขอทั้งหมด (Back to Requests)</a>`;
  }

  const NOTIFS = [
    ['today', 'p1', 'รอดำเนินการด่วน', 'โครงการ Computer Lab Upgrade ปรับลดเรียบร้อยรอพิจารณา', '15 นาทีที่แล้ว', 'reduced'],
    ['today', 'p1', 'ส่งต่อโมดูล 3 สำเร็จ', 'โครงการ Computer Lab Upgrade ปรับลดเรียบร้อยรอพิจารณา', 'เมื่อสักครู่', 'approved'],
    ['new', 'p3', 'ส่งเอกสารแก้ไขกลับมาแล้ว (Resubmitted)', 'โครงการ Research Seminar Series แก้ไขเอกสารเสร็จสิ้น', '45 นาทีที่แล้ว', 'detail'],
    ['new', 'p13', 'หน่วยงานยืนยันตอบรับยอดปรับลดแล้ว', 'โครงการ Digital Media Lab ปรับลดเรียบร้อยรอพิจารณา', '2 ชั่วโมงที่แล้ว', 'detail'],
    ['new', 'p13', 'หน่วยงานยืนยันตอบรับยอดปรับลดแล้ว', 'โครงการ Digital Media Lab ยืนยันตอบรับวงเงินเรียบร้อย', '2 ชั่วโมงที่แล้ว', 'detail'],
    ['week', 'p2', 'ส่งคำขอใหม่รอพิจารณา', 'โครงการ Teaching Materials 2026 ส่งคำขอจัดสรรงบประมาณ', '11 ต.ค. 2569, 14:15 น.', 'detail'],
  ];
  function notifications() {
    const read = S().notifRead || []; const tab = S().ui.notifTab || 'unread';
    const items = NOTIFS.map((n, i) => ({ n, i, unread: !read.includes(i) })).filter((x) => tab === 'all' || x.unread);
    const grp = (k, t) => { const L = items.filter((x) => x.n[0] === k); if (!L.length) return '';
      return `<div class="card2 ngrp"><div class="nh"><b>${t}</b><span>${L.length} รายการ</span></div>${L.map(({ n, i, unread }) => { const p = Store.byId(n[1]);
        return `<a class="nitem ${unread ? 'un' : ''}" data-action="readNotif" data-i="${i}" href="${n[5] === 'reduced' ? '#/reduced/' + p.id : n[5] === 'approved' ? '#/approved/' + p.id : '#/detail/' + p.id}"><i class="dot2"></i><div class="flex1 col g4"><div class="row g8 t12"><span class="tagb">${esc(n[2])}</span><span>${esc(p.code)}</span><span class="slate">${esc(p.unitLabel)}</span></div><b>${esc(n[3])}</b></div><span class="t12 slate">${esc(n[4])}</span><span>›</span></a>`; }).join('')}</div>`; };
    const U2 = Store.unresolved();
    return `${C.pageHead('หน้าแรก', 'การแจ้งเตือนงานพิจารณา', `การแจ้งเตือนสำหรับผู้อนุมัติ <span class="t14 slate">(Approver Inbox) ${NOTIFS.length - read.length} งานรอตรวจ</span>`, ['ติดตามคำขอโครงการใหม่ เอกสารแก้ไขที่ส่งกลับ และผลการตอบรับยอดจัดสรรจากหน่วยงานผู้ขอ CAMT'], '<button class="lnk sb" data-action="readAll">ทำเครื่องหมายอ่านแล้วทั้งหมด</button>')}
<div class="ngrid"><div class="col g16"><div class="tabs2">${[['all', 'ทั้งหมด', NOTIFS.length], ['unread', 'ยังไม่ได้อ่าน', NOTIFS.length - read.length]].map(([k, l, n]) => `<button class="${tab === k ? 'on' : ''}" data-action="setNotifTab" data-v="${k}">${l} <span>${n}</span></button>`).join('')}</div>
${grp('today', 'วันนี้ (TODAY)')}${grp('new', 'งานรอพิจารณาใหม่')}${grp('week', 'สัปดาห์นี้ (THIS WEEK)')}${items.length ? '' : '<div class="empty">อ่านครบทุกรายการแล้ว</div>'}</div>
<div class="card2 pad20 col g12"><b class="t16">คิวงานรอพิจารณา</b><div class="row between"><span class="slate">โครงการใหม่รอตรวจ</span><b>${S().projects.filter((p) => p.isNew && p.status === 'pending').length} โครงการ</b></div>
<div class="row between"><span class="slate">แก้ไขส่งกลับมาตรวจ</span><b>${Store.actionItems().length} โครงการ</b></div><div class="row between"><span class="slate">ยอดรวมรอพิจารณา</span><b>${baht(Store.sum(U2, (p) => p.req))}</b></div>
<span class="t12 slate">ความคืบหน้ารอบที่ 1 (ตรวจแล้ว ${S().projects.length - U2.length} จาก ${S().projects.length})</span><div class="prog-bar"><i style="width:${(S().projects.length - U2.length) / S().projects.length * 100}%"></i></div></div></div>`;
  }

  function completeness() {
    const R = Store.unitRows(); const sent = R.filter((u) => u.state === 'sent'), none = R.filter((u) => u.state === 'none'), miss = R.filter((u) => u.state === 'missing');
    const t = Store.totals(); const f = S().ui.compF || 'all'; const rows = R.filter((u) => f === 'all' || u.state === f);
    const st = { sent: '<span class="b-ok">ส่งแล้ว</span>', missing: '<span class="b-no">ยังไม่ส่ง</span>', none: '<span class="b-na">แจ้งไม่ขอ</span>' };
    return `${C.pageHead('ทะเบียนคำขอ', 'งบประมาณ 2569', 'ตรวจความครบถ้วนของหน่วยงาน', ['สถานะการส่งคำขอของทุกหน่วยงาน', 'งบประมาณ 2569'], '<button class="btn" data-action="exportCsv">ส่งออกรายการ (Export)</button>')}
<div class="m4"><div class="metric"><div class="metric-k">หน่วยงานที่ส่งแล้ว</div><b class="t28">${sent.length + none.length} / ${R.length}</b><span class="t12 orange-d">รอส่งอีก ${miss.length} หน่วยงาน</span><div class="prog-bar"><i style="width:${(sent.length + none.length) / R.length * 100}%"></i></div></div>
<div class="metric"><div class="metric-k">ยังไม่ส่งคำขอ</div><b class="t28">${miss.length} หน่วยงาน</b><span class="t12 red">ครบกำหนดอีก 14 วัน</span></div>
<div class="metric"><div class="metric-k">ยอดรวมที่ขอ (เฉพาะที่ส่งแล้ว)</div><b class="t20">${baht(t.requested)}</b><span class="t12 slate">เทียบกรอบ ${money(t.fw)} บาท</span></div>
<div class="metric"><div class="metric-k">เกินกรอบ</div><b class="t20">${baht(Math.max(0, t.over))}</b><span class="t12 red">${pct(t.overPct)} ของกรอบ · ยังไม่รวมอีก ${miss.length} หน่วย</span></div></div>
${miss.length ? `<div class="banner"><div class="col flex1"><div class="banner-t">ยังส่งไม่ครบ — เหลืออีก ${miss.length} หน่วยงาน</div><div class="banner-s">ยอดรวมจะเปลี่ยนเมื่อส่งครบ: ปัจจุบันขอ ${(t.requested / 1e6).toFixed(2)} ล้านบาท เทียบกรอบ ${(t.fw / 1e6).toFixed(2)} ล้านบาท · นับหน่วยที่แจ้งไม่ขอเป็นส่งครบแล้ว ${none.length} หน่วย</div></div><a class="btn od" href="#/ai">ดูเปรียบเทียบปีก่อน &amp; AI ตรวจ →</a></div>` : ''}
<div class="card"><div class="ch"><b class="t20">สถานะการส่งคำขอรายหน่วยงาน</b><div class="row g8">${C.selectBox('กรอง: ' + { all: 'ทั้งหมด', sent: 'ส่งแล้ว', missing: 'ยังไม่ส่ง', none: 'แจ้งไม่ขอ' }[f], f, [['all', 'ทั้งหมด'], ['sent', 'ส่งแล้ว'], ['missing', 'ยังไม่ส่ง'], ['none', 'แจ้งไม่ขอ']], 'setCompF')}<button class="btn-sm fill" data-action="remindUnits">ส่งเตือนหน่วยที่ยังไม่ส่ง (${miss.length})</button></div></div>
<div class="tbl-h"><div class="flex1">หน่วยงาน</div><div class="w88">สถานะ</div><div class="w64 r">รายการ</div><div class="w112 r">ยอดที่ขอ (บาท)</div><div class="w112 r">ที่ตั้งไว้ / กรอบ (บาท)</div><div class="w112 r">ผลต่าง (บาท)</div><div class="w88 r"></div></div>
${rows.map((u) => { const d = u.req != null ? u.req - u.cap : null; return `<div class="tr ${u.state === 'missing' ? 'miss' : ''}" style="align-items:center;padding:12px 24px"><div class="flex1 b">${esc(u.name)}</div><div class="w88">${st[u.state]}</div><div class="w64 r">${u.state === 'sent' ? u.n : '—'}</div><div class="w112 r">${u.req != null ? money(u.req) : '—'}</div><div class="w112 r slate">${money(u.cap)}</div><div class="w112 r ${d > 0 ? 'red' : 'green'}">${d != null ? (d > 0 ? '+' : '') + money(d) : '—'}</div>
<div class="w88 r">${u.state === 'sent' ? `<button class="lnk" data-action="unitFilter" data-v="${esc(u.name)}">ดูรายการ</button>` : u.state === 'missing' ? `<button class="lnk" data-action="remindUnits" data-v="${esc(u.name)}">ส่งเตือน</button>` : `<button class="lnk" data-action="showReason" data-v="${esc(u.reason || '')}">ดูเหตุผล</button>`}</div></div>`; }).join('')}
<div class="pager"><span class="slate">แสดง ${rows.length} จาก ${R.length} หน่วยงาน · ส่งแล้ว ${sent.length} + แจ้งไม่ขอ ${none.length} · รวมที่ขอ ${baht(t.requested)} จากกรอบ ${baht(t.fw)}</span><a class="btn" href="#/home">← กลับรายการคำขอ</a></div></div>`;
  }

  function ai() {
    const R = Store.unitRows().filter((u) => u.prev); const tot = { p: 0, c: 0, n: 0, u: 0 };
    const rows = R.map((u) => { const P = S().projects.filter((p) => p.unit === u.name); const n = P.filter((p) => p.isNew).length; const urg = P.filter((p) => p.isNew && /เร่งด่วน/.test(p.urgency)).length; const ch = (u.req - u.prev) / u.prev * 100;
      tot.p += u.prev; tot.c += u.req; tot.n += n; tot.u += urg;
      return `<div class="tr" style="align-items:center;padding:12px 16px"><div class="flex1 b">${esc(u.name)}</div><div class="w64 r slate">${(u.prev / 1e6).toFixed(2)}</div><div class="w64 r b">${(u.req / 1e6).toFixed(2)}</div><div class="w88 r"><span class="chg ${ch > 0 ? 'up' : 'dn'}">${ch > 0 ? '▲ +' : '▼ '}${ch.toFixed(2)}%</span></div><div class="w64 r">${n}</div><div class="w64 r orange-d">${urg}</div></div>`; }).join('');
    const NEW = S().projects.filter((p) => p.isNew); const F = S().findings; const groups = [...new Set(F.map((f) => f.group))];
    const t = Store.totals();
    return `${C.pageHead('ทะเบียนคำขอ', 'งบประมาณ 2569', 'เปรียบเทียบปีก่อน &amp; AI ช่วยตรวจ', ['หน่วยงานที่ขอเพิ่ม/ลดจากปี 2568 และรายการใหม่', 'งบประมาณ 2569'], '<button class="btn" data-action="exportCsv">ส่งออกรายการ (Export)</button>')}
<div class="row g8" style="margin-bottom:24px"><a class="btn" href="#/home">← กลับรายการคำขอ</a><a class="btn" href="#/completeness">ตรวจความครบถ้วนหน่วยงาน (${Store.unitRows().filter((u) => u.state !== 'missing').length}/${SEED.UNITS.length})</a></div>
<div class="aigrid"><div class="col g16 minw0"><div class="card"><div class="ch col" style="align-items:flex-start"><b class="t20">ภาพรวมปีนี้เทียบปีก่อน รายหน่วยงาน</b><span class="t12 slate">หน่วยไหนขอเพิ่ม ขอลด จากปี 2568 (หน่วย: ล้านบาท)</span></div>
<div class="tbl-h" style="padding:10px 16px"><div class="flex1">หน่วยงาน</div><div class="w64 r">ปี 2568</div><div class="w64 r">ปี 2569</div><div class="w88 r">เปลี่ยนแปลง</div><div class="w64 r">รายการใหม่</div><div class="w64 r">เร่งด่วน</div></div>${rows}
<div class="tr" style="background:var(--beige);padding:12px 16px"><div class="flex1 b">รวมทั้งหมด (${R.length} หน่วย)</div><div class="w64 r">${(tot.p / 1e6).toFixed(2)}</div><div class="w64 r b">${(tot.c / 1e6).toFixed(2)}</div><div class="w88 r"><span class="chg up">▲ +${((tot.c - tot.p) / tot.p * 100).toFixed(2)}%</span></div><div class="w64 r">${tot.n}</div><div class="w64 r orange-d">${tot.u}</div></div></div>
<div class="card"><div class="ch col" style="align-items:flex-start"><b class="t20">รายการใหม่ปีนี้ (${NEW.length} รายการ) · ความเร่งด่วน</b><span class="t12 slate">ความเร่งด่วนเลือกโดยหน่วยงานเอง ระบบไม่กำหนดให้</span></div>
${NEW.map((p) => `<div class="tr" style="align-items:center;padding:12px 16px"><div class="flex1 col"><b>${esc(p.name)}</b><span class="t12 slate">${esc(p.unitShort || p.unit)}</span></div><div class="w112 r">${baht(p.req)}</div><div class="w112">${urgPill(p.urgency)}</div><a class="lnk" href="#/detail/${p.id}">ดูรายละเอียด</a></div>`).join('')}</div></div>
<div class="card2 pad20 col g12 aibox"><div class="row between"><b class="t20">✦ AI ช่วยตรวจ</b><span class="tagb">เฉพาะผู้ตรวจสอบ</span></div><p class="t12 slate">AI ตรวจ ${S().projects.length} รายการ ด้วย 4 กฎ (จำนวนเงิน • ซ้ำซ้อน • ไม่มีคำขอเทียบปีก่อน • ผิดปกติเทียบนักศึกษา) เป็นข้อเสนอแนะเท่านั้น ผู้ตรวจสอบเป็นผู้ตัดสิน และไม่แสดงในมุมมองผู้บริหาร</p>
<b>สรุปจำนวนเงิน</b><div class="aisum">ขอรวม ${baht(t.requested)} เกินกรอบ ${baht(t.fw)} อยู่ ${baht(Math.max(0, t.over))} (${pct(t.overPct)})</div>
${groups.map((gname) => { const L = F.filter((f) => f.group === gname); return `<div class="row between"><b>${esc(gname)}</b><span class="cnt">${L.filter((f) => f.status === 'open').length}</span></div>${L.map((f) => `<div class="finding ${f.status}"><p>${esc(f.title)}</p><p class="t12 slate">${esc(f.why)}</p>
${f.status === 'open' ? `<div class="row g8"><button class="btn-sm or" data-action="finding" data-id="${f.id}" data-v="confirmed">ยืนยันเป็นปัญหา</button><button class="btn-sm" data-action="finding" data-id="${f.id}" data-v="dismissed">ไม่ใช่ปัญหา</button><button class="btn-sm" data-action="findingM1" data-id="${f.id}">ส่งกลับ M1</button></div>` : `<p class="t12 ${f.status === 'confirmed' ? 'red' : 'green'}">${f.note ? esc(f.note) : f.status === 'confirmed' ? '⚠ ยืนยันเป็นปัญหาแล้ว' : '✓ ปัดตกแล้ว'}</p>`}</div>`).join('')}`; }).join('')}
<button class="mbtn" style="border-color:var(--orange);color:var(--orange-d);background:var(--orange-s);justify-content:center" data-action="findingM1All">ส่งกลับ M1 พร้อมข้อสังเกต</button></div></div>`;
  }
  g.Pages = Object.assign(g.Pages || {}, { action, notifications, completeness, ai });
})(typeof window !== 'undefined' ? window : globalThis);
