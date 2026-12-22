/* จัดประเภทโครงการ (Figma 2171:2 / 2169:554 with selection). Counts come from the data. */
(function (g) {
  const { esc, money } = U;
  const S = () => Store.get();
  function tree() {
    const u = S().ui; const open = u.treeOpen || { '1': true }; const all = S().projects; const q = (u.treeQ || '').trim();
    const cats = SEED.CATS.map((c) => {
      const items = all.filter((p) => p.cat === c.id); const label = c.id + '. ' + c.name;
      const subs = Array.from(new Set(items.map((p) => p.sub).filter(Boolean)));
      const isOpen = !!open[c.id] || (!!q && subs.some((s) => s.includes(q)));
      if (q && !label.includes(q) && !subs.some((s) => s.includes(q))) return '';
      const on = u.cat === c.id && u.sub === 'all';
      return `<div class="ct-cat"><div class="ct-head ${isOpen || on ? 'open' : ''}"><button class="ct-caret" data-action="toggleTree" data-cat="${c.id}">${isOpen ? '⌄' : '›'}</button>
<button class="ct-name" data-action="treeFilter" data-cat="${c.id}" data-sub="all">${esc(label)}</button><span class="ct-n">${items.length}</span></div>
${isOpen ? subs.map((s) => `<button class="ct-sub ${u.cat === c.id && u.sub === s ? 'on' : ''}" data-action="treeFilter" data-cat="${c.id}" data-sub="${esc(s)}"><span>${esc(s)}</span><span>${items.filter((p) => p.sub === s).length}</span></button>`).join('') : ''}</div>`;
    }).join('');
    return `<div class="ctree"><div class="row g8"><p class="ct-t">โครงสร้างประเภท</p><button class="ct-add" data-action="notInFigma" data-what="เพิ่มหมวด">+</button></div>
<input class="ct-search" id="treeQ" data-input="treeQ" value="${esc(u.treeQ || '')}" placeholder="ค้นหาหมวดประเภท...">${cats}
<button class="ct-warn ${u.type === 'U' ? 'on' : ''}" data-action="treeUnclassified"><span>⚠ ยังไม่จัดประเภท</span><b>${Store.unclassified().length}</b></button>
<p class="ct-tip">ดับเบิลคลิกชื่อหมวดเพื่อเปลี่ยนชื่อ · ลากรายการมาวางในหมวดได้ · งานแผนเพิ่ม/ลบหมวดเองได้</p>
<button class="ct-hist" data-action="notInFigma" data-what="ประวัติการจัดหมวดหมู่">ประวัติการจัดหมวดหมู่</button></div>`;
  }
  function classify() {
    const H = HomeParts; const all = S().projects;
    return `${C.pageHead('ทะเบียนคำขอ', 'งบประมาณ 2569', 'จัดประเภทโครงการ', ['วิทยาลัยศิลปะ สื่อ และเทคโนโลยี (CAMT)', 'งบประมาณ 2569'], '<button class="btn" data-action="exportCsv">ส่งออกรายการ (Export)</button>')}
<div class="sumstrip"><div><span>รายการทั้งหมด</span><b>${all.length}</b></div><div><span>ยังไม่จัดประเภท</span><b class="red">${Store.unclassified().length}</b></div><div><span>ขอรวม (บาท)</span><b class="orange">${money(Store.totals().requested)}</b></div></div>
<div class="classify">${tree()}<div class="card flex1 minw0">${H.tabs()}${H.filters()}${H.table(Store.filtered(), 'classify')}</div></div>`;
  }
  g.Pages = Object.assign(g.Pages || {}, { classify });
})(typeof window !== 'undefined' ? window : globalThis);
