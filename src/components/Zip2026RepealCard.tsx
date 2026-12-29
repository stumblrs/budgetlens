import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ZIP_2026_MDA_SUMMARY, ZIP_2026_PROJECTS } from '../data/zip2026RepealEnact';

const PAGE_SIZE = 15;

export const Zip2026RepealCard: React.FC = () => {
  const [search, setSearch] = useState('');
  const [ministryFilter, setMinistryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'NEW' | 'ONGOING'>('ALL');
  const [page, setPage] = useState(0);

  const stats = useMemo(() => {
    const totalNaira = ZIP_2026_MDA_SUMMARY.reduce((a, b) => a + b.totalNaira, 0);
    const newCount = ZIP_2026_PROJECTS.filter((p) => p.status === 'NEW').length;
    const ongoingCount = ZIP_2026_PROJECTS.filter((p) => p.status === 'ONGOING' || p.status === 'ON-GOING').length;
    return {
      totalB: totalNaira / 1e9,
      projectCount: ZIP_2026_PROJECTS.length,
      ministryCount: ZIP_2026_MDA_SUMMARY.length,
      newCount,
      newPct: (newCount / Math.max(1, ZIP_2026_PROJECTS.length)) * 100,
      ongoingCount,
    };
  }, []);

  const topMdas = useMemo(
    () =>
      ZIP_2026_MDA_SUMMARY.slice(0, 10).map((m) => ({
        name: m.ministry.length > 22 ? `${m.ministry.slice(0, 20)}…` : m.ministry,
        fullName: m.ministry,
        amountB: Number((m.totalNaira / 1e9).toFixed(2)),
      })),
    []
  );

  const ministries = useMemo(() => {
    const set = new Set(ZIP_2026_PROJECTS.map((p) => p.ministry).filter(Boolean));
    return Array.from(set).sort();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ZIP_2026_PROJECTS.filter((p) => {
      if (ministryFilter !== 'ALL' && p.ministry !== ministryFilter) return false;
      if (statusFilter === 'NEW' && p.status !== 'NEW') return false;
      if (statusFilter === 'ONGOING' && p.status !== 'ONGOING' && p.status !== 'ON-GOING') return false;
      if (q) {
        const hay = `${p.code} ${p.title} ${p.agency} ${p.ministry}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => b.amountNaira - a.amountNaira);
  }, [search, ministryFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  return (
    <section
      aria-labelledby="zip-2026-heading"
      className="dossier-card"
      style={{
        padding: '1.25rem 1.4rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem',
      }}
    >
      <div>
        <h3
          id="zip-2026-heading"
          className="font-editorial"
          style={{ margin: 0, fontSize: '1.18rem', fontWeight: 600, color: 'var(--text-primary)' }}
        >
          2026 Zonal Intervention Projects (Repeal &amp; Re-enactment Act)
        </h3>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
          Official enacted constituency projects from the revised ₦66.46T FY 2026 Appropriation Act (valid through March 31, 2027).
        </p>
      </div>

      {/* KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: '0.55rem' }}>
        <div style={{ padding: '0.6rem 0.75rem', borderRadius: '8px', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)' }}>
          <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>Enacted ZIP Pool</div>
          <div className="font-mono tabular-nums" style={{ fontSize: '1.08rem', fontWeight: 700, color: 'var(--emerald-primary)', marginTop: '0.12rem' }}>
            ₦{stats.totalB.toFixed(2)}B
          </div>
        </div>
        <div style={{ padding: '0.6rem 0.75rem', borderRadius: '8px', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)' }}>
          <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>Total Projects</div>
          <div className="font-mono tabular-nums" style={{ fontSize: '1.08rem', fontWeight: 700, color: 'var(--text-primary)', marginTop: '0.12rem' }}>
            {stats.projectCount.toLocaleString()}
          </div>
        </div>
        <div style={{ padding: '0.6rem 0.75rem', borderRadius: '8px', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)' }}>
          <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>Ministries</div>
          <div className="font-mono tabular-nums" style={{ fontSize: '1.08rem', fontWeight: 700, color: 'var(--text-primary)', marginTop: '0.12rem' }}>
            {stats.ministryCount}
          </div>
        </div>
        <div style={{ padding: '0.6rem 0.75rem', borderRadius: '8px', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)' }}>
          <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>Marked NEW</div>
          <div className="font-mono tabular-nums" style={{ fontSize: '1.08rem', fontWeight: 700, color: '#f59e0b', marginTop: '0.12rem' }}>
            {stats.newCount} ({stats.newPct.toFixed(1)}%)
          </div>
        </div>
      </div>

      {/* Top 10 Ministries Bar Chart */}
      <div style={{ width: '100%', height: 245, border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '0.75rem 0.75rem 0.25rem 0' }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={topMdas} layout="vertical" margin={{ top: 4, right: 20, left: 10, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
            <XAxis type="number" tickFormatter={(v) => `₦${v}B`} tick={{ fill: 'var(--text-muted)', fontSize: 10 }} stroke="var(--border-strong)" />
            <YAxis type="category" dataKey="name" width={155} tick={{ fill: 'var(--text-secondary)', fontSize: 10 }} stroke="var(--border-strong)" />
            <Tooltip
              formatter={(value: unknown) => [`₦${Number(value).toFixed(2)}B`, 'ZIP Allocation']}
              labelFormatter={(_label, payload) => payload?.[0]?.payload?.fullName || ''}
              contentStyle={{
                backgroundColor: 'var(--card-bg)',
                border: '1px solid var(--border-strong)',
                borderRadius: '8px',
                fontSize: '0.74rem',
                color: 'var(--text-primary)',
              }}
            />
            <Bar dataKey="amountB" fill="#10b981" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
          placeholder="Search code, title, agency (e.g. solar, borehole, road)..."
          aria-label="Search 2026 ZIP projects"
          style={{
            flex: '1 1 220px',
            padding: '0.38rem 0.65rem',
            borderRadius: '6px',
            border: '1px solid var(--border-color)',
            backgroundColor: 'var(--bg-primary)',
            color: 'var(--text-primary)',
            fontSize: '0.75rem',
          }}
        />
        <select
          value={ministryFilter}
          onChange={(e) => {
            setMinistryFilter(e.target.value);
            setPage(0);
          }}
          aria-label="Filter by ministry"
          style={{
            padding: '0.38rem 0.55rem',
            borderRadius: '6px',
            border: '1px solid var(--border-color)',
            backgroundColor: 'var(--bg-primary)',
            color: 'var(--text-primary)',
            fontSize: '0.74rem',
            maxWidth: '220px',
          }}
        >
          <option value="ALL">All Ministries ({ministries.length})</option>
          {ministries.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        {(['ALL', 'NEW', 'ONGOING'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => {
              setStatusFilter(st);
              setPage(0);
            }}
            style={{
              padding: '0.3rem 0.55rem',
              borderRadius: '6px',
              fontSize: '0.7rem',
              fontWeight: 700,
              cursor: 'pointer',
              border: statusFilter === st ? '1px solid var(--emerald-primary)' : '1px solid var(--border-subtle)',
              backgroundColor: statusFilter === st ? 'var(--emerald-bg)' : 'transparent',
              color: statusFilter === st ? 'var(--banner-green-text)' : 'var(--text-muted)',
            }}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Paginated Project Table */}
      <div style={{ overflowX: 'auto', border: '1px solid var(--border-subtle)', borderRadius: '8px' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.74rem' }}>
          <thead>
            <tr style={{ backgroundColor: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-subtle)' }}>
              <th style={{ textAlign: 'left', padding: '0.48rem 0.6rem', color: 'var(--text-secondary)', fontWeight: 700 }}>Code</th>
              <th style={{ textAlign: 'left', padding: '0.48rem 0.6rem', color: 'var(--text-secondary)', fontWeight: 700 }}>Project Title</th>
              <th style={{ textAlign: 'left', padding: '0.48rem 0.6rem', color: 'var(--text-secondary)', fontWeight: 700 }}>Ministry / Agency</th>
              <th style={{ textAlign: 'center', padding: '0.48rem 0.6rem', color: 'var(--text-secondary)', fontWeight: 700 }}>Status</th>
              <th style={{ textAlign: 'right', padding: '0.48rem 0.6rem', color: 'var(--text-secondary)', fontWeight: 700 }}>Amount</th>
            </tr>
          </thead>
          <tbody>
            {pageRows.map((p, idx) => (
              <tr key={`${p.code}-${idx}`} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                <td className="font-mono" style={{ padding: '0.42rem 0.6rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                  {p.code || '—'}
                </td>
                <td style={{ padding: '0.42rem 0.6rem', color: 'var(--text-primary)', maxWidth: '340px' }}>{p.title}</td>
                <td style={{ padding: '0.42rem 0.6rem', color: 'var(--text-secondary)', fontSize: '0.7rem' }}>
                  <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{p.ministry}</div>
                  <div>{p.agency}</div>
                </td>
                <td style={{ textAlign: 'center', padding: '0.42rem 0.6rem' }}>
                  <span
                    className="font-mono"
                    style={{
                      fontSize: '0.64rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.42rem',
                      borderRadius: '999px',
                      backgroundColor: p.status === 'NEW' ? 'rgba(245, 158, 11, 0.16)' : 'rgba(16, 185, 129, 0.16)',
                      color: p.status === 'NEW' ? '#f59e0b' : 'var(--emerald-primary)',
                    }}
                  >
                    {p.status}
                  </span>
                </td>
                <td className="font-mono tabular-nums" style={{ textAlign: 'right', padding: '0.42rem 0.6rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                  ₦{(p.amountNaira / 1e6).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}M
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="font-mono" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.68rem', color: 'var(--text-muted)' }}>
        <span>
          Showing {filtered.length === 0 ? 0 : safePage * PAGE_SIZE + 1}–{Math.min(filtered.length, (safePage + 1) * PAGE_SIZE)} of {filtered.length} matching projects
        </span>
        <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
          <button
            type="button"
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="editorial-btn"
            style={{ fontSize: '0.68rem', padding: '0.2rem 0.5rem', opacity: safePage === 0 ? 0.5 : 1 }}
          >
            Prev
          </button>
          <span>
            {safePage + 1} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages - 1}
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            className="editorial-btn"
            style={{ fontSize: '0.68rem', padding: '0.2rem 0.5rem', opacity: safePage >= totalPages - 1 ? 0.5 : 1 }}
          >
            Next
          </button>
        </div>
      </div>
    </section>
  );
};
