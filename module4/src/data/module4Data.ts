import { ProjectItem, INITIAL_DEPARTMENTS, isProjectClosed, isProjectOverdue } from './mockData';

/**
 * Standardized Thai Expense Sub-category Taxonomy for Cross-Project Reporting (Module 4)
 * Answers real-user feedback on formal Thai categorization & querying itemized expenses across projects.
 */
export interface StandardizedExpenseLine {
  exCode: string;
  expenseGroup: 'งบดำเนินงาน' | 'งบบุคลากร' | 'งบลงทุน' | 'งบอุดหนุนและรายจ่ายอื่น';
  subCategory: string;
  ratio: number;
}

export const EXPENSE_TAXONOMY_GROUPS: Record<string, StandardizedExpenseLine[]> = {
  academic: [
    { exCode: 'EX018', expenseGroup: 'งบดำเนินงาน', subCategory: 'ค่าจ้างเหมาบริการและวิทยากร', ratio: 0.38 },
    { exCode: 'EX005', expenseGroup: 'งบดำเนินงาน', subCategory: 'ค่าอาหารว่างและเครื่องดื่มการประชุม/อบรม', ratio: 0.22 },
    { exCode: 'EX014', expenseGroup: 'งบดำเนินงาน', subCategory: 'ค่าวัสดุการศึกษาและฝึกอบรม', ratio: 0.25 },
    { exCode: 'EX004', expenseGroup: 'งบดำเนินงาน', subCategory: 'ค่าพาหนะและเบี้ยเลี้ยงเดินทางไปราชการ', ratio: 0.15 },
  ],
  research: [
    { exCode: 'EX017', expenseGroup: 'งบบุคลากร', subCategory: 'ค่าตอบแทนผู้ช่วยวิจัยและนักวิจัยสมทบ', ratio: 0.42 },
    { exCode: 'EX020', expenseGroup: 'งบดำเนินงาน', subCategory: 'ค่าลงทะเบียนและตีพิมพ์ผลงานวิชาการนานาชาติ', ratio: 0.24 },
    { exCode: 'EX004', expenseGroup: 'งบดำเนินงาน', subCategory: 'ค่าพาหนะและที่พักนำเสนอผลงานวิชาการ', ratio: 0.21 },
    { exCode: 'EX014', expenseGroup: 'งบลงทุน', subCategory: 'ค่าวัสดุวิจัยและซอฟต์แวร์เฉพาะทาง', ratio: 0.13 },
  ],
  student: [
    { exCode: 'EX005', expenseGroup: 'งบดำเนินงาน', subCategory: 'ค่าอาหารและเครื่องดื่มกิจกรรมนักศึกษา', ratio: 0.30 },
    { exCode: 'EX004', expenseGroup: 'งบดำเนินงาน', subCategory: 'ค่าพาหนะและที่พักเดินทางไปราชการ/ประกวด', ratio: 0.32 },
    { exCode: 'EX018', expenseGroup: 'งบดำเนินงาน', subCategory: 'ค่าจ้างเหมาบริการจัดกิจกรรมและสถานที่', ratio: 0.23 },
    { exCode: 'EX012', expenseGroup: 'งบอุดหนุนและรายจ่ายอื่น', subCategory: 'เงินรางวัลและทุนสนับสนุนโครงงานนักศึกษา', ratio: 0.15 },
  ],
  admin: [
    { exCode: 'EX018', expenseGroup: 'งบดำเนินงาน', subCategory: 'ค่าจ้างเหมาบริการและบำรุงรักษาระบบ', ratio: 0.40 },
    { exCode: 'EX014', expenseGroup: 'งบดำเนินงาน', subCategory: 'ค่าวัสดุและอุปกรณ์สำนักงาน', ratio: 0.28 },
    { exCode: 'EX031', expenseGroup: 'งบลงทุน', subCategory: 'ค่าครุภัณฑ์คอมพิวเตอร์และปรับปรุงห้องปฏิบัติการ', ratio: 0.20 },
    { exCode: 'EX005', expenseGroup: 'งบดำเนินงาน', subCategory: 'ค่าอาหารรับรองและประสานงานองค์กร', ratio: 0.12 },
  ],
  service: [
    { exCode: 'EX018', expenseGroup: 'งบดำเนินงาน', subCategory: 'ค่าตอบแทนวิทยากรและผู้เชี่ยวชาญบริการวิชาการ', ratio: 0.36 },
    { exCode: 'EX004', expenseGroup: 'งบดำเนินงาน', subCategory: 'ค่าพาหนะและลงพื้นที่ถ่ายทอดเทคโนโลยี', ratio: 0.26 },
    { exCode: 'EX005', expenseGroup: 'งบดำเนินงาน', subCategory: 'ค่าอาหารและเครื่องดื่มผู้เข้าร่วมอบรม', ratio: 0.22 },
    { exCode: 'EX014', expenseGroup: 'งบดำเนินงาน', subCategory: 'ค่าวัสดุจัดทำคู่มือและสื่อการเรียนรู้', ratio: 0.16 },
  ],
};

