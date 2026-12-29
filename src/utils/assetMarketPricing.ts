import { getMacroForYear } from '../data/historicalMacroData';

export type AssetPricingClass = 'IMPORTED_FX' | 'BLENDED' | 'LOCAL_CIVIL';

interface PricingWeights {
  fxWeight: number;
  cpiWeight: number;
  label: string;
  shortLabel: string;
}

const PRICING_WEIGHTS: Record<AssetPricingClass, PricingWeights> = {
  IMPORTED_FX: {
    fxWeight: 0.85,
    cpiWeight: 0.15,
    label: 'FX-Weighted (85% FX · 15% CPI)',
    shortLabel: '85% FX / 15% CPI',
  },
  BLENDED: {
    fxWeight: 0.5,
    cpiWeight: 0.5,
    label: 'Blended (50% FX · 50% CPI)',
    shortLabel: '50% FX / 50% CPI',
  },
  LOCAL_CIVIL: {
    fxWeight: 0.3,
    cpiWeight: 0.7,
    label: 'Local Civil (70% CPI · 30% FX)',
    shortLabel: '70% CPI / 30% FX',
  },
};

const ITEM_PRICING_CLASS: Record<string, AssetPricingClass> = {
  hilux_pickups: 'IMPORTED_FX',
  suv_saloons: 'IMPORTED_FX',
  staff_buses: 'IMPORTED_FX',
  ambulances: 'IMPORTED_FX',
  computers_laptops: 'IMPORTED_FX',
  photocopiers_printers: 'IMPORTED_FX',
  generators: 'IMPORTED_FX',
  transformers: 'IMPORTED_FX',
  motorcycles_tricycles: 'BLENDED',
  solar_systems: 'BLENDED',
  boreholes: 'BLENDED',
  classrooms: 'LOCAL_CIVIL',
};

const BASE_2023 = getMacroForYear(2023);
const FX_2023 = Math.max(1, BASE_2023.fxNairaPerUsd);
const CPI_2023 = Math.max(0.01, BASE_2023.assetInflationFrom2023);

export function getPricingProfileMeta(itemKey: string): PricingWeights & { pricingClass: AssetPricingClass } {
  const pricingClass = ITEM_PRICING_CLASS[itemKey] ?? 'BLENDED';
  return { pricingClass, ...PRICING_WEIGHTS[pricingClass] };
}

/**
 * Returns the year-specific price multiplier relative to 2023 = 1.0,
 * weighting official FX and CPI curves according to the asset's import content.
 * Eliminates the legacy uniform multiplier and the 2020->2021 cliff.
 */
export function getMarketPriceIndexFrom2023(itemKey: string, year: number): number {
  const m = getMacroForYear(year);
  const fxRatio = Math.max(0.05, m.fxNairaPerUsd / FX_2023);
  const cpiRatio = Math.max(0.05, m.assetInflationFrom2023 / CPI_2023);
  const { fxWeight, cpiWeight } = getPricingProfileMeta(itemKey);
  return Number((fxRatio * fxWeight + cpiRatio * cpiWeight).toFixed(4));
}

export function getMarketUnitPriceForYear(
  itemKey: string,
  baseUnitPrice2023: number,
  year: number
): number {
  const idx = getMarketPriceIndexFrom2023(itemKey, year);
  return Math.max(1, Math.round(baseUnitPrice2023 * idx));
}

export function computeMarketEquivQty(
  itemKey: string,
  baseUnitPrice2023: number,
  year: number,
  spendNaira: number
): number {
  const unitPrice = getMarketUnitPriceForYear(itemKey, baseUnitPrice2023, year);
  if (!spendNaira || spendNaira <= 0) return 0;
  return spendNaira / unitPrice;
}
