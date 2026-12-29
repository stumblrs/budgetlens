import React, { useEffect, useMemo, useState } from 'react';
import { HISTORICAL_MACRO_DATA } from '../data/historicalMacroData';
import { getPresidentForYear } from '../data/presidentialTerms';
import { PresidentAvatar } from './PresidentAvatar';
import { loadGeoIntelligenceIndex, type GeoIntelligenceIndexPayload } from '../utils/geoIntelligence';
import {
  STATE_FISCAL_SERIES,
  getPopulatedStateFiscalYears,
  getStateFiscalValuesForYear,
  type StateFiscalMetricKey,
} from '../data/stateFiscalSeries';

type RaceDataset = 'pillars' | 'states' | 'zones';
type RaceMetricMode = 'share' | 'nominal' | 'usd';
type GeoMetricMode = 'budget' | 'contracted' | 'disbursed' | StateFiscalMetricKey;

const isExternalStateMetric = (m: GeoMetricMode): m is StateFiscalMetricKey =>
  m === 'faac' || m === 'igr' || m === 'stateDebt' || m === 'stateExternalDebt';

interface RaceItem {
  id: string;
  label: string;
  shortIcon: string;
  color: string;
  value: number;
  sublabel?: string;
}

const PILLARS = [
  { id: 'capital', label: 'Capital Expenditure', shortIcon: 'C', color: '#10b981' },
  { id: 'recurrent', label: 'Recurrent (Non-Debt)', shortIcon: 'R', color: '#3b82f6' },
  { id: 'debt', label: 'Debt Service', shortIcon: 'D', color: '#f43f5e' },
  { id: 'statutory', label: 'Statutory Transfers', shortIcon: 'S', color: '#f59e0b' },
] as const;

const ZONE_COLORS: Record<string, string> = {
  'North West': '#10b981',
  'North East': '#3b82f6',
  'North Central': '#8b5cf6',
  'South West': '#f59e0b',
  'South East': '#ec4899',
  'South South': '#06b6d4',
};

const STATE_PALETTE = [
  '#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#f43f5e',
  '#06b6d4', '#14b8a6', '#ec4899', '#84cc16', '#f97316',
];

function hashColor(key: string): string {
  let h = 0;
  for (let i = 0; i < key.length; i++) {
    h = (h * 31 + key.charCodeAt(i)) | 0;
  }
  return STATE_PALETTE[Math.abs(h) % STATE_PALETTE.length];
}

const MACRO_YEARS = Object.keys(HISTORICAL_MACRO_DATA)
  .map(Number)
  .sort((a, b) => a - b);

const ROW_HEIGHT = 40;
const ROW_GAP = 8;
const ROW_STEP = ROW_HEIGHT + ROW_GAP;