export function getProjectExpenseBreakdown(project: ProjectItem) {
  const lines = EXPENSE_TAXONOMY_GROUPS[project.category] || EXPENSE_TAXONOMY_GROUPS.academic;
  return lines.map((line) => ({
    ...line,
    allocatedAmount: Math.round(project.allocated * line.ratio),
    spentAmount: Math.round(project.spent * line.ratio),
  }));
}

export const ALL_STANDARD_SUBCATEGORIES = Array.from(
  new Set(
    Object.values(EXPENSE_TAXONOMY_GROUPS)
      .flat()
      .map((item) => item.subCategory)
  )
);

/**
 * Vice Dean Supervision Portfolios (รองคณบดี 3 สายงานตามโครงสร้างจริง)
 */
export interface ViceDeanPortfolio {
  id: 'academic_curriculum' | 'admin_strategy' | 'research_inter';
  title: string;
  viceDeanName: string;
  description: string;
  unitCodes: string[];
}

export const VICE_DEAN_PORTFOLIOS: ViceDeanPortfolio[] = [
  {
    id: 'academic_curriculum',
    title: 'รองคณบดีฝ่ายวิชาการและพัฒนาหลักสูตร',
    viceDeanName: 'ผศ.ดร. รัศมิ์ลภัส สุตีคา',
    description: 'กำกับดูแลหน่วยงานสนับสนุนการศึกษา ศูนย์ DITC และหลักสูตร ป.ตรี-โท-เอก ทั้งหมด',
    unitCodes: [
      'EDU-01', 'EDU-02', 'EDU-03', 'EDU-05', 'DITC', 'ACA',
      'PHD-KMI', 'PHD-DTM', 'MST-KMI', 'MST-SE',
      'MST-DTM-MIT', 'MST-DTM-HLT', 'MST-DTM-EDU', 'MST-DTM-CBE', 'MST-DTM-GAM', 'MST-DTM-ANI', 'MST-DTM-TOU', 'MST-DTM-CEN',
      'BSC-SE', 'BSC-ANI', 'BSC-MMIT', 'BSC-DG', 'BSC-DII', 'BSC-DF',
    ],
  },
  {
    id: 'admin_strategy',
    title: 'รองคณบดีฝ่ายบริหาร นโยบายและแผน',
    viceDeanName: 'ผศ.ดร. พัฒนพงษ์ บริหารและแผน',
    description: 'กำกับดูแลงานบุคคล ธุรการ ระบบสารสนเทศ อาคารสถานที่ แผนงาน และคลังพัสดุ',
    unitCodes: ['ADM-01', 'ADM-02', 'ADM-03', 'ADM-04', 'PLN-01', 'FIN-01', 'FIN-02', 'CEN', 'STR'],
  },
  {
    id: 'research_inter',
    title: 'รองคณบดีฝ่ายวิจัย นวัตกรรมและวิเทศสัมพันธ์',
    viceDeanName: 'รศ.ดร. ชัยวัฒน์ วิจัยและนวัตกรรม',
    description: 'กำกับดูแลงานวิจัย ห้องปฏิบัติการวิจัย ศูนย์ WIL & BRIDGE และงานวิเทศสัมพันธ์',
    unitCodes: ['RES-01', 'RES-02', 'EDU-04', 'MST-DTM-LAB'],
  },
];

