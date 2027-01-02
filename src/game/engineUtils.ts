import { MAP_SIZE, type Enemy, type HitElement } from './types';

export function cellKey(gx: number, gy: number): number {
  return gy * MAP_SIZE + gx;
}

export function getEnemyVisualColor(enemy: Enemy): { fill: string; stroke: string; cone: string } {
  if (enemy.homeLayer === 'air') {
    return {
      fill: '#2563eb',
      stroke: '#1e3a8a',
      cone: 'rgba(37, 99, 235, 0.14)',
    };
  }
  if (enemy.homeLayer === 'underground') {
    // Surfaced / chasing = YELLOW, burrowed / returning = BROWN
    if (enemy.currentLayer === 'ground' && enemy.state !== 'return') {
      return {
        fill: '#eab308',
        stroke: '#713f12',
        cone: 'rgba(234, 179, 8, 0.20)',
      };
    }
    return {
      fill: '#78350f',
      stroke: '#451a03',
      cone: 'rgba(120, 53, 15, 0.18)',
    };
  }
  if (enemy.role === 'boss') {
    return {
      fill: '#0f172a',
      stroke: '#dc2626',
      cone: 'rgba(220, 38, 38, 0.15)',
    };
  }
  if (enemy.role === 'mid_boss') {
    return {
      fill: '#1e293b',
      stroke: '#ea580c',
      cone: 'rgba(234, 88, 12, 0.16)',
    };
  }
  if (enemy.role === 'wall') {
    return {
      fill: '#334155',
      stroke: '#0f172a',
      cone: 'rgba(15, 23, 42, 0)',
    };
  }
  return {
    fill: '#111827',
    stroke: '#030712',
    cone: 'rgba(17, 24, 39, 0.13)',
  };
}

export function getElementColor(el: HitElement): string {
  if (el === 'none') return '#c026d3';
  if (el === 'blue') return '#2563eb';
  if (el === 'black') return '#111827';
  return '#ca8a04';
}
