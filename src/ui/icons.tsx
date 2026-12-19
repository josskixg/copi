import type { JSX } from 'preact';

interface IconProps {
  size?: number;
}

/* Brand mark keeps its official baked Cookie-C palette (not a UI glyph). */
export function CookieLogoIcon({ size = 22 }: IconProps): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 256 256" fill="none" aria-hidden="true">
      <path
        fill="#D97E34"
        d="M 193.26 44.47 A 106 106 0 1 0 193.26 211.53 A 31 31 0 0 0 155.09 162.67 A 44 44 0 1 1 155.09 93.33 A 31 31 0 0 0 193.26 44.47 Z"
      />
      <path
        fill="#F5A65B"
        d="M 188.95 49.99 A 99 99 0 1 0 188.95 206.01 A 24 24 0 0 0 159.4 168.19 A 51 51 0 1 1 159.4 87.81 A 24 24 0 0 0 188.95 49.99 Z"
      />
      <circle cx="72" cy="74" r="14" fill="#3B1F16" />
      <circle cx="58" cy="134" r="12" fill="#F472B6" />
      <circle cx="104" cy="196" r="14" fill="#3B1F16" />
      <circle cx="144" cy="58" r="11" fill="#3B1F16" />
      <circle cx="158" cy="192" r="10" fill="#F472B6" />
      <circle cx="206" cy="128" r="23" fill="#D97E34" />
      <circle cx="206" cy="128" r="17" fill="#F5A65B" />
      <circle cx="202" cy="124" r="6.5" fill="#3B1F16" />
      <circle cx="222" cy="94" r="8" fill="#F472B6" />
    </svg>
  );
}

/* All UI icons share currentColor, 24px grid, and consistent 1.75px rendered stroke */
export function LockIcon({ size = 15, locked = true }: IconProps & { locked?: boolean }): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2" fill={locked ? 'currentColor' : 'none'} fillOpacity={locked ? '0.18' : '0'} vectorEffect="non-scaling-stroke" />
      {locked ? <path d="M8 11V7a4 4 0 0 1 8 0v4" vectorEffect="non-scaling-stroke" /> : <path d="M8 11V7a4 4 0 0 1 7.4-2" vectorEffect="non-scaling-stroke" />}
    </svg>
  );
}

export function CopyIcon({ size = 15 }: IconProps): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="12" height="12" rx="2" vectorEffect="non-scaling-stroke" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function TrashIcon({ size = 15 }: IconProps): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18" vectorEffect="non-scaling-stroke" />
      <path d="M8 6V4h8v2" vectorEffect="non-scaling-stroke" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function PlusIcon({ size = 15 }: IconProps): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function RefreshIcon({ size = 15 }: IconProps): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a9 9 0 1 1-2.6-6.4L21 8" vectorEffect="non-scaling-stroke" />
      <path d="M21 3v5h-5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function CloseIcon({ size = 16 }: IconProps): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
      <path d="M18 6 6 18M6 6l12 12" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function SunMoonIcon({ size = 16, dark }: IconProps & { dark: boolean }): JSX.Element {
  if (dark) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" vectorEffect="non-scaling-stroke" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" vectorEffect="non-scaling-stroke" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function ExternalIcon({ size = 15 }: IconProps): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function DockFloatIcon({ size = 15 }: IconProps): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" vectorEffect="non-scaling-stroke" />
      <rect x="7" y="8" width="10" height="8" rx="1" fill="currentColor" fillOpacity="0.22" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function DockBottomIcon({ size = 15 }: IconProps): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" vectorEffect="non-scaling-stroke" />
      <rect x="3" y="13" width="18" height="7" rx="1" fill="currentColor" fillOpacity="0.22" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function DockRightIcon({ size = 15 }: IconProps): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" vectorEffect="non-scaling-stroke" />
      <rect x="14" y="4" width="7" height="16" rx="1" fill="currentColor" fillOpacity="0.22" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function ExpandSheetIcon({ size = 15 }: IconProps): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function CollapseSheetIcon({ size = 15 }: IconProps): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function EyeIcon({ off = false, size = 15 }: IconProps & { off?: boolean }): JSX.Element {
  if (off) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.77 21.77 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-2.16 3.19M1 1l22 22" vectorEffect="non-scaling-stroke" />
        <path d="M14.12 14.12a3 3 0 0 1-4.24-4.24" vectorEffect="non-scaling-stroke" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" vectorEffect="non-scaling-stroke" />
      <circle cx="12" cy="12" r="3" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function StarIcon({ size = 14, filled = false }: IconProps & { filled?: boolean }): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="12 2.5 14.9 8.4 21.4 9.3 16.7 13.9 17.8 20.4 12 17.3 6.2 20.4 7.3 13.9 2.6 9.3 9.1 8.4 12 2.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function LinkIcon({ size = 15 }: IconProps): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" vectorEffect="non-scaling-stroke" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function CheckIcon({ size = 14 }: IconProps): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function DotIcon({ size = 8 }: IconProps): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
      <circle cx="6" cy="6" r="4.5" />
    </svg>
  );
}

export function ChevronDownIcon({ size = 14 }: IconProps): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="6 9 12 15 18 9" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
