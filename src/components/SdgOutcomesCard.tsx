import React, { useMemo, useState } from 'react';
import {
  NATIONAL_SDG_FISCAL,
  STATE_SDG_INDICATORS,
  type StateSdgIndicatorKey,
} from '../data/sdgFiscalOutcomes';

const INDICATOR_KEYS: StateSdgIndicatorKey[] = ['mpi', 'electricity', 'water', 'bribery'];

export const SdgOutcomesCard: React.FC = () => {
  const [indicatorKey, setIndicatorKey] = useState<StateSdgIndicatorKey>('mpi');
  const meta = STATE_SDG_INDICATORS[indicatorKey];
  const latestYear = meta.years[meta.years.length - 1];
  const [selectedYear, setSelectedYear] = useState<number>(latestYear);

  const activeYear = meta.years.includes(selectedYear) ? selectedYear : latestYear;

  const rankedStates = useMemo(() => {
    const map = meta.byYear[activeYear] || {};
    const entries = Object.entries(map).map(([state, value]) => ({ state, value }));
    // Sort worst-to-best or highest-to-lowest depending on indicator direction
    entries.sort((a, b) => (meta.higherIsBetter ? b.value - a.value : b.value - a.value));
    const maxVal = Math.max(0.01, ...entries.map((e) => e.value));
    return { entries, maxVal };
  }, [meta, activeYear]);

  const fmt = (val: number) => (meta.unit === 'index' ? val.toFixed(3) : `${val.toFixed(1)}%`);

  return (
    <section
      aria-labelledby="sdg-outcomes-heading"
      className="dossier-card"
      style={{
        padding: '1.25rem 1.4rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.1rem',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.6rem' }}>
        <div>
          <h3
            id="sdg-outcomes-heading"
            className="font-editorial"
            style={{ margin: 0, fontSize: '1.18rem', fontWeight: 600, color: 'var(--text-primary)' }}
          >
            Fiscal Credibility &amp; State Development Outcomes (NBS / UN SDG)
          </h3>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
            National budget-execution credibility benchmarks paired with 36-State &amp; FCT service-delivery and integrity indicators.
          </p>
        </div>
        <span className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
          Official NBS / UN SDG CSV Suite
        </span>
      </div>

      {/* National Fiscal Credibility Table (2016–2023) */}
      <div style={{ overflowX: 'auto', border: '1px solid var(--border-subtle)', borderRadius: '8px' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.76rem' }}>
          <thead>
            <tr style={{ backgroundColor: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-subtle)' }}>
              <th style={{ textAlign: 'left', padding: '0.5rem 0.7rem', color: 'var(--text-secondary)', fontWeight: 700 }}>Year</th>
              <th style={{ textAlign: 'right', padding: '0.5rem 0.7rem', color: 'var(--text-secondary)', fontWeight: 700 }}>
                Recurrent Exec. <span className="font-mono" style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(16.6.1)</span>
              </th>
              <th style={{ textAlign: 'right', padding: '0.5rem 0.7rem', color: 'var(--text-secondary)', fontWeight: 700 }}>
                Capital Exec. <span className="font-mono" style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(16.6.1)</span>
              </th>
              <th style={{ textAlign: 'right', padding: '0.5rem 0.7rem', color: 'var(--text-secondary)', fontWeight: 700 }}>
                Revenue / GDP <span className="font-mono" style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(17.1.1)</span>
              </th>
              <th style={{ textAlign: 'right', padding: '0.5rem 0.7rem', color: 'var(--text-secondary)', fontWeight: 700 }}>
                Tax / GDP <span className="font-mono" style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(17.1.2)</span>
              </th>
              <th style={{ textAlign: 'right', padding: '0.5rem 0.7rem', color: 'var(--text-secondary)', fontWeight: 700 }}>
                Debt Svc / Exports <span className="font-mono" style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(17.4.1)</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {NATIONAL_SDG_FISCAL.map((row) => (
              <tr key={row.year} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                <td className="font-mono" style={{ padding: '0.45rem 0.7rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {row.year}
                </td>
                <td className="font-mono tabular-nums" style={{ textAlign: 'right', padding: '0.45rem 0.7rem', color: 'var(--text-primary)' }}>
                  {row.recurrentCredibilityPct !== undefined ? `${row.recurrentCredibilityPct.toFixed(2)}%` : '—'}
                </td>
                <td className="font-mono tabular-nums" style={{ textAlign: 'right', padding: '0.45rem 0.7rem', color: 'var(--text-primary)' }}>
                  {row.capitalCredibilityPct !== undefined ? `${row.capitalCredibilityPct.toFixed(2)}%` : '—'}
                </td>
                <td className="font-mono tabular-nums" style={{ textAlign: 'right', padding: '0.45rem 0.7rem', color: 'var(--text-primary)' }}>
                  {row.revenueToGdpPct !== undefined ? `${row.revenueToGdpPct.toFixed(2)}%` : '—'}
                </td>
                <td className="font-mono tabular-nums" style={{ textAlign: 'right', padding: '0.45rem 0.7rem', color: 'var(--text-primary)' }}>
                  {row.taxToGdpPct !== undefined ? `${row.taxToGdpPct.toFixed(2)}%` : '—'}
                </td>
                <td className="font-mono tabular-nums" style={{ textAlign: 'right', padding: '0.45rem 0.7rem', color: 'var(--text-primary)' }}>
                  {row.debtServiceToExportsPct !== undefined ? `${row.debtServiceToExportsPct.toFixed(2)}%` : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* State-level Indicator Selector */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
          {INDICATOR_KEYS.map((k) => {
            const item = STATE_SDG_INDICATORS[k];
            const active = indicatorKey === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setIndicatorKey(k);
                  setSelectedYear(item.years[item.years.length - 1]);
                }}
                style={{
                  padding: '0.28rem 0.62rem',
                  borderRadius: '999px',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: active ? '1px solid var(--emerald-primary)' : '1px solid var(--border-color)',
                  backgroundColor: active ? 'var(--emerald-bg)' : 'var(--card-bg)',
                  color: active ? 'var(--banner-green-text)' : 'var(--text-secondary)',
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {meta.years.length > 1 && (
          <div style={{ display: 'flex', gap: '0.3rem', alignItems: 'center' }}>
            {meta.years.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setSelectedYear(yr)}
                className="font-mono"
                style={{
                  padding: '0.2rem 0.5rem',
                  borderRadius: '6px',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: activeYear === yr ? '1px solid var(--border-strong)' : '1px solid var(--border-subtle)',
                  backgroundColor: activeYear === yr ? 'var(--bg-primary)' : 'transparent',
                  color: activeYear === yr ? 'var(--text-primary)' : 'var(--text-muted)',
                }}
              >
                {yr}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 37-State Outcome Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
          gap: '0.5rem',
        }}
      >
        {rankedStates.entries.map(({ state, value }, idx) => {
          const pct = Math.min(100, (value / rankedStates.maxVal) * 100);
          const barColor = meta.higherIsBetter ? '#10b981' : '#f43f5e';
          return (
            <div
              key={state}
              style={{
                padding: '0.45rem 0.65rem',
                borderRadius: '7px',
                backgroundColor: 'var(--bg-secondary)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.25rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.73rem' }}>
                <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                  <span className="font-mono" style={{ color: 'var(--text-muted)', marginRight: '0.3rem', fontSize: '0.66rem' }}>
                    {idx + 1}.
                  </span>
                  {state}
                </span>
                <span className="font-mono tabular-nums" style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                  {fmt(value)}
                </span>
              </div>
              <div style={{ height: '4px', width: '100%', backgroundColor: 'var(--bg-primary)', borderRadius: '999px', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${pct}%`, backgroundColor: barColor, borderRadius: '999px' }} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="font-mono" style={{ fontSize: '0.67rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
        <span>{meta.code} · {meta.sourceNote}</span>
        <span>{rankedStates.entries.length} states &amp; FCT · {activeYear}</span>
      </div>
    </section>
  );
};
