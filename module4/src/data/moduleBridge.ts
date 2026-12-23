import { StrategicCategory } from './mockData';

/**
 * Cross-Module Integration Bridge (M1 / M2 / M3 -> M4)
 * Aligns budget ceilings, unit codes, strategic categories, and project IDs across CAMT modules.
 */

export const FACULTY_TOTAL_BUDGET = 10_000_000; // Matches Module 3 TOTAL_BUDGET (10,000,000 THB)
export const ALLOCATED_PROJECT_BUDGET = 8_550_000; // Exact sum of INITIAL_CATEGORIES & INITIAL_DEPARTMENTS
export const INITIAL_CENTRAL_RESERVE = FACULTY_TOTAL_BUDGET - ALLOCATED_PROJECT_BUDGET; // 1,450,000 THB

/**
 * Maps Module 1 unitIds, Module 2 Thai unit names, and Module 3 unit codes
 * to Module 4 department codes (INITIAL_DEPARTMENTS).
 */
export const CROSS_MODULE_UNIT_MAP: Record<string, string> = {
  // Module 1 unitId -> M4 dept code
  se: 'BSC-SE',
  edu: 'EDU-01',
  stu: 'EDU-02',
  intl: 'RES-02',

  // Module 3 unit.c -> M4 dept code
  DG: 'BSC-DG',
  SE: 'BSC-SE',
  AFX: 'BSC-ANI',
  DII: 'BSC-DII',
  MMIT: 'BSC-MMIT',
  DF: 'BSC-DF',
  KMI: 'MST-KMI',
  DTM: 'PHD-DTM',
  DITC: 'DITC',
  RES: 'RES-01',
  EDU: 'EDU-01',
  STU: 'EDU-02',
  INTL: 'RES-02',
  FIN: 'FIN-01',
  ADM: 'ADM-02',

  // Module 2 Thai unitLabel -> M4 dept code
  'หลักสูตรคอมพิวเตอร์กราฟิก': 'BSC-MMIT',
  'หลักสูตรแอนิเมชัน': 'BSC-ANI',
  'ศูนย์นวัตกรรมสารสนเทศ': 'DITC',
  'งานพัฒนานักศึกษา': 'EDU-02',
  'ฝ่ายอาคารสถานที่': 'ADM-04',
  'หน่วยบริการวิชาการ': 'ACA',
  'สาขาการจัดการนวัตกรรมดิจิทัล': 'PHD-DTM',
  'งานบริหารทั่วไป': 'ADM-02',
  'สาขาวิชาดิจิทัลเกมและสื่อโต้ตอบ': 'BSC-DG',
  'ศูนย์ดิจิทัลมีเดียและเทคโนโลยีสร้างสรรค์': 'EDU-05',
  'งานบริการการศึกษา': 'EDU-01',
  'งานวิเทศสัมพันธ์': 'RES-02',
  'งานประชาสัมพันธ์': 'EDU-03',
  'งานการเงิน การคลังและพัสดุ': 'FIN-01',
  'งานบริหารงานวิจัยและบริการวิชาการ': 'RES-01',
  'สาขาวิชาการออกแบบประสบการณ์ดิจิทัล': 'BSC-DII',
  'งานทำนุบำรุงศิลปวัฒนธรรม': 'EDU-02',
  'ศูนย์ความเป็นเลิศด้านสื่อสร้างสรรค์': 'EDU-05',
};

/**
 * Maps Module 2 category IDs ('1'..'5') and Module 1 expense categories
 * to Module 4 Strategic Objectives (SO-1..SO-5).
 */
