import type { WeaponIconType } from './types';

/**
 * Draws a crisp, miniature right-hand weapon icon directly on Canvas2D.
 * Origin (0, 0) is the grip point, pointing toward +X (aim direction).
 */
export function drawWeaponIcon(
  ctx: CanvasRenderingContext2D,
  iconType: WeaponIconType,
  size: number,
  accent = '#38bdf8'
): void {
  const s = size;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (iconType) {
    case 'handgun':
      ctx.fillStyle = '#334155';
      ctx.fillRect(-s * 0.25, -s * 0.18, s * 0.95, s * 0.34);
      ctx.fillStyle = accent;
      ctx.fillRect(s * 0.45, -s * 0.14, s * 0.28, s * 0.14);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-s * 0.2, s * 0.1, s * 0.26, s * 0.26);
      break;

    case 'assault_rifle':
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-s * 0.45, -s * 0.16, s * 1.35, s * 0.28);
      ctx.fillStyle = '#475569';
      ctx.fillRect(s * 0.65, -s * 0.1, s * 0.45, s * 0.14);
      ctx.fillStyle = accent;
      ctx.fillRect(s * 0.1, -s * 0.2, s * 0.36, s * 0.1);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(s * 0.15, s * 0.1, s * 0.22, s * 0.34);
      break;

    case 'shotgun':
      ctx.fillStyle = '#475569';
      ctx.fillRect(-s * 0.4, -s * 0.22, s * 1.25, s * 0.36);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(s * 0.72, -s * 0.18, s * 0.3, s * 0.12);
      ctx.fillRect(s * 0.72, 0.0, s * 0.3, s * 0.12);
      ctx.fillStyle = accent;
      ctx.fillRect(s * 0.1, -s * 0.1, s * 0.45, s * 0.14);
      break;

    case 'sniper':
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-s * 0.55, -s * 0.12, s * 1.95, s * 0.2);
      ctx.fillStyle = accent;
      ctx.fillRect(-s * 0.05, -s * 0.3, s * 0.5, s * 0.16);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(s * 0.9, -s * 0.08, s * 0.52, s * 0.1);
      break;

    case 'launcher':
      ctx.fillStyle = '#334155';
      ctx.fillRect(-s * 0.45, -s * 0.28, s * 1.4, s * 0.5);
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(s * 0.82, -s * 0.22, s * 0.28, s * 0.38);
      ctx.fillStyle = accent;
      ctx.fillRect(-s * 0.1, -s * 0.34, s * 0.45, s * 0.12);
      break;

    case 'homing_missile':
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-s * 0.4, -s * 0.34, s * 1.25, s * 0.6);
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(s * 1.15, -s * 0.04);
      ctx.lineTo(s * 0.82, -s * 0.26);
      ctx.lineTo(s * 0.82, s * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-s * 0.1, -s * 0.42, s * 0.32, s * 0.16);
      break;

    case 'flamethrower':
      ctx.fillStyle = '#475569';
      ctx.fillRect(-s * 0.4, -s * 0.18, s * 1.2, s * 0.3);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-s * 0.35, -s * 0.4, s * 0.45, s * 0.24);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(s * 0.92, -s * 0.04, s * 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 'sword':
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(s * 0.0, -s * 0.12);
      ctx.lineTo(s * 1.28, 0);
      ctx.lineTo(s * 0.0, s * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.fillRect(s * 0.05, -s * 0.05, s * 0.95, s * 0.1);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-s * 0.22, -s * 0.26, s * 0.18, s * 0.52);
      break;

    case 'greatsword':
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.moveTo(-s * 0.05, -s * 0.24);
      ctx.lineTo(s * 1.55, 0);
      ctx.lineTo(-s * 0.05, s * 0.24);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.fillRect(s * 0.05, -s * 0.09, s * 1.22, s * 0.18);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-s * 0.25, -s * 0.34, s * 0.22, s * 0.68);
      break;

    case 'knife':
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.11);
      ctx.lineTo(s * 0.72, 0);
      ctx.lineTo(0, s * 0.11);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.fillRect(-s * 0.18, -s * 0.12, s * 0.2, s * 0.24);
      break;

    case 'throwing_knife':
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-s * 0.2, -s * 0.08);
      ctx.lineTo(s * 0.75, 0);
      ctx.lineTo(-s * 0.2, s * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1;
      ctx.stroke();
      break;

    case 'spear':
      ctx.fillStyle = '#475569';
      ctx.fillRect(-s * 0.6, -s * 0.06, s * 1.75, s * 0.12);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(s * 1.0, -s * 0.2);
      ctx.lineTo(s * 1.65, 0);
      ctx.lineTo(s * 1.0, s * 0.2);
      ctx.closePath();
      ctx.fill();
      break;

    case 'hammer':
      ctx.fillStyle = '#334155';
      ctx.fillRect(-s * 0.45, -s * 0.08, s * 1.25, s * 0.16);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(s * 0.62, -s * 0.44, s * 0.56, s * 0.88);
      ctx.fillStyle = accent;
      ctx.fillRect(s * 0.82, -s * 0.36, s * 0.22, s * 0.72);
      break;

    case 'shield':
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(s * 0.1, 0, s * 0.58, -Math.PI * 0.55, Math.PI * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(1.5, s * 0.16);
      ctx.stroke();
      break;

    case 'bow':
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = Math.max(1.5, s * 0.15);
      ctx.beginPath();
      ctx.arc(-s * 0.05, 0, s * 0.58, -Math.PI * 0.48, Math.PI * 0.48);
      ctx.stroke();
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(1, s * 0.08);
      ctx.beginPath();
      ctx.moveTo(-s * 0.02, -s * 0.56);
      ctx.lineTo(-s * 0.02, s * 0.56);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.1, 0);
      ctx.lineTo(s * 0.9, 0);
      ctx.stroke();
      break;

    case 'grenade':
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(s * 0.18, 0, s * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(s * 0.04, -s * 0.08, s * 0.28, s * 0.16);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(s * 0.12, -s * 0.48, s * 0.12, s * 0.18);
      break;

    case 'mine':
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.ellipse(s * 0.2, 0, s * 0.4, s * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(s * 0.2, 0, s * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 'shuriken':
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(1, s * 0.08);
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        const a2 = a + Math.PI / 4;
        const ox = s * 0.2 + Math.cos(a) * s * 0.46;
        const oy = Math.sin(a) * s * 0.46;
        const ix = s * 0.2 + Math.cos(a2) * s * 0.14;
        const iy = Math.sin(a2) * s * 0.14;
        if (i === 0) ctx.moveTo(ox, oy);
        else ctx.lineTo(ox, oy);
        ctx.lineTo(ix, iy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;

    case 'wire':
      ctx.fillStyle = '#334155';
      ctx.fillRect(-s * 0.2, -s * 0.2, s * 0.36, s * 0.4);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = Math.max(1, s * 0.1);
      ctx.beginPath();
      ctx.moveTo(s * 0.15, 0);
      ctx.lineTo(s * 0.95, 0);
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(s * 0.85, -s * 0.18);
      ctx.lineTo(s * 1.18, 0);
      ctx.lineTo(s * 0.85, s * 0.18);
      ctx.closePath();
      ctx.fill();
      break;

    case 'wire_orange':
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(-s * 0.2, -s * 0.2, s * 0.36, s * 0.4);
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = Math.max(1, s * 0.1);
      ctx.beginPath();
      ctx.moveTo(s * 0.15, 0);
      ctx.lineTo(s * 0.95, 0);
      ctx.stroke();
      ctx.fillStyle = '#fdba74';
      ctx.beginPath();
      ctx.moveTo(s * 0.85, -s * 0.18);
      ctx.lineTo(s * 1.18, 0);
      ctx.lineTo(s * 0.85, s * 0.18);
      ctx.closePath();
      ctx.fill();
      break;

    case 'drone':
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(s * 0.22, 0, s * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(1.2, s * 0.12);
      ctx.beginPath();
      ctx.moveTo(-s * 0.08, -s * 0.36);
      ctx.lineTo(s * 0.52, s * 0.36);
      ctx.moveTo(-s * 0.08, s * 0.36);
      ctx.lineTo(s * 0.52, -s * 0.36);
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(s * 0.22, 0, s * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 'laser':
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(-s * 0.25, -s * 0.24, s * 0.72, s * 0.48);
      ctx.fillStyle = '#e879f9';
      ctx.beginPath();
      ctx.arc(s * 0.65, 0, s * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5d0fe';
      ctx.beginPath();
      ctx.arc(s * 0.65, 0, s * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 'magic_wings':
      ctx.fillStyle = '#a21caf';
      ctx.beginPath();
      ctx.moveTo(-s * 0.15, 0);
      ctx.lineTo(-s * 0.55, -s * 0.62);
      ctx.lineTo(s * 0.35, -s * 0.26);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.15, 0);
      ctx.lineTo(-s * 0.55, s * 0.62);
      ctx.lineTo(s * 0.35, s * 0.26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f5d0fe';
      ctx.beginPath();
      ctx.moveTo(s * 0.05, 0);
      ctx.lineTo(s * 0.68, -s * 0.22);
      ctx.lineTo(s * 0.68, s * 0.22);
      ctx.closePath();
      ctx.fill();
      break;
  }

  ctx.restore();
}
