import { useMemo, useState } from 'react';
import {
  CommitmentItem,
  ProjectItem,
  QuarterType,
  isProjectClosed,
  isProjectOverdue,
  deriveProjectEncumbered,
  INITIAL_CATEGORIES,
} from '../data/mockData';
import {
  BUDGET_TEAM_CONTACTS,
  BudgetRequestItem,
  isProjectOwnedByCurrentOwner,
  WORKFLOW_STAGES,
} from '../data/roleData';
import { WorkflowPipeline } from './WorkflowPipeline';
import { formatMoney, formatPercent, formatCount } from '../utils/formatters';
import { OFFICER_UNIT_ASSIGNMENTS } from '../data/unitHeadScope';

interface ProjectOwnerScreenProps {
  projects: ProjectItem[];
  commitments: CommitmentItem[];
  requests: BudgetRequestItem[];
  selectedQuarter: QuarterType;
  onChangeQuarter: (q: QuarterType) => void;
  searchQuery: string;
  syncTime: string;
  onCreateRequest: (newReq: BudgetRequestItem) => void;
  onReplyToRequest: (requestId: string, note: string) => void;
  onContactSupport: (recipientName: string, message: string) => void;
  onOpenProjectModal: (prj: ProjectItem) => void;
  onOpenCloseModal?: (prj: ProjectItem) => void;
  onExportReport?: (customProjects?: ProjectItem[]) => void;
  staffUnitCode?: string;
  staffUnitName?: string;
  staffUnitGroupLabel?: string;
  onChangeStaffUnit?: (unitCode: string) => void;
}

type OwnerSubTab = 'projects' | 'tracking' | 'contacts';
type OwnerProjectStatusFilter = 'all' | 'overdue' | 'on_track' | 'closed';

const REQUEST_STATUS_STYLES: Record<BudgetRequestItem['statusBadge'], string> = {
  'รอตรวจงบประมาณ': 'bg-[#fff3e6] text-[#994700] border-[#e87722]/40',
  'รอพัสดุ/บัญชีตรวจ': 'bg-sky-50 text-sky-800 border-sky-200',
  'ขอเอกสารเพิ่มเติม': 'bg-amber-50 text-amber-800 border-amber-300',
  'ส่งต่อผู้บริหารอนุมัติ': 'bg-orange-50 text-orange-800 border-orange-200',
  'บันทึก CMU ERP สำเร็จ': 'bg-[#eef6f0] text-[#1d5031] border-[#366847]/30',
};

const QUARTER_LABELS: Record<QuarterType, string> = {
  all: 'ทุกไตรมาส (ปี 2569)',
  q1: 'ไตรมาส 1 (ต.ค. - ธ.ค. 68)',
  q2: 'ไตรมาส 2 (ม.ค. - มี.ค. 69)',
  q3: 'ไตรมาส 3 (เม.ย. - มิ.ย. 69)',
  q4: 'ไตรมาส 4 (ก.ค. - ก.ย. 69)',
};

