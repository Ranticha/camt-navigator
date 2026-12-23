import { useState } from 'react';
import { DepartmentSummary, INITIAL_CATEGORIES, INITIAL_PROJECTS, ProjectItem } from '../data/mockData';
import { formatMoney, formatPercent, formatCount } from '../utils/formatters';

interface AllocationScreenProps {
  departments: DepartmentSummary[];
  projects?: ProjectItem[];
  centralReserve?: number;
  searchQuery?: string;
  onCommitSuccess?: () => void;
  onOpenEditModal: () => void;
  onExportReport?: () => void;
  onOpenProjectModal?: (prj: any) => void;
}

export const AllocationScreen = ({
  departments,
  projects = INITIAL_PROJECTS,
  centralReserve: propCentralReserve = 3450000,
  searchQuery = '',
  onCommitSuccess,
  onOpenEditModal,
  onExportReport,
  onOpenProjectModal
}: AllocationScreenProps) => {
  const [activeTab, setActiveTab] = useState<'summary' | 'conditions'>('summary');
  const [deptStatuses, setDeptStatuses] = useState<Record<string, 'approved' | 'rejected'>>({});
  const [rejectingDept, setRejectingDept] = useState<{ code: string, name: string } | null>(null);
  const [currentReason, setCurrentReason] = useState('');
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [modalDeptCode, setModalDeptCode] = useState<string | null>(null);

  const FACULTY_CENTRAL_RESERVE = propCentralReserve;
  const FACULTY_PROJECTS_TOTAL = projects.reduce((s, p) => s + p.allocated, 0);
  const FACULTY_GRAND_TOTAL = FACULTY_PROJECTS_TOTAL + FACULTY_CENTRAL_RESERVE;

  const isAll = selectedCategory === 'all';
  const activeStrategicGroup = !isAll ? INITIAL_CATEGORIES.find(g => g.id === selectedCategory) || null : null;

  // Filter projects matching selectedCategory from live Single Source of Truth
  const categoryProjects = isAll
    ? projects
    : projects.filter(p => p.category === selectedCategory);

  const categoryAllocated = isAll
    ? FACULTY_PROJECTS_TOTAL
    : categoryProjects.reduce((s, p) => s + p.allocated, 0);

  const categorySpent = isAll
    ? projects.reduce((s, p) => s + p.spent, 0)
    : categoryProjects.reduce((s, p) => s + p.spent, 0);

  const categoryRemaining = Math.max(0, categoryAllocated - categorySpent);
  const categorySpentNum = categoryAllocated > 0 ? (categorySpent / categoryAllocated) * 100 : 0;
  const categoryRemainingNum = categoryAllocated > 0 ? Math.max(0, 100 - categorySpentNum) : 0;
  const categorySpentPct = formatPercent(categorySpentNum, false);
  const categoryRemainingPct = formatPercent(categoryRemainingNum, false);

  // Share of faculty projects budget
  const shareOfFaculty = isAll
    ? '100.00'
    : formatPercent(FACULTY_PROJECTS_TOTAL > 0 ? (categoryAllocated / FACULTY_PROJECTS_TOTAL) * 100 : 0, false);

  // Departments for this view derived from actual projects in category
  const activeDepartments = departments.map(d => {
    const dProjects = categoryProjects.filter(p => p.dept.includes(`(${d.code})`));
    const dAmount = dProjects.reduce((s, p) => s + p.allocated, 0);
    const dSpent = dProjects.reduce((s, p) => s + p.spent, 0);
    return {
      ...d,
      prjCount: dProjects.length,
      amount: dAmount,
      spent: dSpent,
      share: categoryAllocated > 0 ? formatPercent((dAmount / categoryAllocated) * 100) : '0.00%',
    };
  }).filter(d => isAll ? true : d.prjCount > 0);

  const filteredDepartments = activeDepartments.filter(d =>
    !searchQuery ||
    d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.en.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const effectiveDepartments = filteredDepartments;

  const handleDeptAction = (code: string, action: 'approve' | 'pending') => {
    if (action === 'pending') {
      const newStatuses = { ...deptStatuses };
      delete newStatuses[code];
      setDeptStatuses(newStatuses);

      const newReasons = { ...rejectReasons };
      delete newReasons[code];
      setRejectReasons(newReasons);
    } else {
      setDeptStatuses({ ...deptStatuses, [code]: 'approved' });
    }
  };

  const handleRejectClick = (dept: { code: string, name: string }) => {
    setRejectingDept(dept);
    setCurrentReason(rejectReasons[dept.code] || '');
  };

  const submitReject = () => {
    if (rejectingDept) {
      setDeptStatuses({ ...deptStatuses, [rejectingDept.code]: 'rejected' });
      setRejectReasons({ ...rejectReasons, [rejectingDept.code]: currentReason });
      setRejectingDept(null);
    }
  };

  const pendingCount = departments.length - Object.keys(deptStatuses).length;
  const isAllProcessed = pendingCount === 0;

  const handleSignAllocation = () => {
    if (!isAllProcessed) {
      // Bulk approve remaining
      const newStatuses = { ...deptStatuses };
      departments.forEach(d => {
        if (!newStatuses[d.code]) newStatuses[d.code] = 'approved';
      });
      setDeptStatuses(newStatuses);
    } else {
      // Actually sign and publish
      if (onCommitSuccess) onCommitSuccess();
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl shadow-xl border border-[#ddc1b2]/40 flex flex-col relative">
        {/* Card Header Section - Sticky Locked */}
        <div className="sticky top-20 z-30 bg-white rounded-t-2xl shadow-sm border-b border-[#e5e8ee]">
          {/* Top Gradient */}
          <div className="h-1.5 w-full bg-gradient-to-r from-[#e87722] via-[#b58d80] to-[#366847] rounded-t-2xl"></div>

          {/* Header */}
          <div className="px-6 py-4 sm:py-5 border-b border-[#e5e8ee] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full bg-[#ffdbc8] text-[#743400] text-[11px] font-bold uppercase tracking-wider">
                  #ALLOC-2569-PLAN
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${isAllProcessed ? 'bg-[#b8f0c5] text-[#1d5031]' : 'bg-[#e5e8ee] text-[#564337]'}`}>
                  {isAllProcessed ? 'ลงนามอนุมัติแล้ว' : 'ฉบับพิจารณาขั้นสุดท้าย'}
                </span>
                <span className="text-[11px] text-[#79564b]">รอบการจัดสรรหลัก (Annual Quota)</span>
              </div>
              <h1 className="text-2xl lg:text-3xl font-extrabold text-[#181c20] tracking-tight">
                แผนการจัดสรรงบประมาณ ประจำปีงบประมาณ 2569
              </h1>
              <p className="text-sm text-[#564337] mt-1">
                วิทยาลัยศิลปะ สื่อ และเทคโนโลยี มหาวิทยาลัยเชียงใหม่
              </p>
            </div>
            {activeTab === 'summary' && onExportReport && (
              <div className="flex items-center gap-2">
                <button
                  onClick={onExportReport}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-[#181c20] text-xs font-bold shadow-xs hover:bg-[#ebeef3] transition-colors border border-[#ddc1b2]/40 cursor-pointer whitespace-nowrap"
                  title="พิมพ์ / ดาวน์โหลด PDF เอกสารประกาศแผนจัดสรร"
                >
                  <span className="material-symbols-outlined text-[18px] text-[#79564b]">print</span>
                  <span>PDF</span>
                </button>
              </div>
            )}
          </div>

          {/* Strategic Filters */}
          {activeTab !== 'conditions' && (
            <div className="px-6 py-5 bg-white border-b border-[#e5e8ee]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <label htmlFor="strategic-group-select" className="text-base font-bold text-[#181c20] shrink-0">
                  การกระจายวงเงินตาม 5 กลุ่มยุทธศาสตร์หลักของวิทยาลัย
                </label>
                <div className="flex items-center gap-3 w-full sm:w-auto sm:min-w-[360px]">
                  <select
                    id="strategic-group-select"
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="w-full rounded-xl border border-[#ddc1b2]/60 bg-[#f1f4f9] px-4 py-2.5 text-sm font-bold text-[#181c20] focus:outline-none focus:ring-2 focus:ring-[#e87722]/30 focus:border-[#e87722] cursor-pointer"
                  >
                    <option value="all">-- เลือกกลุ่มหลักของวิทยาลัย (แสดงทั้งหมด) --</option>
                    {INITIAL_CATEGORIES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.code}: {st.title}
                      </option>
                    ))}
                  </select>
                  {selectedCategory !== 'all' && (
                    <button
                      onClick={() => setSelectedCategory('all')}
                      className="text-xs text-[#e87722] hover:underline font-bold cursor-pointer whitespace-nowrap shrink-0 ml-1"
                    >
                      ดูทั้งหมด
                    </button>
                  )}
                </div>
              </div>

              {activeStrategicGroup && (() => {
                const sharePct = formatPercent(FACULTY_PROJECTS_TOTAL > 0 ? (activeStrategicGroup.budget / FACULTY_PROJECTS_TOTAL) * 100 : 0);
                return (
                  <div className="mt-4 p-5 rounded-xl bg-[#fff5ef] border border-[#e87722] shadow-sm space-y-3">
                    <div className="flex justify-between items-center font-bold text-[#181c20] text-sm sm:text-base leading-snug">
                      <span className="truncate pr-4" title={activeStrategicGroup.title}>
                        {activeStrategicGroup.title}
                      </span>
                      <span className="text-xs text-[#79564b] shrink-0 font-mono font-bold bg-white/80 border border-[#e87722]/20 px-2.5 py-1 rounded-md">
                        {activeStrategicGroup.code}
                      </span>
                    </div>
                    <div className="flex justify-between font-bold items-end">
                      <span className="tabular-nums text-[#e87722] text-xl sm:text-2xl font-extrabold leading-none">
                        {formatMoney(activeStrategicGroup.budget)}
                      </span>
                      <span className="tabular-nums text-[#79564b] text-xs sm:text-sm leading-none bg-white px-2.5 py-1 rounded-md shadow-xs">
                        {sharePct}
                      </span>
                    </div>
                    <div className="w-full bg-[#ebeef3] h-3 rounded-full overflow-hidden shadow-inner">
                      <div
                        className="h-full rounded-full transition-all duration-500 shadow-2xs"
                        style={{
                          width: sharePct,
                          background: 'linear-gradient(90deg, #9a4306 0%, #e87722 100%)',
                        }}
                      />
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        {/* Content Body */}
        <div className="p-6 bg-[#f7f9ff] space-y-6 rounded-b-2xl">
          {activeTab === 'summary' && (
            <div className="space-y-6">
              {/* Summary KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-xl border border-[#ddc1b2]/30 shadow-xs">
                  <span className="text-xs text-[#79564b] font-bold">
                    {isAll ? 'งบประมาณรวมทั้งสิ้น' : 'วงเงินจัดสรรตามกลุ่มยุทธศาสตร์'}
                  </span>
                  <div className="text-xl font-black text-[#181c20] mt-2 tabular-nums">
                    {formatMoney(isAll ? FACULTY_GRAND_TOTAL : categoryAllocated)}
                  </div>
                  <div className="text-xs text-[#366847] font-semibold mt-1">
                    {isAll ? '100.00% สภาวิทยาลัยรับรอง' : `สัดส่วน ${shareOfFaculty}% ของงบโครงการคณะ`}
                  </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-[#ddc1b2]/30 shadow-xs">
                  <span className="text-xs text-[#79564b] font-bold">
                    {isAll ? `วงเงินจัดสรรให้ ${formatCount(effectiveDepartments.length, 'หน่วยงาน')}` : 'หน่วยงานที่ได้รับจัดสรร'}
                  </span>
                  <div className="text-xl font-black text-[#366847] mt-2 tabular-nums">
                    {isAll ? formatMoney(FACULTY_PROJECTS_TOTAL) : formatCount(effectiveDepartments.length, 'ส่วนงาน')}
                  </div>
                  <div className="text-xs text-[#564337] mt-1 tabular-nums">
                    {isAll
                      ? `สัดส่วน ${formatPercent(FACULTY_GRAND_TOTAL > 0 ? (FACULTY_PROJECTS_TOTAL / FACULTY_GRAND_TOTAL) * 100 : 0)} ของงบรวม`
                      : `จากทั้งหมด ${formatCount(departments.length, 'ส่วนงาน')} ของคณะ`}
                  </div>
                </div>

                <div className={`${isAll ? 'bg-[#FFF7F0] border-2 border-[#e87722]' : 'bg-white border border-[#ddc1b2]/30'} p-4 rounded-xl shadow-xs`}>
                  <span className={`text-xs font-bold ${isAll ? 'text-[#e87722]' : 'text-[#79564b]'}`}>
                    {isAll ? 'งบสำรองคลังกลางคงเหลือ' : 'ผลการเบิกจ่ายจริงสะสม'}
                  </span>
                  <div className={`text-xl font-black ${isAll ? 'text-[#994700]' : 'text-[#e87722]'} mt-2 tabular-nums`}>
                    {formatMoney(isAll ? FACULTY_CENTRAL_RESERVE : categorySpent)}
                  </div>
                  <div className="text-xs text-[#564337] mt-1 tabular-nums">
                    {isAll
                      ? `สำรองเร่งด่วน ${formatPercent(FACULTY_GRAND_TOTAL > 0 ? (FACULTY_CENTRAL_RESERVE / FACULTY_GRAND_TOTAL) * 100 : 0)}`
                      : `เบิกจ่ายแล้ว ${categorySpentPct}% (คงเหลือ ${formatMoney(categoryRemaining)})`}
                  </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-[#ddc1b2]/30 shadow-xs">
                  <span className="text-xs text-[#79564b] font-bold">
                    {isAll ? 'จำนวนโครงการครอบคลุม' : 'จำนวนโครงการในกลุ่มนี้'}
                  </span>
                  <div className="text-xl font-black text-[#181c20] mt-2 tabular-nums">
                    {formatCount(categoryProjects.length, 'โครงการ')}
                  </div>
                  <div className="text-xs text-[#564337] mt-1">
                    {isAll ? `ครบทั้ง ${formatCount(effectiveDepartments.length, 'ส่วนงาน')}` : 'อนุมัติแล้วตามแผนยุทธศาสตร์'}
                  </div>
                </div>
              </div>

              {/* Progress Bar Proportion (Capsule Style with Gradients) */}
              <div className="bg-white p-5 rounded-2xl border border-[#ddc1b2]/30 space-y-3.5 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                  <div className="font-bold text-[#181c20] flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px] text-[#e87722]">pie_chart</span>
                    <span>
                      {isAll
                        ? 'สัดส่วนการกระจายโครงสร้างงบประมาณรวมทั้งคณะ'
                        : `สัดส่วนการเบิกจ่ายจริง & วงเงินคงเหลือ: ${activeStrategicGroup?.title}`}
                    </span>
                    {!isAll && activeStrategicGroup && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#fff5ef] text-[#e87722] border border-[#e87722]/30 font-bold">
                        {activeStrategicGroup.code}
                      </span>
                    )}
                  </div>
                  <span className="text-[#1d5031] bg-[#b8f0c5]/60 px-2.5 py-0.5 rounded-full border border-[#366847]/20 font-bold text-[11px] w-fit sm:w-auto">
                    {isAll
                      ? `ผ่านเกณฑ์ธรรมาภิบาล (จัดสรร ${formatPercent((FACULTY_PROJECTS_TOTAL / FACULTY_GRAND_TOTAL) * 100)} : สำรอง ${formatPercent((FACULTY_CENTRAL_RESERVE / FACULTY_GRAND_TOTAL) * 100)})`
                      : `คิดเป็นสัดส่วน ${shareOfFaculty}% ของงบโครงการคณะ (${formatMoney(FACULTY_PROJECTS_TOTAL)})`}
                  </span>
                </div>

                {/* Main Dynamic Proportion Bar */}
                <div className="relative w-full h-7 sm:h-8 rounded-full bg-[#ebeef3] border border-[#ddc1b2]/30 shadow-inner flex items-center overflow-hidden">
                  <div
                    className="absolute left-0 top-0 bottom-0 w-full rounded-full transition-all duration-500 shadow-2xs"
                    style={{
                      background: 'linear-gradient(90deg, #9a4306 0%, #c25e10 35%, #e87722 75%, #f9852c 100%)',
                    }}
                    title={isAll ? `สำรองคลังกลาง: ${formatMoney(FACULTY_CENTRAL_RESERVE)}` : `คงเหลือตามแผน: ${categoryRemainingPct}%`}
                  />

                  <div
                    className="absolute left-0 top-0 bottom-0 rounded-full transition-all duration-500 z-10 shadow-xs"
                    style={{
                      width: isAll ? `${(FACULTY_PROJECTS_TOTAL / FACULTY_GRAND_TOTAL) * 100}%` : `${categorySpentNum}%`,
                      background: 'linear-gradient(90deg, #164e22 0%, #246d33 35%, #2e7d32 75%, #3fa64d 100%)',
                    }}
                    title={isAll ? `จัดสรรให้หน่วยงาน: ${formatMoney(FACULTY_PROJECTS_TOTAL)}` : `เบิกจ่ายจริงแล้ว: ${categorySpentPct}%`}
                  />

                  {/* Text Label: ฝั่งสีเขียว */}
                  <div
                    className="absolute left-0 top-0 bottom-0 z-20 flex items-center justify-center text-[10px] sm:text-[11px] text-white font-bold tracking-wide drop-shadow-xs px-2 truncate pointer-events-none"
                    style={{ width: isAll ? `${(FACULTY_PROJECTS_TOTAL / FACULTY_GRAND_TOTAL) * 100}%` : `${categorySpentNum}%` }}
                  >
                    {isAll
                      ? `จัดสรรให้ ${effectiveDepartments.length} หน่วยงาน ${formatPercent((FACULTY_PROJECTS_TOTAL / FACULTY_GRAND_TOTAL) * 100)} (${formatMoney(FACULTY_PROJECTS_TOTAL)})`
                      : `เบิกจ่ายจริงแล้ว ${categorySpentPct}% (${formatMoney(categorySpent)})`}
                  </div>

                  {/* Text Label: ฝั่งสีส้ม */}
                  <div
                    className="absolute top-0 bottom-0 z-10 flex items-center justify-center text-[10px] sm:text-[11px] text-white font-bold tracking-wide drop-shadow-xs px-2 truncate pointer-events-none"
                    style={{
                      left: isAll ? `${(FACULTY_PROJECTS_TOTAL / FACULTY_GRAND_TOTAL) * 100}%` : `${categorySpentNum}%`,
                      width: isAll ? `${(FACULTY_CENTRAL_RESERVE / FACULTY_GRAND_TOTAL) * 100}%` : `${categoryRemainingNum}%`,
                    }}
                  >
                    {isAll
                      ? `สำรองคลังกลาง ${formatPercent((FACULTY_CENTRAL_RESERVE / FACULTY_GRAND_TOTAL) * 100)}`
                      : `คงเหลือ ${categoryRemainingPct}%`}
                  </div>
                </div>

                {/* Legend Details Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs text-[#564337]">
                  <div className="flex items-center gap-3 sm:gap-4 flex-wrap">
                    <span className="flex items-center gap-1.5">
                      <span
                        className="w-3.5 h-2 rounded-full inline-block shadow-2xs"
                        style={{ background: 'linear-gradient(90deg, #164e22 0%, #3fa64d 100%)' }}
                      />
                      <span className="text-[11px] font-semibold tabular-nums">
                        {isAll
                          ? `จัดสรรให้หน่วยงาน: ${formatMoney(FACULTY_PROJECTS_TOTAL)} (${formatPercent((FACULTY_PROJECTS_TOTAL / FACULTY_GRAND_TOTAL) * 100)})`
                          : `เบิกจ่ายจริง: ${formatMoney(categorySpent)} (${categorySpentPct}%)`}
                      </span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span
                        className="w-3.5 h-2 rounded-full inline-block shadow-2xs"
                        style={{ background: 'linear-gradient(90deg, #9a4306 0%, #f9852c 100%)' }}
                      />
                      <span className="text-[11px] font-semibold tabular-nums">
                        {isAll
                          ? `สำรองคลังกลาง: ${formatMoney(FACULTY_CENTRAL_RESERVE)} (${formatPercent((FACULTY_CENTRAL_RESERVE / FACULTY_GRAND_TOTAL) * 100)})`
                          : `คงเหลือตามแผน: ${formatMoney(categoryRemaining)} (${categoryRemainingPct}%)`}
                      </span>
                    </span>
                  </div>
                </div>

                {/* Additional Context Strip for Category Filter */}
                {!isAll && (
                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between text-[11px] text-[#79564b] border-t border-[#ebeef3] gap-1.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span>สัดส่วนในงบจัดสรรโครงการคณะ:</span>
                      <span className="font-bold text-[#181c20]">{shareOfFaculty}%</span>
                      <span className="text-[#79564b] tabular-nums">({formatMoney(categoryAllocated)} จาก {formatMoney(FACULTY_PROJECTS_TOTAL)})</span>
                      <span className="mx-1">•</span>
                      <span>ครอบคลุม:</span>
                      <span className="font-bold text-[#181c20]">{formatCount(effectiveDepartments.length, 'ส่วนงาน')}</span>
                      <span className="text-[#79564b]">({formatCount(categoryProjects.length, 'โครงการ')})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span>คงเหลือพร้อมเบิก:</span>
                      <strong className="text-[#e87722] font-black tabular-nums">{formatMoney(categoryRemaining)}</strong>
                    </div>
                  </div>
                )}
              </div>

              {/* Departments Breakdown Cards */}
              {filteredDepartments.length === 0 ? (
                <div className="bg-white rounded-xl border border-[#ddc1b2]/30 py-8 text-center text-sm text-[#79564b] shadow-xs">
                  ไม่พบข้อมูลหน่วยงานที่ค้นหา
                </div>
              ) : (
                <div className="columns-1 md:columns-2 gap-4">
                  {effectiveDepartments.map((u) => {
                    const share = u.share;
                    const status = deptStatuses[u.code];
                    return (
                      <div
                        key={u.code}
                        onClick={() => setModalDeptCode(u.code)}
                        className={`group break-inside-avoid mb-4 inline-block w-full p-5 rounded-2xl border shadow-xs space-y-3 transition-all duration-200 cursor-pointer hover:shadow-md hover:-translate-y-0.5 ${
                          status === 'approved'
                            ? 'bg-[#f2fbf5] border-[#366847]/40 ring-1 ring-[#366847]/15 hover:border-[#366847]'
                            : status === 'rejected'
                            ? 'bg-[#fff8f8] border-[#fbd0d4] hover:border-[#ba1a1a]/60'
                            : 'bg-white border-[#ddc1b2]/40 hover:border-[#e87722] hover:bg-[#fffaf5]'
                        }`}
                      >
                        <div className="flex justify-between items-start">
                          <div className="min-w-0 pr-2">
                            <h4 className="font-extrabold text-sm text-[#181c20] group-hover:text-[#994700] transition-colors">{u.name}</h4>
                            <div className="text-xs text-[#79564b] mt-0.5 leading-snug">
                              <span>{u.en}</span> <span className="mx-0.5">•</span> <span>{u.prjCount} โครงการ</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {deptStatuses[u.code] === 'approved' && (
                              <span className="px-2.5 py-1 rounded-full bg-[#b8f0c5] text-[#1d5031] font-bold text-[11px] flex items-center gap-1">
                                <span className="material-symbols-outlined text-[12px]">verified</span>
                                อนุมัติแล้ว
                              </span>
                            )}
                            {deptStatuses[u.code] === 'rejected' && (
                              <span className="px-2.5 py-1 rounded-full bg-[#fbd0d4] text-[#8c000b] font-bold text-[11px] flex items-center gap-1">
                                <span className="material-symbols-outlined text-[12px]">edit_note</span>
                                ส่งกลับแก้ไข
                              </span>
                            )}
                            {!deptStatuses[u.code] && (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold text-[#79564b] group-hover:bg-[#ffdbc8] group-hover:text-[#994700] transition-all">
                                <span className="opacity-0 group-hover:opacity-100 transition-opacity">ดูรายละเอียด</span>
                                <span className="material-symbols-outlined text-[18px] group-hover:translate-x-0.5 transition-transform">chevron_right</span>
                              </span>
                            )}
                          </div>
                        </div>
                        {deptStatuses[u.code] === 'rejected' && rejectReasons[u.code] && (
                          <div className="bg-[#fff0f1] border border-[#fbd0d4] rounded-lg p-2.5 text-xs text-[#8c000b] flex gap-2 items-start mt-[-4px] mb-2">
                            <span className="material-symbols-outlined text-[16px] shrink-0 mt-0.5">feedback</span>
                            <p><strong>หมายเหตุ:</strong> {rejectReasons[u.code]}</p>
                          </div>
                        )}
                        <div className={`p-3 rounded-xl flex justify-between items-center text-xs ${
                          status === 'approved'
                            ? 'bg-white/85 border border-[#366847]/15'
                            : 'bg-[#f1f4f9]'
                        }`}>
                          <span className="text-[#564337] font-semibold">วงเงินจัดสรรตามกลุ่มที่เลือก:</span>
                          <span className={`text-sm font-black tabular-nums ${
                            status === 'approved' ? 'text-[#1d5031]' : 'text-[#e87722]'
                          }`}>
                            {formatMoney(u.amount)} ({share})
                          </span>
                        </div>
                        <div className="pt-2 border-t border-[#ebeef3] text-xs text-[#79564b] flex justify-between items-center">
                          <span>หัวหน้าส่วนงาน: <strong className="text-[#181c20]">{u.head}</strong></span>
                          <span className="text-[#366847] font-bold flex items-center gap-1">
                            <span className="material-symbols-outlined text-[16px]">verified</span>
                            ตรวจสอบแล้ว
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}


          {activeTab === 'conditions' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="bg-white p-5 rounded-2xl border-l-4 border-l-[#e87722] border border-[#ddc1b2]/30 space-y-2">
                <strong className="block font-bold text-sm text-[#181c20]">
                  1. เงื่อนไขการเบิกจ่ายงวดแรก (40%)
                </strong>
                <p className="text-[#564337] leading-relaxed">
                  อนุมัติให้ปล่อยงบประมาณงวดแรกในอัตรา 40% ของวงเงินจัดสรรทันทีหลังคณบดีลงนามอนุมัติ
                  เพื่อให้สาขาวิชาตั้งต้นจัดซื้อจัดจ้างได้ทันทีโดยไม่ติดขัด
                </p>
              </div>

              <div className="bg-white p-5 rounded-2xl border-l-4 border-l-[#366847] border border-[#ddc1b2]/30 space-y-2">
                <strong className="block font-bold text-sm text-[#181c20]">
                  2. เกณฑ์การปรับเกลี่ยงบประมาณ
                </strong>
                <p className="text-[#564337] leading-relaxed">
                  อนุญาตให้หัวหน้าภาควิชาปรับเกลี่ยงบข้ามหมวดภายในหน่วยงานได้ไม่เกิน {formatMoney(200000)} ต่อปีงบประมาณ
                  โดยแจ้งฝ่ายการคลังเพื่อบันทึกประวัติเข้าระบบ
                </p>
              </div>

              <div className="bg-white p-5 rounded-2xl border-l-4 border-l-[#79564b] border border-[#ddc1b2]/30 space-y-2">
                <strong className="block font-bold text-sm text-[#181c20]">
                  3. ระยะเวลาการส่งรายงานผล
                </strong>
                <p className="text-[#564337] leading-relaxed">
                  จัดส่งเอกสารรายงานความก้าวหน้าทุกสิ้นไตรมาสภายใน 15 วันทำการ
                  หากล่าช้าเกิน 30 วัน ระบบจะระงับการเบิกจ่ายงวดถัดไปชั่วคราว
                </p>
              </div>

              <div className="bg-white p-5 rounded-2xl border-l-4 border-l-[#994700] border border-[#ddc1b2]/30 space-y-2">
                <strong className="block font-bold text-sm text-[#181c20]">
                  4. กองทุนสำรองฉุกเฉินคณะ ({formatMoney(FACULTY_CENTRAL_RESERVE)})
                </strong>
                <p className="text-[#564337] leading-relaxed">
                  การกันงบสำรองคลังกลาง มีวัตถุประสงค์เพื่อรองรับกรณีฉุกเฉิน
                  และทุนสนับสนุนโครงการเร่งด่วนของมหาวิทยาลัย
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Action Bar - Hidden on conditions tab as requested */}
        {activeTab !== 'conditions' && (
          <div className="px-6 py-4 bg-white border-t border-[#e5e8ee] flex flex-col sm:flex-row items-center justify-between gap-3 rounded-b-2xl">
            <div className="flex items-center gap-2 text-xs text-[#79564b]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#366847] animate-pulse"></span>
              <span>บันทึกความปลอดภัย CMU SSO &amp; 2FA (เข้ารหัส 256-bit)</span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={onOpenEditModal}
                className="px-4 py-2 rounded-xl text-xs font-bold text-[#564337] bg-[#ebeef3] hover:bg-[#e0e3e8] transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">edit</span>
                ขอแก้ไขแผน
              </button>
              <button
                onClick={handleSignAllocation}
                className={`px-5 py-2.5 rounded-xl text-xs font-bold text-white shadow-sm flex items-center gap-1.5 transition-all cursor-pointer ${isAllProcessed ? 'bg-[#366847] hover:bg-[#2b5338]' : 'bg-[#e87722] hover:bg-[#cc681d]'
                  }`}
              >
                <span className="material-symbols-outlined text-[18px]">
                  {isAllProcessed ? 'verified' : 'checklist'}
                </span>
                <span>
                  {isAllProcessed ? 'ลงนามประกาศใช้แผนงบประมาณ' : `อนุมัติส่วนที่เหลือทั้งหมด (${pendingCount})`}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>

      {rejectingDept && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#181c20]/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#e5e8ee] bg-[#fff0f1] flex justify-between items-center">
              <div className="flex items-center gap-2 text-[#8c000b]">
                <span className="material-symbols-outlined text-[20px]">edit_note</span>
                <h3 className="font-extrabold text-sm">ระบุเหตุผลการตีกลับแผน</h3>
              </div>
              <button onClick={() => setRejectingDept(null)} className="text-[#8c000b] hover:bg-[#fbd0d4] p-1 rounded-lg transition-colors">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <p className="text-xs text-[#79564b] mb-1">ส่วนงานที่ส่งกลับ:</p>
                <p className="font-bold text-sm text-[#181c20]">{rejectingDept.name}</p>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-[#564337]">ข้อเสนอแนะ / สิ่งที่ต้องแก้ไข</label>
                <textarea
                  value={currentReason}
                  onChange={(e) => setCurrentReason(e.target.value)}
                  placeholder="เช่น ขอปรับลดงบประมาณหมวดค่าวัสดุร้อยละ 10 หรือขอชี้แจงความจำเป็นของโครงการที่ 3 เพิ่มเติม"
                  className="w-full h-32 p-3 rounded-xl border border-[#ddc1b2] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#e87722]/50 focus:border-[#e87722] resize-none"
                  autoFocus
                ></textarea>
              </div>
            </div>
            <div className="px-6 py-4 bg-[#f9fafc] border-t border-[#e5e8ee] flex justify-end gap-3">
              <button
                onClick={() => setRejectingDept(null)}
                className="px-4 py-2 text-sm font-bold text-[#564337] hover:bg-[#ebeef3] rounded-xl transition-colors"
              >
                ยกเลิก
              </button>
              <button
                onClick={submitReject}
                className="px-5 py-2 text-sm font-bold text-white bg-[#8c000b] hover:bg-[#6b0008] rounded-xl transition-colors shadow-sm"
              >
                ยืนยันการตีกลับ
              </button>
            </div>
          </div>
        </div>
      )}

      {modalDeptCode && (() => {
        const modalDept = effectiveDepartments.find((d) => d.code === modalDeptCode);
        if (!modalDept) return null;
        const modalDeptPrjs = categoryProjects.filter((p) => p.dept.includes(`(${modalDeptCode})`));
        return (
          <div
            onClick={() => setModalDeptCode(null)}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#181c20]/60 backdrop-blur-sm animate-in fade-in duration-200"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white w-full max-w-xl rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-[#ddc1b2]/40"
            >
              <div className="px-6 py-4 border-b border-[#e5e8ee] bg-[#fffaf7] flex justify-between items-start gap-3">
                <div className="min-w-0">
                  <h3 className="font-extrabold text-base text-[#181c20]">{modalDept.name}</h3>
                  <p className="text-xs text-[#79564b] mt-0.5">
                    {modalDept.en} • {modalDeptPrjs.length} โครงการ
                  </p>
                </div>
                <button
                  onClick={() => setModalDeptCode(null)}
                  className="text-[#564337] hover:bg-[#ebeef3] p-1 rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>

              <div className="px-6 py-3 bg-[#f1f4f9] border-b border-[#e5e8ee] flex justify-between items-center text-xs">
                <span className="text-[#564337] font-semibold">วงเงินจัดสรรตามกลุ่มที่เลือก:</span>
                <span className="text-sm font-black text-[#e87722] tabular-nums">
                  {formatMoney(modalDept.amount)} ({modalDept.share})
                </span>
              </div>

              <div className="p-5 space-y-2.5 max-h-[60vh] overflow-y-auto">
                <h5 className="text-xs font-bold text-[#564337]">
                  รายการโครงการที่ขออนุมัติ ({modalDeptPrjs.length} โครงการ):
                </h5>
                {modalDeptPrjs.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => {
                      setModalDeptCode(null);
                      if (onOpenProjectModal) onOpenProjectModal(p);
                    }}
                    className="bg-[#f9fafc] rounded-xl p-3.5 border border-[#e5e8ee] cursor-pointer hover:border-[#e87722] hover:bg-[#fffaf7] hover:shadow-xs transition-all"
                  >
                    <div className="flex justify-between items-start gap-2 mb-1.5">
                      <span className="font-bold text-[#181c20] text-sm leading-snug">{p.title}</span>
                      <span className="text-[11px] font-mono text-[#79564b] bg-white px-2 py-0.5 rounded border border-[#e5e8ee] shrink-0">
                        {p.code}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-[#79564b] truncate">{p.head}</span>
                      <span className="font-bold text-[#e87722] tabular-nums">{formatMoney(p.allocated)}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="px-6 py-3.5 bg-[#f9fafc] border-t border-[#e5e8ee] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {!deptStatuses[modalDept.code] ? (
                    <>
                      <button
                        onClick={() => {
                          handleDeptAction(modalDept.code, 'approve');
                          setModalDeptCode(null);
                        }}
                        className="flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#e5f8ec] text-[#1d5031] hover:bg-[#b8f0c5] transition-colors border border-[#b8f0c5] cursor-pointer text-xs font-bold"
                      >
                        <span className="material-symbols-outlined text-[16px]">check</span>
                        <span>อนุมัติ</span>
                      </button>
                      <button
                        onClick={() => {
                          setModalDeptCode(null);
                          handleRejectClick(modalDept);
                        }}
                        className="flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#fff0f1] text-[#8c000b] hover:bg-[#fbd0d4] transition-colors border border-[#fbd0d4] cursor-pointer text-xs font-bold"
                      >
                        <span className="material-symbols-outlined text-[16px]">close</span>
                        <span>ตีกลับ</span>
                      </button>
                    </>
                  ) : (
                    <>
                      {deptStatuses[modalDept.code] === 'approved' && (
                        <span className="px-3 py-1.5 rounded-full bg-[#b8f0c5] text-[#1d5031] font-bold text-xs flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px]">verified</span>
                          อนุมัติแล้ว
                        </span>
                      )}
                      {deptStatuses[modalDept.code] === 'rejected' && (
                        <span className="px-3 py-1.5 rounded-full bg-[#fbd0d4] text-[#8c000b] font-bold text-xs flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px]">edit_note</span>
                          ส่งกลับแก้ไข
                        </span>
                      )}
                      <button
                        onClick={() => handleDeptAction(modalDept.code, 'pending')}
                        className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-[#79564b] hover:bg-[#ebeef3] transition-colors cursor-pointer flex items-center gap-1"
                        title="ยกเลิก"
                      >
                        <span className="material-symbols-outlined text-[16px]">undo</span>
                        <span>ยกเลิกสถานะ</span>
                      </button>
                    </>
                  )}
                </div>
                <button
                  onClick={() => setModalDeptCode(null)}
                  className="px-4 py-2 text-xs font-bold text-[#564337] hover:bg-[#ebeef3] rounded-xl transition-colors cursor-pointer"
                >
                  ปิดหน้าต่าง
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
