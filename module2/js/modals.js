/* Modals: แก้ไขกรอบงบประมาณ (Figma 2174:2), ส่งกลับไปแก้ไขที่ Module 1 (2117:19). */
(function (g) {
  const { esc, money, baht } = U;
  const S = () => Store.get();
  const parseAmt = (v) => { const n = parseFloat(String(v).replace(/[^\d.]/g, '')); return isFinite(n) ? n : NaN; };

  function framework(m) {
    const t = Store.totals(); const nv = parseAmt(m.val); const ok = isFinite(nv) && nv > 0;
    const diff = ok ? t.requested - nv : 0;
    const need = !ok || nv === t.fw ? 'ยังไม่เปลี่ยน' : baht(Math.max(0, t.requested - nv - t.cutSoFar));
    return `<div class="modal fw" role="dialog" aria-modal="true">
<div class="col g4"><p class="fw-h">แก้ไขกรอบงบประมาณที่จัดสรร</p><p class="fw-s">ปีงบประมาณ 2569 · มีผลกับทุกหน้า (ภาพรวม, โหมดร่าง, โหมดประชุม) ทันทีหลังบันทึก</p></div>
<div class="col g6"><p class="fw-l">กรอบงบปัจจุบัน</p><div class="fw-in cur"><span>${money(t.fw)}</span><span class="flex1"></span><em>บาท</em></div></div>
<div class="col g6"><p class="fw-l">กรอบงบใหม่</p><label class="fw-in new"><input id="fwVal" data-input="fwVal" inputmode="decimal" value="${esc(m.val)}"><em>บาท</em></label>
<p class="fw-hint">กรอกเป็นบาท 2 ตำแหน่งทศนิยม · หรือเลือกปรับ: <button data-action="fwStep" data-v="500000">+ 500,000.00 บาท</button>  |  <button data-action="fwStep" data-v="-500000">− 500,000.00 บาท</button></p></div>
<div class="fw-impact"><p class="k">ผลกระทบที่คำนวณให้ทันที</p>
<div class="row"><span class="flex1">ยอดที่หน่วยงานขอรวม</span><b>${baht(t.requested)}</b></div>
<div class="row"><span class="flex1">ส่วนต่างจากกรอบใหม่</span><b class="${diff > 0 ? 'red' : 'green'}">${!ok ? '—' : diff > 0 ? 'เกิน ' + baht(diff) : 'ต่ำกว่ากรอบ ' + baht(-diff)}</b></div>
<div class="row"><span class="flex1">จำนวนรายการที่ต้องปรับลดเพิ่ม</span><b>${need}</b></div></div>
<div class="col g6"><p class="fw-l">เหตุผลที่แก้ไข (จำเป็นต้องระบุ)</p><textarea id="fwReason" class="fw-ta" data-input="fwReason" placeholder="เช่น คณะกรรมการอนุมัติเพิ่มกรอบจากมติประชุมครั้งที่ …">${esc(m.reason || '')}</textarea>
${m.err ? `<p class="t12 red">${esc(m.err)}</p>` : ''}</div>
<p class="t12 slate">ระบบบันทึกประวัติทุกครั้ง: ผู้แก้ไข · เวลา · ค่าเดิม → ค่าใหม่ · เหตุผล และแจ้งให้ผู้ที่เกี่ยวข้องรับทราบ</p>
<div class="row g12" style="justify-content:flex-end"><button class="mbtn" data-action="closeModal">ยกเลิก</button><button class="mbtn fill" data-action="saveFramework">บันทึกกรอบงบ</button></div></div>`;
  }

  /* reason tag shown next to an item in the return list */
  const tagOf = (p) => p.m1Tag || (!p.type ? 'ยังไม่จัดประเภทค่าใช้จ่าย' : '');
  function returnM1(m) {
    const P = (id) => Store.byId(id); const list = (m.scope === 'unit' ? m.unitIds : m.selIds).map(P);
    const n = list.filter((p) => m.checked.includes(p.id)).length;
    const btn = m.scope === 'unit' ? `ส่งกลับ M1 (ทั้งหน่วย · ${n} รายการ)` : `ส่งกลับ M1 (${n} รายการ)`;
    return `<div class="modal m1" role="dialog" aria-modal="true">
<div class="m1-h"><p class="t">ส่งกลับไปแก้ไขที่ Module 1</p><p class="s">ฝ่ายแผนงานจะได้รับแจ้งเตือนและแก้ไขรายการตามข้อความที่ระบุ</p></div>
<div class="m1-b"><p class="m1-k">รูปแบบการส่งกลับ</p>
<div class="seg"><button class="${m.scope === 'unit' ? 'on' : ''}" data-action="m1Scope" data-v="unit">ส่งทั้งหน่วยงาน (${m.unitIds.length} รายการ)</button><button class="${m.scope === 'sel' ? 'on' : ''}" data-action="m1Scope" data-v="sel">ส่งเฉพาะบางรายการ (${m.selIds.length})</button></div>
<p class="m1-k">${m.scope === 'unit' ? 'รายการที่จะส่งกลับ (ทั้งหน่วยงาน — สลับเป็นเลือกบางรายการได้)' : 'รายการที่จะส่งกลับ (เฉพาะรายการที่เลือก)'}</p>
<div class="m1-list">${list.map((p) => { const tg = tagOf(p); const on = m.checked.includes(p.id);
  return `<div class="m1-item ${tg ? 'hl' : ''}"><button class="m1-cb ${on ? 'on' : ''}" data-action="m1Check" data-id="${p.id}">${on ? '✓' : ''}</button>
<div class="col flex1 minw0"><p class="n">${esc(p.name)}</p><p class="c">${esc(p.code)}</p></div>${tg ? `<span class="m1-tag">${esc(tg)}</span>` : ''}</div>`; }).join('')}</div>
<p class="m1-k">ข้อความถึงฝ่ายแผนงาน (จำเป็น)</p><textarea id="m1Msg" class="m1-msg" data-input="m1Msg">${esc(m.msg)}</textarea>${m.err ? `<p class="t12 red">${esc(m.err)}</p>` : ''}
<p class="t12 slate">${m.scope === 'unit' ? 'ส่งกลับทั้งหน่วยงานเพื่อให้ฝ่ายแผนยืนยันทุกรายการ (อนุมัติ/ชะลอ/ปรับลด) และสถานะจะเปลี่ยนเป็น “ตีกลับแก้ไข”' : 'ส่งกลับเฉพาะรายการที่เลือก และสถานะจะเปลี่ยนเป็น “ตีกลับแก้ไข”'}</p>
<label class="m1-conf"><button class="m1-cb sm ${m.c1 ? 'on' : ''}" data-action="m1Conf" data-v="c1">${m.c1 ? '✓' : ''}</button><span>ขอให้หน่วยงานยืนยันงบทั้งชีตกลับมา (ไม่ใช่เฉพาะรายการที่ปรับ)</span></label>
<label class="m1-conf"><button class="m1-cb sm ${m.c2 ? 'on' : ''}" data-action="m1Conf" data-v="c2">${m.c2 ? '✓' : ''}</button><span>ได้นัดคุยกับหน่วยงานแล้ว — ไม่ส่งตัวเลขที่ปรับลดโดยไม่ได้คุยกันก่อน</span></label></div>
<div class="m1-f"><button class="mbtn" data-action="closeModal">ยกเลิก</button><button class="mbtn fill" data-action="sendM1" ${n ? '' : 'disabled'}>${btn}</button></div></div>`;
  }

  /* build the initial modal state for ส่งกลับ M1 from a set of item ids */
  function initReturn(selIds) {
    const units = new Set(selIds.map((id) => Store.byId(id).unit));
    const unitIds = S().projects.filter((p) => units.has(p.unit)).map((p) => p.id);
    const msg = selIds.map(Store.byId).filter((p) => p.m1Msg || !p.type).map((p) => p.m1Msg || `${p.name}: กรุณาระบุประเภทค่าใช้จ่ายให้ถูกต้อง`).join(' • ');
    return { type: 'returnM1', scope: 'unit', unitIds, selIds, checked: unitIds.slice(), msg, c1: true, c2: false };
  }
  g.Modals = { framework, returnM1, initReturn, parseAmt };
})(typeof window !== 'undefined' ? window : globalThis);
