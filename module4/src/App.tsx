import { useState } from 'react';
import {
  FACULTY_TOTAL_BUDGET,
  INITIAL_CENTRAL_RESERVE,
} from './data/moduleBridge';
import { Sidebar, NavTab } from './components/Sidebar';
import { Header } from './components/Header';
import { OverviewScreen } from './components/OverviewScreen';
import { ExecutiveRequestsScreen } from './components/ExecutiveRequestsScreen';
import { AllocationScreen } from './components/AllocationScreen';
import { DisbursementScreen } from './components/DisbursementScreen';
import { ReportsScreen } from './components/ReportsScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { BudgetOfficerScreen } from './components/BudgetOfficerScreen';
import { ProjectOwnerScreen } from './components/ProjectOwnerScreen';
import { ViceDeanDashboard, UnitHeadDashboard } from './components/RoleDashboards';
import { PresentationOverlay } from './components/PresentationOverlay';
import { formatMoney } from './utils/formatters';
import { ProjectDetailModal } from './components/ProjectDetailModal';
import { BudgetReductionModal } from './components/BudgetReductionModal';
import { CloseProjectModal } from './components/CloseProjectModal';
import { PlanEditModal } from './components/PlanEditModal';
import { DocumentExportPreviewModal, ExportDocumentType } from './components/DocumentExportPreviewModal';
import { ToastContainer } from './components/Toast';
import {
  DEFAULT_OFFICER_UNIT_CODE,
  getOfficerProjects,
  getOfficerUnitAssignment,
  getUnitHeadProjects,
  getUnitHeadWorkgroup,
} from './data/unitHeadScope';
import {
  INITIAL_CATEGORIES,
  INITIAL_DEPARTMENTS,
  INITIAL_PROJECTS,
  INITIAL_COMMITMENTS,
  CommitmentItem,
  ProjectItem,
  DepartmentSummary,
  QuarterType,
} from './data/mockData';
import {
  BudgetRequestItem,
  INITIAL_BUDGET_REQUESTS,
  isProjectOwnedByCurrentOwner,
  ROLE_PROFILES,
  UserRole,
} from './data/roleData';

interface ToastItem {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  title: string;
  description: string;
}

