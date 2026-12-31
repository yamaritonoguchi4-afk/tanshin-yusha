import { Enemy } from './types';

/**
 * Spatial Hash Grid for lightweight O(1)-ish proximity queries and viewport culling
 * designed to smoothly handle 1,200+ enemies on a 120x120 spreadsheet arena.
 */
export class SpatialHash {
  private readonly cellSize: number;
  private readonly gridWidth: number;
  private readonly buckets: Map<number, Enemy[]>;

  constructor(mapSize: number, cellSize = 4) {
    this.cellSize = cellSize;
    this.gridWidth = Math.ceil(mapSize / cellSize) + 2;
    this.buckets = new Map();
  }

  clear(): void {
    this.buckets.clear();
  }

  private key(cx: number, cy: number): number {
    return (cy + 1) * this.gridWidth + (cx + 1);
  }

  insert(enemy: Enemy): void {
    const cx = Math.floor(enemy.x / this.cellSize);
    const cy = Math.floor(enemy.y / this.cellSize);
    const k = this.key(cx, cy);
    let bucket = this.buckets.get(k);
    if (!bucket) {
      bucket = [];
      this.buckets.set(k, bucket);
    }
    bucket.push(enemy);
  }

  queryAABB(minX: number, minY: number, maxX: number, maxY: number, out: Enemy[]): Enemy[] {
    out.length = 0;
    const x0 = Math.floor(minX / this.cellSize);
    const y0 = Math.floor(minY / this.cellSize);
    const x1 = Math.floor(maxX / this.cellSize);
    const y1 = Math.floor(maxY / this.cellSize);

    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const bucket = this.buckets.get(this.key(cx, cy));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const e = bucket[i];
          if (e.alive) out.push(e);
        }
      }
    }
    return out;
  }

  queryRadius(x: number, y: number, radius: number, out: Enemy[]): Enemy[] {
    return this.queryAABB(x - radius, y - radius, x + radius, y + radius, out);
  }
}
