/**
 * Single source of truth for annual State-level Fiscal Series (all 36 States + FCT).
 *
 * STATUS: Scaffolded & wired into Fiscal Race Explorer (`?tab=race`).
 * Values intentionally left empty until official NBS / DMO tables are loaded
 * (after the remaining FY 2026 D1 slices complete).
 *
 * HOW TO POPULATE:
 * Add one entry per state per year in `STATE_FISCAL_SERIES.faac`, `.igr`, or `.stateDebt`
 * using Naira values (e.g. Billions: `125.4` means ₦125.4B).
 * The animated race, rankings, shares, and year range auto-calculate immediately.
 */

export type StateFiscalMetricKey = 'faac' | 'igr' | 'stateDebt';

export interface StateFiscalYearRow {
  year: number;
  /** Map of state display name (e.g. "Lagos", "Rivers", "Kano", "FCT") -> amount in ₦ Billions */
  valuesNairaB: Record<string, number>;
}

export interface StateFiscalDataset {
  label: string;
  sourceLabel: string;
  note: string;
  rows: StateFiscalYearRow[];
}

export const STATE_FISCAL_SERIES: Record<StateFiscalMetricKey, StateFiscalDataset> = {
  faac: {
    label: 'FAAC Allocations',
    sourceLabel: 'National Bureau of Statistics (NBS) — FAAC Disbursements',
    note: 'Awaiting official NBS annual FAAC state distribution table.',
    rows: [],
  },
  igr: {
    label: 'State IGR',
    sourceLabel: 'National Bureau of Statistics (NBS) — Internally Generated Revenue',
    note: 'Awaiting official NBS annual state IGR table.',
    rows: [],
  },
  stateDebt: {
    label: 'State Public Debt',
    sourceLabel: 'DMO / NBS — States & FCT Domestic and External Debt',
    note: 'Awaiting official DMO/NBS annual state debt table.',
    rows: [],
  },
};

export function getPopulatedStateFiscalYears(key: StateFiscalMetricKey): number[] {
  return STATE_FISCAL_SERIES[key].rows
    .filter((r) => Object.keys(r.valuesNairaB).length > 0)
    .map((r) => r.year)
    .sort((a, b) => a - b);
}

export function getStateFiscalValuesForYear(
  key: StateFiscalMetricKey,
  year: number
): Record<string, number> {
  const row = STATE_FISCAL_SERIES[key].rows.find((r) => r.year === year);
  return row ? row.valuesNairaB : {};
}
