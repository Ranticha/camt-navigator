/* Cross-module adapter (M1 → M2 → M3). The modules do not share data at runtime, so this file only holds the
   conversion rules that docs/data-flow.md lists as mismatches: unit codes, expense categories, fiscal year,
   default urgency and the quarterly plan. Pure functions, no DOM and no store access; works in browser and Node. */
(function (g) {
  /* Fiscal year of record. M1 computes its own (2570); M2 and M3 run on 2569. The source year is kept in srcFiscalYear. */
  const FISCAL_YEAR = 2569;
  const DEFAULT_URGENCY = 'ปกติ';

  /* One row per unit: M1 id · M2 unit name · M3 code. null = the module has no such unit. */
  const UNIT_MAP = [
    { m1: 'se', m2: null, m3: 'SE', name: 'หลักสูตรวิศวกรรมซอฟต์แวร์' }, // M2 has no SE unit
    { m1: 'edu', m2: 'งานบริการการศึกษา', m3: 'EDU' },
    { m1: 'stu', m2: 'งานพัฒนานักศึกษา', m3: 'STU' },
    { m1: 'intl', m2: 'งานวิเทศสัมพันธ์', m3: 'IRD' },
    { m1: null, m2: 'หลักสูตรคอมพิวเตอร์กราฟิก', m3: null },
    { m1: null, m2: 'หลักสูตรแอนิเมชัน', m3: 'AFX' },
    { m1: null, m2: 'ศูนย์นวัตกรรมสารสนเทศ', m3: 'COM' },
    { m1: null, m2: 'ฝ่ายอาคารสถานที่', m3: 'BD' },
    { m1: null, m2: 'หน่วยบริการวิชาการ', m3: null },
    { m1: null, m2: 'สาขาการจัดการนวัตกรรมดิจิทัล', m3: 'KIM' },
    { m1: null, m2: 'งานบริหารทั่วไป', m3: 'SC' },
    { m1: null, m2: 'สาขาวิชาดิจิทัลเกมและสื่อโต้ตอบ', m3: 'DG' },
    { m1: null, m2: 'ศูนย์ดิจิทัลมีเดียและเทคโนโลยีสร้างสรรค์', m3: null },
    { m1: null, m2: 'งานประชาสัมพันธ์', m3: null },
    { m1: null, m2: 'งานการเงิน การคลังและพัสดุ', m3: 'FIN' },
    { m1: null, m2: 'งานบริหารงานวิจัยและบริการวิชาการ', m3: 'RE' },
    { m1: null, m2: 'สาขาวิชาการออกแบบประสบการณ์ดิจิทัล', m3: null },
    { m1: null, m2: 'งานทำนุบำรุงศิลปวัฒนธรรม', m3: null },
    { m1: null, m2: 'ศูนย์ความเป็นเลิศด้านสื่อสร้างสรรค์', m3: null },
  ];
  const unitBy = (k, v) => v == null ? null : UNIT_MAP.find((u) => u[k] === v) || null;
  const unitByM1 = (id) => unitBy('m1', id);
  const unitByM2Name = (name) => unitBy('m2', name);
  const m3CodeOfM2Unit = (name) => { const u = unitByM2Name(name); return u ? u.m3 : null; };

  /* M1 expense group / category name → M2 category id ('1'..'5') and sub-category. First matching rule wins. */
  const CAT_RULES = [
    [/วิจัย/, '3', 'งบดำเนินงาน'],
    [/ยุทธศาสตร์/, '4', null],
    [/ทำนุ|ศิลป|วัฒนธรรม/, '5', null],
    [/ครุภัณฑ์|ลงทุน|licence|software/i, '2', 'งบลงทุน'],
    [/นักศึกษา|ทุน/, '1', 'การพัฒนานักศึกษา'],
    [/กระบวนวิชา|หลักสูตร|ค่าตอบแทน|สอน/, '1', 'ต้นทุนหลักสูตร'],
    [/วัสดุ|ใช้สอย|ดำเนินงาน|รับรอง|โครงการในหน่วยงาน/, '2', 'งบดำเนินงาน'],
  ];
  const FALLBACK_CAT = ['2', 'งบดำเนินงาน'];
  function mapCategory(name) {
    const n = String(name || '');
    const r = CAT_RULES.find((x) => x[0].test(n));
    return r ? { cat: r[1], sub: r[2] } : { cat: FALLBACK_CAT[0], sub: FALLBACK_CAT[1] };
  }

  const num = (x) => { const n = +x; return isFinite(n) ? n : 0; };
  const itemTotal = (it) => {
    const subs = Array.isArray(it.subs) ? it.subs : [];
    const s = subs.reduce((t, x) => t + num(x.qty) * num(x.price), 0);
    return s || (Array.isArray(it.monthly) ? it.monthly.reduce((t, v) => t + num(v), 0) : 0);
  };

  /* Quarterly plan from an M1 request (same rule as BudgetServer.quarterPlan: Q1 = ต.ค.–ธ.ค.). */
  function quarterPlanM1(r) {
    const q = [0, 0, 0, 0]; const d = (r && r.data) || {};
    if (r && r.formType === 'project') {
      (d.items || []).forEach((it) => (it.monthly || []).slice(0, 12).forEach((v, i) => { q[Math.floor(i / 3)] += num(v); }));
    } else {
      (d.cats || []).forEach((c) => (c.rows || []).forEach((row) => (row.q || []).slice(0, 4).forEach((v, i) => { q[i] += num(v); })));
    }
    return q;
  }

  /* Scale a plan to a target total (e.g. after M2 reduced the request); the rounding remainder goes to the last non-empty quarter.
     No usable plan → split evenly. */
  function scalePlan(plan, total) {
    const t = Math.round(num(total) * 100) / 100; const base = (plan || []).map(num); const sum = base.reduce((a, b) => a + b, 0);
    let out = sum > 0 ? base.map((v) => Math.round(v / sum * t * 100) / 100) : [0, 1, 2, 3].map(() => Math.round(t / 4 * 100) / 100);
    let last = 3; if (sum > 0) while (last > 0 && !base[last]) last--;
    out[last] = Math.round((out[last] + (t - out.reduce((a, b) => a + b, 0))) * 100) / 100;
    return out;
  }

  /* M1 approved request (BudgetServer.approve) → an M2 projects[] entry. */
  function m1ToM2(r, o) {
    o = o || {};
    const d = r.data || {}; const u = unitByM1(r.unitId);
    const per = {};
    const add = (n, v) => { per[n] = (per[n] || 0) + v; };
    if (r.formType === 'project') (d.items || []).forEach((it) => add(it.category, itemTotal(it)));
    else (d.cats || []).forEach((c) => { const t = (c.rows || []).reduce((s, row) => s + num(row.req), 0); if (t > 0) add(c.name, t); });
    const top = Object.keys(per).sort((a, b) => per[b] - per[a])[0];
    const m = mapCategory(top);
    const seq = String(r.number || '').match(/(\d+)$/);
    const fy = o.fiscalYear || FISCAL_YEAR;
    const req = num(r.total);
    return {
      code: 'REQ-' + fy + '-CAMT-' + (seq ? seq[1].slice(-3).padStart(3, '0') : '000'),
      srcKey: r.number, srcId: r.id, srcFiscalYear: r.fiscalYear, fiscalYear: fy,
      name: r.title || (d.project && d.project.name) || '',
      unit: u && u.m2 ? u.m2 : (u ? u.name : r.unitId), unitLabel: r.unitName || (u && u.name) || r.unitId,
      unitInM2: !!(u && u.m2),
      cat: m.cat, sub: m.sub, type: null, urgency: DEFAULT_URGENCY,
      req, status: 'pending', approved: null,
      qPlan: quarterPlanM1(r),
      lines: r.formType === 'project'
        ? (d.items || []).map((it) => ({ name: it.name, cat: it.category, total: itemTotal(it) })) : undefined,
    };
  }

  /* M2 project accepted/approved → the fields M3 needs (gen() item). Returns { ok:false, reason } for units M3 does not have. */
  function m2ToM3(p, o) {
    o = o || {};
    const code = m3CodeOfM2Unit(p.unit);
    if (!code) return { ok: false, reason: 'หน่วยงาน "' + p.unit + '" ไม่มีรหัสหน่วยใน M3' };
    const approved = p.approved != null ? num(p.approved) : num(p.req);
    const plan = scalePlan(p.qPlan, approved);
    return {
      ok: true,
      unit: code, code: p.code, name: p.name, approved,
      plan, conf: plan.slice(), act: [0, 0, 0, 0],
      fiscalYear: o.fiscalYear || FISCAL_YEAR,
    };
  }

  /* M2 does not talk to M3. M2 hands approved requests to Smart Office (the central system); M3 then reads Smart Office.
     Rows for the Smart Office file: every approved request with its approved amount and quarterly plan.
     unitCode is the M3 unit code, blank when M3 has no matching unit (Smart Office / planning staff match it by hand). */
  const SO_HEADER = ['รหัสคำขอ', 'ชื่อโครงการ', 'รหัสหน่วย', 'หน่วยงาน', 'ปีงบประมาณ', 'ยอดที่ขอ (บาท)', 'ยอดอนุมัติ (บาท)', 'แผน ไตรมาส 1', 'แผน ไตรมาส 2', 'แผน ไตรมาส 3', 'แผน ไตรมาส 4'];
  function smartOfficeRows(projects, o) {
    const fy = (o && o.fiscalYear) || FISCAL_YEAR;
    return (projects || []).filter((p) => p.status === 'approved').map((p) => {
      const approved = p.approved != null ? num(p.approved) : num(p.req); const plan = scalePlan(p.qPlan, approved);
      return [p.code, p.name, m3CodeOfM2Unit(p.unit) || '', p.unit, fy, num(p.req).toFixed(2), approved.toFixed(2)].concat(plan.map((v) => v.toFixed(2)));
    });
  }

  /* Accepts what M1 returns for requests (array, or { requests: [...] }); keeps approved ones that carry their data. */
  function m1Import(json, o) {
    const list = Array.isArray(json) ? json : (json && (json.requests || json.items)) || [];
    const ok = list.filter((r) => r && r.status === 'approved' && r.data);
    return { projects: ok.map((r) => m1ToM2(r, o)), ignored: list.length - ok.length };
  }

  g.Interop = { SO_HEADER, smartOfficeRows, m1Import, FISCAL_YEAR, DEFAULT_URGENCY, UNIT_MAP, unitByM1, unitByM2Name, m3CodeOfM2Unit, mapCategory, quarterPlanM1, scalePlan, m1ToM2, m2ToM3 };
  if (typeof module !== 'undefined' && module.exports) module.exports = g.Interop;
})(typeof window !== 'undefined' ? window : globalThis);
