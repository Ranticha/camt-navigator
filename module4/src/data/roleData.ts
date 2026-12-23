import { INITIAL_PROJECTS, isProjectClosed } from './mockData';

export type UserRole =
  | 'executive'
  | 'vice_dean'
  | 'unit_head'
  | 'budget_officer'
  | 'project_owner';

// Single Source of Truth for identifying projects & requests belonging to the Project Owner role (รศ.ดร. อนันต์ วรคุณากร)
export const isProjectOwnedByCurrentOwner = (item: {
  code?: string;
  projectCode?: string;
  dept?: string;
  deptCode?: string;
  head?: string;
  requesterName?: string;
}): boolean => {
  const code = item.code || item.projectCode || '';
  const dept = item.dept || item.deptCode || '';
  const person = item.head || item.requesterName || '';
  return (
    dept.includes('BSC-SE') ||
    code === 'PRJ-2569-DII02' ||
    code === 'PRJ-2569-STU01' ||
    code === '2569-DG-P1-001' ||
    person.includes('อนันต์')
  );
};

export interface RoleProfile {
  id: UserRole;
  label: string;
  shortLabel: string;
  userName: string;
  userTitle: string;
  icon: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  dotColor: string;
  description: string;
  capabilities: string[];
}

export const ROLE_PROFILES: Record<UserRole, RoleProfile> = {
  executive: {
    id: 'executive',
    label: 'คณบดี (ผู้บริหารระดับคณะ)',
    shortLabel: 'คณบดี',
    userName: 'ผศ.ดร. วรวิชญ์ จันทร์ฉาย',
    userTitle: 'คณบดีวิทยาลัยศิลปะ สื่อ และเทคโนโลยี (Dean)',
    icon: 'account_balance',
    accentBg: 'bg-[#eef6f0]',
    accentText: 'text-[#1d5031]',
    accentBorder: 'border-[#366847]/40',
    dotColor: 'bg-[#366847]',
    description: 'ดูภาพรวมทั้งคณะแบบ Read & Filter Only เจาะลึก 3 ระดับ ดูแนวโน้มย้อนหลัง 3–5 ปี และสถานะงบเหลื่อมปี',
    capabilities: [
      'ดูภาพรวมงบประมาณทั้งคณะ (12.00 ล้านบาท) และสรุป % เบิกจ่ายโดยไม่ต้องกดอนุมัติหรือแก้ตัวเลข',
      'เจาะลึก 3 ระดับ: ภาพรวมคณะ -> เจาะลึกรายหน่วยงาน -> รายโครงการและหมวดรายจ่ายย่อย',
      'ติดตามแนวโน้ม 3–5 ปีย้อนหลัง เปรียบเทียบไตรมาสปีนี้กับปีก่อน และสถานะโครงการขอเหลื่อมปี',
    ],
  },
  vice_dean: {
    id: 'vice_dean',
    label: 'รองคณบดี (กำกับสายงาน)',
    shortLabel: 'รองคณบดี',
    userName: 'ผศ.ดร. รัศมิ์ลภัส สุตีคา',
    userTitle: 'รองคณบดี (กำกับดูแลหน่วยงานตามสายงาน)',
    icon: 'supervised_user_circle',
    accentBg: 'bg-[#eef6f0]',
    accentText: 'text-[#1d5031]',
    accentBorder: 'border-[#366847]/40',
    dotColor: 'bg-[#366847]',
    description: 'เห็นภาพรวมคณะควบคู่ผลการเบิกจ่ายเฉพาะหน่วยงานในกำกับ พร้อมปุ่มสอบถาม/แจ้งเตือนงานแผนและหน่วย',
    capabilities: [
      'ดู Performance รายหน่วยงานเฉพาะส่วนงานที่รับผิดชอบเทียบแผนและปีที่ผ่านมา',
      'วิเคราะห์จุดติดขัดและรายการที่เบิกจ่ายต่ำกว่าเกณฑ์ในสายงานของตนเอง',
      'ส่งข้อความสอบถาม/แจ้งเตือนงานแผนหรือหัวหน้าหน่วย (Action เบา ไม่แก้ไขตัวเลขเอง)',
    ],
  },
  unit_head: {
    id: 'unit_head',
    label: 'หัวหน้าหน่วยงาน',
    shortLabel: 'หัวหน้าหน่วย',
    userName: 'หัวหน้างานบริหารและคลัง',
    userTitle: 'หัวหน้าหน่วยงาน (รองรับการดูแล 1 หรือหลายหน่วยงาน)',
    icon: 'corporate_fare',
    accentBg: 'bg-[#fff3e6]',
    accentText: 'text-[#994700]',
    accentBorder: 'border-[#e87722]/40',
    dotColor: 'bg-[#e87722]',
    description: 'แดชบอร์ดเฉพาะหน่วยงานของตนเองภายในโมดูล 4 ดูแผน-เบิกจ่ายรายเดือนและรายโครงการทั้งหมดในหน่วย',
    capabilities: [
      'ดูงบได้รับ เบิกจ่ายจริง ผูกพัน PO และยอดคงเหลือของหน่วยงานตนเอง (สลับดูหลายหน่วยที่กำกับได้)',
      'ติดตามความคืบหน้ารายเดือน (12 เดือน) และสถานะโครงการในหน่วยงานที่ครบกำหนดหรือขอเหลื่อมปี',
      'ตรวจสอบหมวดรายจ่ายย่อยภายในหน่วยงานโดยไม่ต้องสับสนกับงบภาพรวมทั้งคณะ',
    ],
  },
  budget_officer: {
    id: 'budget_officer',
    label: 'เจ้าหน้าที่งบประมาณและแผน',
    shortLabel: 'งานแผนและงบ',
    userName: 'เจ้าหน้าที่งานแผนและการเงิน',
    userTitle: 'เจ้าหน้าที่บริหารงบประมาณและแผน (Admin / Planner & Finance)',
    icon: 'calculate',
    accentBg: 'bg-[#fff3e6]',
    accentText: 'text-[#994700]',
    accentBorder: 'border-[#e87722]/40',
    dotColor: 'bg-[#e87722]',
    description: 'เห็นข้อมูลทุกชั้น ทุกหน่วยงาน พร้อมเครื่องมือปรับลด ปิดโครงการ ตรวจเงินยืม และออกรายงานเลือกคอลัมน์เอง',
    capabilities: [
      'ตรวจสอบแผน vs จ่ายจริง vs ผูกพัน PO และดำเนินการปรับลดงบ/ปิดโครงการ/คืนงบกลาง',
      'ค้นหาหมวดรายจ่ายย่อยข้ามโครงการ (เช่น ค่าอาหาร วัสดุ ครุภัณฑ์) เพื่อวางแผนกรอบงบปีถัดไป',
      'ออกรายงาน PDF/Excel/CSV แบบเลือกคอลัมน์เอง และติดตามทะเบียนสัญญาเงินยืมทดรอง',
    ],
  },
  project_owner: {
    id: 'project_owner',
    label: 'เจ้าหน้าที่โครงการ',
    shortLabel: 'เจ้าหน้าที่โครงการ',
    userName: 'รศ.ดร. อนันต์ วรคุณากร',
    userTitle: 'เจ้าหน้าที่ผู้รับผิดชอบโครงการ • สาขาวิศวกรรมซอฟต์แวร์ (SE)',
    icon: 'assignment_ind',
    accentBg: 'bg-[#ecfeff]',
    accentText: 'text-[#155e75]',
    accentBorder: 'border-[#06b6d4]/40',
    dotColor: 'bg-[#0891b2]',
    description: 'ติดตามงบโครงการของตนเอง ส่งและติดตามคำขอ 5 ขั้นตอน รวมถึงยื่นขอปิดโครงการ/คืนงบได้ทันที',
    capabilities: [
      'ดูยอดงบได้รับ ใช้จริง ผูกพัน PO และคงเหลือใช้ได้จริงของโครงการตนเอง',
      'ยื่นขอปิดโครงการและคืนงบกลางจากหน้าโครงการได้ทุกเมื่อ (พร้อมหน้าต่างยืนยันเงื่อนไข)',
      'ส่งคำขอโอนงบ/เพิ่มงบ/ขยายเวลา/ขอเหลื่อมปี และแนบเอกสารเพิ่มเติมเมื่อถูกทักท้วง',
    ],
  },
};

