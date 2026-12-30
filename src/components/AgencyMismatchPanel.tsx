import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Copy,
  Download,
  FileText,
  MapPin,
  Search,
  Split,
} from 'lucide-react';
import {
  AGENCY_MISMATCH_HEADLINE,
  CROSS_AGENCY_CLONES,
  CROSS_STATE_AGENCY_DUMPS,
  DISTINCT_CODE_SPLITS,
  TOP_GEO_DUMP_HUBS,
} from '../data/agencyMismatchIndex';
import {
  exportTabularDossierDocx,
  exportTabularDossierPdf,
  type TabularDossierSpec,
} from '../utils/documentExporter';
import { buildCanonicalPermalink } from '../utils/urlState';

type MismatchSubTab = 'geo' | 'clones' | 'splits';

function fmtNairaCompact(amt: number): string {
  if (!amt || !Number.isFinite(amt)) return '₦0';
  if (amt >= 1e12) return `₦${(amt / 1e12).toFixed(2)}T`;
  if (amt >= 1e9) return `₦${(amt / 1e9).toFixed(2)}B`;
  if (amt >= 1e6) return `₦${(amt / 1e6).toFixed(1)}M`;
  return `₦${Math.round(amt).toLocaleString('en-US')}`;
}

export const AgencyMismatchPanel: React.FC = () => {
  const [subTab, setSubTab] = useState<MismatchSubTab>('geo');
  const [query, setQuery] = useState('');
  const [yearFilter, setYearFilter] = useState<string>('ALL');
  const [visibleCount, setVisibleCount] = useState(25);
  const [exporting, setExporting] = useState<'pdf' | 'docx' | null>(null);

  const availableYears = useMemo(() => {
    const s = new Set<number>();
    CROSS_STATE_AGENCY_DUMPS.forEach((x) => s.add(x.year));
    CROSS_AGENCY_CLONES.forEach((x) => s.add(x.year));
    DISTINCT_CODE_SPLITS.forEach((x) => s.add(x.year));
    return Array.from(s).sort((a, b) => b - a);
  }, []);

  const filteredGeo = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CROSS_STATE_AGENCY_DUMPS.filter((x) => {
      if (yearFilter !== 'ALL' && String(x.year) !== yearFilter) return false;
      if (!q) return true;
      return `${x.agency} ${x.title} ${x.code} ${x.agencyStates.join(' ')} ${x.targetStates.join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [query, yearFilter]);

  const filteredClones = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CROSS_AGENCY_CLONES.filter((x) => {
      if (yearFilter !== 'ALL' && String(x.year) !== yearFilter) return false;
      if (!q) return true;
      return `${x.title} ${x.agencies.join(' ')} ${x.codes.join(' ')}`.toLowerCase().includes(q);
    });
  }, [query, yearFilter]);

  const filteredSplits = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DISTINCT_CODE_SPLITS.filter((x) => {
      if (yearFilter !== 'ALL' && String(x.year) !== yearFilter) return false;
      if (!q) return true;
      return `${x.agency} ${x.title} ${x.distinctCodes.join(' ')}`.toLowerCase().includes(q);
    });
  }, [query, yearFilter]);

  const handleExport = async (fmt: 'pdf' | 'docx') => {
    setExporting(fmt);
    try {
      const spec: TabularDossierSpec = {
        filenameBase: 'BudgetLens_Agency_Dumping_And_Mismatch_Dossier_1999_2026',
        eyebrow: 'BUDGETLENS FORENSIC DISCOVERY | AGENCY DUMPING & MISMATCH (1999–2026)',
        title: 'Cross-State Agency Dumping, Cross-Agency Clones & Distinct-Code Splits',
        subtitle: `Filter: ${yearFilter === 'ALL' ? 'All Years (1999–2026)' : `FY ${yearFilter}`}${query.trim() ? ` | Query="${query.trim()}"` : ''}`,
        orientation: 'landscape',
        metadata: [
          { label: 'Cross-State Dumps', value: `${AGENCY_MISMATCH_HEADLINE.geoDumpCount} items (${fmtNairaCompact(AGENCY_MISMATCH_HEADLINE.geoDumpTotalNaira)})` },
          { label: 'Cross-Agency Clones', value: `${AGENCY_MISMATCH_HEADLINE.crossCloneCount} clusters (${fmtNairaCompact(AGENCY_MISMATCH_HEADLINE.crossCloneTotalNaira)})` },
          { label: 'Distinct-Code Splits', value: `${AGENCY_MISMATCH_HEADLINE.distinctSplitCount} clusters (${fmtNairaCompact(AGENCY_MISMATCH_HEADLINE.distinctSplitTotalNaira)})` },
        ],
        kpis: [
          { label: 'Combined Exposure', value: fmtNairaCompact(AGENCY_MISMATCH_HEADLINE.combinedTotalNaira), subtext: 'Verified v2 sweep' },
          { label: 'Cross-State Dumps', value: String(filteredGeo.length), subtext: 'Non-FCT anchored agencies' },
          { label: 'Cross-Agency Clones', value: String(filteredClones.length), subtext: 'Identical named project across MDAs' },
          { label: 'Distinct-Code Splits', value: String(filteredSplits.length), subtext: 'Same project, multiple ERGP codes' },
        ],
        narrative:
          'Generated from a cleaned v2 forensic sweep across 151,794 actionable capital rows (1999–2026). Garbage agency strings, institution roll-ups, multi-document overlaps, FCT national headquarters, and statutory River Basin multi-state zones are excluded.',
        tables: [
          {
            heading: 'Cross-State Agency-to-Project Mismatches (Top 60 Matching)',
            columns: ['FY', 'Code', 'Anchored Agency (Home)', 'Target State(s)', 'Project Description', 'Amount (NGN)'],
            rows: filteredGeo.slice(0, 60).map((x) => [
              `FY ${x.year}`,
              x.code || 'CAP',
              `${x.agency.slice(0, 44)} (${x.agencyStates.join('/')})`,
              x.targetStates.join(', '),
              x.title.slice(0, 95),
              fmtNairaCompact(x.amountNaira),
            ]),
            rightAlignColumns: [5],
          },
          {
            heading: 'Named Cross-Agency Project Clones (Same Year, >= 2 Ministries)',
            columns: ['FY', 'MDAs', 'Project Description', 'Executing Ministries', 'Combined (NGN)'],
            rows: filteredClones.slice(0, 40).map((x) => [
              `FY ${x.year}`,
              String(x.agencyCount),
              x.title.slice(0, 90),
              x.agencies.map((a) => a.slice(0, 28)).join(' | '),
              fmtNairaCompact(x.totalAmountNaira),
            ]),
            rightAlignColumns: [4],
          },
          {
            heading: 'Same-Agency Distinct-Code Identical Splits (Same Year)',
            columns: ['FY', 'Codes', 'Agency', 'Project Description', 'Distinct Codes', 'Combined (NGN)'],
            rows: filteredSplits.slice(0, 40).map((x) => [
              `FY ${x.year}`,
              String(x.codeCount),
              x.agency.slice(0, 36),
              x.title.slice(0, 80),
              x.distinctCodes.join(', '),
              fmtNairaCompact(x.totalAmountNaira),
            ]),
            rightAlignColumns: [5],
          },
        ],
        permalink: buildCanonicalPermalink({ tab: 'evidence' }),
        footnote:
          'Source: BudgetLens cleaned v2 forensic sweep across Nigerian Federal Appropriation Schedules (1999–2026) and enacted FY 2026 ZIP records.',
      };
      if (fmt === 'pdf') await exportTabularDossierPdf(spec);
      else await exportTabularDossierDocx(spec);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="dossier-card" style={{ padding: '1.15rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--badge-high-text)', marginBottom: '0.2rem' }}>
            <AlertTriangle size={13} /> Verified Structural Anomaly Sweep · 1999–2026
          </div>
          <h3 className="font-editorial" style={{ margin: 0, fontSize: '1.18rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Agency Dumping, Cross-Agency Clones &amp; Split-Code Allocations
          </h3>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
            High-confidence structural anomalies across 151,794 cleaned capital rows — FCT national HQ agencies, statutory River Basin zones, institution roll-ups, and generic chart-of-accounts labels excluded.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => handleExport('pdf')}
            disabled={exporting !== null}
            className="editorial-btn-primary"
            style={{ fontSize: '0.74rem', padding: '0.32rem 0.65rem' }}
          >
            <FileText size={12} /> {exporting === 'pdf' ? 'Preparing...' : 'Dossier PDF'}
          </button>
          <button
            type="button"
            onClick={() => handleExport('docx')}
            disabled={exporting !== null}
            className="editorial-btn"
            style={{ fontSize: '0.74rem', padding: '0.32rem 0.65rem' }}
          >
            <Download size={12} color="#059669" /> {exporting === 'docx' ? 'Preparing...' : 'Dossier DOCX'}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.6rem' }}>
        <div style={{ padding: '0.65rem 0.8rem', borderRadius: '8px', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--rose-border)' }}>
          <div style={{ fontSize: '0.64rem', fontWeight: 700, color: 'var(--badge-high-text)', textTransform: 'uppercase' }}>Cross-State Dumps</div>
          <div className="font-mono tabular-nums" style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            {AGENCY_MISMATCH_HEADLINE.geoDumpCount} items
          </div>
          <div className="font-mono" style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
            {fmtNairaCompact(AGENCY_MISMATCH_HEADLINE.geoDumpTotalNaira)} · Non-FCT agencies
          </div>
        </div>
        <div style={{ padding: '0.65rem 0.8rem', borderRadius: '8px', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--amber-border)' }}>
          <div style={{ fontSize: '0.64rem', fontWeight: 700, color: 'var(--badge-medium-text)', textTransform: 'uppercase' }}>Cross-Agency Clones</div>
          <div className="font-mono tabular-nums" style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            {AGENCY_MISMATCH_HEADLINE.crossCloneCount} clusters
          </div>
          <div className="font-mono" style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
            {fmtNairaCompact(AGENCY_MISMATCH_HEADLINE.crossCloneTotalNaira)} · ≥2 ministries
          </div>
        </div>
        <div style={{ padding: '0.65rem 0.8rem', borderRadius: '8px', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-strong)' }}>
          <div style={{ fontSize: '0.64rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Distinct-Code Splits</div>
          <div className="font-mono tabular-nums" style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            {AGENCY_MISMATCH_HEADLINE.distinctSplitCount} clusters
          </div>
          <div className="font-mono" style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
            {fmtNairaCompact(AGENCY_MISMATCH_HEADLINE.distinctSplitTotalNaira)} · Same MDA/yr
          </div>
        </div>
        <div style={{ padding: '0.65rem 0.8rem', borderRadius: '8px', backgroundColor: 'var(--emerald-bg)', border: '1px solid var(--emerald-border)' }}>
          <div style={{ fontSize: '0.64rem', fontWeight: 700, color: 'var(--banner-green-text)', textTransform: 'uppercase' }}>Combined Exposure</div>
          <div className="font-mono tabular-nums" style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--banner-green-text)' }}>
            {fmtNairaCompact(AGENCY_MISMATCH_HEADLINE.combinedTotalNaira)}
          </div>
          <div className="font-mono" style={{ fontSize: '0.67rem', color: 'var(--banner-green-text)' }}>
            1999–2026 verified v2
          </div>
        </div>
      </div>

      {/* Controls */}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ display: 'inline-flex', gap: '0.35rem', flexWrap: 'wrap' }}>
          {(
            [
              { id: 'geo', label: `Cross-State Dumps (${filteredGeo.length})`, icon: <MapPin size={12} /> },
              { id: 'clones', label: `Cross-Agency Clones (${filteredClones.length})`, icon: <Copy size={12} /> },
              { id: 'splits', label: `Distinct-Code Splits (${filteredSplits.length})`, icon: <Split size={12} /> },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => { setSubTab(t.id); setVisibleCount(25); }}
              className={subTab === t.id ? 'editorial-btn-primary' : 'editorial-btn'}
              style={{ fontSize: '0.73rem', padding: '0.3rem 0.62rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', flex: '1 1 220px' }}>
          <Search size={13} style={{ position: 'absolute', left: '0.6rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setVisibleCount(25); }}
            placeholder="Search agency, state, road, ERGP code..."
            style={{
              width: '100%',
              padding: '0.38rem 0.65rem 0.38rem 1.85rem',
              borderRadius: '7px',
              border: '1px solid var(--border-color)',
              backgroundColor: 'var(--bg-secondary)',
              color: 'var(--text-primary)',
              fontSize: '0.78rem',
            }}
          />
        </div>

        <select
          value={yearFilter}
          onChange={(e) => { setYearFilter(e.target.value); setVisibleCount(25); }}
          aria-label="Filter anomalies by year"
          style={{
            padding: '0.38rem 0.6rem',
            borderRadius: '7px',
            border: '1px solid var(--border-color)',
            backgroundColor: 'var(--bg-secondary)',
            color: 'var(--text-primary)',
            fontSize: '0.76rem',
          }}
        >
          <option value="ALL">All Years</option>
          {availableYears.map((yr) => (
            <option key={yr} value={String(yr)}>FY {yr}</option>
          ))}
        </select>
      </div>

      {/* Top Agency Dumping Hubs strip on Geo sub-tab */}
      {subTab === 'geo' && TOP_GEO_DUMP_HUBS.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
          <span className="font-mono" style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
            Top Out-of-State Hubs:
          </span>
          {TOP_GEO_DUMP_HUBS.slice(0, 6).map((h) => (
            <button
              key={h.agency}
              type="button"
              onClick={() => { setQuery(h.agency.slice(0, 26)); setVisibleCount(25); }}
              className="font-mono"
              style={{
                fontSize: '0.64rem',
                padding: '0.14rem 0.45rem',
                borderRadius: '5px',
                border: '1px solid var(--border-subtle)',
                backgroundColor: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                cursor: 'pointer',
              }}
              title={`Filter to ${h.agency}`}
            >
              {h.agency.slice(0, 32)}{h.agency.length > 32 ? '…' : ''} · {h.count} ({fmtNairaCompact(h.totalAmountNaira)})
            </button>
          ))}
        </div>
      )}

      {/* SUB-TAB 1: CROSS-STATE AGENCY DUMPS */}
      {subTab === 'geo' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {filteredGeo.slice(0, visibleCount).map((x, idx) => (
            <div
              key={`${x.year}-${x.code}-${idx}`}
              style={{
                padding: '0.68rem 0.85rem',
                borderRadius: '8px',
                backgroundColor: 'var(--bg-secondary)',
                border: '1px solid var(--border-subtle)',
                borderLeft: '3px solid #dc2626',
                display: 'flex',
                justifyContent: 'space-between',
                gap: '0.75rem',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ flex: 1, minWidth: '240px' }}>
                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '0.22rem' }}>
                  <span className="font-mono" style={{ fontSize: '0.66rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                    FY {x.year} · {x.code || 'CAP'}
                  </span>
                  <span className="font-mono" style={{ fontSize: '0.64rem', padding: '0.08rem 0.4rem', borderRadius: '999px', backgroundColor: 'var(--badge-high-bg)', color: 'var(--badge-high-text)', fontWeight: 700 }}>
                    {x.agencyStates.join('/')} → {x.targetStates.join(', ')}
                  </span>
                  {x.source === 'ZIP_CAPITAL' && (
                    <span className="font-mono" style={{ fontSize: '0.62rem', padding: '0.08rem 0.36rem', borderRadius: '4px', backgroundColor: 'var(--orange-bg)', color: 'var(--badge-medium-text)', fontWeight: 700 }}>
                      2026 ZIP
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.38 }}>
                  {x.title}
                </div>
                <div style={{ fontSize: '0.69rem', color: 'var(--text-muted)', marginTop: '0.18rem', display: 'inline-flex', alignItems: 'center', gap: '0.24rem' }}>
                  <Building2 size={11} /> {x.agency}
                </div>
              </div>
              <div className="font-mono tabular-nums" style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--badge-high-text)', whiteSpace: 'nowrap' }}>
                {fmtNairaCompact(x.amountNaira)}
              </div>
            </div>
          ))}
          {filteredGeo.length > visibleCount && (
            <button type="button" onClick={() => setVisibleCount((v) => v + 25)} className="editorial-btn" style={{ alignSelf: 'center', fontSize: '0.75rem' }}>
              Show 25 More ({filteredGeo.length - visibleCount} remaining)
            </button>
          )}
        </div>
      )}

      {/* SUB-TAB 2: CROSS-AGENCY CLONES */}
      {subTab === 'clones' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {filteredClones.slice(0, visibleCount).map((x, idx) => (
            <div
              key={`${x.year}-clone-${idx}`}
              style={{
                padding: '0.68rem 0.85rem',
                borderRadius: '8px',
                backgroundColor: 'var(--bg-secondary)',
                border: '1px solid var(--border-subtle)',
                borderLeft: '3px solid #d97706',
                display: 'flex',
                justifyContent: 'space-between',
                gap: '0.75rem',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ flex: 1, minWidth: '240px' }}>
                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '0.22rem' }}>
                  <span className="font-mono" style={{ fontSize: '0.66rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                    FY {x.year}
                  </span>
                  <span className="font-mono" style={{ fontSize: '0.64rem', padding: '0.08rem 0.4rem', borderRadius: '999px', backgroundColor: 'var(--orange-bg)', color: 'var(--badge-medium-text)', fontWeight: 700 }}>
                    {x.agencyCount} Different Ministries
                  </span>
                </div>
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.38 }}>
                  {x.title}
                </div>
                <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
                  {x.agencies.map((ag) => (
                    <span key={ag} style={{ fontSize: '0.65rem', padding: '0.08rem 0.4rem', borderRadius: '4px', backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }}>
                      {ag}
                    </span>
                  ))}
                </div>
              </div>
              <div className="font-mono tabular-nums" style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--badge-medium-text)', whiteSpace: 'nowrap' }}>
                {fmtNairaCompact(x.totalAmountNaira)}
              </div>
            </div>
          ))}
          {filteredClones.length > visibleCount && (
            <button type="button" onClick={() => setVisibleCount((v) => v + 25)} className="editorial-btn" style={{ alignSelf: 'center', fontSize: '0.75rem' }}>
              Show 25 More ({filteredClones.length - visibleCount} remaining)
            </button>
          )}
        </div>
      )}

      {/* SUB-TAB 3: DISTINCT-CODE SPLITS */}
      {subTab === 'splits' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {filteredSplits.slice(0, visibleCount).map((x, idx) => (
            <div
              key={`${x.year}-split-${idx}`}
              style={{
                padding: '0.68rem 0.85rem',
                borderRadius: '8px',
                backgroundColor: 'var(--bg-secondary)',
                border: '1px solid var(--border-subtle)',
                borderLeft: '3px solid #64748b',
                display: 'flex',
                justifyContent: 'space-between',
                gap: '0.75rem',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ flex: 1, minWidth: '240px' }}>
                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '0.22rem' }}>
                  <span className="font-mono" style={{ fontSize: '0.66rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                    FY {x.year}
                  </span>
                  <span className="font-mono" style={{ fontSize: '0.64rem', padding: '0.08rem 0.4rem', borderRadius: '999px', backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-strong)', color: 'var(--text-primary)', fontWeight: 700 }}>
                    {x.codeCount} Separate Codes
                  </span>
                  <span className="font-mono" style={{ fontSize: '0.63rem', color: 'var(--text-muted)' }}>
                    {x.distinctCodes.join(', ')}
                  </span>
                </div>
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.38 }}>
                  {x.title}
                </div>
                <div style={{ fontSize: '0.69rem', color: 'var(--text-muted)', marginTop: '0.18rem', display: 'inline-flex', alignItems: 'center', gap: '0.24rem' }}>
                  <Building2 size={11} /> {x.agency}
                </div>
              </div>
              <div className="font-mono tabular-nums" style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                {fmtNairaCompact(x.totalAmountNaira)}
              </div>
            </div>
          ))}
          {filteredSplits.length > visibleCount && (
            <button type="button" onClick={() => setVisibleCount((v) => v + 25)} className="editorial-btn" style={{ alignSelf: 'center', fontSize: '0.75rem' }}>
              Show 25 More ({filteredSplits.length - visibleCount} remaining)
            </button>
          )}
        </div>
      )}
    </div>
  );
};
