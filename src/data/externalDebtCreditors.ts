/**
 * Single source of truth for Nigeria's External Public Debt Stock by Creditor.
 *
 * Source: Official Debt Management Office (DMO) — "Nigeria's External Debt Stock as at June 30, 2026" (in Millions of USD).
 *
 * HOW TO UPDATE FOR A NEW DMO QUARTER:
 * 1. Update `EXTERNAL_DEBT_SNAPSHOT` (asAt date, quarterLabel, totalUsdM, federalNairaT, statesFctNairaT, sourceLabel).
 * 2. Update the `amountUsdM` values in `EXTERNAL_DEBT_CREDITORS` (percentages, category subtotals, and totals auto-calculate!).
 * 3. Append a new entry to `recentTrend` if adding a new milestone date.
 */

export type CreditorCategory = 'Multilateral' | 'Commercial' | 'Bilateral';

export interface ExternalCreditorEntry {
  id: string;
  name: string;
  amountUsdM: number;
  category: CreditorCategory;
  subgroup: string;
  note?: string;
}

export interface ExternalDebtTrendPoint {
  label: string;
  amountUsdB: number;
}

export interface ExternalDebtSnapshot {
  asAt: string;
  quarterLabel: string;
  totalUsdM: number;
  federalNairaT: number;
  statesFctNairaT: number;
  imfStatusNote: string;
  repaymentNote: string;
  sourceLabel: string;
  sourceUrl: string;
  recentTrend: ExternalDebtTrendPoint[];
}

export const EXTERNAL_DEBT_SNAPSHOT: ExternalDebtSnapshot = {
  asAt: '2026-06-30',
  quarterLabel: 'Q2 2026',
  totalUsdM: 54_523.57,
  federalNairaT: 65.77,
  statesFctNairaT: 9.42,
  imfStatusNote:
    'Nigeria repaid the $3.4B 2020 COVID-19 IMF loan in full by 30 April 2025; the IMF does not appear in the June 30, 2026 DMO external debt schedule.',
  repaymentNote:
    'Multilateral and bilateral loans amortize smoothly over long maturities after grace periods. Commercial Eurobonds pay semi-annual coupons with lump-sum principal maturities.',
  sourceLabel: 'Debt Management Office (DMO) · 30 June 2026',
  sourceUrl: 'https://www.dmo.gov.ng/debt-profile/external-debts/external-debt-stock',
  recentTrend: [
    { label: 'Dec 2023', amountUsdB: 42.49 },
    { label: 'Dec 2025', amountUsdB: 51.86 },
    { label: 'Jun 2026', amountUsdB: 54.52 },
  ],
};

/**
 * Exact line-item schedule from DMO "Nigeria's External Debt Stock as at June 30, 2026" (USD Millions).
 * Sum check: Multilateral (24,762.24) + Bilateral (6,606.32) + Commercial (23,155.01) = 54,523.57
 */
