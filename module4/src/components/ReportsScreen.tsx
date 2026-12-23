import { useMemo, useState } from 'react';
import { INITIAL_CATEGORIES, INITIAL_DEPARTMENTS, ProjectItem, QuarterType } from '../data/mockData';
import { ROLE_PROFILES, UserRole } from '../data/roleData';
import {
  ALL_STANDARD_SUBCATEGORIES,
  computeExecutiveHealth,
  getCarryOverMeta,
  getProjectExpenseBreakdown,
} from '../data/module4Data';
import { formatMoney, formatPercent, formatCount } from '../utils/formatters';

interface ReportsScreenProps {
  currentRole?: UserRole;
  unitHeadGroupLabel?: string;
  onExportReport?: (customProjects?: ProjectItem[]) => void;
  onSignedSuccess: () => void;
  projects?: ProjectItem[];
  onExportProjectReport?: (prj: ProjectItem) => void;
  onOpenProject?: (prj: ProjectItem) => void;
}

type ExportColumnKey =
  | 'code'
  | 'title'
  | 'dept'
  | 'quarter'
  | 'subCategory'
  | 'allocated'
  | 'spent'
  | 'remaining'
  | 'pct'
  | 'carryOver';

const EXPORT_COLUMN_OPTIONS: { key: ExportColumnKey; label: string }[] = [
  { key: 'code', label: 'รหัสโครงการ' },
  { key: 'title', label: 'ชื่อโครงการ' },
  { key: 'dept', label: 'หน่วยงาน' },
  { key: 'quarter', label: 'ไตรมาส' },
  { key: 'subCategory', label: 'หมวดรายจ่ายย่อยหลัก' },
  { key: 'allocated', label: 'งบจัดสรร (บาท)' },
  { key: 'spent', label: 'เบิกจ่ายจริง (บาท)' },
  { key: 'remaining', label: 'คงเหลือ (บาท)' },
  { key: 'pct', label: '% เบิกจ่าย' },
  { key: 'carryOver', label: 'สถานะงบเหลื่อมปี' },
];

