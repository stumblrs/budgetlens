import React, { useEffect, useState } from 'react';
import { apiUrl } from '../services/apiClient';
import {
  AlertTriangle,
  Droplets,
  Fuel,
  Landmark,
  Route,
  Search,
} from 'lucide-react';
import { ExpandableText } from './ExpandableText';
import { ContractorHistoryModal, type ContractorSummaryItem } from './ContractorHistoryModal';

type ExtractiveSubTab = 'liabilities' | 'ritc' | 'pms' | 'fasd';

interface LiabilityItem {
  id: string;
  agency: 'FIRS' | 'NUPRC';
  sheetCategory: string;
  isNnpcEntity: boolean;
  asAtDate: string;
  companyName: string;
  tin: string;
  businessArrangement: string;
  currency: 'USD' | 'NGN';
  pptAmount: number;
  citAmount: number;
  tetAmount: number;
  vatAmount: number;
  whtAmount: number;
  totalAmount: number;
  remark: string;
}

interface RitcRoadItem {
  id: string;
  sn: number;
  vendorName: string;
  tranche: string;
  paymentDate: string;
  roadDescription: string;
  fiNumber: string;
  currency: string;
  amountLocal: number;
  fxRate: number;
  amountUsd: number;
  matchedBudgetCount: number;
  matchedBudgetItems: Array<{
    id: string;
    financialYear: number;
    projectCode: string;
    projectName: string;
    mdaName: string;
    amountNaira: number;
    pdfPage: number;
  }>;
}

interface NeitiSummaryPayload {
  coverage?: { ogaYears?: string[]; ogaChunkCount?: number };
  liabilities?: {
    firs?: { asAtDate: string; usdCount: number; totalOutstandingUsd: number; ngnCount: number; totalOutstandingNgn: number };
    nuprc?: { asAtDate: string; recordCount: number; operatorPositiveAndNetUsd: number; operatorPositiveAndNetNgn: number; summarySheet?: Array<{ category: string; usdAmount: number; ngnAmount: number }> };
  };
  ritcRoads?: { totalPaymentsCount: number; uniqueVendors: number; totalLocalNgn: number; totalUsd: number; worksOverlapCount: number; worksOverlapNgn: number };
  pmsImportation?: { cargoCount: number; totalOutturnMt: number; periodSummaries?: Array<{ sheetName: string; cargoCount: number; totalOutturnMt: number }> };
  crudeLifting?: {
    '2022Top'?: Array<{ company: string; totalBarrels: number }>;
    '2023Top'?: Array<{ company: string; totalBarrels: number }>;
  };
  jvCostAssessment2023?: Array<{
    sn: number;
    companyPair: string;
    assets: string;
    terminal: string;
    approvedBudgetUsd: number;
    nnpclAssociatedCostUsd: number;
    totalProductionBbl: number;
  }>;
}

interface FasdSummaryPayload {
  reports?: Array<{ period: string; title: string; pages: number; chunkCount: number }>;
  totalChunks?: number;
  statutoryEntitiesCovered?: string[];
  remediationHighlights?: string[];
}

interface AuditSearchHit {
  doc_id: string;
  doc_title: string;
  doc_family: string;
  audit_years: string;
  page_number: number;
  excerpt: string;
}

function fmtCurr(amt: number, curr: string): string {
  const abs = Math.abs(amt || 0);
  const sym = curr === 'USD' ? '$' : '₦';
  if (abs >= 1e12) return `${sym}${(amt / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sym}${(amt / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sym}${(amt / 1e6).toFixed(2)}M`;
  return `${sym}${Math.round(amt).toLocaleString('en-US')}`;
}

const PMS_WINDOW_LABELS: Record<string, string> = {
  'NNPCImport_Jan-Jun_22_Monthly': 'Jan–Jun 2022',
  'NNPCImport_Jul-Dec_22_Monthly': 'Jul–Dec 2022',
  NNPCImport_JanMay_23_Monthly: 'Jan–May 2023',
  'NNPCIMport_Jun-Aug_23_Monthly': 'Jun–Aug 2023',
  'NNPCImport_Sep-Dec_23_Monthly': 'Sep–Dec 2023',
};

function formatPmsWindow(sheetName: string): string {
  return PMS_WINDOW_LABELS[sheetName] || sheetName.replace(/^NNPCIM?port_?/i, '').replace(/_/g, ' ').trim();
}