export const EXTERNAL_DEBT_CREDITORS: ExternalCreditorEntry[] = [
  // MULTILATERAL — SUB-TOTAL: 24,762.24 (45.42%)
  {
    id: 'wb-ida',
    name: 'International Development Association (World Bank IDA)',
    amountUsdM: 19_123.17,
    category: 'Multilateral',
    subgroup: 'World Bank Group',
  },
  {
    id: 'wb-ibrd',
    name: "Int'l Bank for Reconstruction & Devpt. (World Bank IBRD)",
    amountUsdM: 1_606.96,
    category: 'Multilateral',
    subgroup: 'World Bank Group',
  },
  {
    id: 'afdb',
    name: 'African Development Bank (AfDB)',
    amountUsdM: 2_173.64,
    category: 'Multilateral',
    subgroup: 'African Development Bank Group',
  },
  {
    id: 'agtf',
    name: 'Africa Growing Together Fund',
    amountUsdM: 66.88,
    category: 'Multilateral',
    subgroup: 'African Development Bank Group',
  },
  {
    id: 'adf',
    name: 'African Development Fund (ADF)',
    amountUsdM: 1_009.32,
    category: 'Multilateral',
    subgroup: 'Other Multilateral',
  },
  {
    id: 'badea',
    name: 'Arab Bank for Economic Development in Africa',
    amountUsdM: 4.22,
    category: 'Multilateral',
    subgroup: 'Other Multilateral',
  },
  {
    id: 'edf',
    name: 'European Development Fund',
    amountUsdM: 42.0,
    category: 'Multilateral',
    subgroup: 'Other Multilateral',
  },
  {
    id: 'isdb',
    name: 'Islamic Development Bank',
    amountUsdM: 406.41,
    category: 'Multilateral',
    subgroup: 'Other Multilateral',
  },
  {
    id: 'ifad',
    name: "Int'l Fund for Agricultural Development (IFAD)",
    amountUsdM: 314.98,
    category: 'Multilateral',
    subgroup: 'Other Multilateral',
  },
  {
    id: 'adfd',
    name: 'Abu Dhabi Fund for Development',
    amountUsdM: 14.66,
    category: 'Multilateral',
    subgroup: 'Other Multilateral',
  },

  // BILATERAL — SUB-TOTAL: 6,606.32 (12.12%)
  {
    id: 'china-exim',
    name: 'Exim Bank of China',
    amountUsdM: 4_912.51,
    category: 'Bilateral',
    subgroup: 'China',
  },
  {
    id: 'china-dev-bank',
    name: 'China Development Bank',
    amountUsdM: 573.53,
    category: 'Bilateral',
    subgroup: 'China',
  },
  {
    id: 'france-afd',
    name: 'France (Agence Française de Développement)',
    amountUsdM: 906.23,
    category: 'Bilateral',
    subgroup: 'Bilateral',
  },
  {
    id: 'japan-jica',
    name: 'Japan (Japan International Cooperation Agency)',
    amountUsdM: 126.53,
    category: 'Bilateral',
    subgroup: 'Bilateral',
  },
  {
    id: 'india-exim',
    name: 'India (Exim Bank of India)',
    amountUsdM: 9.68,
    category: 'Bilateral',
    subgroup: 'Bilateral',
  },
  {
    id: 'germany-kfw',
    name: 'Germany (Kreditanstalt für Wiederaufbau — KfW)',
    amountUsdM: 77.84,
    category: 'Bilateral',
    subgroup: 'Bilateral',
  },

  // COMMERCIAL — SUB-TOTAL: 23,155.01 (42.47%)
  {
    id: 'eurobonds',
    name: 'Eurobonds',
    amountUsdM: 18_547.47,
    category: 'Commercial',
    subgroup: 'Eurobonds',
  },
  {
    id: 'fab-syndication',
    name: 'First Abu Dhabi Bank (Syndication)',
    amountUsdM: 1_874.09,
    category: 'Commercial',
    subgroup: 'Syndications',
  },
  {
    id: 'afreximbank',
    name: 'Afreximbank',
    amountUsdM: 835.78,
    category: 'Commercial',
    subgroup: 'Syndications',
  },
  {
    id: 'standard-chartered',
    name: 'Standard Chartered Bank PLC',
    amountUsdM: 30.51,
    category: 'Commercial',
    subgroup: 'Syndications',
  },
  {
    id: 'unicredit',
    name: 'UniCredit S.p.A.',
    amountUsdM: 315.64,
    category: 'Commercial',
    subgroup: 'Syndications',
  },
  {
    id: 'fab-trs',
    name: 'First Abu Dhabi Bank (Total Return Swap)',
    amountUsdM: 1_500.0,
    category: 'Commercial',
    subgroup: 'Other Commercial',
  },
  {
    id: 'deutsche-bank',
    name: 'Deutsche Bank A.G.',
    amountUsdM: 51.52,
    category: 'Commercial',
    subgroup: 'Other Commercial',
  },
];

export interface CreditorCategorySummary {
  category: CreditorCategory;
  amountUsdM: number;
  sharePct: number;
  count: number;
}

export function computeExternalCreditorSummaries(
  snapshot: ExternalDebtSnapshot = EXTERNAL_DEBT_SNAPSHOT,
  creditors: ExternalCreditorEntry[] = EXTERNAL_DEBT_CREDITORS
) {
  const sorted = [...creditors].sort((a, b) => b.amountUsdM - a.amountUsdM);
  const grandSumUsdM = sorted.reduce((acc, c) => acc + c.amountUsdM, 0);
  const denominator = snapshot.totalUsdM > 0 ? snapshot.totalUsdM : grandSumUsdM;
  const residualUsdM = Math.max(0, Number((denominator - grandSumUsdM).toFixed(2)));
  const residualSharePct = denominator > 0 ? (residualUsdM / denominator) * 100 : 0;

  const map = new Map<CreditorCategory, { amountUsdM: number; count: number }>();
  for (const c of sorted) {
    const prev = map.get(c.category) ?? { amountUsdM: 0, count: 0 };
    map.set(c.category, { amountUsdM: prev.amountUsdM + c.amountUsdM, count: prev.count + 1 });
  }

  const categories: CreditorCategorySummary[] = Array.from(map.entries())
    .map(([category, v]) => ({
      category,
      amountUsdM: Number(v.amountUsdM.toFixed(2)),
      sharePct: denominator > 0 ? (v.amountUsdM / denominator) * 100 : 0,
      count: v.count,
    }))
    .sort((a, b) => b.amountUsdM - a.amountUsdM);

  const enriched = sorted.map((c) => ({
    ...c,
    sharePct: denominator > 0 ? (c.amountUsdM / denominator) * 100 : 0,
  }));

  return {
    snapshot,
    creditors: enriched,
    grandSumUsdM: Number(grandSumUsdM.toFixed(2)),
    reconciledPct: denominator > 0 ? (grandSumUsdM / denominator) * 100 : 0,
    residualUsdM,
    residualSharePct,
    categories,
  };
}

export function formatUsdFromMillions(amountUsdM: number): string {
  if (Math.abs(amountUsdM) >= 1000) {
    return `$${(amountUsdM / 1000).toFixed(2)}B`;
  }
  return `$${amountUsdM.toFixed(2)}M`;
}
