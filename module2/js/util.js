/* Formatting helpers. Rule: no ฿ symbol, unit "บาท" after the number, 2 decimals for money and %. */
(function (g) {
  const comma = (s) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const money = (n) => {
    const neg = n < 0; const [i, d] = Math.abs(n).toFixed(2).split('.');
    return (neg ? '-' : '') + comma(i) + '.' + d;
  };
  const baht = (n) => money(n) + ' บาท';
  const mb = (n) => (n / 1e6).toFixed(2) + ' ล้านบาท';
  const pct = (n) => (isFinite(n) ? n : 0).toFixed(2) + '%';
  const signed = (n) => (n > 0 ? '+' : n < 0 ? '-' : '') + money(Math.abs(n));
  const signedPct = (n) => (n > 0 ? '+' : n < 0 ? '-' : '') + Math.abs(n).toFixed(2) + '%';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  g.U = { money, baht, mb, pct, signed, signedPct, esc, clone };
})(typeof window !== 'undefined' ? window : globalThis);
