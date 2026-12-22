/* Hash router + event delegation. data-action (click) / data-change / data-input call Actions[name](el, value, event). */
(function () {
  const ROUTES = ['home', 'action', 'reduced', 'revised', 'approved', 'notifications', 'classify', 'draft', 'meeting', 'pending', 'ai', 'completeness'];
  function parse() {
    const [a, b, c] = (location.hash || '#/home').replace(/^#\/?/, '').split('/');
    if (a === 'detail') return { name: 'detail', id: b || 'p2' };
    if (a === 'reduced') return { name: 'reduced', id: b || 'p1' };
    if (a === 'revised') return { name: 'revised', id: b || 'p10' };
    if (a === 'approved') return { name: 'approved', id: b || 'p1' };
    if (a === 'draft' && b === 'list') return { name: 'draftList', cat: c || 'all' };
    return { name: ROUTES.includes(a) ? a : 'home' };
  }
  function render() {
    const app = document.getElementById('app'); const route = parse(); window.__route = route;
    const ae = document.activeElement; const id = ae && ae.id; const pos = ae && ae.selectionStart;
    const sy = window.scrollY;
    const page = Pages[route.name] ? Pages[route.name](route) : `<div class="empty">หน้านี้กำลังปรับให้ตรงกับ Figma</div>`;
    app.innerHTML = C.shell(route, page);
    if (id) { const el = document.getElementById(id); if (el) { el.focus(); try { if (pos != null) el.setSelectionRange(pos, pos); } catch (e) {} } }
    window.scrollTo(0, sy);
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-action]');
    const stop = e.target.closest('[data-stop]');
    if (!t) { if (!stop && Store.get().ui.pop) Store.set((s) => { s.ui.pop = null; }); return; }
    if (t.dataset.action === 'closeModalBg' && e.target !== t) return;
    const f = Actions[t.dataset.action]; if (!f) return;
    if (t.tagName === 'A' && !t.getAttribute('href')) e.preventDefault();
    f(t, null, e);
  });
  document.addEventListener('change', (e) => { const t = e.target.closest('[data-change]'); if (!t) return; const f = Actions[t.dataset.change]; if (f) f(t, t.value, e); });
  document.addEventListener('input', (e) => { const t = e.target.closest('[data-input]'); if (!t) return; const f = Actions[t.dataset.input]; if (f) f(t, t.value, e); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') Store.set((s) => { s.ui.pop = null; s.ui.modal = null; }); });
  window.addEventListener('hashchange', () => { Store.set((s) => { s.ui.modal = null; s.ui.pop = null; }); window.scrollTo(0, 0); });
  Store.init(); Store.subscribe(render); render();
})();
