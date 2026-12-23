import { useState, useMemo } from 'react';
import { PageHeroBanner } from './PageHeroBanner';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  ReferenceLine,
} from 'recharts';
import {
  ProjectItem,
  StrategicCategory,
  QuarterType,
  DepartmentSummary,
  INITIAL_DEPARTMENTS,
  getQuarterBudgetStatus,
  getProjectWeeklySummary,
} from '../data/mockData';
import { BudgetRequestItem, UserRole } from '../data/roleData';
import {
  CENTRAL_RESERVE_BREAKDOWN,
  computeExecutiveHealth,
  computeYearEndPolicySummary,
} from '../data/module4Data';
import {
  MONTHLY_DISBURSEMENT_TREND,
  HISTORICAL_YEARS_DATA,
} from '../data/chartData';
import { formatMoney, formatPercent, formatCount } from '../utils/formatters';

interface OverviewScreenProps {
  currentRole?: UserRole;
  unitHeadGroupLabel?: string;
  categories: StrategicCategory[];
  departments?: DepartmentSummary[];
  projects: ProjectItem[];
  requests?: BudgetRequestItem[];
  searchQuery: string;
  syncTime?: string;
  centralReserve: number;
  totalAllocated: number;
  totalSpent: number;
  selectedQuarter: QuarterType;
  onChangeQuarter: (q: QuarterType) => void;
  onOpenProjectModal: (prj?: ProjectItem) => void;
  onOpenReduceModal?: (prj: ProjectItem) => void;
  onOpenCloseModal?: (prj: ProjectItem) => void;
  onApproveRequest?: (requestId: string) => void;
  onReturnRequestToOfficer?: (requestId: string) => void;
  onContactBudgetTeam?: (recipientName: string, message: string) => void;
  pendingApproved?: boolean;
  pendingCount?: number;
  onToggleApprovePending?: () => void;
  onExportReport?: (projects?: ProjectItem[]) => void;
}

