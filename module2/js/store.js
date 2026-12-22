/* Single source of truth. Every figure on every page is computed from state.projects + state.framework,
   so editing the framework, a classification, an urgency or a decision updates all pages at once. */
(function (g) {
  const KEY = 'bv-module2-state-v8';
  let state = null; const subs = [];
  const UI_DEFAULTS = () => ({
    tab: 'all', q: '', unit: 'all', type: 'all', cat: 'all', sub: 'all', urg: 'all', page: 1, perPage: 10,
    modal: null, pop: null, toast: '', openSelect: null,
  });
  const canStore = () => { try { return typeof localStorage !== 'undefined'; } catch (e) { return false; } };
  function fresh() { const s = SEED.initial(); s.ui = UI_DEFAULTS(); return s; }
  function load() {
    if (canStore()) { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.projects && s.projects.length) { s.ui = Object.assign(UI_DEFAULTS(), s.ui || {}); return s; } } catch (e) {} }
    return fresh();
  }
  function save() { if (!canStore()) return; try { const c = JSON.parse(JSON.stringify(state)); c.ui.modal = null; c.ui.pop = null; c.ui.toast = ''; c.ui.openSelect = null; localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} }
  function init() { state = load(); state.ui.modal = null; state.ui.pop = null; state.ui.toast = ''; }
  const get = () => state;
  function set(fn) { fn(state); save(); subs.forEach((f) => f(state)); }
  function reset() { state = fresh(); save(); subs.forEach((f) => f(state)); }
  const subscribe = (f) => subs.push(f);

  const sum = (a, f) => a.reduce((t, x, i) => t + (f ? f(x, i) : x), 0);
  const byId = (id) => state.projects.find((p) => p.id === id);
  const cat = (id) => SEED.CATS.find((c) => c.id === id);
  const isApproved = (p) => p.status === 'approved' || p.status === 'reduced';

  function totals() {
    const P = state.projects, fw = state.framework;
    const requested = sum(P, (p) => p.req);
    const approved = sum(P.filter(isApproved), (p) => p.approved || 0);
    const over = requested - fw;
    const cutSoFar = sum(P.filter(isApproved), (p) => Math.max(0, p.req - (p.approved || 0)));
    return { fw, requested, approved, over, overPct: fw ? (requested / fw) * 100 : 0, usedPct: fw ? (approved / fw) * 100 : 0,
      cutSoFar, needCut: Math.max(0, over - cutSoFar), count: P.length };
  }
  const counts = () => { const c = { all: state.projects.length }; SEED.TABS.slice(1).forEach(([k]) => { c[k] = state.projects.filter((p) => p.status === k).length; }); return c; };
  const unresolved = () => state.projects.filter((p) => p.status !== 'approved');
  const actionItems = () => state.projects.filter((p) => p.status === 'returned' || p.status === 'reduced');
  const unclassified = () => state.projects.filter((p) => !p.type);

  function catTotals() {
    return SEED.CATS.map((c) => { const P = state.projects.filter((p) => p.cat === c.id);
      return { c, req: sum(P, (p) => p.req), ap: sum(P.filter(isApproved), (p) => p.approved || 0), n: P.length }; });
  }
  function unitRows() {
    return SEED.UNITS.map((u) => { const P = state.projects.filter((p) => p.unit === u.name);
      return Object.assign({}, u, { n: P.length, req: u.state === 'sent' ? sum(P, (p) => p.req) : null }); });
  }
  function fixedVariable() {
    const F = sum(state.projects.filter((p) => p.type === 'F'), (p) => p.req), V = sum(state.projects.filter((p) => p.type === 'V'), (p) => p.req);
    const t = F + V; return { F, V, total: t, fPct: t ? (F / t) * 100 : 0, vPct: t ? (V / t) * 100 : 0, unclassified: sum(unclassified(), (p) => p.req) };
  }

  function filtered() {
    const u = state.ui; const q = (u.q || '').trim().toLowerCase();
    return state.projects.filter((p) => (u.tab === 'all' || p.status === u.tab) && (u.unit === 'all' || p.unit === u.unit) &&
      (u.type === 'all' || (u.type === 'U' ? !p.type : p.type === u.type)) && (u.cat === 'all' || p.cat === u.cat) &&
      (u.sub === 'all' || p.sub === u.sub) && (u.urg === 'all' || p.urgency === u.urg) &&
      (!q || (p.name + ' ' + p.code + ' ' + p.unitLabel).toLowerCase().includes(q)));
  }
  g.Store = { init, get, set, reset, subscribe, sum, byId, cat, isApproved, totals, counts, unresolved, actionItems, unclassified, catTotals, unitRows, fixedVariable, filtered };
})(typeof window !== 'undefined' ? window : globalThis);
