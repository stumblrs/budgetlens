import React, { useState } from 'react';

interface PartyBadgeProps {
  party: 'PDP' | 'APC' | string;
  size?: number;
}

const PARTY_META: Record<string, { src: string; fullName: string; bg: string; color: string }> = {
  PDP: {
    src: '/parties/pdp.png',
    fullName: "People's Democratic Party (PDP)",
    bg: '#dcfce7',
    color: '#15803d',
  },
  APC: {
    src: '/parties/apc.png',
    fullName: 'All Progressives Congress (APC)',
    bg: '#e0f2fe',
    color: '#0369a1',
  },
};

export const PartyBadge: React.FC<PartyBadgeProps> = ({ party, size = 20 }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const code = (party || '').toUpperCase();
  const meta = PARTY_META[code];

  if (!meta || imgFailed) {
    return (
      <span
        style={{
          fontSize: '0.64rem',
          fontWeight: 800,
          backgroundColor: meta?.bg ?? 'var(--bg-primary)',
          color: meta?.color ?? 'var(--text-secondary)',
          padding: '0.08rem 0.4rem',
          borderRadius: '4px',
          lineHeight: 1.4,
          display: 'inline-flex',
          alignItems: 'center',
        }}
        title={meta?.fullName ?? party}
      >
        {party}
      </span>
    );
  }

  return (
    <span
      className="party-logo-frame"
      title={meta.fullName}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: '4px',
        backgroundColor: 'var(--card-bg)',
        border: '1px solid var(--border-subtle)',
        overflow: 'hidden',
        flexShrink: 0,
        padding: '1px',
      }}
    >
      <img
        src={meta.src}
        alt={code}
        onError={() => setImgFailed(true)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          display: 'block',
        }}
      />
    </span>
  );
};
