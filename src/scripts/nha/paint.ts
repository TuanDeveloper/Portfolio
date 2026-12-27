/** Ảnh trong khung, cảnh đêm ngoài cửa kính. */
import * as THREE from 'three';
import { canvasTexture, font, rng } from './kit';

/** Ảnh trong khung; chưa có ảnh thì vẽ khung chờ. */
export function picture(w: number, h: number, src: string | undefined, label: string) {
  const H = 1400;
  const W = Math.round((H * w) / h);
  const blank = (g: CanvasRenderingContext2D) => {
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#2b3a78');
    bg.addColorStop(1, '#151b3f');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    // dáng người đơn giản
    g.fillStyle = 'rgba(160,185,255,.28)';
    g.beginPath();
    g.arc(W / 2, H * 0.37, W * 0.17, 0, 7);
    g.fill();
    g.beginPath();
    g.ellipse(W / 2, H * 0.8, W * 0.33, H * 0.25, 0, Math.PI, 0);
    g.fill();
    g.fillStyle = 'rgba(12,16,42,.86)';
    g.fillRect(0, H * 0.8, W, H * 0.2);
    g.fillStyle = '#ffe2bf';
    g.textAlign = 'center';
    g.font = font(Math.min(84, W * 0.11));
    g.fillText(label, W / 2, H * 0.915);
  };
  const mat = trueColor(canvasTexture(W, H, blank));
  if (src) {
    const img = new Image();
    img.onload = () => {
      const map = canvasTexture(W, H, (g) => {
        const k = Math.max(W / img.width, H / img.height);
        g.drawImage(
          img,
          (W - img.width * k) / 2,
          (H - img.height * k) / 2,
          img.width * k,
          img.height * k,
        );
      });
      map.anisotropy = 16;
      mat.uniforms.map!.value = map;
    };
    img.src = src;
  }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}

/**
 * Cảnh 3D đi qua bộ lọc màu điện ảnh (ACES) nên ảnh chụp bị bạc.
 * Chất liệu này tính ngược bộ lọc đó để ảnh hiện đúng màu gốc.
 * `holo`: mặt chiếu trong suốt theo ảnh, có vệt sáng quét qua (đổi `t`) và độ sáng `k`.
 */
export function trueColor(map: THREE.Texture, holo = false) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, t: { value: 0 }, k: { value: 1 } },
    transparent: holo,
    depthWrite: !holo,
    vertexShader: `varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D map; uniform float t; uniform float k; varying vec2 u;
      const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777);
      const mat3 B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
      void main(){
        // nén vùng sáng để nền trắng không bị lóa
        vec4 m=texture2D(map,u); vec3 c=m.rgb;
        ${holo ? 'float b=fract(t)*1.5-.25; c+=vec3(.1,.34,.42)*smoothstep(.12,0.,abs(u.y+u.x*.12-1.12+b))*.55; c*=k;' : ''}
        c=c*.92/(1.+.24*c*c);
        vec3 y=clamp(inverse(B)*c,0.,.93);
        vec3 p=1.-y*.983729, q=.0245786-y*.432951, r=.000090537+y*.238081;
        vec3 v=(-q+sqrt(max(q*q+4.*p*r,0.)))/(2.*p);
        gl_FragColor=vec4(max(inverse(A)*v,0.)*.6/1.15,${holo ? 'm.a' : '1.'});
      }`,
  });
}

/** Thành phố đêm sau cửa kính. */
export function nightView() {
  return canvasTexture(1408, 845, (g, w, h) => {
    const r = rng(41);
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0b1238');
    bg.addColorStop(0.6, '#3a2a6c');
    bg.addColorStop(1, '#b2527a');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) {
      g.fillStyle = `rgba(255,255,255,${r() * 0.8})`;
      g.fillRect(r() * w, r() * 330, 2, 2);
    }
    for (const [c, min, max, bw] of [
      ['#33306e', 260, 520, 90],
      ['#1e2050', 170, 400, 120],
      ['#111334', 90, 260, 150],
    ] as const)
      for (let x = -20; x < w;) {
        const W = bw * (0.6 + r() * 0.7);
        const H = min + r() * (max - min);
        g.fillStyle = c;
        g.fillRect(x, h - H, W, H);
        for (let y = h - H + 14; y < h; y += 20)
          for (let q = x + 9; q < x + W - 12; q += 17)
            if (r() > 0.6) {
              g.fillStyle = r() > 0.35 ? '#ffcf8a' : '#9ecbff';
              g.globalAlpha = 0.35 + r() * 0.6;
              g.fillRect(q, y, 8, 10);
              g.globalAlpha = 1;
            }
        x += W + 4;
      }
  });
}
