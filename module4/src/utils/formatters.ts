/**
 * Standardized formatting helpers for CAMT Navigator (Module 4 Feedback Compliance):
 * - No '฿' prefix next to digits (avoids visual confusion with digit '8' in Sarabun font).
 * - Always 2 decimal places (.00) for both currency amounts and percentages.
 * - Explicit units for non-currency counts.
 */

export function formatMoney(amount: number | null | undefined, showUnit = true): string {
  const safe = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const formatted = safe.toLocaleString('th-TH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return showUnit ? `${formatted} บาท` : formatted;
}

export function formatMoneyCompact(amount: number | null | undefined, showUnit = true): string {
  const safe = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  return formatMoney(safe, showUnit);
}

export function formatPercent(value: number | null | undefined, showSymbol = true): string {
  const safe = Number.isFinite(Number(value)) ? Number(value) : 0;
  const formatted = safe.toLocaleString('th-TH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return showSymbol ? `${formatted}%` : formatted;
}

export function formatCount(count: number | null | undefined, unit: string): string {
  const safe = Number.isFinite(Number(count)) ? Math.round(Number(count)) : 0;
  return `${safe.toLocaleString('th-TH')} ${unit}`;
}