type InYearTimeframe = 'month' | 'quarter';
type YearEndFocus = 'summary_policy' | 'historical_trend';
export const OverviewScreen = ({
  currentRole,
  unitHeadGroupLabel,
  categories,
  projects,
  requests = [],
  searchQuery,
  centralReserve,
  totalAllocated,
  selectedQuarter,
  onChangeQuarter,
}: OverviewScreenProps) => {
  const isUnitHead = currentRole === 'unit_head';
  const [reportPurpose, setReportPurpose] = useState<'in_year' | 'year_end'>('in_year');
  const [inYearTimeframe, setInYearTimeframe] = useState<InYearTimeframe>('quarter');
  const [yearEndFocus, setYearEndFocus] = useState<YearEndFocus>('summary_policy');
  const [selectedMonth, setSelectedMonth] = useState<string>('มิ.ย. 69');
  const [selectedDeptCode, setSelectedDeptCode] = useState<string>('');
  const [historySpan, setHistorySpan] = useState<3 | 5>(5);

  const activeQuarterForScope: QuarterType =
    reportPurpose === 'year_end' ? 'all' : selectedQuarter;

  const activeUnit = useMemo(
    () => INITIAL_DEPARTMENTS.find((d) => d.code === selectedDeptCode) || null,
    [selectedDeptCode]
  );

  // Scoped projects differ intentionally between In-Year (current quarter/unit) and Year-End (full FY 2569)
  const scopedProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      if (reportPurpose === 'in_year' && inYearTimeframe === 'quarter' && activeQuarterForScope !== 'all') {
        if (p.quarter !== activeQuarterForScope) return false;
      }
      if (selectedDeptCode && !p.dept.includes(`(${selectedDeptCode})`)) return false;
      if (q) {
        return (
          p.title.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          p.dept.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [projects, reportPurpose, inYearTimeframe, activeQuarterForScope, selectedDeptCode, searchQuery]);

  // All-year faculty/unit projects (used by Year-End mode regardless of quarter button)
  const fullYearProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      if (selectedDeptCode && !p.dept.includes(`(${selectedDeptCode})`)) return false;
      if (q) {
        return (
          p.title.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          p.dept.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [projects, selectedDeptCode, searchQuery]);

  const inYearHealth = useMemo(() => computeExecutiveHealth(scopedProjects), [scopedProjects]);
  const inYearBudgetStatus = useMemo(() => getQuarterBudgetStatus(scopedProjects), [scopedProjects]);

  const yearEndHealth = useMemo(() => computeExecutiveHealth(fullYearProjects), [fullYearProjects]);
  const yearEndPolicy = useMemo(
    () =>
      computeYearEndPolicySummary(
        fullYearProjects,
        selectedDeptCode || searchQuery
          ? fullYearProjects.reduce((s, p) => s + p.allocated, 0)
          : totalAllocated
      ),
    [fullYearProjects, selectedDeptCode, searchQuery, totalAllocated]
  );

  // Elapsed YTD target through มิ.ย. 69 (8,000,000.00 plan vs 5,820,000.00 actual = 72.75%)
  const currentElapsedYtd = useMemo(() => {
    const elapsedMonths = MONTHLY_DISBURSEMENT_TREND.filter((m) => !m.isFuture);
    const latest = elapsedMonths[elapsedMonths.length - 1] || MONTHLY_DISBURSEMENT_TREND[8];
    const targetPlan = latest.plan;
    const actualSpent = latest.actual ?? 0;
    const pct = targetPlan > 0 ? (actualSpent / targetPlan) * 100 : 0;
    return { month: latest.month, targetPlan, actualSpent, pct };
  }, []);

  const monthPoint =
    MONTHLY_DISBURSEMENT_TREND.find((m) => m.month === selectedMonth) || MONTHLY_DISBURSEMENT_TREND[8];
  const monthActual = monthPoint.monthlyActual;
  const monthPct =
    monthActual !== null && monthPoint.monthlyPlan > 0
      ? (monthActual / monthPoint.monthlyPlan) * 100
      : null;

  const weeklySnapshot = useMemo(() => {
    const qItems = projects.filter((p) => p.quarter === 'q3');
    return {
      thisWeek: qItems.reduce((s, p) => s + getProjectWeeklySummary(p).thisWeekSpent, 0),
      nextWeek: qItems.reduce((s, p) => s + getProjectWeeklySummary(p).nextWeekPlanned, 0),
    };
  }, [projects]);

  // In-Year SLA Aging from Smart Office / Requests
  const slaAging = useMemo(() => {
    const active = requests.filter((r) => {
      if (r.currentStage === 'erp_cleared') return false;
      if (selectedDeptCode && r.deptCode !== selectedDeptCode) return false;
      return true;
    });
    const d14to30 = active.filter((r) => r.daysPending >= 14 && r.daysPending <= 30);
    const over30 = active.filter((r) => r.daysPending > 30);
    return { active, d14to30, over30, totalBottleneck: d14to30.length + over30.length };
  }, [requests, selectedDeptCode]);

  // Strategic Groups Rollup (Year-End EdPEx alignment)
  const categoryRows = useMemo(() => {
    return categories.map((cat) => {
      const items = fullYearProjects.filter((p) => p.category === cat.id);
      const alloc = items.reduce((s, p) => s + p.allocated, 0);
      const spent = items.reduce((s, p) => s + p.spent, 0);
      const pct = alloc > 0 ? (spent / alloc) * 100 : 0;
      return { ...cat, alloc, spent, pct, count: items.length };
    });
  }, [categories, fullYearProjects]);

  const historyChartData = useMemo(
    () => (historySpan === 3 ? HISTORICAL_YEARS_DATA.slice(-3) : HISTORICAL_YEARS_DATA),
    [historySpan]
  );

  const handleSwitchPurpose = (purpose: 'in_year' | 'year_end') => {
    setReportPurpose(purpose);
    if (purpose === 'year_end') {
      onChangeQuarter('all');
    }
  };

  return (
    <div className="space-y-4 max-w-[1360px] mx-auto">
      {/* Zone 1: Hero Banner + Purpose Switcher */}
      <PageHeroBanner
        compact={reportPurpose === 'in_year'}
        codeTag="#EXEC-2569-OVERVIEW"
        statusLabel={reportPurpose === 'in_year' ? 'ระหว่างปี' : 'สรุปปลายปี'}
        statusTone={reportPurpose === 'in_year' ? 'amber' : 'green'}
        contextLabel={
          unitHeadGroupLabel
            ? `ขอบเขต: ${unitHeadGroupLabel}`
            : activeUnit
              ? `ส่วนงาน: ${activeUnit.code}`
              : 'ปีงบประมาณ 2569 • 37 ส่วนงาน'
        }
        title={
          unitHeadGroupLabel
            ? `ภาพรวมงบประมาณ ${unitHeadGroupLabel}`
            : activeUnit
              ? `หน่วยงาน: ${activeUnit.name}`
              : 'ภาพรวมงบประมาณ ปีงบประมาณ 2569'
        }
        subtitle={
          reportPurpose === 'in_year'
            ? undefined
            : 'วิทยาลัยศิลปะ สื่อ และเทคโนโลยี มหาวิทยาลัยเชียงใหม่'
        }
        rightSlot={
          <div className="inline-flex p-0.5 bg-[#f1f4f9] border border-[#ddc1b2]/60 rounded-xl text-xs font-bold">
            <button
              onClick={() => handleSwitchPurpose('in_year')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all whitespace-nowrap ${
                reportPurpose === 'in_year'
                  ? 'bg-[#e87722] text-white shadow-xs'
                  : 'text-[#564337] hover:text-[#181c20]'
              }`}
            >
              ติดตามระหว่างปี
            </button>
            <button
              onClick={() => handleSwitchPurpose('year_end')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all whitespace-nowrap ${
                reportPurpose === 'year_end'
                  ? 'bg-[#366847] text-white shadow-xs'
                  : 'text-[#564337] hover:text-[#181c20]'
              }`}
            >
              สรุปปลายปี
            </button>
          </div>
        }
      />

      {/* =====================================================================
       * MODE 1: โหมดติดตามระหว่างปี (Module 3 Layout: Filter Strip + 4 KPI + 12-Col Split)
       * ===================================================================== */}
      {reportPurpose === 'in_year' && (
        <div className="space-y-4">
          {/* Zone 2: Unified White Horizontal Filter Strip Card (WF-03 / WF-24) — hidden for unit head scoped view */}
          {!isUnitHead && (
          <section className="bg-white rounded-xl border border-[#ddc1b2]/40 shadow-xs px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="font-bold text-[#79564b]">หน่วยงาน:</span>
              <select
                value={selectedDeptCode}
                onChange={(e) => setSelectedDeptCode(e.target.value)}
                aria-label="เลือกหน่วยงาน"
                className="rounded-lg border border-[#ddc1b2]/60 bg-[#f7f9ff] px-2.5 py-1 text-xs font-bold text-[#181c20] outline-none focus:border-[#e87722] cursor-pointer max-w-[215px]"
              >
                <option value="">ทุกหน่วยงาน (37 ส่วนงาน)</option>
                {INITIAL_DEPARTMENTS.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.code}: {d.name}
                  </option>
                ))}
              </select>
              {selectedDeptCode && (
                <button
                  onClick={() => setSelectedDeptCode('')}
                  className="text-xs font-bold text-[#e87722] hover:underline cursor-pointer"
                >
                  รีเซ็ต
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">

              <div className="inline-flex p-0.5 bg-[#f1f4f9] rounded-lg text-xs font-bold">
                <button
                  onClick={() => setInYearTimeframe('month')}
                  className={`px-2.5 py-1 rounded-md cursor-pointer ${
                    inYearTimeframe === 'month' ? 'bg-[#e87722] text-white' : 'text-[#564337]'
                  }`}
                >
                  รายเดือน
                </button>
                <button
                  onClick={() => setInYearTimeframe('quarter')}
                  className={`px-2.5 py-1 rounded-md cursor-pointer ${
                    inYearTimeframe === 'quarter' ? 'bg-[#e87722] text-white' : 'text-[#564337]'
                  }`}
                >
                  รายไตรมาส
                </button>
              </div>

              {inYearTimeframe === 'month' ? (
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  aria-label="เลือกเดือนอ้างอิง"
                  className="rounded-lg bg-[#f7f9ff] px-2.5 py-1 text-xs font-bold text-[#181c20] border border-[#ddc1b2]/60 outline-none cursor-pointer"
                >
                  {MONTHLY_DISBURSEMENT_TREND.map((m) => (
                    <option key={m.month} value={m.month}>
                      {m.month} {m.isFuture ? '(Planned Only)' : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="inline-flex p-0.5 bg-[#f1f4f9] rounded-lg text-[11px] font-bold">
                  {(['all', 'q1', 'q2', 'q3', 'q4'] as const).map((q) => (
                    <button
                      key={q}
                      onClick={() => onChangeQuarter(q)}
                      className={`px-2.5 py-1 rounded-md cursor-pointer ${
                        activeQuarterForScope === q ? 'bg-[#e87722] text-white' : 'text-[#564337]'
                      }`}
                    >
                      {q === 'all' ? 'ทั้งหมด' : q.toUpperCase()}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>
          )}

          {/* Prominent Macro Cards: งบจัดสรรเฉพาะไตรมาส + งบกลางคงเหลือ + ยอดเบิกจ่ายสะสม */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div className="bg-white rounded-2xl p-4 border border-[#ddc1b2]/50 shadow-xs flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-base sm:text-[17px] font-black text-[#79564b]">
                  งบจัดสรรเฉพาะไตรมาส {activeQuarterForScope === 'all' ? 'ทั้งปี' : activeQuarterForScope.slice(1)}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#eef6f0] text-[#1d5031] text-[11px] font-extrabold">
                  +4.20% เทียบปี 2568
                </span>
              </div>
              <div className="text-2xl sm:text-[26px] font-black text-[#181c20] tabular-nums leading-tight">
                {formatMoney(inYearBudgetStatus.allocated)}
              </div>
              <div className="flex items-center justify-between text-xs text-[#564337] pt-1.5 border-t border-[#f1f4f9] tabular-nums">
                <span>ครอบคลุม <strong>{formatCount(scopedProjects.length, 'โครงการ')}</strong></span>
                <span className="text-[#79564b]">CMU ERP (FM)</span>
              </div>
            </div>

            <div className="bg-[#fff7f0] rounded-2xl p-4 border-2 border-[#e87722]/60 shadow-xs flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-base sm:text-[17px] font-black text-[#994700] flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[20px] text-[#e87722]">savings</span>
                  งบประมาณคงเหลือ
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#e87722] text-white text-[11px] font-extrabold tabular-nums">
                  {formatPercent((centralReserve / Math.max(1, isUnitHead ? totalAllocated : 10000000)) * 100)} {isUnitHead ? 'ของกลุ่มงาน' : 'ของคณะ'}
                </span>
              </div>
              <div className="text-2xl sm:text-[26px] font-black text-[#994700] tabular-nums leading-tight">
                {formatMoney(centralReserve)}
              </div>
              <div className="flex items-center justify-between text-xs pt-1.5 border-t border-[#e87722]/20">
                <span className="text-[#564337]">{isUnitHead ? 'คงเหลือใช้ได้ในกลุ่มงาน' : 'วงเงินสำรองส่วนกลาง'}</span>
                <span className="text-[#1d5031] font-extrabold">พร้อมอนุมัติทันที</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-[#366847]/40 shadow-xs flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-base sm:text-[17px] font-black text-[#1d5031]">ยอดเบิกจ่ายจริงสะสม</span>
                <span className="text-xs font-bold text-[#79564b] tabular-nums">
                  {formatCount(scopedProjects.length, 'โครงการ')}
                </span>
              </div>
              <div className="text-2xl sm:text-[26px] font-black text-[#366847] tabular-nums leading-tight">
                {formatMoney(inYearBudgetStatus.spent)}
              </div>
              <div className="flex items-center justify-between text-xs text-[#564337] pt-1.5 border-t border-[#f1f4f9] tabular-nums">
                <span>ผูกพัน PO: <strong className="text-[#994700]">{formatMoney(inYearBudgetStatus.encumbered)}</strong></span>
                <span>เหลือสุทธิ: <strong className="text-[#181c20]">{formatMoney(Math.max(0, inYearBudgetStatus.netBalance))}</strong></span>
              </div>
            </div>
          </section>

          {/* Zone 3: Asymmetric Focal KPI Row (Synced to active scope + enlarged titles + cleaned clutter) */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-stretch">
            {/* TIER 1 HERO (5 Cols): Disbursement Pace */}
            {(() => {
              const isAll = activeQuarterForScope === 'all';
              const displayPct =
                inYearTimeframe === 'month'
                  ? monthPct
                  : isAll
                  ? currentElapsedYtd.pct
                  : inYearBudgetStatus.allocated > 0
                  ? (inYearBudgetStatus.spent / inYearBudgetStatus.allocated) * 100
                  : 0;
              const displaySpent =
                inYearTimeframe === 'month'
                  ? monthActual !== null
                    ? monthActual
                    : monthPoint.monthlyPlan
                  : isAll
                  ? currentElapsedYtd.actualSpent
                  : inYearBudgetStatus.spent;
              const displayTarget =
                inYearTimeframe === 'month'
                  ? monthPoint.monthlyPlan
                  : isAll
                  ? currentElapsedYtd.targetPlan
                  : inYearBudgetStatus.allocated;

              return (
                <div className="lg:col-span-5 bg-gradient-to-br from-[#fff5eb] via-white to-white rounded-xl p-4 border border-[#e87722]/60 border-l-4 border-l-[#e87722] shadow-xs flex flex-col justify-between space-y-2">
                  <div className="flex items-center justify-between gap-2 text-base sm:text-[17px] font-black text-[#994700]">
                    <span>
                      {inYearTimeframe === 'month'
                        ? `เบิกจ่าย (${monthPoint.month})`
                        : isAll
                        ? `เบิกจ่ายสะสม (${currentElapsedYtd.month})`
                        : `เบิกจ่ายไตรมาส ${activeQuarterForScope.slice(1)}`}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#e87722] text-white text-xs font-black tabular-nums">
                      {displayPct !== null ? formatPercent(displayPct) : 'Planned Only'}
                    </span>
                  </div>
                  <div className="text-2xl sm:text-[28px] leading-tight font-black text-[#e87722] tabular-nums">
                    {formatMoney(displaySpent)}
                  </div>
                  <div className="w-full h-2 bg-[#f1f4f9] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#e87722] to-[#994700]"
                      style={{ width: `${Math.min(100, displayPct ?? 0)}%` }}
                    />
                  </div>
                  <div className="text-xs text-[#564337] tabular-nums">
                    {inYearTimeframe === 'month' && monthPoint.isFuture
                      ? 'งวดอนาคต (ยังไม่ถึงรอบจ่ายจริง)'
                      : activeQuarterForScope === 'q4' && inYearTimeframe === 'quarter'
                      ? 'ไตรมาส 4 เป็นงวดอนาคต (Planned Only)'
                      : `จากแผน ${formatMoney(displayTarget)}`}
                  </div>
                </div>
              );
            })()}

            {/* TIER 2 (3 Cols): Remaining Balance */}
            <div className="lg:col-span-3 bg-white rounded-xl p-4 border border-[#ddc1b2]/50 shadow-xs flex flex-col justify-between space-y-2">
              <div className="text-base sm:text-[17px] font-black text-[#79564b]">คงเหลือ</div>
              <div className="text-xl sm:text-2xl font-black text-[#181c20] tabular-nums">
                {formatMoney(Math.max(0, inYearBudgetStatus.netBalance))}
              </div>
              <div className="w-full h-1.5 bg-[#f1f4f9] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#366847]"
                  style={{
                    width: `${Math.min(
                      100,
                      inYearBudgetStatus.allocated > 0
                        ? (Math.max(0, inYearBudgetStatus.netBalance) / inYearBudgetStatus.allocated) * 100
                        : 0
                    )}%`,
                  }}
                />
              </div>
            </div>

            {/* TIER 3 (4 Cols Split): Bottleneck & Unstarted Alerts (clean, large titles) */}
            <div className="lg:col-span-4 grid grid-cols-2 gap-3">
              <div className="bg-[#fff9f5] rounded-xl p-4 border border-[#e87722]/40 shadow-xs flex flex-col justify-between space-y-2">
                <div className="text-base sm:text-[17px] font-black text-[#994700]">ค้าง Smart Office</div>
                <div className="text-xl font-black text-[#ba1a1a] tabular-nums">
                  {formatCount(slaAging.totalBottleneck, 'รายการ')}
                </div>
                <div className="w-full h-1 bg-[#ffebea] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#e87722]"
                    style={{
                      width: `${Math.min(
                        100,
                        slaAging.active.length > 0 ? (slaAging.totalBottleneck / slaAging.active.length) * 100 : 0
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div className="bg-[#fff5f5] rounded-xl p-4 border border-[#ba1a1a]/30 shadow-xs flex flex-col justify-between space-y-2">
                <div className="text-base sm:text-[17px] font-black text-[#ba1a1a]">ยังไม่เบิก / ล่าช้า</div>
                <div className="text-xl font-black text-[#ba1a1a] tabular-nums">
                  {formatCount(inYearHealth.unstartedCount + inYearHealth.delayedCount, 'โครงการ')}
                </div>
                <div className="w-full h-1 bg-[#ffdad6] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#ba1a1a]"
                    style={{
                      width: `${Math.min(
                        100,
                        inYearHealth.totalCount > 0
                          ? ((inYearHealth.unstartedCount + inYearHealth.delayedCount) / inYearHealth.totalCount) * 100
                          : 0
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Zone 4: Asymmetric 2-Column Split (WF-03 / WF-23 / WF-24: Chart 7 Cols + Status Summary 5 Cols) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-7 bg-white rounded-xl p-4 border border-[#ddc1b2]/40 shadow-xs flex flex-col justify-between space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-[#181c20]">
                    ความเร็วการใช้จ่ายเทียบแผนรายเดือน (ต.ค. 68 – ก.ย. 69)
                  </h2>
                  <p className="text-[11px] text-[#79564b]">
                    งวด ก.ค.–ก.ย. 69 เป็นงวดอนาคต (Planned Only) ยังไม่มียอดจ่ายจริง
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-bold shrink-0">
                  <span className="flex items-center gap-1 text-[#994700]">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#f3b27a]" /> แผน
                  </span>
                  <span className="flex items-center gap-1 text-[#1d5031]">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#366847]" /> จ่ายจริง
                  </span>
                  <span className="flex items-center gap-1 text-[#79564b]">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#e2e8f0] border border-dashed border-[#94a3b8]" /> Planned Only
                  </span>
                </div>
              </div>

              <ResponsiveContainer width="100%" height={isUnitHead ? 285 : 220}>
                <BarChart data={MONTHLY_DISBURSEMENT_TREND} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f4f9" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#564337' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tickFormatter={(v) => `${(v / 1000000).toFixed(1)}M`}
                    tick={{ fontSize: 11, fill: '#79564b' }}
                    axisLine={false}
                    tickLine={false}
                    width={44}
                  />
                  <Tooltip
                    formatter={(v: any, name: any) =>
                      v === null || v === undefined
                        ? ['งวดอนาคต (Planned Only — ยังไม่ถึงรอบจ่ายจริง)', name]
                        : [formatMoney(Number(v)), name]
                    }
                  />
                  <ReferenceLine
                    x={inYearTimeframe === 'month' ? selectedMonth : 'มิ.ย. 69'}
                    stroke="#e87722"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    label={{ value: 'ปัจจุบัน', position: 'top', fontSize: 11, fill: '#994700', fontWeight: 800 }}
                  />
                  <Bar dataKey="monthlyPlan" name="แผนรายเดือน" radius={[6, 6, 0, 0]} maxBarSize={20}>
                    {MONTHLY_DISBURSEMENT_TREND.map((entry) => {
                      const focusMonth = inYearTimeframe === 'month' ? selectedMonth : 'มิ.ย. 69';
                      const isCurrent = entry.month === focusMonth;
                      const matchesQuarter =
                        activeQuarterForScope === 'all' ||
                        entry.label.toLowerCase() === activeQuarterForScope;
                      return (
                        <Cell
                          key={entry.month}
                          fill={entry.isFuture ? '#e2e8f0' : isCurrent ? '#e87722' : '#f3b27a'}
                          fillOpacity={isCurrent || matchesQuarter ? 1 : 0.32}
                          stroke={isCurrent ? '#994700' : entry.isFuture ? '#94a3b8' : 'none'}
                          strokeWidth={isCurrent ? 1.5 : 1}
                          strokeDasharray={entry.isFuture ? '4 2' : undefined}
                        />
                      );
                    })}
                  </Bar>
                  <Bar dataKey="monthlyActual" name="เบิกจ่ายจริง" radius={[6, 6, 0, 0]} maxBarSize={20}>
                    {MONTHLY_DISBURSEMENT_TREND.map((entry) => {
                      const focusMonth = inYearTimeframe === 'month' ? selectedMonth : 'มิ.ย. 69';
                      const isCurrent = entry.month === focusMonth;
                      const matchesQuarter =
                        activeQuarterForScope === 'all' ||
                        entry.label.toLowerCase() === activeQuarterForScope;
                      return (
                        <Cell
                          key={entry.month}
                          fill={isCurrent ? '#1d5031' : '#366847'}
                          fillOpacity={isCurrent || matchesQuarter ? 1 : 0.32}
                          stroke={isCurrent ? '#1d5031' : 'none'}
                          strokeWidth={isCurrent ? 1.5 : 0}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Right Status Summary Card — WF-23 / WF-24 Exact Skeleton (2 Boxes + Full-Width Alert Bar + Footer) */}
            <div className="lg:col-span-5 bg-white rounded-xl p-4 border border-[#ddc1b2]/40 shadow-xs flex flex-col justify-between space-y-3">
              <div>
                <h2 className="text-sm font-extrabold text-[#181c20]">สถานะรายการ</h2>
                <p className="text-[11px] text-[#79564b]">สรุปจำนวนโครงการและคิวเอกสาร Smart Office ในขอบเขตปัจจุบัน</p>
              </div>

              {/* 2-Box Top Grid (WF-23 / WF-24) */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-[#f4fbf6] border border-[#366847]/25 p-3.5">
                  <div className="text-[11px] font-bold text-[#1d5031]">ตามแผน (On Cost)</div>
                  <div className="text-2xl font-black text-[#1d5031] mt-1 tabular-nums">
                    {inYearHealth.onCostOnTimeCount}
                  </div>
                  <div className="text-[10.5px] text-[#366847] mt-0.5 tabular-nums">
                    {formatPercent(inYearHealth.onCostOnTimePct)} ของทั้งหมด
                  </div>
                </div>
                <div className="rounded-lg bg-[#fff7f5] border border-[#ba1a1a]/25 p-3.5">
                  <div className="text-[11px] font-bold text-[#ba1a1a]">เบิกช้า / ต้องติดตาม</div>
                  <div className="text-2xl font-black text-[#ba1a1a] mt-1 tabular-nums">
                    {inYearHealth.problemCount}
                  </div>
                  <div className="text-[10.5px] text-[#994700] mt-0.5 tabular-nums">
                    {formatPercent(inYearHealth.problemPct)} ของทั้งหมด
                  </div>
                </div>
              </div>

              {/* Full-Width Highlighted Alert Row (WF-23 / WF-24) */}
              <div className="rounded-lg bg-[#fff3e6] border border-[#e87722]/40 px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-[#994700]">เอกสารค้าง Smart Office (≥ 14 วัน)</div>
                  <div className="text-[10.5px] text-[#564337]">
                    เกิน 30 วัน: {slaAging.over30.length} รายการ • ค้าง 14–30 วัน: {slaAging.d14to30.length} รายการ
                  </div>
                </div>
                <span className="text-xl font-black text-[#ba1a1a] tabular-nums shrink-0">
                  {slaAging.totalBottleneck}
                </span>
              </div>

              {/* Bottom Weekly Movement + Total Row */}
              <div className="pt-2 border-t border-[#ebeef3] space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-[11px] text-[#564337] tabular-nums">
                  <span>สัปดาห์นี้เบิกจ่าย: <strong className="text-[#1d5031]">{formatMoney(weeklySnapshot.thisWeek)}</strong></span>
                  <span>แผนหน้า: <strong className="text-[#e87722]">{formatMoney(weeklySnapshot.nextWeek)}</strong></span>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-[#f1f4f9]">
                  <span className="text-[#79564b] font-semibold">รายการทั้งหมดในขอบเขต</span>
                  <strong className="text-[#181c20] tabular-nums">
                    {formatCount(inYearHealth.totalCount, 'โครงการ')} • 37 ส่วนงาน
                  </strong>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* =====================================================================
       * MODE 2: โหมดสรุปปลายปี (ผลสำเร็จเทียบเป้า + ตัดสินใจตั้งงบปีถัดไป)
       * ===================================================================== */}
      {reportPurpose === 'year_end' && (
        <div className="space-y-5">
          {/* Clean Compact Sub-view Switcher (Removed verbose banner & 5-box milestone bar) */}
          <div className="flex justify-end">
            <div className="inline-flex p-0.5 bg-white rounded-xl border border-[#366847]/30 text-xs font-bold shadow-xs">
              <button
                onClick={() => setYearEndFocus('summary_policy')}
                className={`px-3.5 py-1.5 rounded-lg cursor-pointer ${
                  yearEndFocus === 'summary_policy' ? 'bg-[#366847] text-white' : 'text-[#564337]'
                }`}
              >
                Role Model ปี 2570
              </button>
              <button
                onClick={() => setYearEndFocus('historical_trend')}
                className={`px-3.5 py-1.5 rounded-lg cursor-pointer ${
                  yearEndFocus === 'historical_trend' ? 'bg-[#366847] text-white' : 'text-[#564337]'
                }`}
              >
                แนวโน้มย้อนหลัง {historySpan} ปี
              </button>
            </div>
          </div>

          {/* 4 Outcome & Policy KPIs with Asymmetric Spotlight Hierarchy */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-stretch">
            <div className="lg:col-span-5 bg-gradient-to-br from-[#f2faf5] via-white to-white rounded-xl p-4 border border-[#366847]/60 border-l-4 border-l-[#366847] shadow-xs flex flex-col justify-between space-y-2">
              <div className="flex items-center justify-between text-base sm:text-[17px] font-black text-[#1d5031]">
                <span>อัตราสำเร็จ On Cost · On Time</span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#366847] text-white text-[11px] font-black tabular-nums">
                  {formatPercent(yearEndHealth.onCostOnTimePct)}
                </span>
              </div>
              <div className="text-2xl sm:text-[28px] leading-tight font-black text-[#1d5031] tabular-nums">
                {formatCount(yearEndHealth.onCostOnTimeCount, 'โครงการ')}
              </div>
              <div className="w-full h-2 bg-[#e8f2ec] rounded-full overflow-hidden">
                <div className="h-full rounded-full bg-[#366847]" style={{ width: `${Math.min(100, yearEndHealth.onCostOnTimePct)}%` }} />
              </div>
              <div className="text-[11px] text-[#564337] tabular-nums">
                จาก {formatCount(yearEndHealth.totalCount, 'โครงการ')} • ติดปัญหา {formatCount(yearEndHealth.problemCount, 'โครงการ')}
              </div>
            </div>

            <div className="lg:col-span-3 bg-white rounded-xl p-4 border border-[#e87722]/45 shadow-xs flex flex-col justify-between space-y-2">
                  <div className="text-base sm:text-[17px] font-black text-[#79564b]">{isUnitHead ? 'คงเหลือในกลุ่มงาน (ตลอดปี)' : 'ยอดคืนงบกลาง (ตลอดปี)'}</div>
              <div className="text-xl font-black text-[#e87722] tabular-nums">
                {formatMoney(isUnitHead ? yearEndPolicy.totalRemaining : CENTRAL_RESERVE_BREAKDOWN.returnedToCentral)}
              </div>
              <div className="w-full h-1.5 bg-[#f1f4f9] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#e87722]"
                  style={{ width: `${Math.min(100, centralReserve > 0 ? (CENTRAL_RESERVE_BREAKDOWN.returnedToCentral / centralReserve) * 100 : 0)}%` }}
                />
              </div>
              <div className="text-[11px] text-[#564337] tabular-nums">
                {isUnitHead ? `งบจัดสรรกลุ่มงาน ${formatMoney(totalAllocated)}` : `งบสำรองรวม ${formatMoney(centralReserve)}`}
              </div>
            </div>

            <div className="lg:col-span-4 grid grid-cols-2 gap-3">
              <div className="bg-white rounded-xl p-3.5 border border-[#ddc1b2]/50 shadow-xs flex flex-col justify-between space-y-1.5">
                <div className="text-sm sm:text-base font-black text-[#79564b]">กันเงินเหลื่อมปี</div>
                <div className="text-lg font-black text-[#994700] tabular-nums">
                  {formatMoney(yearEndHealth.carryOverAmount)}
                </div>
                <div className="w-full h-1 bg-[#f1f4f9] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#994700]"
                    style={{ width: `${Math.min(100, yearEndPolicy.totalRemaining > 0 ? (yearEndHealth.carryOverAmount / yearEndPolicy.totalRemaining) * 100 : 0)}%` }}
                  />
                </div>
                <div className="text-[10.5px] text-[#564337]">
                  {formatCount(yearEndHealth.carryOverCount, 'โครงการ')} (Q1 ปี 2570)
                </div>
              </div>

              <div className="bg-white rounded-xl p-3.5 border border-[#ddc1b2]/50 shadow-xs flex flex-col justify-between space-y-1.5">
                <div className="text-sm sm:text-base font-black text-[#79564b]">EdPEx</div>
                <div className="text-lg font-black text-[#181c20] tabular-nums">
                  4.65 / 5.00
                </div>
                <div className="w-full h-1 bg-[#f1f4f9] rounded-full overflow-hidden">
                  <div className="h-full rounded-full bg-[#366847]" style={{ width: '92.4%' }} />
                </div>
                <div className="text-[10.5px] text-[#564337]">
                  92.40% (SO-1 ถึง SO-5)
                </div>
              </div>
            </div>
          </section>

          {/* 3-Step Full-Year Summary (Removed Step 1 ยอดตั้งขอ & verbose heading) */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                step: 'ได้รับอนุมัติ',
                amount: yearEndPolicy.totalApproved,
                sub: `${formatPercent(yearEndPolicy.approvalRatePct)} ของยอดตั้งขอ`,
                tone: 'bg-[#eef4ff] border-[#bfdbfe] text-[#1e40af]',
              },
              {
                step: 'เบิกจ่ายจริงสะสม',
                amount: yearEndPolicy.totalSpent,
                sub: `${formatPercent(yearEndPolicy.disbursementRatePct)} ของกรอบอนุมัติ`,
                tone: 'bg-[#f4fbf6] border-[#bbf7d0] text-[#1d5031]',
              },
              {
                step: 'คงเหลือ / คืนกลาง & เหลื่อมปี',
                amount: yearEndPolicy.totalRemaining,
                sub: `ขอเหลื่อมปี ${formatMoney(yearEndHealth.carryOverAmount)}`,
                tone: 'bg-[#fff7f0] border-[#fed7aa] text-[#994700]',
              },
            ].map((card) => (
              <div key={card.step} className={`rounded-xl p-4 border ${card.tone}`}>
                <div className="text-xs font-extrabold opacity-85">{card.step}</div>
                <div className="text-xl sm:text-2xl font-black mt-1 tabular-nums">{formatMoney(card.amount)}</div>
                <div className="text-[11px] mt-1 opacity-80">{card.sub}</div>
              </div>
            ))}
          </section>

          {yearEndFocus === 'historical_trend' ? (
            /* 3-5 Year Historical Comparison & Strategic SO-1..SO-5 */
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
              <section className="lg:col-span-3 bg-white rounded-2xl p-5 border border-[#ddc1b2]/40 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#181c20]">
                      แนวโน้มการใช้งบประมาณย้อนหลัง {historySpan} ปี ({historySpan === 3 ? '2567 – 2569' : '2565 – 2569'})
                    </h3>
                    <p className="text-xs text-[#79564b]">
                      เทียบกรอบอนุมัติ ใช้จริง และกันเหลื่อมปีเพื่อตั้งฐานงบปี 2570
                    </p>
                  </div>
                  <div className="inline-flex p-0.5 bg-[#f1f4f9] rounded-xl text-[11px] font-bold">
                    {([3, 5] as const).map((span) => (
                      <button
                        key={span}
                        onClick={() => setHistorySpan(span)}
                        className={`px-3 py-1 rounded-lg cursor-pointer ${
                          historySpan === span ? 'bg-white text-[#1d5031] shadow-xs' : 'text-[#564337]'
                        }`}
                      >
                        ย้อนหลัง {span} ปี
                      </button>
                    ))}
                  </div>
                </div>

                <ResponsiveContainer width="100%" height={270}>
                  <BarChart data={historyChartData} barGap={6}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f4f9" vertical={false} />
                    <XAxis dataKey="fiscalYear" tick={{ fontSize: 11, fill: '#564337', fontWeight: 700 }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={(v) => `${(v / 1000000).toFixed(0)}M`} tick={{ fontSize: 11, fill: '#79564b' }} axisLine={false} tickLine={false} width={44} />
                    <Tooltip formatter={(v: any, name: any) => [formatMoney(Number(v)), name]} />
                    <Bar dataKey="approvedPlan" name="กรอบอนุมัติ" fill="#cbd5e1" radius={[6, 6, 0, 0]} maxBarSize={30} />
                    <Bar dataKey="actualSpent" name="ใช้จริง" fill="#366847" radius={[6, 6, 0, 0]} maxBarSize={30} />
                    <Bar dataKey="carryOverAmount" name="กันเหลื่อมปี" fill="#e87722" radius={[6, 6, 0, 0]} maxBarSize={22} />
                  </BarChart>
                </ResponsiveContainer>
              </section>

              <section className="lg:col-span-2 bg-white rounded-2xl p-5 border border-[#ddc1b2]/40 shadow-xs space-y-4">
                <h3 className="text-sm font-extrabold text-[#181c20]">ความสอดคล้อง 5 ยุทธศาสตร์ (EdPEx)</h3>
                <div className="space-y-3.5">
                  {categoryRows.map((cat) => (
                    <div key={cat.id} className="space-y-1">
                      <div className="flex justify-between text-xs gap-2">
                        <span className="font-bold text-[#181c20]">
                          {cat.code}: {cat.title}
                        </span>
                        <span className="font-bold text-[#1d5031] tabular-nums">{formatPercent(cat.pct)}</span>
                      </div>
                      <div className="w-full h-2 bg-[#f1f4f9] rounded-full overflow-hidden">
                        <div className="h-full rounded-full bg-[#366847]" style={{ width: `${Math.min(100, cat.pct)}%` }} />
                      </div>
                      <div className="text-[10.5px] text-[#79564b] tabular-nums">
                        ใช้จริง {formatMoney(cat.spent)} / กรอบ {formatMoney(cat.alloc)}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          ) : (
            /* Year-End Comparative Role Model vs Delayed/Reduce + FY 2570 Policy Matrix */
            <div className="space-y-5">
              {/* 2-Column Executive Comparison */}
              <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-[#f4fbf6] rounded-2xl p-5 border border-[#366847]/35 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-[#1d5031]">
                      กลุ่มต้นแบบ (Role Model • ควรคงงบ / เพิ่มกรอบปี 2570)
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#b8f0c5] text-[#1d5031] text-xs font-bold tabular-nums">
                      เพิ่ม/คงกรอบ {yearEndPolicy.increaseCount + yearEndPolicy.maintainCount} หน่วย
                    </span>
                  </div>
                  <div className="space-y-2">
                    {yearEndHealth.roleModelUnits.map((u) => (
                      <div
                        key={u.code}
                        className="bg-white rounded-xl p-3 border border-[#366847]/20 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-[#181c20] truncate">{u.name}</div>
                          <div className="text-[11px] text-[#366847]">
                            {u.closedCount > 0
                              ? `ปิดโครงการครบ ${formatCount(u.closedCount, 'รายการ')} • เบิกตรงเวลา On Cost · On Time`
                              : `เบิกจ่ายตรงแผนแล้ว ${formatMoney(u.spent)} • On Cost · On Time`}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-[#eef6f0] text-[#1d5031] font-extrabold tabular-nums shrink-0">
                          {formatPercent(u.utilizationPct)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-[#fff7f5] rounded-2xl p-5 border border-[#ba1a1a]/30 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-[#ba1a1a]">
                      กลุ่มปิดช้า / ขอเหลื่อมปี
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#ffdad6] text-[#ba1a1a] text-xs font-bold tabular-nums">
                      ควรทบทวนกรอบ {yearEndPolicy.reduceCount} หน่วย
                    </span>
                  </div>
                  <div className="space-y-2">
                    {yearEndHealth.supportNeededUnits.map((u) => (
                      <div
                        key={u.code}
                        className="bg-white rounded-xl p-3 border border-[#ba1a1a]/20 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-[#181c20] truncate">{u.name}</div>
                          <div className="text-[11px] text-[#ba1a1a]">
                            เลยกำหนด {formatCount(u.overdueCount, 'รายการ')} • เหลื่อมปี {formatMoney(u.carryOverAmount)}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-[#ffdad6] text-[#ba1a1a] font-extrabold tabular-nums shrink-0">
                          {formatPercent(u.utilizationPct)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
