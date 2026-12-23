import { formatMoney } from '../utils/formatters';

interface CloseProjectModalProps {
  isOpen: boolean;
  projectTitle: string;
  refundAmount: number;
  plannedPeriod?: string;
  onClose: () => void;
  onConfirm: () => void;
}

export const CloseProjectModal = ({
  isOpen,
  projectTitle,
  refundAmount,
  plannedPeriod = 'ไตรมาส 3 (เม.ย. - มิ.ย. 2569)',
  onClose,
  onConfirm,
}: CloseProjectModalProps) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#181c20]/60 backdrop-blur-[4px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-[#ddc1b2]/40 animate-in fade-in zoom-in duration-150">
        <div className="h-1.5 w-full bg-[#366847]"></div>
        <div className="p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#b8f0c5] text-[#1d5031] flex items-center justify-center flex-shrink-0">
              <span className="material-symbols-outlined text-[24px]">task_alt</span>
            </div>
            <div>
              <h3 className="text-base font-bold text-[#181c20]">ยืนยันการขอปิดโครงการและคืนงบกลาง</h3>
              <p className="text-xs text-[#79564b]">สามารถปิดโครงการได้ตลอดเวลาหลังดำเนินกิจกรรมเสร็จสิ้น (แม้ยังไม่สิ้นไตรมาส)</p>
            </div>
          </div>

          <div className="bg-[#f1f4f9] p-4 rounded-xl text-xs space-y-2.5 border border-[#ddc1b2]/30">
            <div className="font-bold text-[#181c20] text-sm">{projectTitle}</div>
            <div className="flex justify-between text-[#564337]">
              <span>ระยะเวลาตามแผน:</span>
              <span className="font-bold text-[#181c20]">{plannedPeriod}</span>
            </div>
            <div className="flex justify-between text-[#564337]">
              <span>เวลาปิดโครงการจริง:</span>
              <span className="font-bold text-[#366847]">มิถุนายน 2569 (ปิดก่อน/ตรงตามกำหนด)</span>
            </div>
            <div className="flex justify-between text-[#564337] border-t border-[#ddc1b2]/40 pt-2">
              <span className="font-bold">ยอดเงินคงเหลือโอนคืนกองกลาง:</span>
              <span className="font-black text-[#366847] text-sm tabular-nums">
                {formatMoney(refundAmount)}
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#fff7ed] border border-[#f97316]/30 text-xs text-[#7c2d12] space-y-1.5 leading-relaxed">
            <div className="font-bold flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px] text-[#e87722]">warning</span>
              คำเตือนก่อนยืนยันปิดโครงการ
            </div>
            <p>
              เมื่อยืนยันแล้ว โครงการนี้จะเปลี่ยนสถานะเป็น <strong>“ปิดโครงการสมบูรณ์”</strong> และ{' '}
              <strong>ไม่อาจขอเบิกจ่ายหรือใช้งบประมาณที่โอนคืนนี้ได้อีก</strong>{' '}
              (กรณีปลายปีงบประมาณที่ยังมีภารกิจต่อเนื่อง โปรดยื่นขออนุมัติกันเงินเหลื่อมปีแทนการปิดโครงการ)
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#ebeef3]">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#ebeef3] font-bold text-xs text-[#564337] hover:bg-[#e0e3e8] cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              onClick={onConfirm}
              className="px-5 py-2 rounded-xl bg-[#366847] hover:bg-[#1d5031] text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">check_circle</span>
              ยืนยันปิดโครงการและคืนงบ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