export type WorkflowStageId =
  | 'submitted'
  | 'budget_review'
  | 'procurement_check'
  | 'exec_approval'
  | 'erp_cleared';

export interface WorkflowStageMeta {
  id: WorkflowStageId;
  step: number;
  label: string;
  shortLabel: string;
  ownerLabel: string;
}

export const WORKFLOW_STAGES: WorkflowStageMeta[] = [
  { id: 'submitted', step: 1, label: 'เจ้าของโครงการส่งเรื่อง', shortLabel: 'ส่งคำขอ', ownerLabel: 'เจ้าของโครงการ' },
  { id: 'budget_review', step: 2, label: 'เจ้าหน้าที่ตรวจสอบงบประมาณและรหัส 3 มิติ', shortLabel: 'ตรวจงบประมาณ', ownerLabel: 'เจ้าหน้าที่งบประมาณ' },
  { id: 'procurement_check', step: 3, label: 'พัสดุ / บัญชีตรวจหลักฐาน', shortLabel: 'พัสดุ/บัญชี', ownerLabel: 'งานพัสดุและบัญชี' },
  { id: 'exec_approval', step: 4, label: 'ผู้บริหารลงนามอนุมัติ', shortLabel: 'ผู้บริหารอนุมัติ', ownerLabel: 'คณบดี / รองคณบดี' },
  { id: 'erp_cleared', step: 5, label: 'บันทึกเข้า CMU ERP สำเร็จ', shortLabel: 'ลง CMU ERP', ownerLabel: 'ระบบ CMU ERP' },
];