export function ProjectOwnerScreen({
  projects,
  requests,
  selectedQuarter,
  onChangeQuarter,
  searchQuery,
  syncTime,
  onCreateRequest,
  onReplyToRequest,
  onContactSupport,
  onOpenProjectModal,
  onOpenCloseModal,
  staffUnitCode,
  staffUnitName,
  staffUnitGroupLabel,
  onChangeStaffUnit,
}: ProjectOwnerScreenProps) {
  const [activeSubTab, setActiveSubTab] = useState<OwnerSubTab>('projects');
  const [selectedStrategicGroup, setSelectedStrategicGroup] = useState(
    () => (staffUnitCode ? projects[0]?.category || 'academic' : 'student')
  );

  // Project filters
  const [localSearch, setLocalSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<OwnerProjectStatusFilter>('all');

  // Tracking filters & reply state
  const [requestFilter, setRequestFilter] = useState<string>('all');
  const [expandedTimelineId, setExpandedTimelineId] = useState<string | null>(null);
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  // Create Request Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [requestType, setRequestType] =
    useState<BudgetRequestItem['requestType']>('ขอโอนเปลี่ยนแปลงงบประมาณ');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');

  // Direct Message to Team Nammon / Units
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [supportTarget, setSupportTarget] = useState<string>(BUDGET_TEAM_CONTACTS[0].name);
  const [supportMessage, setSupportMessage] = useState('');
  const [messageLog, setMessageLog] = useState<
    { id: string; recipient: string; message: string; time: string }[]
  >([
    {
      id: 'msg-1',
      recipient: 'เจ้าหน้าที่งบ (หัวหน้าทีมงบประมาณ)',
      message: 'สอบถามรหัส 3D สำหรับโอนหมวดค่าวัสดุเป็นครุภัณฑ์ห้อง CAMT 412 ค่ะ',
      time: '27 พ.ย. 2569 · 09:50 น.',
    },
  ]);

  // Projects assigned to this Project Owner (Single Source of Truth shared across tabs)
  const ownerAllProjects = useMemo(() => {
    if (staffUnitCode) {
      return projects;
    }
    const owned = projects.filter((p) => isProjectOwnedByCurrentOwner(p));
    return (owned.length > 0 ? owned : projects.slice(0, 8)).filter((project) => project.category === selectedStrategicGroup);
  }, [projects, selectedStrategicGroup, staffUnitCode]);

  const effectiveSearch = (localSearch || searchQuery).trim().toLowerCase();

  const enrichedProjects = useMemo(() => {
    return ownerAllProjects
      .filter((p) => (selectedQuarter === 'all' ? true : p.quarter === selectedQuarter))
      .map((prj) => {
        const encumbered = deriveProjectEncumbered(prj);
        const available = Math.max(0, prj.allocated - prj.spent - encumbered);
        const isClosed = isProjectClosed(prj);
        const isOverdue = isProjectOverdue(prj);
        return { prj, encumbered, available, isClosed, isOverdue };
      });
  }, [ownerAllProjects, selectedQuarter]);

  const filteredProjects = useMemo(() => {
    return enrichedProjects.filter(({ prj, isClosed, isOverdue }) => {
      if (statusFilter === 'overdue' && !isOverdue) return false;
      if (statusFilter === 'on_track' && (isClosed || isOverdue)) return false;
      if (statusFilter === 'closed' && !isClosed) return false;

      if (effectiveSearch) {
        const hay = `${prj.code} ${prj.title} ${prj.dept} ${prj.fund3D || ''} ${prj.id3D || ''}`.toLowerCase();
        if (!hay.includes(effectiveSearch)) return false;
      }
      return true;
    });
  }, [enrichedProjects, statusFilter, effectiveSearch]);

  const budget = useMemo(() => {
    const allocated = filteredProjects.reduce((sum, x) => sum + x.prj.allocated, 0);
    const spent = filteredProjects.reduce((sum, x) => sum + x.prj.spent, 0);
    const encumbered = filteredProjects.reduce((sum, x) => sum + x.encumbered, 0);
    const available = Math.max(0, allocated - spent - encumbered);
    const spentPct = allocated > 0 ? (spent / allocated) * 100 : 0;
    const overdueCount = filteredProjects.filter((x) => x.isOverdue).length;
    return { allocated, spent, encumbered, available, spentPct, overdueCount };
  }, [filteredProjects]);

  // Requests belonging ONLY to this Project Owner's projects (Single Source of Truth)
  const ownerProjectCodes = useMemo(
    () => new Set(ownerAllProjects.map((p) => p.code)),
    [ownerAllProjects]
  );

  const ownerRequests = useMemo(() => {
    return requests.filter((r) => {
      const isOwned = staffUnitCode
        ? r.deptCode === staffUnitCode && ownerProjectCodes.has(r.projectCode)
        : ownerProjectCodes.has(r.projectCode) || isProjectOwnedByCurrentOwner(r);
      if (!isOwned) return false;
      if (selectedQuarter !== 'all') {
        const reqQuarter = r.quarter || 'q3';
        if (reqQuarter !== selectedQuarter) return false;
      }
      return true;
    });
  }, [requests, ownerProjectCodes, selectedQuarter, staffUnitCode]);

  const actionNeededRequests = ownerRequests.filter((r) => r.statusBadge === 'ขอเอกสารเพิ่มเติม');

  const filteredRequests = useMemo(() => {
    return ownerRequests.filter((req) => {
      if (requestFilter === 'action_needed' && req.statusBadge !== 'ขอเอกสารเพิ่มเติม') return false;
      if (
        requestFilter === 'in_progress' &&
        (req.currentStage === 'erp_cleared' || req.statusBadge === 'ขอเอกสารเพิ่มเติม')
      )
        return false;
      if (requestFilter === 'completed' && req.currentStage !== 'erp_cleared') return false;
      if (effectiveSearch) {
        const hay = `${req.id} ${req.projectCode} ${req.projectTitle} ${req.requestType}`.toLowerCase();
        if (!hay.includes(effectiveSearch)) return false;
      }
      return true;
    }).sort((a, b) => {
      const rank = (r: BudgetRequestItem) =>
        r.statusBadge === 'ขอเอกสารเพิ่มเติม'
          ? 0
          : r.currentStage !== 'erp_cleared'
            ? 1
            : 2;
      const diff = rank(a) - rank(b);
      if (diff !== 0) return diff;
      return (b.daysPending || 0) - (a.daysPending || 0);
    });
  }, [ownerRequests, requestFilter, effectiveSearch]);

  const openCreateModalForProject = (projectId?: string) => {
    if (projectId) setSelectedProjectId(projectId);
    setIsCreateOpen(true);
  };

  const handleSubmitCreate = () => {
    if (!reason.trim()) return;
    const chosenProject =
      ownerAllProjects.find((p) => p.id === selectedProjectId) || ownerAllProjects[0];
    const newReq: BudgetRequestItem = {
      id: `REQ-2569-${String(requests.length + 15).padStart(3, '0')}`,
      projectCode: chosenProject?.code || 'PRJ-2569-SE01',
      projectTitle:
        chosenProject?.title || 'โครงการปรับปรุงห้องปฏิบัติการ AI & Software Architecture',
      deptCode: staffUnitCode || 'BSC-SE',
      deptName: staffUnitName || chosenProject?.dept || 'ป.ตรี หลักสูตรวิศวกรรมซอฟต์แวร์ (นานาชาติ)',
      requesterName: 'รศ.ดร. อนันต์ วรคุณากร',
      requesterContact: 'anan.w@cmu.ac.th · ภายใน 2612',
      requestType,
      amount: Number(amount.replace(/,/g, '')) || 0,
      reason: reason.trim(),
      currentStage: 'budget_review',
      statusBadge: 'รอตรวจงบประมาณ',
      needsActionFrom: 'budget_officer',
      daysPending: 0,
      updatedAt: 'เพิ่งส่งคำขอเมื่อสักครู่',
      sourceSystem: 'ระบบคำขอ CAMT Navigator · ส่งถึงเจ้าหน้าที่งบ',
      quarter: chosenProject?.quarter || (selectedQuarter === 'all' ? 'q3' : selectedQuarter),
      fund3D: chosenProject?.fund3D || '0201001',
      officerNote: 'ส่งคำขอเข้าคิวตรวจสอบของเจ้าหน้าที่งบประมาณแล้ว',
    };
    onCreateRequest(newReq);
    setIsCreateOpen(false);
    setReason('');
    setAmount('');
    setActiveSubTab('tracking');
  };

  const handleSendDirectMessage = () => {
    if (!supportMessage.trim()) return;
    onContactSupport(supportTarget, supportMessage.trim());
    setMessageLog((prev) => [
      {
        id: `msg-${Date.now()}`,
        recipient: supportTarget,
        message: supportMessage.trim(),
        time: 'เมื่อสักครู่',
      },
      ...prev,
    ]);
    setSupportMessage('');
  };

  const hasActiveFilter = statusFilter !== 'all' || localSearch.trim() !== '';

  return (
    <div className="space-y-6">
      {/* Sticky Top Role Banner & Sub-navigation */}
      <section className="sticky top-16 z-30 bg-[#f7f9ff]/95 backdrop-blur-md py-3 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 border-b border-[#ddc1b2]/40 shadow-xs space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl lg:text-3xl font-extrabold text-[#181c20] tracking-tight">
              โครงการและคำขอของฉัน
            </h1>
            {staffUnitName && (
              <p className="mt-1 text-xs font-semibold text-[#994700]">
                {staffUnitGroupLabel} · หน่วยงานของเจ้าหน้าที่: {staffUnitName}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {staffUnitCode ? (
              <select
                aria-label="หน่วยงานของเจ้าหน้าที่"
                value={staffUnitCode}
                onChange={(event) => onChangeStaffUnit?.(event.target.value)}
                className="w-full sm:w-auto min-w-[250px] rounded-xl border border-[#ddc1b2]/60 bg-white px-3 py-1.5 text-xs font-bold text-[#994700]"
              >
                {Array.from(new Set(OFFICER_UNIT_ASSIGNMENTS.map((unit) => unit.groupLabel))).map((groupLabel) => (
                  <optgroup key={groupLabel} label={groupLabel}>
                    {OFFICER_UNIT_ASSIGNMENTS.filter((unit) => unit.groupLabel === groupLabel).map((unit) => (
                      <option key={unit.code} value={unit.code}>
                        {unit.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            ) : (
              <select
                id="owner-strategic-group"
                aria-label="กลุ่มยุทธศาสตร์"
                value={selectedStrategicGroup}
                onChange={(event) => setSelectedStrategicGroup(event.target.value)}
                className="w-full sm:w-auto min-w-[220px] rounded-xl border border-[#ddc1b2]/60 bg-white px-3 py-1.5 text-xs font-bold text-[#181c20]"
              >
                {INITIAL_CATEGORIES.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.code}: {group.title}
                  </option>
                ))}
              </select>
            )}

            {/* Quarter Selector */}
            <div className="inline-flex p-1 bg-[#ebeef3] rounded-xl shadow-xs text-xs font-bold overflow-x-auto max-w-full">
              {(['all', 'q1', 'q2', 'q3', 'q4'] as const).map((q) => {
                const label =
                  q === 'all'
                    ? 'ทั้งหมด'
                    : q === 'q1'
                      ? 'Q1'
                      : q === 'q2'
                        ? 'Q2'
                        : q === 'q3'
                          ? 'Q3'
                          : 'Q4';
                const isActive = selectedQuarter === q;
                return (
                  <button
                    key={q}
                    onClick={() => onChangeQuarter(q)}
                    className={`px-2.5 sm:px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center whitespace-nowrap gap-1 ${
                      isActive
                        ? 'bg-white text-[#994700] font-extrabold shadow-xs'
                        : 'text-[#564337] hover:text-[#181c20]'
                    }`}
                  >
                    <span>{label}</span>
                    {isActive && <span className="w-1.5 h-1.5 rounded-full bg-[#e87722]"></span>}
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => openCreateModalForProject()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#e87722] hover:bg-[#994700] px-4 py-2 text-xs font-extrabold text-white shadow-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[17px]">post_add</span>
              ยื่นคำขอใหม่
            </button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          {[
            {
              id: 'projects' as const,
              label: '1. งบโครงการของฉัน',
              icon: 'folder_open',
              badge: `${filteredProjects.length} โครงการ`,
            },
            {
              id: 'tracking' as const,
              label: '2. ติดตามคำขอ',
              icon: 'timeline',
              badge:
                actionNeededRequests.length > 0
                  ? `${actionNeededRequests.length} ต้องแนบเพิ่ม`
                  : `${ownerRequests.length} คำขอ`,
              highlight: actionNeededRequests.length > 0,
            },
          ].map((tab) => {
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveSubTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'bg-[#e87722] text-white shadow-sm'
                    : 'bg-white text-[#564337] border border-[#ddc1b2]/40 hover:bg-[#ebeef3]'
                }`}
              >
                <span className="material-symbols-outlined text-[17px]">{tab.icon}</span>
                <span>{tab.label}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    active
                      ? 'bg-white/25 text-white'
                      : tab.highlight
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-[#ebeef3] text-[#564337]'
                  }`}
                >
                  {tab.badge}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Urgent Action Alert Banner if Team Nammon requested additional docs */}
      {actionNeededRequests.length > 0 && (
        <section className="rounded-2xl border border-amber-300 bg-amber-50/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined text-amber-700 text-[22px] mt-0.5">
              notification_important
            </span>
            <div>
              <p className="text-sm font-extrabold text-amber-950">
                เจ้าหน้าที่งบขอเอกสารเพิ่มเติม {actionNeededRequests.length} รายการ (
                {actionNeededRequests.map((r) => r.id).join(', ')})
              </p>
              <p className="text-xs text-amber-900 mt-0.5">
                {actionNeededRequests[0].officerNote}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setActiveSubTab('tracking');
              setRequestFilter('action_needed');
              setReplyTargetId(actionNeededRequests[0].id);
            }}
            className="self-start sm:self-center px-3.5 py-2 rounded-xl bg-[#e87722] hover:bg-[#994700] text-white text-xs font-bold cursor-pointer shrink-0"
          >
            แนบข้อมูลส่งกลับตอนนี้
          </button>
        </section>
      )}

      {/* Asymmetric Budget Spotlight: Hero Available Balance >> Actual Spent >> Subordinate Allocated & PO */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-4 items-stretch">
        {/* TIER 1 HERO (5 Cols): Net Available to Spend */}
        <div className="xl:col-span-5 bg-gradient-to-br from-[#fff5eb] via-white to-white rounded-2xl p-5 border-2 border-[#e87722]/70 border-l-4 border-l-[#e87722] shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-[#994700]">
              <span className="text-base font-extrabold">คงเหลือใช้ได้จริง</span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#e87722] text-white text-[10.5px] font-bold">
                สุทธิ
              </span>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-[#e87722] mt-2 tabular-nums">
              {formatMoney(budget.available)}
            </p>
            <p className="text-xs text-[#564337] mt-1">
              หักเบิกจ่ายจริงและยอดผูกพัน PO เรียบร้อยแล้ว ({formatCount(filteredProjects.length, 'โครงการ')})
            </p>
          </div>
        </div>

        {/* TIER 2 (3 Cols): Actual Disbursement Pace */}
        <div className="xl:col-span-3 bg-white rounded-2xl p-5 border border-[#366847]/45 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 text-[#1d5031]">
              <span className="text-base font-extrabold">เบิกจ่ายจริง (เกณฑ์ 70.00%)</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums shrink-0 ${
                  budget.spentPct >= 70
                    ? 'bg-[#eef6f0] text-[#1d5031]'
                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                {formatPercent(budget.spentPct)}
              </span>
            </div>
            <p className="text-xl font-black text-[#1d5031] mt-2 tabular-nums">
              {formatMoney(budget.spent)}
            </p>
            <div className="w-full bg-[#ebeef3] rounded-full h-2 overflow-hidden mt-2">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#1d5031] to-[#3fa64d]"
                style={{ width: `${Math.min(100, budget.spentPct)}%` }}
              />
            </div>
          </div>
        </div>

        {/* TIER 3 (4 Cols Split): Allocated & Encumbered PO */}
        <div className="xl:col-span-4 grid grid-cols-2 gap-3">
          <div className="bg-[#f8fafc] rounded-2xl p-4 border border-slate-200 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-1 text-[#79564b]">
                <span className="text-base font-extrabold">งบจัดสรร</span>
                <span className="material-symbols-outlined text-[18px] text-[#e87722] shrink-0">
                  account_balance_wallet
                </span>
              </div>
              <p className="text-base sm:text-lg font-black text-[#181c20] mt-2 tabular-nums">
                {formatMoney(budget.allocated)}
              </p>
            </div>
          </div>

          <div className="bg-[#fff9f5] rounded-2xl p-4 border border-[#ddc1b2]/50 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-1 text-[#994700]">
                <span className="text-base font-extrabold">ผูกพัน PO รอตรวจรับ</span>
                <span className="material-symbols-outlined text-[18px] text-[#994700] shrink-0">receipt_long</span>
              </div>
              <p className="text-base sm:text-lg font-black text-[#994700] mt-2 tabular-nums">
                {formatMoney(budget.encumbered)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== TAB 1: MY PROJECTS & COMPARISON ==================== */}
      {activeSubTab === 'projects' && (
        <section className="bg-white rounded-2xl p-5 sm:p-6 border border-[#ddc1b2]/40 shadow-xs space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-[#ebeef3]">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#181c20] flex items-center gap-2">
                <span className="material-symbols-outlined text-[#e87722]">analytics</span>
                เปรียบเทียบการใช้จ่ายรายโครงการ
              </h2>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-bold flex-wrap">
              <span className="flex items-center gap-1.5 text-[#1d5031]">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#366847]"></span> เบิกจ่ายจริง
              </span>
              <span className="flex items-center gap-1.5 text-[#994700]">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#e87722]"></span> ผูกพัน PO
              </span>
              <span className="flex items-center gap-1.5 text-[#564337]">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#e5e8ee]"></span> คงเหลือใช้ได้
              </span>
            </div>
          </div>

          {/* Filter Strip */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 bg-[#f7f9ff] p-3 rounded-xl border border-[#ddc1b2]/30">
            <div className="relative flex-1">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#79564b] text-[18px]">
                search
              </span>
              <input
                type="text"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="ค้นหารหัสโครงการ, ชื่อโครงการ, รหัส 3D..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-white border border-[#ddc1b2]/50 text-xs text-[#181c20] focus:outline-none focus:border-[#e87722]"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { id: 'all' as const, label: 'ทั้งหมด' },
                { id: 'overdue' as const, label: 'เร่งเบิก' },
                { id: 'on_track' as const, label: 'ตามแผน' },
                { id: 'closed' as const, label: 'ปิดโครงการ' },
              ].map((st) => (
                <button
                  key={st.id}
                  onClick={() => setStatusFilter(st.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    statusFilter === st.id
                      ? 'bg-[#e87722] text-white'
                      : 'bg-white border border-[#ddc1b2]/50 text-[#564337] hover:bg-[#ebeef3]'
                  }`}
                >
                  {st.label}
                </button>
              ))}
              {hasActiveFilter && (
                <button
                  onClick={() => {
                    setStatusFilter('all');
                    setLocalSearch('');
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-[#994700] hover:underline cursor-pointer"
                >
                  ล้างตัวกรอง
                </button>
              )}
            </div>
          </div>

          {/* Project Cards */}
          {filteredProjects.length === 0 ? (
            selectedQuarter === 'q4' ? (
              <div className="py-12 px-6 text-center bg-[#f7f9ff] rounded-2xl border border-dashed border-[#ddc1b2] space-y-2">
                <span className="w-11 h-11 rounded-2xl bg-[#ebeef3] text-[#79564b] inline-flex items-center justify-center">
                  <span className="material-symbols-outlined text-[24px]">event_upcoming</span>
                </span>
                <p className="text-sm font-extrabold text-[#181c20]">
                  ยังไม่ถึงช่วงเวลาดำเนินงานของไตรมาส 4 (ก.ค. – ก.ย. 2569)
                </p>
                <p className="text-xs text-[#79564b]">
                  ปัจจุบันอยู่ในไตรมาส 3 จึงยังไม่มีโครงการหรือ Process การเบิกจ่ายในไตรมาส 4
                </p>
              </div>
            ) : (
              <div className="py-12 text-center bg-[#f7f9ff] rounded-xl text-xs text-[#79564b]">
                ไม่พบโครงการที่ตรงกับเงื่อนไขในไตรมาสที่เลือก
              </div>
            )
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 items-stretch gap-4">
              {filteredProjects.map(({ prj, encumbered, available, isClosed, isOverdue }) => {
                const spentPct = prj.allocated > 0 ? (prj.spent / prj.allocated) * 100 : 0;
                const encPct = prj.allocated > 0 ? (encumbered / prj.allocated) * 100 : 0;

                return (
                  <div
                    key={prj.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenProjectModal(prj)}
                    onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpenProjectModal(prj); } }}
                    className={`h-full min-w-0 p-4 rounded-2xl border flex flex-col gap-3 transition-all cursor-pointer hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#e87722] ${
                      isClosed
                        ? 'border-[#366847]/30 bg-[#eef6f0]/30'
                        : isOverdue
                          ? 'border-red-200 bg-red-50/20'
                          : 'border-[#ddc1b2]/40 bg-[#f7f9ff]/50'
                    }`}
                  >
                    <div className="min-w-0 space-y-2.5">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-[11px] font-extrabold px-2 py-0.5 rounded bg-[#ffdbc8] text-[#743400]">
                            {prj.code}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-[#ddc1b2]/40 text-[#564337] uppercase">
                            ไตรมาส {prj.quarter.slice(1)} ({prj.periodLabel})
                          </span>
                        </div>
                        {isClosed ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#eef6f0] text-[#1d5031] text-[11px] font-bold border border-[#366847]/30">
                            ปิดโครงการแล้ว
                          </span>
                        ) : isOverdue ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-red-50 text-red-700 text-[11px] font-bold border border-red-200">
                            เบิกจ่ายช้ากว่าแผน
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-800 text-[11px] font-bold border border-sky-200">
                            ดำเนินการตามแผน
                          </span>
                        )}
                      </div>

                      <div>
                        <h3 className="text-sm font-extrabold text-[#181c20] leading-snug break-words">
                          {prj.title}
                        </h3>
                        <p className="text-[11px] text-[#79564b] mt-0.5">
                          {prj.dept} · {prj.fund3D ? `Fund3D: ${prj.fund3D}` : 'ที่มา: CMU ERP (FM/GL)'}
                        </p>
                      </div>

                      {/* Stacked Progress Bar */}
                      <div className="space-y-1.5 pt-1">
                        <div className="w-full h-3 rounded-full bg-[#e5e8ee] overflow-hidden flex">
                          <div
                            className="h-full bg-[#366847]"
                            style={{ width: `${Math.min(100, spentPct)}%` }}
                          />
                          <div
                            className="h-full bg-[#e87722]"
                            style={{ width: `${Math.min(100 - spentPct, encPct)}%` }}
                          />
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] tabular-nums bg-white p-2.5 rounded-xl border border-[#ebeef3]">
                          <div>
                            <span className="text-[#79564b] block">ได้รับ</span>
                            <strong className="text-[#181c20]">{formatMoney(prj.allocated)}</strong>
                          </div>
                          <div>
                            <span className="text-[#79564b] block">จ่ายจริง</span>
                            <strong className="text-[#1d5031]">
                              {formatMoney(prj.spent)} ({formatPercent(spentPct)})
                            </strong>
                          </div>
                          <div>
                            <span className="text-[#79564b] block">ผูกพัน PO</span>
                            <strong className="text-[#994700]">{formatMoney(encumbered)}</strong>
                          </div>
                          <div>
                            <span className="text-[#79564b] block">เหลือใช้ได้</span>
                            <strong className="text-[#e87722]">{formatMoney(available)}</strong>
                          </div>
                        </div>
                      </div>
                    </div>

                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ==================== TAB 2: 5-STEP REQUEST TRACKING & PO STATUS ==================== */}
      {activeSubTab === 'tracking' && (
        <div className="space-y-6">
          <section className="bg-white rounded-2xl border border-[#ddc1b2]/40 shadow-xs overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-[#ebeef3] px-6 py-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#181c20] flex items-center gap-2">
                    <span className="material-symbols-outlined text-[#e87722]">timeline</span>
                    ติดตามสถานะคำขอของฉัน ({filteredRequests.length} รายการ)
                  </h2>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: `ทั้งหมด (${ownerRequests.length})` },
                  {
                    id: 'action_needed',
                    label: `ต้องแนบเพิ่ม (${actionNeededRequests.length})`,
                  },
                  {
                    id: 'in_progress',
                    label: `กำลังดำเนินการ (${
                      ownerRequests.filter(
                        (r) =>
                          r.currentStage !== 'erp_cleared' &&
                          r.statusBadge !== 'ขอเอกสารเพิ่มเติม'
                      ).length
                    })`,
                  },
                  {
                    id: 'completed',
                    label: `เข้า ERP แล้ว (${
                      ownerRequests.filter((r) => r.currentStage === 'erp_cleared').length
                    })`,
                  },
                ].map((chip) => (
                  <button
                    key={chip.id}
                    onClick={() => setRequestFilter(chip.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                      requestFilter === chip.id
                        ? 'bg-[#e87722] text-white'
                        : 'bg-[#f1f4f9] text-[#564337] hover:bg-[#ebeef3]'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredRequests.length === 0 ? (
              selectedQuarter === 'q4' ? (
                <div className="p-10 text-center bg-[#f7f9ff]/60 space-y-3">
                  <span className="w-12 h-12 rounded-2xl bg-[#ebeef3] text-[#79564b] inline-flex items-center justify-center">
                    <span className="material-symbols-outlined text-[26px]">event_upcoming</span>
                  </span>
                  <div className="space-y-1">
                    <p className="text-sm font-extrabold text-[#181c20]">
                      ยังไม่ถึงช่วงเวลาดำเนินงานของไตรมาส 4 (ก.ค. – ก.ย. 2569)
                    </p>
                    <p className="text-xs text-[#564337] max-w-md mx-auto">
                      ปัจจุบันอยู่ในไตรมาส 3 จึงยังไม่มีโครงการหรือขั้นตอนการดำเนินงาน (Process) ในไตรมาส 4
                    </p>
                  </div>
                  <div className="pt-1 flex items-center justify-center gap-2">
                    <button
                      onClick={() => onChangeQuarter('q3')}
                      className="px-3.5 py-2 rounded-xl bg-[#e87722] text-white text-xs font-bold hover:bg-[#994700] transition-colors cursor-pointer"
                    >
                      สลับไปดูไตรมาส 3 (ปัจจุบัน)
                    </button>
                    <button
                      onClick={() => onChangeQuarter('all')}
                      className="px-3.5 py-2 rounded-xl bg-white border border-[#ddc1b2]/60 text-[#564337] text-xs font-bold hover:bg-[#ebeef3] transition-colors cursor-pointer"
                    >
                      ดูทุกไตรมาส
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-10 text-center text-xs text-[#564337]">
                  ไม่พบรายการคำขอที่ตรงกับตัวกรองที่เลือกในไตรมาสนี้
                </div>
              )
            ) : (
            <div className="p-4 sm:p-5 space-y-3.5 bg-[#f7f9ff]/40">
              {filteredRequests.map((req) => {
                const stageMeta = WORKFLOW_STAGES.find((s) => s.id === req.currentStage);
                const needsOwnerReply = req.statusBadge === 'ขอเอกสารเพิ่มเติม';
                const isTimelineOpen = expandedTimelineId === req.id;

                return (
                  <div
                    key={req.id}
                    className={`rounded-2xl p-5 sm:p-6 space-y-3.5 transition-all ${
                      needsOwnerReply
                        ? 'bg-gradient-to-br from-[#fff5f5] via-[#fffafa] to-white border-2 border-[#dc2626]/55 ring-4 ring-[#fee2e2]/70 shadow-[0_0_24px_rgba(220,38,38,0.16)]'
                        : 'bg-white border border-[#ebeef3] shadow-2xs'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-extrabold text-[#181c20] bg-[#ebeef3] px-2 py-0.5 rounded">
                            {req.id}
                          </span>
                          <span className="text-[11px] font-bold text-[#743400] bg-[#ffdbc8] px-2 py-0.5 rounded-full">
                            {req.projectCode}
                          </span>
                          {req.quarter && (
                            <span className="text-[11px] font-bold text-slate-700 bg-slate-200 px-2 py-0.5 rounded-full">
                              ไตรมาส {req.quarter.slice(1)}
                            </span>
                          )}
                          {req.daysPending > 0 && req.currentStage !== 'erp_cleared' && (
                            <span className="text-[11px] font-bold text-[#79564b]">
                              · อยู่ในขั้นนี้ {req.daysPending} วัน
                            </span>
                          )}
                        </div>
                        <p className="text-sm sm:text-base font-extrabold text-[#181c20]">
                          {req.requestType} · {req.projectTitle}
                        </p>
                      </div>

                      <div className="text-left sm:text-right shrink-0">
                        <p className="text-xs text-[#79564b]">
                          ขั้นปัจจุบันอยู่ที่:{' '}
                          <strong className="text-[#994700]">{stageMeta?.ownerLabel}</strong>
                        </p>
                        <p className="mt-1 text-base font-black text-[#181c20] tabular-nums">
                          {req.amount ? formatMoney(req.amount) : 'ไม่ระบุวงเงิน'}
                        </p>
                        <p className="text-[10px] text-[#79564b] mt-0.5">อัปเดต: {req.updatedAt}</p>
                      </div>
                    </div>

                    {/* Minimalist 5-Segment Progress Bar (Default) + Expandable Circle Stepper Details */}
                    {(() => {
                      const activeIdx = WORKFLOW_STAGES.findIndex(
                        (s) => s.id === req.currentStage
                      );
                      const hasProblem = needsOwnerReply;
                      const isAllDone = req.currentStage === 'erp_cleared';

                      return (
                        <div className="space-y-3 pt-1">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            {/* Minimalist 5-Segment Pill Bar inline with buttons when collapsed */}
                            {!isTimelineOpen ? (
                              <div className="flex-1 max-w-2xl space-y-1.5">
                                <div className="grid grid-cols-5 gap-1.5">
                                  {WORKFLOW_STAGES.map((stage) => {
                                    const stageIdx = stage.step - 1;
                                    const isDone = isAllDone
                                      ? stageIdx <= activeIdx
                                      : stageIdx < activeIdx;
                                    const isCurrent = !isAllDone && stageIdx === activeIdx;

                                    const segColor = isDone
                                      ? 'bg-[#366847]'
                                      : isCurrent
                                        ? hasProblem
                                          ? 'bg-[#dc2626]'
                                          : 'bg-[#f59e0b]'
                                        : 'bg-[#f3eadf]';

                                    return (
                                      <div
                                        key={stage.id}
                                        className={`h-2 rounded-full transition-colors ${segColor}`}
                                        title={`${stage.step}. ${stage.shortLabel}`}
                                      />
                                    );
                                  })}
                                </div>
                                {hasProblem && (
                                  <p className="text-xs text-[#ba1a1a] font-semibold">
                                    {req.officerNote || 'กรุณาตรวจสอบและแนบเอกสารเพิ่มเติม'}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <div />
                            )}

                            <div className="flex items-center justify-end gap-2 shrink-0">
                              <button
                                onClick={() =>
                                  setExpandedTimelineId(isTimelineOpen ? null : req.id)
                                }
                                className="px-3 py-1.5 rounded-lg bg-[#ebeef3] hover:bg-[#e0e3e8] text-[#181c20] text-xs font-bold cursor-pointer"
                              >
                                {isTimelineOpen ? 'ซ่อนรายละเอียด' : 'ดูรายละเอียด'}
                              </button>
                              {needsOwnerReply && (
                                <button
                                  onClick={() => {
                                    setReplyTargetId(req.id);
                                    setReplyText('');
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-[#e87722] text-white text-xs font-bold hover:bg-[#994700] cursor-pointer"
                                >
                                  แนบข้อมูลส่งกลับ
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Expanded: 5-Node Connected Circle Stepper + Centered Reason under Active Step */}
                          {isTimelineOpen && (
                            <div className="bg-[#f8fafc] rounded-xl p-4 border border-[#ebeef3]">
                              <div className="grid grid-cols-5 items-start">
                                {WORKFLOW_STAGES.map((stage, idx) => {
                                  const stageIdx = stage.step - 1;
                                  const isDone = isAllDone
                                    ? stageIdx <= activeIdx
                                    : stageIdx < activeIdx;
                                  const isCurrent = !isAllDone && stageIdx === activeIdx;
                                  const showReasonHere = isAllDone
                                    ? idx === WORKFLOW_STAGES.length - 1
                                    : isCurrent;

                                  const circleClass = isDone
                                    ? 'bg-[#366847] border-[#366847] text-white'
                                    : isCurrent
                                      ? hasProblem
                                        ? 'bg-[#dc2626] border-[#dc2626] text-white ring-4 ring-[#fee2e2]'
                                        : 'bg-[#f59e0b] border-[#f59e0b] text-white ring-4 ring-[#fef3c7]'
                                      : 'bg-white border-[#cbd5e1] text-[#64748b]';

                                  const leftLineClass =
                                    idx === 0
                                      ? 'opacity-0'
                                      : isDone || isCurrent
                                        ? 'bg-[#366847]'
                                        : 'bg-[#e2e8f0]';

                                  const rightLineClass =
                                    idx === WORKFLOW_STAGES.length - 1
                                      ? 'opacity-0'
                                      : isDone
                                        ? 'bg-[#366847]'
                                        : 'bg-[#e2e8f0]';

                                  const labelClass = isDone
                                    ? 'text-[#1d5031] font-bold'
                                    : isCurrent
                                      ? hasProblem
                                        ? 'text-[#dc2626] font-extrabold'
                                        : 'text-amber-700 font-extrabold'
                                      : 'text-[#64748b] font-medium';

                                  return (
                                    <div key={stage.id} className="flex flex-col items-center text-center">
                                      <div className="w-full flex items-center">
                                        <div className={`h-[2px] flex-1 ${leftLineClass}`} />
                                        <div
                                          className={`w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-extrabold shrink-0 transition-all ${circleClass}`}
                                        >
                                          {isDone ? (
                                            <span className="material-symbols-outlined text-[15px] leading-none">
                                              check
                                            </span>
                                          ) : isCurrent && hasProblem ? (
                                            '!'
                                          ) : (
                                            stage.step
                                          )}
                                        </div>
                                        <div className={`h-[2px] flex-1 ${rightLineClass}`} />
                                      </div>
                                      <span className={`mt-1.5 text-[11px] leading-tight px-1 ${labelClass}`}>
                                        {stage.shortLabel}
                                      </span>

                                      {showReasonHere && (
                                        <div
                                          className={`mt-2.5 w-full max-w-[200px] rounded-xl px-2.5 py-2 text-[11px] leading-snug text-center border break-words ${
                                            hasProblem
                                              ? 'bg-[#fff5f5] border-[#fecaca] text-[#ba1a1a] font-semibold'
                                              : isAllDone
                                                ? 'bg-[#f4fbf6] border-[#bbf7d0] text-[#1d5031]'
                                                : 'bg-amber-50/80 border-amber-200 text-amber-950'
                                          }`}
                                        >
                                          {req.officerNote || 'กำลังดำเนินการตามขั้นตอน'}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Reply box for requested docs */}
                    {replyTargetId === req.id && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="พิมพ์รายละเอียดเอกสารที่แนบเพิ่มหรือชี้แจงเจ้าหน้าที่งบ..."
                          className="flex-1 px-3 py-2 rounded-lg bg-white border border-amber-300 text-xs focus:outline-none"
                        />
                        <button
                          onClick={() => {
                            if (!replyText.trim()) return;
                            onReplyToRequest(req.id, replyText.trim());
                            setReplyTargetId(null);
                          }}
                          className="px-3.5 py-2 rounded-lg bg-[#366847] text-white text-xs font-bold cursor-pointer"
                        >
                          ส่งกลับตรวจสอบ
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== TAB 3: CONTACT TEAM NAMMON & DEPARTMENTS ==================== */}
      {activeSubTab === 'contacts' && (
        <section className="bg-white rounded-2xl p-5 sm:p-6 border border-[#ddc1b2]/40 shadow-xs space-y-4">
          <div className="pb-3 border-b border-[#ebeef3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#181c20] flex items-center gap-2">
                <span className="material-symbols-outlined text-[#e87722]">support_agent</span>
                ติดต่อเจ้าหน้าที่ & หน่วยงานสนับสนุนของคณะ
              </h2>
              <p className="text-xs text-[#564337] mt-0.5">
                เลือกติดต่อตรงตามเรื่องที่ต้องการประสานงาน เพื่อให้คำขอและเอกสารเดินต่อได้เร็วที่สุด
              </p>
            </div>
            <button
              onClick={() => setIsContactModalOpen(true)}
              className="self-start sm:self-auto px-3.5 py-2 rounded-xl bg-[#eef6f0] hover:bg-[#dceee1] text-[#1d5031] border border-[#366847]/30 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
            >
              <span className="material-symbols-outlined text-[16px]">forum</span>
              ประวัติการติดต่อล่าสุด ({messageLog.length})
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {BUDGET_TEAM_CONTACTS.map((member) => (
              <div
                key={member.id}
                className={`rounded-2xl p-4 border flex flex-col justify-between space-y-3 ${
                  member.isLead
                    ? 'md:col-span-2 bg-[#FFF7F0] border-2 border-[#e87722]/70'
                    : 'bg-[#f7f9ff] border-[#ddc1b2]/40'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-extrabold text-[#994700] bg-white px-2.5 py-0.5 rounded-full border border-[#e87722]/30">
                      {member.role}
                    </span>
                    <span className="text-[10px] font-bold text-[#1d5031] bg-[#eef6f0] px-2 py-0.5 rounded-full">
                      {member.sla}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-[#181c20]">{member.name}</h3>
                  <p className="text-xs text-[#564337] leading-relaxed">{member.scope}</p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#ddc1b2]/30 text-xs">
                  <div className="space-y-1 text-[#181c20]">
                    <p className="font-bold">โทร. {member.phone}</p>
                    <p className="text-[11px] text-[#564337]">{member.channel}</p>
                  </div>
                  <div className="flex gap-2">
                    <a
                      href={`mailto:${member.email}`}
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#ddc1b2]/60 text-xs font-bold text-[#181c20] hover:bg-[#ebeef3]"
                    >
                      ส่งอีเมล
                    </a>
                    <button
                      onClick={() => {
                        setSupportTarget(member.name);
                        setIsContactModalOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#e87722] hover:bg-[#994700] text-white text-xs font-bold cursor-pointer"
                    >
                      ส่งข้อความด่วน
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Direct Message Composer & History Popup Modal */}
      {isContactModalOpen && (
        <div
          onClick={() => setIsContactModalOpen(false)}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#181c20]/60 backdrop-blur-xs p-4 animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-[#ddc1b2]/40 overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-[#ebeef3] px-6 py-4 bg-[#FFF7F0]">
              <div>
                <h2 className="text-base font-extrabold text-[#181c20] flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#366847]">forum</span>
                  ส่งข้อความสอบถามด่วน
                </h2>
                <p className="text-xs text-[#564337] mt-0.5">
                  ข้อความจะส่งเข้ากล่องประสานงานของเจ้าหน้าที่งบ / หน่วยงานที่เลือก
                </p>
              </div>
              <button
                onClick={() => setIsContactModalOpen(false)}
                className="rounded-lg p-1.5 text-[#564337] hover:bg-white cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="space-y-3">
                <label className="block text-xs font-bold text-[#564337]">
                  ผู้รับข้อความ
                  <select
                    value={supportTarget}
                    onChange={(e) => setSupportTarget(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#ddc1b2]/60 bg-white px-3 py-2 text-xs font-semibold text-[#181c20]"
                  >
                    {BUDGET_TEAM_CONTACTS.map((m) => (
                      <option key={m.id} value={m.name}>
                        {m.name}
                      </option>
                    ))}
                    <option value="หน่วยนโยบายและแผน (PLN-01)">หน่วยนโยบายและแผน (PLN-01)</option>
                  </select>
                </label>

                <label className="block text-xs font-bold text-[#564337]">
                  ข้อความ / รหัสคำขอที่ต้องการสอบถาม
                  <textarea
                    rows={3}
                    value={supportMessage}
                    onChange={(e) => setSupportMessage(e.target.value)}
                    placeholder="เช่น สอบถามสถานะ REQ-2569-014 หรือขอคำแนะนำการแนบใบเสนอราคา..."
                    className="mt-1.5 w-full resize-none rounded-xl border border-[#ddc1b2]/60 p-3 text-xs text-[#181c20] focus:outline-none focus:border-[#e87722]"
                  />
                </label>

                <button
                  disabled={!supportMessage.trim()}
                  onClick={handleSendDirectMessage}
                  className="w-full py-2.5 rounded-xl bg-[#e87722] hover:bg-[#994700] text-white text-xs font-extrabold cursor-pointer disabled:opacity-40 flex items-center justify-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[16px]">send</span>
                  ส่งข้อความประสานงาน
                </button>
              </div>

              <div className="pt-3 border-t border-[#ebeef3] space-y-2.5">
                <p className="text-xs font-bold text-[#79564b]">ประวัติการติดต่อล่าสุด</p>
                {messageLog.map((m) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-xl bg-[#f7f9ff] border border-[#ddc1b2]/30 space-y-1"
                  >
                    <div className="flex items-center justify-between text-[10px] text-[#79564b]">
                      <strong className="text-[#994700] truncate">{m.recipient}</strong>
                      <span className="shrink-0">{m.time}</span>
                    </div>
                    <p className="text-xs text-[#181c20]">{m.message}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create New Request Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#181c20]/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl border border-[#ddc1b2]/40 overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#ebeef3] px-6 py-4 bg-[#FFF7F0]">
              <div>
                <h2 className="font-extrabold text-[#181c20]">ส่งคำขอใหม่ถึงเจ้าหน้าที่งบประมาณ</h2>
                <p className="mt-0.5 text-xs text-[#564337]">
                  คำขอจะเข้าคิวตรวจสอบของเจ้าหน้าที่งบทันทีและแสดงความคืบหน้าทุกขั้น
                </p>
              </div>
              <button
                onClick={() => setIsCreateOpen(false)}
                className="rounded-lg p-1.5 text-[#564337] hover:bg-white cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="space-y-4 px-6 py-5">
              <label className="block text-xs font-bold text-[#564337]">
                เลือกโครงการ
                <select
                  value={selectedProjectId || ownerAllProjects[0]?.id || ''}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#ddc1b2]/60 bg-white px-3 py-2 text-xs font-semibold text-[#181c20]"
                >
                  {ownerAllProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-bold text-[#564337]">
                ประเภทคำขอ
                <select
                  value={requestType}
                  onChange={(e) =>
                    setRequestType(e.target.value as BudgetRequestItem['requestType'])
                  }
                  className="mt-1.5 w-full rounded-xl border border-[#ddc1b2]/60 bg-white px-3 py-2 text-xs font-semibold text-[#181c20]"
                >
                  <option value="ขอโอนเปลี่ยนแปลงงบประมาณ">ขอโอนเปลี่ยนแปลงงบประมาณ</option>
                  <option value="ขอเพิ่มงบประมาณ / งบกลาง">ขอเพิ่มงบประมาณ / งบกลาง</option>
                  <option value="ขยายระยะเวลาดำเนินงาน">ขยายระยะเวลาดำเนินงาน</option>
                  <option value="ขอเบิกจ่าย / ตรวจรับงวดงาน">ขอเบิกจ่าย / ตรวจรับงวดงาน</option>
                </select>
              </label>
              <label className="block text-xs font-bold text-[#564337]">
                วงเงินที่ขอ (บาท)
                <input
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  inputMode="numeric"
                  placeholder="เช่น 85000 (เว้นว่างได้กรณีขยายเวลา)"
                  className="mt-1.5 w-full rounded-xl border border-[#ddc1b2]/60 px-3 py-2 text-xs text-[#181c20]"
                />
              </label>
              <label className="block text-xs font-bold text-[#564337]">
                เหตุผลและความจำเป็น
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  placeholder="ระบุเหตุผล ผลกระทบ และเอกสารที่แนบมาด้วย..."
                  className="mt-1.5 w-full resize-none rounded-xl border border-[#ddc1b2]/60 px-3 py-2 text-xs text-[#181c20]"
                />
              </label>
              <p className="text-[11px] text-[#79564b]">แหล่งข้อมูลงบ: CMU ERP · ซิงก์ล่าสุด {syncTime}</p>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#ebeef3] px-6 py-4 bg-[#f7f9ff]">
              <button
                onClick={() => setIsCreateOpen(false)}
                className="rounded-xl px-4 py-2 text-xs font-bold text-[#564337] hover:bg-[#ebeef3] cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                disabled={!reason.trim()}
                onClick={handleSubmitCreate}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#e87722] hover:bg-[#994700] px-4 py-2 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">send</span>
                ส่งให้เจ้าหน้าที่งบตรวจสอบ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
