import { useMemo, useState } from 'react';
import { PageHeroBanner } from './PageHeroBanner';
import { DepartmentGroupedOptions } from './DepartmentGroupedOptions';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  CommitmentItem,
  DepartmentSummary,
  INITIAL_CATEGORIES,
  ProjectItem,
  QuarterType,
  isProjectClosed,
  isProjectOverdue,
  deriveProjectEncumbered,
  getProjectWeeklySummary,
  getProjectRefundInfo,
  getQuarterBudgetStatus,
} from '../data/mockData';
import { BudgetRequestItem, WORKFLOW_STAGES } from '../data/roleData';
import { IMPREST_ADVANCE_CONTRACTS, getCarryOverMeta } from '../data/module4Data';
import { formatMoney, formatPercent, formatCount } from '../utils/formatters';

interface BudgetOfficerScreenProps {
  projects: ProjectItem[];
  departments: DepartmentSummary[];
  commitments: CommitmentItem[];
  requests: BudgetRequestItem[];
  centralReserve: number;
  selectedQuarter: QuarterType;
  onChangeQuarter: (q: QuarterType) => void;
  searchQuery: string;
  syncTime: string;
  onOpenProjectModal: (prj: ProjectItem) => void;
  onOpenReduceModal: (prj: ProjectItem) => void;
  onOpenCloseModal: (prj: ProjectItem) => void;
  onApprovePO: (poNo: string) => void;
  onUpdateRequest: (
    requestId: string,
    updates: Partial<BudgetRequestItem>,
    toastTitle: string,
    toastDesc: string
  ) => void;
  onSendFollowUp: (deptName: string, coordinator: string, message: string) => void;
  onExportReport?: (customProjects?: ProjectItem[]) => void;
}

type OfficerSubTab = 'control' | 'status';
type BudgetHealthFilter = 'all' | 'overdue' | 'refunded' | 'closed';

const REQUEST_STATUS_STYLES: Record<BudgetRequestItem['statusBadge'], string> = {
  'รอตรวจงบประมาณ': 'bg-[#fff3e6] text-[#994700] border-[#e87722]/30',
  'รอพัสดุ/บัญชีตรวจ': 'bg-sky-50 text-sky-800 border-sky-200',
  'ขอเอกสารเพิ่มเติม': 'bg-amber-50 text-amber-800 border-amber-300',
  'ส่งต่อผู้บริหารอนุมัติ': 'bg-orange-50 text-orange-800 border-orange-200',
  'บันทึก CMU ERP สำเร็จ': 'bg-[#eef6f0] text-[#1d5031] border-[#366847]/30',
};

const QUARTER_LABELS: Record<QuarterType, string> = {
  all: 'ทุกไตรมาส (ปี 2569)',
  q1: 'ไตรมาส 1 (ต.ค.–ธ.ค. 68)',
  q2: 'ไตรมาส 2 (ม.ค.–มี.ค. 69)',
  q3: 'ไตรมาส 3 (เม.ย.–มิ.ย. 69)',
  q4: 'ไตรมาส 4 (ก.ค.–ก.ย. 69)',
};

