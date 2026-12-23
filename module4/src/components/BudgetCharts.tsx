import React, { useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  ReferenceLine,
  ComposedChart,
  Line,
} from 'recharts';
import {
  DepartmentSummary,
  ProjectItem,
  StrategicCategory,
  QuarterType,
  INITIAL_CATEGORIES,
} from '../data/mockData';
import {
  MONTHLY_DISBURSEMENT_TREND,
  HISTORICAL_YEARS_DATA,
  QUARTERLY_YOY_COMPARISON,
} from '../data/chartData';
import { formatMoney, formatPercent, formatCount } from '../utils/formatters';

// ===================== Shared Helpers =====================

const formatAxisMillions = (value: number): string => {
  if (value >= 1000000) return `${(value / 1000000).toFixed(2)} ลบ.`;
  if (value >= 1000) return `${(value / 1000).toFixed(0)}K`;
  return value.toFixed(0);
};

const formatCompactBaht = (value: number): string => formatMoney(value, false);

const CustomTooltipStyle: React.CSSProperties = {
  background: 'rgba(255,255,255,0.97)',
  border: '1px solid #ddc1b2',
  borderRadius: '12px',
  padding: '10px 14px',
  fontSize: '12px',
  boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
};

// ===================== 1. CAPSULE CHART: Allocated vs Used by Department =====================

interface DeptBarChartProps {
  departments: DepartmentSummary[];
  projects: ProjectItem[];
  selectedQuarter: QuarterType;
  selectedCategoryId?: string;
  selectedDeptCode?: string | null;
  onSelectDept?: (deptCode: string) => void;
}