/**
 * Unit Head Persona Presets (หัวหน้าหน่วยงาน — รองรับทั้งผู้ดูแลหลายหน่วย และหัวหน้าหน่วยเดี่ยว)
 */
export interface UnitHeadPersona {
  id: string;
  label: string;
  personName: string;
  position: string;
  unitCodes: string[];
  note: string;
}

export const UNIT_HEAD_PERSONAS: UnitHeadPersona[] = [
  {
    id: 'finance_procurement',
    label: 'หัวหน้างานคลังและพัสดุ (ดูแล 2 หน่วยควบ)',
    personName: 'คุณพิมพ์นภัส คลังและพัสดุ',
    position: 'หัวหน้าหน่วยการเงินและบัญชี + หัวหน้าหน่วยพัสดุ',
    unitCodes: ['FIN-01', 'FIN-02'],
    note: 'ตัวอย่างกรณีหัวหน้างานดูแลหลายหน่วยงานย่อยควบคู่กัน สามารถสลับดูรายหน่วยหรือดูภาพรวมทั้ง 2 หน่วยได้',
  },
  {
    id: 'hr_unit',
    label: 'หัวหน้าหน่วยบริหารงานบุคคล (HR)',
    personName: 'คุณศิริพร งานบุคคล',
    position: 'หัวหน้าหน่วยบริหารงานบุคคล (ADM-01)',
    unitCodes: ['ADM-01'],
    note: 'แสดงข้อมูลเฉพาะงาน HR เพื่อตอบโจทย์หัวหน้าหน่วยงานที่ต้องการรู้ยอดได้รับและยอดเบิกจ่ายของหน่วยตนเอง',
  },
  {
    id: 'bsc_se',
    label: 'ประธานหลักสูตรวิศวกรรมซอฟต์แวร์ (BSC-SE)',
    personName: 'รศ.ดร. อนันต์ วรคุณากร',
    position: 'ประธานหลักสูตรวิศวกรรมซอฟต์แวร์ (BSC-SE)',
    unitCodes: ['BSC-SE'],
    note: 'มุมมองประธานหลักสูตรในการติดตามโครงการของหลักสูตรตลอดปีงบประมาณ 2569',
  },
  {
    id: 'pr_marketing',
    label: 'หัวหน้าหน่วยประชาสัมพันธ์ (PR & Marketing)',
    personName: 'คุณกฤติยา ประชาสัมพันธ์',
    position: 'หัวหน้าหน่วยประชาสัมพันธ์ (EDU-03)',
    unitCodes: ['EDU-03'],
    note: 'ติดตามกิจกรรมประชาสัมพันธ์และสื่อสารองค์กรรายเดือนและรายโครงการ',
  },
];

/**
 * Carry-Over Projects Metadata (`งบเหลื่อมปี` - 5th Confirmation Option at Q4 Year-End)
 * Explicitly requested in real-user audio so Executives see in Module 4 why unclosed year-end projects carried over.
 */
export interface CarryOverMeta {
  isCarryOver: boolean;
  carryOverAmount: number;
  targetFiscalYear: string;
  targetQuarter: string;
  approvalStatus: 'อนุมัติขอเหลื่อมปีแล้ว' | 'รอเสนอคณะกรรมการการเงิน';
  reason: string;
}

