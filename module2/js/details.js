/* Per-request detail content (line items, attachments, 3-year history).
   Teaching Materials (p2) and Computer Lab (p1) use the Figma content; every other request gets
   generated sample content whose line items always add up to the requested amount. */
(function (g) {
  const r1k = (n) => Math.round(n / 1000) * 1000;
  const r10k = (n) => Math.round(n / 10000) * 10000;
  const CAT_DESC = { '1': 'ค่าวัสดุ อุปกรณ์การศึกษา ตำรา และซอฟต์แวร์วิชาการ', '2': 'ค่าใช้จ่ายบริหารจัดการ ครุภัณฑ์ และระบบสนับสนุน', '3': 'ค่าใช้จ่ายโครงการวิจัยและเผยแพร่ผลงาน', '4': 'โครงการตามแผนยุทธศาสตร์วิทยาลัย', '5': 'กิจกรรมทำนุบำรุงศาสนา ศิลปะ และวัฒนธรรม' };
  const OWNERS = ['ผศ.ดร. นฤดล ศิลปากร (หัวหน้าสาขา)', 'อ.ดร. ปวีณา ใจดี (ผู้ประสานงานหลักสูตร)', 'นายสิทธิศักดิ์ พรหมมาศ (หัวหน้าแล็บ)', 'นางสาวกนกพร วงศ์ใหญ่ (หัวหน้างาน)'];
  const FIGMA = {
    p2: {
      subtitle: 'อุปกรณ์และสื่อการเรียนการสอนสาขาแอนิเมชัน', unitFull: 'สาขาวิชาแอนิเมชันและวิชวลเอฟเฟกต์', unitLine: 'วิทยาลัยศิลปะ สื่อ และเทคโนโลยี (CAMT) • สาขาวิชาแอนิเมชัน(Animation )',
      owner: 'ผศ.ดร. นฤดล ศิลปากร (หัวหน้าสาขา)', submitted: '11 ต.ค. 2569',
      why: 'เพื่อจัดซื้อสิทธิ์การใช้งานซอฟต์แวร์มาตรฐานอุตสาหกรรมสำหรับห้องปฏิบัติการดิจิทัลคอนเทนต์ (Digital Content Lab) และเครื่องมือตรวจจับสัญญาณการเคลื่อนไหว (Motion Capture) รองรับหลักสูตรปรับปรุงปีการศึกษา 2569–2570 และโครงการส่งเสริมศักยภาพนักศึกษาเพื่อการแข่งขันในระดับนานาชาติ สอดคล้องกับแผนยุทธศาสตร์พลิกโฉมมหาวิทยาลัย (Reinventing University)',
      lines: () => SEED.lineItems.map((l) => ({ name: l.name, desc: l.desc, qty: l.qty, price: l.price, total: l.total })),
      docs: [['pdf', 'TOR_Teaching_Materials_2026.pdf', 'เอกสารข้อกำหนดขอบเขตงาน (TOR) • 2.4 MB'], ['pdf', 'Quotation_Vendor_VFX.pdf', 'ใบเสนอราคาและคุณลักษณะคู่ค้า 3 ราย • 1.8 MB'], ['xls', 'Comparison_Price_Table.xlsx', 'ตารางเปรียบเทียบสืบราคากลางอ้างอิง • 850 KB']],
      hist: [[2566, 780000, 760000], [2567, 820000, 790000], [2568, 850000, 610000]],
    },
    p1: {
      subtitle: 'ปรับปรุงห้องปฏิบัติการคอมพิวเตอร์กราฟิกและแอนิเมชัน',
      lines: () => SEED.reducedItems.map((l) => ({ name: l.name, desc: l.desc, qty: '', price: null, total: l.req })),
      committee: { who: 'ผศ.ดร. นิ้งโหน่ง โหน่งนิ้ง', role: 'ประธานกรรมการจัดสรรงบประมาณ CAMT', at: '14 ต.ค. 2569 • 14:30 น.',
        note: '“ปรับลดงบประมาณรายการจอภาพมอนิเตอร์และชุดเก้าอี้ Ergonomic เนื่องจากจากการตรวจสอบคลังพัสดุส่วนกลาง สามารถเบิกจ่ายและใช้ครุภัณฑ์สภาพสมบูรณ์เดิมจากอาคาร B ร่วมได้ จึงพิจารณาอนุมัติเฉพาะส่วน Workstation ประสิทธิภาพสูงสำหรับการเรนเดอร์กราฟิก 3D และงาน Visual Effects ให้อยู่ในกรอบงบประมาณยุทธศาสตร์ CAMT ประจำปี 2569”', summary: 'ปรับลดรายการครุภัณฑ์ซ้ำซ้อน' },
    },
  };
  function get(p) {
    const f = FIGMA[p.id] || {}; const idx = +p.id.slice(1);
    let lines = p.lines ? p.lines.map((l) => Object.assign({}, l)) : f.lines ? f.lines() : null;
    if (!lines) {
      const a = r1k(p.req * 0.7); const b = p.req - a;
      lines = [{ name: p.name, desc: 'รายการหลักของโครงการตามคำขอ', qty: '1 ชุด', price: a, total: a },
        { name: 'ค่าดำเนินการ ติดตั้ง และวัสดุสิ้นเปลือง', desc: 'ค่าใช้จ่ายประกอบเพื่อให้โครงการดำเนินการได้ครบถ้วน', qty: '1 งาน', price: b, total: b }];
    }
    const hist = f.hist || (p.prevReq != null ? [[2566, r10k(p.prevReq * 0.9), r10k(p.prevReq * 0.88)], [2567, r10k(p.prevReq * 0.95), r10k(p.prevReq * 0.92)], [2568, p.prevReq, p.prevActual]] : null);
    const slug = p.name.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') || p.code.slice(-3);
    return {
      subtitle: f.subtitle || '', unitFull: f.unitFull || p.unitLabel, unitLine: f.unitLine || 'วิทยาลัยศิลปะ สื่อ และเทคโนโลยี (CAMT) • ' + p.unitLabel,
      owner: f.owner || OWNERS[idx % OWNERS.length], submitted: f.submitted || p.date, catDesc: CAT_DESC[p.cat], why: f.why || p.why || '—',
      lines, hist, committee: p.committee || f.committee || null,
      docs: f.docs || [['pdf', 'TOR_' + slug + '.pdf', 'เอกสารข้อกำหนดขอบเขตงาน (TOR) • 1.2 MB'], ['pdf', 'Quotation_' + slug + '.pdf', 'ใบเสนอราคาจากผู้ขาย • 0.9 MB']],
    };
  }
  /* draft adjustment of a line: stored per request as [{mode:'%'|'บาท', v}] */
  function lineNew(l, a) { if (!a || !a.v) return l.total; return Math.max(0, a.mode === '%' ? l.total * (1 + a.v / 100) : l.total + a.v); }
  g.Details = { get, lineNew };
})(typeof window !== 'undefined' ? window : globalThis);
