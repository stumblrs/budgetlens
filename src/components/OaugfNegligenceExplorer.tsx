import React, { useEffect, useMemo, useState } from 'react';
import { apiUrl, fetchDataset } from '../services/apiClient';
import {
  Building2,
  Download,
  FileText,
  FileWarning,
  Repeat,
  Scale,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  loadOaugfAuditIndex,
  type OaugfAuditFindingSample,
  type OaugfAuditIndexPayload,
} from '../utils/mdaScorecard';
import {
  exportOaugfNegligenceDocx,
  exportOaugfNegligencePdf,
  exportOaugfReportPdf,
} from '../utils/documentExporter';
import { buildCanonicalPermalink } from '../utils/urlState';
import { ExpandableText } from './ExpandableText';

type OaugfSubTab = 'issues' | 'mdas' | 'convergence' | 'reports' | 'cepti' | 'icpc';

interface IcpcCeptiPayload {
  cepti?: {
    phase4?: { trackedStatesCount?: number; totalTrackedProjectsFromStateTable?: number; stateDistribution?: Array<{ sn: number; state: string; trackedProjects: number; sharePct: number }> };
    phase5?: { highlightsExtracted?: Record<string, string | null> };
    ongoingCases?: { totalCases: number; casesWithMdaHint: number; legalNotice: string; topMdaMentions?: Array<{ mdaName: string; caseCount: number }> };
  };
  zipConstituency?: {
    '2022'?: { totalCount: number; totalAmountNaira: number };
    '2023'?: { totalCount: number; totalAmountNaira: number; scopeCounts?: Record<string, number>; scopeTotalsNaira?: Record<string, number> };
  } | null;
}

interface IcpcCaseItem {
  caseId: string;
  caseNumber: number;
  caseTitle: string;
  mdaName: string;
  chargeNo: string;
  courtAndJudge: string;
  offenceStatute: string;
  statusLabel: string;
  pdfPage: number;
}

interface ConvergenceIndexPayload {
  status: string;
  headline: {
    convergentContractorCount: number;
    highRisk3PlusContractorCount: number;
    convergentContractorExposureNaira: number;
    convergentMdaCount: number;
    highRisk3PlusMdaCount: number;
  };
  contractors: Array<{
    contractorName: string;
    bppContractorId?: string | null;
    flagCount: number;
    flags: string[];
    flagDetails: string[];
    totalExposureNaira: number;
    mdasInvolved: string[];
  }>;
  mdas: Array<{
    mdaName: string;
    flagCount: number;
    flags: string[];
    flagDetails: string[];
    compositeScore: number | null;
    grade: string;
    oaugfQueryCount: number;
    oaugfRepeatCount: number;
    totalExposureNaira: number;
  }>;
}

function fmtNairaCompact(amt: number | null | undefined): string {
  if (!amt || !Number.isFinite(amt)) return '—';
  if (amt >= 1e12) return `₦${(amt / 1e12).toFixed(2)}T`;
  if (amt >= 1e9) return `₦${(amt / 1e9).toFixed(2)}B`;
  if (amt >= 1e6) return `₦${(amt / 1e6).toFixed(1)}M`;
  return `₦${Math.round(amt).toLocaleString('en-US')}`;
}

function fmtRecoveryText(raw: string | null | undefined, fallback: string): string {
  const s = (raw || fallback).trim();
  return s.replace(/^N\s*(?=\d)/i, '₦').replace(/(\d)\s*bn\b/gi, '$1B');
}

