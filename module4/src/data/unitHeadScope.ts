import { DepartmentSummary, INITIAL_DEPARTMENTS, ProjectItem } from './mockData';

export interface UnitHeadWorkgroup {
  id: string;
  label: string;
  codes: string[];
}

export const UNIT_HEAD_WORKGROUPS: UnitHeadWorkgroup[] = [
  { id: 'general', label: 'งานบริหารทั่วไป', codes: ['ADM-01', 'ADM-02', 'ADM-03', 'ADM-04', 'CEN'] },
  { id: 'finance', label: 'งานการเงิน การคลังและพัสดุ', codes: ['FIN-01', 'FIN-02'] },
  { id: 'planning', label: 'งานนโยบายและแผน และประกันคุณภาพการศึกษา', codes: ['PLN-01', 'STR'] },
  { id: 'research', label: 'งานบริหารงานวิจัยและวิเทศสัมพันธ์', codes: ['RES-01', 'RES-02', 'DITC'] },
  {
    id: 'education',
    label: 'งานบริการการศึกษาและพัฒนาคุณภาพนักศึกษา',
    codes: INITIAL_DEPARTMENTS
      .filter((department) => /^(EDU|BSC|MST|PHD)-/.test(department.code) || department.code === 'ACA')
      .map((department) => department.code),
  },
];

export const getUnitHeadWorkgroup = (groupId: string) =>
  UNIT_HEAD_WORKGROUPS.find((group) => group.id === groupId) || UNIT_HEAD_WORKGROUPS[0];

export const getUnitHeadProjects = (projects: ProjectItem[], groupId: string) => {
  const group = getUnitHeadWorkgroup(groupId);
  return projects.filter((project) => group.codes.some((code) => project.dept.includes(`(${code})`)));
};

export interface OfficerUnitAssignment {
  code: string;
  name: string;
  groupLabel: string;
}

const OFFICER_GROUP_LABELS = {
  general: 'งานบริหารทั่วไป',
  finance: 'งานการเงิน การคลังและพัสดุ',
  planning: 'งานนโยบายและแผน และประกันคุณภาพการศึกษา',
  research: 'งานบริหารงานวิจัยและวิเทศสัมพันธ์',
  education: 'งานบริการการศึกษาและพัฒนาคุณภาพนักศึกษา',
  special: 'หน่วยงานหรือศูนย์เฉพาะ',
  curriculum: 'หลักสูตรภายใต้สำนักวิชา',
} as const;

export const OFFICER_UNIT_ASSIGNMENTS: OfficerUnitAssignment[] = [
  { code: 'ADM-02', name: 'หน่วยธุรการและสารบรรณ', groupLabel: OFFICER_GROUP_LABELS.general },
  { code: 'ADM-01', name: 'หน่วยบริหารงานบุคคล', groupLabel: OFFICER_GROUP_LABELS.general },
  { code: 'ADM-04', name: 'หน่วยอาคารและสถานที่', groupLabel: OFFICER_GROUP_LABELS.general },
  { code: 'ADM-03', name: 'หน่วยคอมพิวเตอร์และพัฒนาระบบ', groupLabel: OFFICER_GROUP_LABELS.general },
  { code: 'FIN-01', name: 'หน่วยการเงินและบัญชี', groupLabel: OFFICER_GROUP_LABELS.finance },
  { code: 'FIN-02', name: 'หน่วยพัสดุ', groupLabel: OFFICER_GROUP_LABELS.finance },
  { code: 'PLN-01', name: 'หน่วยนโยบายและแผน', groupLabel: OFFICER_GROUP_LABELS.planning },
  { code: 'STR', name: 'หน่วยประกันคุณภาพการศึกษา', groupLabel: OFFICER_GROUP_LABELS.planning },
  { code: 'RES-01', name: 'หน่วยวิจัย', groupLabel: OFFICER_GROUP_LABELS.research },
  { code: 'RES-02', name: 'หน่วยวิเทศสัมพันธ์', groupLabel: OFFICER_GROUP_LABELS.research },
  { code: 'EDU-01', name: 'หน่วยบริหารการศึกษา', groupLabel: OFFICER_GROUP_LABELS.education },
  { code: 'EDU-02', name: 'หน่วยกิจการนักศึกษา / International Student Unit', groupLabel: OFFICER_GROUP_LABELS.education },
  { code: 'EDU-04', name: 'ศูนย์เรียนรู้ร่วมการทำงาน WIL / Bridge', groupLabel: OFFICER_GROUP_LABELS.education },
  { code: 'EDU-05', name: 'ห้องสร้างสรรค์เพื่อการเรียนรู้', groupLabel: OFFICER_GROUP_LABELS.education },
  { code: 'EDU-03', name: 'PR & Marketing / หน่วยประชาสัมพันธ์', groupLabel: OFFICER_GROUP_LABELS.education },
  { code: 'ACA', name: 'สำนักวิชา', groupLabel: OFFICER_GROUP_LABELS.special },
  { code: 'DITC', name: 'ศูนย์ DITC', groupLabel: OFFICER_GROUP_LABELS.special },
  { code: 'INNO', name: 'ศูนย์นวัตกรรมฯ', groupLabel: OFFICER_GROUP_LABELS.special },
  { code: 'BSC-SE', name: 'หลักสูตรวิศวกรรมซอฟต์แวร์ (SE)', groupLabel: OFFICER_GROUP_LABELS.curriculum },
  { code: 'BSC-ANI', name: 'หลักสูตรแอนิเมชันและวิชวลเอฟเฟกต์ (ANI)', groupLabel: OFFICER_GROUP_LABELS.curriculum },
  { code: 'MST-KMI', name: 'หลักสูตรการจัดการความรู้และนวัตกรรม (KMI)', groupLabel: OFFICER_GROUP_LABELS.curriculum },
  { code: 'MST-MMIT', name: 'หลักสูตรการจัดการสมัยใหม่และเทคโนโลยีสารสนเทศ (MMIT)', groupLabel: OFFICER_GROUP_LABELS.curriculum },
  { code: 'MST-DTM', name: 'หลักสูตรการจัดการเทคโนโลยีดิจิทัล (DTM)', groupLabel: OFFICER_GROUP_LABELS.curriculum },
  { code: 'BSC-DII', name: 'หลักสูตรบูรณาการอุตสาหกรรมดิจิทัล (DII)', groupLabel: OFFICER_GROUP_LABELS.curriculum },
];

