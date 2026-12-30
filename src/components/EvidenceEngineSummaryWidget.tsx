import React, { useMemo, useState } from 'react';
import { Layers, SlidersHorizontal } from 'lucide-react';
import { getRulesSummary } from '../utils/ruleEngine';
import type { YearEvidencePayload } from '../utils/evidenceEngineV3';
import { FullPageOverlay } from './FullPageOverlay';

interface EvidenceSummaryProps {
  totalExtracted?: number;
  availableYearsCount: number;
  evidenceItems?: any[];
  compoundProjectsCount?: number;
  duplicateClusters?: any[];
  yearEvidence?: YearEvidencePayload | null;
  selectedRuleId?: string | null;
  onSelectRule?: (ruleId: string | null) => void;
}

export const EvidenceEngineSummaryWidget: React.FC<EvidenceSummaryProps> = ({
  availableYearsCount,
  evidenceItems = [],
  compoundProjectsCount = 0,
  duplicateClusters = [],
  yearEvidence = null,
  selectedRuleId = null,
  onSelectRule,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [scopeTab, setScopeTab] = useState<'ALL' | 'CROSS_LEDGER' | 'TEXT_AND_DOMAIN'>('ALL');

  const realEvidenceCount = yearEvidence?.ruleFindingsCount ?? evidenceItems.length;
  const effectiveCompoundCount = yearEvidence?.flaggedProjectsCount ?? compoundProjectsCount;
  const realClustersCount = yearEvidence?.duplicateClustersCount ?? duplicateClusters.length;

  const rulesSummary = useMemo(() => getRulesSummary(true), []);
  const totalRulesCount = rulesSummary.length;

  const crossLedgerFindingsCount = useMemo(
    () =>
      yearEvidence?.crossLedgerFindingsCount ??
      evidenceItems.filter(
        (i) =>
          i.ledgerScope === 'CROSS_LEDGER' ||
          [
            'LEGISLATIVE_INSERTION_ANOMALY',
            'PAID_ON_PAPER_HIGH_RISK',
            'ZOMBIE_RECURRING_LINEAGE',
            'OAUGF_INDICTED_MDA_RISKY_SPEND',
            'PERSONAL_OR_OPAQUE_PAYOUT_MDA_RISK',
            'REPEAT_ASSET_LIFESPAN_VIOLATION',
          ].includes(i.ruleId)
      ).length,
    [yearEvidence, evidenceItems]
  );

  // Populate per-rule stats from full-year yearEvidence when available, else fallback to evidenceItems
  const ruleStats = useMemo(() => {
    const map = new Map<string, { count: number; totalAmount: number }>();
    if (yearEvidence?.ruleStats) {
      for (const [ruleId, st] of Object.entries(yearEvidence.ruleStats)) {
        map.set(ruleId, {
          count: st.count || 0,
          totalAmount: st.totalAmount || 0,
        });
      }
      return map;
    }
    for (const item of evidenceItems) {
      const existing = map.get(item.ruleId) || { count: 0, totalAmount: 0 };
      map.set(item.ruleId, {
        count: existing.count + 1,
        totalAmount: existing.totalAmount + (item.amount || 0),
      });
    }
    return map;
  }, [yearEvidence, evidenceItems]);

  // Rank rules dynamically by triggered count & total exposure
  const rankedRules = useMemo(() => {
    const filtered = rulesSummary.filter(
      (r) => scopeTab === 'ALL' || r.ledgerScope === scopeTab
    );
    return [...filtered].sort((a, b) => {
      const sa = ruleStats.get(a.id);
      const sb = ruleStats.get(b.id);
      const amtDiff = (sb?.totalAmount || 0) - (sa?.totalAmount || 0);
      if (amtDiff !== 0) return amtDiff;
      return (sb?.count || 0) - (sa?.count || 0);
    });
  }, [rulesSummary, ruleStats, scopeTab]);

  const formatNairaShort = (amt: number) => {
    if (amt >= 1e12) return `₦${(amt / 1e12).toFixed(2)}T`;
    if (amt >= 1e9) return `₦${(amt / 1e9).toFixed(2)}B`;
    if (amt >= 1e6) return `₦${(amt / 1e6).toFixed(2)}M`;
    return `₦${amt.toLocaleString()}`;
  };

  return (
    <div
      className="dossier-card"
      style={{
        padding: '1.25rem',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        position: 'relative',
      }}
    >
      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            marginBottom: '0.75rem',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
              <h3
                className="font-editorial"
                style={{ fontSize: '1.08rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}
              >
                Evidence Engine v3.0 Rule Matrix
              </h3>
              <span
                className="font-mono"
                style={{
                  fontSize: '0.62rem',
                  fontWeight: 700,
                  backgroundColor: 'var(--emerald-bg)',
                  color: 'var(--banner-green-text)',
                  border: '1px solid var(--emerald-border)',
                  padding: '0.1rem 0.42rem',
                  borderRadius: '4px',
                }}
              >
                22 Rules · 6 Ledgers Joined
              </span>
            </div>
            <p style={{ fontSize: '0.74rem', color: 'var(--text-muted)', margin: '0.18rem 0 0' }}>
              {realEvidenceCount.toLocaleString()} rule findings ({crossLedgerFindingsCount.toLocaleString()} cross-ledger) ·{' '}
              {effectiveCompoundCount > 0 ? `${effectiveCompoundCount.toLocaleString()} flagged projects · ` : ''}
              {realClustersCount.toLocaleString()} duplicate clusters · {availableYearsCount} years indexed
            </p>
          </div>
          {selectedRuleId && onSelectRule && (
            <button
              type="button"
              onClick={() => onSelectRule(null)}
              style={{
                padding: '0.2rem 0.55rem',
                borderRadius: '4px',
                border: '1px solid var(--border-subtle)',
                backgroundColor: 'var(--bg-canvas)',
                fontSize: '0.7rem',
                fontWeight: 600,
                color: 'var(--text-primary)',
                cursor: 'pointer',
              }}
            >
              Clear Filter
            </button>
          )}
        </div>

        {/* Scope Filter Pills */}
        <div style={{ display: 'flex', gap: '0.35rem', marginBottom: '0.65rem', flexWrap: 'wrap' }}>
          {(
            [
              { id: 'ALL', label: `All Rules (${totalRulesCount})` },
              { id: 'CROSS_LEDGER', label: '6 Cross-Ledger Rules' },
              { id: 'TEXT_AND_DOMAIN', label: '16 Text & Mandate Rules' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScopeTab(tab.id)}
              style={{
                padding: '0.24rem 0.55rem',
                borderRadius: '5px',
                border: '1px solid var(--border-subtle)',
                backgroundColor: scopeTab === tab.id ? '#091017' : 'var(--bg-canvas)',
                color: scopeTab === tab.id ? '#ffffff' : 'var(--text-secondary)',
                fontSize: '0.69rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          {rankedRules.slice(0, 6).map((rule) => {
            const stat = ruleStats.get(rule.id);
            const isSelected = selectedRuleId === rule.id;
            const isCross = rule.ledgerScope === 'CROSS_LEDGER';
            const sevColor =
              rule.severity === 'high' ? '#b91c1c' : rule.severity === 'medium' ? '#b45309' : '#475569';
            const sevBg =
              rule.severity === 'high' ? '#fef2f2' : rule.severity === 'medium' ? '#fffbeb' : '#f1f5f9';

            return (
              <button
                key={rule.id}
                type="button"
                onClick={() => onSelectRule?.(isSelected ? null : rule.id)}
                style={{
                  width: '100%',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.6rem',
                  padding: '0.45rem 0.6rem',
                  borderRadius: '6px',
                  border: isSelected ? '1px solid var(--accent-primary)' : '1px solid transparent',
                  backgroundColor: isSelected ? 'var(--emerald-bg)' : 'transparent',
                  borderBottom: isSelected ? '1px solid var(--accent-primary)' : '1px solid var(--border-subtle)',
                  cursor: onSelectRule ? 'pointer' : 'default',
                  textAlign: 'left',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0, flex: 1 }}>
                  <span
                    style={{
                      fontSize: '0.6rem',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      padding: '0.1rem 0.35rem',
                      borderRadius: '4px',
                      backgroundColor: sevBg,
                      color: sevColor,
                      flexShrink: 0,
                    }}
                  >
                    {rule.severity}
                  </span>
                  {isCross && (
                    <span
                      className="font-mono"
                      style={{
                        fontSize: '0.58rem',
                        fontWeight: 700,
                        padding: '0.08rem 0.34rem',
                        borderRadius: '4px',
                        backgroundColor: 'var(--blue-bg)',
                        color: 'var(--blue-primary)',
                        border: '1px solid var(--blue-border)',
                        flexShrink: 0,
                      }}
                    >
                      6-LEDGER
                    </span>
                  )}
                  <span
                    style={{
                      fontSize: '0.79rem',
                      fontWeight: 600,
                      color: 'var(--text-primary)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {rule.name}
                  </span>
                </div>

                <span
                  className="font-mono tabular-nums"
                  style={{
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: stat?.count ? 'var(--text-primary)' : 'var(--text-muted)',
                    flexShrink: 0,
                  }}
                >
                  {stat?.count
                    ? `${stat.count.toLocaleString()} (${formatNairaShort(stat.totalAmount)})`
                    : '0 matches'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingTop: '0.75rem',
          borderTop: '1px solid var(--border-subtle)',
          marginTop: '0.5rem',
        }}
      >
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            fontSize: '0.78rem',
            color: 'var(--accent-primary)',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.3rem',
          }}
        >
          <SlidersHorizontal size={13} />
          <span>Inspect all {totalRulesCount} active rule criteria (16 Domain + 6 Cross-Ledger) →</span>
        </button>
      </div>

      {/* Active Rules Full-Page Registry */}
      {modalOpen && (
        <FullPageOverlay
          eyebrow="Deterministic Transparency Rule Registry v3.0"
          title={`All ${totalRulesCount} Active Forensic Rules (16 Domain + 6 Cross-Ledger)`}
          subtitle="Click any rule to filter the Evidence Findings Ledger below."
          onClose={() => setModalOpen(false)}
          maxWidth="1160px"
          zIndex={9100}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            {rulesSummary.map((r) => {
              const stat = ruleStats.get(r.id);
              const isCross = r.ledgerScope === 'CROSS_LEDGER';
              return (
                <div
                  key={r.id}
                  onClick={() => {
                    onSelectRule?.(r.id);
                    setModalOpen(false);
                  }}
                  style={{
                    padding: '0.9rem 1.1rem',
                    backgroundColor: isCross ? 'var(--blue-bg)' : 'var(--card-bg)',
                    border: isCross ? '1px solid var(--blue-border)' : '1px solid var(--border-subtle)',
                    borderRadius: '10px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '1rem',
                    flexWrap: 'wrap',
                    cursor: onSelectRule ? 'pointer' : 'default',
                  }}
                >
                  <div style={{ flex: 1, minWidth: '240px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.25rem', flexWrap: 'wrap' }}>
                      <span
                        className="font-mono"
                        style={{
                          fontSize: '0.67rem',
                          backgroundColor: 'var(--bg-secondary)',
                          color: 'var(--text-primary)',
                          border: '1px solid var(--border-subtle)',
                          fontWeight: 700,
                          padding: '0.12rem 0.45rem',
                          borderRadius: '4px',
                        }}
                      >
                        {r.id} (v{r.version})
                      </span>
                      <span
                        style={{
                          fontSize: '0.66rem',
                          backgroundColor:
                            r.severity === 'high' ? 'var(--badge-high-bg)' : r.severity === 'medium' ? 'var(--orange-bg)' : 'var(--bg-secondary)',
                          color:
                            r.severity === 'high' ? 'var(--badge-high-text)' : r.severity === 'medium' ? 'var(--badge-medium-text)' : 'var(--text-secondary)',
                          fontWeight: 700,
                          padding: '0.12rem 0.45rem',
                          borderRadius: '4px',
                          textTransform: 'capitalize',
                        }}
                      >
                        {r.severity} Severity
                      </span>
                      {isCross && (
                        <span
                          className="font-mono"
                          style={{
                            fontSize: '0.64rem',
                            backgroundColor: 'var(--card-bg)',
                            color: 'var(--blue-primary)',
                            border: '1px solid var(--blue-border)',
                            fontWeight: 700,
                            padding: '0.12rem 0.45rem',
                            borderRadius: '4px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                          }}
                        >
                          <Layers size={10} /> CROSS-LEDGER FORENSIC RULE
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {r.name}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.15rem', lineHeight: 1.45 }}>
                      {r.description}
                    </div>
                  </div>

                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div className="font-mono tabular-nums" style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--accent-primary)' }}>
                      {stat ? `${stat.count.toLocaleString()} Items (${formatNairaShort(stat.totalAmount)})` : '0 Findings'}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {r.category}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </FullPageOverlay>
      )}
    </div>
  );
};
