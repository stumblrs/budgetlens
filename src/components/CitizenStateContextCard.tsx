import React, { useMemo, useState } from 'react';
import { Building2, ChevronDown, ChevronUp, Landmark, MapPin } from 'lucide-react';
import { STATE_FISCAL_SERIES } from '../data/stateFiscalSeries';
import { STATE_GEOGRAPHY } from '../data/stateGeography';
import { STATE_SDG_INDICATORS } from '../data/sdgFiscalOutcomes';
import { ZIP_2026_PROJECTS } from '../data/zip2026RepealEnact';

interface Props {
  stateFilter: string;
  areaQuery: string;
}

function normalizeStateName(raw: string): { short: string; sdgKey: string; searchTokens: string[] } {
  const s = (raw || '').trim();
  const low = s.toLowerCase();
  if (low === 'fct' || low.includes('federal capital') || low.includes('abuja')) {
    return { short: 'FCT', sdgKey: 'Federal Capital Territory', searchTokens: ['fct', 'abuja'] };
  }
  return { short: s, sdgKey: s, searchTokens: [low] };
}

function getLatestValue(
  rows: Array<{ year: number; valuesNairaB: Record<string, number> }>,
  stateKey: string
): { year: number; value: number } | null {
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    const row = rows[i];
    const val = row.valuesNairaB[stateKey];
    if (typeof val === 'number' && Number.isFinite(val)) {
      return { year: row.year, value: val };
    }
  }
  return null;
}

function getLatestSdgValue(
  key: 'mpi' | 'electricity' | 'water' | 'bribery',
  sdgStateKey: string
): { year: number; value: number } | null {
  const meta = STATE_SDG_INDICATORS[key];
  for (let i = meta.years.length - 1; i >= 0; i -= 1) {
    const yr = meta.years[i];
    const val = meta.byYear[yr]?.[sdgStateKey];
    if (typeof val === 'number' && Number.isFinite(val)) {
      return { year: yr, value: val };
    }
  }
  return null;
}

function fmtBillion(b: number): string {
  if (!Number.isFinite(b)) return '—';
  if (b >= 1000) return `₦${(b / 1000).toFixed(2)}T`;
  return `₦${b.toFixed(1)}B`;
}

function fmtNairaCompact(amt: number): string {
  if (!amt || !Number.isFinite(amt)) return '₦0';
  if (amt >= 1e9) return `₦${(amt / 1e9).toFixed(2)}B`;
  if (amt >= 1e6) return `₦${(amt / 1e6).toFixed(1)}M`;
  return `₦${Math.round(amt).toLocaleString('en-US')}`;
}

