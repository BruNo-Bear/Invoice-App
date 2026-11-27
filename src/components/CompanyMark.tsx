import React, { useState } from 'react';
import type { LogoPreset } from '../types/billing';

interface CompanyMarkProps {
  name: string;
  logoDataUrl?: string;
  logoPreset?: LogoPreset;
  primaryColor?: string;
  accentColor?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_CLASSES: Record<NonNullable<CompanyMarkProps['size']>, string> = {
  sm: 'w-7 h-7 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-lg',
  xl: 'w-16 h-16 text-xl',
};

export const CompanyMark: React.FC<CompanyMarkProps> = ({
  name,
  logoDataUrl,
  logoPreset = 'monogram',
  primaryColor = '#0F172A',
  accentColor = '#1D4ED8',
  size = 'md',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const initials = (name || 'CO')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'CO';

  if (logoDataUrl && logoPreset === 'custom' && !imgFailed) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} rounded-lg overflow-hidden bg-white border border-slate-200/80 flex items-center justify-center shrink-0 p-1`}
      >
        <img
          src={logoDataUrl}
          alt={`${name} logo`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className={`${SIZE_CLASSES[size]} rounded-lg flex items-center justify-center shrink-0 font-display font-bold tracking-tight select-none`}
      style={{
        backgroundColor: primaryColor,
        color: '#FFFFFF',
      }}
      aria-label={`${name} emblem`}
    >
      {logoPreset === 'geometric' ? (
        <svg viewBox="0 0 32 32" className="w-3/5 h-3/5" fill="none">
          <rect x="4" y="4" width="11" height="11" rx="2" fill="#FFFFFF" />
          <rect x="17" y="4" width="11" height="11" rx="2" fill={accentColor} />
          <rect x="4" y="17" width="24" height="11" rx="2" fill="#FFFFFF" fillOpacity="0.85" />
        </svg>
      ) : logoPreset === 'arch' ? (
        <svg viewBox="0 0 32 32" className="w-3/5 h-3/5" fill="none">
          <path
            d="M7 26V15C7 10.0294 11.0294 6 16 6C20.9706 6 25 10.0294 25 15V26"
            stroke="#FFFFFF"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx="16" cy="17" r="3.5" fill={accentColor} />
        </svg>
      ) : logoPreset === 'ledger' ? (
        <svg viewBox="0 0 32 32" className="w-3/5 h-3/5" fill="none">
          <path d="M6 8H26" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M6 16H20" stroke={accentColor} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M6 24H26" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
};
