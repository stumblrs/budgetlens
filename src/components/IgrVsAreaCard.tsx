import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { getPopulatedStateFiscalYears, getStateFiscalValuesForYear } from '../data/stateFiscalSeries';
import { STATE_GEOGRAPHY, TOTAL_NIGERIA_AREA_KM2 } from '../data/stateGeography';

const ZONE_COLORS: Record<string, string> = {
  'South West': '#f59e0b',
  'South South': '#06b6d4',
  'South East': '#ec4899',
  'North Central': '#8b5cf6',
  'North West': '#10b981',
  'North East': '#3b82f6',
};

type SortKey = 'density' | 'igr' | 'area' | 'shareRatio';

interface Row {
  state: string;
  zone: string;
  areaKm2: number;
  igrB: number;
  densityMPerKm2: number;
  landSharePct: number;
  igrSharePct: number;
  shareRatio: number; // igrSharePct / landSharePct (>1 means punches above land weight)
}

export const IgrVsAreaCard: React.FC = () => {
  const igrYears = useMemo(() => getPopulatedStateFiscalYears('igr'), []);
  const latestYear = igrYears[igrYears.length - 1] ?? 2025;
  const [selectedYear, setSelectedYear] = useState<number>(latestYear);
  const [sortKey, setSortKey] = useState<SortKey>('density');
  const [showAll, setShowAll] = useState<boolean>(false);
  const [scaleMode, setScaleMode] = useState<'log' | 'linear'>('log');
  const [excludeLagos, setExcludeLagos] = useState<boolean>(false);

  const LABELED_STATES = new Set(['Lagos', 'Rivers', 'Enugu', 'FCT', 'Ogun', 'Delta', 'Oyo', 'Kano', 'Niger', 'Borno', 'Yobe']);

  const activeYear = igrYears.includes(selectedYear) ? selectedYear : latestYear;

  const { rows, totalIgrB, totalArea, topDensity, largestState, pearsonR } = useMemo(() => {
    const igrMap = getStateFiscalValuesForYear('igr', activeYear);
    const list: Row[] = [];
    let sumIgr = 0;
    let sumArea = 0;

    for (const [state, igrB] of Object.entries(igrMap)) {
      const geo = STATE_GEOGRAPHY[state];
      if (!geo || igrB <= 0) continue;
      sumIgr += igrB;
      sumArea += geo.areaKm2;
    }
    const safeArea = Math.max(1, sumArea || TOTAL_NIGERIA_AREA_KM2);
    const safeIgr = Math.max(0.001, sumIgr);

    for (const [state, igrB] of Object.entries(igrMap)) {
      const geo = STATE_GEOGRAPHY[state];
      if (!geo || igrB <= 0) continue;
      const landSharePct = (geo.areaKm2 / safeArea) * 100;
      const igrSharePct = (igrB / safeIgr) * 100;
      list.push({
        state,
        zone: geo.zone,
        areaKm2: geo.areaKm2,
        igrB,
        densityMPerKm2: (igrB * 1000) / geo.areaKm2, // ₦B -> ₦M / km²
        landSharePct,
        igrSharePct,
        shareRatio: igrSharePct / Math.max(0.001, landSharePct),
      });
    }

    // Pearson correlation between land area and IGR
    let r = 0;
    if (list.length > 2) {
      const meanX = list.reduce((a, b) => a + b.areaKm2, 0) / list.length;
      const meanY = list.reduce((a, b) => a + b.igrB, 0) / list.length;
      let num = 0;
      let denX = 0;
      let denY = 0;
      for (const it of list) {
        const dx = it.areaKm2 - meanX;
        const dy = it.igrB - meanY;
        num += dx * dy;
        denX += dx * dx;
        denY += dy * dy;
      }
      r = denX > 0 && denY > 0 ? num / Math.sqrt(denX * denY) : 0;
    }

    const byDensity = [...list].sort((a, b) => b.densityMPerKm2 - a.densityMPerKm2);
    const byArea = [...list].sort((a, b) => b.areaKm2 - a.areaKm2);

    return {
      rows: list,
      totalIgrB: sumIgr,
      totalArea: safeArea,
      topDensity: byDensity[0],
      largestState: byArea[0],
      pearsonR: r,
    };
  }, [activeYear]);

  const sortedRows = useMemo(() => {
    return [...rows].sort((a, b) => {
      if (sortKey === 'igr') return b.igrB - a.igrB;
      if (sortKey === 'area') return b.areaKm2 - a.areaKm2;
      if (sortKey === 'shareRatio') return b.shareRatio - a.shareRatio;
      return b.densityMPerKm2 - a.densityMPerKm2;
    });
  }, [rows, sortKey]);

  const displayedRows = showAll ? sortedRows : sortedRows.slice(0, 12);

  return (
    <section
      aria-labelledby="igr-vs-area-heading"
      className="dossier-card"
      style={{
        padding: '1.25rem 1.4rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.05rem',
      }}
    >
      {/* Header + Year Picker */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h3
            id="igr-vs-area-heading"
            className="font-editorial"
            style={{ margin: 0, fontSize: '1.18rem', fontWeight: 600, color: 'var(--text-primary)' }}
          >
            State Land Area vs. IGR — Revenue Density Analysis ({activeYear})
          </h3>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
            Smaller, urbanized states generate dramatically higher internal revenue per km² than vast agrarian states.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.28rem', flexWrap: 'wrap', maxWidth: '460px', justifyContent: 'flex-end' }}>
          {igrYears.map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => setSelectedYear(yr)}
              className="font-mono"
              style={{
                padding: '0.2rem 0.48rem',
                borderRadius: '6px',
                fontSize: '0.68rem',
                fontWeight: 700,
                cursor: 'pointer',
                border: activeYear === yr ? '1px solid var(--emerald-primary)' : '1px solid var(--border-subtle)',
                backgroundColor: activeYear === yr ? 'var(--emerald-bg)' : 'transparent',
                color: activeYear === yr ? 'var(--banner-green-text)' : 'var(--text-muted)',
              }}
            >
              {yr}
            </button>
          ))}
        </div>
      </div>

      {/* Headline Insight Callouts */}
      {topDensity && largestState && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.65rem' }}>
          <div style={{ padding: '0.75rem 0.9rem', borderRadius: '8px', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>Highest Revenue Density</div>
            <div className="font-mono tabular-nums" style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--emerald-primary)', marginTop: '0.15rem' }}>
              ₦{topDensity.densityMPerKm2.toFixed(1)}M / km²
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
              {topDensity.state} ({topDensity.areaKm2.toLocaleString()} km² · {topDensity.igrSharePct.toFixed(1)}% of IGR)
            </div>
          </div>

          <div style={{ padding: '0.75rem 0.9rem', borderRadius: '8px', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>Largest State by Land Area</div>
            <div className="font-mono tabular-nums" style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)', marginTop: '0.15rem' }}>
              ₦{largestState.densityMPerKm2.toFixed(2)}M / km²
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
              {largestState.state} ({largestState.areaKm2.toLocaleString()} km² · {largestState.landSharePct.toFixed(1)}% land, {largestState.igrSharePct.toFixed(1)}% IGR)
            </div>
          </div>

          <div style={{ padding: '0.75rem 0.9rem', borderRadius: '8px', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>Area ↔ IGR Correlation (Pearson r)</div>
            <div className="font-mono tabular-nums" style={{ fontSize: '1.15rem', fontWeight: 700, color: pearsonR < 0 ? '#f43f5e' : 'var(--text-primary)', marginTop: '0.15rem' }}>
              r = {pearsonR.toFixed(2)}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
              {pearsonR < -0.2
                ? 'Negative correlation: larger states collect less IGR'
                : 'Weak correlation: geography alone does not drive IGR'}
            </div>
          </div>
        </div>
      )}

      {/* Scale & Outlier Controls */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Y-Axis:</span>
          {(['log', 'linear'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setScaleMode(m)}
              style={{
                padding: '0.2rem 0.55rem',
                borderRadius: '6px',
                fontSize: '0.7rem',
                fontWeight: 700,
                cursor: 'pointer',
                border: scaleMode === m ? '1px solid var(--emerald-primary)' : '1px solid var(--border-subtle)',
                backgroundColor: scaleMode === m ? 'var(--emerald-bg)' : 'transparent',
                color: scaleMode === m ? 'var(--banner-green-text)' : 'var(--text-muted)',
              }}
            >
              {m === 'log' ? 'Log Scale (Spread All)' : 'Linear Scale'}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setExcludeLagos((v) => !v)}
            style={{
              padding: '0.2rem 0.55rem',
              borderRadius: '6px',
              fontSize: '0.7rem',
              fontWeight: 700,
              cursor: 'pointer',
              border: excludeLagos ? '1px solid var(--emerald-primary)' : '1px solid var(--border-subtle)',
              backgroundColor: excludeLagos ? 'var(--emerald-bg)' : 'transparent',
              color: excludeLagos ? 'var(--banner-green-text)' : 'var(--text-muted)',
            }}
          >
            {excludeLagos ? 'Showing 36 (Lagos hidden)' : 'Hide Lagos Outlier'}
          </button>
        </div>
        <span className="font-mono" style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
          Bubble size = IGR Density (₦M / km²)
        </span>
      </div>

      {/* Scatter Plot: Area vs IGR */}
      <div style={{ width: '100%', height: 340, border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '0.75rem 0.75rem 0.25rem 0' }}>
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 18, right: 28, bottom: 18, left: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
            <XAxis
              type="number"
              dataKey="areaKm2"
              name="Land Area"
              unit=" km²"
              domain={[0, 80000]}
              tickFormatter={(v) => `${Math.round(v / 1000)}k`}
              tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
              stroke="var(--border-strong)"
            />
            <YAxis
              type="number"
              dataKey="igrB"
              name="IGR"
              scale={scaleMode === 'log' ? 'log' : 'auto'}
              domain={scaleMode === 'log' ? [1, 'auto'] : [0, 'auto']}
              allowDataOverflow={false}
              tickFormatter={(v) => (v >= 1000 ? `₦${(v / 1000).toFixed(1)}T` : `₦${Math.round(v)}B`)}
              tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
              stroke="var(--border-strong)"
            />
            <ZAxis type="number" dataKey="densityMPerKm2" range={[60, 520]} name="Density" />
            <Tooltip
              cursor={{ strokeDasharray: '3 3', stroke: 'var(--border-strong)' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload as Row;
                return (
                  <div
                    style={{
                      backgroundColor: 'var(--card-bg)',
                      border: '1px solid var(--border-strong)',
                      borderRadius: '8px',
                      padding: '0.55rem 0.75rem',
                      fontSize: '0.74rem',
                      color: 'var(--text-primary)',
                      boxShadow: '0 6px 18px rgba(0,0,0,0.18)',
                    }}
                  >
                    <div style={{ fontWeight: 700, marginBottom: '0.25rem' }}>
                      {d.state} <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>({d.zone})</span>
                    </div>
                    <div className="font-mono" style={{ display: 'flex', flexDirection: 'column', gap: '0.12rem', fontSize: '0.7rem' }}>
                      <span>Area: {d.areaKm2.toLocaleString()} km² ({d.landSharePct.toFixed(2)}%)</span>
                      <span>IGR ({activeYear}): {d.igrB >= 1000 ? `₦${(d.igrB / 1000).toFixed(2)}T` : `₦${d.igrB.toFixed(2)}B`} ({d.igrSharePct.toFixed(2)}%)</span>
                      <span style={{ color: 'var(--emerald-primary)', fontWeight: 700 }}>Density: ₦{d.densityMPerKm2.toFixed(2)}M / km²</span>
                      <span>IGR/Land Ratio: {d.shareRatio.toFixed(2)}×</span>
                    </div>
                  </div>
                );
              }}
            />
            <Scatter
              data={excludeLagos ? rows.filter((r) => r.state !== 'Lagos') : rows}
              isAnimationActive={true}
              animationDuration={650}
            >
              {(excludeLagos ? rows.filter((r) => r.state !== 'Lagos') : rows).map((entry) => (
                <Cell key={entry.state} fill={ZONE_COLORS[entry.zone] || '#10b981'} fillOpacity={0.82} stroke="var(--card-bg)" strokeWidth={1} />
              ))}
              <LabelList
                dataKey="state"
                position="top"
                formatter={(val: unknown) => (LABELED_STATES.has(String(val)) ? String(val) : '')}
                style={{ fill: 'var(--text-secondary)', fontSize: 10, fontWeight: 600, pointerEvents: 'none' }}
              />
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      </div>

      {/* Zone Color Legend */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
        {Object.entries(ZONE_COLORS).map(([zone, color]) => (
          <span key={zone} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem' }}>
            <span style={{ width: '9px', height: '9px', borderRadius: '999px', backgroundColor: color, display: 'inline-block' }} />
            {zone}
          </span>
        ))}
      </div>

      {/* Sortable Ranking Table */}
      <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginRight: '0.2rem' }}>Sort by:</span>
        {(
          [
            ['density', 'IGR Density (₦M/km²)'],
            ['shareRatio', 'IGR ÷ Land Share'],
            ['igr', 'Total IGR (₦B)'],
            ['area', 'Land Area (km²)'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setSortKey(k)}
            style={{
              padding: '0.22rem 0.55rem',
              borderRadius: '6px',
              fontSize: '0.7rem',
              fontWeight: 600,
              cursor: 'pointer',
              border: sortKey === k ? '1px solid var(--border-strong)' : '1px solid var(--border-subtle)',
              backgroundColor: sortKey === k ? 'var(--bg-primary)' : 'transparent',
              color: sortKey === k ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <div style={{ overflowX: 'auto', border: '1px solid var(--border-subtle)', borderRadius: '8px' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.75rem' }}>
          <thead>
            <tr style={{ backgroundColor: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-subtle)' }}>
              <th style={{ textAlign: 'left', padding: '0.48rem 0.65rem', color: 'var(--text-secondary)', fontWeight: 700 }}>State</th>
              <th style={{ textAlign: 'left', padding: '0.48rem 0.65rem', color: 'var(--text-secondary)', fontWeight: 700 }}>Zone</th>
              <th style={{ textAlign: 'right', padding: '0.48rem 0.65rem', color: 'var(--text-secondary)', fontWeight: 700 }}>Area (km²)</th>
              <th style={{ textAlign: 'right', padding: '0.48rem 0.65rem', color: 'var(--text-secondary)', fontWeight: 700 }}>IGR ({activeYear})</th>
              <th style={{ textAlign: 'right', padding: '0.48rem 0.65rem', color: 'var(--text-secondary)', fontWeight: 700 }}>Density (₦M/km²)</th>
              <th style={{ textAlign: 'right', padding: '0.48rem 0.65rem', color: 'var(--text-secondary)', fontWeight: 700 }}>IGR / Land Ratio</th>
            </tr>
          </thead>
          <tbody>
            {displayedRows.map((r, idx) => (
              <tr key={r.state} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                <td style={{ padding: '0.42rem 0.65rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                  <span className="font-mono" style={{ color: 'var(--text-muted)', marginRight: '0.35rem', fontSize: '0.67rem' }}>
                    {idx + 1}.
                  </span>
                  {r.state}
                </td>
                <td style={{ padding: '0.42rem 0.65rem', color: 'var(--text-secondary)' }}>{r.zone}</td>
                <td className="font-mono tabular-nums" style={{ textAlign: 'right', padding: '0.42rem 0.65rem', color: 'var(--text-primary)' }}>
                  {r.areaKm2.toLocaleString()}
                </td>
                <td className="font-mono tabular-nums" style={{ textAlign: 'right', padding: '0.42rem 0.65rem', color: 'var(--text-primary)' }}>
                  {r.igrB >= 1000 ? `₦${(r.igrB / 1000).toFixed(2)}T` : `₦${r.igrB.toFixed(2)}B`}
                </td>
                <td className="font-mono tabular-nums" style={{ textAlign: 'right', padding: '0.42rem 0.65rem', fontWeight: 700, color: 'var(--emerald-primary)' }}>
                  ₦{r.densityMPerKm2.toFixed(2)}M
                </td>
                <td className="font-mono tabular-nums" style={{ textAlign: 'right', padding: '0.42rem 0.65rem', color: r.shareRatio >= 1 ? 'var(--emerald-primary)' : 'var(--text-muted)', fontWeight: r.shareRatio >= 1 ? 700 : 400 }}>
                  {r.shareRatio.toFixed(2)}×
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="editorial-btn"
          style={{ fontSize: '0.72rem', padding: '0.3rem 0.7rem' }}
        >
          {showAll ? 'Show Top 12' : `Show All ${sortedRows.length} States`}
        </button>
        <span className="font-mono" style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
          {rows.length} states · Total IGR ₦{(totalIgrB / 1000).toFixed(2)}T · Area {totalArea.toLocaleString()} km² · Source: NBS / JTB
        </span>
      </div>
    </section>
  );
};
