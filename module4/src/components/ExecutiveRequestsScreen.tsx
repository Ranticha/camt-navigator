import { useState, useMemo } from 'react';
import { PageHeroBanner } from './PageHeroBanner';
import { QuarterType } from '../data/mockData';
import { BudgetRequestItem, WORKFLOW_STAGES } from '../data/roleData';
import { WorkflowPipeline } from './WorkflowPipeline';
import { formatMoney } from '../utils/formatters';

interface ExecutiveRequestsScreenProps {
  requests: BudgetRequestItem[];
  selectedQuarter?: QuarterType;
  onChangeQuarter?: (q: QuarterType) => void;
  onApproveRequest?: (requestId: string) => void;
  onReturnRequestToOfficer?: (requestId: string) => void;
  searchQuery?: string;
}

const QUARTER_LABELS: Record<QuarterType, string> = {
  all: 'ทุกไตรมาส (ทั้งปีงบประมาณ 2569)',
  q1: 'ไตรมาส 1 (ต.ค. - ธ.ค. 2568)',
  q2: 'ไตรมาส 2 (ม.ค. - มี.ค. 2569)',
  q3: 'ไตรมาส 3 (เม.ย. - มิ.ย. 2569 • ปัจจุบัน)',
  q4: 'ไตรมาส 4 (ก.ค. - ก.ย. 2569)',
};

