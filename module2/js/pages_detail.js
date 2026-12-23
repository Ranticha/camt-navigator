/* รายละเอียดคำขอ (Figma 31:2040), งบประมาณที่ถูกปรับลด (2053:309 / 42:1061), ส่งคำตอบรับสำเร็จ (75:676). */
(function (g) {
  const { esc, money, baht, pct } = U;
  const S = () => Store.get();
  const STATUS_FULL = { pending: 'รออนุมัติ (Pending Approval)', returned: 'ตีกลับแก้ไข (Returned)', hold: 'ชะลอ (Hold)', reduced: 'ปรับลด - รอยืนยัน', approved: 'อนุมัติแล้ว (Approved)' };
  const TYPE_FULL = { F: 'Fixed Cost (ค่าใช้จ่ายคงที่)', V: 'Variable Cost (แปรผันตามกิจกรรม)' };
  const k = (n) => Math.round(n / 1000) + 'k บาท';

  function chart(hist) {
    const vals = hist.flatMap((h) => [h[1], h[2]]); const top = Math.ceil(Math.max(...vals) * 1.06 / 150000) * 150000; const bot = Math.max(0, top - 450000);
    const Y = (v) => 24 + (top - v) / (top - bot) * 108; const X = [141, 312, 483];
    const grid = [0, 1, 2, 3].map((i) => { const v = top - i * 150000; return `<line x1="56" x2="568" y1="${24 + i * 36}" y2="${24 + i * 36}" stroke="#E8DFD5"/><text x="15" y="${28 + i * 36}" class="ax">${k(v)}</text>`; }).join('');
    const line = (j, c) => `<polyline fill="none" stroke="${c}" stroke-width="2" points="${hist.map((h, i) => X[i] + ',' + Y(h[j])).join(' ')}"/>` + hist.map((h, i) => `<circle cx="${X[i]}" cy="${Y(h[j])}" r="4" fill="${c}" stroke="#fff" stroke-width="1.5"/><text x="${X[i] - 17}" y="${Y(h[j]) + (j === 1 ? -10 : 20)}" class="vl" fill="${j === 1 ? '#B8530A' : '#1A4D2E'}">${k(h[j])}</text>`).join('');
    return `<svg class="hchart" viewBox="0 0 568 176" width="100%">${grid}${line(1, '#E87722')}${line(2, '#1A4D2E')}${hist.map((h, i) => `<text x="${X[i] - 19}" y="166" class="ax">ปี ${h[0]}${i === 2 ? ' (ล่าสุด)' : ''}</text>`).join('')}</svg>`;
  }
  function history(d) {
    if (!d.hist) return `<div class="dsec"><p class="dk">สถิติและประวัติการเบิกจ่ายย้อนหลัง 3 ปี (FY 2566 – 2568)</p><p class="slate">ไม่พบข้อมูลปีก่อน (คำขอใหม่ปีนี้)</p></div>`;
    return `<div class="dsec g16"><div class="row between" style="align-items:flex-start"><div class="col g4"><b>สถิติและประวัติการเบิกจ่ายย้อนหลัง 3 ปี (FY 2566 – 2568)</b><span class="t12 slate">การวิเคราะห์แนวโน้มและการบริหารจัดการงบประมาณ</span></div>
<div class="col g4 t12 slate"><span class="row g8"><i class="lg" style="background:var(--orange)"></i>ยอดเสนอขอ (Requested)</span><span class="row g8"><i class="lg" style="background:var(--green)"></i>เบิกจ่ายจริง (Actual Spent)</span></div></div>
${chart(d.hist)}<div class="hcols">${d.hist.map((h, i) => { const r = h[2] / h[1] * 100; const back = h[1] - h[2];
  return `<div class="col g8"><div><b class="t12">ปี ${h[0]}${i === 2 ? ' (ล่าสุด)' : ''}</b><p class="t12 ${r < 80 ? 'red' : 'green'}">${pct(r)} เบิกจ่าย${r < 80 ? ` (ส่งคืน ${money(back)} บาท)` : ''}</p></div>
<div class="row between"><span class="t12 slate">ยอดขอ:</span><b>${baht(h[1])}</b></div><div class="row between"><span class="t12 slate">เบิกจริง:</span><b>${baht(h[2])}</b></div></div>`; }).join('')}</div></div>`;
  }

  function adjRow(p, i, l) {
    const a = (p.adj || [])[i] || { mode: '%', v: 0 }; const nv = Details.lineNew(l, a); const noteOpen = S().ui.noteOpen === p.id + ':' + i; const note = (p.notes || [])[i];
    return `<div class="adj"><span class="slate">ปรับยอด (ร่าง)</span><span class="seg2"><button class="${a.mode === '%' ? 'on' : ''}" data-action="adjMode" data-id="${p.id}" data-i="${i}" data-v="%">%</button><button class="${a.mode === 'บาท' ? 'on' : ''}" data-action="adjMode" data-id="${p.id}" data-i="${i}" data-v="บาท">บาท</button></span>
<button class="stp" data-action="adjStep" data-id="${p.id}" data-i="${i}" data-v="-1">−</button><input class="adjv ${a.v ? 'on' : ''}" id="adj-${p.id}-${i}" data-change="adjInput" data-id="${p.id}" data-i="${i}" inputmode="decimal" value="${(a.v > 0 ? '+' : '') + (a.mode === '%' ? (a.v || 0).toFixed(2) + '%' : money(a.v || 0))}" title="พิมพ์ยอดปรับ เช่น -50000 (ลด) หรือ 50000 (เพิ่ม) แล้วกด Enter"><button class="stp" data-action="adjStep" data-id="${p.id}" data-i="${i}" data-v="1">+</button>
<span class="slate">→ ใหม่</span><b class="${nv < l.total ? 'orange-d' : nv > l.total ? 'green' : ''}">${baht(nv)}</b><span class="flex1"></span><button class="lnk" data-action="noteToggle" data-id="${p.id}" data-i="${i}">${note ? 'หมายเหตุ' : '+ หมายเหตุ'}</button></div>
${note && !noteOpen ? `<div class="note-saved"><b>${esc(note.tag)}</b> · ${esc(note.text)}</div>` : ''}
${noteOpen ? `<div class="note-ed"><div class="row g8"><b class="t12">หมายเหตุรายการนี้</b>${['ขอปรับแก้', 'ขอเอกสารเพิ่ม', 'เป็นข้อสังเกต'].map((t) => `<button class="chip ${(S().ui.noteTag || 'ขอปรับแก้') === t ? 'on' : ''}" data-action="noteTag" data-v="${t}">${t}</button>`).join('')}</div>
<textarea id="noteText" data-input="noteText" placeholder="ระบุเหตุผลการปรับ">${esc(S().ui.noteText != null ? S().ui.noteText : (note ? note.text : ''))}</textarea>
<div class="row g8"><span class="t12 slate flex1">จะแนบไปกับการส่งกลับแก้ไขให้หน่วยงานอัตโนมัติ</span><button class="btn-sm" data-action="noteToggle" data-id="${p.id}" data-i="${i}">ยกเลิก</button><button class="btn-sm fill" data-action="noteSave" data-id="${p.id}" data-i="${i}">บันทึกหมายเหตุ</button></div></div>` : ''}`;
  }

  /* Your Decision (Figma 2053:309 / 42:1061): selectable during the presentation for every undecided request */
  const DECIDED = ['approved', 'hold'];
  const REASONS = ['งบประมาณที่ได้รับไม่เพียงพอต่อการจัดซื้อครุภัณฑ์ขั้นต่ำที่จำเป็น', 'ราคาตลาดปัจจุบันสูงกว่าที่ประมาณการไว้', 'กระทบต่อคุณภาพการเรียนการสอนหรือผลลัพธ์ของโครงการ', 'มีภาระผูกพันตามสัญญา/ข้อกำหนดที่ไม่สามารถลดได้', 'ขอเลื่อนดำเนินการไปปีงบประมาณถัดไป'];
  function decision(p) {
    if (DECIDED.includes(p.status)) return '';
    const dc = (S().ui.dec || {})[p.id] || p.decDraft || {}; const dr = p.decDraft; const amt = p.approved != null ? p.approved : p.req; const r = dc.choice;
    const acts = [['reduce', 'ปรับลดงบประมาณอีกรอบ'], ['hold', 'ชะลอ (Hold / Postpone)'], ['return', 'ตีกลับ (Return / Revise)']];
    return `<div class="card2 pad24 col g12"><div class="row between"><b class="t16">ความเห็นและการตอบรับจากหน่วยงานผู้ขอ (Your Decision)</b><span class="t12 slate">* จำเป็นต้องเลือก</span></div>
<p class="t12 slate">ขั้นตอนถัดไป: อนุมัติ → ผู้ตรวจสอบยืนยัน → ส่งเข้า Smart Office (โมดูล 3 รับต่อจาก Smart Office) | ไม่สามารถดำเนินการ → ส่งกลับคณะกรรมการพิจารณา</p>
<button class="radio sel ${r === 'accept' ? 'on' : ''}" data-action="decPick" data-id="${p.id}" data-v="accept"><i></i><div><b>อนุมัติโครงการ (ดำเนินการด้วยงบประมาณนี้)</b><p class="t12 slate">หน่วยงานสามารถบริหารจัดการและดำเนินโครงการให้บรรลุเป้าหมายตามวัตถุประสงค์ด้วยงบประมาณ ${baht(amt)} ได้ตามแผนที่ปรับปรุง</p></div></button>
${r === 'cannot' ? `<div class="dec-card"><button class="dec-head" data-action="decPick" data-id="${p.id}" data-v="cannot"><span class="rdo on"></span><div class="col g2"><b>ไม่สามารถดำเนินการได้ (Cannot Proceed / ขอทบทวนวงเงิน)</b><span class="slate">งบประมาณที่ได้รับจัดสรรไม่เพียงพอต่อการบรรลุวัตถุประสงค์ หรือจำเป็นต้องขอทบทวนวงเงินขั้นต่ำเพื่อรักษาระดับคุณภาพ</span></div></button>
<div class="dec-body"><div class="col g8"><b class="t13">แนวทางที่ขอเสนอแนะต่อคณะกรรมการ (Request Action):</b><div class="row g12">${acts.map(([k, l]) => `<button class="opt ${(dc.action || 'reduce') === k ? 'on' : ''}" data-action="decSet" data-id="${p.id}" data-k="action" data-v="${k}"><span class="rdo ${(dc.action || 'reduce') === k ? 'on' : ''}"></span>${l}</button>`).join('')}</div></div>
${(dc.action || 'reduce') === 'reduce' ? `<div class="col g6"><b class="t13">วงเงินสูงสุดที่ต้องการ (ถ้ามี)</b><input id="decMax" class="fld" data-input="decMax" data-id="${p.id}" inputmode="decimal" value="${esc(dc.max || '')}" placeholder="เช่น 1,000,000.00 (ระบุจำนวนเงินเป็นบาท)">
<span class="t12 slate">${p.id === 'p1' ? 'ระบุจำนวนเงินที่ประเมินว่าสามารถจัดซื้อเครื่อง Workstation พร้อมจอภาพที่จำเป็นได้ครบถ้วน' : 'ระบุจำนวนเงินที่ประเมินว่าสามารถดำเนินโครงการได้ครบถ้วนตามวัตถุประสงค์'}</span></div>` : ''}
<div class="col g6"><b class="t13 row g6"><img src="assets/tag.svg" alt="">เลือกหัวข้อเหตุผลที่พบบ่อย (Quick Select Common Reasons / Template)</b>
<label class="fsel"><select data-change="decTpl" data-id="${p.id}"><option value="">-- กรุณาเลือกเหตุผลมาตรฐานที่สอดคล้องกับสถานการณ์ --</option>${REASONS.map((x) => `<option ${dc.tpl === x ? 'selected' : ''}>${x}</option>`).join('')}</select><img src="assets/chevron-down-16.svg" alt=""></label></div>
<div class="col g6"><div class="row between"><b class="t13">ระบุเหตุผลความจำเป็นและความคิดเห็น (Reason &amp; Comments) *</b><span class="t12 slate">${(dc.reason || '').length.toLocaleString()} / 1,000 ตัวอักษร</span></div>
<textarea id="decReason" class="fld ta" data-input="decReason" data-id="${p.id}" maxlength="1000" placeholder="ระบุเหตุผลความจำเป็น ผลกระทบ หรือข้อเสนอแนะต่อคณะกรรมการ...">${esc(dc.reason || '')}</textarea></div></div></div>`
: `<button class="radio sel" data-action="decPick" data-id="${p.id}" data-v="cannot"><i></i><div><b>ไม่สามารถดำเนินการได้ (Cannot Proceed / ขอทบทวนวงเงิน)</b><p class="t12 slate">งบประมาณที่ได้รับจัดสรรไม่เพียงพอต่อการบรรลุวัตถุประสงค์ หรือจำเป็นต้องขอทบทวนวงเงินขั้นต่ำเพื่อรักษาระดับคุณภาพ</p></div></button>`}
${dc.err ? `<p class="t12 red">${esc(dc.err)}</p>` : ''}
<div class="row g12" style="justify-content:flex-end;align-items:center">${dr ? `<span class="t12 slate flex1">ร่างล่าสุดบันทึกเมื่อ ${esc(new Date(dr.savedAt).toLocaleString('th-TH'))} · <button class="lnk" data-action="decClearDraft" data-id="${p.id}">ลบร่าง</button></span>` : ''}<button class="mbtn" data-action="decSaveDraft" data-id="${p.id}" ${r ? '' : 'disabled'}>💾 บันทึกร่าง</button><button class="mbtn fill" data-action="decSubmit" data-id="${p.id}" data-amt="${amt}" ${r ? '' : 'disabled'}>➤ ส่งคำตอบรับ</button></div></div>`;
  }

  /* Line-Item Breakdown for an M1 resubmission (same table as Figma "งบประมาณที่ถูกปรับลด"): เสนอขอ = before, ปรับลดแล้ว = after */
  function revTable(p, d) {
    const r = p.revision; const after = d.lines; const n = Math.max(r.before.length, after.length);
    const rows = []; for (let i = 0; i < n; i++) { const b0 = r.before[i], a0 = after[i]; rows.push({ name: (a0 || b0).name, desc: a0 ? a0.desc : b0.desc, bdesc: b0 && a0 && b0.desc !== a0.desc ? b0.desc : '', bt: b0 ? b0.total : 0, at: a0 ? a0.total : 0 }); }
    const bt = rows.reduce((t, x) => t + x.bt, 0), at = rows.reduce((t, x) => t + x.at, 0), df = at - bt;
    const tag = (x) => { const dd = x.at - x.bt; return x.bt === 0 ? `<span class="rtag gr">รายการใหม่ +${money(x.at)}</span>` : x.at === 0 ? `<span class="rtag red">ตัดงบ ${money(dd)}</span>` : dd < 0 ? `<span class="rtag or">${money(dd)} (${pct(dd / x.bt * 100)})</span>` : dd > 0 ? `<span class="rtag gr">+${money(dd)} (+${pct(dd / x.bt * 100)})</span>` : '<span class="rtag gr">คงเดิม 100.00%</span>'; };
    const html = `<div class="row between"><b class="t16">รายละเอียดการปรับเปลี่ยนรายข้อ (Line-Item Breakdown)</b><span class="t12 slate">${rows.length} รายการ</span></div>
<div class="rtbl"><div class="rh"><span class="flex1">รายการพัสดุ / ค่าใช้จ่าย</span><span class="w112 r">เสนอขอ</span><span class="w112 r">ปรับลดแล้ว</span><span class="w160 r">สถานะการปรับ</span></div>
${rows.map((x) => `<div class="rr"><div class="flex1 col g4"><b>${esc(x.name)}</b><span class="t12 slate">${esc(x.desc)}${x.bdesc ? ` <s>(เดิม: ${esc(x.bdesc)})</s>` : ''}</span></div><span class="w112 r slate">${money(x.bt)}</span><b class="w112 r">${x.at ? money(x.at) : '0'}</b><span class="w160 r">${tag(x)}</span></div>`).join('')}
<div class="rr tot"><b class="flex1">ยอดรวมสุทธิ (Total Allocated)</b><span class="w112 r">${money(bt)}</span><b class="w112 r big2">${money(at)}</b><b class="w160 r">${df > 0 ? '+' : ''}${money(df)} (${df > 0 ? '+' : ''}${pct(bt ? df / bt * 100 : 0)})</b></div></div>`;
    return { html, bt, at, df, n: rows.length };
  }

  /* Detail page: what the unit changed after being returned */
  function revision(p, d) {
    const r = p.revision; if (!r) return '';
    return `<div class="card2 pad24 col g16 revcard"><div class="row between"><div class="row g12"><span class="stag st-revised"><i></i>หน่วยงานแก้ไขส่งกลับแล้ว - รอตรวจสอบ</span><span class="t12 slate">${esc(r.at)}</span></div></div>
<p class="t12 slate">ข้อความที่ส่งไป M1 (${esc(r.sentAt)}): “${esc(r.sentMsg)}”</p><blockquote class="quote">“${esc(r.note)}” — ${esc(r.by)}</blockquote>
${revTable(p, d).html}</div>`;
  }

  /* ส่งกลับ M1 อีกรอบ (modal): per line — ลด/เพิ่มเท่าไหร่ + โน้ตว่าอยากให้แก้อะไร */
  function againModal(m) {
    const p = Store.byId(m.id); const d = Details.get(p); const adj = p.adj || []; const notes = m.notes || [];
    const now = d.lines.map((l, i) => Details.lineNew(l, adj[i])); const tot = now.reduce((a, b) => a + b, 0); const df = tot - p.req;
    const ctl = (l, i) => { const a = adj[i] || { mode: 'บาท', v: 0 }; const nv = now[i];
      return `<div class="adj"><span class="slate">ลด/เพิ่ม</span><span class="seg2"><button class="${a.mode === '%' ? 'on' : ''}" data-action="adjMode" data-id="${p.id}" data-i="${i}" data-v="%">%</button><button class="${a.mode === 'บาท' ? 'on' : ''}" data-action="adjMode" data-id="${p.id}" data-i="${i}" data-v="บาท">บาท</button></span>
<button class="stp" data-action="adjStep" data-id="${p.id}" data-i="${i}" data-v="-1">−</button><input class="adjv ${a.v ? 'on' : ''}" id="ag-${p.id}-${i}" data-change="adjInput" data-id="${p.id}" data-i="${i}" inputmode="decimal" value="${(a.v > 0 ? '+' : '') + (a.mode === '%' ? (a.v || 0).toFixed(2) + '%' : money(a.v || 0))}"><button class="stp" data-action="adjStep" data-id="${p.id}" data-i="${i}" data-v="1">+</button>
<span class="slate">→ เป้าหมาย</span><b class="${nv < l.total ? 'orange-d' : nv > l.total ? 'green' : ''}">${baht(nv)}</b></div>`; };
    return `<div class="modal m1 again-m" role="dialog" aria-modal="true">
<div class="m1-h"><p class="t">↩ ส่งกลับ M1 อีกรอบ (รอบที่ ${(p.m1Round || 1) + 1})</p><p class="s">${esc(p.name)} • ${esc(p.code)} — โน้ตบอกหน่วยงานว่าอยากให้แก้อะไร และลด/เพิ่มเท่าไหร่ในแต่ละรายการ</p></div>
<div class="m1-b">${d.lines.map((l, i) => `<div class="again-l col g8"><div class="row between"><b>${esc(l.name)}</b><span class="slate t12">ยอดปัจจุบัน ${baht(l.total)}</span></div>${ctl(l, i)}
<input class="fld" id="agn-${i}" data-input="againNote" data-i="${i}" value="${esc(notes[i] || '')}" placeholder="อยากให้แก้อะไรในรายการนี้ เช่น ลดจำนวนกล้องเหลือ 6 ตัว / แนบใบเสนอราคาใหม่"></div>`).join('')}
<div class="row between again-t"><b>ยอดเป้าหมายรวม</b><div><b class="big2">${baht(tot)}</b> ${df ? `<b class="${df < 0 ? 'red' : 'green'}">${df > 0 ? '+' : ''}${money(df)} บาท</b>` : '<span class="slate">(ยังไม่ปรับยอด)</span>'}</div></div>
<p class="m1-k">ข้อความเพิ่มเติมถึงฝ่ายแผนงาน</p><textarea id="m1AgainMsg" class="m1-msg" data-input="m1AgainMsg" placeholder="เช่น กรุณาส่งกลับภายในวันที่ 20 ต.ค. พร้อมเอกสารประกอบ">${esc(m.msg || '')}</textarea>
${m.err ? `<p class="t12 red">${esc(m.err)}</p>` : ''}</div>
<div class="m1-f"><button class="mbtn" data-action="closeModal">ยกเลิก</button><button class="mbtn fill" data-action="sendM1Again">↩ ส่งกลับ M1 อีกรอบ</button></div></div>`;
  }
  g.Modals = Object.assign(g.Modals || {}, { again: againModal });

  /* คำขอที่หน่วยงานแก้ไขส่งกลับจาก M1 — same layout as "งบประมาณที่ถูกปรับลด" (Figma 2053:309) */
  function revised(route) {
    const p = Store.byId(route.id); if (!p || !p.revision) return detail(route);
    const d = Details.get(p); const r = p.revision; const after = d.lines; const T = revTable(p, d); const bt = T.bt, at = p.req, df = at - bt;
    const list = S().projects.filter((x) => x.revision && !DECIDED.includes(x.status)); const pos = list.findIndex((x) => x.id === p.id);
    const nav = (o) => list[pos + o] ? `#/revised/${list[pos + o].id}` : '';
    const sg = (v) => (v > 0 ? '+' : '') + money(v);
    return `<div class="row g8 t12" style="margin-bottom:16px"><img src="assets/crumb-list.svg" alt=""><a class="slate" href="#/home">รายการคำขอ</a><img src="assets/crumb-chevron-7.svg" alt=""><a class="slate" href="#/detail/${p.id}">${esc(p.code)}</a><img src="assets/crumb-chevron-7.svg" alt=""><span>คำขอที่หน่วยงานแก้ไขส่งกลับ</span></div>
<div class="card2 pad30 col g16"><div class="row between"><div class="seg" style="width:auto"><button class="on">ดูทีละรายการ</button><a href="#/action" class="segl">ภาพรวมทุกรายการ</a></div>
<div class="row g8 t12 slate">รายการที่ ${pos + 1} จาก ${list.length || 1}<a class="pgb ${nav(-1) ? '' : 'dis'}" href="${nav(-1) || 'javascript:void 0'}">‹</a><a class="pgb ${nav(1) ? '' : 'dis'}" href="${nav(1) || 'javascript:void 0'}">›</a></div></div>
<div class="row between"><div class="row g12"><span class="stag st-revised"><i></i>แก้ไขแล้ว - รอคำยืนยัน</span><span class="slate">${df > 0 ? '+' : ''}${pct(bt ? df / bt * 100 : 0)}</span></div></div>
<h1 class="h1" style="font-size:26px">คำขอที่หน่วยงานแก้ไขส่งกลับ</h1>
<p class="slate">โครงการ ${esc(p.name)}${d.subtitle ? ` (${esc(d.subtitle)})` : ''} • รหัสคำขอ ${esc(p.code)} • ประจำปีงบประมาณ 2569</p>
<p class="t12 slate">แก้ไขโดย ${esc(r.by)} · ส่งกลับไป M1 เมื่อ ${esc(r.sentAt)} · ข้อความที่ส่งไป: “${esc(r.sentMsg)}”</p>
<div class="two bord"><div class="col g4"><span class="t12 b slate">ยอดเดิมก่อนแก้ไข (BEFORE)</span><div><s class="big slate">${money(bt)}</s> <span class="slate">บาท</span></div><span class="t12 slate">${r.before.length} หมวดรายการย่อย</span></div>
<div class="col g4"><span class="t12 b slate">ยอดหลังหน่วยงานแก้ไข</span><div><b class="big">${money(at)}</b> <span class="slate">บาท</span> <b class="${df < 0 ? 'red' : 'green'}">${sg(df)} บาท</b></div><span class="t12 slate">${after.length} หมวดรายการย่อย</span></div></div>
<div class="row between"><div class="row g12"><span class="av">${esc(d.owner.replace(/^(?:[^\s.]+\.)+\s*/, '').slice(0, 1))}</span><div class="col"><b>${esc(d.owner)}</b><span class="t12 slate">${esc(r.by)}</span></div></div><span class="t12 slate">${esc(r.at)}</span></div>
<blockquote class="quote">“${esc(r.note)}”</blockquote>
${r.docsAdded && r.docsAdded.length ? `<p class="t12 slate">เอกสารที่แนบเพิ่ม: ${r.docsAdded.map(esc).join(', ')}</p>` : ''}
${T.html}
${decision(Object.assign({}, p, { approved: at }))}
<div class="dfoot" style="border-top:1px solid var(--line);padding-top:16px"><a class="mbtn" href="#/detail/${p.id}">ย้อนกลับ</a></div></div>`;
  }

  function detail(route) {
    const p = Store.byId(route.id) || Store.byId('p2'); const d = Details.get(p);
    const lines = d.lines; const adj = p.adj || []; const newTotal = lines.reduce((t, l, i) => t + Details.lineNew(l, adj[i]), 0); const diff = newTotal - p.req;
    const ret = p.status === 'returned' && p.returnMsg;
    return `<div class="dtop"><div class="row g8 t12"><img src="assets/crumb-list.svg" alt=""><a class="slate" href="#/home">รายการคำขอ</a><img src="assets/crumb-chevron-7.svg" alt=""><span>${esc(p.code)}</span></div>
<div class="row g8"><a class="btn-o" href="#/home"><img src="assets/back.svg" alt="">ย้อนกลับ</a>
<button class="btn-o" data-action="shareLink"><img src="assets/share.svg" alt="">แชร์ลิงก์</button><button class="btn-o fill" data-action="printPage"><img src="assets/print.svg" alt="">พิมพ์รายงาน / PDF</button></div></div>
<div class="dhead"><div class="col g12 flex1"><div class="row g16 wrap t12"><span class="slate md">${esc(p.code)}</span><span class="stag st-${p.status}"><i></i>${STATUS_FULL[p.status]}</span><span class="slate">${p.type ? TYPE_FULL[p.type] : 'ยังไม่จัดประเภทค่าใช้จ่าย'}</span><span class="slate">ปีงบประมาณ 2569</span></div>
<h1 class="h1">${esc(p.name)}${d.subtitle ? ` (${esc(d.subtitle)})` : ''}</h1><div class="row g8 slate"><img src="assets/building.svg" alt=""><span>${esc(d.unitLine)}</span></div></div>
<div class="col g4" style="align-items:flex-end"><span class="t12 slate">ยอดงบประมาณเสนอขอ</span><div class="row g6" style="align-items:baseline"><b class="big">${money(p.req)}</b><span class="slate sb">บาท</span></div><span class="t12 slate r" style="width:240px">${pct(p.req / S().framework * 100)} ของกรอบงบประมาณ CAMT (${(S().framework / 1e6).toFixed(2)} ล้านบาท)</span></div></div>
${ret ? `<div class="retbox"><b>ส่งกลับแก้ไขแล้ว${p.m1Round > 1 ? ` (รอบที่ ${p.m1Round})` : ''} — รอหน่วยงานแก้ไข</b><p>${esc(p.returnMsg)}</p>${p.m1Targets ? `<div class="col g4 t12">${d.lines.map((l, i) => `<div>• <b>${esc(l.name)}</b>: ${money(l.total)} → <b>${money(p.m1Targets[i])}</b>${p.m1Targets[i] !== l.total ? ` (${p.m1Targets[i] > l.total ? '+' : ''}${money(p.m1Targets[i] - l.total)})` : ''}${(p.m1Notes || [])[i] ? ` — ${esc(p.m1Notes[i])}` : ''}</div>`).join('')}<div>ยอดเป้าหมายรวม <b>${money(p.m1Targets.reduce((a, b) => a + b, 0))}</b> บาท</div></div>` : ''}<button class="btn-sm" data-action="simResubmit" data-id="${p.id}">จำลอง: หน่วยงานแก้ไขและส่งกลับมา</button></div>` : ''}
${revision(p, d)}
<div class="dgrid"><div class="col g24 minw0">
<div class="card2"><div class="ch"><span class="row g8"><img src="assets/info.svg" alt=""><b class="t16">ข้อมูลทั่วไปของคำขอโครงการ</b></span><span class="t12 slate">ยื่นเมื่อ ${esc(d.submitted)}</span></div>
<div class="two"><div class="col g4"><span class="t12 b slate">หน่วยงานเจ้าของคำขอ</span><b>${esc(d.unitFull)}</b><span class="t12 slate">ผู้รับผิดชอบ: ${esc(d.owner)}</span></div>
<div class="col g4"><span class="t12 b slate">หมวดหมู่งบประมาณหลัก</span><b>${esc(Store.cat(p.cat).name)}${p.sub ? ' › ' + esc(p.sub) : ''}</b><span class="t12 slate">${esc(d.catDesc)}</span></div></div>
<div class="dsec"><p class="dk">วัตถุประสงค์และความจำเป็น (Strategic Justification)</p><p class="slate">${esc(d.why)}</p></div>${history(d)}</div>
<div class="card2"><div class="ch"><b class="t16">ตารางรายการค่าใช้จ่ายแจกแจง (Line-Item Breakdown)</b><span class="t12 slate">${lines.length} รายการย่อย</span></div>
<div class="li-h"><span style="width:24px">#</span><span class="flex1">รายละเอียดรายการ / พัสดุ</span><span class="w64 r">จำนวน</span><span class="w96 r">ราคาต่อหน่วย</span><span class="w112 r">รวมยอดเงิน (บาท)</span></div>
${lines.map((l, i) => `<div class="li"><div class="row" style="align-items:flex-start"><span class="slate" style="width:24px">${String(i + 1).padStart(2, '0')}</span><div class="flex1 col g4"><b>${esc(l.name)}</b><span class="t12 slate">${esc(l.desc)}</span></div>
<span class="w64 r">${esc(l.qty)}</span><span class="w96 r">${l.price != null ? money(l.price) : ''}</span><b class="w112 r">${money(l.total)}</b></div>${adjRow(p, i, l)}</div>`).join('')}
<div class="li-tot"><span class="flex1 r">รวมงบประมาณที่ขอรับการจัดสรรทั้งสิ้น (Grand Total)</span><b>${baht(p.req)}</b></div>
<div class="li-draft"><span class="orange-d sb">โหมดร่าง - ยอดรวมหลังปรับ</span><span class="flex1"></span>${diff ? `<span class="${diff < 0 ? 'red' : 'green'}">${diff > 0 ? '+' : ''}${money(diff)} บาท (${diff > 0 ? '+' : ''}${pct(diff / p.req * 100)})</span>` : '<span class="slate">ยังไม่ปรับ</span>'}<b>${baht(newTotal)}</b><span class="t12 slate">ไม่แก้ข้อมูลจริง</span></div>
<div class="li-foot t12 slate"><span>* ราคารวมภาษีมูลค่าเพิ่ม (VAT 7.00%) และค่าบำรุงรักษาซอฟต์แวร์รายปีแล้ว</span><span>เกณฑ์อ้างอิง: บัญชีราคากลางพาณิชย์</span></div></div></div>
<div class="col g24"><div class="card2"><div class="ch"><span class="row g8"><img src="assets/clip.svg" alt=""><b class="t16">เอกสารประกอบคำขอ (Attached Documents)</b></span><span class="t12 slate nowrap">${d.docs.length} ฉบับ (ตรวจสอบแล้ว)</span></div>
${d.docs.map((x, i) => `<div class="doc ${i === 0 ? 'on' : ''}"><img src="assets/file-${x[0]}.svg" alt=""><div class="col flex1 minw0"><b>${esc(x[1])}</b><span class="t12 slate">${esc(x[2])}</span></div><button data-action="openDoc" data-v="${esc(x[1])}"><img src="assets/open-new.svg" alt="เปิด"></button><button data-action="openDoc" data-v="${esc(x[1])}"><img src="assets/download.svg" alt="ดาวน์โหลด"></button></div>`).join('')}</div></div></div>
${decision(p)}
<div class="dfoot"><a class="mbtn" href="#/home">ย้อนกลับ</a></div>`;
  }

  function reduced(route) {
    const p = Store.byId(route.id) || Store.byId('p1'); const d = Details.get(p); const lines = d.lines; const adj = p.adj || [];
    const now = lines.map((l, i) => Details.lineNew(l, adj[i])); const tot = now.reduce((a, b) => a + b, 0); const cut = tot - p.req;
    const list = S().projects.filter((x) => x.status === 'reduced'); const pos = list.findIndex((x) => x.id === p.id);
    const nav = (o) => list[pos + o] ? `#/reduced/${list[pos + o].id}` : '';
    const c = d.committee || { who: 'คณะกรรมการจัดสรรงบประมาณ CAMT', role: 'มติที่ประชุม', at: p.date + ' • ' + p.time, note: '“ปรับลดตามรายการที่ระบุในตารางด้านล่าง เพื่อให้อยู่ในกรอบงบประมาณประจำปี 2569”', summary: 'ปรับลดตามมติที่ประชุม' };
    return `<div class="row g8 t12" style="margin-bottom:16px"><img src="assets/crumb-list.svg" alt=""><a class="slate" href="#/home">รายการคำขอ</a><img src="assets/crumb-chevron-7.svg" alt=""><a class="slate" href="#/detail/${p.id}">${esc(p.code)}</a><img src="assets/crumb-chevron-7.svg" alt=""><span>ยืนยันการปรับลดงบประมาณ</span></div>
<div class="card2 pad30 col g16"><div class="row between"><div class="seg" style="width:auto"><button class="on">ดูทีละรายการ</button><a href="#/action" class="segl">ภาพรวมทุกรายการ</a></div>
<div class="row g8 t12 slate">รายการที่ ${pos + 1} จาก ${list.length || 1}<a class="pgb ${nav(-1) ? '' : 'dis'}" href="${nav(-1) || 'javascript:void 0'}">‹</a><a class="pgb ${nav(1) ? '' : 'dis'}" href="${nav(1) || 'javascript:void 0'}">›</a></div></div>
<div class="row g12"><span class="stag st-reduced"><i></i>${p.status === 'reduced' ? 'ปรับลด - รอคำยืนยัน' : STATUS_FULL[p.status]}</span><span class="slate">${pct(cut / p.req * 100)}</span></div>
<h1 class="h1" style="font-size:26px">งบประมาณที่ถูกปรับลด</h1>
<p class="slate">โครงการ ${esc(p.name)}${d.subtitle ? ` (${esc(d.subtitle)})` : ''} • รหัสคำขอ ${esc(p.code)} • ประจำปีงบประมาณ 2569</p>
<p class="t12 slate">ปรับลดโดย คณะกรรมการจัดสรรงบประมาณ CAMT · เข้าถึงหน้านี้จากเมนู รายการคำขอ › รายการที่ต้องดำเนินการ</p>
<div class="two bord"><div class="col g4"><span class="t12 b slate">ยอดที่เสนอขอ (REQUESTED)</span><div><s class="big slate">${money(p.req)}</s> <span class="slate">บาท</span></div><span class="t12 slate">${lines.length} หมวดรายการย่อย</span></div>
<div class="col g4"><span class="t12 b slate">ยอดที่ปรับลด</span><div><b class="big">${money(tot)}</b> <span class="slate">บาท</span> <b class="red">${money(cut)} บาท</b></div><span class="t12 slate">${esc(c.summary)}</span></div></div>
<div class="row between"><div class="row g12"><span class="av">${esc(c.who.replace(/^(?:[^\s.]+\.)+\s*/, '').slice(0, 1))}</span><div class="col"><b>${esc(c.who)}</b><span class="t12 slate">${esc(c.role)}</span></div></div><span class="t12 slate">${esc(c.at)}</span></div>
<blockquote class="quote">${esc(c.note)}</blockquote>
<div class="row between"><b class="t16">รายละเอียดการปรับเปลี่ยนรายข้อ (Line-Item Breakdown)</b><span class="t12 slate">${lines.length} รายการ</span></div>
<div class="rtbl"><div class="rh"><span class="flex1">รายการพัสดุ / ค่าใช้จ่าย</span><span class="w112 r">เสนอขอ</span><span class="w112 r">ปรับลดแล้ว</span><span class="w160 r">สถานะการปรับ</span></div>
${lines.map((l, i) => { const n = now[i]; const dd = n - l.total; const tag = n === 0 ? `<span class="rtag red">ตัดงบ ${money(dd)}</span>` : dd < 0 ? `<span class="rtag or">${money(dd)} (${pct(dd / l.total * 100)})</span>` : dd > 0 ? `<span class="rtag gr">+${money(dd)} (+${pct(dd / l.total * 100)})</span>` : '<span class="rtag gr">คงเดิม 100.00%</span>';
  return `<div class="rr"><div class="flex1 col g4"><b>${esc(l.name)}</b><span class="t12 slate">${esc(l.desc)}</span></div><span class="w112 r slate">${money(l.total)}</span><b class="w112 r">${n ? money(n) : '0'}</b><span class="w160 r">${tag}</span></div>`; }).join('')}
<div class="rr tot"><b class="flex1">ยอดรวมสุทธิ (Total Allocated)</b><span class="w112 r">${money(p.req)}</span><b class="w112 r big2">${money(tot)}</b><b class="w160 r">${cut > 0 ? '+' : ''}${money(cut)} (${cut > 0 ? '+' : ''}${pct(cut / p.req * 100)})</b></div></div>
${decision(Object.assign({}, p, { approved: tot }))}
<div class="dfoot" style="border-top:1px solid var(--line);padding-top:16px"><a class="mbtn" href="#/detail/${p.id}">ย้อนกลับ</a></div></div>`;
  }

  function approved(route) {
    const p = Store.byId(route.id) || Store.byId('p1'); const amt = p.approved != null ? p.approved : p.req; const d = Details.get(p);
    const ref = p.m3Ref || 'M3-CAMT-2569-' + String(800 + +p.id.slice(1) * 7).padStart(4, '0'); const at = p.m3At || '14 ต.ค. 2569, 14:45 น.';
    const sent = [['กองคลังและการเงิน', `ได้รับยอดจัดสรรงบประมาณสุทธิ ${money(amt)}`], ['หน่วยพัสดุและจัดซื้อจัดจ้าง CAMT', 'รับรายการและขอบเขตครุภัณฑ์ที่ปรับปรุง'], ['คณะกรรมการพิจารณางบประมาณ', 'บันทึกตอบรับตามมติที่ประชุม วาระที่ 4.2'], ['เจ้าของโครงการ (หน่วยงานผู้ขอ)', 'บันทึกประวัติและส่งสรุปผลทางอีเมลเรียบร้อย']];
    return `<div class="row g8 t12" style="margin-bottom:24px"><img src="assets/crumb-list.svg" alt=""><a class="slate" href="#/home">รายการคำขอ</a><img src="assets/crumb-chevron-7.svg" alt=""><a class="slate" href="#/detail/${p.id}">${esc(p.code)}</a><img src="assets/crumb-chevron-7.svg" alt=""><b>ส่งคำตอบรับสำเร็จ</b></div>
<div class="agrid"><div class="col g24 minw0"><div class="card2 pad30 col g12"><span class="okc">✓</span><h1 class="h1" style="font-size:26px">ส่งคำตอบรับและยืนยันการจัดสรรงบประมาณสำเร็จ</h1>
<p class="slate">ข้อมูลโครงการและผลการอนุมัติงบประมาณถูกส่งต่อไปยังโมดูล 3 (งานแผนนำเข้า Excel จับคู่รหัส Smart Office) เรียบร้อยแล้วพร้อมส่งต่อฝ่ายที่เกี่ยวข้อง</p>
<div class="two bord2"><div class="col g4"><span class="t12 slate">เลขที่อ้างอิงโมดูล 3</span><b>${ref}</b></div><div class="col g4"><span class="t12 slate">เวลาจัดส่ง</span><b>${at}</b></div></div></div>
<div class="card2"><div class="ch"><b class="t16">⇄ สถานะการส่งต่อข้อมูล (ส่งต่อโมดูล 3)</b><span class="green sb">✓ สมบูรณ์ 4/4 ส่วน</span></div>
${sent.map((x) => `<div class="sendrow"><div class="col flex1"><b>${x[0]}</b><span class="t12 slate">${x[1]}</span></div><span class="green">✓ ส่งต่อสำเร็จ</span></div>`).join('')}</div>
<div class="row between"><button class="lnk sb" data-action="openDoc" data-v="${ref}">เปิดดูรายละเอียดเอกสารฉบับทางการในโมดูล 3 ↗</button><a class="mbtn fill" href="#/home">← กลับสู่หน้ารายการคำขอ</a></div></div>
<div class="col g16"><div class="card2"><div class="ch"><b class="t16">สรุปโครงการ</b><span class="green t12">● อนุมัติแล้ว</span></div><div class="pad20 col g4"><span class="t12 slate">${esc(p.code)}</span><b>${esc(p.name)}${d.subtitle ? ` (${esc(d.subtitle)})` : ''}</b><span class="t12 slate">${esc(p.unitLabel)}</span></div>
<div class="pad20 col g4" style="border-top:1px solid var(--line)"><span class="t12 slate">วงเงินอนุมัติสุทธิ</span><div><b class="big">${money(amt)}</b> <span class="slate">บาท</span></div></div></div>
<div class="card2 pad20 col g12"><b class="t16">ขั้นตอนถัดไป (Next steps)</b>${[['กองคลังและการเงิน', `ตัดยอดงบประมาณสุทธิ ${money(amt)} บาท เข้าระบบบัญชี`], ['หน่วยพัสดุและจัดซื้อจัดจ้าง', 'ดำเนินการจัดซื้อตามรายการที่ปรับปรุง'], ['เจ้าของโครงการ', 'รับทราบผลทางอีเมล และติดตามสถานะในระบบ']].map((x, i) => `<div class="row g12" style="align-items:flex-start"><span class="num1">${i + 1}</span><div class="col"><b>${x[0]}</b><span class="t12 slate">${x[1]}</span></div></div>`).join('')}</div></div></div>`;
  }
  g.Pages = Object.assign(g.Pages || {}, { detail, reduced, approved, revised });
})(typeof window !== 'undefined' ? window : globalThis);
