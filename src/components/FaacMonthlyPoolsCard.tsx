import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FAAC_MONTHLY_HIGHLIGHTS } from '../data/faacMonthlyHighlights';

const MONTH_SHORT = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const FaacMonthlyPoolsCard: React.FC = () => {
  const [yearFilter, setYearFilter] = useState<'all' | 2024 | 2025 | 2026>('all');

  const filtered = useMemo(() => {
    const list =
      yearFilter === 'all'
        ? FAAC_MONTHLY_HIGHLIGHTS
        : FAAC_MONTHLY_HIGHLIGHTS.filter((r) => r.year === yearFilter);
    return list.map((r) => ({
      ...r,
      shortLabel: `${MONTH_SHORT[r.month]} '${String(r.year).slice(2)}`,
    }));
  }, [yearFilter]);

  const totals = useMemo(() => {
    const sum = (k: 'totalB' | 'fgnB' | 'statesB' | 'lgcsB' | 'derivationB' | 'fctB') =>
      filtered.reduce((acc, r) => acc + r[k], 0);
    return {
      totalT: sum('totalB') / 1000,
      fgnT: sum('fgnB') / 1000,
      statesT: sum('statesB') / 1000,
      lgcsT: sum('lgcsB') / 1000,
      derivT: sum('derivationB') / 1000,
      fctB: sum('fctB'),
    };
  }, [filtered]);

  return (
    <section
      aria-labelledby="faac-pools-heading"
      className="dossier-card"
      style={{
        padding: '1.25rem 1.4rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.6rem' }}>
        <div>
          <h3
            id="faac-pools-heading"
            className="font-editorial"
            style={{ margin: 0, fontSize: '1.18rem', fontWeight: 600, color: 'var(--text-primary)' }}
          >
            Monthly FAAC 3-Tier Distribution &amp; 13% Derivation (2024–2026)
          </h3>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
            Extracted from all 23 official NBS / OAGF monthly FAAC PDF reports — including FGN, States, LGCs, 13% oil derivation, and FCT Abuja.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.3rem' }}>
          {(['all', 2024, 2025, 2026] as const).map((y) => (
            <button
              key={String(y)}
              type="button"
              onClick={() => setYearFilter(y)}
              className="font-mono"
              style={{
                padding: '0.22rem 0.52rem',
                borderRadius: '6px',
                fontSize: '0.68rem',
                fontWeight: 700,
                cursor: 'pointer',
                border: yearFilter === y ? '1px solid var(--emerald-primary)' : '1px solid var(--border-subtle)',
                backgroundColor: yearFilter === y ? 'var(--emerald-bg)' : 'transparent',
                color: yearFilter === y ? 'var(--banner-green-text)' : 'var(--text-muted)',
              }}
            >
              {y === 'all' ? 'All (23 mo)' : y}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '0.55rem' }}>
        {[
          { label: 'Gross Pool Disbursed', value: `₦${totals.totalT.toFixed(2)}T`, color: 'var(--text-primary)' },
          { label: 'FGN Share', value: `₦${totals.fgnT.toFixed(2)}T`, color: '#10b981' },
          { label: '36 States Share', value: `₦${totals.statesT.toFixed(2)}T`, color: '#3b82f6' },
          { label: '774 LGCs Share', value: `₦${totals.lgcsT.toFixed(2)}T`, color: '#f59e0b' },
          { label: '13% Oil Derivation', value: `₦${totals.derivT.toFixed(2)}T`, color: '#f43f5e' },
          { label: 'FCT Abuja Share', value: `₦${totals.fctB.toFixed(1)}B`, color: '#8b5cf6' },
        ].map((k) => (
          <div
            key={k.label}
            style={{
              padding: '0.6rem 0.75rem',
              borderRadius: '8px',
              backgroundColor: 'var(--bg-secondary)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>{k.label}</div>
            <div className="font-mono tabular-nums" style={{ fontSize: '1.02rem', fontWeight: 700, color: k.color, marginTop: '0.12rem' }}>
              {k.value}
            </div>
          </div>
        ))}
      </div>

      {/* Stacked Bar Chart */}
      <div style={{ width: '100%', height: 270, border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '0.75rem 0.5rem 0.25rem 0' }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={filtered} margin={{ top: 8, right: 16, left: 6, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
            <XAxis dataKey="shortLabel" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} stroke="var(--border-strong)" />
            <YAxis tickFormatter={(v) => `₦${(v / 1000).toFixed(1)}T`} tick={{ fill: 'var(--text-muted)', fontSize: 10 }} stroke="var(--border-strong)" />
            <Tooltip
              formatter={(value: unknown, name: unknown) => [`₦${Number(value).toFixed(1)}B`, String(name)]}
              contentStyle={{
                backgroundColor: 'var(--card-bg)',
                border: '1px solid var(--border-strong)',
                borderRadius: '8px',
                fontSize: '0.74rem',
                color: 'var(--text-primary)',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '0.72rem' }} />
            <Bar dataKey="fgnB" name="FGN" stackId="a" fill="#10b981" />
            <Bar dataKey="statesB" name="States" stackId="a" fill="#3b82f6" />
            <Bar dataKey="lgcsB" name="LGCs" stackId="a" fill="#f59e0b" />
            <Bar dataKey="derivationB" name="13% Derivation" stackId="a" fill="#f43f5e" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="font-mono" style={{ fontSize: '0.67rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
        <span>Source: NBS / OAGF Monthly FAAC PDF Key Highlights (pp. 4–5)</span>
        <span>2024: 4 mo (Aug, Sep, Nov, Dec) · 2025: 12/12 full · 2026: Jan–Jul YTD</span>
      </div>
    </section>
  );
};