export default function App() {
  const [currentRole, setCurrentRole] = useState<UserRole>('executive');
  const [currentTab, setCurrentTab] = useState<NavTab>('overview');
  const [isPresentationMode, setIsPresentationMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [syncTime, setSyncTime] = useState('5 นาทีที่แล้ว');

  // Sidebar collapsible state for full-screen reading
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Quarter selection state (All, Q1, Q2, Q3, Q4)
  const [selectedQuarter, setSelectedQuarter] = useState<QuarterType>('q3');
  const [viceDeanPortfolioId, setViceDeanPortfolioId] = useState<'academic_curriculum' | 'admin_strategy' | 'research_inter'>('academic_curriculum');
  const [viceDeanUnitFilter, setViceDeanUnitFilter] = useState<string>('all');

  // Interactive Live Data State
  const [projects, setProjects] = useState<ProjectItem[]>(INITIAL_PROJECTS);
  const [unitHeadGroupId, setUnitHeadGroupId] = useState('general');
  const [departments, setDepartments] = useState<DepartmentSummary[]>(INITIAL_DEPARTMENTS);
  const [commitments, setCommitments] = useState<CommitmentItem[]>(INITIAL_COMMITMENTS);
  const [requests, setRequests] = useState<BudgetRequestItem[]>(INITIAL_BUDGET_REQUESTS);
  const [centralReserve, setCentralReserve] = useState<number>(INITIAL_CENTRAL_RESERVE);
  const [, setPendingApproved] = useState<boolean>(false);

  // Project staff users are locked to the sub-unit assigned to their account.
  const [projectOwnerUnitCode, setProjectOwnerUnitCode] = useState(DEFAULT_OFFICER_UNIT_CODE);
  const projectOwnerUnit = getOfficerUnitAssignment(projectOwnerUnitCode);
  const projectOwnerProjects = getOfficerProjects(projects, projectOwnerUnitCode);
  const projectOwnerRequests = requests.filter((request) => request.deptCode === projectOwnerUnitCode);
  const projectOwnerCommitments = commitments.filter((commitment) =>
    projectOwnerProjects.some(
      (project) => commitment.title.includes(project.code) || commitment.title.includes(project.title)
    )
  );

  // Modals state
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);

  const [isReduceModalOpen, setIsReduceModalOpen] = useState(false);
  const [projectToReduce, setProjectToReduce] = useState<ProjectItem | null>(null);

  const [isCloseModalOpen, setIsCloseModalOpen] = useState(false);
  const [projectToClose, setProjectToClose] = useState<ProjectItem | null>(null);

  const [isPlanEditOpen, setIsPlanEditOpen] = useState(false);

  // Universal Document Export Preview Modal state
  const [isDocExportPreviewOpen, setIsDocExportPreviewOpen] = useState(false);
  const [exportDocType, setExportDocType] = useState<ExportDocumentType>('overview');
  const [singleProjectForExport, setSingleProjectForExport] = useState<ProjectItem | null>(null);
  const [customProjectsForExport, setCustomProjectsForExport] = useState<ProjectItem[] | null>(null);

  // Toast Notifications state
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const addToast = (type: ToastItem['type'], title: string, description: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, title, description }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Switch active user role
  const handleChangeRole = (role: UserRole) => {
    setCurrentRole(role);
    const defaultTabByRole: Record<UserRole, NavTab> = {
      executive: 'overview',
      vice_dean: 'vice_dean_portfolio',
      unit_head: 'unit_dashboard',
      budget_officer: 'budget_officer',
      project_owner: 'project_owner',
    };
    setCurrentTab(defaultTabByRole[role]);
    const profile = ROLE_PROFILES[role];
    addToast('info', `สลับบทบาท: ${profile.label}`, profile.description);
  };

  // Sync refresh
  const handleRefreshSync = () => {
    setSyncTime('เพิ่งอัปเดตเมื่อสักครู่');
    addToast('info', 'ปรับปรุงข้อมูล CMU ERP สำเร็จ', 'ระบบเชื่อมโยงยอดเงินและสถานะล่าสุดจากฐานข้อมูลแล้ว');
  };

  // Trigger preview for specific document types
  const handleTriggerExportPreview = (
    docType: ExportDocumentType,
    project?: ProjectItem,
    customProjects?: ProjectItem[]
  ) => {
    setExportDocType(docType);
    setSingleProjectForExport(project || null);
    setCustomProjectsForExport(customProjects || null);
    setIsDocExportPreviewOpen(true);
  };

  // Detail Modal Open
  const handleOpenDetailModal = (prj?: ProjectItem) => {
    setSelectedProject(prj || projects[0]);
    setIsDetailModalOpen(true);
  };

  // Reduction Modal Open
  const handleOpenReduceModal = (prj: ProjectItem) => {
    setProjectToReduce(prj);
    setIsReduceModalOpen(true);
  };

  // Handle Budget Reduction Confirm (Synced across projects, requests, departments, and centralReserve)
  const handleConfirmReduce = (projectId: string, reduceAmount: number, reason: string) => {
    const targetProject = projects.find((p) => p.id === projectId);

    setProjects((prev) =>
      prev.map((p) => {
        if (p.id === projectId) {
          const newAllocated = Math.max(p.spent, p.allocated - reduceAmount);
          const newPct = newAllocated > 0 ? Number(((p.spent / newAllocated) * 100).toFixed(2)) : 100;
          const isNowClosed = p.spent >= newAllocated;
          return {
            ...p,
            allocated: newAllocated,
            status: isNowClosed ? 'approved' : p.status,
            completionPct: Math.min(100, newPct),
            refundAmount: (p.refundAmount || 0) + reduceAmount,
            refundConfirmedBy: 'เจ้าหน้าที่งบประมาณ (งานแผนและงบ)',
            refundConfirmedAt: 'วันนี้',
          };
        }
        return p;
      })
    );

    if (targetProject) {
      const deptCodeMatch = targetProject.dept.match(/\(([^)]+)\)/);
      const deptCode = deptCodeMatch ? deptCodeMatch[1] : '';
      if (deptCode) {
        setDepartments((prev) =>
          prev.map((d) =>
            d.code === deptCode ? { ...d, amount: Math.max(d.spent, d.amount - reduceAmount) } : d
          )
        );
      }

      setRequests((prev) =>
        prev.map((r) =>
          r.projectCode === targetProject.code
            ? {
                ...r,
                updatedAt: 'เพิ่งปรับลดกรอบงบเมื่อสักครู่',
                officerNote: `ปรับลดงบ ${formatMoney(reduceAmount)} คืนกองทุนสำรองส่วนกลาง (${reason})`,
              }
            : r
        )
      );
    }

    setCentralReserve((prev) => prev + reduceAmount);

    addToast(
      'warning',
      'ปรับลดงบประมาณสำเร็จ',
      `ปรับลดยอดเงิน ${formatMoney(reduceAmount)} คืนกองทุนสำรองส่วนกลาง (${reason})`
    );
  };

  // Close Project Modal Open
  const handleOpenCloseModal = (prj: ProjectItem) => {
    setProjectToClose(prj);
    setIsCloseModalOpen(true);
  };

  // Handle Close Project Confirm (Synced across projects, requests, departments, and centralReserve)
  const handleConfirmCloseProject = () => {
    if (!projectToClose) return;
    const refund = Math.max(0, projectToClose.allocated - projectToClose.spent);

    setProjects((prev) =>
      prev.map((p) => {
        if (p.id === projectToClose.id) {
          return {
            ...p,
            status: 'approved',
            allocated: p.spent,
            completionPct: 100,
            refundAmount: (p.refundAmount || 0) + refund,
            refundConfirmedBy: 'เจ้าหน้าที่งบประมาณ (งานแผนและงบ)',
            refundConfirmedAt: 'วันนี้',
          };
        }
        return p;
      })
    );

    setRequests((prev) =>
      prev.map((r) =>
        r.projectCode === projectToClose.code
          ? {
              ...r,
              currentStage: 'erp_cleared',
              statusBadge: 'บันทึก CMU ERP สำเร็จ',
              needsActionFrom: 'project_owner',
              daysPending: 0,
              updatedAt: 'เพิ่งปิดโครงการเมื่อสักครู่',
              officerNote: `ปิดโครงการสมบูรณ์และโอนคืนงบคงเหลือ ${formatMoney(refund)} สู่คลังกลาง`,
            }
          : r
      )
    );

    if (refund > 0) {
      setCentralReserve((prev) => prev + refund);
      const deptCodeMatch = projectToClose.dept.match(/\(([^)]+)\)/);
      const deptCode = deptCodeMatch ? deptCodeMatch[1] : '';
      if (deptCode) {
        setDepartments((prev) =>
          prev.map((d) =>
            d.code === deptCode ? { ...d, amount: Math.max(d.spent, d.amount - refund) } : d
          )
        );
      }
    }

    setIsCloseModalOpen(false);
    addToast(
      'success',
      'ปิดโครงการสมบูรณ์',
      `ปิดโครงการ "${projectToClose.title}" และโอนคืนเงินเหลือ ${formatMoney(refund)} สู่คลังกลาง`
    );
  };

  // Dynamic Pending PO & Role Queue counts (Single Source of Truth)
  const pendingCommitmentsCount = commitments.filter((c) => !c.status.includes('อนุมัติ')).length;
  const officerQueueCount =
    requests.filter((r) => r.needsActionFrom === 'budget_officer' && r.currentStage !== 'erp_cleared').length +
    pendingCommitmentsCount;
  const ownerActionCount = projectOwnerRequests.filter(
    (r) => r.statusBadge === 'ขอเอกสารเพิ่มเติม'
  ).length;

  // Handle individual PO approval
  const handleApprovePO = (poNo: string) => {
    setCommitments((prev) =>
      prev.map((c) =>
        c.no === poNo ? { ...c, status: 'อนุมัติเบิกจ่ายเรียบร้อย (ERP Cleared)' } : c
      )
    );
    addToast('success', 'อนุมัติเบิกจ่ายสำเร็จ', `ตรวจรับและอนุมัติใบสั่งซื้อ ${poNo} เรียบร้อย`);
  };

  // Handle bulk PO approval
  const handleBulkApprovePO = () => {
    setCommitments((prev) =>
      prev.map((c) => ({ ...c, status: 'อนุมัติเบิกจ่ายเรียบร้อย (ERP Cleared)' }))
    );
    setPendingApproved(true);
    addToast('success', 'อนุมัติเบิกจ่ายทั้งหมดสำเร็จ', 'อนุมัติรายการค้างทั้งหมดผ่านระบบ ERP เรียบร้อยแล้ว');
  };

  // Toggle approve all pending items (Syncs across Overview and Disbursement)
  const handleToggleApprovePending = () => {
    const isCurrentlyAllApproved = commitments.every((c) => c.status.includes('อนุมัติ'));
    if (!isCurrentlyAllApproved) {
      setCommitments((prev) =>
        prev.map((c) => ({ ...c, status: 'อนุมัติเบิกจ่ายเรียบร้อย (ERP Cleared)' }))
      );
      setPendingApproved(true);
      addToast('success', 'อนุมัติรายการค้างสำเร็จ', 'ลงนามรับรองใบเบิกจ่ายและเอกสารผูกพันงบทั้งหมดในไตรมาส 3 เรียบร้อย');
    } else {
      setCommitments(INITIAL_COMMITMENTS);
      setPendingApproved(false);
      addToast('info', 'ยกเลิกการอนุมัติ', 'ย้อนสถานะรายการกลับสู่รอการตรวจสอบ');
    }
  };

  // Shared request workflow handlers (Single Source of Truth synced across Executive, BudgetOfficer, and ProjectOwner)
  const handleUpdateRequest = (
    requestId: string,
    updates: Partial<BudgetRequestItem>,
    toastTitle: string,
    toastDesc: string
  ) => {
    const targetReq = requests.find((r) => r.id === requestId);
    setRequests((prev) => prev.map((r) => (r.id === requestId ? { ...r, ...updates } : r)));

    if (targetReq && updates.currentStage) {
      if (updates.currentStage === 'erp_cleared') {
        setProjects((prev) =>
          prev.map((p) => {
            if (p.code === targetReq.projectCode) {
              const addedSpent =
                targetReq.requestType === 'ขอเบิกจ่าย / ตรวจรับงวดงาน' && targetReq.amount > 0
                  ? Math.min(p.allocated, p.spent + targetReq.amount)
                  : p.allocated;
              return {
                ...p,
                spent: addedSpent,
                status: 'approved',
                completionPct: 100,
              };
            }
            return p;
          })
        );
      } else {
        setProjects((prev) =>
          prev.map((p) =>
            p.code === targetReq.projectCode ? { ...p, status: 'active' } : p
          )
        );
      }
    }

    addToast('success', toastTitle, toastDesc);
  };

  const handleCreateRequest = (newReq: BudgetRequestItem) => {
    setRequests((prev) => [newReq, ...prev]);
    setProjects((prev) =>
      prev.map((p) =>
        p.code === newReq.projectCode ? { ...p, status: 'active' } : p
      )
    );
    addToast(
      'success',
      `ส่งคำขอ ${newReq.id} สำเร็จ`,
      'คำขอถูกส่งเข้าคิวตรวจสอบของเจ้าหน้าที่งบและซิงก์ไปยังผู้บริหารเรียบร้อย'
    );
  };

  const handleReplyToRequest = (requestId: string, note: string) => {
    setRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? {
              ...r,
              statusBadge: 'รอตรวจงบประมาณ',
              needsActionFrom: 'budget_officer',
              updatedAt: 'เพิ่งส่งเอกสารเพิ่มเมื่อสักครู่',
              officerNote: `เจ้าของโครงการชี้แจงเพิ่มเติม: "${note}"`,
            }
          : r
      )
    );
    addToast('success', 'ส่งข้อมูลเพิ่มเติมเรียบร้อย', `ส่งข้อมูลประกอบคำขอ ${requestId} กลับให้เจ้าหน้าที่งบตรวจสอบแล้ว`);
  };

  const handleSendFollowUp = (deptName: string, coordinator: string, _message: string) => {
    addToast('info', 'ส่งบันทึกติดตามสำเร็จ', `ส่งแจ้งเตือนไปยัง ${coordinator} (${deptName}) เรียบร้อย`);
  };

  // Save Plan Modification
  const handleSavePlanEdit = (updatedDepts: DepartmentSummary[]) => {
    setDepartments(updatedDepts);
    const newTotalDept = updatedDepts.reduce((s, d) => s + d.amount, 0);
    setCentralReserve(FACULTY_TOTAL_BUDGET - newTotalDept);
    addToast('success', 'บันทึกการปรับแก้แผนงบประมาณ', 'บันทึกกรอบจัดสรรใหม่ให้ส่วนงานเรียบร้อย');
  };

  // Total sums (Aligned with Module 3 TOTAL_BUDGET = 10,000,000)
  const totalAllocated = FACULTY_TOTAL_BUDGET;
  const totalSpent = projects.reduce((acc, p) => acc + p.spent, 0);
  const unitHeadProjects = getUnitHeadProjects(projects, unitHeadGroupId);
  const unitHeadGroup = getUnitHeadWorkgroup(unitHeadGroupId);
  const unitHeadAllocated = unitHeadProjects.reduce((sum, project) => sum + project.allocated, 0);
  const unitHeadSpent = unitHeadProjects.reduce((sum, project) => sum + project.spent, 0);

  // Projects filtered by current quarter
  const exportProjects =
    selectedQuarter === 'all' ? projects : projects.filter((p) => p.quarter === selectedQuarter);

  const quarterLabels: Record<QuarterType, string> = {
    all: 'ทุกไตรมาส (ปีงบประมาณ 2569)',
    q1: 'ไตรมาส 1 (ต.ค. - ธ.ค. 2568)',
    q2: 'ไตรมาส 2 (ม.ค. - มี.ค. 2569)',
    q3: 'ไตรมาส 3 (เม.ย. - มิ.ย. 2569)',
    q4: 'ไตรมาส 4 (ก.ค. - ก.ย. 2569)',
  };

  return (
    <div className="min-h-screen flex bg-[#f7f9ff] text-[#181c20] w-full">
      {/* Collapsible Sidebar Navigation (Hidden in Presentation Mode) */}
      {!isPresentationMode && (
        <Sidebar
          currentTab={currentTab}
          onSelectTab={(tab) => setCurrentTab(tab)}
          currentRole={currentRole}
          onChangeRole={handleChangeRole}
          pendingCount={pendingCommitmentsCount}
          officerQueueCount={officerQueueCount}
          ownerActionCount={ownerActionCount}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        />
      )}

      {/* Main Content Area - shifts dynamically with sidebar width */}
      <div
        className={`flex-1 min-w-0 w-full transition-all duration-300 ease-in-out ${
          isPresentationMode ? 'pl-0' : isSidebarCollapsed ? 'pl-20' : 'pl-56'
        }`}
      >
        {!isPresentationMode && (
          <Header
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            syncTime={syncTime}
            onRefreshSync={handleRefreshSync}
            isCollapsed={isSidebarCollapsed}
            onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            onNavigate={(tab) => setCurrentTab(tab)}
            projects={projects}
            onSelectProject={handleOpenDetailModal}
            currentRole={currentRole}
            onChangeRole={handleChangeRole}
            isPresentationMode={isPresentationMode}
            onTogglePresentationMode={() => setIsPresentationMode((v) => !v)}
          />
        )}

        <main className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-8 min-w-0">
          {currentTab === 'budget_officer' && (
            <BudgetOfficerScreen
              projects={projects}
              departments={departments}
              commitments={commitments}
              requests={requests}
              centralReserve={centralReserve}
              selectedQuarter={selectedQuarter}
              onChangeQuarter={(q) => {
                setSelectedQuarter(q);
                addToast('info', `สลับมุมมอง ${q === 'all' ? 'ทุกไตรมาส' : `ไตรมาส ${q.slice(1)}`}`, `แสดงผลข้อมูลประจำ ${quarterLabels[q]}`);
              }}
              searchQuery={searchQuery}
              syncTime={syncTime}
              onOpenProjectModal={handleOpenDetailModal}
              onOpenReduceModal={handleOpenReduceModal}
              onOpenCloseModal={handleOpenCloseModal}
              onApprovePO={handleApprovePO}
              onUpdateRequest={handleUpdateRequest}
              onSendFollowUp={handleSendFollowUp}
              onExportReport={(customProjects) =>
                handleTriggerExportPreview('overview', undefined, customProjects)
              }
            />
          )}

          {currentTab === 'project_owner' && (
            <ProjectOwnerScreen
              projects={projectOwnerProjects}
              commitments={projectOwnerCommitments}
              requests={projectOwnerRequests}
              staffUnitCode={projectOwnerUnitCode}
              staffUnitName={projectOwnerUnit.name}
              staffUnitGroupLabel={projectOwnerUnit.groupLabel}
              onChangeStaffUnit={setProjectOwnerUnitCode}
              selectedQuarter={selectedQuarter}
              onChangeQuarter={(q) => {
                setSelectedQuarter(q);
                addToast('info', `สลับมุมมอง ${q === 'all' ? 'ทุกไตรมาส' : `ไตรมาส ${q.slice(1)}`}`, `แสดงผลโครงการประจำ ${quarterLabels[q]}`);
              }}
              searchQuery={searchQuery}
              syncTime={syncTime}
              onCreateRequest={handleCreateRequest}
              onReplyToRequest={handleReplyToRequest}
              onContactSupport={(recipientName) => {
                addToast('success', 'ส่งข้อความประสานงานแล้ว', `ส่งข้อความสอบถามถึง ${recipientName} เรียบร้อย`);
              }}
              onOpenProjectModal={handleOpenDetailModal}
              onOpenCloseModal={handleOpenCloseModal}
              onExportReport={(customProjects) =>
                handleTriggerExportPreview('overview', undefined, customProjects)
              }
            />
          )}

          {(currentTab === 'vice_dean_portfolio' || currentTab === 'vice_dean_projects') && (
            <ViceDeanDashboard
              viewMode={currentTab === 'vice_dean_projects' ? 'projects' : 'units'}
              portfolioId={viceDeanPortfolioId}
              onChangePortfolioId={setViceDeanPortfolioId}
              unitFilter={viceDeanUnitFilter}
              onChangeUnitFilter={setViceDeanUnitFilter}
              onOpenUnitProjects={(unitCode) => {
                setViceDeanUnitFilter(unitCode);
                setCurrentTab('vice_dean_projects');
              }}
              projects={projects}
              departments={departments}
              selectedQuarter={selectedQuarter}
              onChangeQuarter={(q) => {
                setSelectedQuarter(q);
                addToast('info', `สลับมุมมอง ${q === 'all' ? 'ทุกไตรมาส' : `ไตรมาส ${q.slice(1)}`}`, `แสดงผลข้อมูลประจำ ${quarterLabels[q]}`);
              }}
              searchQuery={searchQuery}
              onOpenProjectModal={handleOpenDetailModal}
              onSendFollowUpNotice={(recipient, msg) => {
                addToast('success', `ส่งข้อความสอบถามถึง ${recipient}`, msg);
              }}
              onExportReport={(customProjects) =>
                handleTriggerExportPreview('overview', undefined, customProjects)
              }
            />
          )}

          {currentTab === 'unit_dashboard' && (
            <UnitHeadDashboard
              projects={projects}
              unitHeadGroupId={unitHeadGroupId}
              onChangeUnitHeadGroup={setUnitHeadGroupId}
              requests={requests}
              selectedQuarter={selectedQuarter}
              onChangeQuarter={(q) => {
                setSelectedQuarter(q);
                addToast('info', `สลับมุมมอง ${q === 'all' ? 'ทุกไตรมาส' : `ไตรมาส ${q.slice(1)}`}`, `แสดงผลข้อมูลประจำ ${quarterLabels[q]}`);
              }}
              searchQuery={searchQuery}
              onOpenProjectModal={handleOpenDetailModal}
              onSendFollowUpNotice={(recipient, msg) => {
                addToast('success', `ส่งข้อความถึง ${recipient}`, msg);
              }}
              onExportReport={(customProjects) =>
                handleTriggerExportPreview('overview', undefined, customProjects)
              }
            />
          )}

          {currentTab === 'overview' && (
            <OverviewScreen
              currentRole={currentRole}
              categories={INITIAL_CATEGORIES}
              departments={departments}
              projects={currentRole === 'unit_head' ? unitHeadProjects : projects}
              requests={requests}
              searchQuery={searchQuery}
              syncTime={syncTime}
              centralReserve={currentRole === 'unit_head' ? Math.max(0, unitHeadAllocated - unitHeadSpent) : centralReserve}
              totalAllocated={currentRole === 'unit_head' ? unitHeadAllocated : totalAllocated}
              totalSpent={currentRole === 'unit_head' ? unitHeadSpent : totalSpent}
              unitHeadGroupLabel={currentRole === 'unit_head' ? unitHeadGroup.label : undefined}
              selectedQuarter={selectedQuarter}
              onChangeQuarter={(q) => {
                setSelectedQuarter(q);
                addToast('info', `สลับมุมมอง ${q === 'all' ? 'ทุกไตรมาส' : `ไตรมาส ${q.slice(1)}`}`, `แสดงผลโครงการและตัวชี้วัดประจำ ${quarterLabels[q]}`);
              }}
              onOpenProjectModal={handleOpenDetailModal}
              onOpenReduceModal={handleOpenReduceModal}
              onOpenCloseModal={handleOpenCloseModal}
              onApproveRequest={(requestId) =>
                handleUpdateRequest(
                  requestId,
                  {
                    currentStage: 'erp_cleared',
                    statusBadge: 'บันทึก CMU ERP สำเร็จ',
                    needsActionFrom: 'project_owner',
                    daysPending: 0,
                    updatedAt: 'ผู้บริหารลงนามอนุมัติเมื่อสักครู่',
                    officerNote: 'คณบดีลงนามอนุมัติเรียบร้อย และบันทึกเข้าระบบ CMU ERP แล้ว',
                  },
                  'ลงนามอนุมัติคำขอสำเร็จ',
                  `${requestId} ได้รับการอนุมัติจากผู้บริหารและบันทึกเข้า CMU ERP เรียบร้อย`
                )
              }
              onReturnRequestToOfficer={(requestId) =>
                handleUpdateRequest(
                  requestId,
                  {
                    currentStage: 'budget_review',
                    statusBadge: 'รอตรวจงบประมาณ',
                    needsActionFrom: 'budget_officer',
                    updatedAt: 'ผู้บริหารส่งกลับทบทวนเมื่อสักครู่',
                    officerNote: 'ผู้บริหารส่งกลับให้เจ้าหน้าที่งบตรวจสอบข้อมูลเพิ่มเติมก่อนลงนาม',
                  },
                  'ส่งกลับเจ้าหน้าที่งบทบทวน',
                  `ส่ง ${requestId} กลับไปยังคิวตรวจสอบของเจ้าหน้าที่งบประมาณแล้ว`
                )
              }
              onContactBudgetTeam={(recipientName) => {
                addToast('success', 'ส่งข้อความถึงทีมงานแล้ว', `ส่งข้อสั่งการถึง ${recipientName} เรียบร้อย`);
              }}
              pendingApproved={pendingCommitmentsCount === 0}
              pendingCount={pendingCommitmentsCount}
              onToggleApprovePending={handleToggleApprovePending}
              onExportReport={(customProjects) =>
                handleTriggerExportPreview('overview', undefined, customProjects)
              }
            />
          )}

          {currentTab === 'exec_requests' && (
            <ExecutiveRequestsScreen
              requests={requests}
              selectedQuarter={selectedQuarter}
              onChangeQuarter={(q) => {
                setSelectedQuarter(q);
                addToast(
                  'info',
                  `สลับมุมมอง ${q === 'all' ? 'ทุกไตรมาส' : `ไตรมาส ${q.slice(1)}`}`,
                  `แสดงขั้นตอนโครงการประจำ ${quarterLabels[q]}`
                );
              }}
              onApproveRequest={(requestId) =>
                handleUpdateRequest(
                  requestId,
                  {
                    currentStage: 'erp_cleared',
                    statusBadge: 'บันทึก CMU ERP สำเร็จ',
                    needsActionFrom: 'project_owner',
                    daysPending: 0,
                    updatedAt: 'ผู้บริหารลงนามอนุมัติเมื่อสักครู่',
                    officerNote: 'คณบดีลงนามอนุมัติเรียบร้อย และบันทึกเข้าระบบ CMU ERP แล้ว',
                  },
                  'ลงนามอนุมัติคำขอสำเร็จ',
                  `${requestId} ได้รับการอนุมัติจากผู้บริหารและซิงก์เข้า CMU ERP เรียบร้อย`
                )
              }
              onReturnRequestToOfficer={(requestId) =>
                handleUpdateRequest(
                  requestId,
                  {
                    currentStage: 'budget_review',
                    statusBadge: 'รอตรวจงบประมาณ',
                    needsActionFrom: 'budget_officer',
                    updatedAt: 'ผู้บริหารส่งกลับทบทวนเมื่อสักครู่',
                    officerNote: 'ผู้บริหารส่งกลับให้เจ้าหน้าที่งบตรวจสอบข้อมูลเพิ่มเติมก่อนลงนาม',
                  },
                  'ส่งกลับเจ้าหน้าที่งบทบทวน',
                  `ส่ง ${requestId} กลับไปยังคิวตรวจสอบของเจ้าหน้าที่งบประมาณแล้ว`
                )
              }
              searchQuery={searchQuery}
            />
          )}

          {currentTab === 'allocation' && (
            <AllocationScreen
              departments={departments}
              projects={projects}
              centralReserve={centralReserve}
              searchQuery={searchQuery}
              onCommitSuccess={() => {
                addToast('success', 'ลงนามอนุมัติการจัดสรรงบประมาณสำเร็จ', 'บันทึกผ่านระบบ CMU SSO เรียบร้อย');
              }}
              onOpenEditModal={() => setIsPlanEditOpen(true)}
              onExportReport={() => handleTriggerExportPreview('allocation')}
              onOpenProjectModal={handleOpenDetailModal}
            />
          )}

          {currentTab === 'disbursement' && (
            <DisbursementScreen
              currentRole={currentRole}
              searchQuery={searchQuery}
              projects={projects}
              commitments={commitments}
              pendingApproved={pendingCommitmentsCount === 0}
              onNotifyAlert={() => {
                addToast('warning', 'ส่งการแจ้งเตือนเร่งรัดแล้ว', 'ส่งบันทึกติดตามผ่านระบบไปยังโครงการที่เบิกจ่ายล่าช้า');
              }}
              onApprovePO={handleApprovePO}
              onBulkApprovePO={handleBulkApprovePO}
              onExportReport={() => handleTriggerExportPreview('disbursement')}
              onOpenProjectModal={handleOpenDetailModal}
            />
          )}

          {currentTab === 'reports' && (
            <ReportsScreen
              currentRole={currentRole}
              projects={currentRole === 'unit_head' ? unitHeadProjects : projects}
              unitHeadGroupLabel={currentRole === 'unit_head' ? unitHeadGroup.label : undefined}
              onOpenProject={handleOpenDetailModal}
              onExportReport={(customProjects) => handleTriggerExportPreview('reports', undefined, customProjects)}
              onExportProjectReport={(prj) => handleTriggerExportPreview('project_detail', prj)}
              onSignedSuccess={() => {
                addToast('success', 'รับรองรายงานสถิติแล้ว', 'ลงนามผ่านระบบ EdPEx เรียบร้อย');
              }}
            />
          )}

          {currentTab === 'settings' && (
            <SettingsScreen
              onCommitSuccess={() => {
                addToast('success', 'บันทึกการตั้งค่าระบบแล้ว', 'อัปเดตเกณฑ์ควบคุมและธรรมาภิบาลการเงินเรียบร้อย');
              }}
              onTestAPISuccess={() => {
                addToast('info', 'ทดสอบ API Gateway สำเร็จ', 'การเชื่อมต่อ CMU-ERP, GFMIS, และ SSO เสถียรดี (Latency < 1s)');
              }}
              onExportReport={() => handleTriggerExportPreview('settings')}
            />
          )}
        </main>
      </div>

      {/* Full-Screen Interactive Layer 1 -> Layer 2 -> Layer 3 Presentation Mode */}
      {isPresentationMode && currentRole === 'executive' && (
        <PresentationOverlay
          projects={projects}
          departments={departments}
          requests={requests}
          centralReserve={centralReserve}
          totalAllocated={totalAllocated}
          onClose={() => setIsPresentationMode(false)}
          onOpenProjectModal={handleOpenDetailModal}
          onContactBudgetTeam={(recipientName) => {
            addToast('success', 'ส่งข้อความถึงทีมงานแล้ว', `ส่งข้อสั่งการถึง ${recipientName} เรียบร้อย`);
          }}
        />
      )}

      {/* Modal for Project Detail Preview */}
      <ProjectDetailModal
        isOpen={isDetailModalOpen}
        currentRole={currentRole}
        project={selectedProject}
        onClose={() => setIsDetailModalOpen(false)}
        onApproveSuccess={() => {
          addToast('success', 'อนุมัติรับรองรายงานโครงการ', 'ลงนามรับรองความก้าวหน้างวดที่ 2 เรียบร้อย');
        }}
        onExportPreview={(prj) => handleTriggerExportPreview('project_detail', prj)}
        onOpenReduceModal={(prj) => {
          setIsDetailModalOpen(false);
          handleOpenReduceModal(prj);
        }}
      />

      {/* Modal for Budget Reduction */}
      <BudgetReductionModal
        isOpen={isReduceModalOpen}
        project={projectToReduce}
        onClose={() => setIsReduceModalOpen(false)}
        onConfirm={handleConfirmReduce}
      />

      {/* Modal for Close Project */}
      <CloseProjectModal
        isOpen={isCloseModalOpen}
        projectTitle={projectToClose ? projectToClose.title : ''}
        refundAmount={projectToClose ? projectToClose.allocated - projectToClose.spent : 0}
        plannedPeriod={projectToClose?.periodLabel}
        onClose={() => setIsCloseModalOpen(false)}
        onConfirm={handleConfirmCloseProject}
      />

      {/* Modal for Edit Allocation Plan */}
      <PlanEditModal
        isOpen={isPlanEditOpen}
        departments={departments}
        onClose={() => setIsPlanEditOpen(false)}
        onSave={handleSavePlanEdit}
      />

      {/* Universal Document Export Preview Modal */}
      <DocumentExportPreviewModal
        isOpen={isDocExportPreviewOpen}
        onClose={() => setIsDocExportPreviewOpen(false)}
        docType={exportDocType}
        quarterLabel={quarterLabels[selectedQuarter]}
        projects={customProjectsForExport || exportProjects}
        departments={departments}
        totalAllocated={
          customProjectsForExport
            ? customProjectsForExport.reduce((s, p) => s + p.allocated, 0)
            : selectedQuarter === 'all'
              ? totalAllocated
              : exportProjects.reduce((s, p) => s + p.allocated, 0)
        }
        totalSpent={
          customProjectsForExport
            ? customProjectsForExport.reduce((s, p) => s + p.spent, 0)
            : selectedQuarter === 'all'
              ? totalSpent
              : exportProjects.reduce((s, p) => s + p.spent, 0)
        }
        centralReserve={centralReserve}
        projectDetail={singleProjectForExport || selectedProject}
      />

      {/* Toast System */}
      <ToastContainer toasts={toasts} onDismiss={removeToast} />
    </div>
  );
}
