import { ReactNode } from 'react';

interface PageHeroBannerProps {
  codeTag: string;
  statusLabel: string;
  statusTone?: 'green' | 'amber' | 'neutral';
  contextLabel?: string;
  title: string;
  subtitle?: string;
  rightSlot?: ReactNode;
  bottomSlot?: ReactNode;
  compact?: boolean;
  sticky?: boolean;
}

/**
 * Shared top hero banner card used across all role pages to keep header hierarchy consistent.
 */
export const PageHeroBanner = ({
  codeTag,
  statusLabel,
  statusTone = 'green',
  contextLabel,
  title,
  subtitle,
  rightSlot,
  bottomSlot,
  compact = false,
  sticky = false,
}: PageHeroBannerProps) => {
  const statusClasses =
    statusTone === 'green'
      ? {
          wrap: 'bg-[#b8f0c5]/65 text-[#1d5031]',
          dot: 'bg-[#366847]',
        }
      : statusTone === 'amber'
        ? {
            wrap: 'bg-[#fff3e6] text-[#994700] border border-[#e87722]/30',
            dot: 'bg-[#e87722]',
          }
        : {
            wrap: 'bg-[#ebeef3] text-[#564337]',
            dot: 'bg-[#79564b]',
          };

  return (
    <section
      className={`${
        sticky ? 'sticky top-16 z-30' : ''
      } bg-white rounded-2xl border border-[#ddc1b2]/45 shadow-xs overflow-hidden`}
    >
      <div className="h-1.5 w-full bg-gradient-to-r from-[#e87722] via-[#994700] to-[#366847]" />
      <div className={`${compact ? 'px-5 py-3' : 'px-5 sm:px-6 py-4 sm:py-5'} space-y-3`}>
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-[#ffdbc8] text-[#743400] text-[11px] font-extrabold tracking-wide">
                {codeTag}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 ${statusClasses.wrap}`}
              >
                <span className={`w-2 h-2 rounded-full ${statusClasses.dot}`} />
                {statusLabel}
              </span>
              {contextLabel && (
                <span className="text-xs font-medium text-[#79564b]">{contextLabel}</span>
              )}
            </div>

            <h1
              className={`${
                compact ? 'text-xl lg:text-2xl' : 'text-2xl lg:text-[26px]'
              } font-black text-[#181c20] tracking-tight leading-snug truncate`}
            >
              {title}
            </h1>

            {subtitle && (
              <p className="text-xs sm:text-sm text-[#564337]">{subtitle}</p>
            )}
          </div>

          {rightSlot && (
            <div className="flex items-center gap-2 flex-wrap shrink-0">{rightSlot}</div>
          )}
        </div>

        {bottomSlot && <div className="pt-1">{bottomSlot}</div>}
      </div>
    </section>
  );
};
