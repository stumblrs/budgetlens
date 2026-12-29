/**
 * Official Monthly FAAC 3-Tier Distribution Highlights (₦ Billions).
 *
 * Extracted directly from Key Highlights (pp. 4–5) of all 23 official NBS/OAGF FAAC PDF reports
 * in `budget-lens-datas/` (gitignored):
 * - 2024: Aug, Sep, Nov, Dec (4 months)
 * - 2025: Jan–Dec (12/12 full year)
 * - 2026: Jan–Jul (7 months YTD)
 *
 * Includes FCT Abuja share, 13% oil derivation, Statutory vs. VAT pool splits,
 * and FGN special-fund allocations (Ecology, Stabilization, Natural Resources).
 */

export interface FaacMonthlyHighlightRow {
  monthKey: string;
  year: number;
  month: number;
  totalB: number;
  fgnB: number;
  statesB: number;
  lgcsB: number;
  derivationB: number;
  fctB: number;
  statutoryB: number;
  vatB: number;
  ecologyB: number;
  stabilizationB: number;
  natResB: number;
}

export const FAAC_MONTHLY_HIGHLIGHTS: FaacMonthlyHighlightRow[] = [
  { monthKey: '2024-08', year: 2024, month: 8, totalB: 2610.0, fgnB: 431.08, statesB: 473.48, lgcsB: 343.7, derivationB: 109.82, fctB: 11.97, statutoryB: 1370.0, vatB: 625.33, ecologyB: 6.47, stabilizationB: 3.24, natResB: 10.87 },
  { monthKey: '2024-09', year: 2024, month: 9, totalB: 2270.0, fgnB: 374.92, statesB: 422.86, lgcsB: 306.53, derivationB: 99.47, fctB: 10.53, statutoryB: 1220.0, vatB: 573.34, ecologyB: 5.55, stabilizationB: 2.77, natResB: 9.33 },
  { monthKey: '2024-11', year: 2024, month: 11, totalB: 2660.0, fgnB: 433.02, statesB: 490.69, lgcsB: 355.62, derivationB: 132.4, fctB: 12.83, statutoryB: 1230.0, vatB: 668.29, ecologyB: 6.39, stabilizationB: 3.19, natResB: 10.75 },
  { monthKey: '2024-12', year: 2024, month: 12, totalB: 3140.0, fgnB: 581.85, statesB: 549.79, lgcsB: 402.55, derivationB: 193.29, fctB: 14.83, statutoryB: 1820.0, vatB: 628.97, ecologyB: 9.33, stabilizationB: 4.66, natResB: 15.68 },
  { monthKey: '2025-01', year: 2025, month: 1, totalB: 2310.0, fgnB: 451.19, statesB: 498.49, lgcsB: 361.75, derivationB: 113.47, fctB: 12.6, statutoryB: 1220.0, vatB: 649.56, ecologyB: 6.75, stabilizationB: 3.37, natResB: 11.34 },
  { monthKey: '2025-02', year: 2025, month: 2, totalB: 2640.0, fgnB: 552.59, statesB: 593.7, lgcsB: 431.48, derivationB: 125.28, fctB: 15.41, statutoryB: 1630.0, vatB: 771.88, ecologyB: 8.38, stabilizationB: 4.19, natResB: 14.09 },
  { monthKey: '2025-03', year: 2025, month: 3, totalB: 2340.0, fgnB: 569.66, statesB: 562.19, lgcsB: 410.56, derivationB: 136.04, fctB: 14.83, statutoryB: 1450.0, vatB: 654.46, ecologyB: 9.33, stabilizationB: 4.66, natResB: 15.68 },
  { monthKey: '2025-04', year: 2025, month: 4, totalB: 2410.0, fgnB: 528.7, statesB: 530.45, lgcsB: 387.0, derivationB: 132.61, fctB: 14.09, statutoryB: 1720.0, vatB: 637.62, ecologyB: 8.27, stabilizationB: 4.14, natResB: 13.9 },
  { monthKey: '2025-05', year: 2025, month: 5, totalB: 2850.0, fgnB: 565.31, statesB: 556.74, lgcsB: 406.63, derivationB: 152.55, fctB: 14.91, statutoryB: 2080.0, vatB: 642.26, ecologyB: 8.92, stabilizationB: 4.46, natResB: 14.98 },
  { monthKey: '2025-06', year: 2025, month: 6, totalB: 2940.0, fgnB: 538.0, statesB: 577.84, lgcsB: 419.97, derivationB: 124.08, fctB: 14.97, statutoryB: 2090.0, vatB: 742.82, ecologyB: 8.16, stabilizationB: 4.08, natResB: 13.72 },
  { monthKey: '2025-07', year: 2025, month: 7, totalB: 4330.0, fgnB: 645.38, statesB: 607.41, lgcsB: 444.85, derivationB: 120.75, fctB: 16.6, statutoryB: 3480.0, vatB: 678.16, ecologyB: 10.36, stabilizationB: 5.18, natResB: 17.42 },
  { monthKey: '2025-08', year: 2025, month: 8, totalB: 3830.0, fgnB: 735.08, statesB: 660.34, lgcsB: 485.03, derivationB: 120.35, fctB: 18.44, statutoryB: 3070.0, vatB: 687.93, ecologyB: 12.02, stabilizationB: 6.01, natResB: 20.19 },
  { monthKey: '2025-09', year: 2025, month: 9, totalB: 3640.0, fgnB: 810.05, statesB: 709.83, lgcsB: 522.23, derivationB: 183.01, fctB: 20.06, statutoryB: 2840.0, vatB: 722.62, ecologyB: 13.37, stabilizationB: 6.68, natResB: 22.46 },
  { monthKey: '2025-10', year: 2025, month: 10, totalB: 3050.0, fgnB: 711.31, statesB: 727.17, lgcsB: 529.95, derivationB: 134.96, fctB: 19.32, statutoryB: 2130.0, vatB: 872.63, ecologyB: 11.04, stabilizationB: 5.52, natResB: 18.55 },
  { monthKey: '2025-11', year: 2025, month: 11, totalB: 2930.0, fgnB: 758.41, statesB: 689.12, lgcsB: 505.8, derivationB: 141.39, fctB: 19.17, statutoryB: 2160.0, vatB: 719.83, ecologyB: 12.35, stabilizationB: 6.18, natResB: 20.75 },
  { monthKey: '2025-12', year: 2025, month: 12, totalB: 2340.0, fgnB: 747.16, statesB: 601.73, lgcsB: 445.27, derivationB: 134.36, fctB: 17.58, statutoryB: 1740.0, vatB: 563.04, ecologyB: 12.69, stabilizationB: 6.34, natResB: 21.31 },
  { monthKey: '2026-01', year: 2026, month: 1, totalB: 2590.0, fgnB: 653.5, statesB: 706.47, lgcsB: 513.27, derivationB: 96.08, fctB: 18.37, statutoryB: 1630.0, vatB: 913.96, ecologyB: 9.89, stabilizationB: 4.94, natResB: 16.61 },
  { monthKey: '2026-02', year: 2026, month: 2, totalB: 3040.0, fgnB: 577.91, statesB: 794.01, lgcsB: 537.88, derivationB: 90.19, fctB: 8.86, statutoryB: 1860.0, vatB: 1080.0, ecologyB: 9.07, stabilizationB: 4.53, natResB: 15.23 },
  { monthKey: '2026-03', year: 2026, month: 3, totalB: 2230.0, fgnB: 675.09, statesB: 651.53, lgcsB: 456.47, derivationB: 110.95, fctB: 11.42, statutoryB: 1560.0, vatB: 668.45, ecologyB: 11.64, stabilizationB: 5.82, natResB: 19.55 },
  { monthKey: '2026-04', year: 2026, month: 4, totalB: 2630.0, fgnB: 820.37, statesB: 673.43, lgcsB: 481.03, derivationB: 129.61, fctB: 23.21, statutoryB: 1700.0, vatB: 664.42, ecologyB: 7.3, stabilizationB: 7.3, natResB: 24.52 },
  { monthKey: '2026-05', year: 2026, month: 5, totalB: 3180.0, fgnB: 787.35, statesB: 772.36, lgcsB: 540.15, derivationB: 157.25, fctB: 24.28, statutoryB: 2130.0, vatB: 806.62, ecologyB: 13.53, stabilizationB: 6.76, natResB: 22.73 },
  { monthKey: '2026-06', year: 2026, month: 6, totalB: 3400.0, fgnB: 818.68, statesB: 759.14, lgcsB: 534.28, derivationB: 188.13, fctB: 30.62, statutoryB: 2650.0, vatB: 743.67, ecologyB: 14.23, stabilizationB: 7.12, natResB: 23.91 },
  { monthKey: '2026-07', year: 2026, month: 7, totalB: 4500.0, fgnB: 1060.0, statesB: 905.01, lgcsB: 642.89, derivationB: 197.61, fctB: 27.94, statutoryB: 3450.0, vatB: 799.75, ecologyB: 18.62, stabilizationB: 9.31, natResB: 31.29 },
];