export const ExtractiveAndFaacExplorer: React.FC = () => {
  const [subTab, setSubTab] = useState<ExtractiveSubTab>('liabilities');
  const [summary, setSummary] = useState<NeitiSummaryPayload | null>(null);
  const [fasd, setFasd] = useState<FasdSummaryPayload | null>(null);
  const [loading, setLoading] = useState(true);

  // Liabilities filters
  const [liabAgency, setLiabAgency] = useState<'ALL' | 'FIRS' | 'NUPRC' | 'NNPC_SUBSET'>('ALL');
  const [liabCurrency, setLiabCurrency] = useState<'ALL' | 'USD' | 'NGN'>('ALL');
  const [liabQuery, setLiabQuery] = useState('');
  const [liabItems, setLiabItems] = useState<LiabilityItem[]>([]);
  const [liabTotal, setLiabTotal] = useState(0);
  const [liabLoadingMore, setLiabLoadingMore] = useState(false);

  // RITC filters & contractor dossier modal
  const [ritcQuery, setRitcQuery] = useState('');
  const [dualFundedOnly, setDualFundedOnly] = useState(false);
  const [ritcItems, setRitcItems] = useState<RitcRoadItem[]>([]);
  const [ritcTotal, setRitcTotal] = useState(0);
  const [selectedContractor, setSelectedContractor] = useState<ContractorSummaryItem | null>(null);
  const [expandedRitcId, setExpandedRitcId] = useState<string | number | null>(null);

  // Audit corpus search
  const [auditQuery, setAuditQuery] = useState('FAAC NDDC derivation shortfall');
  const [auditFamily, setAuditFamily] = useState<'ALL' | 'NEITI_OGA' | 'NEITI_FASD'>('ALL');
  const [auditHits, setAuditHits] = useState<AuditSearchHit[]>([]);
  const [searchingAudit, setSearchingAudit] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch(apiUrl('/api/v1/neiti/summary')).then((r) => (r.ok ? r.json() : null)),
      fetch(apiUrl('/api/v1/neiti/fasd')).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([sumRes, fasdRes]) => {
        if (!active) return;
        if (sumRes?.ok) setSummary(sumRes);
        if (fasdRes?.ok) setFasd(fasdRes);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const buildLiabQuery = (offsetVal: number) => {
    const params = new URLSearchParams({ limit: '60', offset: String(offsetVal) });
    if (liabAgency === 'NNPC_SUBSET') {
      params.set('agency', 'NUPRC');
      params.set('nnpc_only', '1');
    } else if (liabAgency !== 'ALL') {
      params.set('agency', liabAgency);
    }
    if (liabCurrency !== 'ALL') params.set('currency', liabCurrency);
    if (liabQuery.trim()) params.set('q', liabQuery.trim());
    return params.toString();
  };

  useEffect(() => {
    let active = true;
    fetch(apiUrl(`/api/v1/neiti/liabilities?${buildLiabQuery(0)}`))
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (!active || !res?.ok) return;
        setLiabItems(res.items || []);
        setLiabTotal(Number(res.totalMatches || 0));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [liabAgency, liabCurrency, liabQuery]);

  const loadMoreLiabilities = () => {
    if (liabLoadingMore || liabItems.length >= liabTotal) return;
    setLiabLoadingMore(true);
    fetch(apiUrl(`/api/v1/neiti/liabilities?${buildLiabQuery(liabItems.length)}`))
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (res?.ok && Array.isArray(res.items)) {
          setLiabItems((prev) => [...prev, ...res.items]);
          setLiabTotal(Number(res.totalMatches ?? liabTotal));
        }
        setLiabLoadingMore(false);
      })
      .catch(() => setLiabLoadingMore(false));
  };

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ limit: '100', offset: '0' });
    if (dualFundedOnly) params.set('dual_funded_only', '1');
    if (ritcQuery.trim()) params.set('q', ritcQuery.trim());
    fetch(apiUrl(`/api/v1/neiti/ritc-roads?${params.toString()}`))
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (!active || !res?.ok) return;
        setRitcItems(res.items || []);
        setRitcTotal(Number(res.totalMatches || 0));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [ritcQuery, dualFundedOnly]);

  const runAuditSearch = () => {
    const q = auditQuery.trim();
    if (!q) return;
    setSearchingAudit(true);
    const params = new URLSearchParams({ q, family: auditFamily, limit: '25' });
    fetch(apiUrl(`/api/v1/neiti/search?${params.toString()}`))
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        setAuditHits(res?.items || []);
        setSearchingAudit(false);
      })
      .catch(() => setSearchingAudit(false));
  };

  useEffect(() => {
    if (subTab === 'fasd' && auditHits.length === 0) {
      runAuditSearch();
    }
  }, [subTab]);

  if (loading) {
    return (
      <div className="card" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
        Loading extractive revenue, road tax-credit, and statutory disbursement ledgers...
      </div>
    );
  }

  const firs = summary?.liabilities?.firs;
  const nuprc = summary?.liabilities?.nuprc;
  const ritcStats = summary?.ritcRoads;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      {/* Header Banner */}
      <div
        className="card"
        style={{
          padding: '1.25rem 1.35rem',
          background: 'linear-gradient(135deg, #064e3b 0%, #0f172a 100%)',
          color: '#ffffff',
          border: '1px solid #047857',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem' }}>
          <Droplets size={18} color="#34d399" />
          <span className="font-mono" style={{ fontSize: '0.72rem', fontWeight: 700, color: '#6ee7b7', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            NEITI Extractive Audits (1999–2023) &amp; FAAC Statutory Disbursements (2012–2023)
          </span>
        </div>
        <h2 className="font-editorial" style={{ margin: 0, fontSize: '1.4rem', fontWeight: 700, color: '#ffffff' }}>
          Extractive Revenue, Road Tax Credits &amp; FAAC Ledger
        </h2>
        <p style={{ margin: '0.35rem 0 0', fontSize: '0.84rem', color: '#d1fae5', maxWidth: '820px', lineHeight: 1.5 }}>
          Revenue-side accountability mirror pairing NEITI Oil &amp; Gas and FASD statutory allocation audits with FIRS/NUPRC unpaid corporate arrears, NNPC Road Infrastructure Tax-Credit tranches, and Federal Works budget lines.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '0.65rem', marginTop: '1rem' }}>
          <div style={{ padding: '0.7rem 0.85rem', borderRadius: '8px', backgroundColor: 'rgba(255,255,255,0.09)' }}>
            <div style={{ fontSize: '0.68rem', color: '#a7f3d0', fontWeight: 600 }}>FIRS ARREARS (AS AT {firs?.asAtDate || '2024-06-30'})</div>
            <div className="font-mono tabular-nums" style={{ fontSize: '1.15rem', fontWeight: 800, color: '#ffffff' }}>
              {firs ? fmtCurr(firs.totalOutstandingUsd, 'USD') : '—'}
            </div>
            <div style={{ fontSize: '0.68rem', color: '#d1fae5' }}>
              + {firs ? fmtCurr(firs.totalOutstandingNgn, 'NGN') : '—'} ({(firs?.usdCount || 0) + (firs?.ngnCount || 0)} companies)
            </div>
          </div>

          <div style={{ padding: '0.7rem 0.85rem', borderRadius: '8px', backgroundColor: 'rgba(245, 158, 11, 0.22)', border: '1px solid rgba(253, 230, 138, 0.35)' }}>
            <div style={{ fontSize: '0.68rem', color: '#fde68a', fontWeight: 700 }}>NUPRC OIL &amp; GAS BALANCES (AS AT {nuprc?.asAtDate || '2024-08-31'})</div>
            <div className="font-mono tabular-nums" style={{ fontSize: '1.15rem', fontWeight: 800, color: '#ffffff' }}>
              {nuprc ? fmtCurr(nuprc.operatorPositiveAndNetUsd, 'USD') : '—'}
            </div>
            <div style={{ fontSize: '0.68rem', color: '#fde68a' }}>{nuprc?.recordCount || 0} operator/category entries</div>
          </div>

          <div style={{ padding: '0.7rem 0.85rem', borderRadius: '8px', backgroundColor: 'rgba(59, 130, 246, 0.22)', border: '1px solid rgba(147, 197, 253, 0.35)' }}>
            <div style={{ fontSize: '0.68rem', color: '#bfdbfe', fontWeight: 700 }}>NNPC ROAD TAX CREDITS (RITC)</div>
            <div className="font-mono tabular-nums" style={{ fontSize: '1.15rem', fontWeight: 800, color: '#ffffff' }}>
              {ritcStats ? fmtCurr(ritcStats.totalLocalNgn, 'NGN') : '—'}
            </div>
            <div style={{ fontSize: '0.68rem', color: '#dbeafe' }}>
              {ritcStats?.totalPaymentsCount || ritcTotal} tranches · {ritcStats?.worksOverlapCount || 0} matched Works corridors
            </div>
          </div>

          <div style={{ padding: '0.7rem 0.85rem', borderRadius: '8px', backgroundColor: 'rgba(255,255,255,0.09)' }}>
            <div style={{ fontSize: '0.68rem', color: '#a7f3d0', fontWeight: 600 }}>INDEXED NEITI AUDIT PAGES</div>
            <div className="font-mono tabular-nums" style={{ fontSize: '1.15rem', fontWeight: 800, color: '#ffffff' }}>
              {((summary?.coverage?.ogaChunkCount || 0) + (fasd?.totalChunks || 0)).toLocaleString('en-US')}
            </div>
            <div style={{ fontSize: '0.68rem', color: '#d1fae5' }}>OGA (1999–2023) &amp; FASD (2012–2023)</div>
          </div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="card" style={{ padding: '1rem 1.15rem' }}>
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
          {(
            [
              { id: 'liabilities', label: 'FIRS & NUPRC Arrears', icon: <AlertTriangle size={14} /> },
              { id: 'ritc', label: `NNPC Road Credits (${ritcStats?.totalPaymentsCount || ritcTotal})`, icon: <Route size={14} /> },
              { id: 'pms', label: 'PMS Imports & Crude Lifting', icon: <Fuel size={14} /> },
              { id: 'fasd', label: 'FAAC Disbursements & Audit Search', icon: <Landmark size={14} /> },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={subTab === t.id ? 'editorial-btn-primary' : 'editorial-btn'}
              style={{ fontSize: '0.78rem', padding: '0.38rem 0.75rem' }}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        {/* SUB-TAB 1: LIABILITIES */}
        {subTab === 'liabilities' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div style={{ padding: '0.65rem 0.85rem', borderRadius: '8px', backgroundColor: 'var(--orange-bg)', border: '1px solid var(--amber-border)', fontSize: '0.75rem', color: 'var(--badge-medium-text)' }}>
              <strong>Official Snapshot Attribution:</strong> Figures reflect official reconciliations reported in NEITI 2022–2023 Oil &amp; Gas Audit Appendix 11 — FIRS balances are reported as at <strong>{firs?.asAtDate || '2024-06-30'}</strong> and NUPRC balances as at <strong>{nuprc?.asAtDate || '2024-08-31'}</strong>. Negative NUPRC closing balances indicate operator overpayment/credit positions.
            </div>

            <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                value={liabAgency}
                onChange={(e) => setLiabAgency(e.target.value as 'ALL' | 'FIRS' | 'NUPRC' | 'NNPC_SUBSET')}
                aria-label="Filter liability agency"
                style={{ padding: '0.4rem 0.65rem', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.78rem' }}
              >
                <option value="ALL">All Agencies (Deduplicated FIRS + NUPRC)</option>
                <option value="FIRS">FIRS Tax Liabilities</option>
                <option value="NUPRC">NUPRC Royalties, Flare &amp; Rent</option>
                <option value="NNPC_SUBSET">NNPC-Flagged NUPRC Subset</option>
              </select>
              <select
                value={liabCurrency}
                onChange={(e) => setLiabCurrency(e.target.value as 'ALL' | 'USD' | 'NGN')}
                aria-label="Filter liability currency"
                style={{ padding: '0.4rem 0.65rem', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.78rem' }}
              >
                <option value="ALL">All Currencies</option>
                <option value="USD">USD ($)</option>
                <option value="NGN">NGN (₦)</option>
              </select>
              <div style={{ position: 'relative', flex: '1 1 220px' }}>
                <Search size={14} style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  value={liabQuery}
                  onChange={(e) => setLiabQuery(e.target.value)}
                  placeholder="Search oil company, TIN, or royalty category..."
                  style={{ width: '100%', padding: '0.4rem 0.7rem 0.4rem 2rem', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.78rem' }}
                />
              </div>
              <span className="font-mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                Showing {liabItems.length} of {liabTotal}
              </span>
            </div>

            <div style={{ overflowX: 'auto', border: '1px solid var(--border-subtle)', borderRadius: '8px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.77rem', textAlign: 'left' }}>
                <thead>
                  <tr style={{ backgroundColor: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '0.55rem 0.75rem' }}>Agency / Snapshot</th>
                    <th style={{ padding: '0.55rem 0.75rem' }}>Company / Entity</th>
                    <th style={{ padding: '0.55rem 0.75rem' }}>Category / Tax Head</th>
                    <th style={{ padding: '0.55rem 0.75rem', textAlign: 'right' }}>Balance</th>
                    <th style={{ padding: '0.55rem 0.75rem' }}>Official Note</th>
                  </tr>
                </thead>
                <tbody>
                  {liabItems.map((it) => (
                    <tr key={it.id} style={{ borderBottom: '1px solid var(--border-row)' }}>
                      <td className="font-mono" style={{ padding: '0.5rem 0.75rem', whiteSpace: 'nowrap' }}>
                        <span className="editorial-pill" style={{ backgroundColor: it.agency === 'FIRS' ? 'var(--blue-bg)' : 'var(--badge-medium-bg)', color: it.agency === 'FIRS' ? '#1d4ed8' : '#92400e' }}>
                          {it.agency}
                        </span>
                        <div style={{ fontSize: '0.67rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>{it.asAtDate}</div>
                      </td>
                      <td style={{ padding: '0.5rem 0.75rem', fontWeight: 600 }}>
                        {it.companyName}
                        {it.tin && <div className="font-mono" style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>TIN: {it.tin}</div>}
                        {it.businessArrangement && <div className="font-mono" style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>{it.businessArrangement}</div>}
                      </td>
                      <td style={{ padding: '0.5rem 0.75rem', color: 'var(--text-secondary)' }}>{it.sheetCategory}</td>
                      <td className="font-mono tabular-nums" style={{ padding: '0.5rem 0.75rem', textAlign: 'right', fontWeight: 700, color: it.totalAmount < 0 ? 'var(--banner-green-text)' : 'var(--badge-high-text)' }}>
                        {fmtCurr(it.totalAmount, it.currency)}
                        <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 400 }}>{it.currency}</div>
                      </td>
                      <td style={{ padding: '0.5rem 0.75rem', maxWidth: '280px', fontSize: '0.73rem', color: 'var(--text-secondary)' }}>
                        <ExpandableText text={it.remark || '—'} maxChars={110} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {liabItems.length < liabTotal && (
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <button
                  type="button"
                  onClick={loadMoreLiabilities}
                  disabled={liabLoadingMore}
                  className="editorial-btn"
                  style={{ fontSize: '0.78rem' }}
                >
                  {liabLoadingMore
                    ? 'Loading more balances...'
                    : `Load More Entries (${(liabTotal - liabItems.length).toLocaleString('en-US')} remaining)`}
                </button>
              </div>
            )}
          </div>
        )}

        {/* SUB-TAB 2: NNPC ROAD TAX CREDITS */}
        {subTab === 'ritc' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <div style={{ position: 'relative', flex: '1 1 240px' }}>
                <Search size={14} style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  value={ritcQuery}
                  onChange={(e) => setRitcQuery(e.target.value)}
                  placeholder="Filter by road corridor (Suleja, Ikot Ekpene, Bida, Ilorin...) or contractor..."
                  style={{ width: '100%', padding: '0.4rem 0.7rem 0.4rem 2rem', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.78rem' }}
                />
              </div>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.77rem', fontWeight: 600, color: 'var(--badge-medium-text)', cursor: 'pointer' }}>
                <input type="checkbox" checked={dualFundedOnly} onChange={(e) => setDualFundedOnly(e.target.checked)} />
                Potential Works Budget Overlaps Only ({ritcStats?.worksOverlapCount || 0})
              </label>
              <span className="font-mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{ritcTotal} tranches</span>
            </div>

            <div style={{ overflowX: 'auto', border: '1px solid var(--border-subtle)', borderRadius: '8px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.77rem', textAlign: 'left' }}>
                <thead>
                  <tr style={{ backgroundColor: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '0.55rem 0.75rem' }}>Date / Tranche</th>
                    <th style={{ padding: '0.55rem 0.75rem' }}>Contractor / Vendor</th>
                    <th style={{ padding: '0.55rem 0.75rem' }}>Road Description &amp; Works Cross-Check</th>
                    <th style={{ padding: '0.55rem 0.75rem', textAlign: 'right' }}>Local Amount (₦)</th>
                    <th style={{ padding: '0.55rem 0.75rem', textAlign: 'right' }}>USD Equivalent</th>
                  </tr>
                </thead>
                <tbody>
                  {ritcItems.map((r) => {
                    const isExpanded = expandedRitcId === r.id;
                    return (
                      <React.Fragment key={r.id}>
                        <tr style={{ borderBottom: isExpanded ? 'none' : '1px solid var(--border-subtle)' }}>
                          <td className="font-mono" style={{ padding: '0.55rem 0.75rem', whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                            <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{r.paymentDate || '—'}</div>
                            <div style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
                              Tranche {r.tranche ? r.tranche.replace(/^tranche\s+/i, '') : '—'} · FI {r.fiNumber || '—'}
                            </div>
                          </td>
                          <td style={{ padding: '0.55rem 0.75rem', fontWeight: 600, verticalAlign: 'top' }}>
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedContractor({
                                  contractorName: r.vendorName,
                                  contractCount: 0,
                                  totalContractedNaira: 0,
                                  firstYear: null,
                                  lastYear: null,
                                  mdaCount: 0,
                                  topMdas: [],
                                })
                              }
                              title="Inspect full contractor awards, Treasury payouts, and RITC history"
                              style={{
                                background: 'none',
                                border: 'none',
                                padding: 0,
                                margin: 0,
                                textAlign: 'left',
                                font: 'inherit',
                                fontWeight: 700,
                                color: 'var(--emerald-primary)',
                                textDecoration: 'underline',
                                textUnderlineOffset: '2px',
                                cursor: 'pointer',
                              }}
                            >
                              {r.vendorName}
                            </button>
                          </td>
                          <td style={{ padding: '0.55rem 0.75rem', maxWidth: '420px', verticalAlign: 'top', color: 'var(--text-primary)' }}>
                            <div style={{ lineHeight: 1.4 }}>{r.roadDescription}</div>
                            {r.matchedBudgetCount > 0 && (
                              <button
                                type="button"
                                onClick={() => setExpandedRitcId(isExpanded ? null : r.id)}
                                aria-expanded={isExpanded}
                                style={{
                                  marginTop: '0.4rem',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.38rem',
                                  padding: '0.24rem 0.58rem',
                                  borderRadius: '999px',
                                  fontSize: '0.69rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  border: '1px solid var(--amber-border)',
                                  backgroundColor: isExpanded ? 'var(--bg-primary)' : 'var(--orange-bg)',
                                  color: 'var(--text-primary)',
                                }}
                              >
                                <span style={{ width: '7px', height: '7px', borderRadius: '999px', backgroundColor: '#f59e0b', display: 'inline-block' }} />
                                <span className="font-mono tabular-nums">{r.matchedBudgetCount}</span>
                                <span>Works Corridor {r.matchedBudgetCount === 1 ? 'Match' : 'Matches'}</span>
                                <span style={{ color: 'var(--text-muted)', fontSize: '0.64rem' }}>{isExpanded ? '▴' : '▾'}</span>
                              </button>
                            )}
                          </td>
                          <td className="font-mono tabular-nums" style={{ padding: '0.55rem 0.75rem', textAlign: 'right', fontWeight: 700, verticalAlign: 'top', color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                            {fmtCurr(r.amountLocal, 'NGN')}
                          </td>
                          <td className="font-mono tabular-nums" style={{ padding: '0.55rem 0.75rem', textAlign: 'right', color: 'var(--banner-green-text)', fontWeight: 600, verticalAlign: 'top', whiteSpace: 'nowrap' }}>
                            {fmtCurr(r.amountUsd, 'USD')}
                          </td>
                        </tr>

                        {isExpanded && r.matchedBudgetCount > 0 && (
                          <tr style={{ borderBottom: '1px solid var(--border-subtle)', backgroundColor: 'var(--bg-secondary)' }}>
                            <td colSpan={5} style={{ padding: '0.7rem 0.9rem 0.85rem 0.95rem', borderLeft: '3px solid #f59e0b' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.5rem' }}>
                                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                                  Federal Works Budget Corridor Cross-Check
                                </span>
                                <span className="font-mono" style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>
                                  Showing {r.matchedBudgetItems.length} of {r.matchedBudgetCount} matched budget {r.matchedBudgetCount === 1 ? 'line' : 'lines'}
                                </span>
                              </div>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.38rem' }}>
                                {r.matchedBudgetItems.map((b, bi) => (
                                  <div
                                    key={`${r.id}-b-${bi}`}
                                    style={{
                                      display: 'grid',
                                      gridTemplateColumns: 'auto auto minmax(0, 1fr) auto',
                                      alignItems: 'center',
                                      gap: '0.55rem',
                                      padding: '0.45rem 0.65rem',
                                      borderRadius: '6px',
                                      backgroundColor: 'var(--card-bg)',
                                      border: '1px solid var(--border-subtle)',
                                      fontSize: '0.72rem',
                                    }}
                                  >
                                    <span
                                      className="font-mono"
                                      style={{
                                        fontSize: '0.64rem',
                                        fontWeight: 700,
                                        padding: '0.12rem 0.38rem',
                                        borderRadius: '4px',
                                        backgroundColor: 'var(--bg-primary)',
                                        border: '1px solid var(--border-subtle)',
                                        color: 'var(--text-secondary)',
                                        whiteSpace: 'nowrap',
                                      }}
                                    >
                                      FY {b.financialYear}
                                    </span>
                                    <span className="font-mono" style={{ fontSize: '0.67rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                      {b.projectCode}
                                    </span>
                                    <span style={{ color: 'var(--text-primary)', lineHeight: 1.35, minWidth: 0 }}>
                                      {b.projectName}
                                    </span>
                                    <span className="font-mono tabular-nums" style={{ fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                                      {fmtCurr(b.amountNaira, 'NGN')}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {liabItems.length < liabTotal && (
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <button
                  type="button"
                  onClick={loadMoreLiabilities}
                  disabled={liabLoadingMore}
                  className="editorial-btn"
                  style={{ fontSize: '0.78rem' }}
                >
                  {liabLoadingMore
                    ? 'Loading more balances...'
                    : `Load More Entries (${(liabTotal - liabItems.length).toLocaleString('en-US')} remaining)`}
                </button>
              </div>
            )}
          </div>
        )}

        {/* SUB-TAB 3: PMS IMPORTS & CRUDE LIFTING */}
        {subTab === 'pms' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 420px), 1fr))', gap: '1rem' }}>
            <div style={{ minWidth: 0, border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '0.9rem', overflowX: 'auto' }}>
              <h3 style={{ margin: '0 0 0.6rem', fontSize: '0.92rem', fontWeight: 700 }}>
                NNPCL PMS Imports — DSDP Periods (543 Cargos · {(summary?.pmsImportation?.totalOutturnMt || 0).toLocaleString()} MT)
              </h3>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.76rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)', textAlign: 'left' }}>
                    <th style={{ padding: '0.45rem 0.55rem' }}>Schedule Window</th>
                    <th style={{ padding: '0.45rem 0.55rem', textAlign: 'right' }}>Cargos</th>
                    <th style={{ padding: '0.45rem 0.55rem', textAlign: 'right' }}>Outturn MT</th>
                  </tr>
                </thead>
                <tbody>
                  {(summary?.pmsImportation?.periodSummaries || []).map((ps) => (
                    <tr key={ps.sheetName} style={{ borderBottom: '1px solid var(--border-row)' }}>
                      <td className="font-mono" style={{ padding: '0.45rem 0.55rem', whiteSpace: 'nowrap' }}>{formatPmsWindow(ps.sheetName)}</td>
                      <td className="font-mono tabular-nums" style={{ padding: '0.45rem 0.55rem', textAlign: 'right' }}>{ps.cargoCount}</td>
                      <td className="font-mono tabular-nums" style={{ padding: '0.45rem 0.55rem', textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {ps.totalOutturnMt.toLocaleString('en-US', { maximumFractionDigits: 0 })} MT
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ minWidth: 0, border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '0.9rem', overflowX: 'auto' }}>
              <h3 style={{ margin: '0 0 0.6rem', fontSize: '0.92rem', fontWeight: 700 }}>
                Top Crude Oil &amp; Condensate Lifters (2023 Net Barrels)
              </h3>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.76rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)', textAlign: 'left' }}>
                    <th style={{ padding: '0.45rem 0.55rem' }}>Entity / Operator</th>
                    <th style={{ padding: '0.45rem 0.55rem', textAlign: 'right' }}>Net Barrels (bbl)</th>
                  </tr>
                </thead>
                <tbody>
                  {(summary?.crudeLifting?.['2023Top'] || []).slice(0, 12).map((cl) => (
                    <tr key={cl.company} style={{ borderBottom: '1px solid var(--border-row)' }}>
                      <td style={{ padding: '0.45rem 0.55rem', fontWeight: 600 }}>{cl.company}</td>
                      <td className="font-mono tabular-nums" style={{ padding: '0.45rem 0.55rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {cl.totalBarrels.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ gridColumn: '1 / -1', border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '0.9rem', overflowX: 'auto' }}>
              <h3 style={{ margin: '0 0 0.6rem', fontSize: '0.92rem', fontWeight: 700 }}>
                2023 JV Project Cost Assessment (NEITI Appendix 16)
              </h3>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.76rem', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '0.45rem 0.6rem' }}>JV Partnership</th>
                    <th style={{ padding: '0.45rem 0.6rem' }}>Assets / Terminal</th>
                    <th style={{ padding: '0.45rem 0.6rem', textAlign: 'right' }}>Approved Budget</th>
                    <th style={{ padding: '0.45rem 0.6rem', textAlign: 'right' }}>NNPCL Assoc. Cost</th>
                    <th style={{ padding: '0.45rem 0.6rem', textAlign: 'right' }}>Production (bbl)</th>
                  </tr>
                </thead>
                <tbody>
                  {(summary?.jvCostAssessment2023 || []).map((row) => (
                    <tr key={`${row.sn}-${row.companyPair}`} style={{ borderBottom: '1px solid var(--border-row)' }}>
                      <td style={{ padding: '0.45rem 0.6rem', fontWeight: 600 }}>{row.companyPair}</td>
                      <td className="font-mono" style={{ padding: '0.45rem 0.6rem', fontSize: '0.72rem' }}>OML {row.assets} · {row.terminal}</td>
                      <td className="font-mono tabular-nums" style={{ padding: '0.45rem 0.6rem', textAlign: 'right' }}>{fmtCurr(row.approvedBudgetUsd, 'USD')}</td>
                      <td className="font-mono tabular-nums" style={{ padding: '0.45rem 0.6rem', textAlign: 'right' }}>{fmtCurr(row.nnpclAssociatedCostUsd, 'USD')}</td>
                      <td className="font-mono tabular-nums" style={{ padding: '0.45rem 0.6rem', textAlign: 'right' }}>{row.totalProductionBbl.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {liabItems.length < liabTotal && (
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <button
                  type="button"
                  onClick={loadMoreLiabilities}
                  disabled={liabLoadingMore}
                  className="editorial-btn"
                  style={{ fontSize: '0.78rem' }}
                >
                  {liabLoadingMore
                    ? 'Loading more balances...'
                    : `Load More Entries (${(liabTotal - liabItems.length).toLocaleString('en-US')} remaining)`}
                </button>
              </div>
            )}
          </div>
        )}

        {/* SUB-TAB 4: FAAC / FASD & FULL-TEXT AUDIT SEARCH */}
        {subTab === 'fasd' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.7rem' }}>
              {(fasd?.reports || []).map((rep) => (
                <div key={rep.period} style={{ padding: '0.85rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', backgroundColor: 'var(--bg-canvas)' }}>
                  <div className="font-mono" style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--banner-green-text)' }}>FASD CYCLE {rep.period}</div>
                  <div style={{ fontWeight: 700, fontSize: '0.86rem', margin: '0.2rem 0' }}>{rep.title}</div>
                  <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {rep.pages} pages · {rep.chunkCount.toLocaleString()} searchable audit sections
                  </div>
                </div>
              ))}
            </div>

            {fasd?.statutoryEntitiesCovered && (
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Statutory Recipients Tracked:</span>
                {fasd.statutoryEntitiesCovered.map((ent) => (
                  <span key={ent} className="editorial-pill" style={{ fontSize: '0.72rem' }}>{ent}</span>
                ))}
              </div>
            )}

            <div style={{ border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '0.9rem' }}>
              <div style={{ fontWeight: 700, fontSize: '0.88rem', marginBottom: '0.55rem' }}>
                Search All Indexed NEITI Oil &amp; Gas + FASD Audit Findings
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <select
                  value={auditFamily}
                  onChange={(e) => setAuditFamily(e.target.value as 'ALL' | 'NEITI_OGA' | 'NEITI_FASD')}
                  aria-label="Filter NEITI report family"
                  style={{ padding: '0.42rem 0.65rem', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.78rem' }}
                >
                  <option value="ALL">All NEITI Reports (OGA + FASD)</option>
                  <option value="NEITI_FASD">FASD (FAAC &amp; Statutory)</option>
                  <option value="NEITI_OGA">Oil &amp; Gas Audits (1999–2023)</option>
                </select>
                <input
                  type="text"
                  value={auditQuery}
                  onChange={(e) => setAuditQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') runAuditSearch();
                  }}
                  placeholder="Search FAAC, derivation, NDDC, TETFund, cash call, unremitted..."
                  style={{ flex: '1 1 240px', padding: '0.42rem 0.7rem', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.8rem' }}
                />
                <button type="button" onClick={runAuditSearch} className="editorial-btn-primary" disabled={searchingAudit}>
                  <Search size={14} /> {searchingAudit ? 'Searching...' : 'Search Audits'}
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginTop: '0.85rem' }}>
                {auditHits.map((hit, i) => (
                  <div key={`${hit.doc_id}-${hit.page_number}-${i}`} style={{ padding: '0.7rem 0.85rem', borderRadius: '6px', backgroundColor: 'var(--bg-canvas)', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
                      <span style={{ fontWeight: 700, fontSize: '0.8rem' }}>{hit.doc_title}</span>
                      <span className="font-mono editorial-pill" style={{ fontSize: '0.68rem' }}>
                        {hit.doc_family.replace(/_/g, ' ')} · p. {hit.page_number}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>{hit.excerpt}...</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <ContractorHistoryModal
        contractor={selectedContractor}
        fallbackLinks={[]}
        onClose={() => setSelectedContractor(null)}
      />
    </div>
  );
};
