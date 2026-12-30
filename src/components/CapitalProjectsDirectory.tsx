import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FolderKanban,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { ExpandableText } from './ExpandableText';
import { cleanEntityDisplayName } from '../utils/displayText';
import {
  buildCompoundProjectLookup,
  findCompoundForProject,
  type CompoundFlaggedProject,
} from '../utils/ruleEngine';
import { buildRecordDossierUrl } from '../utils/recordDossier';
import { isValidGemmaReview } from '../utils/gemmaReview';
import { formatNairaCompact, formatNairaExact } from '../utils/reportExporter';
import {
  exportTabularDossierDocx,
  exportTabularDossierPdf,
  type TabularDossierSpec,
} from '../utils/documentExporter';
import { buildCanonicalPermalink } from '../utils/urlState';
import { apiUrl } from '../services/apiClient';
import type { YearEvidencePayload } from '../utils/evidenceEngineV3';

export type ProjectQuickFilter =
  | 'all'
  | 'flagged'
  | 'crossLedger'
  | 'paidOnPaper'
  | 'nassInsertion'
  | 'oaugfMda'
  | 'zombieLineage'
  | 'aiEnriched';

export type ProjectSortOption =
  | 'amount-desc'
  | 'risk-desc'
  | 'amount-asc'
  | 'page-asc'
  | 'default';

interface CapitalProjectsDirectoryProps {
  financialYear: number;
  projects: any[];
  compoundProjects: CompoundFlaggedProject[];
  yearEvidence?: YearEvidencePayload | null;
  isScanningForensics?: boolean;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  onSelectProject: (project: any) => void;
}

const PROJECTS_PER_PAGE = 50;

const FILTER_LABELS: Record<ProjectQuickFilter, string> = {
  all: 'All Projects',
  flagged: 'Flagged Only',
  crossLedger: 'Cross-Ledger Only',
  paidOnPaper: 'Paid on Paper',
  nassInsertion: 'NASS Insertion',
  oaugfMda: 'OAuGF-Indicted MDA',
  zombieLineage: 'Zombie Lineage',
  aiEnriched: 'AI Enriched Only',
};

function getRiskScoreBadgeStyle(score: number): {
  bg: string;
  color: string;
  border: string;
} {
  if (score >= 60) {
    return { bg: '#fef2f2', color: 'var(--badge-high-text)', border: 'var(--rose-border)' };
  }
  if (score >= 35) {
    return { bg: '#fffbeb', color: 'var(--badge-medium-text)', border: 'var(--amber-border)' };
  }
  return { bg: '#f1f5f9', color: 'var(--text-primary)', border: 'var(--border-strong)' };
}

function summarizeBadgesText(compound: CompoundFlaggedProject | null): string {
  if (!compound) return 'No rule trigger';
  const tags: string[] = [];
  const b = compound.crossLedgerBadges;
  if (b.paidOnPaper) tags.push('Paid on Paper');
  if (b.billInsertedOrInflated) tags.push('NASS Insertion');
  if (b.mdaOaugfIssuesCount > 0) tags.push(`OAuGF MDA (${b.mdaOaugfIssuesCount})`);
  if (b.zombieRecurringLineage) tags.push('Zombie Lineage');
  if (b.mdaPersonalOrOpaquePayoutFlag) tags.push('Personal/Opaque MDA');
  if (tags.length === 0) {
    return `${compound.ruleCount} rule(s): ${compound.triggeredRules
      .slice(0, 2)
      .map((r) => r.ruleName)
      .join('; ')}`;
  }
  return `${compound.ruleCount} rule(s) · ${tags.join(', ')}`;
}