export const ReportsScreen = ({
  currentRole = 'executive',
  unitHeadGroupLabel,
  onExportReport,
  projects = [],
  onExportProjectReport,
  onOpenProject,
}: ReportsScreenProps) => {
  const isUnitHead = currentRole === 'unit_head';
  const [activeTab, setActiveTab] = useState<'kpis' | 'custom_builder' | 'carryover_imprest' | 'policy'>('kpis');
  const [appliedRecommendations, setAppliedRecommendations] = useState<number[]>([]);
  const [benchmarkSegment, setBenchmarkSegment] = useState<'academic' | 'research' | 'student' | 'service' | 'support'>('student');
  const [reportPeriod, setReportPeriod] = useState<'month' | 'quarter' | 'year'>('quarter');

  // Custom Column Report Builder + Cross-Project Expense Sub-Category Search state
  const [selectedColumns, setSelectedColumns] = useState<ExportColumnKey[]>([
    'code',
    'title',
    'dept',
    'quarter',
    'subCategory',
    'allocated',
    'spent',
    'remaining',
    'pct',
    'carryOver',
  ]);
  const [subCategoryFilter, setSubCategoryFilter] = useState<string>('ALL');
  const [deptFilter, setDeptFilter] = useState<string>('ALL');
  const [quarterFilter, setQuarterFilter] = useState<QuarterType>('all');
  const [expenseSearchText, setExpenseSearchText] = useState<string>('');

  const healthSummary = useMemo(() => computeExecutiveHealth(projects), [projects]);
  const reportTotals = useMemo(() => {
    const allocated = projects.reduce((sum, project) => sum + project.allocated, 0);
    const spent = projects.reduce((sum, project) => sum + project.spent, 0);
    return { allocated, spent, remaining: allocated - spent };
  }, [projects]);
  const unitRows = useMemo(() => {
    const groups = new Map<string, { name: string; allocated: number; spent: number; projects: ProjectItem[] }>();
    projects.forEach((project) => {
      const group = groups.get(project.dept) ?? { name: project.dept, allocated: 0, spent: 0, projects: [] };
      group.allocated += project.allocated;
      group.spent += project.spent;
      group.projects.push(project);
      groups.set(project.dept, group);
    });
    return [...groups.values()].map((unit) => ({
      ...unit,
      variance: unit.spent - unit.allocated,
      pct: unit.allocated ? unit.spent / unit.allocated * 100 : 0,
    })).sort((a, b) => a.pct - b.pct).slice(0, 5);
  }, [projects]);

  const strategicTabs = useMemo(() => {
    const defaultTabs = [
      { id: 'student' as const, label: 'พัฒนานักศึกษา (SO-1)', budget: 1650000, spent: 1120000, disbPct: 67.88, kpiScore: '94.00%' },
      { id: 'academic' as const, label: 'วิชาการ (SO-2)', budget: 2450000, spent: 1720000, disbPct: 70.20, kpiScore: '92.00%' },
      { id: 'research' as const, label: 'วิจัย (SO-3)', budget: 1680000, spent: 1150000, disbPct: 68.45, kpiScore: '89.00%' },
      { id: 'service' as const, label: 'บริการวิชาการ (SO-4)', budget: 1220000, spent: 780000, disbPct: 63.93, kpiScore: '88.00%' },
      { id: 'support' as const, label: 'สนับสนุน (SO-5)', budget: 1550000, spent: 1050000, disbPct: 67.74, kpiScore: '95.00%' },
    ];
    if (!isUnitHead) return defaultTabs;

    return INITIAL_CATEGORIES.map((category) => {
      const categoryProjects = projects.filter((project) => project.category === category.id);
      const budget = categoryProjects.reduce((sum, project) => sum + project.allocated, 0);
      const spent = categoryProjects.reduce((sum, project) => sum + project.spent, 0);
      const health = computeExecutiveHealth(categoryProjects);
      return {
        id: category.id as 'student' | 'academic' | 'research' | 'service' | 'support',
        label: `${category.title} (${category.code})`,
        budget,
        spent,
        disbPct: budget > 0 ? (spent / budget) * 100 : 0,
        kpiScore: `${formatPercent(health.onCostOnTimePct)}`,
      };
    });
  }, [isUnitHead, projects]);
  const activeStrategicTab = strategicTabs.find((s) => s.id === benchmarkSegment) || strategicTabs[0];

  const toggleColumn = (col: ExportColumnKey) => {
    setSelectedColumns((prev) =>
      prev.includes(col) ? (prev.length > 1 ? prev.filter((c) => c !== col) : prev) : [...prev, col]
    );
  };

  const toggleApplyRec = (index: number) => {
    setAppliedRecommendations((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
  };

  // Filtered projects + expense breakdown rows for Custom Builder & Expense Search
  const builderRows = useMemo(() => {
    const q = expenseSearchText.trim().toLowerCase();
    return projects
      .filter((p) => {
        if (quarterFilter !== 'all' && p.quarter !== quarterFilter) return false;
        if (deptFilter !== 'ALL' && !p.dept.includes(`(${deptFilter})`)) return false;

        const breakdown = getProjectExpenseBreakdown(p);
        if (subCategoryFilter !== 'ALL') {
          const hasSub = breakdown.some((b) => b.subCategory === subCategoryFilter);
          if (!hasSub) return false;
        }
        if (q) {
          const matchText =
            p.title.toLowerCase().includes(q) ||
            p.code.toLowerCase().includes(q) ||
            p.dept.toLowerCase().includes(q) ||
            breakdown.some(
              (b) =>
                b.subCategory.toLowerCase().includes(q) ||
                b.expenseGroup.toLowerCase().includes(q) ||
                b.exCode.toLowerCase().includes(q)
            );
          if (!matchText) return false;
        }
        return true;
      })
      .map((p) => {
        const breakdown = getProjectExpenseBreakdown(p);
        const focusedLine =
          subCategoryFilter !== 'ALL'
            ? breakdown.find((b) => b.subCategory === subCategoryFilter)
            : breakdown[0];
        const remaining = Math.max(0, p.allocated - p.spent);
        const pct = p.allocated > 0 ? (p.spent / p.allocated) * 100 : 0;
        const carry = getCarryOverMeta(p);
        return {
          project: p,
          focusedSubCategory: focusedLine?.subCategory || '-',
          focusedSubAlloc: focusedLine?.allocatedAmount || 0,
          focusedSubSpent: focusedLine?.spentAmount || 0,
          remaining,
          pct,
          carryLabel: carry ? `ขอเหลื่อมปี (${formatMoney(carry.carryOverAmount)})` : '-',
        };
      });
  }, [projects, quarterFilter, deptFilter, subCategoryFilter, expenseSearchText]);

  const carryOverRows = useMemo(
    () =>
      projects
        .map((p) => ({ project: p, meta: getCarryOverMeta(p) }))
        .filter((x): x is { project: ProjectItem; meta: NonNullable<ReturnType<typeof getCarryOverMeta>> } => x.meta !== null),
    [projects]
  );

  const handleDownloadCsv = () => {
    const header = selectedColumns.map((k) => EXPORT_COLUMN_OPTIONS.find((o) => o.key === k)?.label || k);
    const csvRows = builderRows.map((row) =>
      selectedColumns
        .map((k) => {
          const p = row.project;
          let val = '';
          if (k === 'code') val = p.code;
          else if (k === 'title') val = p.title;
          else if (k === 'dept') val = p.dept;
          else if (k === 'quarter') val = `Q${p.quarter.slice(1)}`;
          else if (k === 'subCategory') val = row.focusedSubCategory;
          else if (k === 'allocated')
            val = formatMoney(subCategoryFilter !== 'ALL' ? row.focusedSubAlloc : p.allocated, false);
          else if (k === 'spent')
            val = formatMoney(subCategoryFilter !== 'ALL' ? row.focusedSubSpent : p.spent, false);
          else if (k === 'remaining') val = formatMoney(row.remaining, false);
          else if (k === 'pct') val = formatPercent(row.pct);
          else if (k === 'carryOver') val = row.carryLabel;
          return `"${String(val).replace(/"/g, '""')}"`;
        })
        .join(',')
    );
    const csv = '\uFEFF' + [header.join(','), ...csvRows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CAMT_Report_2569_${currentRole}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 w-full min-w-0">
      <div className="bg-white rounded-2xl shadow-xl border border-[#ddc1b2]/40 relative block w-full min-w-0">
        {/* Sticky Header */}
        <div className="sticky top-16 z-30 bg-white rounded-t-2xl shadow-md border-b border-[#e5e8ee] w-full min-w-0">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#e87722] via-[#994700] to-[#366847] rounded-t-2xl"></div>

          <div className="px-6 py-4 sm:py-5 border-b border-[#e5e8ee] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full bg-[#ffdbc8] text-[#743400] text-[11px] font-extrabold tracking-wide">
                  #RPT-2569-STATS
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#b8f0c5]/65 text-[#1d5031] text-[11px] font-bold inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#366847]" />
                  {ROLE_PROFILES[currentRole].label}
                </span>
                {unitHeadGroupLabel && (
                  <span className="text-xs font-medium text-[#79564b]">
                    ขอบเขตข้อมูล: {unitHeadGroupLabel}
                  </span>
                )}
              </div>
              <h1 className="text-2xl lg:text-[26px] font-black text-[#181c20] tracking-tight">
                รายงานสรุป สถิติเปรียบเทียบ
              </h1>
              <p className="text-xs sm:text-sm text-[#564337]">
                วิทยาลัยศิลปะ สื่อ และเทคโนโลยี มหาวิทยาลัยเชียงใหม่
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => onExportReport?.(builderRows.map((r) => r.project))}
                className="px-4 py-2 rounded-xl bg-[#e87722] hover:bg-[#994700] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">print</span>
                PDF
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="px-4 sm:px-6 bg-[#f1f4f9] border-b border-[#e5e8ee] flex items-center gap-2 py-2 w-full min-w-0 overflow-x-auto flex-nowrap">
            {[
              { id: 'kpis' as const, label: '1. สถิติ', icon: 'query_stats' },
              { id: 'custom_builder' as const, label: '2. ค้นหาโครงการ', icon: 'view_column' },
              { id: 'carryover_imprest' as const, label: '3. รายงานงบเหลื่อมปี', icon: 'event_repeat' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTab === t.id ? 'bg-[#e87722] text-white shadow-xs' : 'text-[#564337] hover:bg-[#ebeef3]'
                }`}
              >
                <span className="material-symbols-outlined text-[17px]">{t.icon}</span>
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Content Area */}
        <div className="p-6 bg-[#f7f9ff] space-y-6 rounded-b-2xl">
          {/* TAB 1: KPIs & 5 Strategic Benchmarks (Zero ฿, .00 everywhere) */}
          {false && (
            <div className="space-y-8">
              <section className="space-y-2">
                <p className="text-xs font-bold text-[#79564b]">ภาพรวมงบประมาณ · ข้อมูลโครงการ {formatCount(projects.length, 'โครงการ')}</p>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#181c20] leading-snug">
                  {reportTotals.spent < reportTotals.allocated
                    ? `จ่ายจริงแล้ว ${formatMoney(reportTotals.spent)} จากงบจัดสรร ${formatMoney(reportTotals.allocated)}`
                    : `จ่ายจริงเกินงบจัดสรร ${formatMoney(reportTotals.spent - reportTotals.allocated)}`}
                </h2>
                <p className="text-sm text-[#564337]">ยอดคงเหลือจากงบจัดสรร {formatMoney(reportTotals.remaining)} · ตัวเลขนี้ยังไม่ใช่การเทียบแผนสะสมถึงวันนี้</p>
              </section>

              <section className="grid grid-cols-1 sm:grid-cols-3 gap-6 py-5 border-y border-[#e5e8ee]">
                {[
                  { label: 'งบจัดสรรรวม', value: reportTotals.allocated },
                  { label: 'จ่ายจริง', value: reportTotals.spent },
                  { label: 'คงเหลือ', value: reportTotals.remaining },
                ].map((metric) => (
                  <div key={metric.label}>
                    <p className="text-sm text-[#79564b]">{metric.label}</p>
                    <p className="mt-1 text-2xl sm:text-3xl font-bold tabular-nums text-[#181c20]">{formatMoney(metric.value)} <span className="text-sm font-medium">บาท</span></p>
                  </div>
                ))}
              </section>

              {currentRole === 'project_owner' ? (
                <section className="space-y-3">
                  <h3 className="text-lg font-bold text-[#181c20]">โครงการของฉัน</h3>
                  {projects.map((project) => <button key={project.id} type="button" onClick={() => onOpenProject?.(project)} className="w-full text-left py-3 border-b border-[#e5e8ee] flex flex-col sm:flex-row sm:justify-between gap-1">
                    <span><span className="block font-semibold text-[#181c20]">{project.title}</span><span className="text-sm text-[#79564b]">{project.status === 'pending' ? 'รอดำเนินการ' : project.status === 'review' ? 'อยู่ระหว่างตรวจสอบ' : project.status === 'approved' ? 'อนุมัติแล้ว' : 'กำลังดำเนินการ'}</span></span>
                    <span className="text-sm text-[#564337]">คงเหลือ {formatMoney(project.allocated - project.spent)} บาท</span>
                  </button>)}
                </section>
              ) : currentRole === 'budget_officer' ? (
                <section className="space-y-3">
                  <h3 className="text-lg font-bold text-[#181c20]">รายการโครงการ</h3>
                  <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="text-[#79564b]"><th className="py-2 pr-3">โครงการ</th><th className="py-2 px-3">สถานะ</th><th className="py-2 px-3 text-right">คงเหลือ</th><th className="py-2 pl-3">หมายเหตุ</th></tr></thead><tbody>{projects.map((project) => <tr key={project.id} onClick={() => onOpenProject?.(project)} className="border-t border-[#e5e8ee] cursor-pointer hover:bg-[#f7f9ff]"><td className="py-3 pr-3 font-medium">{project.title}</td><td className="py-3 px-3">{project.status === 'pending' ? 'รอดำเนินการ' : project.status === 'review' ? 'รอตรวจ' : project.status === 'approved' ? 'อนุมัติแล้ว' : 'ดำเนินการ'}</td><td className="py-3 px-3 text-right tabular-nums">{formatMoney(project.allocated - project.spent)} บาท</td><td className="py-3 pl-3 text-[#79564b]">ไม่มีข้อมูลแผนรายสัปดาห์</td></tr>)}</tbody></table></div>
                </section>
              ) : <>
              <section className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div><h3 className="text-lg font-bold text-[#181c20]">งบจัดสรรเทียบจ่ายจริง</h3><p className="text-sm text-[#79564b]">{reportPeriod === 'quarter' ? 'สรุปตามไตรมาสจากข้อมูลโครงการที่มี' : reportPeriod === 'month' ? 'แผนรายเดือนยังไม่มีในข้อมูลต้นทาง' : 'สรุปปีงบประมาณจากข้อมูลโครงการที่มี'}</p></div>
                  <div className="flex gap-2">{([{id:'month',label:'เดือน'},{id:'quarter',label:'ไตรมาส'},{id:'year',label:'ปี'}] as const).map((item)=><button key={item.id} type="button" aria-pressed={reportPeriod===item.id} onClick={()=>setReportPeriod(item.id)} className={`px-3 py-2 text-sm rounded-lg ${reportPeriod===item.id?'bg-[#e87722] text-white':'text-[#564337] hover:bg-[#ebeef3]'}`}>{item.label}</button>)}</div>
                </div>
                {reportPeriod === 'month' ? <p className="py-8 text-center text-sm text-[#79564b]">ยังไม่มีข้อมูลแผนและยอดจ่ายรายเดือน จึงยังระบุโครงการที่เพิ่งล่าช้าไม่ได้</p> : <>
                  <div className="flex gap-4 text-xs text-[#564337]"><span><i className="inline-block w-2.5 h-2.5 rounded-sm bg-[#e87722] mr-1.5" />งบจัดสรร</span><span><i className="inline-block w-2.5 h-2.5 rounded-sm bg-[#366847] mr-1.5" />จ่ายจริง</span></div>
                <div className="space-y-4">
                  {(reportPeriod === 'year' ? ['year'] : ['q1', 'q2', 'q3', 'q4']).map((quarter, index) => {
                    if (quarter === 'year') { const allocated=reportTotals.allocated; const spent=reportTotals.spent; const max=Math.max(allocated,1); return <div key="year" className="space-y-2"><div className="h-3 rounded-sm bg-[#ebeef3]"><div className="h-full rounded-sm bg-[#e87722]" style={{width:'100%'}} /></div><div className="h-3 rounded-sm bg-[#ebeef3]"><div className="h-full rounded-sm bg-[#366847]" style={{width:`${Math.min(100,spent/max*100)}%`}} /></div><p className="text-xs text-[#79564b]">จัดสรร {formatMoney(allocated)} บาท · จ่ายจริง {formatMoney(spent)} บาท</p></div>; }
                    const q = quarter as 'q1'|'q2'|'q3'|'q4';
                    const rows = projects.filter((project) => project.quarter === q);
                    const allocated = rows.reduce((sum, project) => sum + project.allocated, 0);
                    const spent = rows.reduce((sum, project) => sum + project.spent, 0);
                    const max = Math.max(reportTotals.allocated / 4, allocated, 1);
                    return <div key={quarter} className="grid grid-cols-[3.5rem_1fr] gap-3 items-center">
                      <span className="text-sm font-semibold text-[#564337]">ไตรมาส {index + 1}</span>
                      <div className="space-y-1.5" aria-label={`ไตรมาส ${index + 1}: จัดสรร ${formatMoney(allocated)} บาท จ่ายจริง ${formatMoney(spent)} บาท`}>
                        <div className="h-3 rounded-sm bg-[#ebeef3]"><div className="h-full rounded-sm bg-[#e87722]" style={{ width: `${Math.min(100, allocated / max * 100)}%` }} /></div>
                        <div className="h-3 rounded-sm bg-[#ebeef3]"><div className="h-full rounded-sm bg-[#366847]" style={{ width: `${Math.min(100, spent / max * 100)}%` }} /></div>
                        <p className="text-xs text-[#79564b]">จัดสรร {formatMoney(allocated)} บาท · จ่ายจริง {formatMoney(spent)} บาท</p>
                      </div>
                    </div>;
                  })}
                </div></>}
                <p className="text-xs text-[#79564b]">ข้อมูลนี้เปรียบเทียบยอดจัดสรรกับยอดจ่ายจริง ยังไม่มีข้อมูลแผนสะสมรายเดือนหรือรายสัปดาห์</p>
              </section>

              <section className="space-y-3">
                <div><h3 className="text-lg font-bold text-[#181c20]">หน่วยที่ควรติดตาม</h3><p className="text-sm text-[#79564b]">เรียงตามสัดส่วนจ่ายจริงต่องบจัดสรร · เลือกแถวเพื่อดูโครงการ</p></div>
                {unitRows.length ? unitRows.map((unit) => (
                  <div key={unit.name} className="border-b border-[#e5e8ee]">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 py-3">
                      <span className="font-semibold text-[#181c20]">{unit.name}</span>
                      <span className="text-sm text-[#564337]">จ่าย {formatPercent(unit.pct)} · คงเหลือ {formatMoney(unit.allocated - unit.spent)} บาท</span>
                    </div>
                    <div className="divide-y divide-[#f0f1f3]">
                      {unit.projects.slice().sort((a, b) => (a.allocated ? a.spent / a.allocated : 0) - (b.allocated ? b.spent / b.allocated : 0)).slice(0, 3).map((project) => (
                        <button key={project.id} type="button" onClick={() => onOpenProject?.(project)} className="w-full text-left flex flex-col sm:flex-row sm:items-center justify-between gap-1 py-2.5 hover:bg-[#f7f9ff]">
                          <span className="text-sm text-[#181c20]">{project.title}</span><span className="text-xs text-[#79564b]">{project.status === 'pending' ? 'รอดำเนินการ' : project.status === 'review' ? 'อยู่ระหว่างตรวจ' : 'ดำเนินการ'} · จ่าย {formatMoney(project.spent)} บาท</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )) : <p className="text-sm text-[#79564b]">ยังไม่มีข้อมูลหน่วยงาน</p>}
              </section>

              </>}
              {currentRole === 'executive' && <p className="text-xs text-[#79564b]">รายงานนี้เป็นมุมมองอ่านอย่างเดียว ข้อมูลย้อนหลัง งบคืน และงบเหลื่อมปีจะแสดงเมื่อมีข้อมูลต้นทางครบ</p>}
            </div>
          )}

          {activeTab === 'kpis' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-xl border border-[#ddc1b2]/30 shadow-xs">
                  <span className="text-lg font-extrabold text-[#181c20] block">{isUnitHead ? 'อัตราเบิกจ่ายของกลุ่มงาน' : 'ประสิทธิภาพการใช้งบ'}</span>
                  <div className="text-2xl font-black text-[#181c20] mt-2 tabular-nums">
                    {isUnitHead ? formatPercent(reportTotals.allocated > 0 ? (reportTotals.spent / reportTotals.allocated) * 100 : 0) : '92.40%'}{' '}
                    <span className="text-xs text-[#366847] font-bold">{isUnitHead ? 'จากงบกลุ่มงาน' : '+4.10%'}</span>
                  </div>
                  <div className="text-xs text-[#366847] font-semibold mt-1">{isUnitHead ? `${formatCount(projects.length, 'โครงการ')} ในขอบเขต` : 'สูงกว่าเป้าหมาย EdPEx'}</div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-[#ddc1b2]/30 shadow-xs">
                  <span className="text-lg font-extrabold text-[#181c20] block">{isUnitHead ? 'โครงการในกลุ่มงาน' : 'ดัชนีความคุ้มค่าโครงการ'}</span>
                  <div className="text-2xl font-black text-[#e87722] mt-2 tabular-nums">
                    {isUnitHead ? formatCount(projects.length, 'โครงการ') : <>4.65 <span className="text-xs text-[#79564b] font-normal">/ 5.00</span></>}
                  </div>
                  <div className="text-xs text-[#564337] mt-1">{isUnitHead ? 'ใช้ข้อมูลจากแดชบอร์ดหน่วยงาน' : 'ครอบคลุม 186 โครงการ (37 ส่วนงาน)'}</div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-[#ddc1b2]/30 shadow-xs">
                  <span className="text-lg font-extrabold text-[#181c20] block">{isUnitHead ? 'คงเหลือในกลุ่มงาน' : 'คืนงบกลาง'}</span>
                  <div className="text-2xl font-black text-[#181c20] mt-2 tabular-nums">
                    {formatMoney(isUnitHead ? reportTotals.remaining : 840000)}
                  </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-[#366847]/40 shadow-xs">
                  <span className="text-lg font-extrabold text-[#181c20] block">บรรลุเป้าหมายตามกำหนด</span>
                  <div className="text-2xl font-black text-[#366847] mt-2 tabular-nums">
                    {healthSummary.onCostOnTimeCount} / {formatCount(healthSummary.totalCount, 'โครงการ')}
                  </div>
                  <div className="text-xs text-[#366847] font-semibold mt-1">
                    {formatPercent(healthSummary.onCostOnTimePct)} On Cost · On Time
                  </div>
                </div>
              </div>

              {/* Year-End On Cost / On Time Comparative Executive Summary (ดีเด่น vs ปัญหาที่พบ เพื่อตั้งงบปีหน้า) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-[#f4fbf6] rounded-2xl p-5 border border-[#366847]/30 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base sm:text-lg font-black text-[#1d5031]">
                      สรุปผลสำเร็จปลายปี (On Cost · On Time)
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#b8f0c5] text-[#1d5031] text-xs font-bold tabular-nums">
                      {formatCount(healthSummary.onCostOnTimeCount, 'โครงการ')} ({formatPercent(healthSummary.onCostOnTimePct)})
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {healthSummary.roleModelUnits.map((u) => (
                      <div key={u.code} className="flex items-center justify-between bg-white px-3 py-2 rounded-xl border border-[#366847]/20 text-xs">
                        <span className="font-bold text-[#181c20] truncate pr-2">{u.name}</span>
                        <span className="font-black text-[#1d5031] tabular-nums shrink-0">
                          {formatPercent(u.utilizationPct)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-[#fff7f5] rounded-2xl p-5 border border-[#ba1a1a]/30 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base sm:text-lg font-black text-[#ba1a1a]">
                      สรุปโครงการติดปัญหา
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#ffdad6] text-[#ba1a1a] text-xs font-bold tabular-nums">
                      {formatCount(healthSummary.problemCount, 'โครงการ')} ({formatPercent(healthSummary.problemPct)})
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center text-xs tabular-nums">
                    <div className="bg-white rounded-xl p-2 border border-[#ba1a1a]/20">
                      <div className="text-[11px] text-[#79564b] font-bold">ยังไม่เริ่มเบิก</div>
                      <div className="text-base font-black text-[#ba1a1a]">{healthSummary.unstartedCount}</div>
                    </div>
                    <div className="bg-white rounded-xl p-2 border border-[#e87722]/30">
                      <div className="text-[11px] text-[#79564b] font-bold">ล่าช้ากว่าแผน</div>
                      <div className="text-base font-black text-[#994700]">{healthSummary.delayedCount}</div>
                    </div>
                    <div className="bg-white rounded-xl p-2 border border-[#e87722]/30">
                      <div className="text-[11px] text-[#79564b] font-bold">ขอเหลื่อมปี</div>
                      <div className="text-base font-black text-[#994700]">{healthSummary.carryOverCount}</div>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {healthSummary.supportNeededUnits.map((u) => (
                      <div key={u.code} className="flex items-center justify-between bg-white px-3 py-2 rounded-xl border border-[#ba1a1a]/20 text-xs">
                        <span className="font-bold text-[#181c20] truncate pr-2">
                          {u.name} • ล่าช้า {formatCount(u.overdueCount, 'รายการ')}
                        </span>
                        <span className="font-black text-[#ba1a1a] tabular-nums shrink-0">
                          เบิกเพียง {formatPercent(u.utilizationPct)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Benchmarks Table (5 SO cards removed -> summary shown cleanly under active Tab) */}
              <div className="bg-white p-6 rounded-2xl border border-[#ddc1b2]/30 space-y-4 shadow-xs">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-[#ebeef3]">
                  <h3 className="text-base sm:text-lg font-black text-[#181c20]">
                    ตารางเปรียบเทียบประสิทธิภาพส่วนงานตามเกณฑ์ EdPEx
                  </h3>
                  <div className="flex gap-1 p-1 bg-[#f1f4f9] rounded-xl text-[11px] font-bold overflow-x-auto">
                    {strategicTabs.map((seg) => (
                      <button
                        key={seg.id}
                        onClick={() => setBenchmarkSegment(seg.id)}
                        className={`px-2.5 py-1 rounded-lg cursor-pointer whitespace-nowrap ${
                          benchmarkSegment === seg.id ? 'bg-[#e87722] text-white' : 'text-[#564337]'
                        }`}
                      >
                        {seg.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Inline Active SO Summary Strip (ใช้จริง / กรอบงบประมาณ / อัตราเบิกจ่าย / KPI) */}
                <div className="rounded-xl bg-[#faf7f4] border border-[#ddc1b2]/45 px-4 py-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
                  <div>
                    <div className="text-[11px] font-bold text-[#79564b]">ใช้จริง ({activeStrategicTab.label})</div>
                    <div className="text-base font-black text-[#181c20] mt-0.5">{formatMoney(activeStrategicTab.spent)}</div>
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-[#79564b]">กรอบงบประมาณ</div>
                    <div className="text-base font-black text-[#564337] mt-0.5">{formatMoney(activeStrategicTab.budget)}</div>
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-[#79564b]">อัตราเบิกจ่าย</div>
                    <div className="text-base font-black text-[#366847] mt-0.5">{formatPercent(activeStrategicTab.disbPct)}</div>
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-[#79564b]">คะแนน KPI</div>
                    <div className="text-base font-black text-[#1d5031] mt-0.5">{activeStrategicTab.kpiScore} (ดีเยี่ยม)</div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#f1f4f9] uppercase text-[#79564b] font-bold border-b border-[#e5e8ee]">
                        <th className="py-3 px-4">ส่วนงาน / หลักสูตร</th>
                        <th className="py-3 px-3 text-right">งบจัดสรร (บาท)</th>
                        <th className="py-3 px-4 text-center">เบิกจ่ายจริง</th>
                        <th className="py-3 px-3 text-right">ตัวชี้วัดต่อหน่วย</th>
                        <th className="py-3 px-4 text-center">คะแนนประเมิน</th>
                        <th className="py-3 px-3 text-center">จุดเด่นเชิงประจักษ์</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ebeef3]">
                      {(benchmarkSegment === 'academic'
                        ? [
                            { dept: 'วิศวกรรมซอฟต์แวร์ (SE - International)', bud: 480000, pct: 88.0, metric: '14,200.00 บาท / คน', score: '4.82 / 5.00', badge: 'ผลงานเด่น EdPEx' },
                            { dept: 'บูรณาการอุตสาหกรรมดิจิทัล (DII)', bud: 380000, pct: 86.4, metric: '15,100.00 บาท / คน', score: '4.70 / 5.00', badge: 'บัณฑิตตรงสายงาน 95.00%' },
                            { dept: 'บัณฑิตศึกษา ป.โท/ป.เอก (DTM & KMI)', bud: 320000, pct: 86.8, metric: '18,200.00 บาท / คน', score: '4.75 / 5.00', badge: 'ตีพิมพ์ Scopus' },
                            { dept: 'แอนิเมชันและวิชวลเอฟเฟกต์ (ANIM)', bud: 350000, pct: 84.2, metric: '16,800.00 บาท / คน', score: '4.60 / 5.00', badge: 'รางวัลนวัตกรรมระดับชาติ' },
                          ]
                        : benchmarkSegment === 'research'
                        ? [
                            { dept: 'ศูนย์เทคโนโลยีและนวัตกรรมดิจิทัล (DITC)', bud: 420000, pct: 84.0, metric: '178,500.00 บาท / โครงการ', score: '4.80 / 5.00', badge: 'ถ่ายทอดเทคโนโลยี 100.00%' },
                            { dept: 'AI & Digital Research Lab', bud: 360000, pct: 82.0, metric: '162,500.00 บาท / โครงการ', score: '4.72 / 5.00', badge: 'ทุนวิจัยร่วมต่างประเทศ' },
                            { dept: 'ศูนย์ WIL & BRIDGE', bud: 340000, pct: 79.2, metric: '175,000.00 บาท / โครงการ', score: '4.70 / 5.00', badge: 'Regulatory Sandbox มช.' },
                          ]
                        : benchmarkSegment === 'student'
                        ? [
                            { dept: 'หน่วยวิเทศสัมพันธ์', bud: 420000, pct: 81.0, metric: '88.50% แลกเปลี่ยน/Global', score: '4.80 / 5.00', badge: 'MOU 12 สถาบัน' },
                            { dept: 'สหกิจศึกษาและเตรียมความพร้อม (WIL)', bud: 280000, pct: 80.2, metric: '96.00% อัตราได้งานทำ', score: '4.85 / 5.00', badge: 'นายจ้างพึงพอใจ 98.00%' },
                            { dept: 'หน่วยกิจการนักศึกษา', bud: 320000, pct: 86.5, metric: '94.20% นศ. ร่วมกิจกรรม', score: '4.75 / 5.00', badge: 'Soft Skills ครบ' },
                          ]
                        : benchmarkSegment === 'service'
                        ? [
                            { dept: 'ศูนย์ Lifelong Learning & Micro-credentials', bud: 320000, pct: 65.0, metric: '850 คน / ปี', score: '4.80 / 5.00', badge: 'Upskill ทักษะดิจิทัล' },
                            { dept: 'ศูนย์ให้คำปรึกษานวัตกรรม SME ภาคเหนือ', bud: 270000, pct: 62.0, metric: '24 วิสาหกิจ', score: '4.70 / 5.00', badge: 'เพิ่มมูลค่าชุมชน' },
                          ]
                        : [
                            { dept: 'หน่วยคอมพิวเตอร์และพัฒนาระบบ IT', bud: 380000, pct: 91.2, metric: '99.10% พร้อมใช้', score: '4.85 / 5.00', badge: 'Digital Transformation' },
                            { dept: 'หน่วยการเงินและพัสดุ', bud: 350000, pct: 88.6, metric: '97.40% ตรงรอบบัญชี', score: '4.75 / 5.00', badge: 'ตรวจบัญชี 0 ข้อทักท้วง' },
                            { dept: 'หน่วยบริหารงานบุคคล HR', bud: 180000, pct: 85.0, metric: '98.00% พัฒนาบุคลากร', score: '4.70 / 5.00', badge: 'ประเมิน KPI 100.00%' },
                          ]
                      ).map((row, idx) => (
                        <tr key={idx}>
                          <td className="py-3 px-4 font-bold text-[#181c20]">{row.dept}</td>
                          <td className="py-3 px-3 text-right tabular-nums">{formatMoney(row.bud, false)}</td>
                          <td className="py-3 px-4 text-center font-bold text-[#366847] tabular-nums">{formatPercent(row.pct)}</td>
                          <td className="py-3 px-3 text-right tabular-nums text-[#564337]">{row.metric}</td>
                          <td className="py-3 px-4 text-center font-bold text-[#1d5031]">{row.score}</td>
                          <td className="py-3 px-3 text-center">
                            <span className="px-2 py-0.5 rounded bg-[#f1f4f9] text-[#564337] text-[10px] font-semibold">
                              {row.badge}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CUSTOM COLUMN BUILDER + CROSS-PROJECT EXPENSE SUB-CATEGORY SEARCH */}
          {activeTab === 'custom_builder' && (
            <div className="space-y-5">
              {/* Filter Bar for Standardized Expense Categories & Scope */}
              <div className="bg-white p-5 rounded-2xl border border-[#ddc1b2]/40 shadow-xs space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#181c20] flex items-center gap-2">
                      <span className="material-symbols-outlined text-[18px] text-[#e87722]">manage_search</span>
                      ค้นหาตามหมวดรายจ่ายย่อยข้ามทุกโครงการ
                    </h3>
                    <p className="text-xs text-[#79564b] mt-0.5">
                      ตอบโจทย์งานแผนและผู้บริหาร: สามารถดูยอด “ค่าอาหาร”, “ค่าตอบแทน”, “ค่าวัสดุ”, “ครุภัณฑ์” รวมข้ามทุกโครงการทั้งคณะ พร้อมเลือกคอลัมน์ส่งออก
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleDownloadCsv}
                      className="px-3.5 py-2 rounded-xl bg-[#366847] hover:bg-[#1d5031] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <span className="material-symbols-outlined text-[16px]">table_view</span>
                      .CSV
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                  <input
                    type="text"
                    value={expenseSearchText}
                    onChange={(e) => setExpenseSearchText(e.target.value)}
                    placeholder="ค้นชื่อหมวดย่อย เช่น ค่าอาหาร, วิทยากร, ครุภัณฑ์..."
                    className="rounded-xl border border-[#ddc1b2]/60 bg-[#f8fafc] px-3 py-2 font-medium outline-none focus:border-[#e87722]"
                  />

                  <select
                    value={subCategoryFilter}
                    onChange={(e) => setSubCategoryFilter(e.target.value)}
                    className="rounded-xl border border-[#ddc1b2]/60 bg-white px-3 py-2 font-bold outline-none cursor-pointer"
                  >
                    <option value="ALL">ทุกหมวดรายจ่ายย่อยมาตรฐาน</option>
                    {ALL_STANDARD_SUBCATEGORIES.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>

                  <select
                    value={deptFilter}
                    onChange={(e) => setDeptFilter(e.target.value)}
                    className="rounded-xl border border-[#ddc1b2]/60 bg-white px-3 py-2 font-bold outline-none cursor-pointer"
                  >
                    <option value="ALL">ทุกหน่วยงาน (37 ส่วนงาน)</option>
                    {INITIAL_DEPARTMENTS.map((d) => (
                      <option key={d.code} value={d.code}>
                        {d.code}: {d.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={quarterFilter}
                    onChange={(e) => setQuarterFilter(e.target.value as QuarterType)}
                    className="rounded-xl border border-[#ddc1b2]/60 bg-white px-3 py-2 font-bold outline-none cursor-pointer"
                  >
                    <option value="all">ทุกไตรมาส (ทั้งปี 2569)</option>
                    <option value="q1">ไตรมาส 1</option>
                    <option value="q2">ไตรมาส 2</option>
                    <option value="q3">ไตรมาส 3</option>
                    <option value="q4">ไตรมาส 4</option>
                  </select>
                </div>

                {/* Custom Column Picker Chips */}
                <div className="pt-2 border-t border-[#ebeef3]">
                  <span className="text-[11px] font-bold text-[#564337] block mb-2">
                    เลือกคอลัมน์ที่ต้องการให้แสดงในรายงานและส่งออก ({selectedColumns.length} / {EXPORT_COLUMN_OPTIONS.length} คอลัมน์):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {EXPORT_COLUMN_OPTIONS.map((opt) => {
                      const active = selectedColumns.includes(opt.key);
                      return (
                        <button
                          key={opt.key}
                          onClick={() => toggleColumn(opt.key)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-all flex items-center gap-1 ${
                            active
                              ? 'bg-[#fff3e6] border-[#e87722] text-[#994700]'
                              : 'bg-[#f1f4f9] border-transparent text-[#79564b] hover:bg-[#ebeef3]'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[14px]">
                            {active ? 'check_box' : 'check_box_outline_blank'}
                          </span>
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Live Preview Table */}
              <div className="bg-white rounded-2xl border border-[#ddc1b2]/40 shadow-xs overflow-hidden">
                <div className="px-5 py-3 bg-[#f8fafc] border-b border-[#ebeef3] flex flex-wrap justify-between items-center gap-2 text-xs">
                  <span className="font-bold text-[#181c20]">
                    ตัวอย่างรายงานสด (Live Preview): พบ {formatCount(builderRows.length, 'โครงการ')}
                  </span>
                  <span className="font-bold text-[#366847] tabular-nums">
                    รวมงบตามเงื่อนไข:{' '}
                    {formatMoney(
                      builderRows.reduce(
                        (s, r) => s + (subCategoryFilter !== 'ALL' ? r.focusedSubAlloc : r.project.allocated),
                        0
                      )
                    )}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#ebeef3] text-[#564337] font-bold">
                        {selectedColumns.map((colKey) => (
                          <th
                            key={colKey}
                            className={`py-2.5 px-3 whitespace-nowrap ${
                              ['allocated', 'spent', 'remaining', 'pct'].includes(colKey) ? 'text-right' : 'text-left'
                            }`}
                          >
                            {EXPORT_COLUMN_OPTIONS.find((c) => c.key === colKey)?.label}
                          </th>
                        ))}
                        <th className="py-2.5 px-3 text-right">เอกสาร</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ebeef3]">
                      {builderRows.slice(0, 25).map((row) => (
                        <tr key={row.project.id}>
                          {selectedColumns.map((colKey) => {
                            const p = row.project;
                            const allocVal = subCategoryFilter !== 'ALL' ? row.focusedSubAlloc : p.allocated;
                            const spentVal = subCategoryFilter !== 'ALL' ? row.focusedSubSpent : p.spent;
                            return (
                              <td
                                key={colKey}
                                className={`py-2.5 px-3 ${
                                  ['allocated', 'spent', 'remaining', 'pct'].includes(colKey)
                                    ? 'text-right tabular-nums font-semibold'
                                    : ''
                                }`}
                              >
                                {colKey === 'code' && <span className="font-mono font-bold text-[#994700]">{p.code}</span>}
                                {colKey === 'title' && <span className="font-bold text-[#181c20]">{p.title}</span>}
                                {colKey === 'dept' && p.dept}
                                {colKey === 'quarter' && `Q${p.quarter.slice(1)}`}
                                {colKey === 'subCategory' && row.focusedSubCategory}
                                {colKey === 'allocated' && formatMoney(allocVal, false)}
                                {colKey === 'spent' && <span className="text-[#366847]">{formatMoney(spentVal, false)}</span>}
                                {colKey === 'remaining' && <span className="text-[#994700]">{formatMoney(row.remaining, false)}</span>}
                                {colKey === 'pct' && formatPercent(row.pct)}
                                {colKey === 'carryOver' && (
                                  <span className={row.carryLabel !== '-' ? 'text-[#994700] font-bold' : 'text-slate-400'}>
                                    {row.carryLabel}
                                  </span>
                                )}
                              </td>
                            );
                          })}
                          <td className="py-2.5 px-3 text-right">
                            <button
                              onClick={() => onExportProjectReport?.(row.project)}
                              className="text-[11px] font-bold text-[#e87722] hover:underline cursor-pointer"
                            >
                              แบบฟอร์ม
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: CARRY-OVER (`งบเหลื่อมปี`) & IMPREST CONTRACTS (`งยย.`) REPORT */}
          {activeTab === 'carryover_imprest' && (
            <div className="space-y-6">
              {/* Section A: งบเหลื่อมปี */}
              <div className="bg-white rounded-2xl border border-[#e87722]/30 p-5 space-y-4 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#ebeef3]">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#743400] flex items-center gap-2">
                      <span className="material-symbols-outlined text-[18px]">event_repeat</span>
                      รายงานโครงการขอกันเงินเหลื่อมปี (ปีงบ 2569 → 2570)
                    </h3>
                    <p className="text-xs text-[#564337] mt-0.5">
                      แสดงเพื่อให้ผู้บริหารตรวจสอบได้ชัดเจนว่าโครงการใดที่ครบไตรมาส 4 แล้วไม่ได้ปิดคืนคลังกลาง แต่ยื่นขออนุมัติ “กันเงินเหลื่อมปี” เพื่อดำเนินการต่อเนื่อง
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#ffdbc8] text-[#743400] text-xs font-extrabold tabular-nums">
                    รวมยอดขอเหลื่อมปี {formatMoney(carryOverRows.reduce((s, x) => s + x.meta.carryOverAmount, 0))} ({formatCount(carryOverRows.length, 'โครงการ')})
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#fff5ef] text-[#743400] font-bold border-b border-[#f3c9ab]">
                        <th className="py-2.5 px-3">รหัส / โครงการ</th>
                        <th className="py-2.5 px-3">หน่วยงาน</th>
                        <th className="py-2.5 px-3 text-right">งบปี 2569 (บาท)</th>
                        <th className="py-2.5 px-3 text-right">ใช้จริงปี 2569 (บาท)</th>
                        <th className="py-2.5 px-3 text-right">ยอดขอเหลื่อมปี (บาท)</th>
                        <th className="py-2.5 px-3">งวดใช้ต่อ &amp; เหตุผล</th>
                        <th className="py-2.5 px-3 text-center">สถานะอนุมัติ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ebeef3]">
                      {carryOverRows.map(({ project: p, meta }) => (
                        <tr key={p.id}>
                          <td className="py-3 px-3">
                            <div className="font-bold text-[#181c20]">{p.title}</div>
                            <div className="text-[10.5px] font-mono text-[#c25a0a]">{p.code}</div>
                          </td>
                          <td className="py-3 px-3 text-[#564337]">{p.dept}</td>
                          <td className="py-3 px-3 text-right tabular-nums">{formatMoney(p.allocated, false)}</td>
                          <td className="py-3 px-3 text-right tabular-nums text-[#366847] font-bold">{formatMoney(p.spent, false)}</td>
                          <td className="py-3 px-3 text-right tabular-nums text-[#743400] font-black">{formatMoney(meta.carryOverAmount, false)}</td>
                          <td className="py-3 px-3">
                            <div className="font-bold text-[#181c20]">{meta.targetQuarter}</div>
                            <div className="text-[11px] text-[#564337]">{meta.reason}</div>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span className="px-2.5 py-1 rounded-full bg-[#ffdbc8] text-[#994700] text-[10.5px] font-bold whitespace-nowrap">
                              {meta.approvalStatus}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Policy Recommendations */}
          {activeTab === 'policy' && (
            <div className="space-y-4 text-xs">
              {[
                {
                  id: 1,
                  icon: 'cloud',
                  iconBg: 'bg-[#e0f2fe] text-[#0369a1] border border-[#bae6fd]',
                  category: 'Digital Infrastructure',
                  title: '1. ปรับเพิ่มสัดส่วนงบ AI & Cloud Infrastructure อีก 15.00%',
                  desc: 'จากสถิติย้อนหลัง 3 ปี พบว่าความต้องการโครงสร้างพื้นฐาน AI เพิ่มขึ้นต่อเนื่อง ลดการจัดซื้อซ้ำซ้อนรายบุคคล',
                },
                {
                  id: 2,
                  icon: 'public',
                  iconBg: 'bg-[#f0fdf4] text-[#15803d] border border-[#bbf7d0]',
                  category: 'Internationalization',
                  title: '2. จัดตั้งกองทุนหมุนเวียนหลักสูตรนานาชาติแบบ Co-funding',
                  desc: 'ส่งเสริม Micro-credentials และ Joint Degree ร่วมกับภาคอุตสาหกรรมดิจิทัลชั้นนำ',
                },
                {
                  id: 3,
                  icon: 'rocket_launch',
                  iconBg: 'bg-[#fff7ed] text-[#c2410c] border border-[#ffedd5]',
                  category: 'Research & Carry-over Governance',
                  title: '3. ปรับเกณฑ์ Fast-track จัดซื้อจัดจ้างลดปัญหาโครงการขอเหลื่อมปีใน Q4',
                  desc: 'เร่งปิดสัญญาจัดซื้อครุภัณฑ์และงานวิจัยก่อนเดือนสิงหาคม ลดภาระงบเหลื่อมปีข้ามปีงบประมาณได้กว่า 30.00%',
                },
              ].map((rec) => {
                const isApplied = appliedRecommendations.includes(rec.id);
                return (
                  <div
                    key={rec.id}
                    className="p-5 bg-white rounded-2xl border border-[#ddc1b2]/30 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className={`w-10 h-10 rounded-xl ${rec.iconBg} flex items-center justify-center shrink-0`}>
                        <span className="material-symbols-outlined text-[22px]">{rec.icon}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#f1f4f9] text-[#79564b]">
                          {rec.category}
                        </span>
                        <div className="font-bold text-sm text-[#181c20] mt-1">{rec.title}</div>
                        <p className="text-[#564337] leading-relaxed mt-1">{rec.desc}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => toggleApplyRec(rec.id)}
                      className={`px-3.5 py-2 rounded-xl font-bold text-xs whitespace-nowrap cursor-pointer shrink-0 flex items-center gap-1.5 ${
                        isApplied ? 'bg-[#366847] text-white' : 'bg-[#ebeef3] text-[#181c20] hover:bg-[#e0e3e8]'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        {isApplied ? 'check_circle' : 'add_task'}
                      </span>
                      {isApplied ? 'บันทึกเข้ากรอบปีถัดไปแล้ว ✓' : 'รับเป็นกรอบวางแผนปีถัดไป'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