const CARRY_OVER_SEED: Record<string, Omit<CarryOverMeta, 'carryOverAmount'>> = {
  'PRJ-2569-SE01': {
    isCarryOver: true,
    targetFiscalYear: '2570',
    targetQuarter: 'Q1 ปีงบ 2570 (ต.ค.-ธ.ค. 2569)',
    approvalStatus: 'อนุมัติขอเหลื่อมปีแล้ว',
    reason: 'ผู้รับมอบครุภัณฑ์/สัญญาห้องปฏิบัติการส่งมอบและตรวจรับงวดสุดท้ายในเดือน ต.ค. 2569',
  },
  'PRJ-2569-STU01': {
    isCarryOver: true,
    targetFiscalYear: '2570',
    targetQuarter: 'Q1 ปีงบ 2570 (ต.ค.-ธ.ค. 2569)',
    approvalStatus: 'อนุมัติขอเหลื่อมปีแล้ว',
    reason: 'ค่ายพัฒนาซอฟต์แวร์และรอบชิงชนะเลิศจัดขึ้นต่อเนื่องข้ามรอบปิดบัญชีเดือน ก.ย.',
  },
  'PRJ-2569-RES01': {
    isCarryOver: true,
    targetFiscalYear: '2570',
    targetQuarter: 'Q1 ปีงบ 2570 (ต.ค.-ธ.ค. 2569)',
    approvalStatus: 'รอเสนอคณะกรรมการการเงิน',
    reason: 'อยู่ระหว่างรอผลตอบรับการตีพิมพ์วารสารระดับนานาชาติ (Scopus Q1)',
  },
};

export function getCarryOverMeta(project: ProjectItem): CarryOverMeta | null {
  const remaining = Math.max(0, project.allocated - project.spent);
  if (remaining <= 0) return null;

  const seeded = CARRY_OVER_SEED[project.code];
  if (seeded) {
    return {
      ...seeded,
      carryOverAmount: remaining,
    };
  }

  // Also include projects explicitly flagged via runtime confirmation or EDU-04/DITC large projects
  if (project.isCarryOver) {
    return {
      isCarryOver: true,
      carryOverAmount: project.carryOverAmount ?? remaining,
      targetFiscalYear: '2570',
      targetQuarter: 'Q1 ปีงบ 2570 (ต.ค.-ธ.ค. 2569)',
      approvalStatus: 'อนุมัติขอเหลื่อมปีแล้ว',
      reason: project.carryOverReason || 'เลื่อนใช้ยอดคงเหลือต่อเนื่องในไตรมาส 1 ปีงบประมาณถัดไป',
    };
  }

  return null;
}

/**
 * Central Reserve Breakdown & Imprest Cash Advance Contracts (grounded in CAMT XLSX structure: สัญญา งยย. & SMOF)
 */
export const CENTRAL_RESERVE_BREAKDOWN = {
  returnedToCentral: 503847,       // คืนเข้ากองกลางเรียบร้อยแล้ว (จากโครงการปิดเสร็จสิ้น)
  pendingCloseReview: 244929,      // ปิดโครงการแล้วรอการเงิน/พัสดุตรวจตัดยอดสุดท้าย
  carriedOverReserve: 0,           // คำนวณแบบ real-time จากโครงการที่ยื่นขอเหลื่อมปี
  unallocatedFacultyReserve: 2701224, // งบกลางสำรองจ่ายคณะที่ยังไม่ได้จัดสรร
};

export interface ImprestContractItem {
  contractNo: string;
  loanType: string;
  borrowerName: string;
  supervisorName: string;
  deptCode: string;
  smofNo: string;
  loanAmount: number;
  repaidAmount: number;
  outstandingAmount: number;
  dueDateLabel: string;
  overdueDays: number;
}