export const CapitalProjectsDirectory: React.FC<CapitalProjectsDirectoryProps> = ({
  financialYear,
  projects,
  compoundProjects,
  yearEvidence = null,
  isScanningForensics = false,
  searchQuery,
  onSearchQueryChange,
  onSelectProject,
}) => {
  const [quickFilter, setQuickFilter] = useState<ProjectQuickFilter>('all');
  const [projectSort, setProjectSort] = useState<ProjectSortOption>('amount-desc');
  const [projectPage, setProjectPage] = useState(1);
  const [exportingFormat, setExportingFormat] = useState<'pdf' | 'docx' | null>(null);
  const [debouncedSearch, setDebouncedSearch] = useState(searchQuery.trim());
  const [serverRows, setServerRows] = useState<any[] | null>(null);
  const [serverTotalMatches, setServerTotalMatches] = useState<number | null>(null);
  const [serverTotalAmountNaira, setServerTotalAmountNaira] = useState<number | null>(null);
  const [serverLoading, setServerLoading] = useState(false);

  const useServerPagination =
    (quickFilter === 'all' || quickFilter === 'flagged') && projectSort !== 'risk-desc';

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    setQuickFilter((prev) => (prev === 'aiEnriched' ? 'all' : prev));
  }, [financialYear]);

  useEffect(() => {
    setProjectPage(1);
  }, [searchQuery, projectSort, quickFilter, financialYear]);

  useEffect(() => {
    if (!useServerPagination) {
      setServerRows(null);
      setServerTotalMatches(null);
      setServerTotalAmountNaira(null);
      setServerLoading(false);
      return;
    }

    let active = true;
    const ctrl = new AbortController();
    setServerLoading(true);

    const apiSort =
      projectSort === 'amount-asc'
        ? 'amount_asc'
        : projectSort === 'page-asc'
          ? 'page_asc'
          : 'amount_desc';
    const qs = new URLSearchParams({
      year: String(financialYear),
      limit: String(PROJECTS_PER_PAGE),
      offset: String((projectPage - 1) * PROJECTS_PER_PAGE),
      sort: apiSort,
    });
    if (quickFilter === 'flagged') qs.set('flagged_only', '1');
    if (debouncedSearch) qs.set('q', debouncedSearch);

    fetch(apiUrl(`/api/v1/projects?${qs.toString()}`), { signal: ctrl.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.ok && Array.isArray(data.items)) {
          setServerRows(data.items);
          setServerTotalMatches(
            typeof data.totalMatches === 'number' ? data.totalMatches : data.items.length
          );
          setServerTotalAmountNaira(
            typeof data.totalAmountNaira === 'number' ? data.totalAmountNaira : null
          );
        } else {
          setServerRows(null);
          setServerTotalMatches(null);
          setServerTotalAmountNaira(null);
        }
        setServerLoading(false);
      })
      .catch((err) => {
        if (!active || err?.name === 'AbortError') return;
        setServerRows(null);
        setServerTotalMatches(null);
        setServerTotalAmountNaira(null);
        setServerLoading(false);
      });

    return () => {
      active = false;
      ctrl.abort();
    };
  }, [useServerPagination, financialYear, projectPage, projectSort, quickFilter, debouncedSearch]);

  const compoundLookup = useMemo(
    () => buildCompoundProjectLookup(compoundProjects),
    [compoundProjects]
  );

  const enrichedRows = useMemo(() => {
    return projects.map((p) => {
      const compound = findCompoundForProject(compoundLookup, financialYear, p);
      const hasAi = isValidGemmaReview(p?.gemmaReview);
      return {
        project: p,
        compound,
        hasAi,
      };
    });
  }, [projects, compoundLookup, financialYear]);

  const filterCounts = useMemo(() => {
    let flagged = 0;
    let crossLedger = 0;
    let paidOnPaper = 0;
    let nassInsertion = 0;
    let oaugfMda = 0;
    let zombieLineage = 0;
    let aiEnriched = 0;

    for (const row of enrichedRows) {
      if (row.hasAi) aiEnriched += 1;
      const c = row.compound;
      if (!c) continue;
      flagged += 1;
      const b = c.crossLedgerBadges;
      if (
        c.crossLedgerRuleCount > 0 ||
        b.paidOnPaper ||
        b.billInsertedOrInflated ||
        b.mdaOaugfIssuesCount > 0 ||
        b.zombieRecurringLineage
      ) {
        crossLedger += 1;
      }
      if (b.paidOnPaper) paidOnPaper += 1;
      if (b.billInsertedOrInflated) nassInsertion += 1;
      if (b.mdaOaugfIssuesCount > 0) oaugfMda += 1;
      if (b.zombieRecurringLineage) zombieLineage += 1;
    }

    return {
      all: enrichedRows.length,
      flagged,
      crossLedger,
      paidOnPaper,
      nassInsertion,
      oaugfMda,
      zombieLineage,
      aiEnriched,
    };
  }, [enrichedRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const matched = enrichedRows.filter(({ project: p, compound: c, hasAi }) => {
      if (quickFilter === 'aiEnriched' && !hasAi) return false;
      if (quickFilter === 'flagged' && !c) return false;
      if (quickFilter === 'crossLedger') {
        if (!c) return false;
        const b = c.crossLedgerBadges;
        if (
          c.crossLedgerRuleCount === 0 &&
          !b.paidOnPaper &&
          !b.billInsertedOrInflated &&
          b.mdaOaugfIssuesCount === 0 &&
          !b.zombieRecurringLineage
        ) {
          return false;
        }
      }
      if (quickFilter === 'paidOnPaper' && !c?.crossLedgerBadges.paidOnPaper) return false;
      if (quickFilter === 'nassInsertion' && !c?.crossLedgerBadges.billInsertedOrInflated) {
        return false;
      }
      if (quickFilter === 'oaugfMda' && !(c && c.crossLedgerBadges.mdaOaugfIssuesCount > 0)) {
        return false;
      }
      if (quickFilter === 'zombieLineage' && !c?.crossLedgerBadges.zombieRecurringLineage) {
        return false;
      }

      if (!q) return true;
      return (
        (p.projectName || '').toLowerCase().includes(q) ||
        (p.projectCode && String(p.projectCode).toLowerCase().includes(q)) ||
        (p.agency && String(p.agency).toLowerCase().includes(q))
      );
    });

    const sorted = [...matched];
    if (projectSort === 'risk-desc') {
      sorted.sort(
        (a, b) =>
          (b.compound?.compoundRiskScore || 0) - (a.compound?.compoundRiskScore || 0) ||
          (b.compound?.ruleCount || 0) - (a.compound?.ruleCount || 0) ||
          (b.project.amount || 0) - (a.project.amount || 0)
      );
    } else if (projectSort === 'amount-desc') {
      sorted.sort((a, b) => (b.project.amount || 0) - (a.project.amount || 0));
    } else if (projectSort === 'amount-asc') {
      sorted.sort((a, b) => (a.project.amount || 0) - (b.project.amount || 0));
    } else if (projectSort === 'page-asc') {
      sorted.sort((a, b) => (a.project.page || 0) - (b.project.page || 0));
    }
    return sorted;
  }, [enrichedRows, searchQuery, quickFilter, projectSort]);

  const filteredSummary = useMemo(() => {
    let totalAmountNaira = 0;
    let flaggedInFilter = 0;
    let crossLedgerInFilter = 0;
    let paidOrInsertedInFilter = 0;

    for (const r of filteredRows) {
      totalAmountNaira += Number(r.project.amount || 0);
      if (r.compound) {
        flaggedInFilter += 1;
        const b = r.compound.crossLedgerBadges;
        if (
          r.compound.crossLedgerRuleCount > 0 ||
          b.paidOnPaper ||
          b.billInsertedOrInflated ||
          b.mdaOaugfIssuesCount > 0 ||
          b.zombieRecurringLineage
        ) {
          crossLedgerInFilter += 1;
        }
        if (b.paidOnPaper || b.billInsertedOrInflated) {
          paidOrInsertedInFilter += 1;
        }
      }
    }
    return {
      totalAmountNaira,
      flaggedInFilter,
      crossLedgerInFilter,
      paidOrInsertedInFilter,
    };
  }, [filteredRows]);

  const serverEnrichedRows = useMemo(() => {
    if (!serverRows) return [];
    return serverRows.map((p) => ({
      project: p,
      compound: findCompoundForProject(compoundLookup, financialYear, p),
      hasAi: isValidGemmaReview(p?.gemmaReview),
    }));
  }, [serverRows, compoundLookup, financialYear]);

  const isServerActive = useServerPagination && serverRows !== null;
  const totalMatchingCount = isServerActive
    ? (serverTotalMatches ?? serverEnrichedRows.length)
    : filteredRows.length;
  const totalDisplayAmountNaira = isServerActive
    ? (serverTotalAmountNaira ??
      serverEnrichedRows.reduce((acc, r) => acc + Number(r.project.amount || 0), 0))
    : filteredSummary.totalAmountNaira;
  const totalProjectPages = Math.max(1, Math.ceil(totalMatchingCount / PROJECTS_PER_PAGE));
  const paginatedRows = isServerActive
    ? serverEnrichedRows
    : filteredRows.slice((projectPage - 1) * PROJECTS_PER_PAGE, projectPage * PROJECTS_PER_PAGE);

  const handleExportFiltered = async (format: 'pdf' | 'docx') => {
    if (exportingFormat) return;
    setExportingFormat(format);
    try {
      const topRows = (isServerActive ? serverEnrichedRows : filteredRows).slice(0, 80);
      const spec: TabularDossierSpec = {
        filenameBase: `BudgetLens_Capital_Projects_${quickFilter}_FY${financialYear}`,
        eyebrow: `BUDGETLENS CAPITAL PROJECTS WORKBENCH | FY ${financialYear}`,
        title: `Filtered Capital Projects Schedule (FY ${financialYear})`,
        subtitle: `Filter: ${FILTER_LABELS[quickFilter]}${searchQuery.trim() ? ` | Query: "${searchQuery.trim()}"` : ''} | Matching Rows: ${totalMatchingCount.toLocaleString('en-US')}`,
        orientation: 'landscape',
        metadata: [
          { label: 'Fiscal Year', value: `FY ${financialYear}` },
          { label: 'Active Filter', value: FILTER_LABELS[quickFilter] },
          { label: 'Search Query', value: searchQuery.trim() || 'None (All Matching)' },
          { label: 'Matching Total', value: formatNairaCompact(totalDisplayAmountNaira) },
        ],
        kpis: [
          {
            label: 'Matching Line Items',
            value: totalMatchingCount.toLocaleString('en-US'),
            subtext: `FY ${financialYear} matching records`,
          },
          {
            label: 'Filtered Enacted Value',
            value: formatNairaCompact(totalDisplayAmountNaira),
            subtext: formatNairaExact(totalDisplayAmountNaira),
          },
          {
            label: 'Evidence Engine v3.0 Flagged',
            value: filteredSummary.flaggedInFilter.toLocaleString('en-US'),
            subtext: `${filteredSummary.crossLedgerInFilter.toLocaleString('en-US')} with cross-ledger flags`,
          },
          {
            label: 'Paid-on-Paper / Inserted',
            value: filteredSummary.paidOrInsertedInFilter.toLocaleString('en-US'),
            subtext: 'Direct execution or Bill-vs-Act delta hits',
          },
        ],
        narrative: `Filtered capital schedule export combining verbatim FY ${financialYear} Federal Appropriation Act line items with Evidence Engine v3.0 compound risk scores (0–100) and cross-ledger accountability badges (Paid-on-Paper, National Assembly Bill-vs-Act Insertion, OAuGF MDA Query History, and Zombie Recurring Lineage).`,
        tables: [
          {
            heading: `Top ${topRows.length} Matching Capital Line Items (${totalMatchingCount.toLocaleString('en-US')} total matches)`,
            columns: [
              'Code / Page',
              'Verbatim Project Title',
              'Executing MDA',
              'Risk Score',
              'Cross-Ledger & Rule Signals',
              'Enacted (NGN)',
            ],
            rows:
              topRows.length > 0
                ? topRows.map(({ project: p, compound: c }) => [
                    `${p.projectCode || 'ERGP'} (p.${p.page || 0})`,
                    String(p.projectName || '').slice(0, 88),
                    String(p.agency || 'Federal MDA').slice(0, 40),
                    c ? `${c.compoundRiskScore}/100` : '—',
                    summarizeBadgesText(c).slice(0, 82),
                    formatNairaExact(Number(p.amount || 0)),
                  ])
                : [['-', 'No capital line items matched current filter', '-', '-', '-', '-']],
            rightAlignColumns: [3, 5],
          },
        ],
        permalink: buildCanonicalPermalink({
          tab: 'projects',
          year: financialYear,
        }),
        footnote:
          'Sources: Federal Appropriation Act Schedules, Evidence Engine v3.0 (22 rules), Bill-vs-Act Diffs, BPP NOCOPO, OAGF Open Treasury, and OAuGF Constitutional Audit Reports.',
      };

      if (format === 'pdf') {
        await exportTabularDossierPdf(spec);
      } else {
        await exportTabularDossierDocx(spec);
      }
    } finally {
      setExportingFormat(null);
    }
  };

  const hasFullYearSummary =
    isServerActive && !debouncedSearch && quickFilter === 'all' && Boolean(yearEvidence);
  const allPillCount =
    !debouncedSearch && quickFilter === 'all' && serverTotalMatches !== null
      ? serverTotalMatches
      : (yearEvidence?.recordsScanned && !debouncedSearch
          ? yearEvidence.recordsScanned
          : filterCounts.all);
  const flaggedPillCount =
    !debouncedSearch && yearEvidence?.flaggedProjectsCount
      ? yearEvidence.flaggedProjectsCount
      : filterCounts.flagged;

  const quickFilterPills: Array<{
    id: ProjectQuickFilter;
    label: string;
    count: number;
    tone?: 'danger' | 'amber' | 'emerald' | 'slate';
  }> = [
    { id: 'all', label: 'All Projects', count: allPillCount, tone: 'slate' },
    { id: 'flagged', label: 'Flagged Only', count: flaggedPillCount, tone: 'amber' },
    {
      id: 'crossLedger',
      label: 'Cross-Ledger Only',
      count: filterCounts.crossLedger,
      tone: 'danger',
    },
    { id: 'paidOnPaper', label: 'Paid on Paper', count: filterCounts.paidOnPaper, tone: 'danger' },
    {
      id: 'nassInsertion',
      label: 'NASS Insertion',
      count: filterCounts.nassInsertion,
      tone: 'amber',
    },
    { id: 'oaugfMda', label: 'OAuGF-Indicted MDA', count: filterCounts.oaugfMda, tone: 'amber' },
    {
      id: 'zombieLineage',
      label: 'Zombie Lineage',
      count: filterCounts.zombieLineage,
      tone: 'slate',
    },
    ...(filterCounts.aiEnriched > 0
      ? [
          {
            id: 'aiEnriched' as const,
            label: 'AI Enriched Only',
            count: filterCounts.aiEnriched,
            tone: 'emerald' as const,
          },
        ]
      : []),
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      {/* Header & Controls */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
            <h2
              style={{
                fontSize: '1.25rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                margin: 0,
              }}
            >
              <FolderKanban color="#10b981" /> Capital Projects Workbench ({financialYear})
            </h2>
            {isScanningForensics && (
              <span
                className="editorial-pill font-mono"
                style={{
                  backgroundColor: 'var(--emerald-bg)',
                  color: 'var(--banner-green-text)',
                  borderColor: 'var(--emerald-border)',
                }}
              >
                Scoring risk rules...
              </span>
            )}
            {serverLoading && (
              <span
                className="editorial-pill font-mono"
                style={{
                  backgroundColor: 'var(--bg-primary)',
                  color: 'var(--text-primary)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                Loading records...
              </span>
            )}
            {filterCounts.aiEnriched > 0 && (
              <span
                className="editorial-pill font-mono"
                style={{
                  backgroundColor: 'var(--emerald-bg)',
                  color: 'var(--banner-green-text)',
                  borderColor: 'var(--emerald-border)',
                  fontWeight: 700,
                }}
              >
                <Sparkles size={12} color="#059669" /> {filterCounts.aiEnriched.toLocaleString('en-US')}{' '}
                AI Enriched · Live
              </span>
            )}
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0.25rem 0 0' }}>
            Searchable catalog of {(isServerActive ? totalMatchingCount : projects.length).toLocaleString('en-US')} official capital line items
            joined with Evidence Engine v3.0 compound risk scores &amp; cross-ledger signals
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            disabled={exportingFormat !== null || paginatedRows.length === 0}
            onClick={() => handleExportFiltered('pdf')}
            className="editorial-btn-primary"
            style={{ fontSize: '0.74rem', padding: '0.42rem 0.72rem' }}
          >
            <Download size={13} /> {exportingFormat === 'pdf' ? 'Exporting PDF...' : 'Export Filtered (PDF)'}
          </button>
          <button
            type="button"
            disabled={exportingFormat !== null || paginatedRows.length === 0}
            onClick={() => handleExportFiltered('docx')}
            className="editorial-btn"
            style={{ fontSize: '0.74rem', padding: '0.42rem 0.72rem' }}
          >
            <FileSpreadsheet size={13} color="#059669" />{' '}
            {exportingFormat === 'docx' ? 'Exporting DOCX...' : 'Export Filtered (DOCX)'}
          </button>

          <select
            aria-label="Sort capital projects by"
            value={projectSort}
            onChange={(e) => setProjectSort(e.target.value as ProjectSortOption)}
            style={{
              padding: '0.46rem 0.65rem',
              borderRadius: '6px',
              border: '1px solid var(--border-strong)',
              fontSize: '0.78rem',
              backgroundColor: 'var(--card-bg)',
              color: 'var(--text-primary)',
              fontWeight: 600,
            }}
          >
            <option value="amount-desc">Highest Amount (₦)</option>
            <option value="risk-desc">Highest Compound Risk (0–100)</option>
            <option value="amount-asc">Lowest Amount (₦)</option>
            <option value="page-asc">PDF Page Order</option>
            <option value="default">Original Schedule Order</option>
          </select>

          <div style={{ position: 'relative' }}>
            <input
              type="text"
              placeholder="Filter by title, agency, or code..."
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              style={{
                padding: '0.46rem 0.75rem 0.46rem 2.15rem',
                borderRadius: '6px',
                border: '1px solid var(--border-strong)',
                fontSize: '0.8rem',
                width: '250px',
              }}
            />
            <Search
              size={14}
              color="#94a3b8"
              style={{
                position: 'absolute',
                left: '0.7rem',
                top: '50%',
                transform: 'translateY(-50%)',
              }}
            />
          </div>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid-4-cols">
        <div className="dossier-card" style={{ padding: '0.85rem 1rem' }}>
          <div style={{ fontSize: '0.67rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Matching Schedule Lines
          </div>
          <div className="font-mono tabular-nums" style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)', marginTop: '0.15rem' }}>
            {(isServerActive ? totalMatchingCount : filteredRows.length).toLocaleString('en-US')}
          </div>
          <div className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
            {formatNairaCompact(isServerActive ? totalDisplayAmountNaira : filteredSummary.totalAmountNaira)} enacted
          </div>
        </div>

        <div className="dossier-card" style={{ padding: '0.85rem 1rem' }}>
          <div style={{ fontSize: '0.67rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Evidence Engine Flagged
          </div>
          <div className="font-mono tabular-nums" style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--badge-medium-text)', marginTop: '0.15rem' }}>
            {(hasFullYearSummary && yearEvidence
              ? yearEvidence.flaggedProjectsCount
              : isServerActive && quickFilter === 'flagged'
                ? totalMatchingCount
                : filteredSummary.flaggedInFilter
            ).toLocaleString('en-US')}
          </div>
          <div className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
            Triggered 1+ rule checks
          </div>
        </div>

        <div className="dossier-card" style={{ padding: '0.85rem 1rem' }}>
          <div style={{ fontSize: '0.67rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Cross-Ledger Hits
          </div>
          <div className="font-mono tabular-nums" style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--badge-high-text)', marginTop: '0.15rem' }}>
            {(hasFullYearSummary && yearEvidence
              ? yearEvidence.crossLedgerFindingsCount
              : filteredSummary.crossLedgerInFilter
            ).toLocaleString('en-US')}
          </div>
          <div className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
            Linked to external ledgers
          </div>
        </div>

        <div className="dossier-card" style={{ padding: '0.85rem 1rem' }}>
          <div style={{ fontSize: '0.67rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Paid on Paper / NASS Inserted
          </div>
          <div className="font-mono tabular-nums" style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)', marginTop: '0.15rem' }}>
            {filteredSummary.paidOrInsertedInFilter.toLocaleString('en-US')}
          </div>
          <div className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
            In current filtered set
          </div>
        </div>
      </div>

      {/* Investigative Quick Filter Pills */}
      <div
        className="dossier-card mobile-chip-scroll"
        style={{
          padding: '0.65rem 0.9rem',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.4rem',
          alignItems: 'center',
        }}
      >
        <span
          className="font-mono"
          style={{
            fontSize: '0.68rem',
            fontWeight: 700,
            color: 'var(--text-muted)',
            marginRight: '0.25rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.25rem',
          }}
        >
          <ShieldAlert size={13} color="#059669" /> CROSS-LEDGER FILTERS:
        </span>
        {quickFilterPills.map((pill) => {
          const active = quickFilter === pill.id;
          const activeBg =
            pill.tone === 'danger'
              ? '#b91c1c'
              : pill.tone === 'amber'
                ? '#b45309'
                : pill.tone === 'emerald'
                  ? '#059669'
                  : '#0f172a';
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => setQuickFilter(pill.id)}
              style={{
                padding: '0.3rem 0.62rem',
                borderRadius: '999px',
                border: active ? `1px solid ${activeBg}` : '1px solid var(--border-strong)',
                backgroundColor: active ? activeBg : 'var(--card-bg)',
                color: active ? '#ffffff' : '#334155',
                fontSize: '0.71rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.32rem',
              }}
            >
              <span>{pill.label}</span>
              <span
                className="font-mono tabular-nums"
                style={{
                  fontSize: '0.65rem',
                  opacity: active ? 0.95 : 0.75,
                }}
              >
                ({pill.count.toLocaleString('en-US')})
              </span>
            </button>
          );
        })}
      </div>

      {/* Projects Table */}
      <div
        style={{
          backgroundColor: 'var(--card-bg)',
          borderRadius: '10px',
          border: '1px solid var(--border-color)',
          overflow: 'hidden',
        }}
      >
        <div className="projects-desktop-table table-scroll-wrap">
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: '0.82rem',
              textAlign: 'left',
            }}
          >
            <thead>
              <tr
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderBottom: '1px solid var(--border-color)',
                  color: 'var(--text-secondary)',
                  fontWeight: 600,
                }}
              >
                <th style={{ padding: '0.72rem 0.9rem' }}>Code</th>
                <th style={{ padding: '0.72rem 0.9rem' }}>Project Title &amp; Cross-Ledger Signals</th>
                <th style={{ padding: '0.72rem 0.9rem' }}>Executing Agency</th>
                <th style={{ padding: '0.72rem 0.9rem', textAlign: 'center' }}>Risk Score</th>
                <th style={{ padding: '0.72rem 0.9rem', textAlign: 'right' }}>Amount (₦)</th>
                <th style={{ padding: '0.72rem 0.9rem', textAlign: 'center' }}>PDF Page</th>
              </tr>
            </thead>
            <tbody>
              {paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No capital line items match the active search or cross-ledger filter.
                  </td>
                </tr>
              ) : (
                paginatedRows.map(({ project: p, compound, hasAi }, idx) => {
                  const badges = compound?.crossLedgerBadges;
                  const scoreMeta = compound ? getRiskScoreBadgeStyle(compound.compoundRiskScore) : null;

                  return (
                    <tr
                      key={p.id || idx}
                      onClick={() => onSelectProject(p)}
                      style={{ borderBottom: '1px solid var(--border-row)', cursor: 'pointer' }}
                    >
                      <td
                        style={{
                          padding: '0.72rem 0.9rem',
                          fontFamily: 'monospace',
                          fontWeight: 700,
                          color: '#059669',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {p.projectCode || 'ERGP'}
                      </td>
                      <td
                        style={{
                          padding: '0.72rem 0.9rem',
                          color: 'var(--text-primary)',
                          fontWeight: 500,
                          maxWidth: '460px',
                        }}
                      >
                        <ExpandableText text={p.projectName} maxChars={160} />

                        {(hasAi || compound) && (
                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              gap: '0.32rem',
                              marginTop: '0.35rem',
                            }}
                          >
                            {badges?.paidOnPaper && (
                              <span
                                className="font-mono"
                                style={{
                                  fontSize: '0.62rem',
                                  fontWeight: 700,
                                  backgroundColor: 'var(--badge-high-bg)',
                                  color: 'var(--badge-high-text)',
                                  border: '1px solid var(--rose-border)',
                                  padding: '0.07rem 0.38rem',
                                  borderRadius: '4px',
                                }}
                              >
                                Paid on Paper
                              </span>
                            )}
                            {badges?.billInsertedOrInflated && (
                              <span
                                className="font-mono"
                                style={{
                                  fontSize: '0.62rem',
                                  fontWeight: 700,
                                  backgroundColor: 'var(--orange-bg)',
                                  color: 'var(--badge-medium-text)',
                                  border: '1px solid var(--amber-border)',
                                  padding: '0.07rem 0.38rem',
                                  borderRadius: '4px',
                                }}
                              >
                                NASS Insertion
                              </span>
                            )}
                            {badges && badges.mdaOaugfIssuesCount > 0 && (
                              <span
                                className="font-mono"
                                style={{
                                  fontSize: '0.62rem',
                                  fontWeight: 700,
                                  backgroundColor: 'var(--badge-medium-bg)',
                                  color: 'var(--badge-medium-text)',
                                  border: '1px solid var(--amber-border)',
                                  padding: '0.07rem 0.38rem',
                                  borderRadius: '4px',
                                }}
                              >
                                OAuGF-Indicted MDA ({badges.mdaOaugfIssuesCount})
                              </span>
                            )}
                            {badges?.zombieRecurringLineage && (
                              <span
                                className="font-mono"
                                style={{
                                  fontSize: '0.62rem',
                                  fontWeight: 700,
                                  backgroundColor: 'var(--bg-primary)',
                                  color: 'var(--text-primary)',
                                  border: '1px solid var(--border-strong)',
                                  padding: '0.07rem 0.38rem',
                                  borderRadius: '4px',
                                }}
                              >
                                Zombie Lineage
                              </span>
                            )}
                            {badges?.mdaPersonalOrOpaquePayoutFlag && (
                              <span
                                className="font-mono"
                                style={{
                                  fontSize: '0.62rem',
                                  fontWeight: 700,
                                  backgroundColor: 'var(--badge-high-bg)',
                                  color: 'var(--badge-high-text)',
                                  border: '1px solid var(--rose-border)',
                                  padding: '0.07rem 0.38rem',
                                  borderRadius: '4px',
                                }}
                              >
                                Personal/Opaque MDA
                              </span>
                            )}
                            {compound && (
                              <span
                                className="font-mono"
                                title={compound.triggeredRules.map((r) => r.ruleName).join(' • ')}
                                style={{
                                  fontSize: '0.62rem',
                                  fontWeight: 600,
                                  backgroundColor: 'var(--bg-secondary)',
                                  color: 'var(--text-secondary)',
                                  border: '1px solid var(--border-color)',
                                  padding: '0.07rem 0.38rem',
                                  borderRadius: '4px',
                                }}
                              >
                                <AlertTriangle size={9} style={{ verticalAlign: 'middle', marginRight: '0.2rem' }} />
                                {compound.ruleCount} Rule{compound.ruleCount > 1 ? 's' : ''}
                              </span>
                            )}
                            {hasAi && (
                              <span
                                className="font-mono"
                                style={{
                                  fontSize: '0.62rem',
                                  fontWeight: 700,
                                  backgroundColor: 'var(--emerald-bg)',
                                  color: 'var(--banner-green-text)',
                                  border: '1px solid var(--emerald-border)',
                                  padding: '0.07rem 0.38rem',
                                  borderRadius: '4px',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.18rem',
                                }}
                              >
                                <Sparkles size={10} /> AI Enriched
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '0.72rem 0.9rem', color: 'var(--text-secondary)', maxWidth: '240px' }}>
                        <div style={{ fontWeight: 600 }} title={p.agency || 'Federal MDA'}>
                          {cleanEntityDisplayName(p.agency) || 'Federal MDA'}
                        </div>
                        {badges && badges.mdaIntegrityGrade && badges.mdaIntegrityGrade !== 'N/A' && (
                          <span
                            className="font-mono"
                            style={{
                              display: 'inline-block',
                              marginTop: '0.18rem',
                              fontSize: '0.62rem',
                              fontWeight: 700,
                              padding: '0.05rem 0.34rem',
                              borderRadius: '4px',
                              backgroundColor:
                                badges.mdaIntegrityGrade === 'D' || badges.mdaIntegrityGrade === 'F'
                                  ? '#fef2f2'
                                  : '#f1f5f9',
                              color:
                                badges.mdaIntegrityGrade === 'D' || badges.mdaIntegrityGrade === 'F'
                                  ? '#b91c1c'
                                  : '#475569',
                            }}
                          >
                            MDA Grade {badges.mdaIntegrityGrade}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '0.72rem 0.9rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        {compound && scoreMeta ? (
                          <div
                            title={compound.triggeredRules
                              .map((r) => `${r.ruleName} (${r.severity})`)
                              .join('\n')}
                          >
                            <span
                              className="font-mono tabular-nums"
                              style={{
                                display: 'inline-block',
                                padding: '0.15rem 0.45rem',
                                borderRadius: '999px',
                                fontSize: '0.71rem',
                                fontWeight: 700,
                                backgroundColor: scoreMeta.bg,
                                color: scoreMeta.color,
                                border: `1px solid ${scoreMeta.border}`,
                              }}
                            >
                              {compound.compoundRiskScore}/100
                            </span>
                            {compound.crossLedgerRuleCount > 0 && (
                              <div
                                className="font-mono"
                                style={{ fontSize: '0.61rem', color: 'var(--text-muted)', marginTop: '0.12rem' }}
                              >
                                {compound.crossLedgerRuleCount} cross-ledger
                              </div>
                            )}
                          </div>
                        ) : Array.isArray(p.forensicEvidenceFlags) && p.forensicEvidenceFlags.length > 0 ? (
                          <span
                            className="font-mono tabular-nums"
                            title={p.forensicEvidenceFlags.map((f: any) => f?.ruleName || f?.ruleId || 'Flag').join('\n')}
                            style={{
                              display: 'inline-block',
                              padding: '0.14rem 0.45rem',
                              borderRadius: '999px',
                              fontSize: '0.69rem',
                              fontWeight: 700,
                              backgroundColor: 'var(--orange-bg)',
                              color: 'var(--badge-medium-text)',
                              border: '1px solid var(--amber-border)',
                            }}
                          >
                            {p.forensicEvidenceFlags.length} flag{p.forensicEvidenceFlags.length > 1 ? 's' : ''}
                          </span>
                        ) : (
                          <span className="font-mono" style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                            —
                          </span>
                        )}
                      </td>
                      <td
                        className="font-mono tabular-nums"
                        style={{
                          padding: '0.72rem 0.9rem',
                          textAlign: 'right',
                          fontWeight: 700,
                          color: 'var(--text-primary)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        ₦{p.amount ? Number(p.amount).toLocaleString('en-US') : '0'}
                      </td>
                      <td
                        style={{
                          padding: '0.72rem 0.9rem',
                          textAlign: 'center',
                          color: 'var(--text-muted)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                          <span>Page {p.page}</span>
                          <a
                            href={buildRecordDossierUrl({
                              year: financialYear,
                              item: p.projectCode || p.id || 'ERGP',
                              page: p.page,
                            })}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            title="Open full Official Record Dossier in new tab"
                            style={{ color: '#059669', display: 'inline-flex', alignItems: 'center' }}
                          >
                            <ExternalLink size={13} />
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Native Card Feed (<= 640px) */}
        <div className="projects-mobile-cards" style={{ padding: '0.75rem' }}>
          {paginatedRows.length === 0 ? (
            <div style={{ padding: '1.25rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              No capital line items match the active search or cross-ledger filter.
            </div>
          ) : (
            paginatedRows.map(({ project: p, compound, hasAi }, idx) => {
              const badges = compound?.crossLedgerBadges;
              const scoreMeta = compound ? getRiskScoreBadgeStyle(compound.compoundRiskScore) : null;
              return (
                <div
                  key={`mobile-${p.id || idx}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectProject(p)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectProject(p);
                    }
                  }}
                  style={{
                    border: '1px solid var(--border-color)',
                    borderRadius: '10px',
                    padding: '0.8rem 0.85rem',
                    backgroundColor: '#fafaf9',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.45rem',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                    <span className="font-mono" style={{ fontSize: '0.72rem', fontWeight: 700, color: '#059669' }}>
                      {p.projectCode || 'ERGP'}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      {scoreMeta && compound && (
                        <span
                          className="font-mono tabular-nums"
                          style={{
                            padding: '0.1rem 0.42rem',
                            borderRadius: '999px',
                            fontSize: '0.66rem',
                            fontWeight: 700,
                            backgroundColor: scoreMeta.bg,
                            color: scoreMeta.color,
                            border: `1px solid ${scoreMeta.border}`,
                          }}
                        >
                          {compound.compoundRiskScore}/100
                        </span>
                      )}
                      <span className="font-mono tabular-nums" style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                        ₦{p.amount ? Number(p.amount).toLocaleString('en-US') : '0'}
                      </span>
                    </div>
                  </div>

                  <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.38 }}>
                    <ExpandableText text={p.projectName} maxChars={140} />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                    <span
                      title={p.agency || 'Federal MDA'}
                      style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600 }}
                    >
                      {cleanEntityDisplayName(p.agency) || 'Federal MDA'}
                    </span>
                    <a
                      href={buildRecordDossierUrl({
                        year: financialYear,
                        item: p.projectCode || p.id || 'ERGP',
                        page: p.page,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      style={{ color: '#059669', display: 'inline-flex', alignItems: 'center', gap: '0.22rem', flexShrink: 0, fontWeight: 600, textDecoration: 'none' }}
                    >
                      Pg {p.page} <ExternalLink size={12} />
                    </a>
                  </div>

                  {(hasAi || badges?.paidOnPaper || badges?.billInsertedOrInflated || (badges && badges.mdaOaugfIssuesCount > 0)) && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginTop: '0.1rem' }}>
                      {badges?.paidOnPaper && (
                        <span className="font-mono" style={{ fontSize: '0.62rem', fontWeight: 700, backgroundColor: 'var(--badge-high-bg)', color: 'var(--badge-high-text)', border: '1px solid var(--rose-border)', padding: '0.06rem 0.34rem', borderRadius: '4px' }}>
                          Paid on Paper
                        </span>
                      )}
                      {badges?.billInsertedOrInflated && (
                        <span className="font-mono" style={{ fontSize: '0.62rem', fontWeight: 700, backgroundColor: 'var(--orange-bg)', color: 'var(--badge-medium-text)', border: '1px solid var(--amber-border)', padding: '0.06rem 0.34rem', borderRadius: '4px' }}>
                          NASS Insertion
                        </span>
                      )}
                      {badges && badges.mdaOaugfIssuesCount > 0 && (
                        <span className="font-mono" style={{ fontSize: '0.62rem', fontWeight: 700, backgroundColor: 'var(--badge-medium-bg)', color: 'var(--badge-medium-text)', border: '1px solid var(--amber-border)', padding: '0.06rem 0.34rem', borderRadius: '4px' }}>
                          OAuGF ({badges.mdaOaugfIssuesCount})
                        </span>
                      )}
                      {hasAi && (
                        <span className="font-mono" style={{ fontSize: '0.62rem', fontWeight: 700, backgroundColor: 'var(--emerald-bg)', color: 'var(--banner-green-text)', border: '1px solid var(--emerald-border)', padding: '0.06rem 0.34rem', borderRadius: '4px' }}>
                          AI Enriched
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '0.75rem 1rem',
            backgroundColor: 'var(--bg-secondary)',
            borderTop: '1px solid var(--border-color)',
            fontSize: '0.775rem',
            color: 'var(--text-secondary)',
            flexWrap: 'wrap',
            gap: '0.5rem',
          }}
        >
          <span>
            Showing {totalMatchingCount === 0 ? 0 : (projectPage - 1) * PROJECTS_PER_PAGE + 1}–
            {Math.min(projectPage * PROJECTS_PER_PAGE, totalMatchingCount)} of{' '}
            {totalMatchingCount.toLocaleString('en-US')} matching projects
          </span>
          <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
            <button
              type="button"
              disabled={projectPage <= 1}
              onClick={() => setProjectPage((p) => Math.max(1, p - 1))}
              style={{
                padding: '0.3rem 0.65rem',
                borderRadius: '5px',
                border: '1px solid var(--border-strong)',
                backgroundColor: 'var(--card-bg)',
                color: projectPage <= 1 ? '#94a3b8' : '#0f172a',
                fontWeight: 600,
              }}
            >
              Previous
            </button>
            <span style={{ fontWeight: 700 }}>
              Page {projectPage} / {totalProjectPages}
            </span>
            <button
              type="button"
              disabled={projectPage >= totalProjectPages}
              onClick={() => setProjectPage((p) => Math.min(totalProjectPages, p + 1))}
              style={{
                padding: '0.3rem 0.65rem',
                borderRadius: '5px',
                border: '1px solid var(--border-strong)',
                backgroundColor: 'var(--card-bg)',
                color: projectPage >= totalProjectPages ? '#94a3b8' : '#0f172a',
                fontWeight: 600,
              }}
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