export const ExecutiveRequestsScreen = ({
  requests,
  selectedQuarter = 'all',
  onChangeQuarter,
  searchQuery = '',
}: ExecutiveRequestsScreenProps) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'in_progress' | 'exec_approval' | 'completed'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const quarterRequests = useMemo(
    () =>
      selectedQuarter === 'all'
        ? requests
        : requests.filter((r) => !r.quarter || r.quarter === selectedQuarter),
    [requests, selectedQuarter]
  );

  const completedCount = useMemo(
    () => quarterRequests.filter((r) => r.currentStage === 'erp_cleared').length,
    [quarterRequests]
  );
  const execPendingCount = useMemo(
    () => quarterRequests.filter((r) => r.currentStage === 'exec_approval').length,
    [quarterRequests]
  );
  const inProgressCount = quarterRequests.length - completedCount;

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return quarterRequests.filter((req) => {
      if (statusFilter === 'in_progress' && req.currentStage === 'erp_cleared') return false;
      if (statusFilter === 'exec_approval' && req.currentStage !== 'exec_approval') return false;
      if (statusFilter === 'completed' && req.currentStage !== 'erp_cleared') return false;
      if (!q) return true;
      return (
        req.id.toLowerCase().includes(q) ||
        req.projectCode.toLowerCase().includes(q) ||
        req.projectTitle.toLowerCase().includes(q) ||
        req.deptName.toLowerCase().includes(q) ||
        req.requesterName.toLowerCase().includes(q) ||
        req.requestType.toLowerCase().includes(q)
      );
    });
  }, [quarterRequests, statusFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRequests.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRequests = filteredRequests.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  return (
    <div className="space-y-6">
      {/* Sticky Header */}
      <PageHeroBanner
        sticky
        compact
        codeTag="#REQ-2569-TRACK"
        statusLabel="ติดตาม 5 ขั้นตอน"
        statusTone="green"
        contextLabel={`${QUARTER_LABELS[selectedQuarter]} • รวมทั้งปี ${requests.length} โครงการ`}
        title="ติดตามสถานะคำขอ & ขั้นตอนการดำเนินงานทั้งคณะ"
        subtitle="วิทยาลัยศิลปะ สื่อ และเทคโนโลยี มหาวิทยาลัยเชียงใหม่ • ติดตามความคืบหน้าทั้ง 5 ขั้นตอนของทุกโครงการจาก 37 หน่วยงาน"
        rightSlot={
          <>
            {/* Quarter Selector */}
            {onChangeQuarter && (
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
                      onClick={() => {
                        onChangeQuarter(q);
                        setCurrentPage(1);
                      }}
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
            )}

            {/* Status Filter Pills */}
            <div className="inline-flex p-1 bg-[#ebeef3] rounded-xl shadow-xs text-xs font-bold self-start lg:self-auto">
              {[
                { id: 'all' as const, label: `ทั้งหมด (${quarterRequests.length})` },
                { id: 'in_progress' as const, label: `กำลังดำเนินการ (${inProgressCount})` },
                { id: 'exec_approval' as const, label: `รอผู้บริหาร (${execPendingCount})` },
                { id: 'completed' as const, label: `เสร็จสิ้น (${completedCount})` },
              ].map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setStatusFilter(tab.id);
                      setCurrentPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-white text-[#994700] font-extrabold shadow-xs'
                        : 'text-[#564337] hover:text-[#181c20]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </>
        }
      />

      {/* Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-[#ddc1b2]/30 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-[#79564b]">
              โครงการและคำขอในมุมมองนี้ ({selectedQuarter === 'all' ? 'ทั้งคณะ' : `ไตรมาส ${selectedQuarter.slice(1)}`})
            </p>
            <p className="text-2xl font-black text-[#181c20] mt-1 tabular-nums">{quarterRequests.length} โครงการ</p>
            <p className="text-[11px] text-[#564337] mt-0.5">จากทั้งหมด {requests.length} โครงการทั่วทั้งคณะ (37 หน่วยงาน)</p>
          </div>
          <span className="w-11 h-11 rounded-xl bg-[#f1f4f9] text-[#564337] flex items-center justify-center">
            <span className="material-symbols-outlined text-[24px]">assignment</span>
          </span>
        </div>

        <div className="bg-[#FFF7F0] rounded-2xl p-5 border border-[#e87722]/40 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-[#994700]">กำลังดำเนินการตรวจสอบ</p>
            <p className="text-2xl font-black text-[#994700] mt-1 tabular-nums">{inProgressCount} โครงการ</p>
            <p className="text-[11px] text-[#79564b] mt-0.5">อยู่ในขั้นตอนตรวจงบประมาณ พัสดุ และรออนุมัติ ({execPendingCount} รายการรอผู้บริหาร)</p>
          </div>
          <span className="w-11 h-11 rounded-xl bg-[#ffdbc8] text-[#994700] flex items-center justify-center">
            <span className="material-symbols-outlined text-[24px]">pending_actions</span>
          </span>
        </div>

        <div className="bg-[#eef6f0] rounded-2xl p-5 border border-[#366847]/30 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-[#1d5031]">บันทึก CMU ERP สำเร็จ</p>
            <p className="text-2xl font-black text-[#1d5031] mt-1 tabular-nums">{completedCount} โครงการ</p>
            <p className="text-[11px] text-[#366847] mt-0.5">ผ่านครบทั้ง 5 ขั้นตอนและตัดจ่ายในระบบ ERP แล้ว</p>
          </div>
          <span className="w-11 h-11 rounded-xl bg-[#b8f0c5] text-[#1d5031] flex items-center justify-center">
            <span className="material-symbols-outlined text-[24px]">verified</span>
          </span>
        </div>
      </section>

      {/* Requests List */}
      <section className="bg-white rounded-2xl p-5 sm:p-6 shadow-xs border border-[#ddc1b2]/40 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#ebeef3]">
          <div className="text-xs font-bold text-[#564337]">
            แสดงรายการที่ {filteredRequests.length === 0 ? 0 : (safePage - 1) * ITEMS_PER_PAGE + 1}–
            {Math.min(safePage * ITEMS_PER_PAGE, filteredRequests.length)} จากทั้งหมด {filteredRequests.length} โครงการ
          </div>
          {selectedQuarter !== 'all' && onChangeQuarter && (
            <button
              onClick={() => {
                onChangeQuarter('all');
                setCurrentPage(1);
              }}
              className="text-xs font-bold text-[#e87722] hover:underline cursor-pointer"
            >
              ดูทุกไตรมาสทั้งหมด ({requests.length} โครงการ) →
            </button>
          )}
        </div>

        {paginatedRequests.length === 0 ? (
          selectedQuarter === 'q4' ? (
            <div className="py-12 px-6 text-center rounded-2xl bg-[#f7f9ff] border border-dashed border-[#ddc1b2] space-y-3">
              <span className="w-12 h-12 rounded-2xl bg-[#ebeef3] text-[#79564b] inline-flex items-center justify-center">
                <span className="material-symbols-outlined text-[26px]">event_upcoming</span>
              </span>
              <div className="space-y-1">
                <p className="text-sm font-extrabold text-[#181c20]">
                  ยังไม่ถึงช่วงเวลาดำเนินงานของไตรมาส 4 (ก.ค. – ก.ย. 2569)
                </p>
                <p className="text-xs text-[#564337] max-w-lg mx-auto">
                  ปัจจุบันอยู่ในรอบไตรมาส 3 จึงยังไม่มีโครงการหรือขั้นตอนการดำเนินงาน (Process) ที่เปิดเบิกจ่ายในไตรมาส 4
                </p>
              </div>
              {onChangeQuarter && (
                <div className="pt-1 flex items-center justify-center gap-2">
                  <button
                    onClick={() => {
                      onChangeQuarter('q3');
                      setCurrentPage(1);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#e87722] text-white text-xs font-bold hover:bg-[#994700] transition-colors cursor-pointer"
                  >
                    สลับไปดูไตรมาส 3 (ปัจจุบัน)
                  </button>
                  <button
                    onClick={() => {
                      onChangeQuarter('all');
                      setCurrentPage(1);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-white border border-[#ddc1b2]/60 text-[#564337] text-xs font-bold hover:bg-[#ebeef3] transition-colors cursor-pointer"
                  >
                    ดูทุกไตรมาส
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="py-10 text-center rounded-xl bg-[#f7f9ff] text-xs text-[#564337]">
              ไม่พบรายการคำขอที่ตรงกับเงื่อนไขการค้นหา
            </div>
          )
        ) : (
          <div className="space-y-3">
            {paginatedRequests.map((req) => {
              const stageMeta = WORKFLOW_STAGES.find((s) => s.id === req.currentStage);

              return (
                <div
                  key={req.id}
                  className="rounded-2xl p-4 border space-y-3 bg-[#f7f9ff]/60 border-[#ddc1b2]/40"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-extrabold bg-white px-2 py-0.5 rounded border border-[#ddc1b2]/50">
                          {req.id}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#ffdbc8] text-[#743400] text-[11px] font-bold">
                          {req.projectCode}
                        </span>
                        {req.quarter && (
                          <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[11px] font-bold">
                            ไตรมาส {req.quarter.slice(1)}
                          </span>
                        )}
                        <span className="text-xs font-bold text-[#994700]">{req.statusBadge}</span>
                      </div>
                      <p className="text-sm font-extrabold text-[#181c20]">
                        {req.requestType} — {req.projectTitle}
                      </p>
                      <p className="text-xs text-[#564337]">
                        ผู้ขอ: <strong>{req.requesterName}</strong> ({req.deptName}) ·{' '}
                        <span className="text-[#366847] font-semibold">ที่มา: {req.sourceSystem}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <div className="text-right">
                        <span className="text-[11px] text-[#79564b] block">
                          อยู่ขั้น: <strong className="text-[#181c20]">{stageMeta?.shortLabel}</strong>
                        </span>
                        <span className="text-sm font-black text-[#181c20] tabular-nums">
                          {req.amount > 0 ? formatMoney(req.amount) : 'ขยายระยะเวลา'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-xl p-3 border border-[#ddc1b2]/30">
                    <WorkflowPipeline
                      currentStage={req.currentStage}
                      statusBadge={req.statusBadge}
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 text-xs">
                    <div className="text-[#564337] flex items-start gap-1.5">
                      <span className="material-symbols-outlined text-[15px] text-[#e87722] mt-0.5">
                        sticky_note_2
                      </span>
                      <span>
                        <strong>บันทึกงานงบประมาณ:</strong> {req.officerNote || 'อยู่ระหว่างดำเนินการตามขั้นตอน'} ·{' '}
                        <span className="text-[#79564b]">อัปเดต {req.updatedAt}</span>
                      </span>
                    </div>

                    {req.currentStage === 'exec_approval' && (
                      <span className="px-2.5 py-1 rounded-full bg-[#fff3e6] text-[#994700] text-[11px] font-bold shrink-0">
                        อยู่ระหว่างรอพิจารณา (ดูอย่างเดียว)
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-[#ebeef3]">
            <p className="text-xs text-[#79564b]">
              หน้า <strong>{safePage}</strong> จาก <strong>{totalPages}</strong> ({filteredRequests.length} โครงการ)
            </p>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safePage === 1}
                className="px-3 py-1.5 rounded-lg border border-[#ddc1b2]/50 text-xs font-bold text-[#564337] hover:bg-[#ebeef3] disabled:opacity-40 cursor-pointer"
              >
                ก่อนหน้า
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((page) => page === 1 || page === totalPages || Math.abs(page - safePage) <= 2)
                .map((page, idx, arr) => (
                  <span key={page} className="inline-flex items-center gap-1.5">
                    {idx > 0 && arr[idx - 1] !== page - 1 && (
                      <span className="text-xs text-[#79564b] px-1">...</span>
                    )}
                    <button
                      onClick={() => setCurrentPage(page)}
                      className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        safePage === page
                          ? 'bg-[#e87722] text-white'
                          : 'bg-[#f1f4f9] text-[#564337] hover:bg-[#ebeef3]'
                      }`}
                    >
                      {page}
                    </button>
                  </span>
                ))}
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage === totalPages}
                className="px-3 py-1.5 rounded-lg border border-[#ddc1b2]/50 text-xs font-bold text-[#564337] hover:bg-[#ebeef3] disabled:opacity-40 cursor-pointer"
              >
                ถัดไป
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
