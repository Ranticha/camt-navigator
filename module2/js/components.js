/* Shared layout + widgets (Figma: Aside 36:478, Header 2053:115, category popup 46:2519, urgency dropdown 2134:71). */
(function (g) {
  const { esc } = U;
  const S = () => Store.get();
  const NAV = [
    ['#/home', 'รายการคำขอ', ['home', 'action', 'detail', 'reduced', 'approved', 'classify', 'completeness', 'ai']],
    ['#/notifications', 'การแจ้งเตือน', ['notifications']],
    ['#/draft', 'โหมดร่าง', ['draft', 'draftList']],
    ['#/meeting', 'โหมดประชุม', ['meeting', 'pending']],
  ];
  const navCount = (i) => [S().projects.length, Store.actionItems().length, (S().draft && S().draft.sets ? S().draft.sets.length : 0), Store.unresolved().length][i];

  function shell(route, inner) {
    return `<div class="shell">
<aside class="aside"><div>
  <div class="brand"><div class="brand-logo"><img src="assets/camt-logo.png" alt=""></div><div class="col flex1"><div class="brand-t1">ระบบตรวจสอบงบประมาณ</div><div class="brand-t2">Budget Verification</div></div></div>
  <div class="role-wrap"><div class="role"><div class="role-k">บทบาทปัจจุบัน (Role)</div><div class="role-v">ผู้ตรวจสอบงบประมาณ (Budget Verifier)</div><div class="role-s">วิทยาลัยศิลปะ สื่อ และเทคโนโลยี (CAMT)</div></div></div>
  <nav class="nav">${NAV.map((n, i) => `<a class="${n[2].includes(route.name) ? 'on' : ''}" href="${n[0]}"><span>${n[1]}</span><span class="n${i === 1 ? ' alert' : ''}">${navCount(i)}</span></a>`).join('')}</nav>
</div>
<div class="aside-foot"><a data-action="help">ช่วยเหลือและคู่มือ (Help)</a><a data-action="resetDemo">ออกจากระบบ (Sign out)</a></div></aside>
<div class="main-col"><header class="top">
  <div class="top-l"><div class="row g8"><span class="top-k">งบประมาณ:</span><span class="top-v">งบประมาณ 2569</span></div>
    <span class="top-k">· ปิดรับคำขออีก 14 วัน</span>
    <div class="top-steps"><span class="k">ขั้นตอน:</span><span class="row g8"><i class="dot"></i><span class="s">1. วางแผน</span></span><img src="assets/step-chevron.svg" alt=""><span class="s">2. อนุมัติ</span><img src="assets/step-chevron.svg" alt=""><span class="s">3. ส่งต่อโมดูล 3</span></div></div>
  <div class="top-r"><a class="bell" href="#/notifications"><img src="assets/bell.svg" alt="การแจ้งเตือน"><i></i></a>
    <div class="user"><div class="user-t"><span class="user-n">พี่น้ำมนต์</span><span class="user-r">เจ้าหน้าที่วิทยาลัยศิลปะ สื่อ และเทคโนโลยี</span></div><div class="avatar"><img src="assets/user.svg" alt=""></div></div></div>
</header>
<main class="content">${inner}</main></div></div>${modal(route)}${S().ui.toast ? `<div class="toast">${esc(S().ui.toast)}</div>` : ''}`;
  }

  const crumbs = (a, b) => `<div class="crumbs"><span>${a}</span><img src="assets/crumb-chevron.svg" alt=""><span class="cur">${b}</span></div>`;
  const pageHead = (crumbA, crumbB, title, subParts, right) => `<div class="ph"><div class="col g4">${crumbs(crumbA, crumbB)}<h1 class="h1">${title}</h1>
<div class="ph-sub">${subParts.map((s, i) => (i ? '<span>•</span>' : '') + `<span>${s}</span>`).join('')}</div></div><div class="row g8">${right || ''}</div></div>`;

  /* select rendered like the Figma "Options" box; a transparent native <select> sits on top */
  const selectBox = (label, value, opts, change, extra) => `<label class="select ${extra || ''}"><span>${esc(label)}</span><img src="assets/chevron-down-small.svg" alt="">
<select data-change="${change}">${opts.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;

  /* category popup (46:2519). mode = 'filter' | 'assign' */
  function catPopup(mode) {
    const u = S().ui; const open = u.catOpen || { '1': true, '2': true }; const q = (u.catQ || '').trim();
    const match = (t) => !q || t.includes(q);
    const leaf = (c, s) => `<button class="cp-leaf ${mode === 'filter' && u.cat === c.id && u.sub === s ? 'on' : ''}" data-action="pickCat" data-mode="${mode}" data-cat="${c.id}" data-sub="${esc(s)}">${esc(s)}</button>`;
    const cats = SEED.CATS.map((c) => {
      const label = c.id + '. ' + c.name; const isOpen = !!open[c.id] || !!q;
      const groups = c.groups.map(([gname, subs]) => { const ls = subs.filter((s) => match(s) || match(label)); if (!ls.length) return '';
        return `<div class="cp-group">${gname ? `<div class="cp-gname">${esc(gname)}</div>` : ''}<div class="cp-leaves">${ls.map((s) => leaf(c, s)).join('')}</div></div>`; }).join('');
      if (q && !match(label) && !groups) return '';
      return `<div class="cp-cat"><div class="cp-head ${mode === 'filter' && u.cat === c.id && u.sub === 'all' ? 'on' : ''}"><button class="cp-fold" data-action="toggleCatOpen" data-cat="${c.id}"><img src="assets/${isOpen && c.groups.length ? 'folder-open' : 'folder'}.svg" alt=""></button>
<button class="cp-name" data-action="pickCat" data-mode="${mode}" data-cat="${c.id}" data-sub="all">${esc(label)}</button><span class="cp-pick">${mode === 'filter' && u.cat === c.id && u.sub === 'all' ? 'เลือกอยู่' : 'เลือก'}</span></div>
${isOpen ? groups : ''}</div>`;
    }).join('');
    return `<div class="catpop" data-stop="1"><div class="cp-top"><div class="row between"><b>เลือกหมวดหมู่หัวข้อโครงการ</b><span class="cp-year">ปี 2569 - 2570</span></div>
<div class="cp-search"><img src="assets/search-small.svg" alt=""><input id="catQ" data-input="catQ" value="${esc(u.catQ || '')}" placeholder="ค้นหาหมวดหมู่หัวข้อโครงการ..."></div></div>
<div class="cp-body">${mode === 'filter' ? `<button class="cp-all ${u.cat === 'all' ? 'on' : ''}" data-action="pickCat" data-mode="filter" data-cat="all" data-sub="all"><span>ทั้งหมด</span>${u.cat === 'all' ? '<span>เลือกอยู่</span>' : ''}</button>` : ''}${cats}</div>
<div class="cp-foot"><span>แสดงหมวดหมู่หัวข้อโครงการทั้งหมด</span><button data-action="collapseCats">ยุบทั้งหมด</button></div></div>`;
  }

  /* urgency dropdown (2134:71) */
  const urgPopup = (p) => `<div class="urgpop" data-stop="1"><p class="up-k">ความเร่งด่วน (หน่วยงานเลือกเอง)</p>${SEED.URG.map((x) => `<button class="up-opt ${p.urgency === x ? 'on' : ''}" data-action="setUrg" data-id="${p.id}" data-v="${x}"><span class="up-pill u-${x}">${x}</span><span class="flex1"></span>${p.urgency === x ? '<span class="up-check">✓</span>' : ''}</button>`).join('')}</div>`;

  function modal(route) {
    const m = S().ui.modal; if (!m) return '';
    const body = (g.Modals && g.Modals[m.type]) ? g.Modals[m.type](m, route) : '';
    return body ? `<div class="overlay" data-action="closeModalBg">${body}</div>` : '';
  }
  g.C = { shell, crumbs, pageHead, selectBox, catPopup, urgPopup };
})(typeof window !== 'undefined' ? window : globalThis);
