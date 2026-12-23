import { WORKFLOW_STAGES, WorkflowStageId, RequestStatusBadge } from '../data/roleData';

interface WorkflowPipelineProps {
  currentStage: WorkflowStageId;
  statusBadge: RequestStatusBadge;
  compact?: boolean;
}

/**
 * Displays the 5-step budget request workflow pipeline with clear semantic status colors.
 */
export const WorkflowPipeline = ({
  currentStage,
  statusBadge,
  compact = false,
}: WorkflowPipelineProps) => {
  const currentIndex = WORKFLOW_STAGES.findIndex((s) => s.id === currentStage);
  const isWaitingDocs = statusBadge === 'ขอเอกสารเพิ่มเติม';
  const isCompleted = currentStage === 'erp_cleared';

  return (
    <div className="w-full">
      <div className="flex items-center justify-between gap-1">
        {WORKFLOW_STAGES.map((stage, idx) => {
          const isDone = isCompleted ? idx <= currentIndex : idx < currentIndex;
          const isActive = !isCompleted && idx === currentIndex;

          let nodeClasses = 'bg-[#ebeef3] text-[#79564b] border-[#ddc1b2]/50';
          let labelClasses = 'text-[#79564b]';
          let connectorClasses = 'bg-[#e5e8ee]';

          if (isDone) {
            nodeClasses = 'bg-[#366847] text-white border-[#366847]';
            labelClasses = 'text-[#1d5031] font-bold';
            connectorClasses = 'bg-[#366847]';
          } else if (isActive) {
            if (isWaitingDocs) {
              nodeClasses = 'bg-[#fff5f5] text-[#ba1a1a] border-[#ba1a1a] ring-2 ring-[#ba1a1a]/20';
              labelClasses = 'text-[#ba1a1a] font-extrabold';
            } else {
              nodeClasses = 'bg-[#e87722] text-white border-[#e87722] ring-2 ring-[#e87722]/25';
              labelClasses = 'text-[#994700] font-extrabold';
            }
          }

          return (
            <div key={stage.id} className="flex items-center flex-1 last:flex-none min-w-0">
              <div className="flex flex-col items-center gap-1 min-w-0">
                <div
                  className={`w-6 h-6 rounded-full border text-[11px] font-black flex items-center justify-center shrink-0 transition-all ${nodeClasses}`}
                >
                  {isDone ? (
                    <span className="material-symbols-outlined text-[14px]">check</span>
                  ) : isActive && isWaitingDocs ? (
                    stage.step
                  ) : (
                    stage.step
                  )}
                </div>
                {!compact && (
                  <span className={`text-[10px] leading-tight text-center truncate max-w-[84px] ${labelClasses}`}>
                    {stage.shortLabel}
                  </span>
                )}
              </div>
              {idx < WORKFLOW_STAGES.length - 1 && (
                <div className={`h-0.5 flex-1 mx-1 rounded-full ${connectorClasses}`} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
