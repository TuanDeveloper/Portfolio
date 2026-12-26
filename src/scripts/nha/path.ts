/** Va chạm và tìm đường (A*) trên lưới ô 1 mét. */
import type { Area, Solid } from './kit';

export interface Pt {
  x: number;
  z: number;
}

/** Khoảng cách từ điểm tới mép vật cản (âm khi nằm trong) và hướng đẩy ra. */
function edge(s: Solid, x: number, z: number) {
  const dx = x - s.x;
  const dz = z - s.z;
  if (s.r !== undefined) {
    const d = Math.hypot(dx, dz) || 1e-4;
    return { d: d - s.r, nx: dx / d, nz: dz / d };
  }
  const c = Math.cos(s.ry);
  const n = Math.sin(s.ry);
  const lx = dx * c - dz * n;
  const lz = dx * n + dz * c;
  const ox = Math.abs(lx) - s.hw;
  const oz = Math.abs(lz) - s.hd;
  let ax: number, az: number, d: number;
  if (ox > 0 && oz > 0) {
    d = Math.hypot(ox, oz);
    ax = (Math.sign(lx) * ox) / d;
    az = (Math.sign(lz) * oz) / d;
  } else if (ox > oz) {
    d = ox;
    ax = Math.sign(lx) || 1;
    az = 0;
  } else {
    d = oz;
    ax = 0;
    az = Math.sign(lz) || 1;
  }
  return { d, nx: ax * c + az * n, nz: -ax * n + az * c };
}

export const hit = (a: Area, x: number, z: number, r: number) =>
  a.solids.find((s) => edge(s, x, z).d < r);

/** Đẩy một hình tròn bán kính r ra khỏi vật cản và giữ trong khu vực. */
export function collide(a: Area, p: Pt, r: number) {
  for (const s of a.solids) {
    const e = edge(s, p.x, p.z);
    if (e.d < r) {
      p.x += e.nx * (r - e.d);
      p.z += e.nz * (r - e.d);
    }
  }
  p.x = Math.min(a.bounds.x1 - r, Math.max(a.bounds.x0 + r, p.x));
  p.z = Math.min(a.bounds.z1 - r, Math.max(a.bounds.z0 + r, p.z));
}

const R = 0.5;
export function findPath(a: Area, from: Pt, to: Pt): Pt[] {
  const { x0, x1, z0, z1 } = a.bounds;
  const W = Math.round(x1 - x0);
  const H = Math.round(z1 - z0);
  const at = (i: number): Pt => ({ x: x0 + (i % W) + 0.5, z: z0 + Math.floor(i / W) + 0.5 });
  const free = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const p = at(i);
    free[i] = hit(a, p.x, p.z, R) ? 0 : 1;
  }
  const near = (p: Pt) => {
    let best = -1;
    let bd = Infinity;
    for (let i = 0; i < W * H; i++) {
      if (!free[i]) continue;
      const q = at(i);
      const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
      if (d < bd) [bd, best] = [d, i];
    }
    return best;
  };
  const start = near(from);
  const goal = near(to);
  if (start < 0 || goal < 0) return [];
  const g = new Float32Array(W * H).fill(Infinity);
  const f = new Float32Array(W * H).fill(Infinity);
  const came = new Int32Array(W * H).fill(-1);
  const end = at(goal);
  const h = (i: number) => Math.hypot(at(i).x - end.x, at(i).z - end.z);
  g[start] = 0;
  f[start] = h(start);
  const open = new Set([start]);
  while (open.size) {
    let cur = -1;
    for (const i of open) if (cur < 0 || f[i]! < f[cur]!) cur = i;
    if (cur === goal) break;
    open.delete(cur);
    const cx = cur % W;
    const cz = Math.floor(cur / W);
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx;
        const nz = cz + dz;
        if ((!dx && !dz) || nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
        const n = nz * W + nx;
        if (!free[n] || (dx && dz && (!free[cz * W + nx] || !free[nz * W + cx]))) continue;
        const cost = g[cur]! + Math.hypot(dx, dz);
        if (cost < g[n]!) {
          g[n] = cost;
          f[n] = cost + h(n);
          came[n] = cur;
          open.add(n);
        }
      }
  }
  if (goal !== start && came[goal]! < 0) return [];
  const cells: Pt[] = [];
  for (let i = goal; i >= 0; i = came[i]!) cells.unshift(at(i));
  // đích thật nếu đứng được ở đó
  if (!hit(a, to.x, to.z, R)) cells.push({ x: to.x, z: to.z });
  // nắn thẳng các đoạn nhìn thấy nhau
  const clear = (p: Pt, q: Pt) => {
    const n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 0.4);
    for (let i = 1; i < n; i++)
      if (hit(a, p.x + ((q.x - p.x) * i) / n, p.z + ((q.z - p.z) * i) / n, R)) return false;
    return true;
  };
  const out: Pt[] = [];
  let p: Pt = from;
  for (let i = 0; i < cells.length;) {
    let j = cells.length - 1;
    while (j > i && !clear(p, cells[j]!)) j--;
    p = cells[j]!;
    out.push(p);
    i = j + 1;
  }
  return out;
}
