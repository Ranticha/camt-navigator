/* User actions. Each mutates the single store; every page re-renders from it. */
(function (g) {
  const set = (fn) => Store.set(fn);
  const toast = (msg) => { set((s) => { s.ui.toast = msg; }); clearTimeout(g.__tt); g.__tt = setTimeout(() => set((s) => { s.ui.toast = ''; }), 2600); };
  const decOf = (s, id) => { s.ui.dec = s.ui.dec || {}; if (!s.ui.dec[id]) { const q = s.projects.find((x) => x.id === id); s.ui.dec[id] = Object.assign({}, q && q.decDraft); } return s.ui.dec[id]; };
  const A = {
    help: () => toast('คู่มือการใช้งานจะเปิดในระบบจริง'),
    resetDemo: () => { Store.reset(); location.hash = '#/home'; toast('รีเซ็ตข้อมูลเดโมแล้ว'); },
    openModal: (el) => {
      const t = el.dataset.modal; let m;
      if (t === 'framework') m = { type: t, val: U.money(Store.get().framework), reason: '' };
      else if (t === 'returnM1') { const ids = el.dataset.ids ? el.dataset.ids.split(',') : Store.get().selected.slice(); if (!ids.length) return toast('กรุณาเลือกรายการก่อน'); m = Modals.initReturn(ids); }
      else m = Object.assign({ type: t }, el.dataset);
      set((s) => { s.ui.pop = null; s.ui.modal = m; });
    },
    fwVal: (el, v) => set((s) => { s.ui.modal.val = v; s.ui.modal.err = ''; }),
    fwReason: (el, v) => set((s) => { s.ui.modal.reason = v; s.ui.modal.err = ''; }),
    fwStep: (el) => set((s) => { const m = s.ui.modal; const n = Modals.parseAmt(m.val); m.val = U.money(Math.max(0, (isFinite(n) ? n : s.framework) + +el.dataset.v)); }),
    saveFramework: () => {
      const s0 = Store.get(); const m = s0.ui.modal; const n = Modals.parseAmt(m.val);
      if (!isFinite(n) || n <= 0) return set((s) => { s.ui.modal.err = 'กรุณากรอกกรอบงบใหม่เป็นตัวเลขมากกว่า 0'; });
      if (!(m.reason || '').trim()) return set((s) => { s.ui.modal.err = 'กรุณาระบุเหตุผลที่แก้ไข'; });
      const old = s0.framework; const v = Math.round(n * 100) / 100;
      set((s) => { s.framework = v; s.frameworkLog.push({ by: 'พี่น้ำมนต์', at: new Date().toISOString(), from: old, to: v, reason: m.reason.trim() }); s.ui.modal = null; });
      toast(`บันทึกกรอบงบ ${U.baht(v)} แล้ว`);
    },
    m1Scope: (el) => set((s) => { const m = s.ui.modal; m.scope = el.dataset.v; m.checked = (m.scope === 'unit' ? m.unitIds : m.selIds).slice(); }),
    m1Check: (el) => set((s) => { const m = s.ui.modal; const id = el.dataset.id; m.checked = m.checked.includes(id) ? m.checked.filter((x) => x !== id) : m.checked.concat(id); }),
    m1Conf: (el, v, e) => { if (e) e.preventDefault(); set((s) => { const k = el.dataset.v; s.ui.modal[k] = !s.ui.modal[k]; }); },
    m1Msg: (el, v) => set((s) => { s.ui.modal.msg = v; s.ui.modal.err = ''; }),
    sendM1: () => {
      const m = Store.get().ui.modal; const ids = (m.scope === 'unit' ? m.unitIds : m.selIds).filter((id) => m.checked.includes(id));
      if (!ids.length) return;
      if (!(m.msg || '').trim()) return set((s) => { s.ui.modal.err = 'กรุณาระบุข้อความถึงฝ่ายแผนงาน'; });
      set((s) => { s.projects.forEach((p) => { if (ids.includes(p.id)) { p.status = 'returned'; p.approved = null; p.returnMsg = m.msg.trim(); } }); s.selected = s.selected.filter((x) => !ids.includes(x)); s.ui.modal = null; });
      toast(`ส่งกลับ M1 ${ids.length} รายการแล้ว`);
    },
    closeModal: () => set((s) => { s.ui.modal = null; }),
    closeModalBg: () => set((s) => { s.ui.modal = null; }),

    /* ---- list filters ---- */
    setTab: (el) => set((s) => { s.ui.tab = el.dataset.v; s.ui.page = 1; }),
    setQ: (el, v) => set((s) => { s.ui.q = v; s.ui.page = 1; }),
    setUnit: (el, v) => set((s) => { s.ui.unit = v; s.ui.page = 1; }),
    setType: (el, v) => set((s) => { s.ui.type = v; s.ui.page = 1; }),
    setUrgFilter: (el, v) => set((s) => { s.ui.urg = v; s.ui.page = 1; }),
    setPerPage: (el, v) => set((s) => { s.ui.perPage = +v; s.ui.page = 1; }),
    goPage: (el) => set((s) => { s.ui.page = Math.max(1, +el.dataset.v); }),

    /* ---- popups ---- */
    toggleCatPop: (el) => set((s) => { const m = el.dataset.mode; s.ui.pop = s.ui.pop && s.ui.pop.kind === 'cat' && s.ui.pop.mode === m ? null : { kind: 'cat', mode: m }; s.ui.catQ = ''; }),
    toggleCatOpen: (el) => set((s) => { const o = s.ui.catOpen || { '1': true, '2': true }; o[el.dataset.cat] = !o[el.dataset.cat]; s.ui.catOpen = o; }),
    collapseCats: () => set((s) => { s.ui.catOpen = {}; }),
    catQ: (el, v) => set((s) => { s.ui.catQ = v; }),
    pickCat: (el) => {
      const { mode, cat, sub } = el.dataset;
      if (mode === 'filter') return set((s) => { s.ui.cat = cat; s.ui.sub = sub; s.ui.page = 1; s.ui.pop = null; });
      if (cat === 'all') return;
      const n = Store.get().selected.length;
      set((s) => { s.projects.forEach((p) => { if (s.selected.includes(p.id)) { p.cat = cat; p.sub = sub === 'all' ? '' : sub; } }); s.ui.pop = null; });
      toast(`กำหนดหมวด ${Store.cat(cat).name}${sub !== 'all' ? ' › ' + sub : ''} ให้ ${n} รายการแล้ว`);
    },
    toggleUrgPop: (el) => set((s) => { const id = el.dataset.id; s.ui.pop = s.ui.pop && s.ui.pop.kind === 'urg' && s.ui.pop.id === id ? null : { kind: 'urg', id }; }),
    setUrg: (el) => set((s) => { const p = s.projects.find((x) => x.id === el.dataset.id); p.urgency = el.dataset.v; s.ui.pop = null; }),
    setType1: (el, v) => set((s) => { const p = s.projects.find((x) => x.id === el.dataset.id); p.type = v || null; }),

    /* ---- selection ---- */
    toggleSel: (el) => set((s) => { const id = el.dataset.id; s.selected = s.selected.includes(id) ? s.selected.filter((x) => x !== id) : s.selected.concat(id); }),
    toggleAll: () => set((s) => {
      const list = Store.filtered(); const per = s.ui.perPage; const page = Math.min(s.ui.page, Math.max(1, Math.ceil(list.length / per)));
      const ids = list.slice((page - 1) * per, page * per).map((p) => p.id); const all = ids.every((id) => s.selected.includes(id));
      s.selected = all ? s.selected.filter((x) => !ids.includes(x)) : Array.from(new Set(s.selected.concat(ids)));
    }),
    clearSel: () => set((s) => { s.selected = []; }),

    toggleTree: (el) => set((s) => { const o = s.ui.treeOpen || { '1': true }; o[el.dataset.cat] = !o[el.dataset.cat]; s.ui.treeOpen = o; }),
    treeQ: (el, v) => set((s) => { s.ui.treeQ = v; }),
    treeFilter: (el) => set((s) => { const { cat, sub } = el.dataset; const same = s.ui.cat === cat && s.ui.sub === sub; s.ui.cat = same ? 'all' : cat; s.ui.sub = same ? 'all' : sub; s.ui.type = 'all'; s.ui.page = 1; }),
    treeUnclassified: () => set((s) => { s.ui.type = s.ui.type === 'U' ? 'all' : 'U'; s.ui.cat = 'all'; s.ui.sub = 'all'; s.ui.page = 1; }),
    notInFigma: (el) => toast(`ฟังก์ชัน "${el.dataset.what}" ยังไม่มีหน้าจอใน Figma`),
    /* ---- detail / reduced / approved ---- */
    adjMode: (el) => set((s) => { const p = s.projects.find((x) => x.id === el.dataset.id); p.adj = p.adj || []; p.adj[+el.dataset.i] = { mode: el.dataset.v, v: 0 }; }),
    adjStep: (el) => set((s) => { const p = s.projects.find((x) => x.id === el.dataset.id); p.adj = p.adj || []; const i = +el.dataset.i; const a = p.adj[i] || { mode: '%', v: 0 };
      const l = Details.get(p).lines[i]; const step = a.mode === '%' ? 5 : 5000; let v = (a.v || 0) + step * +el.dataset.v;
      v = a.mode === '%' ? Math.max(-100, v) : Math.max(-l.total, v); p.adj[i] = { mode: a.mode, v }; }),
    adjInput: (el, v) => set((s) => { const p = s.projects.find((x) => x.id === el.dataset.id); p.adj = p.adj || []; const i = +el.dataset.i; const a = p.adj[i] || { mode: '%', v: 0 };
      const l = Details.get(p).lines[i]; const neg = /^\s*[-−]/.test(String(v)); let n = parseFloat(String(v).replace(/[^\d.]/g, '')); if (!isFinite(n)) n = 0;
      if (neg) n = -n; /* "+50000" / "50000" = increase, "-50000" = decrease */
      n = a.mode === '%' ? Math.max(-100, n) : Math.max(-l.total, n); p.adj[i] = { mode: a.mode, v: n }; }),
    noteToggle: (el) => set((s) => { const key = el.dataset.id + ':' + el.dataset.i; s.ui.noteOpen = s.ui.noteOpen === key ? null : key; s.ui.noteText = null; s.ui.noteTag = null; }),
    noteTag: (el) => set((s) => { s.ui.noteTag = el.dataset.v; }),
    noteText: (el, v) => set((s) => { s.ui.noteText = v; }),
    noteSave: (el) => { const s0 = Store.get(); const text = (s0.ui.noteText || '').trim(); if (!text) return toast('กรุณาระบุหมายเหตุ');
      set((s) => { const p = s.projects.find((x) => x.id === el.dataset.id); p.notes = p.notes || []; p.notes[+el.dataset.i] = { tag: s.ui.noteTag || 'ขอปรับแก้', text }; s.ui.noteOpen = null; s.ui.noteText = null; }); toast('บันทึกหมายเหตุแล้ว'); },
    reduceFromDetail: (el) => { const p = Store.byId(el.dataset.id); const lines = Details.get(p).lines; const tot = lines.reduce((t, l, i) => t + Details.lineNew(l, (p.adj || [])[i]), 0);
      if (tot === p.req) return toast('กรุณาปรับยอด (ร่าง) อย่างน้อย 1 รายการก่อน');
      set((s) => { const q = s.projects.find((x) => x.id === p.id); q.status = 'reduced'; q.approved = tot; q.unitResponse = null; }); location.hash = '#/reduced/' + p.id; toast('ปรับงบเป็น ' + U.baht(tot) + ' แล้ว — รอหน่วยงานยืนยัน'); },
    holdItem: (el) => { set((s) => { const q = s.projects.find((x) => x.id === el.dataset.id); q.status = 'hold'; q.approved = null; }); location.hash = '#/home'; toast('ชะลอคำขอแล้ว'); },
    approveItem: (el) => { set((s) => { const q = s.projects.find((x) => x.id === el.dataset.id); q.status = 'approved'; q.approved = q.req; }); location.hash = '#/approved/' + el.dataset.id; },
    confirmReduced: (el) => { set((s) => { const q = s.projects.find((x) => x.id === el.dataset.id); const d = Details.get(q); q.approved = d.lines.reduce((t, l, i) => t + Details.lineNew(l, (q.adj || [])[i]), 0); q.status = 'approved'; }); location.hash = '#/approved/' + el.dataset.id; },
    /* ร่างคำตอบ: ui.dec[id] คือฟอร์มที่กำลังกรอก, project.decDraft คือร่างที่กดบันทึกไว้ (คงอยู่หลังออกจากหน้า/รีเฟรช) */
    decPick: (el) => set((s) => { const d = decOf(s, el.dataset.id); d.choice = el.dataset.v; d.err = ''; }),
    decSet: (el) => set((s) => { const d = decOf(s, el.dataset.id); d[el.dataset.k] = el.dataset.v; d.err = ''; }),
    decTpl: (el, v) => set((s) => { const d = decOf(s, el.dataset.id); d.tpl = v; if (v && !(d.reason || '').includes(v)) d.reason = ((d.reason || '').trim() ? d.reason.trim() + '\n' : '') + v; d.err = ''; }),
    decMax: (el, v) => set((s) => { decOf(s, el.dataset.id).max = v; }),
    decReason: (el, v) => set((s) => { const d = decOf(s, el.dataset.id); d.reason = v; d.err = ''; }),
    decSaveDraft: (el) => {
      const id = el.dataset.id; const p = Store.byId(id);
      set((s) => { const d = decOf(s, id); const q = s.projects.find((x) => x.id === id); q.decDraft = { choice: d.choice, action: d.action, max: d.max, tpl: d.tpl, reason: d.reason, savedAt: new Date().toISOString() }; d.err = ''; });
      toast('บันทึกร่างคำตอบของ ' + p.name + ' แล้ว (ยังไม่ได้ส่ง)');
    },
    decClearDraft: (el) => { const id = el.dataset.id; set((s) => { delete s.ui.dec[id]; delete s.projects.find((x) => x.id === id).decDraft; }); toast('ลบร่างแล้ว'); },
    decSubmit: (el) => {
      const id = el.dataset.id; const d = (Store.get().ui.dec || {})[id] || {}; const amt = +el.dataset.amt; const p = Store.byId(id);
      if (d.choice === 'accept') {
        set((s) => { const q = s.projects.find((x) => x.id === id); q.status = 'approved'; q.approved = amt; q.unitResponse = 'accept'; delete s.ui.dec[id]; delete q.decDraft; });
        location.hash = '#/approved/' + id; return;
      }
      const reason = (d.reason || '').trim(); if (!reason) return set((s) => { s.ui.dec[id].err = 'กรุณาระบุเหตุผลความจำเป็น'; });
      const action = d.action || 'reduce'; const max = Modals.parseAmt(d.max || '');
      set((s) => { const q = s.projects.find((x) => x.id === id); q.unitResponse = 'cannot';
        q.unitCannot = { action: { reduce: 'ปรับลดงบประมาณอีกรอบ', hold: 'ชะลอ (Hold / Postpone)', return: 'ตีกลับ (Return / Revise)' }[action], max: isFinite(max) ? max : null, reason };
        if (action === 'hold') { q.status = 'hold'; q.approved = null; }
        else if (action === 'return') { q.status = 'returned'; q.approved = null; q.returnMsg = reason; }
        else { q.status = 'reduced'; if (isFinite(max) && max > 0) q.approved = Math.min(max, q.req); }
        delete s.ui.dec[id]; delete q.decDraft; });
      toast(`บันทึกคำตอบ "ไม่สามารถดำเนินการได้" ของ ${p.name} แล้ว — ส่งกลับคณะกรรมการพิจารณา`);
    },
    openAgain: (el) => set((s) => { s.ui.pop = null; s.ui.modal = { type: 'again', id: el.dataset.id, notes: [], msg: '', err: '' }; }),
    againNote: (el, v) => set((s) => { const m = s.ui.modal; m.notes = m.notes || []; m.notes[+el.dataset.i] = v; m.err = ''; }),
    m1AgainMsg: (el, v) => set((s) => { s.ui.modal.msg = v; s.ui.modal.err = ''; }),
    sendM1Again: () => {
      const m = Store.get().ui.modal; const id = m.id; const notes = (m.notes || []).map((x) => (x || '').trim());
      if (!(m.msg || '').trim() && !notes.some(Boolean)) return set((s) => { s.ui.modal.err = 'กรุณาโน้ตอย่างน้อย 1 รายการ หรือระบุข้อความถึงฝ่ายแผนงาน'; });
      set((s) => { const q = s.projects.find((x) => x.id === id); const lines = Details.get(q).lines; const adj = q.adj || [];
        q.m1Targets = lines.map((l, i) => Details.lineNew(l, adj[i])); q.m1Notes = lines.map((l, i) => notes[i] || '');
        q.revHistory = (q.revHistory || []).concat(q.revision ? [q.revision] : []); delete q.revision;
        q.m1Round = (q.m1Round || 1) + 1; q.status = 'returned'; q.approved = null;
        q.returnMsg = (m.msg || '').trim() || 'กรุณาแก้ไขตามโน้ตรายการด้านล่าง'; q.adj = []; s.ui.modal = null; if (s.ui.dec) delete s.ui.dec[id]; delete q.decDraft; });
      location.hash = '#/detail/' + id; toast(`ส่งกลับ M1 อีกรอบแล้ว (รอบที่ ${Store.byId(id).m1Round})`);
    },
    /* demo only: simulate the unit fixing a returned request — uses the target amounts we sent, else largest line −10% */
    simResubmit: (el) => { const id = el.dataset.id; set((s) => { const q = s.projects.find((x) => x.id === id); const before = Details.get(q).lines;
        const after = before.map((l) => Object.assign({}, l));
        if (q.m1Targets && q.m1Targets.some((v, i) => v !== before[i].total)) after.forEach((l, i) => { if (q.m1Targets[i] != null) { l.total = q.m1Targets[i]; if (l.price != null && !/^\d+ /.test(l.qty || '')) l.price = l.total; } });
        else { const k = after.reduce((m, l, i) => (l.total > after[m].total ? i : m), 0); after[k].total = Math.round(after[k].total * 0.9); if (after[k].price != null && !/^\d+ /.test(after[k].qty || '')) after[k].price = after[k].total; }
        q.revision = { sentAt: 'รอบที่ ' + (q.m1Round || 1), sentMsg: q.returnMsg || '—', at: 'เมื่อสักครู่', by: q.unitLabel, note: (q.m1Notes && q.m1Notes.some(Boolean) ? 'แก้ไขตามโน้ต: ' + q.m1Notes.filter(Boolean).join(' / ') : 'แก้ไขตามข้อความจากฝ่ายแผนงานและแนบเอกสารเพิ่มเติมแล้ว'), before, docsAdded: ['Revised_' + q.code + '_r' + (q.m1Round || 1) + '.pdf'] };
        q.lines = after; q.req = after.reduce((t, l) => t + l.total, 0); q.status = 'pending'; q.adj = []; delete q.m1Targets; delete q.m1Notes; });
      location.hash = '#/revised/' + id; toast('หน่วยงานส่งคำขอที่แก้ไขกลับมาแล้ว (จำลอง)'); },
    shareLink: () => { try { navigator.clipboard.writeText(location.href); } catch (e) {} toast('คัดลอกลิงก์แล้ว'); },
    printPage: () => window.print(),
    openDoc: (el) => toast('เปิดเอกสาร ' + el.dataset.v + ' (ตัวอย่าง — ไม่มีไฟล์จริงในต้นแบบ)'),
    /* ---- action / notifications / completeness / AI ---- */
    setActTab: (el) => set((s) => { s.ui.actTab = el.dataset.v; }),
    setNotifTab: (el) => set((s) => { s.ui.notifTab = el.dataset.v; }),
    readNotif: (el) => set((s) => { const i = +el.dataset.i; s.notifRead = s.notifRead || []; if (!s.notifRead.includes(i)) s.notifRead.push(i); }),
    readAll: () => { set((s) => { s.notifRead = [0, 1, 2, 3, 4, 5]; }); toast('ทำเครื่องหมายอ่านแล้วทั้งหมด'); },
    setCompF: (el, v) => set((s) => { s.ui.compF = v; }),
    remindUnits: (el) => { const n = el.dataset.v ? 1 : Store.unitRows().filter((u) => u.state === 'missing').length; toast(el.dataset.v ? 'ส่งเตือน ' + el.dataset.v + ' แล้ว' : `ส่งเตือน ${n} หน่วยงานแล้ว`); },
    unitFilter: (el) => { set((s) => { Object.assign(s.ui, { unit: el.dataset.v, tab: 'all', type: 'all', cat: 'all', sub: 'all', urg: 'all', q: '', page: 1 }); }); location.hash = '#/home'; },
    showReason: (el) => toast('เหตุผล: ' + (el.dataset.v || '—')),
    finding: (el) => set((s) => { const f = s.findings.find((x) => x.id === el.dataset.id); f.status = el.dataset.v; }),
    findingM1: (el) => { const f = Store.get().findings.find((x) => x.id === el.dataset.id); if (!f.pid) return toast('ข้อสังเกตนี้ไม่ผูกกับคำขอ'); set((s) => { s.findings.find((x) => x.id === f.id).status = 'confirmed'; s.ui.modal = Modals.initReturn([f.pid]); s.ui.modal.scope = 'sel'; s.ui.modal.checked = [f.pid]; s.ui.modal.msg = f.title; }); },
    findingM1All: () => { const F = Store.get().findings.filter((f) => f.status !== 'dismissed' && f.pid); const ids = [...new Set(F.map((f) => f.pid))]; if (!ids.length) return toast('ไม่มีข้อสังเกตที่ผูกกับคำขอ');
      set((s) => { s.ui.modal = Modals.initReturn(ids); s.ui.modal.scope = 'sel'; s.ui.modal.checked = ids.slice(); s.ui.modal.msg = F.map((f) => f.title).join(' • '); }); },
    /* ---- meeting / draft ---- */
    setMTab: (el) => { const v = el.dataset.v; set((s) => { s.ui.mpage = 1; if (!['all', 'open'].includes(v)) { s.ui.tab = v; s.ui.page = 1; } });
      location.hash = v === 'all' ? (location.hash.startsWith('#/draft') ? '#/draft' : '#/meeting') : v === 'open' ? (location.hash.startsWith('#/draft') ? '#/draft/list' : '#/pending') : '#/home'; },
    setMView: (el) => set((s) => { s.ui.mview = el.dataset.v; }),
    setDCat: (el) => set((s) => { s.ui.dcat = el.dataset.v; s.ui.mpage = 1; }),
    setDCatNav: (el) => set((s) => { s.ui.dcat = el.dataset.v; s.ui.mpage = 1; }),
    mToggle: (el) => set((s) => { const id = el.dataset.id; const a = s.ui.msel || []; s.ui.msel = a.includes(id) ? a.filter((x) => x !== id) : a.concat(id); }),
    mToggleAll: (el) => set((s) => { const ids = el.dataset.ids ? el.dataset.ids.split(',') : []; const a = s.ui.msel || []; s.ui.msel = ids.every((x) => a.includes(x)) ? a.filter((x) => !ids.includes(x)) : [...new Set(a.concat(ids))]; }),
    mPage: (el) => set((s) => { s.ui.mpage = Math.max(1, +el.dataset.v); }),
    meetSet: (el) => { const v = el.dataset.v; const ids = Store.get().ui.msel || []; set((s) => { s.projects.forEach((p) => { if (ids.includes(p.id)) { p.status = v; p.approved = v === 'approved' ? (p.approved != null ? p.approved : p.draftAmt != null ? p.draftAmt : p.req) : null; } }); s.ui.msel = []; }); toast((v === 'approved' ? 'อนุมัติ ' : 'ระงับ ') + ids.length + ' รายการแล้ว'); },
    meetReturn: () => { const ids = Store.get().ui.msel || []; set((s) => { s.ui.modal = Modals.initReturn(ids); s.ui.msel = []; }); },
    draftPct: (el) => set((s) => { const c = el.dataset.cat; s.draft.pct[c] = Math.max(-100, (s.draft.pct[c] || 0) + +el.dataset.v); }),
    draftReset: () => set((s) => { s.draft.pct = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 }; s.draft.hold = []; }),
    draftSave: () => { set((s) => { const id = String.fromCharCode(65 + s.draft.sets.length); s.draft.sets.push({ id, name: 'ร่าง ' + id + ' — ชุดใหม่', pct: Object.assign({}, s.draft.pct), hold: s.draft.hold.slice() }); }); toast('บันทึกชุดร่างใหม่แล้ว'); },
    draftOpen: (el) => { set((s) => { const d = s.draft.sets.find((x) => x.id === el.dataset.id); s.draft.pct = Object.assign({ '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 }, d.pct); s.draft.hold = d.hold.slice(); }); window.scrollTo(0, 0); toast('เปิดชุดร่างมาแก้ไขแล้ว'); },
    draftUseSet: (el) => { set((s) => { s.draft.used = el.dataset.id; }); location.hash = '#/meeting'; toast('ใช้ชุดร่างในโหมดประชุมแล้ว'); },
    draftUse: () => { location.hash = '#/meeting'; toast('ใช้แผนจำลองในการนำเสนอแล้ว'); },
    draftHoldSel: () => set((s) => { (s.ui.msel || []).forEach((id) => { if (!s.draft.hold.includes(id)) s.draft.hold.push(id); }); s.ui.msel = []; }),
    draftPctSel: () => set((s) => { s.projects.forEach((p) => { if ((s.ui.msel || []).includes(p.id)) p.draftAmt = Math.round((p.draftAmt != null ? p.draftAmt : p.req) * 0.9); }); s.ui.msel = []; }),
    draftAddSel: () => { const n = (Store.get().ui.msel || []).length; Actions.draftSave(); set((s) => { s.ui.msel = []; }); toast(`เพิ่ม ${n} รายการเข้าชุดร่างใหม่แล้ว`); },
    exportCsv: () => {
      const rows = [['รหัสคำขอ', 'โครงการ', 'หน่วยงาน', 'หมวด', 'ประเภท', 'ความเร่งด่วน', 'ยอดที่ขอ (บาท)', 'ยอดอนุมัติ (บาท)', 'สถานะ']].concat(Store.filtered().map((p) => [p.code, p.name, p.unit,
        Store.cat(p.cat).name + (p.sub ? ' › ' + p.sub : ''), p.type ? SEED.TYPES[p.type] : 'ยังไม่จัดประเภท', p.urgency, p.req.toFixed(2), p.approved != null ? p.approved.toFixed(2) : '', HomeParts.STATUS_LABEL[p.status]]));
      const csv = '\ufeff' + rows.map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n');
      if (typeof document !== 'undefined' && document.createElement && typeof Blob !== 'undefined') {
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'budget-requests-2569.csv'; a.click();
      }
      g.__lastCsv = csv; toast(`ส่งออก ${rows.length - 1} รายการแล้ว`);
    },
  };
  /* M1 → M2 and M1 → M2 import and the M2 → Smart Office export, as files (the modules run on different origins and share no storage; M3 reads from Smart Office). */
  const download = (name, text, type) => { if (typeof document !== 'undefined' && document.createElement && typeof Blob !== 'undefined') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); } };
  A.exportSmartOffice = () => {
    const rows = Interop.smartOfficeRows(Store.get().projects);
    if (!rows.length) return toast('ยังไม่มีคำขอที่อนุมัติแล้วสำหรับส่งเข้า Smart Office');
    const csv = '\ufeff' + [Interop.SO_HEADER].concat(rows).map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n');
    download('m2-approved-for-smartoffice.csv', csv, 'text/csv;charset=utf-8'); g.__lastSO = csv;
    toast(`ส่งออก ${rows.length} รายการเข้า Smart Office แล้ว (M3 จะรับต่อจาก Smart Office)`);
  };
  A.importM1Text = (text) => {
    let json; try { json = JSON.parse(text); } catch (e) { return toast('ไฟล์จาก M1 ไม่ถูกต้อง (ไม่ใช่ JSON)'); }
    const r = Interop.m1Import(json); const have = new Set(Store.get().projects.map((p) => p.srcKey).filter(Boolean));
    const fresh = r.projects.filter((p) => !have.has(p.srcKey));
    set((s) => { fresh.forEach((p) => { s.projects.push(Object.assign({ id: 'p' + (s.projects.length + 1) + '-' + p.srcId, typeFromPrior: false, prevReq: null, prevActual: null, prevPct: null, ai: null, isNew: true, why: '', unitShort: p.unit, date: new Date().toLocaleDateString('th-TH'), time: '' }, p)); }); });
    toast(`นำเข้าจาก M1 ${fresh.length} รายการ` + (r.projects.length - fresh.length ? ` · ซ้ำ ${r.projects.length - fresh.length}` : '') + (r.ignored ? ` · ข้าม ${r.ignored} (ยังไม่อนุมัติ)` : ''));
  };
  A.importM1 = (el) => { const f = el.files && el.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { A.importM1Text(String(rd.result)); el.value = ''; }; rd.readAsText(f); };
  g.Actions = Object.assign(g.Actions || {}, A);
  g.Actions.__toast = toast;
})(typeof window !== 'undefined' ? window : globalThis);