export const OaugfNegligenceExplorer: React.FC = () => {
  const [payload, setPayload] = useState<OaugfAuditIndexPayload | null>(null);
  const [shardedIssues, setShardedIssues] = useState<OaugfAuditFindingSample[] | null>(null);
  const [convergence, setConvergence] = useState<ConvergenceIndexPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState<OaugfSubTab>('issues');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [yearFilter, setYearFilter] = useState<string>('ALL');
  const [repeatOnly, setRepeatOnly] = useState(false);
  const [recoveryOnly, setRecoveryOnly] = useState(false);
  const [visibleCount, setVisibleCount] = useState(40);
  const [exporting, setExporting] = useState<'pdf' | 'docx' | null>(null);
  const [generatingReportId, setGeneratingReportId] = useState<string | null>(null);
  const [ceptiData, setCeptiData] = useState<IcpcCeptiPayload | null>(null);
  const [icpcCases, setIcpcCases] = useState<IcpcCaseItem[]>([]);
  const [icpcLegalNotice, setIcpcLegalNotice] = useState<string>(
    'Public ongoing court docket published by ICPC. All defendants are presumed innocent unless convicted by a court of competent jurisdiction.'
  );
  const [icpcTotal, setIcpcTotal] = useState(0);
  const [icpcQuery, setIcpcQuery] = useState('');
  const [icpcLoadingMore, setIcpcLoadingMore] = useState(false);
  const [retrySeq, setRetrySeq] = useState(0);

  useEffect(() => {
    let active = true;
    fetch(apiUrl('/api/v1/icpc/cepti'))
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (active && res?.ok) setCeptiData(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (subTab !== 'icpc') return;
    let active = true;
    const params = new URLSearchParams({ limit: '60', offset: '0' });
    if (icpcQuery.trim()) params.set('q', icpcQuery.trim());
    fetch(apiUrl(`/api/v1/icpc/cases?${params.toString()}`))
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (!active || !res?.ok) return;
        setIcpcCases(res.cases || []);
        setIcpcTotal(Number(res.totalMatches || 0));
        if (res.legalNotice) setIcpcLegalNotice(res.legalNotice);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [subTab, icpcQuery]);

  const loadMoreIcpcCases = () => {
    if (icpcLoadingMore || icpcCases.length >= icpcTotal) return;
    setIcpcLoadingMore(true);
    const params = new URLSearchParams({ limit: '60', offset: String(icpcCases.length) });
    if (icpcQuery.trim()) params.set('q', icpcQuery.trim());
    fetch(apiUrl(`/api/v1/icpc/cases?${params.toString()}`))
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (res?.ok && Array.isArray(res.cases)) {
          setIcpcCases((prev) => [...prev, ...res.cases]);
          setIcpcTotal(Number(res.totalMatches ?? icpcTotal));
        }
        setIcpcLoadingMore(false);
      })
      .catch(() => setIcpcLoadingMore(false));
  };

  useEffect(() => {
    let active = true;
    fetchDataset<any>('red_flag_convergence_index')
      .then((c) => {
        if (active && c) setConvergence(c);
      })
      .catch(() => {});
    loadOaugfAuditIndex()
      .then((data) => {
        if (!active) return;
        setPayload(data);
        setLoading(false);
        if (data) {
          fetch(apiUrl('/api/v1/forensics/oaugf?limit=200'))
            .then((r) => (r.ok ? r.json() : null))
            .then((apiRes) => {
              if (active && Array.isArray(apiRes?.findings) && apiRes.findings.length > 0) {
                setShardedIssues(apiRes.findings);
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [retrySeq]);

  const allIssues: OaugfAuditFindingSample[] = useMemo(() => {
    if (shardedIssues && shardedIssues.length > 0) return shardedIssues;
    if (!payload) return [];
    return payload.issues && payload.issues.length > 0 ? payload.issues : payload.topIssues || [];
  }, [payload, shardedIssues]);

  const filteredIssues = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allIssues.filter((it) => {
      if (categoryFilter !== 'ALL' && it.category !== categoryFilter) return false;
      if (yearFilter !== 'ALL' && String(it.year ?? '') !== yearFilter) return false;
      if (repeatOnly && !it.repeatNeglect) return false;
      if (recoveryOnly && !it.recoveryRequired) return false;
      if (!q) return true;
      const hay = `${it.heading} ${it.mdaName || ''} ${it.docTitle} ${it.excerpt} ${it.recommendation || ''} ${it.category}`.toLowerCase();
      return hay.includes(q);
    });
  }, [allIssues, query, categoryFilter, yearFilter, repeatOnly, recoveryOnly]);

  const mdaRows = useMemo(() => {
    if (!payload?.byMda) return [];
    const q = query.trim().toLowerCase();
    return Object.values(payload.byMda).filter((m) =>
      !q ? true : m.mdaName.toLowerCase().includes(q) || m.mdaKey.toLowerCase().includes(q)
    );
  }, [payload, query]);

  const reportDocs = useMemo(() => {
    if (!payload?.documents) return [];
    const q = query.trim().toLowerCase();
    return payload.documents.filter((d) =>
      !q ? true : d.title.toLowerCase().includes(q) || d.category.toLowerCase().includes(q)
    );
  }, [payload, query]);

  const handleExport = async (fmt: 'pdf' | 'docx') => {
    if (!payload) return;
    setExporting(fmt);
    try {
      const h = payload.headline;
      const spec = {
        filterSummary: [
          categoryFilter !== 'ALL' ? categoryFilter : 'All Categories',
          yearFilter !== 'ALL' ? `FY ${yearFilter}` : 'All Years (1999–2024)',
          repeatOnly ? 'Repeat Neglect Only' : '',
          recoveryOnly ? 'Recovery Directives Only' : '',
          query.trim() ? `Query="${query.trim()}"` : '',
        ]
          .filter(Boolean)
          .join(' | '),
        reportsIndexed: h.reportsIndexed,
        parsedAuditIssuesCount: h.parsedAuditIssuesCount,
        repeatNeglectCount: h.repeatNeglectCount || 0,
        recoveryDirectiveCount: h.recoveryDirectiveCount || 0,
        items: filteredIssues.slice(0, 50),
        permalink: buildCanonicalPermalink({ tab: 'oaugf' }),
      };
      if (fmt === 'pdf') await exportOaugfNegligencePdf(spec);
      else await exportOaugfNegligenceDocx(spec);
    } finally {
      setExporting(null);
    }
  };

  const handleGenerateReportPdf = async (doc: {
    id: string;
    title: string;
    category: string;
    years: number[];
    publishedDate: string | null;
    pageCount: number;
    issueCount: number;
    sourceUrl?: string;
  }) => {
    if (generatingReportId) return;
    setGeneratingReportId(doc.id);
    try {
      let reportItems: OaugfAuditFindingSample[] = [];
      let totalMatches = doc.issueCount;

      const res = await fetch(
        apiUrl(`/api/v1/forensics/oaugf?doc_id=${encodeURIComponent(doc.id)}&limit=200`)
      )
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);

      if (res?.ok && Array.isArray(res.findings) && res.findings.length > 0) {
        reportItems = res.findings;
        if (typeof res.totalMatches === 'number' && res.totalMatches > 0) {
          totalMatches = res.totalMatches;
        }
      } else {
        reportItems = allIssues.filter(
          (it) => it.docId === doc.id || it.docTitle === doc.title
        );
      }

      await exportOaugfReportPdf({
        docId: doc.id,
        title: doc.title,
        category: doc.category,
        years: doc.years,
        publishedDate: doc.publishedDate,
        pageCount: doc.pageCount,
        issueCount: doc.issueCount,
        totalMatches,
        sourceCitation: 'oaugf.ng (structured extract)',
        items: reportItems,
        permalink: buildCanonicalPermalink({ tab: 'oaugf' }),
      });
    } finally {
      setGeneratingReportId(null);
    }
  };

  if (loading && !ceptiData) {
    return (
      <div className="card" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
        Loading official Auditor-General &amp; ICPC integrity archives...
      </div>
    );
  }

  if (!payload && !ceptiData) {
    return (
      <div className="card" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '0.75rem', alignItems: 'center' }}>
        <span>Official Auditor-General audit index is temporarily unavailable.</span>
        <button
          type="button"
          className="editorial-btn-primary"
          onClick={() => {
            setLoading(true);
            setRetrySeq((s) => s + 1);
          }}
        >
          Retry Loading Archive
        </button>
      </div>
    );
  }

  const h: OaugfAuditIndexPayload['headline'] = payload?.headline ?? {
    reportsIndexed: 36,
    reportsWithFindingsCount: 36,
    totalPages: 11372,
    totalChunks: 20465,
    parsedAuditIssuesCount: 7028,
    repeatNeglectCount: 54,
    recoveryDirectiveCount: 675,
    matchedMdasCount: 0,
    yearsCovered: [1999, 2024],
    categoryCounts: {},
  };
  const isIcpcSubTab = subTab === 'cepti' || subTab === 'icpc';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      {/* Header Banner */}
      <div
        className="card"
        style={{
          padding: '1.25rem 1.4rem',
          background: 'linear-gradient(135deg, #7c2d12 0%, #1e293b 100%)',
          color: '#ffffff',
          border: 'none',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.8rem' }}>
          <div style={{ maxWidth: '760px' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.06em', color: '#fed7aa', textTransform: 'uppercase', marginBottom: '0.35rem' }}>
              <Scale size={13} /> Constitutional Audit Archive · Office of the Auditor-General (OAuGF)
            </div>
            <h2 className="font-editorial" style={{ fontSize: '1.42rem', fontWeight: 700, margin: 0, color: '#ffffff' }}>
              Official Audit Negligences, Repeat Offenders & Unacted Queries (1999–2024)
            </h2>
            <p style={{ margin: '0.45rem 0 0', fontSize: '0.84rem', color: '#e2e8f0', lineHeight: 1.5 }}>
              Every numbered audit query extracted from {h.reportsIndexed} official Auditor-General reports ({h.totalPages.toLocaleString('en-US')} pages) — exposing unvouched payments, unretired advances, due-process contract violations, and repeat queries ignored from prior years.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => handleExport('pdf')}
              disabled={exporting !== null}
              className="editorial-btn-primary"
              style={{ fontSize: '0.76rem', padding: '0.38rem 0.72rem' }}
            >
              <FileText size={13} /> {exporting === 'pdf' ? 'Exporting...' : 'Dossier PDF'}
            </button>
            <button
              type="button"
              onClick={() => handleExport('docx')}
              disabled={exporting !== null}
              className="editorial-btn"
              style={{ fontSize: '0.76rem', padding: '0.38rem 0.72rem', backgroundColor: 'var(--card-bg)', color: 'var(--text-primary)' }}
            >
              <Download size={13} color="#059669" /> {exporting === 'docx' ? 'Exporting...' : 'Dossier DOCX'}
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.65rem', marginTop: '1rem' }}>
          <div style={{ padding: '0.7rem 0.85rem', borderRadius: '8px', backgroundColor: 'rgba(255,255,255,0.09)' }}>
            <div style={{ fontSize: '0.68rem', color: '#cbd5e1', fontWeight: 600 }}>PARSED AUDIT NEGLIGENCES</div>
            <div className="font-mono tabular-nums" style={{ fontSize: '1.2rem', fontWeight: 800, color: '#ffffff' }}>
              {h.parsedAuditIssuesCount.toLocaleString('en-US')}
            </div>
            <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>Across {h.reportsIndexed} OAuGF reports</div>
          </div>
          <div style={{ padding: '0.7rem 0.85rem', borderRadius: '8px', backgroundColor: 'rgba(239, 68, 68, 0.22)', border: '1px solid rgba(252, 165, 165, 0.35)' }}>
            <div style={{ fontSize: '0.68rem', color: '#fecaca', fontWeight: 700 }}>REPEAT / IGNORED QUERIES</div>
            <div className="font-mono tabular-nums" style={{ fontSize: '1.2rem', fontWeight: 800, color: '#ffffff' }}>
              {(h.repeatNeglectCount || 0).toLocaleString('en-US')}
            </div>
            <div style={{ fontSize: '0.68rem', color: '#fecaca' }}>Recurred without action</div>
          </div>
          <div style={{ padding: '0.7rem 0.85rem', borderRadius: '8px', backgroundColor: 'rgba(245, 158, 11, 0.22)', border: '1px solid rgba(253, 230, 138, 0.35)' }}>
            <div style={{ fontSize: '0.68rem', color: '#fde68a', fontWeight: 700 }}>RECOVERY / SURCHARGE ORDERS</div>
            <div className="font-mono tabular-nums" style={{ fontSize: '1.2rem', fontWeight: 800, color: '#ffffff' }}>
              {(h.recoveryDirectiveCount || 0).toLocaleString('en-US')}
            </div>
            <div style={{ fontSize: '0.68rem', color: '#fde68a' }}>Refund, surcharge, or sanction</div>
          </div>
          <div style={{ padding: '0.7rem 0.85rem', borderRadius: '8px', backgroundColor: 'rgba(255,255,255,0.09)' }}>
            <div style={{ fontSize: '0.68rem', color: '#cbd5e1', fontWeight: 600 }}>MATCHED FEDERAL MDAs</div>
            <div className="font-mono tabular-nums" style={{ fontSize: '1.2rem', fontWeight: 800, color: '#ffffff' }}>
              {h.matchedMdasCount}
            </div>
            <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>Years {h.yearsCovered[0]}–{h.yearsCovered[h.yearsCovered.length - 1]}</div>
          </div>
        </div>
      </div>

      {/* Category Filter Strip (OAuGF tabs only) */}
      {!isIcpcSubTab && payload && (
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => { setCategoryFilter('ALL'); setVisibleCount(40); }}
            style={{
              padding: '0.35rem 0.7rem',
              borderRadius: '999px',
              border: categoryFilter === 'ALL' ? '1px solid #059669' : '1px solid var(--border-color)',
              backgroundColor: categoryFilter === 'ALL' ? 'var(--emerald-bg)' : 'var(--card-bg)',
              color: categoryFilter === 'ALL' ? 'var(--banner-green-text)' : 'var(--text-primary)',
              fontSize: '0.75rem',
              fontWeight: 700,
            }}
          >
            All Categories ({h.parsedAuditIssuesCount.toLocaleString('en-US')})
          </button>
          {Object.entries(h.categoryCounts || {}).map(([cat, count]) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => { setCategoryFilter(active ? 'ALL' : cat); setSubTab('issues'); setVisibleCount(40); }}
                style={{
                  padding: '0.35rem 0.7rem',
                  borderRadius: '999px',
                  border: active ? '1px solid #b45309' : '1px solid var(--border-color)',
                  backgroundColor: active ? 'var(--badge-medium-bg)' : 'var(--card-bg)',
                  color: active ? 'var(--badge-medium-text)' : 'var(--text-secondary)',
                  fontSize: '0.74rem',
                  fontWeight: active ? 700 : 500,
                }}
              >
                {cat} ({count.toLocaleString('en-US')})
              </button>
            );
          })}
        </div>
      )}

      {/* Controls & Sub-tabs */}
      <div className="card" style={{ padding: '1rem 1.15rem' }}>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '0.85rem' }}>
          <div style={{ display: 'inline-flex', gap: '0.35rem', flexWrap: 'wrap' }}>
            {(
              [
                { id: 'issues', label: `All Negligences (${filteredIssues.length.toLocaleString('en-US')})` },
                { id: 'mdas', label: `Repeat-Offender MDAs (${mdaRows.length})` },
                { id: 'convergence', label: `6-Ledger Convergence (${(convergence?.contractors.length || 0) + (convergence?.mdas.length || 0)})` },
                { id: 'reports', label: `Audit Reports (${reportDocs.length})` },
                { id: 'cepti', label: 'ICPC CEPTI & ZIP Tracking' },
                { id: 'icpc', label: `ICPC Court Docket (${ceptiData?.cepti?.ongoingCases?.totalCases || 425})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={subTab === t.id ? 'editorial-btn-primary' : 'editorial-btn'}
                style={{ fontSize: '0.76rem', padding: '0.35rem 0.7rem' }}
              >
                {t.label}
              </button>
            ))}
          </div>

          {!isIcpcSubTab && (
            <div style={{ position: 'relative', flex: '1 1 240px' }}>
              <Search size={14} style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="text"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setVisibleCount(40); }}
                placeholder="Search MDA, unvouched, unretired, NDDC, COVID, FERMA..."
                style={{
                  width: '100%',
                  padding: '0.42rem 0.7rem 0.42rem 2rem',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-secondary)',
                  color: 'var(--text-primary)',
                  fontSize: '0.8rem',
                }}
              />
            </div>
          )}

          {subTab === 'issues' && (
            <>
              <select
                value={yearFilter}
                onChange={(e) => { setYearFilter(e.target.value); setVisibleCount(40); }}
                aria-label="Filter by Report Year"
                style={{
                  padding: '0.42rem 0.65rem',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-secondary)',
                  color: 'var(--text-primary)',
                  fontSize: '0.78rem',
                }}
              >
                <option value="ALL">All Years</option>
                {[...h.yearsCovered].reverse().map((yr) => (
                  <option key={yr} value={String(yr)}>{yr}</option>
                ))}
              </select>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.76rem', fontWeight: 600, color: 'var(--badge-high-text)', cursor: 'pointer' }}>
                <input type="checkbox" checked={repeatOnly} onChange={(e) => setRepeatOnly(e.target.checked)} />
                Repeat / Ignored Only
              </label>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.76rem', fontWeight: 600, color: 'var(--badge-medium-text)', cursor: 'pointer' }}>
                <input type="checkbox" checked={recoveryOnly} onChange={(e) => setRecoveryOnly(e.target.checked)} />
                Recovery / Surcharge Only
              </label>
            </>
          )}
        </div>

        {/* Fallback Retry Card on OAuGF sub-tabs when oaugf_audit_index is unavailable */}
        {!isIcpcSubTab && !payload && (
          <div style={{ padding: '1.5rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', backgroundColor: 'var(--bg-canvas)', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '0.7rem', alignItems: 'center' }}>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Official Auditor-General index is temporarily unavailable. You can still browse <strong>ICPC CEPTI &amp; ZIP Tracking</strong> or <strong>ICPC Court Docket</strong> above, or retry loading the OAuGF archive.
            </div>
            <button
              type="button"
              className="editorial-btn-primary"
              onClick={() => {
                setLoading(true);
                setRetrySeq((s) => s + 1);
              }}
            >
              Retry OAuGF Archive
            </button>
          </div>
        )}

        {/* SUB-TAB 1: ALL ISSUES */}
        {subTab === 'issues' && payload && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {filteredIssues.slice(0, visibleCount).map((it, idx) => (
              <div
                key={`${it.docId || idx}-${it.page}-${idx}`}
                style={{
                  padding: '0.78rem 0.95rem',
                  borderRadius: '8px',
                  border: it.repeatNeglect ? '1px solid var(--rose-border)' : '1px solid var(--border-color)',
                  backgroundColor: it.repeatNeglect ? 'var(--badge-high-bg)' : 'var(--bg-secondary)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-start' }}>
                  <div style={{ flex: 1, minWidth: '250px' }}>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '0.25rem' }}>
                      <span style={{ fontSize: '0.69rem', padding: '0.1rem 0.45rem', borderRadius: '999px', backgroundColor: 'var(--badge-medium-bg)', color: 'var(--badge-medium-text)', fontWeight: 700 }}>
                        {it.category}
                      </span>
                      {it.repeatNeglect && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.22rem', fontSize: '0.69rem', padding: '0.1rem 0.45rem', borderRadius: '999px', backgroundColor: '#dc2626', color: '#ffffff', fontWeight: 700 }}>
                          <Repeat size={10} /> Repeat / Ignored
                        </span>
                      )}
                      {it.recoveryRequired && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.22rem', fontSize: '0.69rem', padding: '0.1rem 0.45rem', borderRadius: '999px', backgroundColor: '#b45309', color: '#ffffff', fontWeight: 700 }}>
                          <ShieldAlert size={10} /> Recover / Surcharge
                        </span>
                      )}
                      {it.mdaName && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.22rem', fontSize: '0.71rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                          <Building2 size={11} /> {it.mdaName}
                        </span>
                      )}
                    </div>

                    <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {it.heading}
                    </div>
                    {it.excerpt && (
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.25rem', lineHeight: 1.45 }}>
                        <ExpandableText text={it.excerpt} maxChars={175} />
                      </div>
                    )}
                    {it.recommendation && (
                      <div style={{ fontSize: '0.74rem', color: 'var(--banner-green-text)', backgroundColor: 'var(--emerald-bg)', padding: '0.35rem 0.55rem', borderRadius: '6px', marginTop: '0.35rem' }}>
                        <strong>OAuGF Recommendation:</strong> {it.recommendation}
                      </div>
                    )}
                  </div>

                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    {it.amountNaira > 0 && (
                      <div className="font-mono tabular-nums" style={{ fontSize: '0.94rem', fontWeight: 800, color: 'var(--badge-high-text)' }}>
                        {fmtNairaCompact(it.amountNaira)}
                      </div>
                    )}
                    <div className="font-mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                      {it.docTitle} · p.{it.page}
                    </div>
                    {(it.docId || it.docTitle) && (
                      <button
                        type="button"
                        onClick={() => {
                          const docMeta = payload?.documents?.find(
                            (d) => (it.docId && d.id === it.docId) || d.title === it.docTitle
                          );
                          handleGenerateReportPdf(
                            docMeta || {
                              id: it.docId || it.docTitle,
                              title: it.docTitle,
                              category: it.category,
                              years: it.year ? [it.year] : [],
                              publishedDate: null,
                              pageCount: it.page || 0,
                              issueCount: 1,
                            }
                          );
                        }}
                        disabled={generatingReportId !== null}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.24rem',
                          fontSize: '0.7rem',
                          color: 'var(--banner-green-text)',
                          fontWeight: 600,
                          marginTop: '0.25rem',
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          cursor: generatingReportId ? 'wait' : 'pointer',
                        }}
                      >
                        <FileText size={11} />
                        {generatingReportId && generatingReportId === (it.docId || it.docTitle)
                          ? 'Generating...'
                          : 'Report PDF'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {filteredIssues.length > visibleCount && (
              <button
                type="button"
                onClick={() => setVisibleCount((v) => v + 50)}
                className="editorial-btn"
                style={{ alignSelf: 'center', fontSize: '0.78rem', padding: '0.45rem 1rem' }}
              >
                Show 50 More Negligences ({(filteredIssues.length - visibleCount).toLocaleString('en-US')} remaining)
              </button>
            )}
          </div>
        )}

        {/* SUB-TAB 2: REPEAT-OFFENDER MDAs */}
        {subTab === 'mdas' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: '0.75rem' }}>
            {mdaRows.map((m) => (
              <div key={m.mdaKey} style={{ padding: '0.85rem', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-secondary)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'flex-start' }}>
                  <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)' }}>{m.mdaName}</div>
                  <span className="font-mono" style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--badge-high-text)', whiteSpace: 'nowrap' }}>
                    {m.findingCount} queries
                  </span>
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                  Years: {m.reportYears.join(', ')} · Repeat: {m.repeatNeglectCount || 0} · Recoveries: {m.recoveryDirectiveCount || 0}
                  {m.totalFlaggedNaira > 0 ? ` · ${fmtNairaCompact(m.totalFlaggedNaira)}` : ''}
                </div>
                <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', marginTop: '0.45rem' }}>
                  {Object.entries(m.categories).slice(0, 3).map(([cat, cnt]) => (
                    <span key={cat} style={{ fontSize: '0.67rem', padding: '0.1rem 0.4rem', borderRadius: '6px', backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}>
                      {cat}: {cnt}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* SUB-TAB 2B: 6-LEDGER RED-FLAG CONVERGENCE (CP-4) */}
        {subTab === 'convergence' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ padding: '0.75rem 1rem', borderRadius: '8px', backgroundColor: 'var(--badge-high-bg)', border: '1px solid var(--rose-border)', fontSize: '0.77rem', color: 'var(--badge-high-text)' }}>
              <strong>Multi-Layer Red-Flag Convergence Across All 6 Forensic Ledgers:</strong> Ranks contractors and federal MDAs that trigger multiple independent forensic alerts simultaneously (Legislative Padding, Non-Competitive Procurement, Variation Overruns, &gt;125% Treasury Overpayment, December Rush / Opaque Staff Payouts, and OAuGF Constitutional Audit Queries).
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 330px), 1fr))', gap: '0.9rem' }}>
              <div>
                <h4 style={{ margin: '0 0 0.55rem', fontSize: '0.88rem', fontWeight: 700, color: 'var(--badge-high-text)' }}>
                  Convergent High-Risk Contractors ({convergence?.headline.convergentContractorCount || 0} total · {convergence?.headline.highRisk3PlusContractorCount || 0} with &ge;3 layers)
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  {(convergence?.contractors || [])
                    .filter((c) => !query.trim() || c.contractorName.toLowerCase().includes(query.trim().toLowerCase()))
                    .slice(0, 25)
                    .map((c) => (
                      <div key={c.contractorName} style={{ padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--rose-border)', backgroundColor: 'var(--badge-medium-bg)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}>{c.contractorName}</span>
                          <span className="font-mono" style={{ fontSize: '0.7rem', padding: '0.1rem 0.45rem', borderRadius: '999px', backgroundColor: '#dc2626', color: '#ffffff', fontWeight: 700 }}>
                            {c.flagCount} Red-Flag Layers · {fmtNairaCompact(c.totalExposureNaira)}
                          </span>
                        </div>
                        <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', marginTop: '0.35rem' }}>
                          {c.flags.map((fl) => (
                            <span key={fl} className="font-mono" style={{ fontSize: '0.64rem', padding: '0.08rem 0.38rem', borderRadius: '4px', backgroundColor: 'var(--badge-high-bg)', color: 'var(--badge-high-text)', fontWeight: 700 }}>
                              {fl}
                            </span>
                          ))}
                        </div>
                        <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.1rem', fontSize: '0.72rem', color: 'var(--text-primary)' }}>
                          {c.flagDetails.slice(0, 3).map((fd, i) => (
                            <li key={i}>{fd}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                </div>
              </div>

              <div>
                <h4 style={{ margin: '0 0 0.55rem', fontSize: '0.88rem', fontWeight: 700, color: 'var(--badge-medium-text)' }}>
                  Convergent Multi-Flag MDAs ({convergence?.headline.convergentMdaCount || 0} total · {convergence?.headline.highRisk3PlusMdaCount || 0} with &ge;3 layers)
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  {(convergence?.mdas || [])
                    .filter((m) => !query.trim() || m.mdaName.toLowerCase().includes(query.trim().toLowerCase()))
                    .slice(0, 25)
                    .map((m) => (
                      <div key={m.mdaName} style={{ padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--amber-border)', backgroundColor: 'var(--orange-bg)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}>{m.mdaName}</span>
                          <span className="font-mono" style={{ fontSize: '0.7rem', padding: '0.1rem 0.45rem', borderRadius: '999px', backgroundColor: '#b45309', color: '#ffffff', fontWeight: 700 }}>
                            {m.flagCount} Layers · Grade {m.grade}
                          </span>
                        </div>
                        <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', marginTop: '0.35rem' }}>
                          {m.flags.map((fl) => (
                            <span key={fl} className="font-mono" style={{ fontSize: '0.64rem', padding: '0.08rem 0.38rem', borderRadius: '4px', backgroundColor: 'var(--badge-medium-bg)', color: 'var(--badge-medium-text)', fontWeight: 700 }}>
                              {fl}
                            </span>
                          ))}
                        </div>
                        <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.1rem', fontSize: '0.72rem', color: 'var(--text-primary)' }}>
                          {m.flagDetails.slice(0, 3).map((fd, i) => (
                            <li key={i}>{fd}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SUB-TAB 3: ALL 36 REPORTS */}
        {subTab === 'reports' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {payload?.upstreamMissing404Reports && payload.upstreamMissing404Reports.length > 0 && (
              <div style={{ padding: '0.7rem 0.95rem', borderRadius: '8px', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-strong)', fontSize: '0.74rem', color: 'var(--text-primary)' }}>
                <strong>Full 1999–2024 Upstream Transparency Note:</strong> {h.reportsIndexed} of 45 reports listed on <code>oaugf.ng</code> were downloaded and extracted ({h.reportsWithFindingsCount || h.reportsIndexed} with parsed audit findings). The remaining {payload.upstreamMissing404Reports.length} upstream links ({payload.upstreamMissing404Reports.map((r) => `${r.title} [${r.year}]`).join(', ')}) return HTTP 404 Not Found on the official OAuGF server.
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '0.7rem' }}>
            {reportDocs.map((d) => (
              <div key={d.id} style={{ padding: '0.8rem', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-secondary)', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.4rem', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '0.1rem 0.42rem', borderRadius: '999px', backgroundColor: 'var(--badge-neutral-bg)', color: '#1e293b' }}>
                    {d.category}
                  </span>
                  <span className="font-mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    {d.pageCount} pp. · {d.issueCount} issues
                  </span>
                </div>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'flex-start', gap: '0.35rem' }}>
                  <FileWarning size={14} color="#b45309" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                  <span>{d.title}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginTop: 'auto', paddingTop: '0.25rem' }}>
                  <button
                    type="button"
                    onClick={() => handleGenerateReportPdf(d)}
                    disabled={generatingReportId !== null}
                    className="editorial-btn"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.32rem',
                      fontSize: '0.72rem',
                      color: 'var(--banner-green-text)',
                      fontWeight: 600,
                      padding: '0.28rem 0.6rem',
                      cursor: generatingReportId ? 'wait' : 'pointer',
                    }}
                  >
                    <FileText size={12} />
                    {generatingReportId === d.id ? 'Generating PDF...' : 'Generate Report PDF'}
                  </button>
                  <span className="font-mono" style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>
                    Extracted brief · oaugf.ng
                  </span>
                </div>
              </div>
            ))}
            </div>
          </div>
        )}

        {/* SUB-TAB 4: ICPC CEPTI & ZIP TRACKING */}
        {subTab === 'cepti' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '0.65rem' }}>
              <div style={{ padding: '0.75rem', borderRadius: '8px', backgroundColor: 'var(--bg-canvas)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700 }}>CEPTI PHASE IV STATES</div>
                <div className="font-mono" style={{ fontSize: '1.15rem', fontWeight: 800 }}>
                  {ceptiData?.cepti?.phase4?.trackedStatesCount || 20} states · {ceptiData?.cepti?.phase4?.totalTrackedProjectsFromStateTable || 538} projects
                </div>
              </div>
              <div style={{ padding: '0.75rem', borderRadius: '8px', backgroundColor: 'var(--bg-canvas)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700 }}>CEPTI PHASE V RECOVERIES</div>
                <div className="font-mono" style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--banner-green-text)' }}>
                  {fmtRecoveryText(ceptiData?.cepti?.phase5?.highlightsExtracted?.cumulativeSavingsText, '₦5.62B')} Savings
                </div>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                  Out of {fmtRecoveryText(ceptiData?.cepti?.phase5?.highlightsExtracted?.trackedAppropriationText, '₦30.98B')} tracked · {fmtRecoveryText(ceptiData?.cepti?.phase5?.highlightsExtracted?.contractorsReturnedToSiteValueText, '₦3.54B')} contractors returned to site
                </div>
              </div>
              <div style={{ padding: '0.75rem', borderRadius: '8px', backgroundColor: 'var(--bg-canvas)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700 }}>2022–2023 ZIP SCHEDULES</div>
                <div className="font-mono" style={{ fontSize: '1.05rem', fontWeight: 800 }}>
                  {((ceptiData?.zipConstituency?.['2022']?.totalCount || 1713) + (ceptiData?.zipConstituency?.['2023']?.totalCount || 1373)).toLocaleString('en-US')} projects
                </div>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                  ₦100.00B (2022) + ₦100.00B (2023 · {ceptiData?.zipConstituency?.['2023']?.scopeCounts?.SENATORIAL || 267} Senatorial / {ceptiData?.zipConstituency?.['2023']?.scopeCounts?.FEDERAL_CONSTITUENCY || 531} Fed Cons)
                </div>
              </div>
            </div>

            {ceptiData?.cepti?.phase4?.stateDistribution && ceptiData.cepti.phase4.stateDistribution.length > 0 && (
              <div style={{ overflowX: 'auto', border: '1px solid var(--border-subtle)', borderRadius: '8px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.77rem', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ backgroundColor: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                      <th style={{ padding: '0.5rem 0.75rem' }}>S/N</th>
                      <th style={{ padding: '0.5rem 0.75rem' }}>State (CEPTI Phase IV)</th>
                      <th style={{ padding: '0.5rem 0.75rem', textAlign: 'right' }}>Tracked Projects</th>
                      <th style={{ padding: '0.5rem 0.75rem', textAlign: 'right' }}>Share (%)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ceptiData.cepti.phase4.stateDistribution.map((s) => (
                      <tr key={s.sn} style={{ borderBottom: '1px solid var(--border-row)' }}>
                        <td className="font-mono" style={{ padding: '0.45rem 0.75rem' }}>{s.sn}</td>
                        <td style={{ padding: '0.45rem 0.75rem', fontWeight: 600 }}>{s.state}</td>
                        <td className="font-mono tabular-nums" style={{ padding: '0.45rem 0.75rem', textAlign: 'right' }}>{s.trackedProjects}</td>
                        <td className="font-mono tabular-nums" style={{ padding: '0.45rem 0.75rem', textAlign: 'right' }}>{s.sharePct.toFixed(2)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* SUB-TAB 5: ICPC ONGOING COURT DOCKET */}
        {subTab === 'icpc' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div style={{ padding: '0.7rem 0.9rem', borderRadius: '8px', backgroundColor: 'var(--blue-bg)', border: '1px solid var(--blue-border)', fontSize: '0.76rem', color: 'var(--blue-text)' }}>
              <strong>Legal Presumption of Innocence:</strong> {icpcLegalNotice}
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                type="text"
                value={icpcQuery}
                onChange={(e) => setIcpcQuery(e.target.value)}
                placeholder="Search ICPC docket by party name, MDA, charge no., court, or section..."
                style={{ flex: '1 1 260px', padding: '0.42rem 0.75rem', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.8rem' }}
              />
              <span className="font-mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                Showing {icpcCases.length} of {icpcTotal} cases
              </span>
            </div>

            <div style={{ overflowX: 'auto', border: '1px solid var(--border-subtle)', borderRadius: '8px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.76rem', textAlign: 'left' }}>
                <thead>
                  <tr style={{ backgroundColor: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '0.5rem 0.75rem' }}># / Page</th>
                    <th style={{ padding: '0.5rem 0.75rem' }}>Case &amp; Defendant / Office</th>
                    <th style={{ padding: '0.5rem 0.75rem' }}>Charge No. &amp; Court</th>
                    <th style={{ padding: '0.5rem 0.75rem' }}>Offence &amp; Statute (Ongoing)</th>
                  </tr>
                </thead>
                <tbody>
                  {icpcCases.map((c) => (
                    <tr key={c.caseId} style={{ borderBottom: '1px solid var(--border-row)' }}>
                      <td className="font-mono" style={{ padding: '0.48rem 0.75rem', whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                        <div style={{ fontWeight: 700 }}>#{c.caseNumber}</div>
                        <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>p. {c.pdfPage}</div>
                      </td>
                      <td style={{ padding: '0.48rem 0.75rem', maxWidth: '300px', verticalAlign: 'top' }}>
                        <div style={{ fontWeight: 600 }}>{c.caseTitle}</div>
                        {c.mdaName && <span className="editorial-pill" style={{ fontSize: '0.67rem', marginTop: '0.2rem' }}>{c.mdaName}</span>}
                      </td>
                      <td style={{ padding: '0.48rem 0.75rem', maxWidth: '240px', verticalAlign: 'top' }}>
                        {c.chargeNo && <div className="font-mono" style={{ fontWeight: 700, fontSize: '0.72rem' }}>{c.chargeNo}</div>}
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{c.courtAndJudge || '—'}</div>
                      </td>
                      <td style={{ padding: '0.48rem 0.75rem', maxWidth: '280px', verticalAlign: 'top', color: 'var(--text-secondary)' }}>
                        <ExpandableText text={c.offenceStatute || '—'} maxChars={120} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {icpcCases.length < icpcTotal && (
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <button
                  type="button"
                  onClick={loadMoreIcpcCases}
                  disabled={icpcLoadingMore}
                  className="editorial-btn"
                  style={{ fontSize: '0.78rem' }}
                >
                  {icpcLoadingMore
                    ? 'Loading more cases...'
                    : `Load More Cases (${(icpcTotal - icpcCases.length).toLocaleString('en-US')} remaining)`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