export const IMPREST_ADVANCE_CONTRACTS: ImprestContractItem[] = [
  {
    contractNo: 'งยย.69/014',
    loanType: 'เงินยืมทดรองจ่ายกิจกรรมนักศึกษา (WIL)',
    borrowerName: 'ดร. นันทกร พรพิมล',
    supervisorName: 'หัวหน้าหน่วยกิจการนักศึกษาและศิษย์เก่าสัมพันธ์',
    deptCode: 'EDU-02',
    smofNo: 'SMOF-69-0118',
    loanAmount: 145000,
    repaidAmount: 98500,
    outstandingAmount: 46500,
    dueDateLabel: '12 มิ.ย. 2569',
    overdueDays: 9,
  },
  {
    contractNo: 'งยย.69/019',
    loanType: 'เงินยืมทดรองจ่ายเดินทางไปราชการต่างประเทศ',
    borrowerName: 'ศ.ดร. สมชาย มงคลศิลป์',
    supervisorName: 'หัวหน้าหน่วยวิจัย',
    deptCode: 'RES-01',
    smofNo: 'SMOF-69-0142',
    loanAmount: 128000,
    repaidAmount: 120200,
    outstandingAmount: 7800,
    dueDateLabel: '15 มิ.ย. 2569',
    overdueDays: 6,
  },
  {
    contractNo: 'งยย.69/023',
    loanType: 'เงินยืมทดรองจ่ายค่าจัดซื้อวัสดุและจัดอบรม',
    borrowerName: 'รศ.ดร. อนันต์ วรคุณากร',
    supervisorName: 'ประธานหลักสูตร SE',
    deptCode: 'BSC-SE',
    smofNo: 'SMOF-69-0167',
    loanAmount: 84540,
    repaidAmount: 84540,
    outstandingAmount: 0,
    dueDateLabel: '28 มิ.ย. 2569',
    overdueDays: 0,
  },
  {
    contractNo: 'งยย.69/028',
    loanType: 'เงินยืมทดรองจ่ายประชาสัมพันธ์สัญจร',
    borrowerName: 'คุณกฤติยา ประชาสัมพันธ์',
    supervisorName: 'หัวหน้าหน่วย PR',
    deptCode: 'EDU-03',
    smofNo: 'SMOF-69-0181',
    loanAmount: 40000,
    repaidAmount: 18500,
    outstandingAmount: 21500,
    dueDateLabel: '25 มิ.ย. 2569',
    overdueDays: 0,
  },
];

export interface UnitStatsRow {
  code: string;
  name: string;
  en: string;
  projectCount: number;
  allocated: number;
  spent: number;
  remaining: number;
  utilizationPct: number;
  overdueCount: number;
  carryOverCount: number;
  carryOverAmount: number;
  closedCount: number;
}

export function computeUnitStats(projects: ProjectItem[]): UnitStatsRow[] {
  return INITIAL_DEPARTMENTS.map((dept) => {
    const deptProjects = projects.filter((p) => p.dept.includes(`(${dept.code})`));
    const allocated = deptProjects.reduce((acc, p) => acc + p.allocated, 0);
    const spent = deptProjects.reduce((acc, p) => acc + p.spent, 0);
    const remaining = Math.max(0, allocated - spent);
    const utilizationPct = allocated > 0 ? (spent / allocated) * 100 : 0;
    const overdueCount = deptProjects.filter((p) => isProjectOverdue(p)).length;
    const carryOverProjects = deptProjects.filter((p) => getCarryOverMeta(p) !== null);
    const carryOverAmount = carryOverProjects.reduce(
      (acc, p) => acc + (getCarryOverMeta(p)?.carryOverAmount || 0),
      0
    );
    const closedCount = deptProjects.filter((p) => isProjectClosed(p)).length;

    return {
      code: dept.code,
      name: dept.name,
      en: dept.en,
      projectCount: deptProjects.length,
      allocated,
      spent,
      remaining,
      utilizationPct,
      overdueCount,
      carryOverCount: carryOverProjects.length,
      carryOverAmount,
      closedCount,
    };
  });
}

export type ProjectIssueCategory = 'unstarted' | 'delayed' | 'carry_over' | 'none';

export interface ProjectHealthDiagnostic {
  issueCategory: ProjectIssueCategory;
  shortStatus: string;
  reasonDetail: string;
  isOnCostOnTime: boolean;
}