export type RequestStatusBadge =
  | 'รอตรวจงบประมาณ'
  | 'รอพัสดุ/บัญชีตรวจ'
  | 'ขอเอกสารเพิ่มเติม'
  | 'ส่งต่อผู้บริหารอนุมัติ'
  | 'บันทึก CMU ERP สำเร็จ';

export interface BudgetRequestItem {
  id: string;
  projectCode: string;
  projectTitle: string;
  deptCode: string;
  deptName: string;
  requesterName: string;
  requesterContact: string;
  requestType:
    | 'ขอโอนเปลี่ยนแปลงงบประมาณ'
    | 'ขอเพิ่มงบประมาณ / งบกลาง'
    | 'ขยายระยะเวลาดำเนินงาน'
    | 'ขอเบิกจ่าย / ตรวจรับงวดงาน';
  amount: number;
  reason: string;
  currentStage: WorkflowStageId;
  statusBadge: RequestStatusBadge;
  needsActionFrom: UserRole;
  daysPending: number;
  updatedAt: string;
  sourceSystem: string;
  quarter?: 'q1' | 'q2' | 'q3' | 'q4';
  fund3D?: string;
  officerNote?: string;
}

const FLAGSHIP_BUDGET_REQUESTS: BudgetRequestItem[] = [
  {
    id: 'REQ-2569-014',
    projectCode: 'PRJ-2569-SE01',
    projectTitle: 'โครงการปรับปรุงห้องปฏิบัติการ AI & Software Architecture',
    deptCode: 'BSC-SE',
    deptName: 'ป.ตรี หลักสูตรวิศวกรรมซอฟต์แวร์ (นานาชาติ)',
    requesterName: 'รศ.ดร. อนันต์ วรคุณากร',
    requesterContact: 'anan.w@cmu.ac.th · ภายใน 2612',
    requestType: 'ขอโอนเปลี่ยนแปลงงบประมาณ',
    amount: 85000,
    reason: 'โอนหมวดค่าวัสดุคอมพิวเตอร์ไปหมวดครุภัณฑ์เครือข่าย 10Gbps เพิ่มเติมสำหรับห้อง CAMT 412',
    currentStage: 'budget_review',
    statusBadge: 'รอตรวจงบประมาณ',
    needsActionFrom: 'budget_officer',
    daysPending: 2,
    updatedAt: '27 พ.ย. 2569 · 10:24 น.',
    sourceSystem: 'ระบบคำขอ CAMT Navigator + CMU ERP',
    quarter: 'q3',
    fund3D: '0201001 · 69222D532C00101',
    officerNote: 'กำลังตรวจสอบความสอดคล้องรหัสหมวดรายจ่าย 3D',
  },
  {
    id: 'REQ-2569-013',
    projectCode: 'PRJ-2569-DII02',
    projectTitle: 'อบรมเชิงปฏิบัติการ Smart Robotics Integration & Industrial IoT',
    deptCode: 'BSC-DII',
    deptName: 'ป.ตรี หลักสูตรบูรณาการอุตสาหกรรมดิจิทัล',
    requesterName: 'อ.ดร. ธีรภัทร์ ภัทรชัย',
    requesterContact: 'teerapat.p@cmu.ac.th · ภายใน 2634',
    requestType: 'ขอเบิกจ่าย / ตรวจรับงวดงาน',
    amount: 145000,
    reason: 'ตรวจรับชุดเซนเซอร์ IoT และแขนกลฝึกปฏิบัติการงวดที่ 2 (ส่งมอบครบ 100%)',
    currentStage: 'procurement_check',
    statusBadge: 'รอพัสดุ/บัญชีตรวจ',
    needsActionFrom: 'budget_officer',
    daysPending: 4,
    updatedAt: '26 พ.ย. 2569 · 16:10 น.',
    sourceSystem: 'CMU e-Procurement (PO-2569-029)',
    quarter: 'q3',
    fund3D: '0201001 · 69222D532C00118',
    officerNote: 'ใบตรวจรับพัสดุครบถ้วน รอเทียบยอด PO เข้าบัญชี',
  },
  {
    id: 'REQ-2569-011',
    projectCode: 'PRJ-2569-STU01',
    projectTitle: 'กิจกรรมบ่มเพาะนักศึกษาผู้ประกอบการดิจิทัล (CAMT Startup Camp)',
    deptCode: 'EDU-02',
    deptName: 'หน่วยกิจการนักศึกษา & INTER UNIT',
    requesterName: 'ดร. นันทกร พรพิมล',
    requesterContact: 'nanthakorn.p@cmu.ac.th · ภายใน 2621',
    requestType: 'ขอเพิ่มงบประมาณ / งบกลาง',
    amount: 120000,
    reason: 'จำนวนนักศึกษาเข้าร่วม Hackathon เพิ่มจาก 120 เป็น 180 คน ขอรับการสนับสนุนค่าสถานที่และ Mentor',
    currentStage: 'budget_review',
    statusBadge: 'ขอเอกสารเพิ่มเติม',
    needsActionFrom: 'project_owner',
    daysPending: 22,
    updatedAt: '26 พ.ย. 2569 · 15:40 น.',
    sourceSystem: 'ระบบคำขอ CAMT Navigator (Smart Office #SO-DOC-0411)',
    quarter: 'q3',
    fund3D: '0201001 · 69222D532C00084',
    officerNote: 'ค้าง Smart Office 22 วัน: รอแนบประมาณการค่าใช้จ่ายรายหัว และใบเสนอราคาสถานที่เพิ่มเติม',
  },
  {
    id: 'REQ-2569-009',
    projectCode: 'PRJ-2569-RES01',
    projectTitle: 'ศูนย์วิจัยเทคโนโลยีภาษาธรรมชาติและการประมวลผลปัญญาประดิษฐ์ (NLP-Lab)',
    deptCode: 'RES-01',
    deptName: 'หน่วยวิจัย',
    requesterName: 'ศ.ดร. สมชาย มงคลศิลป์',
    requesterContact: 'somchai.m@cmu.ac.th · ภายใน 2640',
    requestType: 'ขยายระยะเวลาดำเนินงาน',
    amount: 0,
    reason: 'ขอขยายระยะเวลาดำเนินงานถึง 30 ก.ย. 2569 เนื่องจากรอการจัดส่ง GPU Workstation จากต่างประเทศ',
    currentStage: 'budget_review',
    statusBadge: 'รอตรวจงบประมาณ',
    needsActionFrom: 'budget_officer',
    daysPending: 31,
    updatedAt: '25 พ.ย. 2569 · 13:15 น.',
    sourceSystem: 'ระบบคำขอ CAMT Navigator (Smart Office #SO-DOC-0398)',
    quarter: 'q3',
    fund3D: '0201001 · 69222D532C00052',
    officerNote: 'ค้าง Smart Office 31 วัน: เจ้าหน้าที่งบกำลังตรวจสอบวันปิดงบประมาณและการกันเงินข้ามปี',
  },
  {
    id: 'REQ-2569-006',
    projectCode: '2569-DG-P1-001',
    projectTitle: 'โครงการศึกษาดูงานนักศึกษาชั้นปีที่ 3 สาขาวิชาดิจิทัลเกม ประจำปีการศึกษา 2568',
    deptCode: 'BSC-DG',
    deptName: 'ป.ตรี หลักสูตรดิจิทัลเกม',
    requesterName: 'ผศ.ดร. ธีรวัฒน์ กำเนิดศิริ',
    requesterContact: 'theerawat.k@cmu.ac.th · ภายใน 2619',
    requestType: 'ขอเบิกจ่าย / ตรวจรับงวดงาน',
    amount: 310440,
    reason: 'เบิกจ่ายค่าพาหนะและที่พักศึกษาดูงานบริษัทเกมในกรุงเทพมหานคร (PO-2569-DG01)',
    currentStage: 'erp_cleared',
    statusBadge: 'บันทึก CMU ERP สำเร็จ',
    needsActionFrom: 'project_owner',
    daysPending: 0,
    updatedAt: '24 พ.ย. 2569 · 11:05 น.',
    sourceSystem: 'CMU ERP + GFMIS Cleared (PO-2569-DG01)',
    quarter: 'q1',
    fund3D: '0201001 · 69222D532C00120',
    officerNote: 'โอนจ่ายเรียบร้อย เลขที่เอกสาร ERP #FM-69-0412',
  },
];