export const BudgetAllocationRaceCard: React.FC = () => {
  const [dataset, setDataset] = useState<RaceDataset>('pillars');
  const [metricMode, setMetricMode] = useState<RaceMetricMode>('share');
  const [geoMetric, setGeoMetric] = useState<GeoMetricMode>('budget');
  const [yearIndex, setYearIndex] = useState<number>(0);
  const [geoIndex, setGeoIndex] = useState<GeoIntelligenceIndexPayload | null>(null);
  const [geoLoading, setGeoLoading] = useState<boolean>(false);

  const needsGeoIndex =
    dataset !== 'pillars' && !(dataset === 'states' && isExternalStateMetric(geoMetric));

  useEffect(() => {
    if (!needsGeoIndex || geoIndex) {
      setGeoLoading(false);
      return;
    }
    let active = true;
    setGeoLoading(true);
    loadGeoIntelligenceIndex()
      .then((res) => {
        if (!active) return;
        setGeoIndex(res);
      })
      .catch(() => {
        // Leave geoIndex null so UI displays fallback state instead of hanging
      })
      .finally(() => {
        if (active) setGeoLoading(false);
      });
    return () => {
      active = false;
    };
  }, [needsGeoIndex, geoIndex]);

  const availableYears = useMemo(() => {
    if (dataset === 'pillars') return MACRO_YEARS;
    if (dataset === 'states' && isExternalStateMetric(geoMetric)) {
      const extYears = getPopulatedStateFiscalYears(geoMetric);
      return extYears.length > 0 ? extYears : [];
    }
    const yrs = geoIndex?.yearsCovered?.length
      ? [...geoIndex.yearsCovered].sort((a, b) => a - b)
      : [];
    return yrs.length > 0 ? yrs : MACRO_YEARS;
  }, [dataset, geoMetric, geoIndex]);

  // Reset to first year when switching datasets or metrics
  useEffect(() => {
    setYearIndex(0);
  }, [dataset, geoMetric, availableYears.length]);

  // Reset external state-only metric when leaving 'states' scope
  useEffect(() => {
    if (dataset === 'zones' && isExternalStateMetric(geoMetric)) {
      setGeoMetric('budget');
    }
  }, [dataset, geoMetric]);

  const currentYear = availableYears[Math.min(yearIndex, Math.max(0, availableYears.length - 1))] ?? 2026;
  const macro = HISTORICAL_MACRO_DATA[currentYear] ?? HISTORICAL_MACRO_DATA[2026];
  const president = getPresidentForYear(currentYear);

  // Auto-play continuously in a smooth loop (brief pause on the final year)
  useEffect(() => {
    if (availableYears.length <= 1) return;
    if (dataset !== 'pillars' && !(dataset === 'states' && isExternalStateMetric(geoMetric)) && (!geoIndex || geoLoading)) return;
    const isLast = yearIndex >= availableYears.length - 1;
    const delay = isLast ? 3800 : 2200;
    const timer = window.setTimeout(() => {
      setYearIndex((prev) => (prev >= availableYears.length - 1 ? 0 : prev + 1));
    }, delay);
    return () => window.clearTimeout(timer);
  }, [yearIndex, availableYears.length, dataset, geoMetric, geoIndex, geoLoading]);

  const ranked = useMemo(() => {
    let items: RaceItem[] = [];
    let totalLabel = '';

    if (dataset === 'pillars') {
      const total = Math.max(1, macro.officialTotalBudget);
      const fx = Math.max(1, macro.fxNairaPerUsd);
      items = PILLARS.map((p) => {
        const rawNaira =
          p.id === 'capital'
            ? macro.totalCapitalBudget
            : p.id === 'recurrent'
            ? macro.recurrentNonDebtTotal
            : p.id === 'debt'
            ? macro.debtService
            : macro.statutoryTransfers;
        const value =
          metricMode === 'share'
            ? (rawNaira / total) * 100
            : metricMode === 'nominal'
            ? rawNaira / 1e12
            : rawNaira / fx / 1e9;
        return { ...p, value };
      });
      totalLabel =
        metricMode === 'usd'
          ? `$${(total / fx / 1e9).toFixed(2)}B`
          : total >= 1e12
          ? `₦${(total / 1e12).toFixed(2)}T`
          : `₦${(total / 1e9).toFixed(0)}B`;
    } else if (dataset === 'states' && isExternalStateMetric(geoMetric)) {
      const valuesMap = getStateFiscalValuesForYear(geoMetric, currentYear);
      const entries = Object.entries(valuesMap).filter(([, v]) => v > 0);
      const sumAll = Math.max(1, entries.reduce((acc, [, v]) => acc + v, 0));
      items = entries
        .sort((a, b) => b[1] - a[1])
        .map(([stateName, valB]) => ({
          id: stateName,
          label: stateName,
          shortIcon: stateName.slice(0, 2).toUpperCase(),
          color: hashColor(stateName),
          value: valB,
          sublabel: `${((valB / sumAll) * 100).toFixed(1)}% share`,
        }));
      const meta = STATE_FISCAL_SERIES[geoMetric];
      totalLabel =
        meta.unit === 'usdM'
          ? sumAll >= 1000
            ? `$${(sumAll / 1000).toFixed(2)}B ${meta.label}`
            : `$${sumAll.toFixed(1)}M ${meta.label}`
          : sumAll >= 1000
          ? `₦${(sumAll / 1000).toFixed(2)}T ${meta.label}`
          : `₦${sumAll.toFixed(1)}B ${meta.label}`;
    } else if (dataset === 'states' && geoIndex) {
      const yrData = geoIndex.years[String(currentYear)];
      const states = yrData ? Object.values(yrData.states || {}) : [];
      const getVal = (s: (typeof states)[number]) =>
        geoMetric === 'contracted'
          ? s.contractedNaira || 0
          : geoMetric === 'disbursed'
          ? s.govspendDisbursedNaira || 0
          : s.amountNaira || 0;
      const sumAll = Math.max(1, states.reduce((acc, s) => acc + getVal(s), 0));
      items = states
        .filter((s) => getVal(s) > 0)
        .sort((a, b) => getVal(b) - getVal(a))
        .map((s) => ({
          id: s.name,
          label: s.displayName || s.name,
          shortIcon: (s.displayName || s.name).slice(0, 2).toUpperCase(),
          color: hashColor(s.name),
          value: getVal(s) / 1e9,
          sublabel: `${((getVal(s) / sumAll) * 100).toFixed(1)}% share`,
        }));
      const metricTag = geoMetric === 'contracted' ? 'contracted' : geoMetric === 'disbursed' ? 'disbursed' : 'tagged';
      totalLabel = sumAll >= 1e12 ? `₦${(sumAll / 1e12).toFixed(2)}T ${metricTag}` : `₦${(sumAll / 1e9).toFixed(0)}B ${metricTag}`;
    } else if (dataset === 'zones' && geoIndex) {
      const yrData = geoIndex.years[String(currentYear)];
      const zones = yrData ? Object.values(yrData.zones || {}) : [];
      const getVal = (z: (typeof zones)[number]) =>
        geoMetric === 'contracted'
          ? z.contractedNaira || 0
          : geoMetric === 'disbursed'
          ? z.govspendDisbursedNaira || 0
          : z.amountNaira || 0;
      const sumAll = Math.max(1, zones.reduce((acc, z) => acc + getVal(z), 0));
      items = zones
        .filter((z) => getVal(z) > 0)
        .sort((a, b) => getVal(b) - getVal(a))
        .map((z) => ({
          id: z.name,
          label: z.name,
          shortIcon: z.name
            .split(' ')
            .map((w) => w[0])
            .join('')
            .toUpperCase(),
          color: ZONE_COLORS[z.name] || hashColor(z.name),
          value: getVal(z) / 1e9,
          sublabel: `${((getVal(z) / sumAll) * 100).toFixed(1)}% share`,
        }));
      const metricTag = geoMetric === 'contracted' ? 'contracted' : geoMetric === 'disbursed' ? 'disbursed' : 'tagged';
      totalLabel = sumAll >= 1e12 ? `₦${(sumAll / 1e12).toFixed(2)}T ${metricTag}` : `₦${(sumAll / 1e9).toFixed(0)}B ${metricTag}`;
    }

    const sorted = [...items].sort((a, b) => b.value - a.value);
    const rankMap = new Map(sorted.map((it, idx) => [it.id, idx]));
    const maxValue =
      dataset === 'pillars' && metricMode === 'share'
        ? Math.max(60, sorted[0]?.value ?? 60)
        : Math.max(0.1, sorted[0]?.value ?? 1);

    return { items: sorted, rankMap, maxValue, totalLabel };
  }, [dataset, metricMode, geoMetric, geoIndex, currentYear, macro]);

  const formatValue = (v: number) => {
    if (dataset === 'pillars') {
      if (metricMode === 'share') return `${v.toFixed(1)}%`;
      if (metricMode === 'nominal') return v >= 1 ? `₦${v.toFixed(2)}T` : `₦${(v * 1000).toFixed(0)}B`;
      return `$${v.toFixed(2)}B`;
    }
    if (dataset === 'states' && isExternalStateMetric(geoMetric) && STATE_FISCAL_SERIES[geoMetric].unit === 'usdM') {
      return v >= 1000 ? `$${(v / 1000).toFixed(2)}B` : `$${v.toFixed(1)}M`;
    }
    // states & zones are in ₦ Billions
    return v >= 1000 ? `₦${(v / 1000).toFixed(2)}T` : `₦${v.toFixed(1)}B`;
  };

  const rowCount = Math.max(dataset === 'pillars' ? 4 : dataset === 'zones' ? 6 : 12, ranked.items.length);
  const chartHeight = rowCount * ROW_STEP;
  const externalAwaitingData =
    dataset === 'states' && isExternalStateMetric(geoMetric) && getPopulatedStateFiscalYears(geoMetric).length === 0;
  const geoUnavailable =
    needsGeoIndex && !geoLoading && (!geoIndex || ranked.items.length === 0);

  return (
    <section
      aria-labelledby="budget-race-heading"
      className="dossier-card"
      style={{
        padding: '1.25rem 1.4rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.95rem',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Header & Dataset Switcher */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ minWidth: 0 }}>
          <h3
            id="budget-race-heading"
            className="font-editorial"
            style={{ margin: 0, fontSize: '1.22rem', fontWeight: 600, color: 'var(--text-primary)' }}
          >
            Animated Fiscal Race ({availableYears[0] ?? 1999}–{availableYears[availableYears.length - 1] ?? 2026})
          </h3>
          <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
            Switch between Federal Budget Pillars, All 36 States &amp; FCT, and Geo-Political Zones.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center' }}>
          {(
            [
              ['pillars', 'Budget Pillars'],
              ['states', 'All States (36 + FCT)'],
              ['zones', '6 Zones'],
            ] as const
          ).map(([id, label]) => {
            const active = dataset === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setDataset(id)}
                style={{
                  padding: '0.32rem 0.68rem',
                  borderRadius: '999px',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: active ? '1px solid var(--emerald-primary)' : '1px solid var(--border-color)',
                  backgroundColor: active ? 'var(--emerald-bg)' : 'var(--card-bg)',
                  color: active ? 'var(--banner-green-text)' : 'var(--text-secondary)',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sub-mode toggles */}
      {dataset === 'pillars' ? (
        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
          {(
            [
              ['share', 'Share (%)'],
              ['nominal', '₦ Trillions'],
              ['usd', '$ Billions'],
            ] as const
          ).map(([id, label]) => {
            const active = metricMode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setMetricMode(id)}
                style={{
                  padding: '0.24rem 0.55rem',
                  borderRadius: '6px',
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: active ? '1px solid var(--border-strong)' : '1px solid var(--border-subtle)',
                  backgroundColor: active ? 'var(--bg-primary)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      ) : (
        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center' }}>
          {(
            [
              ['budget', 'Federal Capital Budget'],
              ['contracted', 'Contracted (NOCOPO)'],
              ['disbursed', 'Treasury Disbursed'],
              ...(dataset === 'states'
                ? ([
                    ['faac', 'FAAC Allocations'],
                    ['igr', 'State IGR'],
                    ['stateDebt', 'State Domestic Debt'],
                    ['stateExternalDebt', 'State External Debt (USD)'],
                  ] as const)
                : []),
            ] as const
          ).map(([id, label]) => {
            const active = geoMetric === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setGeoMetric(id)}
                style={{
                  padding: '0.24rem 0.55rem',
                  borderRadius: '6px',
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: active ? '1px solid var(--border-strong)' : '1px solid var(--border-subtle)',
                  backgroundColor: active ? 'var(--bg-primary)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {/* Animated Bar Race Stage */}
      {externalAwaitingData && isExternalStateMetric(geoMetric) ? (
        <div
          style={{
            padding: '1.8rem 1.25rem',
            textAlign: 'center',
            fontSize: '0.82rem',
            color: 'var(--text-secondary)',
            backgroundColor: 'var(--bg-secondary)',
            border: '1px dashed var(--border-strong)',
            borderRadius: '8px',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.35rem',
            alignItems: 'center',
          }}
        >
          <strong style={{ color: 'var(--text-primary)' }}>
            {STATE_FISCAL_SERIES[geoMetric].label} — Ready for Data Upload
          </strong>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            {STATE_FISCAL_SERIES[geoMetric].note} Source target: {STATE_FISCAL_SERIES[geoMetric].sourceLabel}.
          </span>
          <span className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--emerald-primary)', marginTop: '0.2rem' }}>
            Slot wired in src/data/stateFiscalSeries.ts — race activates automatically once populated.
          </span>
        </div>
      ) : needsGeoIndex && geoLoading ? (
        <div style={{ padding: '2.5rem 1rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
          Loading multi-year state &amp; zone allocation index...
        </div>
      ) : geoUnavailable ? (
        <div
          style={{
            padding: '1.6rem 1rem',
            textAlign: 'center',
            fontSize: '0.8rem',
            color: 'var(--text-muted)',
            backgroundColor: 'var(--bg-secondary)',
            border: '1px dashed var(--border-strong)',
            borderRadius: '8px',
          }}
        >
          State &amp; zone multi-year data isn&apos;t loaded in this session (`geo_intelligence_index`). Switch back to <strong>Budget Pillars</strong> to play the 1999–2026 race immediately.
        </div>
      ) : (
        <div
          style={{
            position: 'relative',
            height: `${chartHeight}px`,
            width: '100%',
            marginTop: '0.15rem',
          }}
        >
          {/* Giant Faded Year Watermark */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              right: '6px',
              bottom: '4px',
              pointerEvents: 'none',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              gap: '0.2rem',
              zIndex: 1,
            }}
          >
            <span
              className="font-mono tabular-nums"
              style={{
                fontSize: 'clamp(2.4rem, 6vw, 4.4rem)',
                fontWeight: 800,
                lineHeight: 0.9,
                color: 'var(--text-muted)',
                opacity: 0.2,
                letterSpacing: '-0.04em',
              }}
            >
              {currentYear}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', opacity: 0.85 }}>
              <PresidentAvatar
                src={president.portraitPath}
                name={president.presidentName}
                initials={president.initials}
                accentColor={president.accentColor}
                size={22}
                party={president.party}
              />
              <span className="font-mono" style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                {president.shortName} · {ranked.totalLabel}
              </span>
            </div>
          </div>

          {/* Smooth Re-Ranking Horizontal Bars */}
          {ranked.items.map((item) => {
            const rank = ranked.rankMap.get(item.id) ?? 0;
            const pct = Math.max(4, Math.min(100, (item.value / ranked.maxValue) * 100));
            return (
              <div
                key={item.id}
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: 0,
                  height: `${ROW_HEIGHT}px`,
                  transform: `translateY(${rank * ROW_STEP}px)`,
                  transition: 'transform 1.05s cubic-bezier(0.22, 1, 0.36, 1)',
                  display: 'grid',
                  gridTemplateColumns: 'minmax(120px, 180px) minmax(0, 1fr)',
                  gap: '0.7rem',
                  alignItems: 'center',
                  zIndex: 2,
                }}
              >
                <div
                  style={{
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    textAlign: 'right',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {item.label}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', minWidth: 0 }}>
                  <div
                    style={{
                      width: `${pct}%`,
                      height: '26px',
                      borderRadius: '6px',
                      backgroundColor: item.color,
                      opacity: 0.9,
                      transition: 'width 1.05s cubic-bezier(0.22, 1, 0.36, 1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                      paddingRight: '4px',
                    }}
                  >
                    <span
                      style={{
                        width: '18px',
                        height: '18px',
                        borderRadius: '999px',
                        backgroundColor: 'rgba(15,23,42,0.72)',
                        color: '#f8fafc',
                        fontSize: '0.58rem',
                        fontWeight: 800,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {item.shortIcon}
                    </span>
                  </div>
                  <span
                    className="font-mono tabular-nums"
                    style={{
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      color: 'var(--text-primary)',
                      marginLeft: '0.45rem',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                    }}
                  >
                    {formatValue(item.value)}
                  </span>
                  <span
                    className="font-mono tabular-nums"
                    style={{
                      fontSize: '0.62rem',
                      fontWeight: 600,
                      color: 'var(--text-muted)',
                      backgroundColor: 'var(--bg-primary)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '4px',
                      padding: '0.04rem 0.3rem',
                      marginLeft: '0.35rem',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                    }}
                  >
                    {currentYear}
                  </span>
                  {item.sublabel && (
                    <span className="font-mono topbar-hide-sm" style={{ fontSize: '0.64rem', color: 'var(--text-muted)', marginLeft: '0.35rem', whiteSpace: 'nowrap' }}>
                      {item.sublabel}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Minimal Status Line (auto-loops continuously without playback buttons) */}
      <div
        className="font-mono"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.5rem',
          borderTop: '1px solid var(--border-subtle)',
          paddingTop: '0.55rem',
          fontSize: '0.67rem',
          color: 'var(--text-muted)',
        }}
      >
        <span>
          FY {currentYear} · {president.shortName} · {ranked.totalLabel}
        </span>
        <span>
          {dataset === 'pillars'
            ? `FX: ₦${macro.fxNairaPerUsd.toLocaleString('en-US', { maximumFractionDigits: 2 })}/$ · CPI: ${macro.cpiInflationRate}%`
            : dataset === 'states' && isExternalStateMetric(geoMetric)
            ? STATE_FISCAL_SERIES[geoMetric].sourceLabel
            : geoMetric === 'contracted'
            ? 'NOCOPO contract awards by state'
            : geoMetric === 'disbursed'
            ? 'Treasury payment vouchers by state'
            : 'State-tagged federal capital allocations'}
        </span>
      </div>
    </section>
  );
};
