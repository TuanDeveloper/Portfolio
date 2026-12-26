/** Dụng cụ dựng hình chung: gộp khối tĩnh, vẽ chữ lên canvas, kiểu dữ liệu. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/** Vật cản: hộp xoay quanh trục đứng, hoặc hình tròn khi có `r`. */
export interface Solid {
  x: number;
  z: number;
  hw: number;
  hd: number;
  ry: number;
  r?: number;
  /** Bấm vào vật này thì đi tới điểm tương tác tương ứng. */
  zone?: string;
}
export interface Area {
  group: THREE.Group;
  solids: Solid[];
  bounds: { x0: number; x1: number; z0: number; z1: number };
  tick: (t: number, dt: number) => void;
}
export const box = (x: number, z: number, w: number, d: number, ry = 0, zone?: string): Solid => ({
  x,
  z,
  hw: w / 2,
  hd: d / 2,
  ry,
  zone,
});
export const round = (x: number, z: number, r: number): Solid => ({ x, z, hw: r, hd: r, ry: 0, r });

interface Put {
  ry?: number;
  rx?: number;
  rz?: number;
  s?: number | [number, number, number];
}

/** Gộp mọi khối tĩnh thành hai lưới (thường và phát sáng) để máy yếu vẫn chạy mượt. */
export class Baker {
  private matte: THREE.BufferGeometry[] = [];
  private lit: THREE.BufferGeometry[] = [];
  private frame = new THREE.Matrix4();

  /** Các khối thêm sau lệnh này tính theo gốc tọa độ mới. */
  at(x: number, y: number, z: number, ry = 0) {
    this.frame.makeRotationY(ry).setPosition(x, y, z);
    return this;
  }
  /** `glow` > 0: khối tự phát sáng với cường độ đó. */
  add(
    geo: THREE.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    p: Put = {},
    glow = 0,
  ) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes))
      if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    const s = p.s ?? 1;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0, 'YXZ')),
      Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s),
    );
    g.applyMatrix4(m).applyMatrix4(this.frame);
    const c = new THREE.Color(color);
    if (glow) c.multiplyScalar(glow);
    const n = g.getAttribute('position').count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    (glow ? this.lit : this.matte).push(g);
    return this;
  }
  box(
    w: number,
    h: number,
    d: number,
    color: number,
    x: number,
    y: number,
    z: number,
    p?: Put,
    glow = 0,
  ) {
    return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, p, glow);
  }
  soft(
    w: number,
    h: number,
    d: number,
    r: number,
    color: number,
    x: number,
    y: number,
    z: number,
    p?: Put,
  ) {
    return this.add(new RoundedBoxGeometry(w, h, d, 3, r), color, x, y, z, p);
  }
  build(group: THREE.Group) {
    if (this.matte.length) {
      const mesh = new THREE.Mesh(
        mergeGeometries(this.matte),
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.12 }),
      );
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    if (this.lit.length)
      group.add(
        new THREE.Mesh(
          mergeGeometries(this.lit),
          new THREE.MeshBasicMaterial({ vertexColors: true }),
        ),
      );
  }
}

let family = 'system-ui, sans-serif';
/** Nạp phông tiêu đề của trang để vẽ biển hiệu. */
export async function loadFont() {
  const css = getComputedStyle(document.documentElement).getPropertyValue('--font-soft').trim();
  if (css) family = css;
  await Promise.race([
    Promise.all(
      [500, 700].map((w) => document.fonts.load(`${w} 40px ${family}`, 'Quá trình làm việc Tuấn')),
    ),
    new Promise((r) => setTimeout(r, 2500)),
  ]).catch(() => {});
}
export const font = (px: number, w = 700) => `${w} ${px}px ${family}`;

export function canvasTexture(
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D, w: number, h: number) => void,
) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  draw(el.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Biển chữ phát sáng, cao `h` mét. */
export function sign(text: string, h: number, color = '#ffffff', glow = 1.7) {
  const c = document.createElement('canvas').getContext('2d')!;
  c.font = font(120);
  const w = Math.ceil(c.measureText(text).width) + 40;
  const map = canvasTexture(w, 170, (g) => {
    g.font = font(120);
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.fillText(text, 20, 92);
  });
  const mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  mat.color.setScalar(glow);
  return new THREE.Mesh(new THREE.PlaneGeometry((h * w) / 170, h), mat);
}

/** Quầng sáng loang trên mặt đất. */
let halo: THREE.Texture | undefined;
export const haloMap = () =>
  (halo ??= canvasTexture(128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, '#fff');
    grad.addColorStop(0.35, '#666');
    grad.addColorStop(1, '#000');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  }));
export function pool(color: number, r: number, x: number, z: number, strength = 0.5) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(r * 2, r * 2),
    new THREE.MeshBasicMaterial({
      map: haloMap(),
      color: new THREE.Color(color).multiplyScalar(strength),
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.05, z);
  return m;
}

/** Số ngẫu nhiên có hạt giống: cảnh giống nhau ở mọi lần mở. */
export function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Mặt sàn phản chiếu: đường ướt, hoặc sàn đá bóng khi cho sẵn độ bóng `wet`. */
export function mirror(group: THREE.Group, w: number, d: number, wet?: string) {
  const r = new Reflector(new THREE.PlaneGeometry(w, d), {
    textureWidth: 768,
    textureHeight: 768,
    multisample: 0,
    shader: {
      name: 'Wet',
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
      },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec2 w; varying float dist;
        void main(){ vUv=textureMatrix*vec4(position,1.); w=(modelMatrix*vec4(position,1.)).xz; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D tDiffuse; varying vec4 vUv; varying vec2 w;
        float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
        float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        void main(){ vec2 uv=vUv.xy/vUv.w;
          float p=n(w*.28)*.65+n(w*.9)*.35; float wet=${wet ?? 'mix(.07,.5,smoothstep(.44,.68,p))'};
          uv.x+=(n(w*1.7)-.5)*${wet ? '.0' : '.005'};
          vec3 c=vec3(0.); float s=${wet ? '.0032' : '.006+.012*(1.-wet)'};
          for(int i=-${wet ? 7 : 3};i<=${wet ? 7 : 3};i++) c+=min(texture2D(tDiffuse,uv+vec2(0.,float(i)*s)).rgb,vec3(3.));
          gl_FragColor=vec4(c/${wet ? '15.' : '7.'}*wet,1.); }`,
    },
  });
  const m = r.material as THREE.ShaderMaterial;
  m.transparent = true;
  m.blending = THREE.AdditiveBlending;
  m.depthWrite = false;
  r.rotation.x = -Math.PI / 2;
  r.position.y = 0.03;
  // vẽ ngoài khung chính (xem drawWet): vẽ lồng bên trong thì mọi vật liệu bị dựng lại mỗi khung
  const draw = r.onBeforeRender;
  r.onBeforeRender = () => {};
  r.userData.draw = draw;
  group.add(r);
  return r;
}
/** Vẽ hình phản chiếu trước khi vẽ khung chính. */
export function drawWet(
  m: THREE.Object3D,
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
) {
  if (!m.visible) return;
  scene.updateMatrixWorld();
  camera.updateMatrixWorld();
  m.traverse((o) =>
    (o.userData.draw as ((...a: unknown[]) => void) | undefined)?.call(o, renderer, scene, camera),
  );
}