export interface SupportTeamMember {
  id: string;
  name: string;
  role: string;
  scope: string;
  phone: string;
  email: string;
  channel: string;
  office: string;
  sla: string;
  isLead?: boolean;
}

export const BUDGET_TEAM_CONTACTS: SupportTeamMember[] = [
  {
    id: 'nammon',
    name: 'เจ้าหน้าที่งบ (หัวหน้าทีมงบประมาณ)',
    role: 'หัวหน้างานบริหารงบประมาณและแผนการเงิน',
    scope: 'ให้คำปรึกษาโอนเปลี่ยนแปลงงบ ของบกลาง การกันเงิน และติดตามสถานะคำขอทุกขั้น',
    phone: '053-942649 (ภายใน 2649)',
    email: 'nammon.fin@camt.cmu.ac.th',
    channel: 'MS Teams: @nammon.camt · LINE OA: @camt-budget',
    office: 'ห้องงานการเงินและงบประมาณ ชั้น 1 อาคาร CAMT',
    sla: 'ตอบกลับภายใน 1 วันทำการ',
    isLead: true,
  },
  {
    id: 'procurement',
    name: 'ทีมงานพัสดุและจัดซื้อจัดจ้าง',
    role: 'เจ้าหน้าที่พัสดุ CAMT',
    scope: 'ออกเลขใบสั่งซื้อ (PO) ตรวจรับพัสดุ/ครุภัณฑ์ และเอกสาร TOR ในระบบ CMU e-Procurement',
    phone: '053-942651 (ภายใน 2651)',
    email: 'procurement@camt.cmu.ac.th',
    channel: 'MS Teams: CAMT Procurement Desk',
    office: 'ห้องงานพัสดุ ชั้น 1 อาคาร CAMT',
    sla: 'ตรวจรับเอกสารภายใน 2 วันทำการ',
  },
  {
    id: 'accounting',
    name: 'ทีมบัญชีและการเบิกจ่าย CMU ERP',
    role: 'นักวิชาการเงินและบัญชี',
    scope: 'ตรวจสอบใบสำคัญเบิกจ่าย เคลียร์เงินยืมทดรองจ่าย และโอนจ่ายผ่าน CMU ERP / GFMIS',
    phone: '053-942650 (ภายใน 2650)',
    email: 'finance@camt.cmu.ac.th',
    channel: 'MS Teams: CAMT Finance & Accounting',
    office: 'ห้องงานการเงินและบัญชี ชั้น 1 อาคาร CAMT',
    sla: 'โอนจ่ายภายใน 3-5 วันทำการหลังเอกสารครบ',
  },
];

