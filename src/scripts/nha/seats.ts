/** Các chỗ ngồi được trong phòng: ghế bàn máy và hai chỗ trên sô pha. */
import { HOME_X } from './office';

export interface Spot {
  id: number;
  x: number;
  z: number;
  /** Hướng mặt khi ngồi. */
  face: number;
  /** Nâng người lên bao nhiêu cho vừa mặt ghế. */
  y: number;
  /** Chỗ khách đứng gần thì được mời ngồi. */
  near: [number, number, number];
  /** Bước xuống đây khi đứng dậy. */
  out?: [number, number];
}
export const DESK: Spot = {
  id: 1,
  x: HOME_X,
  z: -4.1,
  face: Math.PI,
  y: 0.2,
  near: [HOME_X + 1.1, -3.5, 2.1],
};
export const SPOTS: Spot[] = [
  DESK,
  ...[-1, 1].map((s, i) => ({
    id: 2 + i,
    x: HOME_X + 9.98,
    z: -1.6 + s * 0.68,
    face: -Math.PI / 2,
    y: 0.36,
    near: [HOME_X + 8.9, -1.6 + s * 0.68, 2.5] as [number, number, number],
    out: [HOME_X + 8.7, -1.6 + s * 0.68] as [number, number],
  })),
];