export const CitizenStateContextCard: React.FC<Props> = ({ stateFilter, areaQuery }) => {
  const [showZipList, setShowZipList] = useState(false);

  const isSingleState = stateFilter !== 'ALL' && Boolean(stateFilter.trim());
  const norm = useMemo(() => normalizeStateName(stateFilter), [stateFilter]);

  const stateMetrics = useMemo(() => {
    if (!isSingleState) return null;
    const igr = getLatestValue(STATE_FISCAL_SERIES.igr.rows, norm.short);
    const faac2025 = STATE_FISCAL_SERIES.faac.rows.find((r) => r.year === 2025)?.valuesNairaB[norm.short];
    const faacLatest =
      typeof faac2025 === 'number'
        ? { year: 2025, value: faac2025 }
        : getLatestValue(STATE_FISCAL_SERIES.faac.rows, norm.short);
    const domDebt = getLatestValue(STATE_FISCAL_SERIES.stateDebt.rows, norm.short);
    const extDebt = getLatestValue(STATE_FISCAL_SERIES.stateExternalDebt.rows, norm.short);
    const geo = STATE_GEOGRAPHY[norm.short];

    const igrPerKm2M = igr && geo ? (igr.value * 1000) / geo.areaKm2 : null;
    const selfReliancePct =
      igr && faacLatest && igr.value + faacLatest.value > 0
        ? (igr.value / (igr.value + faacLatest.value)) * 100
        : null;

    const mpi = getLatestSdgValue('mpi', norm.sdgKey);
    const electricity = getLatestSdgValue('electricity', norm.sdgKey);
    const water = getLatestSdgValue('water', norm.sdgKey);
    const bribery = getLatestSdgValue('bribery', norm.sdgKey);

    return {
      igr,
      faacLatest,
      domDebt,
      extDebt,
      geo,
      igrPerKm2M,
      selfReliancePct,
      mpi,
      electricity,
      water,
      bribery,
    };
  }, [isSingleState, norm]);

  const matchingZipProjects = useMemo(() => {
    const q = areaQuery.trim().toLowerCase();
    return ZIP_2026_PROJECTS.filter((p) => {
      const hay = `${p.title} ${p.agency} ${p.ministry} ${p.code}`.toLowerCase();
      if (isSingleState) {
        const stateHit = norm.searchTokens.some((tok) => hay.includes(tok));
        if (!stateHit) return false;
      }
      if (q.length >= 2) {
        return hay.includes(q);
      }
      return true;
    }).sort((a, b) => b.amountNaira - a.amountNaira);
  }, [isSingleState, norm, areaQuery]);

  const zipTotalNaira = useMemo(
    () => matchingZipProjects.reduce((sum, p) => sum + p.amountNaira, 0),
    [matchingZipProjects]
  );

  const zipNewCount = useMemo(
    () => matchingZipProjects.filter((p) => (p.status || '').toUpperCase().includes('NEW')).length,
    [matchingZipProjects]
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '0.85rem' }}>
      {/* State Fiscal Snapshot */}
      {isSingleState && stateMetrics && (
        <div
          style={{
            padding: '0.9rem 1.05rem',
            borderRadius: '10px',
            backgroundColor: 'var(--bg-secondary)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '0.6rem' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <Landmark size={14} color="#059669" />
              Your State&apos;s Money — {norm.short}
              {stateMetrics.geo ? ` (${stateMetrics.geo.zone} · ${stateMetrics.geo.areaKm2.toLocaleString('en-US')} km²)` : ''}
            </span>
            {stateMetrics.selfReliancePct !== null && (
              <span
                className="font-mono"
                style={{
                  fontSize: '0.67rem',
                  padding: '0.12rem 0.45rem',
                  borderRadius: '999px',
                  backgroundColor: 'var(--emerald-bg)',
                  color: 'var(--banner-green-text)',
                  border: '1px solid var(--emerald-border)',
                  fontWeight: 700,
                }}
              >
                IGR Self-Reliance: {stateMetrics.selfReliancePct.toFixed(1)}%
              </span>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.55rem' }}>
            <div style={{ padding: '0.55rem 0.7rem', borderRadius: '7px', backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '0.63rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                State IGR {stateMetrics.igr ? `(${stateMetrics.igr.year})` : ''}
              </div>
              <div className="font-mono tabular-nums" style={{ fontSize: '0.96rem', fontWeight: 700, color: 'var(--banner-green-text)' }}>
                {stateMetrics.igr ? fmtBillion(stateMetrics.igr.value) : '—'}
              </div>
              <div className="font-mono" style={{ fontSize: '0.64rem', color: 'var(--text-muted)' }}>
                {stateMetrics.igrPerKm2M !== null ? `₦${stateMetrics.igrPerKm2M.toFixed(1)}M / km²` : 'NBS / JTB'}
              </div>
            </div>

            <div style={{ padding: '0.55rem 0.7rem', borderRadius: '7px', backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '0.63rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                FAAC {stateMetrics.faacLatest ? `(${stateMetrics.faacLatest.year})` : ''}
              </div>
              <div className="font-mono tabular-nums" style={{ fontSize: '0.96rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                {stateMetrics.faacLatest ? fmtBillion(stateMetrics.faacLatest.value) : '—'}
              </div>
              <div className="font-mono" style={{ fontSize: '0.64rem', color: 'var(--text-muted)' }}>
                OAGF net allocation
              </div>
            </div>

            <div style={{ padding: '0.55rem 0.7rem', borderRadius: '7px', backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '0.63rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Domestic Debt {stateMetrics.domDebt ? `(${stateMetrics.domDebt.year})` : ''}
              </div>
              <div className="font-mono tabular-nums" style={{ fontSize: '0.96rem', fontWeight: 700, color: 'var(--badge-medium-text)' }}>
                {stateMetrics.domDebt ? fmtBillion(stateMetrics.domDebt.value) : '—'}
              </div>
              <div className="font-mono" style={{ fontSize: '0.64rem', color: 'var(--text-muted)' }}>
                DMO as at Q2 2026
              </div>
            </div>

            <div style={{ padding: '0.55rem 0.7rem', borderRadius: '7px', backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '0.63rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                External Debt {stateMetrics.extDebt ? `(${stateMetrics.extDebt.year})` : ''}
              </div>
              <div className="font-mono tabular-nums" style={{ fontSize: '0.96rem', fontWeight: 700, color: 'var(--badge-high-text)' }}>
                {stateMetrics.extDebt ? `$${stateMetrics.extDebt.value.toFixed(1)}M` : '—'}
              </div>
              <div className="font-mono" style={{ fontSize: '0.64rem', color: 'var(--text-muted)' }}>
                DMO as at Q2 2026
              </div>
            </div>
          </div>

          {(stateMetrics.mpi || stateMetrics.electricity || stateMetrics.water || stateMetrics.bribery) && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginTop: '0.6rem', alignItems: 'center' }}>
              <span className="font-mono" style={{ fontSize: '0.64rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                Citizen Outcomes (NBS/SDG):
              </span>
              {stateMetrics.mpi && (
                <span className="font-mono" style={{ fontSize: '0.65rem', padding: '0.1rem 0.42rem', borderRadius: '4px', backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}>
                  MPI ({stateMetrics.mpi.year}): <strong>{stateMetrics.mpi.value.toFixed(3)}</strong>
                </span>
              )}
              {stateMetrics.electricity && (
                <span className="font-mono" style={{ fontSize: '0.65rem', padding: '0.1rem 0.42rem', borderRadius: '4px', backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}>
                  Electricity ({stateMetrics.electricity.year}): <strong>{stateMetrics.electricity.value.toFixed(1)}%</strong>
                </span>
              )}
              {stateMetrics.water && (
                <span className="font-mono" style={{ fontSize: '0.65rem', padding: '0.1rem 0.42rem', borderRadius: '4px', backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}>
                  Clean Water ({stateMetrics.water.year}): <strong>{stateMetrics.water.value.toFixed(1)}%</strong>
                </span>
              )}
              {stateMetrics.bribery && (
                <span className="font-mono" style={{ fontSize: '0.65rem', padding: '0.1rem 0.42rem', borderRadius: '4px', backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}>
                  Bribery ({stateMetrics.bribery.year}): <strong>{stateMetrics.bribery.value.toFixed(1)}%</strong>
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* FY 2026 Zonal Intervention Projects (ZIP / Constituency) */}
      <div
        style={{
          padding: '0.78rem 1rem',
          borderRadius: '10px',
          backgroundColor: 'var(--card-bg)',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <MapPin size={14} color="#059669" />
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              FY 2026 Zonal Intervention Projects (ZIP)
            </span>
            <span className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
              {matchingZipProjects.length.toLocaleString('en-US')} project(s) · {fmtNairaCompact(zipTotalNaira)}
              {matchingZipProjects.length > 0 ? ` · ${zipNewCount} NEW` : ''}
            </span>
          </div>

          {matchingZipProjects.length > 0 && (
            <button
              type="button"
              onClick={() => setShowZipList((v) => !v)}
              className="editorial-btn"
              style={{ fontSize: '0.71rem', padding: '0.24rem 0.58rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
            >
              {showZipList ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              {showZipList ? 'Hide ZIP Projects' : 'View ZIP Projects'}
            </button>
          )}
        </div>

        {showZipList && matchingZipProjects.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.42rem', marginTop: '0.65rem', maxHeight: '340px', overflowY: 'auto' }}>
            {matchingZipProjects.slice(0, 20).map((zp) => (
              <div
                key={zp.code}
                style={{
                  padding: '0.55rem 0.72rem',
                  borderRadius: '7px',
                  backgroundColor: 'var(--bg-secondary)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: '0.7rem',
                  alignItems: 'flex-start',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: 1, minWidth: '220px' }}>
                  <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', flexWrap: 'wrap', marginBottom: '0.18rem' }}>
                    <span className="font-mono" style={{ fontSize: '0.66rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                      {zp.code}
                    </span>
                    <span
                      style={{
                        fontSize: '0.63rem',
                        fontWeight: 700,
                        padding: '0.06rem 0.36rem',
                        borderRadius: '999px',
                        backgroundColor: (zp.status || '').toUpperCase().includes('NEW') ? 'var(--emerald-bg)' : 'var(--blue-bg)',
                        color: (zp.status || '').toUpperCase().includes('NEW') ? 'var(--banner-green-text)' : 'var(--blue-primary)',
                      }}
                    >
                      {zp.status || 'ENACTED'}
                    </span>
                    <span className="font-mono" style={{ fontSize: '0.64rem', color: 'var(--text-muted)' }}>
                      {zp.ministry}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-primary)', fontWeight: 600, lineHeight: 1.35 }}>
                    {zp.title}
                  </div>
                  <div style={{ fontSize: '0.67rem', color: 'var(--text-muted)', marginTop: '0.12rem', display: 'inline-flex', alignItems: 'center', gap: '0.22rem' }}>
                    <Building2 size={10} /> {zp.agency}
                  </div>
                </div>
                <div className="font-mono tabular-nums" style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                  {fmtNairaCompact(zp.amountNaira)}
                </div>
              </div>
            ))}
            {matchingZipProjects.length > 20 && (
              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textAlign: 'center', paddingTop: '0.2rem' }}>
                Showing top 20 of {matchingZipProjects.length} matching enacted FY 2026 ZIP projects by amount.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