export interface DeptCoordinatorInfo {
  deptCode: string;
  coordinatorName: string;
  position: string;
  email: string;
  ext: string;
  lastContacted: string;
}

export const DEPT_COORDINATOR_MAP: Record<string, DeptCoordinatorInfo> = {
  'BSC-SE': { deptCode: 'BSC-SE', coordinatorName: 'รศ.ดร. อนันต์ วรคุณากร', position: 'ประธานหลักสูตร SE', email: 'anan.w@cmu.ac.th', ext: '2612', lastContacted: '27 พ.ย. 2569' },
  'BSC-DG': { deptCode: 'BSC-DG', coordinatorName: 'ผศ.ดร. ธีรวัฒน์ กำเนิดศิริ', position: 'หัวหน้าโครงการ DG', email: 'theerawat.k@cmu.ac.th', ext: '2619', lastContacted: '24 พ.ย. 2569' },
  'BSC-DII': { deptCode: 'BSC-DII', coordinatorName: 'อ.ดร. ธีรภัทร์ ภัทรชัย', position: 'อาจารย์ผู้รับผิดชอบ DII', email: 'teerapat.p@cmu.ac.th', ext: '2634', lastContacted: '26 พ.ย. 2569' },
  'RES-01': { deptCode: 'RES-01', coordinatorName: 'ศ.ดร. สมชาย มงคลศิลป์', position: 'หัวหน้าหน่วยวิจัย', email: 'somchai.m@cmu.ac.th', ext: '2640', lastContacted: '25 พ.ย. 2569' },
  'RES-02': { deptCode: 'RES-02', coordinatorName: 'ผศ.ดร. นันทกร อินเตอร์', position: 'หัวหน้าวิเทศสัมพันธ์', email: 'inter@camt.cmu.ac.th', ext: '2642', lastContacted: '22 พ.ย. 2569' },
  'EDU-01': { deptCode: 'EDU-01', coordinatorName: 'คุณพิมพ์ชนก ศรีวิชัย', position: 'นักวิชาการศึกษา', email: 'edu.admin@camt.cmu.ac.th', ext: '2605', lastContacted: '20 พ.ย. 2569' },
  'EDU-02': { deptCode: 'EDU-02', coordinatorName: 'ดร. นันทกร พรพิมล', position: 'ผู้ดูแลกิจการนักศึกษา', email: 'nanthakorn.p@cmu.ac.th', ext: '2621', lastContacted: '26 พ.ย. 2569' },
  'FIN-01': { deptCode: 'FIN-01', coordinatorName: 'เจ้าหน้าที่งบ · ทีมการเงิน', position: 'หัวหน้างานงบประมาณ', email: 'finance@camt.cmu.ac.th', ext: '2649', lastContacted: 'วันนี้' },
  'FIN-02': { deptCode: 'FIN-02', coordinatorName: 'คุณศิริพร พัสดุ', position: 'หัวหน้างานพัสดุ', email: 'procurement@camt.cmu.ac.th', ext: '2651', lastContacted: 'วันนี้' },
};