export function getProjectHealthDiagnostic(project: ProjectItem): ProjectHealthDiagnostic {
  const carry = getCarryOverMeta(project);
  if (carry) {
    return {
      issueCategory: 'carry_over',
      shortStatus: 'ขอเหลื่อมปี',
      reasonDetail: carry.reason,
      isOnCostOnTime: false,
    };
  }
  if (project.spent <= 0 && project.allocated > 0 && project.quarter !== 'q4') {
    return {
      issueCategory: 'unstarted',
      shortStatus: 'ยังไม่เริ่มเบิก (0.00%)',
      reasonDetail: 'ยังไม่พบรายการเบิกจ่ายหรือส่งเรื่องจัดซื้อจัดจ้างในระบบ',
      isOnCostOnTime: false,
    };
  }
  if (isProjectOverdue(project)) {
    return {
      issueCategory: 'delayed',
      shortStatus: 'ล่าช้ากว่าแผน',
      reasonDetail: 'เบิกจ่ายต่ำกว่าเกณฑ์แผนประจำงวด / อยู่ระหว่างรอเอกสารตรวจรับ',
      isOnCostOnTime: false,
    };
  }
  if (isProjectClosed(project)) {
    return {
      issueCategory: 'none',
      shortStatus: 'ปิดโครงการตรงเวลา',
      reasonDetail: 'ดำเนินงานแล้วเสร็จสมบูรณ์และเบิกจ่ายครบถ้วน',
      isOnCostOnTime: true,
    };
  }
  return {
    issueCategory: 'none',
    shortStatus: 'ตามแผน (On Cost)',
    reasonDetail: 'ดำเนินงานและเบิกจ่ายเป็นไปตามกรอบวงเงิน',
    isOnCostOnTime: true,
  };
}

export interface ExecutiveHealthSummary {
  totalCount: number;
  onCostOnTimeCount: number;
  onCostOnTimePct: number;
  problemCount: number;
  problemPct: number;
  unstartedCount: number;
  delayedCount: number;
  carryOverCount: number;
  carryOverAmount: number;
  roleModelUnits: UnitStatsRow[];
  supportNeededUnits: UnitStatsRow[];
}

export function computeExecutiveHealth(projects: ProjectItem[]): ExecutiveHealthSummary {
  const totalCount = projects.length;
  let onCostOnTimeCount = 0;
  let unstartedCount = 0;
  let delayedCount = 0;
  let carryOverCount = 0;
  let carryOverAmount = 0;

  projects.forEach((p) => {
    const diag = getProjectHealthDiagnostic(p);
    if (diag.isOnCostOnTime) {
      onCostOnTimeCount += 1;
    } else if (diag.issueCategory === 'unstarted') {
      unstartedCount += 1;
    } else if (diag.issueCategory === 'delayed') {
      delayedCount += 1;
    } else if (diag.issueCategory === 'carry_over') {
      carryOverCount += 1;
      carryOverAmount += getCarryOverMeta(p)?.carryOverAmount || 0;
    }
  });

  const problemCount = Math.max(0, totalCount - onCostOnTimeCount);
  const onCostOnTimePct = totalCount > 0 ? (onCostOnTimeCount / totalCount) * 100 : 0;
  const problemPct = totalCount > 0 ? (problemCount / totalCount) * 100 : 0;

  const units = computeUnitStats(projects).filter((u) => u.projectCount > 0);
  const roleModelUnits = [...units]
    .sort((a, b) => b.utilizationPct - a.utilizationPct)
    .slice(0, 3);
  const supportNeededUnits = [...units]
    .sort((a, b) => a.utilizationPct - b.utilizationPct)
    .slice(0, 3);

  return {
    totalCount,
    onCostOnTimeCount,
    onCostOnTimePct,
    problemCount,
    problemPct,
    unstartedCount,
    delayedCount,
    carryOverCount,
    carryOverAmount,
    roleModelUnits,
    supportNeededUnits,
  };
}

export type PolicyActionType = 'increase' | 'maintain' | 'reduce';