export const BudgetOfficerScreen = ({
  projects,
  departments,
  commitments,
  requests,
  centralReserve,
  selectedQuarter,
  onChangeQuarter,
  searchQuery,
  syncTime,
  onOpenProjectModal,
  onApprovePO,
}: BudgetOfficerScreenProps) => {
  const [activeSubTab, setActiveSubTab] = useState<OfficerSubTab>('control');

  // Minimal filters
  const [localSearch, setLocalSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [healthFilter, setHealthFilter] = useState<BudgetHealthFilter>('all');
  const [currentPage, setCurrentPage] = useState(1);

  const [requestStatusFilter, setRequestStatusFilter] = useState<
    'all' | 'pending' | 'done' | 'aging_14_30' | 'aging_over_30'
  >('all');

  const effectiveSearch = (localSearch || searchQuery).trim().toLowerCase();

  const quarterProjects = useMemo(
    () => (selectedQuarter === 'all' ? projects : projects.filter((p) => p.quarter === selectedQuarter)),
    [projects, selectedQuarter]
  );

  const enrichedProjects = useMemo(() => {
    return quarterProjects.map((prj) => {
      const encumbered = deriveProjectEncumbered(prj);
      const isClosed = isProjectClosed(prj);
      const overdue = isProjectOverdue(prj);
      const weekly = getProjectWeeklySummary(prj);
      const refund = getProjectRefundInfo(prj);
      const remaining = Math.max(0, prj.allocated - prj.spent);
      const available = prj.allocated - prj.spent - encumbered;
      return { prj, encumbered, remaining, available, isClosed, overdue, weekly, refund };
    });
  }, [quarterProjects]);

  const filteredProjects = useMemo(() => {
    return enrichedProjects.filter(({ prj, isClosed, overdue, refund }) => {
      if (categoryFilter !== 'all' && prj.category !== categoryFilter) return false;
      if (deptFilter !== 'all' && !prj.dept.includes(`(${deptFilter})`)) return false;
      if (healthFilter === 'overdue' && !overdue) return false;
      if (healthFilter === 'refunded' && refund.refunded <= 0) return false;
      if (healthFilter === 'closed' && !isClosed) return false;
      if (effectiveSearch) {
        const hay = `${prj.code} ${prj.title} ${prj.dept} ${prj.head}`.toLowerCase();
        if (!hay.includes(effectiveSearch)) return false;
      }
      return true;
    });
  }, [enrichedProjects, categoryFilter, deptFilter, healthFilter, effectiveSearch]);

  const quarterStatus = useMemo(
    () => getQuarterBudgetStatus(filteredProjects.map((x) => x.prj)),
    [filteredProjects]
  );

  const totals = useMemo(() => {
    const thisWeekSpent = filteredProjects.reduce((s, x) => s + x.weekly.thisWeekSpent, 0);
    const nextWeekPlanned = filteredProjects.reduce((s, x) => s + x.weekly.nextWeekPlanned, 0);
    const refunded = filteredProjects.reduce((s, x) => s + x.refund.refunded, 0);
    const refundedCount = filteredProjects.filter((x) => x.refund.refunded > 0).length;
    const closedCount = filteredProjects.filter((x) => x.isClosed).length;
    const overdueCount = filteredProjects.filter((x) => x.overdue).length;
    const onPlanCount = Math.max(0, filteredProjects.length - closedCount - overdueCount);
    const remainingTotal = Math.max(0, quarterStatus.allocated - quarterStatus.spent);
    const spentPct =
      quarterStatus.allocated > 0 ? (quarterStatus.spent / quarterStatus.allocated) * 100 : 0;
    return {
      thisWeekSpent,
      nextWeekPlanned,
      refunded,
      refundedCount,
      closedCount,
      overdueCount,
      onPlanCount,
      remainingTotal,
      spentPct,
    };
  }, [filteredProjects, quarterStatus]);

  // Top projects for weekly dashboard chart (active with weekly activity)
  const weeklyChartData = useMemo(() => {
    return filteredProjects
      .filter((x) => x.weekly.thisWeekSpent > 0 || x.weekly.nextWeekPlanned > 0)
      .sort(
        (a, b) =>
          b.weekly.thisWeekSpent +
          b.weekly.nextWeekPlanned -
          (a.weekly.thisWeekSpent + a.weekly.nextWeekPlanned)
      )
      .slice(0, 7)
      .map((x) => ({
        code: x.prj.code.replace('PRJ-2569-', ''),
        title: x.prj.title,
        thisWeek: x.weekly.thisWeekSpent,
        nextWeek: x.weekly.nextWeekPlanned,
      }));
  }, [filteredProjects]);

  const ITEMS_PER_PAGE = 10;
  const totalPages = Math.max(1, Math.ceil(filteredProjects.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedProjects = filteredProjects.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  // Requests & PO status tab
  const quarterRequests = useMemo(
    () =>
      selectedQuarter === 'all'
        ? requests
        : requests.filter((r) => !r.quarter || r.quarter === selectedQuarter),
    [requests, selectedQuarter]
  );

  const filteredRequests = useMemo(() => {
    return quarterRequests.filter((r) => {
      if (requestStatusFilter === 'pending' && r.currentStage === 'erp_cleared') return false;
      if (requestStatusFilter === 'done' && r.currentStage !== 'erp_cleared') return false;
      if (
        requestStatusFilter === 'aging_14_30' &&
        (r.currentStage === 'erp_cleared' || r.daysPending < 14 || r.daysPending > 30)
      )
        return false;
      if (
        requestStatusFilter === 'aging_over_30' &&
        (r.currentStage === 'erp_cleared' || r.daysPending <= 30)
      )
        return false;
      if (effectiveSearch) {
        const hay = `${r.id} ${r.projectCode} ${r.projectTitle} ${r.deptName} ${r.requesterName}`.toLowerCase();
        if (!hay.includes(effectiveSearch)) return false;
      }
      return true;
    });
  }, [quarterRequests, requestStatusFilter, effectiveSearch]);

  const pendingReqCount = quarterRequests.filter((r) => r.currentStage !== 'erp_cleared').length;
  const pendingPOCount = commitments.filter((c) => !c.status.includes('อนุมัติ')).length;

  const hasActiveFilter =
    categoryFilter !== 'all' || deptFilter !== 'all' || healthFilter !== 'all' || localSearch !== '';

  const resetFilters = () => {
    setCategoryFilter('all');
    setDeptFilter('all');
    setHealthFilter('all');
    setLocalSearch('');
    setCurrentPage(1);
  };

  const isOver = quarterStatus.isOverBudget;

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeroBanner
        codeTag="#PLAN-2569-CTRL"
        statusLabel="งานแผนและงบประมาณ"
        statusTone="amber"
        contextLabel={`อัปเดต ${syncTime}`}
        title="คุมงบประมาณ & แผนรายสัปดาห์"
        subtitle="วิทยาลัยศิลปะ สื่อ และเทคโนโลยี มหาวิทยาลัยเชียงใหม่"
        rightSlot={
          <div className="inline-flex p-1 bg-[#ebeef3] rounded-xl text-xs font-bold">
            {(['all', 'q1', 'q2', 'q3', 'q4'] as const).map((q) => (
              <button
                key={q}
                onClick={() => {
                  onChangeQuarter(q);
                  setCurrentPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all whitespace-nowrap ${
                  selectedQuarter === q
                    ? 'bg-white text-[#994700] font-extrabold shadow-xs'
                    : 'text-[#564337]'
                }`}
              >
                {q === 'all' ? 'ทั้งหมด' : `Q${q.slice(1)}`}
              </button>
            ))}
          </div>
        }
      />

      {/* Clean 2-Tab Navigation */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          onClick={() => setActiveSubTab('control')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
            activeSubTab === 'control'
              ? 'bg-[#e87722] text-white shadow-xs'
              : 'bg-white text-[#564337] border border-[#e5e8ee] hover:bg-[#f1f4f9]'
          }`}
        >
          <span className="material-symbols-outlined text-[17px]">dashboard</span>
          ภาพรวมคุมงบ &amp; รายสัปดาห์
        </button>
        <button
          onClick={() => setActiveSubTab('status')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
            activeSubTab === 'status'
              ? 'bg-[#e87722] text-white shadow-xs'
              : 'bg-white text-[#564337] border border-[#e5e8ee] hover:bg-[#f1f4f9]'
          }`}
        >
          <span className="material-symbols-outlined text-[17px]">fact_check</span>
          สถานะคำขอ
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
              activeSubTab === 'status' ? 'bg-white/25 text-white' : 'bg-[#fff3e6] text-[#994700]'
            }`}
          >
            {pendingReqCount}
          </span>
        </button>
      </div>

      {/* ==================== TAB 1: CONTROL & WEEKLY DASHBOARD ==================== */}
      {activeSubTab === 'control' && (
        <div className="space-y-6">
          {/* Quarter Status Banner: Over Budget vs Remaining */}
          <section
            className={`rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 border ${
              isOver
                ? 'bg-[#fff5f5] border-[#ba1a1a]/30'
                : 'bg-[#f4fbf6] border-[#366847]/25'
            }`}
          >
            <div className="flex items-start gap-3.5">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  isOver ? 'bg-[#ffdad6] text-[#ba1a1a]' : 'bg-[#b8f0c5] text-[#1d5031]'
                }`}
              >
                <span className="material-symbols-outlined text-[24px]">
                  {isOver ? 'warning' : 'verified'}
                </span>
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                      isOver ? 'bg-[#ba1a1a] text-white' : 'bg-[#366847] text-white'
                    }`}
                  >
                    {isOver ? 'ใช้งบเกินกรอบ' : 'งบเหลือตามกรอบ'}
                  </span>
                  <span className="text-xs font-bold text-[#564337]">
                    {QUARTER_LABELS[selectedQuarter]} • {formatCount(filteredProjects.length, 'โครงการ')}
                  </span>
                </div>
                <p className={`text-2xl sm:text-3xl font-black mt-1 tabular-nums ${isOver ? 'text-[#93000a]' : 'text-[#1d5031]'}`}>
                  {isOver
                    ? `เกินกรอบ ${formatMoney(Math.abs(quarterStatus.netBalance))}`
                    : `งบเหลือสุทธิ ${formatMoney(quarterStatus.netBalance)}`}
                </p>
                <p className="text-xs text-[#564337] mt-0.5 tabular-nums">
                  จัดสรร {formatMoney(quarterStatus.allocated)} · จ่ายจริง {formatMoney(quarterStatus.spent)} ({formatPercent(totals.spentPct)}) · ผูกพัน PO {formatMoney(quarterStatus.encumbered)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-6 shrink-0 text-right border-t md:border-t-0 md:border-l border-[#ddc1b2]/40 pt-3 md:pt-0 md:pl-6">
              <div>
                <div className="text-xs sm:text-sm text-[#79564b] font-extrabold">โครงการคืนงบแล้ว</div>
                <div className="text-xl sm:text-2xl font-black text-[#181c20] tabular-nums">
                  {formatMoney(totals.refunded)}
                </div>
                <div className="text-[11px] text-[#366847] font-semibold">
                  {totals.refundedCount} โครงการยืนยันแล้ว
                </div>
              </div>
              <div>
                <div className="text-xs sm:text-sm text-[#79564b] font-extrabold">งบสำรองกลางคณะ</div>
                <div className="text-xl sm:text-2xl font-black text-[#994700] tabular-nums">
                  {formatMoney(centralReserve)}
                </div>
                <div className="text-[11px] text-[#79564b] font-medium">คงเหลือในคลังกลาง</div>
              </div>
            </div>
          </section>

          {/* 3 Clean KPI Cards: This Week vs Next Week Plan + Remaining/Refund */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl p-5 shadow-xs border border-[#ebeef3]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-base sm:text-lg font-extrabold text-[#181c20]">สัปดาห์นี้ใช้จ่ายจริง</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#eef6f0] text-[#1d5031] shrink-0">
                  16–22 พ.ค. 69
                </span>
              </div>
              <div className="text-2xl font-black text-[#366847] mt-2 tabular-nums">
                {formatMoney(totals.thisWeekSpent)}
              </div>
              <p className="text-xs text-[#564337] mt-1">
                จากโครงการที่มีความเคลื่อนไหว {weeklyChartData.length} รายการหลัก
              </p>
            </div>

            <div className="bg-white rounded-2xl p-5 shadow-xs border border-[#ebeef3]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-base sm:text-lg font-extrabold text-[#181c20]">สัปดาห์หน้าวางแผนใช้</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#fff3e6] text-[#994700] shrink-0">
                  23–29 พ.ค. 69
                </span>
              </div>
              <div className="text-2xl font-black text-[#e87722] mt-2 tabular-nums">
                {formatMoney(totals.nextWeekPlanned)}
              </div>
              <p className="text-xs text-[#564337] mt-1 tabular-nums">
                {totals.nextWeekPlanned > totals.thisWeekSpent
                  ? `เพิ่มขึ้น +${formatMoney(totals.nextWeekPlanned - totals.thisWeekSpent)} จากสัปดาห์นี้`
                  : `ลดลง ${formatMoney(totals.thisWeekSpent - totals.nextWeekPlanned)} จากสัปดาห์นี้`}
              </p>
            </div>

            <div className="bg-white rounded-2xl p-5 shadow-xs border border-[#ebeef3]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-base sm:text-lg font-extrabold text-[#181c20]">คงเหลือโครงการ</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#f1f4f9] text-[#564337] shrink-0">
                  คืนแล้ว {formatMoney(totals.refunded)}
                </span>
              </div>
              <div className="text-2xl font-black text-[#181c20] mt-2 tabular-nums">
                {formatMoney(totals.remainingTotal)}
              </div>
              <p className="text-xs text-[#564337] mt-1 tabular-nums">
                หัก PO แล้วเหลือ {formatMoney(Math.max(0, quarterStatus.netBalance))}
                {quarterStatus.overBudgetCount > 0 && (
                  <span className="text-[#ba1a1a] font-bold"> • เกินงบ {quarterStatus.overBudgetCount} โครงการ</span>
                )}
              </p>
            </div>
          </section>

          {/* Asymmetric 2-Column Split (WF-23): Weekly Chart (8 Cols) + สถานะรายการ Card (4 Cols) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-8 bg-white rounded-xl p-5 shadow-xs border border-[#ebeef3] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-black text-[#181c20] flex items-center gap-2">
                    <span className="material-symbols-outlined text-[20px] text-[#e87722]">bar_chart</span>
                    เปรียบเทียบรายสัปดาห์: ใช้จริง vs วางแผนใช้
                  </h2>
                  <p className="text-[11px] text-[#79564b]">
                    แสดง 7 โครงการที่มียอดเคลื่อนไหวสูงสุดในช่วงเวลาที่เลือก
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-bold">
                  <span className="flex items-center gap-1.5 text-[#1d5031]">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#366847]" />
                    สัปดาห์นี้ใช้จริง
                  </span>
                  <span className="flex items-center gap-1.5 text-[#994700]">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#f3b27a]" />
                    แผนสัปดาห์หน้า
                  </span>
                </div>
              </div>

              {weeklyChartData.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#79564b] bg-[#f8fafc] rounded-xl">
                  ไตรมาสที่เลือกยังไม่มีรายการเบิกจ่ายรายสัปดาห์
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={235}>
                  <BarChart data={weeklyChartData} barGap={4}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ebeef3" vertical={false} />
                    <XAxis
                      dataKey="code"
                      tick={{ fontSize: 11, fill: '#564337' }}
                      axisLine={{ stroke: '#e5e8ee' }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`}
                      tick={{ fontSize: 10, fill: '#79564b' }}
                      axisLine={false}
                      tickLine={false}
                      width={48}
                    />
                    <Tooltip
                      formatter={(val: any, name: any) => [formatMoney(Number(val)), name]}
                      labelFormatter={(_, payload) => {
                        const row = payload?.[0]?.payload;
                        return row ? `${row.code} · ${row.title}` : '';
                      }}
                    />
                    <Bar
                      dataKey="thisWeek"
                      name="สัปดาห์นี้ใช้จริง"
                      fill="#366847"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={26}
                    />
                    <Bar
                      dataKey="nextWeek"
                      name="แผนสัปดาห์หน้า"
                      fill="#f3b27a"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={26}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Right Card: สถานะรายการคุมงบ (Exact WF-23 Skeleton) */}
            <div className="lg:col-span-4 bg-white rounded-xl p-5 shadow-xs border border-[#ebeef3] flex flex-col justify-between space-y-3">
              <div>
                <h2 className="text-base sm:text-lg font-black text-[#181c20]">สถานะรายการคุมงบ</h2>
                <p className="text-[11px] text-[#79564b]">สัดส่วนโครงการในขอบเขตที่กรองอยู่</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-[#f4fbf6] border border-[#366847]/25 p-3">
                  <div className="text-[11px] font-bold text-[#1d5031]">กำลังเบิกตามแผน</div>
                  <div className="text-2xl font-black text-[#1d5031] mt-1 tabular-nums">{totals.onPlanCount}</div>
                  <div className="text-[10.5px] text-[#366847]">โครงการ</div>
                </div>
                <div className="rounded-lg bg-[#f8fafc] border border-[#e5e8ee] p-3">
                  <div className="text-[11px] font-bold text-[#564337]">ปิดโครงการแล้ว</div>
                  <div className="text-2xl font-black text-[#181c20] mt-1 tabular-nums">{totals.closedCount}</div>
                  <div className="text-[10.5px] text-[#79564b]">โครงการ</div>
                </div>
              </div>

              <div className="rounded-lg bg-[#fff3e6] border border-[#e87722]/40 px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-[#994700]">โครงการเบิกจ่ายล่าช้า</div>
                  <div className="text-[10.5px] text-[#564337]">รอคำขอ &amp; PO ค้างตรวจ {pendingReqCount + pendingPOCount} รายการ</div>
                </div>
                <span className="text-xl font-black text-[#ba1a1a] tabular-nums shrink-0">{totals.overdueCount}</span>
              </div>

              <div className="pt-2 border-t border-[#ebeef3] flex items-center justify-between text-xs">
                <span className="text-[#79564b] font-semibold">รายการทั้งหมด</span>
                <strong className="text-[#181c20] tabular-nums">{formatCount(filteredProjects.length, 'โครงการ')}</strong>
              </div>
            </div>
          </section>

          {/* Minimal Project Ledger with Weekly + Refund & Confirmer */}
          <section className="bg-white rounded-2xl shadow-xs border border-[#ebeef3] overflow-hidden">
            <div className="p-5 border-b border-[#ebeef3] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg sm:text-xl font-black text-[#181c20]">
                    บัญชีคุมงบรายโครงการ ({formatCount(filteredProjects.length, 'โครงการ')})
                  </h2>
                  <p className="text-[11px] text-[#79564b]">
                    แสดงงบคงเหลือ ยอดคืนงบพร้อมผู้ยืนยัน และความเคลื่อนไหวสัปดาห์นี้–สัปดาห์หน้า
                  </p>
                </div>
                {hasActiveFilter && (
                  <button
                    onClick={resetFilters}
                    className="self-start sm:self-auto px-3 py-1 rounded-lg bg-[#fff3e6] text-[#994700] text-xs font-bold cursor-pointer"
                  >
                    ล้างตัวกรอง
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <input
                  type="text"
                  value={localSearch}
                  onChange={(e) => {
                    setLocalSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="ค้นหารหัส / ชื่อโครงการ..."
                  className="px-3 py-2 rounded-xl bg-[#f8fafc] border border-[#e5e8ee] text-xs text-[#181c20] focus:outline-none focus:border-[#e87722]"
                />
                <select
                  value={deptFilter}
                  onChange={(e) => {
                    setDeptFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  aria-label="เลือกหน่วยงาน"
                  className="px-3 py-2 rounded-xl bg-[#f8fafc] border border-[#e5e8ee] text-xs font-semibold text-[#181c20] focus:outline-none focus:border-[#e87722] cursor-pointer"
                >
                  <option value="all">ทุกหน่วยงาน ({departments.length})</option>
                  <DepartmentGroupedOptions departments={departments} />
                </select>
                <select
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="px-3 py-2 rounded-xl bg-[#f8fafc] border border-[#e5e8ee] text-xs font-semibold text-[#181c20] focus:outline-none focus:border-[#e87722]"
                >
                  <option value="all">ทุกยุทธศาสตร์</option>
                  {INITIAL_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code}: {c.title}
                    </option>
                  ))}
                </select>
                <select
                  value={healthFilter}
                  onChange={(e) => {
                    setHealthFilter(e.target.value as BudgetHealthFilter);
                    setCurrentPage(1);
                  }}
                  className="px-3 py-2 rounded-xl bg-[#f8fafc] border border-[#e5e8ee] text-xs font-semibold text-[#181c20] focus:outline-none focus:border-[#e87722]"
                >
                  <option value="all">ทุกสถานะ</option>
                  <option value="overdue">ล่าช้ากว่าแผน</option>
                  <option value="refunded">มีรายการคืนงบแล้ว</option>
                  <option value="closed">ปิดโครงการแล้ว</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[1040px]">
                <thead>
                  <tr className="bg-[#f8fafc] border-b border-[#ebeef3] text-[11px] font-bold text-[#79564b]">
                    <th className="py-3 px-4">โครงการ / หน่วยงาน (คลิกแถวเพื่อดูรายละเอียด)</th>
                    <th className="py-3 px-3 text-right">งบจัดสรร (บาท)</th>
                    <th className="py-3 px-3 text-right">จ่ายจริง (บาท)</th>
                    <th className="py-3 px-3 text-right">คงเหลือ (บาท)</th>
                    <th className="py-3 px-3">คืนงบ &amp; ผู้ยืนยัน</th>
                    <th className="py-3 px-3 text-right">สัปดาห์นี้ใช้ (บาท)</th>
                    <th className="py-3 px-3 text-right">แผนสัปดาห์หน้า (บาท)</th>
                    <th className="py-3 px-4 text-center">สถานะ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebeef3] text-xs">
                  {paginatedProjects.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-[#79564b]">
                        ไม่พบโครงการตามเงื่อนไขที่เลือก
                      </td>
                    </tr>
                  ) : (
                    paginatedProjects.map(({ prj, remaining, isClosed, overdue, weekly, refund }) => {
                      const spentPct = prj.allocated > 0 ? (prj.spent / prj.allocated) * 100 : 0;
                      const spentColor = overdue ? 'text-[#ba1a1a]' : 'text-[#366847]';
                      const barColor = overdue ? 'bg-[#ba1a1a]' : 'bg-[#366847]';
                      return (
                      <tr
                        key={prj.id}
                        onClick={() => onOpenProjectModal(prj)}
                        className="hover:bg-[#fff9f5] cursor-pointer transition-colors"
                      >
                        <td className="py-3.5 px-4 max-w-[260px]">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[10px] font-bold text-[#994700] bg-[#fff3e6] px-1.5 py-0.5 rounded">
                              {prj.code}
                            </span>
                            <span className="text-[10px] font-bold text-[#79564b]">
                              Q{prj.quarter.slice(1)}
                            </span>
                          </div>
                          <p className="font-bold text-[#181c20] mt-1 line-clamp-1" title={prj.title}>
                            {prj.title}
                          </p>
                          <p className="text-[11px] text-[#79564b] line-clamp-1">{prj.dept}</p>
                        </td>
                        <td className="py-3.5 px-3 text-right tabular-nums whitespace-nowrap font-bold text-[#181c20]">
                          {formatMoney(prj.allocated, false)}
                        </td>
                        <td className="py-3.5 px-3 text-right tabular-nums whitespace-nowrap">
                          <div className={`font-bold ${spentColor}`}>
                            {formatMoney(prj.spent, false)}
                          </div>
                          <div className="flex items-center justify-end gap-1.5 mt-1">
                            <div className="w-16 h-1.5 bg-[#f1f4f9] rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${barColor}`}
                                style={{
                                  width: `${Math.min(100, spentPct)}%`,
                                }}
                              />
                            </div>
                            <span className={`text-[10.5px] font-extrabold ${spentColor}`}>
                              {formatPercent(spentPct)}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-right tabular-nums whitespace-nowrap">
                          <span className={`font-black ${remaining < 0 ? 'text-[#ba1a1a]' : 'text-[#994700]'}`}>
                            {formatMoney(remaining, false)}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 max-w-[210px]">
                          {refund.refunded > 0 ? (
                            <div>
                              <div className="font-bold text-[#1d5031] tabular-nums">
                                คืน {formatMoney(refund.refunded)}
                              </div>
                              <div className="text-[10.5px] text-[#564337] line-clamp-1">
                                ยืนยัน: {refund.confirmedBy || 'รอยืนยัน'}
                              </div>
                              {refund.confirmedDate && (
                                <div className="text-[10px] text-[#79564b]">{refund.confirmedDate}</div>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-[#79564b]">ไม่มีรายการคืนงบ</span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-right tabular-nums whitespace-nowrap font-bold text-[#1d5031]">
                          {weekly.thisWeekSpent > 0 ? formatMoney(weekly.thisWeekSpent, false) : '-'}
                        </td>
                        <td className="py-3.5 px-3 text-right tabular-nums whitespace-nowrap">
                          <div className="font-bold text-[#e87722]">
                            {weekly.nextWeekPlanned > 0 ? formatMoney(weekly.nextWeekPlanned, false) : '-'}
                          </div>
                          {weekly.nextWeekPlanned > 0 && (
                            <div className="text-[10px] text-[#79564b] max-w-[140px] truncate ml-auto" title={weekly.nextWeekNote}>
                              {weekly.nextWeekNote}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          {isClosed ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#eef6f0] text-[#1d5031] text-[10.5px] font-bold">
                              ปิดแล้ว
                            </span>
                          ) : overdue ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#ffdad6] text-[#93000a] text-[10.5px] font-bold">
                              ล่าช้า
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#fff3e6] text-[#994700] text-[10.5px] font-bold">
                              ตามแผน
                            </span>
                          )}
                        </td>
                      </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="px-5 py-3 border-t border-[#ebeef3] flex items-center justify-between text-xs text-[#564337]">
                <span>
                  แสดง {(safePage - 1) * ITEMS_PER_PAGE + 1}–
                  {Math.min(safePage * ITEMS_PER_PAGE, filteredProjects.length)} จาก {filteredProjects.length} โครงการ
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1 rounded-lg border border-[#e5e8ee] bg-white disabled:opacity-40 cursor-pointer font-bold"
                  >
                    ก่อนหน้า
                  </button>
                  <span className="px-2 font-bold text-[#181c20]">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="px-3 py-1 rounded-lg border border-[#e5e8ee] bg-white disabled:opacity-40 cursor-pointer font-bold"
                  >
                    ถัดไป
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== TAB 2: CLEAN STATUS VIEW (REQUESTS & PO) ==================== */}
      {activeSubTab === 'status' && (
        <div className="space-y-6">
          {/* Request Status Table (Status-first, no clutter) */}
          <section className="bg-white rounded-2xl shadow-xs border border-[#ebeef3] overflow-hidden">
            <div className="p-5 border-b border-[#ebeef3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-black text-[#181c20]">
                  สถานะคำขอทั้งหมด ({formatCount(filteredRequests.length, 'รายการ')})
                </h2>
                <p className="text-[11px] text-[#79564b]">
                  แสดงเป็นสถานะกระชับเพื่อลดความซับซ้อนในการติดตาม
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-bold flex-wrap">
                {(() => {
                  const aging14to30 = quarterRequests.filter(
                    (r) => r.currentStage !== 'erp_cleared' && r.daysPending >= 14 && r.daysPending <= 30
                  ).length;
                  const agingOver30 = quarterRequests.filter(
                    (r) => r.currentStage !== 'erp_cleared' && r.daysPending > 30
                  ).length;
                  return (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setRequestStatusFilter((prev) =>
                            prev === 'aging_14_30' ? 'all' : 'aging_14_30'
                          )
                        }
                        className={`px-2.5 py-1 rounded-full border cursor-pointer transition-all ${
                          requestStatusFilter === 'aging_14_30'
                            ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                            : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                        }`}
                      >
                        ค้าง 14–30 วัน: {formatCount(aging14to30, 'รายการ')}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRequestStatusFilter((prev) =>
                            prev === 'aging_over_30' ? 'all' : 'aging_over_30'
                          )
                        }
                        className={`px-2.5 py-1 rounded-full border mr-1 cursor-pointer transition-all ${
                          requestStatusFilter === 'aging_over_30'
                            ? 'bg-[#ba1a1a] text-white border-[#ba1a1a] shadow-xs'
                            : 'bg-[#ffdad6] text-[#93000a] border-[#ba1a1a]/20 hover:bg-[#ffc6bf]'
                        }`}
                      >
                        เกิน 30 วัน: {formatCount(agingOver30, 'รายการ')}
                      </button>
                    </>
                  );
                })()}
                {[
                  { id: 'all' as const, label: `ทั้งหมด (${quarterRequests.length})` },
                  { id: 'pending' as const, label: `กำลังดำเนินการ (${pendingReqCount})` },
                  { id: 'done' as const, label: `เสร็จสิ้น (${quarterRequests.length - pendingReqCount})` },
                ].map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setRequestStatusFilter(c.id)}
                    className={`px-3 py-1 rounded-full cursor-pointer transition-colors ${
                      requestStatusFilter === c.id
                        ? 'bg-[#e87722] text-white'
                        : 'bg-[#f1f4f9] text-[#564337] hover:bg-[#ebeef3]'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[780px]">
                <thead>
                  <tr className="bg-[#f8fafc] border-b border-[#ebeef3] text-[11px] font-bold text-[#79564b]">
                    <th className="py-3 px-4">รหัส / ประเภทคำขอ</th>
                    <th className="py-3 px-3">โครงการ / ผู้ขอ</th>
                    <th className="py-3 px-3 text-right">วงเงิน (บาท)</th>
                    <th className="py-3 px-3">ขั้นตอนปัจจุบัน</th>
                    <th className="py-3 px-4 text-center">สถานะ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebeef3] text-xs">
                  {filteredRequests.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[#79564b]">
                        ไม่พบรายการคำขอในช่วงเวลานี้
                      </td>
                    </tr>
                  ) : (
                    filteredRequests.map((req) => {
                      const stage = WORKFLOW_STAGES.find((s) => s.id === req.currentStage);
                      return (
                        <tr key={req.id}>
                          <td className="py-3 px-4">
                            <span className="font-mono font-bold text-[#181c20]">{req.id}</span>
                            <div className="text-[11px] text-[#79564b]">{req.requestType}</div>
                          </td>
                          <td className="py-3 px-3 max-w-[280px]">
                            <div className="font-bold text-[#181c20] line-clamp-1">{req.projectTitle}</div>
                            <div className="text-[11px] text-[#79564b]">
                              {req.projectCode} · {req.requesterName}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums font-semibold whitespace-nowrap">
                            {req.amount > 0 ? formatMoney(req.amount) : '-'}
                          </td>
                          <td className="py-3 px-3 text-[#564337] whitespace-nowrap">
                            ขั้น {stage?.step || 1}/5 · {stage?.shortLabel}
                          </td>
                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${REQUEST_STATUS_STYLES[req.statusBadge]}`}
                            >
                              {req.statusBadge}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Carry-over Projects & Imprest Loan Contracts (งยย.) Read-only Register */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <section className="bg-white rounded-2xl shadow-xs border border-[#ebeef3] overflow-hidden">
              <div className="p-5 border-b border-[#ebeef3] flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold text-[#181c20]">
                    ทะเบียนโครงการขอเหลื่อมปี (Carry-over)
                  </h2>
                  <p className="text-[11px] text-[#79564b]">ยกยอดไปไตรมาส 1 ปีงบประมาณถัดไป</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#fff3e6] text-[#994700] text-[11px] font-bold">
                  {formatCount(projects.filter((p) => getCarryOverMeta(p)).length, 'โครงการ')}
                </span>
              </div>
              <div className="divide-y divide-[#ebeef3]">
                {projects
                  .map((p) => ({ p, meta: getCarryOverMeta(p) }))
                  .filter((x): x is { p: ProjectItem; meta: NonNullable<ReturnType<typeof getCarryOverMeta>> } => Boolean(x.meta))
                  .map(({ p, meta }) => (
                    <div key={p.id} className="px-5 py-3.5 text-xs flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-bold text-[#181c20] line-clamp-1">{p.title}</div>
                        <div className="text-[11px] text-[#79564b] mt-0.5">
                          {p.code} · {meta.targetQuarter}
                        </div>
                        <div className="text-[11px] text-[#564337] mt-0.5">{meta.reason}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-black text-[#994700] tabular-nums">
                          {formatMoney(meta.carryOverAmount)}
                        </div>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-[#fff3e6] text-[#994700] text-[10px] font-bold">
                          {meta.approvalStatus}
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            </section>

            <section className="bg-white rounded-2xl shadow-xs border border-[#ebeef3] overflow-hidden">
              <div className="p-5 border-b border-[#ebeef3] flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold text-[#181c20]">
                    ทะเบียนสัญญาเงินยืมทดรอง (งยย.)
                  </h2>
                  <p className="text-[11px] text-[#79564b]">อ้างอิงเอกสาร SMOF งานการเงิน CAMT</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#ffdad6] text-[#93000a] text-[11px] font-bold tabular-nums">
                  ค้าง {formatMoney(IMPREST_ADVANCE_CONTRACTS.reduce((s, c) => s + c.outstandingAmount, 0))}
                </span>
              </div>
              <div className="divide-y divide-[#ebeef3]">
                {IMPREST_ADVANCE_CONTRACTS.map((c) => (
                  <div key={c.contractNo} className="px-5 py-3.5 text-xs flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#994700]">{c.contractNo}</span>
                        <span className="font-mono text-[10.5px] text-[#79564b]">{c.smofNo}</span>
                      </div>
                      <div className="font-semibold text-[#181c20] mt-0.5">{c.loanType}</div>
                      <div className="text-[11px] text-[#79564b]">
                        ผู้ยืม: {c.borrowerName} ({c.deptCode})
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className={`font-black tabular-nums ${c.outstandingAmount > 0 ? 'text-[#ba1a1a]' : 'text-[#1d5031]'}`}>
                        {c.outstandingAmount > 0 ? formatMoney(c.outstandingAmount) : 'ชดใช้ครบ'}
                      </div>
                      <div className="text-[10.5px] text-[#79564b] mt-0.5">
                        {c.overdueDays > 0 ? `เกินกำหนด ${c.overdueDays} วัน` : `กำหนด ${c.dueDateLabel}`}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