export const getCoordinatorForDept = (deptCode: string, deptName: string): DeptCoordinatorInfo => {
  if (DEPT_COORDINATOR_MAP[deptCode]) return DEPT_COORDINATOR_MAP[deptCode];
  return {
    deptCode,
    coordinatorName: `ผู้ประสานงาน ${deptCode}`,
    position: deptName,
    email: `${deptCode.toLowerCase()}@camt.cmu.ac.th`,
    ext: '2600',
    lastContacted: 'อัปเดตล่าสุด 25 พ.ย. 2569',
  };
};

const buildAllProjectRequests = (): BudgetRequestItem[] => {
  const flagshipCodes = new Set(FLAGSHIP_BUDGET_REQUESTS.map((r) => r.projectCode));
  const generated: BudgetRequestItem[] = [];

  INITIAL_PROJECTS.forEach((prj, idx) => {
    if (flagshipCodes.has(prj.code)) return;

    const deptCodeMatch = prj.dept.match(/\(([^)]+)\)/);
    const deptCode = deptCodeMatch ? deptCodeMatch[1] : 'CAMT';
    const cleanDeptName = prj.dept.replace(/\s*\([^)]*\)/, '');
    const coord = getCoordinatorForDept(deptCode, cleanDeptName);
    const requesterName =
      prj.head && !prj.head.includes('รอระบุ') ? prj.head : coord.coordinatorName;
    const requesterContact = `${coord.email} · ภายใน ${coord.ext}`;
    const reqId = `REQ-2569-${String(idx + 20).padStart(3, '0')}`;
    const fund3D = `${prj.fund3D || '0201001'} · ${prj.id3D || `69222D532C${String(idx + 100).padStart(5, '0')}`}`;

    if (prj.quarter === 'q4') {
      // Quarter 4 has not started yet — no active request/process items
      return;
    }

    // Q1 & Q2 projects (passed quarters) OR Q3 projects that have already disbursed 100% -> 100% completed in CMU ERP
    if (prj.quarter === 'q1' || prj.quarter === 'q2' || isProjectClosed(prj)) {
      generated.push({
        id: reqId,
        projectCode: prj.code,
        projectTitle: prj.title,
        deptCode,
        deptName: cleanDeptName,
        requesterName,
        requesterContact,
        requestType: 'ขอเบิกจ่าย / ตรวจรับงวดงาน',
        amount: prj.spent || prj.allocated,
        reason: `เบิกจ่ายงบประมาณและส่งมอบผลการดำเนินงานตามแผนปฏิบัติการ (${prj.periodLabel || ''}) ครบสมบูรณ์`,
        currentStage: 'erp_cleared',
        statusBadge: 'บันทึก CMU ERP สำเร็จ',
        needsActionFrom: 'project_owner',
        daysPending: 0,
        updatedAt:
          prj.quarter === 'q1'
            ? '28 ธ.ค. 2568 · 15:30 น.'
            : prj.quarter === 'q2'
              ? '27 มี.ค. 2569 · 16:00 น.'
              : '25 พ.ย. 2569 · 16:20 น.',
        sourceSystem: 'CMU ERP + GFMIS Cleared',
        quarter: prj.quarter,
        fund3D,
        officerNote: 'ดำเนินการครบทั้ง 5 ขั้นตอนและตัดจ่ายในระบบ CMU ERP เรียบร้อยแล้ว (100%)',
      });
      return;
    }

    // Active in-progress Q3 projects distributed across steps 2, 3, and 4
    const bucket = idx % 3;
    if (bucket === 0) {
      generated.push({
        id: reqId,
        projectCode: prj.code,
        projectTitle: prj.title,
        deptCode,
        deptName: cleanDeptName,
        requesterName,
        requesterContact,
        requestType: 'ขอเบิกจ่าย / ตรวจรับงวดงาน',
        amount: Math.max(15000, prj.allocated - prj.spent),
        reason: `ส่งมอบพัสดุและตรวจรับงวดงานโครงการประจำไตรมาส 3 (${prj.periodLabel || ''})`,
        currentStage: 'procurement_check',
        statusBadge: 'รอพัสดุ/บัญชีตรวจ',
        needsActionFrom: 'budget_officer',
        daysPending: idx % 13 === 0 ? 18 : idx % 19 === 0 ? 33 : (idx % 4) + 1,
        updatedAt: '26 พ.ย. 2569 · 14:15 น.',
        sourceSystem: 'CMU e-Procurement + CAMT Navigator',
        quarter: 'q3',
        fund3D,
        officerNote: 'ใบตรวจรับพัสดุครบถ้วน อยู่ระหว่างเทียบยอด PO เข้าบัญชี',
      });
    } else if (bucket === 1) {
      generated.push({
        id: reqId,
        projectCode: prj.code,
        projectTitle: prj.title,
        deptCode,
        deptName: cleanDeptName,
        requesterName,
        requesterContact,
        requestType: 'ขอโอนเปลี่ยนแปลงงบประมาณ',
        amount: Math.max(10000, Math.round((prj.allocated - prj.spent) * 0.5)),
        reason: 'ปรับเกลี่ยหมวดรายจ่ายให้สอดคล้องกับการดำเนินงานจริงในไตรมาส 3',
        currentStage: 'budget_review',
        statusBadge: 'รอตรวจงบประมาณ',
        needsActionFrom: 'budget_officer',
        daysPending: idx % 11 === 0 ? 24 : (idx % 3) + 1,
        updatedAt: '27 พ.ย. 2569 · 11:10 น.',
        sourceSystem: 'ระบบคำขอ CAMT Navigator + CMU ERP',
        quarter: 'q3',
        fund3D,
        officerNote: 'กำลังตรวจสอบความสอดคล้องรหัสหมวดรายจ่าย 3 มิติ',
      });
    } else {
      generated.push({
        id: reqId,
        projectCode: prj.code,
        projectTitle: prj.title,
        deptCode,
        deptName: cleanDeptName,
        requesterName,
        requesterContact,
        requestType: 'ขอเบิกจ่าย / ตรวจรับงวดงาน',
        amount: Math.max(20000, prj.allocated - prj.spent),
        reason: 'ผ่านการตรวจงบและพัสดุแล้ว รอผู้บริหารลงนามอนุมัติก่อนตัดยอดเข้า CMU ERP',
        currentStage: 'exec_approval',
        statusBadge: 'ส่งต่อผู้บริหารอนุมัติ',
        needsActionFrom: 'executive',
        daysPending: 1,
        updatedAt: '27 พ.ย. 2569 · 13:40 น.',
        sourceSystem: 'CMU ERP Workflow',
        quarter: 'q3',
        fund3D,
        officerNote: 'เจ้าหน้าที่งบและพัสดุตรวจสอบครบถ้วน ส่งต่อผู้บริหารอนุมัติ',
      });
    }
  });

  return [...FLAGSHIP_BUDGET_REQUESTS, ...generated];
};

export const INITIAL_BUDGET_REQUESTS: BudgetRequestItem[] = buildAllProjectRequests();