export const DEFAULT_OFFICER_UNIT_CODE = 'EDU-01';

export const getOfficerUnitAssignment = (unitCode: string) =>
  OFFICER_UNIT_ASSIGNMENTS.find((unit) => unit.code === unitCode) ||
  OFFICER_UNIT_ASSIGNMENTS.find((unit) => unit.code === DEFAULT_OFFICER_UNIT_CODE)!;

export const getOfficerProjects = (projects: ProjectItem[], unitCode: string) =>
  projects.filter((project) => project.dept.includes(`(${unitCode})`));

export interface DepartmentGroupSection {
  groupLabel: string;
  items: DepartmentSummary[];
}

const DEPARTMENT_WORKGROUP_SPECS: { groupLabel: string; order: string[]; test: (code: string) => boolean }[] = [
  {
    groupLabel: OFFICER_GROUP_LABELS.general,
    order: ['ADM-02', 'ADM-01', 'ADM-04', 'ADM-03', 'CEN'],
    test: (code) => /^(ADM-|CEN$)/.test(code),
  },
  {
    groupLabel: OFFICER_GROUP_LABELS.finance,
    order: ['FIN-01', 'FIN-02'],
    test: (code) => /^FIN-/.test(code),
  },
  {
    groupLabel: OFFICER_GROUP_LABELS.planning,
    order: ['PLN-01', 'STR'],
    test: (code) => /^(PLN-|STR$)/.test(code),
  },
  {
    groupLabel: OFFICER_GROUP_LABELS.research,
    order: ['RES-01', 'RES-02'],
    test: (code) => /^RES-/.test(code),
  },
  {
    groupLabel: OFFICER_GROUP_LABELS.education,
    order: ['EDU-01', 'EDU-02', 'EDU-04', 'EDU-05', 'EDU-03'],
    test: (code) => /^EDU-/.test(code),
  },
  {
    groupLabel: OFFICER_GROUP_LABELS.special,
    order: ['ACA', 'DITC'],
    test: (code) => /^(ACA|DITC|INNO)$/.test(code),
  },
  {
    groupLabel: OFFICER_GROUP_LABELS.curriculum,
    order: ['BSC-SE', 'BSC-ANI', 'BSC-MMIT', 'BSC-DG', 'BSC-DII', 'BSC-DF'],
    test: (code) => /^(BSC|MST|PHD)-/.test(code),
  },
];

/**
 * Group department options into the 7 CAMT workgroups used across Module 4 dropdowns.
 */
export function groupDepartmentsByWorkgroup(departments: DepartmentSummary[]): DepartmentGroupSection[] {
  const assigned = new Set<string>();
  const sections: DepartmentGroupSection[] = [];

  for (const spec of DEPARTMENT_WORKGROUP_SPECS) {
    const matched = departments.filter((dept) => {
      if (assigned.has(dept.code) || !spec.test(dept.code)) return false;
      assigned.add(dept.code);
      return true;
    });

    if (matched.length === 0) continue;

    matched.sort((a, b) => {
      const ia = spec.order.indexOf(a.code);
      const ib = spec.order.indexOf(b.code);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return 0;
    });

    sections.push({ groupLabel: spec.groupLabel, items: matched });
  }

  const remaining = departments.filter((dept) => !assigned.has(dept.code));
  if (remaining.length > 0) {
    sections.push({ groupLabel: 'หน่วยงานอื่น ๆ', items: remaining });
  }

  return sections;
}