export const DeptBudgetBarChart = ({
  departments,
  projects,
  selectedQuarter,
  selectedCategoryId = 'all',
  selectedDeptCode = null,
  onSelectDept,
}: DeptBarChartProps) => {
  const [viewCount, setViewCount] = useState<8 | 15 | 'all'>(8);
  const [sortMode, setSortMode] = useState<'allocated_desc' | 'pct_desc' | 'pct_asc'>('allocated_desc');

  const rawData = departments
    .map((d) => {
      const deptProjects = projects.filter((p) => p.dept.includes(`(${d.code})`));
      const allocated = deptProjects.reduce((sum, p) => sum + p.allocated, 0);
      const spent = deptProjects.reduce((sum, p) => sum + p.spent, 0);
      const safeSpent = Math.min(spent, allocated);
      const prjCount = deptProjects.length;

      const pct = allocated > 0 ? (safeSpent / allocated) * 100 : 0;
      return {
        name: d.code,
        fullName: d.name,
        en: d.en,
        prjCount,
        จัดสรร: allocated,
        เบิกจ่าย: safeSpent,
        remaining: Math.max(0, allocated - safeSpent),
        pct,
        pctFormatted: formatPercent(pct),
      };
    })
    .filter((d) => d.จัดสรร > 0 || d.เบิกจ่าย > 0);

  const sortedData = [...rawData].sort((a, b) => {
    if (sortMode === 'allocated_desc') return b.จัดสรร - a.จัดสรร;
    if (sortMode === 'pct_desc') return b.pct - a.pct;
    return a.pct - b.pct;
  });

  const displayData = viewCount === 'all' ? sortedData : sortedData.slice(0, viewCount);
  const maxAllocated = Math.max(...sortedData.map((d) => d.จัดสรร), 1);

  const selectedCat =
    selectedCategoryId !== 'all'
      ? INITIAL_CATEGORIES.find((c) => c.id === selectedCategoryId)
      : null;

  return (
    <div
      className="bg-white rounded-xl p-6 shadow-[0_1px_3px_rgba(0,0,0,0.04)] border border-slate-200/80 flex flex-col justify-between h-full"
      style={{ fontFamily: "'Sarabun', 'Plus Jakarta Sans', sans-serif" }}
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-2 border-b border-slate-100">
        <div>
          <h3 className="text-base font-bold text-[#181c20] flex items-center gap-2 flex-wrap">
            <span>งบจัดสรรเทียบเบิกจ่ายจริง รายหน่วยงาน</span>
            {selectedCat && (
              <span className="text-xs font-normal text-slate-500">({selectedCat.title})</span>
            )}
          </h3>
          <p className="text-[11px] text-[#79564b] mt-0.5">
            {onSelectDept
              ? 'คลิกที่แถวหน่วยงานเพื่อเจาะลึก Layer 2 รายโครงการ (หน่วย: บาท • ทศนิยม 2 ตำแหน่ง)'
              : 'หน่วย: บาท (ทศนิยม 2 ตำแหน่ง)'}{' '}
            •{' '}
            {selectedQuarter === 'all'
              ? 'ทุกไตรมาส'
              : `ไตรมาส ${selectedQuarter.slice(1)}`}{' '}
            ({formatCount(rawData.length, 'หน่วยงาน')})
          </p>
        </div>

        {/* Clean Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg text-[11px]">
            {[
              { id: 'allocated_desc' as const, label: 'งบมากสุด' },
              { id: 'pct_desc' as const, label: 'เบิกสูงสุด' },
              { id: 'pct_asc' as const, label: 'เบิกน้อยสุด' },
            ].map((s) => (
              <button
                key={s.id}
                onClick={() => setSortMode(s.id)}
                className={`px-2 py-1 rounded-md font-medium transition-all cursor-pointer ${
                  sortMode === s.id
                    ? 'bg-white text-[#181c20] shadow-xs font-bold'
                    : 'text-slate-500 hover:text-[#181c20]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg text-[11px]">
            {([8, 15, 'all'] as const).map((cnt) => (
              <button
                key={String(cnt)}
                onClick={() => setViewCount(cnt)}
                className={`px-2 py-1 rounded-md font-medium transition-all cursor-pointer ${
                  viewCount === cnt
                    ? 'bg-white text-[#181c20] shadow-xs font-bold'
                    : 'text-slate-500 hover:text-[#181c20]'
                }`}
              >
                {cnt === 'all' ? 'ทั้งหมด' : `${cnt} หน่วย`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Department Rows */}
      <div
        className={`divide-y divide-slate-100 flex-1 flex flex-col justify-start ${
          viewCount === 'all' || displayData.length > 8 ? 'max-h-[480px] overflow-y-auto pr-1' : ''
        }`}
      >
        {displayData.map((d, index) => {
          const allocPct = (d.จัดสรร / maxAllocated) * 100;
          const spentPctOfMax = (d.เบิกจ่าย / maxAllocated) * 100;
          const isSelected = selectedDeptCode === d.name;

          const pctColor =
            d.pct >= 80
              ? 'text-[#16a34a]'
              : d.pct >= 50
              ? 'text-[#d97706]'
              : 'text-[#dc2626]';

          return (
            <div
              key={d.name}
              onClick={() => onSelectDept?.(isSelected ? '' : d.name)}
              className={`py-3 first:pt-1 last:pb-1 flex items-center gap-3 sm:gap-4 rounded-lg px-2 -mx-2 transition-all ${
                onSelectDept ? 'cursor-pointer hover:bg-[#fff7f0]' : ''
              } ${isSelected ? 'bg-[#fff3e6] ring-1 ring-[#e87722]/50' : ''}`}
              data-tooltip={`${d.fullName} (${d.name}) • เบิกจ่าย ${formatMoney(d.เบิกจ่าย)} / จัดสรร ${formatMoney(d.จัดสรร)}`}
            >
              <span className="w-5 text-right text-xs font-medium text-slate-400 tabular-nums shrink-0">
                {index + 1}
              </span>

              <div className="w-36 sm:w-44 shrink-0">
                <div
                  className="text-xs sm:text-[13px] font-bold text-[#181c20] leading-snug line-clamp-2 flex items-center gap-1"
                  title={`${d.fullName} (${d.en})`}
                >
                  <span>{d.fullName}</span>
                </div>
                <div className="text-[11px] text-slate-500 font-normal mt-0.5 flex items-center gap-1.5">
                  <span>{d.name}</span>
                  <span>•</span>
                  <span>{formatCount(d.prjCount, 'โครงการ')}</span>
                </div>
              </div>

              <div className="flex-1 min-w-[60px] relative h-2.5">
                <div
                  className="absolute left-0 top-0 h-2.5 rounded-full bg-slate-200/80"
                  style={{ width: `${allocPct}%` }}
                  data-tooltip={`งบจัดสรร: ${formatMoney(d.จัดสรร)}`}
                />
                <div
                  className="absolute left-0 top-0 h-2.5 rounded-full bg-[#e87722] transition-all duration-500"
                  style={{ width: `${Math.min(allocPct, spentPctOfMax)}%` }}
                  data-tooltip={`เบิกจ่ายจริง: ${formatMoney(d.เบิกจ่าย)} (${d.pctFormatted})`}
                />
              </div>

              <div className="flex items-center gap-2.5 shrink-0 tabular-nums text-right">
                <span className="text-[11px] text-slate-500 whitespace-nowrap hidden md:inline">
                  {formatCompactBaht(d.เบิกจ่าย)} / {formatCompactBaht(d.จัดสรร)}
                </span>
                <span className={`text-xs sm:text-sm font-bold w-16 text-right ${pctColor}`}>
                  {d.pctFormatted}
                </span>
                {onSelectDept && (
                  <span className="material-symbols-outlined text-[16px] text-[#e87722]">
                    {isSelected ? 'filter_alt' : 'chevron_right'}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ===================== 2. STRATEGIC CATEGORIES LIST CHART =====================

interface BudgetDonutChartProps {
  categories: StrategicCategory[];
  projects: ProjectItem[];
  selectedQuarter: QuarterType;
  selectedCategoryId?: string;
  onSelectCategory?: (id: string) => void;
}

export const BudgetDonutChart = ({
  categories,
  projects,
  selectedCategoryId = 'all',
  onSelectCategory,
}: BudgetDonutChartProps) => {
  const colors: Record<string, string> = {
    research: '#6b8cae',
    academic: '#e87722',
    student: '#5f9ea0',
    org: '#94a3b8',
    service: '#c98a9e',
  };

  const categoryStats = categories.map((cat) => {
    const catProjects = projects.filter((p) => p.category === cat.id);
    const allocated = catProjects.reduce((sum, p) => sum + p.allocated, 0);
    const spent = catProjects.reduce((sum, p) => sum + p.spent, 0);
    const remaining = Math.max(0, allocated - spent);
    const spentPct = allocated > 0 ? (spent / allocated) * 100 : 0;

    return {
      id: cat.id,
      name: cat.title,
      code: cat.code,
      value: allocated,
      color: colors[cat.id] || '#64748b',
      allocated,
      spent,
      remaining,
      spentPct,
      projectCount: catProjects.length,
    };
  });

  const strategicList = categoryStats
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value);

  const total = strategicList.reduce((s, d) => s + d.value, 0);
  const totalRemaining = strategicList.reduce((s, d) => s + d.remaining, 0);

  return (
    <div
      className="bg-white rounded-xl p-6 shadow-[0_1px_3px_rgba(0,0,0,0.04)] border border-slate-200/80 flex flex-col justify-between h-full"
      style={{ fontFamily: "'Sarabun', 'Plus Jakarta Sans', sans-serif" }}
    >
      <div className="pb-4 mb-4 border-b border-slate-100">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[#181c20]">
            ยุทธศาสตร์: งบประมาณและการเบิกจ่าย
          </h3>
          {selectedCategoryId !== 'all' && (
            <button
              onClick={() => onSelectCategory?.('all')}
              className="text-xs text-slate-500 hover:text-[#181c20] font-medium underline cursor-pointer"
            >
              ล้างการเลือก
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-baseline gap-6 mt-3 tabular-nums">
          <div>
            <span className="text-xs text-slate-400 block">งบจัดสรรรวม (บาท)</span>
            <span className="text-lg font-bold text-[#181c20]">
              {formatMoney(total)}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block">คงเหลือรวม (บาท)</span>
            <span className="text-lg font-bold text-slate-600">
              {formatMoney(totalRemaining)}
            </span>
          </div>
        </div>
      </div>

      <div className="divide-y divide-slate-100 flex-1 flex flex-col justify-between">
        {strategicList.map((item, idx) => {
          const sharePct = total > 0 ? formatPercent((item.value / total) * 100) : '0.00%';
          const isSelected = selectedCategoryId === item.id;
          const codeLabel = item.code || `SO-${idx + 1}`;

          return (
            <div
              key={item.id}
              onClick={() => onSelectCategory?.(isSelected ? 'all' : item.id)}
              className={`py-3 first:pt-1 last:pb-1 px-2 -mx-2 rounded-lg transition-colors cursor-pointer ${
                isSelected ? 'bg-slate-100/90' : 'hover:bg-slate-50'
              }`}
              data-tooltip={`${codeLabel} ${item.name} • จัดสรร ${formatMoney(item.allocated)} • เบิกจ่าย ${formatMoney(item.spent)} • คงเหลือ ${formatMoney(item.remaining)}`}
            >
              <div className="flex items-baseline justify-between gap-2 mb-2">
                <div className="text-xs sm:text-[13px] font-bold text-[#181c20] leading-snug">
                  <span className="text-slate-400 font-medium mr-1.5">{codeLabel}</span>
                  <span>{item.name}</span>
                  <span className="text-[11px] font-normal text-slate-400 ml-1.5">
                    ({formatCount(item.projectCount, 'โครงการ')})
                  </span>
                </div>
                <div className="text-xs text-slate-500 tabular-nums shrink-0 whitespace-nowrap">
                  {sharePct} · {formatMoney(item.allocated)}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(100, item.spentPct)}%`,
                      backgroundColor: item.color,
                    }}
                  />
                </div>
                <span className="text-xs font-bold text-[#181c20] tabular-nums w-16 text-right shrink-0">
                  {formatPercent(item.spentPct)}
                </span>
              </div>

              <div className="mt-1 text-[11px] text-slate-400 tabular-nums text-right">
                คงเหลือ {formatMoney(item.remaining)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ===================== 3. MULTI-VIEW TREND & HISTORICAL COMPARISON CHART =====================

interface DisbursementTrendChartProps {
  selectedQuarter: QuarterType;
  selectedCategoryId?: string;
}

export const DisbursementTrendChart = ({
  selectedQuarter,
  selectedCategoryId = 'all',
}: DisbursementTrendChartProps) => {
  const [chartTab, setChartTab] = useState<'monthly_bars' | 'cumulative' | 'yoy_quarter' | 'historical_5y'>('monthly_bars');

  let chartData =
    selectedQuarter === 'all'
      ? MONTHLY_DISBURSEMENT_TREND
      : MONTHLY_DISBURSEMENT_TREND.filter(
          (d) => d.label.toLowerCase() === selectedQuarter.toLowerCase()
        );

  const selectedCat =
    selectedCategoryId !== 'all'
      ? INITIAL_CATEGORIES.find((c) => c.id === selectedCategoryId)
      : null;
  const activeCeiling = selectedCat ? selectedCat.budget : 12000000;

  if (selectedCat) {
    const ratio = selectedCat.budget / 8550000;
    const spentRatio = selectedCat.actual / 5820000;
    chartData = chartData.map((d) => ({
      ...d,
      plan: Math.round(d.plan * ratio),
      actual: d.actual !== null ? Math.round(d.actual * spentRatio) : null,
      monthlyPlan: Math.round(d.monthlyPlan * ratio),
      monthlyActual: d.monthlyActual !== null ? Math.round(d.monthlyActual * spentRatio) : null,
    }));
  }

  const latestDataWithActual = [...chartData].reverse().find((d) => d.actual !== null);
  const latestMonth = latestDataWithActual?.month || 'มิ.ย. 69';
  const latestActual = latestDataWithActual?.actual || 0;
  const latestPlan = latestDataWithActual?.plan || 1;
  const diffPct = ((latestActual - latestPlan) / latestPlan) * 100;
  const isAheadOrOnTrack = diffPct >= 0;
  const diffText = isAheadOrOnTrack
    ? diffPct === 0
      ? 'ตรงเป้า 100.00%'
      : `สูงกว่าแผน +${formatPercent(diffPct)}`
    : `ต่ำกว่าแผน ${formatPercent(Math.abs(diffPct))}`;

  const categoryLabel = selectedCat ? ` (${selectedCat.title})` : ' (ภาพรวมทั้งวิทยาลัย)';

  const CustomMoneyTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return (
      <div style={CustomTooltipStyle}>
        <p className="font-bold text-[#181c20] mb-1.5">{label}</p>
        {payload.map((p: any) => (
          <div key={p.dataKey} className="flex items-center justify-between gap-4 text-xs py-0.5">
            <span className="flex items-center gap-1.5 text-[#564337]">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.color }} />
              {p.name}:
            </span>
            <strong className="tabular-nums text-[#181c20]">
              {p.dataKey === 'utilizationRate'
                ? formatPercent(Number(p.value))
                : p.value !== null && p.value !== undefined
                ? formatMoney(Number(p.value))
                : 'งวดอนาคต (รอเบิกจ่าย)'}
            </strong>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="bg-white rounded-2xl p-5 shadow-xs border border-[#ddc1b2]/30 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#181c20] flex items-center gap-2 flex-wrap">
            <span className="material-symbols-outlined text-[18px] text-[#e87722]">trending_up</span>
            <span>
              {chartTab === 'monthly_bars' && 'เปรียบเทียบแผน vs จ่ายจริงรายเดือน (12 เดือน ต.ค. - ก.ย.)'}
              {chartTab === 'cumulative' && 'แนวโน้มการเบิกจ่ายสะสมรายเดือน vs กรอบแผน 2569'}
              {chartTab === 'yoy_quarter' && 'เปรียบเทียบไตรมาสต่อไตรมาส (ปีงบ 2568 vs ปีงบ 2569)'}
              {chartTab === 'historical_5y' && 'แนวโน้มงบประมาณย้อนหลัง 5 ปี (ปีงบ 2565 - 2569)'}
            </span>
            {selectedCat && (
              <span className="text-xs text-[#e87722] font-semibold">({selectedCat.title})</span>
            )}
          </h3>
          <p className="text-[11px] text-[#79564b] mt-0.5">
            {chartTab === 'historical_5y'
              ? 'เทียบกรอบงบอนุมัติ ยอดเบิกจ่ายจริง ยอดคืนกองกลาง และงบเหลื่อมปี ย้อนหลัง 5 ปี เพื่อกำหนดกรอบปีถัดไป'
              : chartTab === 'yoy_quarter'
              ? 'เทียบการใช้จ่ายแต่ละไตรมาสกับปีที่ผ่านมา ช่วยให้ผู้บริหารเห็นช่วงเดือนที่เบิกจ่ายหนาแน่น'
              : 'เดือน ก.ค. – ก.ย. 2569 เป็นงวดอนาคต (Planned Only • ยังไม่แสดงยอดเบิกจ่ายจริง เพื่อป้องกันการเข้าใจผิด)'}
          </p>
        </div>

        {/* 4 Tabs for Instant Comparison */}
        <div className="inline-flex p-1 bg-[#f1f4f9] rounded-xl text-[11px] font-bold flex-wrap gap-1">
          {[
            { id: 'monthly_bars' as const, label: '12 เดือน (แท่งรายเดือน)', icon: 'bar_chart' },
            { id: 'cumulative' as const, label: 'ยอดสะสมทั้งปี', icon: 'show_chart' },
            { id: 'yoy_quarter' as const, label: 'เทียบไตรมาส (ปีนี้/ปีก่อน)', icon: 'compare_arrows' },
            { id: 'historical_5y' as const, label: 'ย้อนหลัง 5 ปี (2565-2569)', icon: 'history' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setChartTab(t.id)}
              className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                chartTab === t.id
                  ? 'bg-[#e87722] text-white shadow-xs'
                  : 'text-[#564337] hover:text-[#181c20] hover:bg-white'
              }`}
            >
              <span className="material-symbols-outlined text-[14px]">{t.icon}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Chart View 1: 12-Month Bars (Plan vs Actual + Explicit Future Month Notice) */}
      {chartTab === 'monthly_bars' && (
        <ResponsiveContainer width="100%" height={290}>
          <BarChart data={chartData} barGap={4}>
            <CartesianGrid strokeDasharray="3 3" stroke="#ebeef3" vertical={false} />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 10, fill: '#79564b' }}
              axisLine={{ stroke: '#ddc1b2' }}
              tickLine={false}
            />
            <YAxis
              domain={[0, (dataMax: number) => Math.ceil(dataMax * 1.14)]}
              tickFormatter={formatAxisMillions}
              tick={{ fontSize: 10, fill: '#79564b' }}
              axisLine={false}
              tickLine={false}
              width={64}
            />
            <Tooltip content={<CustomMoneyTooltip />} />
            <Bar
              dataKey="monthlyPlan"
              name="แผนรายเดือน"
              fill="#f3b27a"
              radius={[6, 6, 0, 0]}
              maxBarSize={26}
            />
            <Bar
              dataKey="monthlyActual"
              name="เบิกจ่ายจริงรายเดือน"
              fill="#366847"
              radius={[6, 6, 0, 0]}
              maxBarSize={26}
            />
            <Bar
              dataKey="lastYearActual"
              name="เบิกจ่ายจริงปี 2568 (เทียบปีก่อน)"
              fill="#94a3b8"
              radius={[6, 6, 0, 0]}
              maxBarSize={18}
            />
          </BarChart>
        </ResponsiveContainer>
      )}

      {/* Chart View 2: Cumulative S-Curve */}
      {chartTab === 'cumulative' && (
        <ResponsiveContainer width="100%" height={290}>
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id="gradPlan" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#e87722" stopOpacity={0.15} />
                <stop offset="95%" stopColor="#e87722" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id="gradActual" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#366847" stopOpacity={0.22} />
                <stop offset="95%" stopColor="#366847" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#ebeef3" vertical={false} />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 10, fill: '#79564b' }}
              axisLine={{ stroke: '#ddc1b2' }}
              tickLine={false}
            />
            <YAxis
              domain={[0, (dataMax: number) => Math.ceil(dataMax * 1.14)]}
              tickFormatter={formatAxisMillions}
              tick={{ fontSize: 10, fill: '#79564b' }}
              axisLine={false}
              tickLine={false}
              width={64}
            />
            <Tooltip content={<CustomMoneyTooltip />} />
            <ReferenceLine
              y={activeCeiling}
              stroke="#e87722"
              strokeDasharray="6 3"
              strokeWidth={1.5}
              label={{
                value: `เพดานงบ ${(activeCeiling / 1000000).toFixed(2)} ลบ.`,
                position: 'right',
                fontSize: 10,
                fill: '#e87722',
                fontWeight: 700,
              }}
            />
            <Area
              type="monotone"
              dataKey="plan"
              name="แผนเบิกจ่ายสะสม"
              stroke="#e87722"
              strokeWidth={2.5}
              strokeDasharray="6 3"
              fill="url(#gradPlan)"
              dot={false}
              connectNulls
            />
            <Area
              type="monotone"
              dataKey="actual"
              name="เบิกจ่ายจริงสะสม"
              stroke="#366847"
              strokeWidth={2.5}
              fill="url(#gradActual)"
              dot={{ r: 3.5, fill: '#366847', stroke: '#fff', strokeWidth: 2 }}
              activeDot={{ r: 5, fill: '#366847', stroke: '#fff', strokeWidth: 2 }}
              connectNulls={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}

      {/* Chart View 3: Quarterly YoY Comparison */}
      {chartTab === 'yoy_quarter' && (
        <ResponsiveContainer width="100%" height={290}>
          <BarChart data={QUARTERLY_YOY_COMPARISON} barGap={6}>
            <CartesianGrid strokeDasharray="3 3" stroke="#ebeef3" vertical={false} />
            <XAxis
              dataKey="quarter"
              tick={{ fontSize: 11, fill: '#181c20', fontWeight: 600 }}
              axisLine={{ stroke: '#ddc1b2' }}
              tickLine={false}
            />
            <YAxis
              domain={[0, (dataMax: number) => Math.ceil(dataMax * 1.14)]}
              tickFormatter={formatAxisMillions}
              tick={{ fontSize: 10, fill: '#79564b' }}
              axisLine={false}
              tickLine={false}
              width={64}
            />
            <Tooltip content={<CustomMoneyTooltip />} />
            <Bar dataKey="actual2568" name="ใช้จริง ปีงบ 2568" fill="#94a3b8" radius={[6, 6, 0, 0]} maxBarSize={32} />
            <Bar dataKey="plan2569" name="แผน ปีงบ 2569" fill="#f3b27a" radius={[6, 6, 0, 0]} maxBarSize={32} />
            <Bar dataKey="actual2569" name="ใช้จริง ปีงบ 2569" fill="#e87722" radius={[6, 6, 0, 0]} maxBarSize={32} />
          </BarChart>
        </ResponsiveContainer>
      )}

      {/* Chart View 4: 5-Year Historical Trend (2565 - 2569) */}
      {chartTab === 'historical_5y' && (
        <div className="space-y-3">
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={HISTORICAL_YEARS_DATA} barGap={6}>
              <CartesianGrid strokeDasharray="3 3" stroke="#ebeef3" vertical={false} />
              <XAxis
                dataKey="fiscalYear"
                tick={{ fontSize: 11, fill: '#181c20', fontWeight: 700 }}
                axisLine={{ stroke: '#ddc1b2' }}
                tickLine={false}
              />
              <YAxis
                yAxisId="left"
                domain={[0, 14000000]}
                tickFormatter={formatAxisMillions}
                tick={{ fontSize: 10, fill: '#79564b' }}
                axisLine={false}
                tickLine={false}
                width={64}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                domain={[0, 100]}
                tickFormatter={(v) => `${v}%`}
                tick={{ fontSize: 10, fill: '#366847' }}
                axisLine={false}
                tickLine={false}
                width={42}
              />
              <Tooltip content={<CustomMoneyTooltip />} />
              <Bar yAxisId="left" dataKey="approvedPlan" name="กรอบงบอนุมัติ" fill="#cbd5e1" radius={[6, 6, 0, 0]} maxBarSize={30} />
              <Bar yAxisId="left" dataKey="actualSpent" name="เบิกจ่ายจริง" fill="#e87722" radius={[6, 6, 0, 0]} maxBarSize={30} />
              <Bar yAxisId="left" dataKey="carryOverAmount" name="ขอเหลื่อมปี (ยกไปปีถัดไป)" fill="#f3b27a" radius={[6, 6, 0, 0]} maxBarSize={22} />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="utilizationRate"
                name="อัตราเบิกจ่าย (%)"
                stroke="#366847"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#366847', stroke: '#fff', strokeWidth: 2 }}
              />
            </ComposedChart>
          </ResponsiveContainer>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
            {HISTORICAL_YEARS_DATA.map((yr) => (
              <div key={yr.fiscalYear} className="p-2.5 rounded-xl bg-[#f8fafc] border border-[#ddc1b2]/40">
                <div className="font-bold text-[#181c20]">ปีงบ {yr.fiscalYear}</div>
                <div className="text-[#564337] tabular-nums mt-0.5">
                  ใช้จริง {formatMoney(yr.actualSpent)}
                </div>
                <div className="flex justify-between items-center mt-1 pt-1 border-t border-slate-200 tabular-nums">
                  <span className="text-[#366847] font-bold">{formatPercent(yr.utilizationRate)}</span>
                  <span className="text-[#994700] font-semibold">
                    เหลื่อม {formatMoney(yr.carryOverAmount)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer Context Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#ebeef3] text-[11px]">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[15px] text-[#e87722]">info</span>
          <span className="text-[#79564b]">
            ณ เดือน {latestMonth}
            {categoryLabel}: เบิกจ่ายสะสม <strong className="text-[#181c20] tabular-nums">{formatMoney(latestActual)}</strong>{' '}
            (<strong className={isAheadOrOnTrack ? 'text-[#366847]' : 'text-[#ba1a1a]'}>{diffText}</strong>)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-full bg-[#f1f4f9] text-[#564337] font-semibold">
            งวดอนาคต: ก.ค. – ก.ย. 2569 (Planned Only)
          </span>
          <span className="text-[#79564b]">
            หน่วยแสดงผล: <strong className="text-[#181c20]">บาท (.00) และ % (.00)</strong>
          </span>
        </div>
      </div>
    </div>
  );
};
