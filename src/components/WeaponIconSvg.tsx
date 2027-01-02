import type { WeaponIconType } from '../game/types';

interface WeaponIconSvgProps {
  iconType: WeaponIconType;
  size?: number;
  className?: string;
  accent?: string;
}

export function WeaponIconSvg({
  iconType,
  size = 20,
  className = '',
  accent = '#2563eb',
}: WeaponIconSvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {iconType === 'handgun' && (
        <>
          <rect x="4" y="8" width="14" height="5" rx="1" fill="#334155" />
          <rect x="13" y="8.5" width="4" height="2" fill={accent} />
          <rect x="5" y="12.5" width="4" height="5.5" rx="0.5" fill="#0f172a" />
        </>
      )}
      {iconType === 'assault_rifle' && (
        <>
          <rect x="2" y="9" width="17" height="4" rx="0.5" fill="#1e293b" />
          <rect x="17" y="10" width="5" height="2" fill="#475569" />
          <rect x="9" y="8" width="5" height="1.8" fill={accent} />
          <rect x="10" y="12.8" width="3" height="5" rx="0.5" fill="#0f172a" />
        </>
      )}
      {iconType === 'shotgun' && (
        <>
          <rect x="2" y="9" width="18" height="5" rx="1" fill="#475569" />
          <rect x="17" y="9.5" width="5" height="1.6" fill="#0f172a" />
          <rect x="17" y="11.9" width="5" height="1.6" fill="#0f172a" />
          <rect x="8" y="10.8" width="6" height="1.8" fill={accent} />
        </>
      )}
      {iconType === 'sniper' && (
        <>
          <rect x="1" y="11" width="22" height="2.6" rx="0.5" fill="#0f172a" />
          <rect x="8" y="7.8" width="7" height="2.8" rx="0.5" fill={accent} />
          <rect x="16" y="11.6" width="6" height="1.4" fill="#64748b" />
        </>
      )}
      {iconType === 'launcher' && (
        <>
          <rect x="3" y="8" width="16" height="8" rx="1.5" fill="#334155" />
          <rect x="18" y="9" width="4" height="6" rx="0.5" fill="#ea580c" />
          <rect x="7" y="6.8" width="6" height="1.8" fill={accent} />
        </>
      )}
      {iconType === 'homing_missile' && (
        <>
          <rect x="3" y="8" width="14" height="8" rx="1" fill="#1e293b" />
          <polygon points="22,12 16,8.5 16,15.5" fill="#f97316" />
          <rect x="7" y="6" width="4" height="2.5" fill="#38bdf8" />
        </>
      )}
      {iconType === 'flamethrower' && (
        <>
          <rect x="3" y="10" width="15" height="4.2" rx="1" fill="#475569" />
          <rect x="4" y="6" width="6" height="4" rx="1" fill="#ef4444" />
          <circle cx="19.5" cy="12" r="2.6" fill="#f59e0b" />
        </>
      )}
      {iconType === 'sword' && (
        <>
          <polygon points="6,10.5 21,12 6,13.5" fill="#94a3b8" />
          <rect x="7" y="11.4" width="10" height="1.2" fill={accent} />
          <rect x="4.2" y="8.2" width="2.2" height="7.6" fill="#0f172a" />
          <rect x="2" y="11" width="2.5" height="2" fill="#334155" />
        </>
      )}
      {iconType === 'greatsword' && (
        <>
          <polygon points="5,8.5 22,12 5,15.5" fill="#64748b" />
          <rect x="6.5" y="10.8" width="11" height="2.4" fill={accent} />
          <rect x="3.5" y="6.8" width="2.4" height="10.4" fill="#0f172a" />
        </>
      )}
      {iconType === 'knife' && (
        <>
          <polygon points="8,9.8 20,12 8,14.2" fill="#cbd5e1" />
          <rect x="4.5" y="10" width="3.8" height="4" rx="0.6" fill={accent} />
        </>
      )}
      {iconType === 'throwing_knife' && (
        <>
          <polygon points="4,12 10,9.8 21,12 10,14.2" fill={accent} stroke="#0f172a" strokeWidth="1" />
        </>
      )}
      {iconType === 'spear' && (
        <>
          <rect x="2" y="11" width="16" height="2" fill="#475569" />
          <polygon points="16,8.5 22.5,12 16,15.5" fill={accent} />
        </>
      )}
      {iconType === 'hammer' && (
        <>
          <rect x="2" y="10.8" width="14" height="2.4" fill="#334155" />
          <rect x="14" y="5.5" width="7" height="13" rx="1" fill="#1e293b" />
          <rect x="16.4" y="6.8" width="2.4" height="10.4" fill={accent} />
        </>
      )}
      {iconType === 'shield' && (
        <>
          <path d="M6 5 L18 5 L18 12 C18 16.5 12 20 12 20 C12 20 6 16.5 6 12 Z" fill="#1e293b" stroke={accent} strokeWidth="2" />
        </>
      )}
      {iconType === 'bow' && (
        <>
          <path d="M8 4 C16 6 16 18 8 20" stroke="#0f172a" strokeWidth="2.4" fill="none" />
          <line x1="8" y1="4" x2="8" y2="20" stroke={accent} strokeWidth="1.4" />
          <line x1="5" y1="12" x2="20" y2="12" stroke={accent} strokeWidth="1.6" />
        </>
      )}
      {iconType === 'grenade' && (
        <>
          <circle cx="12" cy="13.5" r="6" fill="#334155" />
          <rect x="8.5" y="12.2" width="7" height="2.2" fill="#f59e0b" />
          <rect x="10.5" y="4.5" width="3" height="3.2" fill="#0f172a" />
        </>
      )}
      {iconType === 'mine' && (
        <>
          <ellipse cx="12" cy="13.5" rx="8" ry="5" fill="#1e293b" />
          <circle cx="12" cy="13" r="2.6" fill="#ef4444" />
        </>
      )}
      {iconType === 'shuriken' && (
        <polygon
          points="12,3 14.5,9.5 21,12 14.5,14.5 12,21 9.5,14.5 3,12 9.5,9.5"
          fill="#1e293b"
          stroke={accent}
          strokeWidth="1.4"
        />
      )}
      {iconType === 'wire' && (
        <>
          <rect x="2" y="9.5" width="5" height="5" rx="1" fill="#334155" />
          <line x1="7" y1="12" x2="17" y2="12" stroke="#64748b" strokeWidth="1.8" />
          <polygon points="16,8.5 22,12 16,15.5" fill="#cbd5e1" />
        </>
      )}
      {iconType === 'wire_orange' && (
        <>
          <rect x="2" y="9.5" width="5" height="5" rx="1" fill="#7c2d12" />
          <line x1="7" y1="12" x2="17" y2="12" stroke="#ea580c" strokeWidth="1.8" />
          <polygon points="16,8.5 22,12 16,15.5" fill="#fdba74" />
        </>
      )}
      {iconType === 'drone' && (
        <>
          <line x1="5" y1="5" x2="19" y2="19" stroke={accent} strokeWidth="2" />
          <line x1="5" y1="19" x2="19" y2="5" stroke={accent} strokeWidth="2" />
          <circle cx="12" cy="12" r="4.5" fill="#1e293b" />
          <circle cx="12" cy="12" r="1.8" fill="#38bdf8" />
        </>
      )}
      {iconType === 'laser' && (
        <>
          <rect x="3" y="8.5" width="11" height="7" rx="1.5" fill="#1e1b4b" />
          <circle cx="17" cy="12" r="4.4" fill="#e879f9" />
          <circle cx="17" cy="12" r="1.9" fill="#fdf4ff" />
        </>
      )}
      {iconType === 'magic_wings' && (
        <>
          <polygon points="10,12 3,4 15,9" fill="#a21caf" />
          <polygon points="10,12 3,20 15,15" fill="#a21caf" />
          <polygon points="11,12 21,8 21,16" fill="#f5d0fe" stroke="#e879f9" strokeWidth="1" />
        </>
      )}
    </svg>
  );
}