export const CROSS_MODULE_CATEGORY_MAP: Record<string, StrategicCategory['id']> = {
  '1': 'academic', // งบการเรียนการสอน -> SO-2 พัฒนาวิชาการและหลักสูตร
  '2': 'org',      // งบบริหารทั่วไป -> SO-5 บริหารจัดการและพัฒนาองค์กร
  '3': 'research', // งบวิจัย -> SO-3 ส่งเสริมการวิจัยและนวัตกรรม
  '4': 'student',  // ยุทธศาสตร์ -> SO-1 พัฒนาคุณภาพนักศึกษา
  '5': 'service',  // งานทำนุบำรุงศาสนา ศิลปะ วัฒนธรรม -> SO-4 บริการวิชาการแก่สังคม
  'ค่าใช้สอย': 'student',
  'ค่าวัสดุ': 'academic',
  'ค่าตอบแทน': 'academic',
  'ค่าครุภัณฑ์': 'org',
};

export function resolveM4UnitCode(sourceUnit: string): string {
  const trimmed = sourceUnit.trim();
  return CROSS_MODULE_UNIT_MAP[trimmed] || trimmed;
}

export function resolveM4Category(sourceCat: string): StrategicCategory['id'] {
  const trimmed = sourceCat.trim();
  return CROSS_MODULE_CATEGORY_MAP[trimmed] || 'academic';
}

export function normalizeCrossModuleCode(rawCode: string): string {
  const code = rawCode.trim().toUpperCase();
  // Preserve standard M3 (2569-DG-001) or M4 (PRJ-2569-SE01) codes while extracting base key
  if (code.startsWith('REQ-2569-CAMT-')) {
    return `2569-CAMT-${code.replace('REQ-2569-CAMT-', '')}`;
  }
  return code;
}

export interface EndpointProbeResult {
  id: string;
  name: string;
  endpoint: string;
  description: string;
  status: 'online' | 'offline';
  httpStatus: number | null;
  latencyMs: number;
  checkedAt: string;
  detail: string;
}

const PROBE_TARGETS = [
  {
    id: 'm1-java',
    name: 'Module 1: Budget Request Server',
    endpoint: 'http://127.0.0.1:8081/api/requests',
    description: 'เชื่อมต่อคำขออนุมัติและข้อมูลเบิกจ่ายจาก Module 1 (db.json)',
  },
  {
    id: 'm2-matrix',
    name: 'Module 2: Planning & Meeting Matrix',
    endpoint: 'http://127.0.0.1:8080/module2/js/data.js',
    description: 'ซิงก์ผลพิจารณาและยอดอนุมัติจากที่ประชุมแผน Module 2',
  },
  {
    id: 'm3-quarterly',
    name: 'Module 3: Quarterly & Smart Office',
    endpoint: 'http://127.0.0.1:8080/support.js',
    description: 'ซิงก์แผนรายไตรมาสและการนำเข้ายอดจ่ายจริงจาก Module 3',
  },
  {
    id: 'm4-local',
    name: 'Module 4: Executive Data Store',
    endpoint: typeof window !== 'undefined' ? `${window.location.origin}/` : '/',
    description: 'บริการข้อมูลภายใน Module 4 และตัวคำนวณกรอบงบประมาณ',
  },
];

export async function probeModuleEndpoints(timeoutMs = 2000): Promise<EndpointProbeResult[]> {
  const checkedAt = new Date().toLocaleTimeString('th-TH', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return Promise.all(
    PROBE_TARGETS.map(async (target) => {
      const started = performance.now();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const res = await fetch(target.endpoint, {
          method: 'GET',
          signal: controller.signal,
          cache: 'no-store',
        });
        clearTimeout(timer);
        const latencyMs = Math.max(1, Math.round(performance.now() - started));
        return {
          ...target,
          status: res.ok ? 'online' : 'offline',
          httpStatus: res.status,
          latencyMs,
          checkedAt,
          detail: res.ok ? `HTTP ${res.status} OK` : `HTTP ${res.status}`,
        };
      } catch (err) {
        clearTimeout(timer);
        const latencyMs = Math.max(1, Math.round(performance.now() - started));
        const msg = err instanceof Error && err.name === 'AbortError' ? 'Timeout' : 'ไม่ได้เปิดบริการ';
        return {
          ...target,
          status: 'offline',
          httpStatus: null,
          latencyMs,
          checkedAt,
          detail: msg,
        };
      }
    })
  );
}