export interface UnitYearEndPolicyRow extends UnitStatsRow {
  requestedAmount: number;
  approvalRatioPct: number;
  policyAction: PolicyActionType;
  policyLabel: 'ควรเพิ่มงบปีหน้า' | 'ควรคงกรอบงบเดิม' | 'ควรปรับลด/เกลี่ยกรอบงบ';
  policyReason: string;
}

export interface YearEndPolicySummary {
  totalRequested: number;
  totalApproved: number;
  totalSpent: number;
  totalRemaining: number;
  approvalRatePct: number;
  disbursementRatePct: number;
  units: UnitYearEndPolicyRow[];
  increaseCount: number;
  maintainCount: number;
  reduceCount: number;
}

export function computeYearEndPolicySummary(
  projects: ProjectItem[],
  facultyApprovedTotal = 10000000
): YearEndPolicySummary {
  const baseUnits = computeUnitStats(projects).filter((u) => u.projectCount > 0);
  const units: UnitYearEndPolicyRow[] = baseUnits.map((u, idx) => {
    // Realistic unit request premium (+10% to +25% over approved budget) deterministic per unit code
    const upliftFactor = 1.12 + ((u.code.charCodeAt(0) + idx) % 14) * 0.01;
    const requestedAmount = Math.round((u.allocated * upliftFactor) / 100) * 100;
    const approvalRatioPct = requestedAmount > 0 ? (u.allocated / requestedAmount) * 100 : 100;

    let policyAction: PolicyActionType = 'maintain';
    let policyLabel: UnitYearEndPolicyRow['policyLabel'] = 'ควรคงกรอบงบเดิม';
    let policyReason = 'เบิกจ่ายตามแผน (On Cost · On Time) รักษาระดับกรอบงบประมาณเดิมในปี 2570';

    if (u.utilizationPct >= 88 && u.overdueCount === 0 && u.carryOverCount === 0) {
      policyAction = 'increase';
      policyLabel = 'ควรเพิ่มงบปีหน้า';
      policyReason = 'เบิกจ่ายสูงและปิดงานตรงเวลา มีศักยภาพรองรับภารกิจเพิ่มเติมในปีงบ 2570';
    } else if (u.utilizationPct < 55 || u.overdueCount >= 2 || u.carryOverCount > 0) {
      policyAction = 'reduce';
      policyLabel = 'ควรปรับลด/เกลี่ยกรอบงบ';
      policyReason =
        u.carryOverCount > 0
          ? 'มีรายการขอเหลื่อมปีสะสม ควรเกลี่ยงบส่วนที่ยังไม่ได้เบิกและจัดสรรแบบแบ่งงวด'
          : 'เบิกจ่ายต่ำกว่าเกณฑ์หรือปิดงานช้า ควรทบทวนขนาดกรอบงบและตั้งแผนไตรมาสล่วงหน้า';
    }

    return {
      ...u,
      requestedAmount,
      approvalRatioPct,
      policyAction,
      policyLabel,
      policyReason,
    };
  });

  const unitAllocSum = units.reduce((s, u) => s + u.allocated, 0);
  const reserveFactor = unitAllocSum > 0 ? facultyApprovedTotal / unitAllocSum : 1;
  const totalRequested = Math.round(
    units.reduce((s, u) => s + u.requestedAmount, 0) * Math.max(1, reserveFactor * 0.94)
  );
  const totalApproved = facultyApprovedTotal;
  const totalSpent = units.reduce((s, u) => s + u.spent, 0);
  const totalRemaining = Math.max(0, totalApproved - totalSpent);

  return {
    totalRequested,
    totalApproved,
    totalSpent,
    totalRemaining,
    approvalRatePct: totalRequested > 0 ? (totalApproved / totalRequested) * 100 : 100,
    disbursementRatePct: totalApproved > 0 ? (totalSpent / totalApproved) * 100 : 0,
    units,
    increaseCount: units.filter((u) => u.policyAction === 'increase').length,
    maintainCount: units.filter((u) => u.policyAction === 'maintain').length,
    reduceCount: units.filter((u) => u.policyAction === 'reduce').length,
  };
}


