// Monthly cumulative & non-cumulative disbursement data for 12-month trend chart (ต.ค. - ก.ย.)
// Separates elapsed actual months (ต.ค. 68 - มิ.ย. 69) vs future Planned-Only months (ก.ค. - ก.ย. 69)
export interface MonthlyTrendPoint {
  month: string;
  plan: number;
  actual: number | null;
  monthlyPlan: number;
  monthlyActual: number | null;
  lastYearActual: number;
  label: string;
  isFuture: boolean;
}

export const MONTHLY_DISBURSEMENT_TREND: MonthlyTrendPoint[] = [
  { month: 'ต.ค. 68', plan: 550000, actual: 600000, monthlyPlan: 550000, monthlyActual: 600000, lastYearActual: 540000, label: 'Q1', isFuture: false },
  { month: 'พ.ย. 68', plan: 1100000, actual: 1200000, monthlyPlan: 550000, monthlyActual: 600000, lastYearActual: 620000, label: 'Q1', isFuture: false },
  { month: 'ธ.ค. 68', plan: 1650000, actual: 1800000, monthlyPlan: 550000, monthlyActual: 600000, lastYearActual: 690000, label: 'Q1', isFuture: false },
  { month: 'ม.ค. 69', plan: 2300000, actual: 2500000, monthlyPlan: 650000, monthlyActual: 700000, lastYearActual: 640000, label: 'Q2', isFuture: false },
  { month: 'ก.พ. 69', plan: 3000000, actual: 3200000, monthlyPlan: 700000, monthlyActual: 700000, lastYearActual: 720000, label: 'Q2', isFuture: false },
  { month: 'มี.ค. 69', plan: 3800000, actual: 3850000, monthlyPlan: 800000, monthlyActual: 650000, lastYearActual: 780000, label: 'Q2', isFuture: false },
  { month: 'เม.ย. 69', plan: 4600000, actual: 4450000, monthlyPlan: 800000, monthlyActual: 600000, lastYearActual: 660000, label: 'Q3', isFuture: false },
  { month: 'พ.ค. 69', plan: 5425000, actual: 5120000, monthlyPlan: 825000, monthlyActual: 670000, lastYearActual: 750000, label: 'Q3', isFuture: false },
  { month: 'มิ.ย. 69', plan: 6250000, actual: 5820000, monthlyPlan: 825000, monthlyActual: 700000, lastYearActual: 820000, label: 'Q3', isFuture: false },
  { month: 'ก.ค. 69', plan: 7000000, actual: null, monthlyPlan: 750000, monthlyActual: null, lastYearActual: 950000, label: 'Q4', isFuture: true },
  { month: 'ส.ค. 69', plan: 7750000, actual: null, monthlyPlan: 750000, monthlyActual: null, lastYearActual: 1120000, label: 'Q4', isFuture: true },
  { month: 'ก.ย. 69', plan: 8550000, actual: null, monthlyPlan: 800000, monthlyActual: null, lastYearActual: 1480000, label: 'Q4', isFuture: true },
];

// Multi-year 5-year historical trend (2565 - 2569) for annual budget planning & executive policy analysis
export interface HistoricalYearPoint {
  fiscalYear: string;
  approvedPlan: number;
  actualSpent: number;
  returnedToCentral: number;
  carryOverAmount: number;
  utilizationRate: number;
  projectCount: number;
}

export const HISTORICAL_YEARS_DATA: HistoricalYearPoint[] = [
  {
    fiscalYear: '2565',
    approvedPlan: 9800000,
    actualSpent: 8428000,
    returnedToCentral: 982000,
    carryOverAmount: 390000,
    utilizationRate: 86.0,
    projectCount: 158,
  },
  {
    fiscalYear: '2566',
    approvedPlan: 10450000,
    actualSpent: 9196000,
    returnedToCentral: 814000,
    carryOverAmount: 440000,
    utilizationRate: 88.0,
    projectCount: 164,
  },
  {
    fiscalYear: '2567',
    approvedPlan: 11200000,
    actualSpent: 9744000,
    returnedToCentral: 926000,
    carryOverAmount: 530000,
    utilizationRate: 87.0,
    projectCount: 173,
  },
  {
    fiscalYear: '2568',
    approvedPlan: 11650000,
    actualSpent: 10252000,
    returnedToCentral: 888000,
    carryOverAmount: 510000,
    utilizationRate: 88.0,
    projectCount: 179,
  },
  {
    fiscalYear: '2569 (ณ มิ.ย.)',
    approvedPlan: 8550000,
    actualSpent: 5820000,
    returnedToCentral: 503847,
    carryOverAmount: 685000,
    utilizationRate: 68.07,
    projectCount: 186,
  },
];

// Quarter-over-quarter comparison (FY 2568 vs FY 2569)
export interface QuarterlyYoYPoint {
  quarter: string;
  plan2568: number;
  actual2568: number;
  plan2569: number;
  actual2569: number | null;
  note: string;
}

export const QUARTERLY_YOY_COMPARISON: QuarterlyYoYPoint[] = [
  { quarter: 'Q1 (ต.ค.-ธ.ค.)', plan2568: 2200000, actual2568: 1850000, plan2569: 1650000, actual2569: 1800000, note: 'ปิดงวดครบตามแผน' },
  { quarter: 'Q2 (ม.ค.-มี.ค.)', plan2568: 2650000, actual2568: 2140000, plan2569: 2150000, actual2569: 2050000, note: 'เปิดภาคการศึกษา 2 และกิจกรรม WIL' },
  { quarter: 'Q3 (เม.ย.-มิ.ย.)', plan2568: 3150000, actual2568: 2230000, plan2569: 2450000, actual2569: 1970000, note: 'อยู่ระหว่างเร่งเบิกจ่าย & PO' },
  { quarter: 'Q4 (ก.ค.-ก.ย.)', plan2568: 3650000, actual2568: 4032000, plan2569: 2300000, actual2569: null, note: 'งวดอนาคต (รวมรอบยื่นขอเหลื่อมปี)' },
];

// Category budget distribution for donut chart (Sums up to exactly 8,550,000.00 allocated to departments)
export const BUDGET_BY_TYPE = [
  { name: 'พัฒนาวิชาการ', value: 2450000, color: '#e87722' },
  { name: 'วิจัยและนวัตกรรม', value: 1680000, color: '#366847' },
  { name: 'พัฒนานักศึกษา', value: 1650000, color: '#994700' },
  { name: 'บริหารจัดการ', value: 1550000, color: '#564337' },
  { name: 'บริการวิชาการ', value: 1220000, color: '#b58d80' },
];
