import React, { useMemo, useState } from 'react';
import { ExternalLink, Globe2, Info } from 'lucide-react';
import {
  CreditorCategory,
  EXTERNAL_DEBT_CREDITORS,
  EXTERNAL_DEBT_SNAPSHOT,
  computeExternalCreditorSummaries,
  formatUsdFromMillions,
} from '../data/externalDebtCreditors';

const CATEGORY_COLORS: Record<CreditorCategory, { bar: string; bg: string; color: string; border: string }> = {
  Multilateral: {
    bar: '#10b981',
    bg: 'var(--emerald-bg)',
    color: 'var(--banner-green-text)',
    border: 'var(--emerald-border)',
  },
  Commercial: {
    bar: '#f43f5e',
    bg: 'var(--badge-high-bg)',
    color: 'var(--badge-high-text)',
    border: 'var(--rose-border)',
  },
  Bilateral: {
    bar: '#f59e0b',
    bg: 'var(--orange-bg)',
    color: 'var(--badge-medium-text)',
    border: 'var(--amber-border)',
  },
};

export const ExternalCreditorsCard: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | CreditorCategory>('ALL');
  const [showAll, setShowAll] = useState<boolean>(false);

  const summary = useMemo(
    () => computeExternalCreditorSummaries(EXTERNAL_DEBT_SNAPSHOT, EXTERNAL_DEBT_CREDITORS),
    []
  );

  const filteredCreditors = useMemo(() => {
    if (selectedCategory === 'ALL') return summary.creditors;
    return summary.creditors.filter((c) => c.category === selectedCategory);
  }, [selectedCategory, summary.creditors]);

  const visibleCreditors = showAll || selectedCategory !== 'ALL' ? filteredCreditors : filteredCreditors.slice(0, 10);
  const maxAmount = summary.creditors[0]?.amountUsdM ?? 1;
  const { snapshot } = summary;
  const firstTrend = snapshot.recentTrend[0];
  const lastTrend = snapshot.recentTrend[snapshot.recentTrend.length - 1];
  const trendDelta = firstTrend && lastTrend ? lastTrend.amountUsdB - firstTrend.amountUsdB : 0;

  return (
    <section
      aria-labelledby="external-creditors-heading"
      className="dossier-card"
      style={{ padding: '1.25rem 1.35rem', display: 'flex', flexDirection: 'column', gap: '1rem', minWidth: 0 }}
    >
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <Globe2 size={17} color="#059669" />
            <h2
              id="external-creditors-heading"
              className="font-editorial"
              style={{ margin: 0, fontSize: '1.22rem', fontWeight: 600, color: 'var(--text-primary)' }}
            >
              External Debt by Creditor ({snapshot.quarterLabel})
            </h2>
            <span
              className="font-mono"
              style={{
                fontSize: '0.67rem',
                fontWeight: 700,
                backgroundColor: 'var(--emerald-bg)',
                color: 'var(--banner-green-text)',
                border: '1px solid var(--emerald-border)',
                borderRadius: '999px',
                padding: '0.12rem 0.5rem',
              }}
            >
              As at {snapshot.asAt}
            </span>
          </div>
          <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
            Official DMO schedule ({summary.creditors.length} creditor lines ·{' '}
            <strong className="font-mono" style={{ color: 'var(--text-primary)' }}>{summary.reconciledPct.toFixed(2)}%</strong> reconciled) · Federal:{' '}
            <strong className="font-mono" style={{ color: 'var(--text-primary)' }}>₦{snapshot.federalNairaT.toFixed(2)}T</strong> · States &amp; FCT:{' '}
            <strong className="font-mono" style={{ color: 'var(--text-primary)' }}>₦{snapshot.statesFctNairaT.toFixed(2)}T</strong>
          </p>
        </div>

        <div
          style={{
            padding: '0.45rem 0.8rem',
            borderRadius: '8px',
            backgroundColor: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            textAlign: 'right',
          }}
        >
          <div className="font-mono" style={{ fontSize: '0.63rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Total External Debt
          </div>
          <div className="font-mono tabular-nums" style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            {formatUsdFromMillions(snapshot.totalUsdM)}
          </div>
        </div>
      </div>

      {/* Category Filter & Summary Strip */}
      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <button
          type="button"
          onClick={() => setSelectedCategory('ALL')}
          style={{
            padding: '0.32rem 0.65rem',
            borderRadius: '999px',
            fontSize: '0.72rem',
            fontWeight: 600,
            cursor: 'pointer',
            border: selectedCategory === 'ALL' ? '1px solid var(--emerald-primary)' : '1px solid var(--border-color)',
            backgroundColor: selectedCategory === 'ALL' ? 'var(--emerald-bg)' : 'var(--card-bg)',
            color: selectedCategory === 'ALL' ? 'var(--banner-green-text)' : 'var(--text-secondary)',
          }}
        >
          All Creditors ({summary.creditors.length} · {formatUsdFromMillions(snapshot.totalUsdM)})
        </button>
        {summary.categories.map((cat) => {
          const st = CATEGORY_COLORS[cat.category];
          const active = selectedCategory === cat.category;
          return (
            <button
              key={cat.category}
              type="button"
              onClick={() => setSelectedCategory(active ? 'ALL' : cat.category)}
              style={{
                padding: '0.32rem 0.65rem',
                borderRadius: '999px',
                fontSize: '0.72rem',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                border: active ? `1px solid ${st.bar}` : '1px solid var(--border-color)',
                backgroundColor: active ? st.bg : 'var(--card-bg)',
                color: active ? st.color : 'var(--text-secondary)',
              }}
            >
              <span style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: st.bar }} />
              {cat.category} · {formatUsdFromMillions(cat.amountUsdM)} ({cat.sharePct.toFixed(2)}%)
            </button>
          );
        })}
      </div>

      {/* Horizontal Creditor Bars Table */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        {visibleCreditors.map((c, idx) => {
          const st = CATEGORY_COLORS[c.category];
          const pctWidth = Math.max(1.5, (c.amountUsdM / maxAmount) * 100);
          return (
            <div
              key={c.id}
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(170px, 270px) minmax(80px, 1fr) auto',
                gap: '0.7rem',
                alignItems: 'center',
                padding: '0.45rem 0.65rem',
                borderRadius: '8px',
                backgroundColor: 'var(--bg-secondary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span className="font-mono" style={{ fontSize: '0.66rem', color: 'var(--text-muted)', width: '18px', flexShrink: 0 }}>
                    {idx + 1}.
                  </span>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {c.name}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginLeft: '23px', marginTop: '0.12rem' }}>
                  <span
                    style={{
                      fontSize: '0.61rem',
                      fontWeight: 700,
                      padding: '0.04rem 0.35rem',
                      borderRadius: '4px',
                      backgroundColor: st.bg,
                      color: st.color,
                      border: `1px solid ${st.border}`,
                    }}
                  >
                    {c.category}
                  </span>
                  <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {c.subgroup}
                  </span>
                </div>
              </div>

              <div style={{ width: '100%', height: '10px', borderRadius: '999px', backgroundColor: 'var(--bg-primary)', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${pctWidth}%`,
                    height: '100%',
                    borderRadius: '999px',
                    backgroundColor: st.bar,
                    transition: 'width 0.25s ease',
                  }}
                />
              </div>

              <div className="font-mono tabular-nums" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  {formatUsdFromMillions(c.amountUsdM)}
                </span>
                <span style={{ fontSize: '0.69rem', color: 'var(--text-muted)', marginLeft: '0.45rem' }}>
                  {c.sharePct.toFixed(2)}%
                </span>
              </div>
            </div>
          );
        })}

        {selectedCategory === 'ALL' && filteredCreditors.length > 10 && (
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="editorial-btn"
            style={{ alignSelf: 'center', fontSize: '0.73rem', padding: '0.35rem 0.85rem', marginTop: '0.15rem' }}
          >
            {showAll
              ? 'Show top 10 creditors'
              : `Show all ${filteredCreditors.length} official DMO creditor lines (+${filteredCreditors.length - 10} more)`}
          </button>
        )}
      </div>

      {/* IMF Status & Recent Growth Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '0.65rem' }}>
        <div
          style={{
            padding: '0.65rem 0.85rem',
            borderRadius: '8px',
            backgroundColor: 'var(--emerald-bg)',
            border: '1px solid var(--emerald-border)',
            fontSize: '0.72rem',
            color: 'var(--text-primary)',
            lineHeight: 1.45,
            display: 'flex',
            gap: '0.45rem',
            alignItems: 'flex-start',
          }}
        >
          <Info size={14} color="#10b981" style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>
            <strong style={{ color: 'var(--banner-green-text)' }}>IMF Status:</strong> {snapshot.imfStatusNote}
          </span>
        </div>

        <div
          style={{
            padding: '0.65rem 0.85rem',
            borderRadius: '8px',
            backgroundColor: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            fontSize: '0.72rem',
            color: 'var(--text-secondary)',
            lineHeight: 1.45,
          }}
        >
          <div className="font-mono" style={{ fontSize: '0.64rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.2rem' }}>
            Recent External Debt Trajectory ({trendDelta >= 0 ? '+' : '−'}${Math.abs(trendDelta).toFixed(2)}B)
          </div>
          <div className="font-mono" style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center', color: 'var(--text-primary)', fontWeight: 700 }}>
            {snapshot.recentTrend.map((pt, i) => (
              <React.Fragment key={pt.label}>
                {i > 0 && <span style={{ color: 'var(--text-muted)' }}>→</span>}
                <span>
                  {pt.label}: ${pt.amountUsdB.toFixed(2)}B
                </span>
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>

      {/* Footer Note & Citation */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', borderTop: '1px solid var(--border-subtle)', paddingTop: '0.6rem', fontSize: '0.68rem', color: 'var(--text-muted)' }}>
        <span>{snapshot.repaymentNote}</span>
        <a
          href={snapshot.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', color: 'var(--emerald-primary)', fontWeight: 600, textDecoration: 'none', whiteSpace: 'nowrap' }}
        >
          {snapshot.sourceLabel} <ExternalLink size={11} />
        </a>
      </div>
    </section>
  );
};
