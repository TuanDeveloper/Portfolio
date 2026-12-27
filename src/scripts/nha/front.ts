/** Mặt tiền ngôi nhà của Tuấn về đêm: màn mở đầu của trang. */
import * as THREE from 'three';
import { Baker, canvasTexture, mirror, pool, rng, sign } from './kit';

type Tick = (t: number, dt: number) => void;
export const FOG = new THREE.Color(0x141a3f);
const HOUSE = { x: 0, z: -12 };

export function buildFront(low: boolean, still: boolean) {
  const group = new THREE.Group();
  const ticks: Tick[] = [];
  const rand = rng(77);
  const b = new Baker();
  sky(group);
  group.add(ground(low));
  const wet = low ? null : mirror(group, 240, 240);
  skyline(group, rand);
  const { doors, hall } = buildHouse(group, ticks, low, still);
  for (const x of [-16, 16]) {
    b.add(new THREE.CylinderGeometry(0.06, 0.1, 4.2, 8), 0x39427a, x, 2.1, 11.6);
    b.add(new THREE.SphereGeometry(0.24, 14, 10), 0x9ecbff, x, 4.35, 11.6, {}, 2.6);
    group.add(pool(0x9ecbff, 3.6, x, 11.6, 0.42));
  }
  const leaf = [0x6b5fc4, 0x4f74c9, 0x8a62bd, 0x3b8fa6];
  for (const [x, z, s] of [
    [-17, -14, 1.7],
    [17, -14, 1.7],
    [-19, -3, 1.4],
    [18, -2, 1.4],
    [-22, 6, 1.2],
    [22, 6, 1.2],
  ] as const) {
    const c = leaf[Math.floor(rand() * 4)]!;
    b.add(new THREE.CylinderGeometry(0.13 * s, 0.2 * s, 1.9 * s, 7), 0x4a3b5c, x, 0.95 * s, z);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.7 + rand();
      b.add(
        new THREE.IcosahedronGeometry((0.75 + rand() * 0.35) * s, low ? 1 : 2),
        c,
        x + Math.cos(a) * 0.6 * s * (i ? 1 : 0),
        (2.3 + rand() * 0.9) * s,
        z + Math.sin(a) * 0.6 * s * (i ? 1 : 0),
      );
    }
  }
  b.build(group);
  return {
    group,
    tick: (t: number, dt: number) => ticks.forEach((f) => f(t, dt)),
    setReflect: (on: boolean) => void (wet && (wet.visible = on)),
    wet,
    /** Mở cửa: 0 là đóng, 1 là mở hẳn. */
    open: (k: number) => {
      hall.visible = k > 0.01;
      doors.forEach((d, i) => (d.rotation.y = (i ? 1.75 : -1.75) * k));
    },
  };
}

function buildHouse(group: THREE.Group, ticks: Tick[], low: boolean, still: boolean) {
  const b = new Baker();
  const { x: X, z: Z } = HOUSE;
  const F = 4.5;
  const STONE = 0xd8d0cc;
  const WOOD = 0x6b4430;
  const WARM = 0xffb873;
  b.at(X, 0, Z);
  // nền, khối dưới, khối trên nhô ra, mái
  b.box(25, 0.3, 14, 0x4b4a63, 0, 0.12, 1.2);
  b.box(21, 4.4, 9, STONE, 0, 2.4, 0);
  b.box(22, 0.35, 10.6, 0xf2ede8, 0, 4.75, 0.4);
  b.box(15.5, 3.9, 10, WOOD, 2.4, 6.85, 0.9);
  for (let i = 0; i < 52; i++)
    b.box(0.13, 3.9, 0.1, i % 2 ? 0x7d5139 : 0x59382a, -5.2 + i * 0.298, 6.85, 5.95);
  b.box(17, 0.35, 11.6, 0xf2ede8, 2.4, 8.98, 0.9);
  b.box(5, 2.6, 6, STONE, -6.8, 6.2, -1);
  // dải đèn dưới mái
  b.box(16.6, 0.06, 0.07, WARM, 2.4, 8.76, 6.62, {}, 2.4);
  b.box(21.6, 0.06, 0.07, WARM, 0, 4.54, 5.62, {}, 2.4);
  b.box(24.6, 0.05, 0.07, WARM, 0, 0.29, 8.24, {}, 1.8);
  // tường đá cao cạnh cửa
  b.box(1.3, 10.4, 1.3, 0x3a3548, -3.4, 5.2, F + 0.9);
  // kính
  const pane = (w: number, h: number, x: number, y: number, z: number, seed: number) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: lounge(seed) }),
    );
    m.material.color.setScalar(1.15);
    m.position.set(X + x, y, Z + z);
    group.add(m);
    for (let i = 0; i <= 4; i++)
      b.box(0.08, h, 0.08, 0x1c1a26, x - w / 2 + (i * w) / 4, y, z + 0.05);
  };
  pane(5.8, 3.7, -7.3, 2.4, F + 0.04, 3);
  pane(7.2, 3.7, 6.3, 2.4, F + 0.04, 8);
  pane(8.4, 2.8, 4.6, 6.85, 6.03, 15);
  // cửa gỗ hai cánh
  b.box(4, 4.2, 0.3, 0x2a2430, 0, 2.3, F + 0.1);
  for (const s of [-1, 1]) {
    b.box(0.08, 4, 0.08, WARM, s * 1.86, 2.3, F + 0.3, {}, 2.6);
  }
  // hai cánh cửa xoay quanh bản lề ngoài, sau lưng là ánh sáng trong phòng
  const doors = [-1, 1].map((s) => {
    const d = new THREE.Group();
    d.position.set(X + s * 1.64, 0, Z + F + 0.3);
    const leaf = new Baker();
    leaf.soft(1.6, 3.8, 0.16, 0.04, 0x8a5638, -s * 0.8, 2.2, 0);
    leaf.box(0.07, 1.5, 0.09, 0xf0c27a, -s * 1.42, 2.2, 0.14, {}, 1.5);
    leaf.build(d);
    group.add(d);
    return d;
  });
  const hall = new THREE.Mesh(
    new THREE.PlaneGeometry(3.3, 3.84),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(330, 384, (g, w, h) => {
        const bg = g.createRadialGradient(w / 2, h * 0.55, 10, w / 2, h * 0.55, h * 0.62);
        bg.addColorStop(0, '#dff8ff');
        bg.addColorStop(0.4, '#4fb4ff');
        bg.addColorStop(1, '#1a2c92');
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);
      }),
    }),
  );
  hall.material.color.setScalar(1.3);
  hall.visible = false;
  hall.position.set(X, 2.2, Z + F + 0.262);
  group.add(hall);
  for (let i = 0; i < 2; i++) b.box(5.4 + i, 0.14, 0.8, 0x6b6880, 0, 0.22 - i * 0.1, 8.5 + i * 0.7);
  // ban công kính
  b.box(6, 0.08, 0.08, 0xf0c27a, -7.4, 5.9, 5.4, {}, 0.9);
  for (let i = 0; i < 7; i++)
    b.box(0.05, 0.95, 0.05, 0xf0c27a, -10.3 + i * 0.97, 5.4, 5.4, {}, 0.7);

  // lối đi, bãi cỏ, hồ bơi
  b.at(X, 0, 0);
  for (const s of [-1, 1]) b.box(8.6, 0.08, 11, 0x2f6a4e, s * 7, 0.04, 3.4);
  for (let i = 0; i < 6; i++) b.soft(3.2, 0.1, 1.05, 0.04, 0xcfc8d4, 0, 0.06, -1.6 + i * 1.65);
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++)
      b.add(new THREE.SphereGeometry(0.12, 10, 8), WARM, s * 2.1, 0.2, -1 + i * 2.1, {}, 2.4);
  b.box(7.2, 0.24, 5.4, 0xe2dcd8, -7.3, 0.1, 3.2);
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 4.6),
    new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 } },
      vertexShader: `varying vec2 u; void main(){ u=uv*vec2(6.4,4.6); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float t; varying vec2 u;
        void main(){ vec2 p=u*2.2; float c=0.;
          for(int i=1;i<4;i++){ float f=float(i); p+=vec2(sin(p.y*1.3+t*.7*f),cos(p.x*1.2-t*.5*f))*.55; c+=abs(sin(p.x+p.y)); }
          c=pow(1.-c/3.,3.); gl_FragColor=vec4(vec3(.03,.36,.62)+vec3(.5,1.1,1.25)*c,1.); }`,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(X - 7.3, 0.24, 3.2);
  group.add(water);
  ticks.push((t) => (water.material.uniforms.t!.value = still ? 0 : t));
  // ghế nằm cạnh hồ
  for (const z of [1.7, 4.4]) {
    b.soft(0.8, 0.14, 1.9, 0.06, 0xf4efe9, -2.95, 0.42, z, { rx: 0.08 });
    b.box(0.7, 0.3, 1.6, 0x6b4430, -2.95, 0.2, z);
  }

  // xe
  b.at(X + 7.2, 0, 3.4, -0.35);
  b.soft(2.1, 0.55, 4.8, 0.24, 0x1a2350, 0, 0.62, 0);
  b.soft(1.75, 0.5, 2.4, 0.22, 0x0a0d1c, 0, 1.06, -0.25);
  b.soft(1.6, 0.1, 1.5, 0.05, 0x1a2350, 0, 1.32, -0.3);
  for (const s of [-1, 1]) {
    for (const z of [-1.5, 1.5]) {
      b.add(new THREE.CylinderGeometry(0.4, 0.4, 0.26, 22), 0x0a0a12, s * 0.95, 0.4, z, {
        rz: Math.PI / 2,
      });
      b.add(new THREE.CylinderGeometry(0.22, 0.22, 0.28, 12), 0xc9cde0, s * 0.96, 0.4, z, {
        rz: Math.PI / 2,
      });
    }
    b.box(0.55, 0.09, 0.06, 0xe8f2ff, s * 0.66, 0.72, 2.4, {}, 2.6);
    b.box(0.6, 0.07, 0.06, 0xff3b2a, s * 0.62, 0.74, -2.4, {}, 2.4);
  }

  // hàng rào, cổng, bảng tên
  b.at(X, 0, 9.4);
  for (const s of [-1, 1]) {
    b.box(8.2, 1.1, 0.4, STONE, s * 7.2, 0.55, 0);
    b.box(8.2, 0.05, 0.08, WARM, s * 7.2, 1.13, 0.1, {}, 2);
    b.soft(0.9, 2.5, 0.9, 0.06, 0x3a3548, s * 2.8, 1.25, 0);
    b.box(0.5, 0.42, 0.5, 0xffd9a8, s * 2.8, 2.72, 0, {}, 2.4);
    group.add(pool(WARM, 3.2, X + s * 2.8, 9.8, 0.55));
  }
  const name = sign('NHÀ CỦA TUẤN', 0.62, '#ffe2bf', 1.5);
  name.position.set(X + 6.6, 0.58, 9.64);
  group.add(name);

  // cây bách và bụi cây
  b.at(X, 0, 0);
  for (const [x, z, h] of [
    [-11.6, -4, 5.4],
    [-11.6, 7.4, 4.4],
    [11.7, -4, 5.4],
    [11.7, 0.4, 4.6],
    [11.7, 7.4, 4.4],
  ] as const) {
    b.add(new THREE.ConeGeometry(0.85, h, low ? 9 : 14), 0x2f7a5a, x, h / 2 + 0.3, z);
    b.add(new THREE.CylinderGeometry(0.5, 0.42, 0.5, 14), 0xe2dcd8, x, 0.25, z);
  }
  for (const x of [-9.8, -8, -5.6, 3.4, 5.4, 9.4])
    b.add(new THREE.IcosahedronGeometry(0.62, 2), 0x3a8a64, x, 0.6, -5.4, { s: [1.3, 0.9, 1] });
  b.build(group);

  const lamp = new THREE.PointLight(WARM, 90, 24, 1.6);
  lamp.position.set(X, 5.4, -1.5);
  group.add(lamp, pool(WARM, 8, X, -3, 0.6), pool(0x3fc4ff, 5.5, X - 7.3, 3.2, 0.4));
  return { doors, hall };
}

/** Kính nhìn vào phòng khách sáng đèn. */
function lounge(seed: number) {
  const r = rng(seed);
  return canvasTexture(768, 400, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#ffdca6');
    bg.addColorStop(0.75, '#e89a55');
    bg.addColorStop(1, '#8a4a2c');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(90,40,20,.5)';
    for (let i = 0; i < 3; i++) g.fillRect(60 + i * 240 + r() * 40, 90, 110, 84);
    g.fillStyle = '#fff2d8';
    for (let i = 0; i < 4; i++) {
      const x = 90 + i * 190;
      g.fillRect(x, 0, 2, 40 + r() * 20);
      g.beginPath();
      g.arc(x, 58, 15, 0, 7);
      g.fill();
    }
    g.fillStyle = 'rgba(56,24,26,.9)';
    g.beginPath();
    g.roundRect(120, 262, 270, 100, 22);
    g.roundRect(470, 240, 90, 122, 22);
    g.fill();
    g.fillRect(640, 200, 8, 160);
    g.beginPath();
    g.arc(644, 180, 46, 0, 7);
    g.fill();
    // rèm hai bên
    g.fillStyle = 'rgba(255,240,215,.75)';
    g.fillRect(0, 0, 44, h);
    g.fillRect(w - 44, 0, 44, h);
  });
}

/** Bầu trời: tím hồng sát chân trời, xanh đêm phía trên, có sao và trăng. */
function sky(group: THREE.Group) {
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(230, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 d;
        float h(vec3 p){ return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5); }
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.);
          vec3 c=mix(vec3(.105,.075,.26),vec3(.012,.02,.075),smoothstep(0.,.55,y));
          c+=vec3(.42,.12,.2)*exp(-y*9.)*(.45+.55*smoothstep(-.7,.7,v.x));
          c+=vec3(.05,.14,.42)*exp(-y*6.)*(.5-.5*v.x);
          vec3 g=v*150.; vec3 q=floor(g); float k=h(q); float s=step(.9965,k)*smoothstep(.22,.04,length(fract(g)-.5)); c+=s*vec3(.8,.88,1.)*(.4+fract(k*913.))*smoothstep(.1,.45,y);
          float m=distance(v,normalize(vec3(-.42,.5,-.78)));
          c+=vec3(1.,.93,.82)*1.5*smoothstep(.058,.053,m)+vec3(.3,.34,.6)*.55*exp(-m*7.);
          gl_FragColor=vec4(c,1.); }`,
    }),
  );
  group.add(dome);
}

/** Mặt đất vẽ sẵn: gạch lát, vỉa hè, mặt đường, vạch sang đường. */
function ground(low: boolean) {
  const S = low ? 2048 : 4096;
  const M = 240;
  const map = canvasTexture(S, S, (g) => {
    const k = S / M;
    const r = rng(5);
    g.scale(k, k);
    g.translate(M / 2, M / 2);
    g.fillStyle = '#262c50';
    g.fillRect(-M / 2, -M / 2, M, M);
    for (let x = -120; x < 120; x += 1.5)
      for (let z = -120; z < 24; z += 1.5) {
        g.fillStyle = `rgba(${r() > 0.5 ? '130,145,220' : '4,6,22'},${r() * 0.11})`;
        g.fillRect(x + 0.03, z + 0.03, 1.44, 1.44);
      }
    g.strokeStyle = 'rgba(8,10,30,.55)';
    g.lineWidth = 0.045;
    g.beginPath();
    for (let i = -120; i <= 120; i += 1.5) {
      g.moveTo(i, -120);
      g.lineTo(i, 120);
      g.moveTo(-120, i);
      g.lineTo(120, i);
    }
    g.stroke();
    // mặt đường
    g.fillStyle = '#0f1330';
    g.fillRect(-120, 13, 240, 7);
    g.fillStyle = '#5b67ad';
    g.fillRect(-120, 12.8, 240, 0.2);
    g.fillRect(-120, 20, 240, 0.2);
    g.fillStyle = '#b9c4ff';
    for (let x = -118; x < 120; x += 4) if (Math.abs(x + 1) > 5) g.fillRect(x, 16.42, 2, 0.16);
    g.fillStyle = '#dfe6ff';
    for (let z = 13.5; z < 19.6; z += 1.05) g.fillRect(-2.6, z, 5.2, 0.55);
    // mặt nước phía nam
    g.fillStyle = '#080c24';
    g.fillRect(-120, 23.2, 240, 40);
  });
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(M, M),
    new THREE.MeshStandardMaterial({ map, roughness: 0.55, metalness: 0.1 }),
  );
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  return m;
}

/** Các tòa nhà ở xa, cửa sổ sáng tối tính ngay trong shader. */
function skyline(group: THREE.Group, rand: () => number) {
  const spots: [number, number, number, number, number][] = [];
  for (let x = -124; x <= 120; x += 9)
    for (let row = 0; row < 4; row++) {
      const z = -42 - row * 13 - rand() * 5;
      if (row === 0 && Math.abs(x) < 16) continue;
      const mid = Math.exp(-((x / 60) ** 2));
      spots.push([
        x + rand() * 4,
        z,
        5 + rand() * 4,
        5 + rand() * 4,
        (7 + rand() * 13) * (0.65 + mid) + row * 5,
      ]);
    }
  for (const s of [-1, 1])
    for (let z = -34; z <= 30; z += 9)
      for (let row = 0; row < 3; row++)
        spots.push([
          s * 44 + s * (row * 12 + rand() * 3),
          z,
          6 + rand() * 3,
          7,
          8 + rand() * 14 + row * 6,
        ]);
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.ShaderMaterial({
      uniforms: { fog: { value: FOG } },
      vertexShader: `varying vec3 p; varying vec3 n; flat varying float seed; varying float dist; varying float topY;
        void main(){ vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); p=w.xyz; n=normal;
          seed=fract(sin(instanceMatrix[3][0]*12.7+instanceMatrix[3][2]*7.1)*4375.5);
          topY=instanceMatrix[1][1]; vec4 v=viewMatrix*w; dist=-v.z; gl_Position=projectionMatrix*v; }`,
      fragmentShader: `uniform vec3 fog; varying vec3 p; varying vec3 n; flat varying float seed; varying float dist; varying float topY;
        float h(vec2 q){ return fract(sin(dot(q,vec2(127.1,311.7))+seed*91.)*43758.5); }
        void main(){ vec3 base=mix(vec3(.018,.026,.085),vec3(.05,.035,.12),seed);
          vec3 c=base*(.7+.5*abs(n.z));
          if(abs(n.y)<.5){ vec2 u=vec2(abs(n.z)>.5?p.x:p.z,p.y)/vec2(1.05,1.35); vec2 i=floor(u),f=fract(u);
            float r=h(i); float on=step(.6+.12*seed,r);
            float win=smoothstep(.16,.22,f.x)*smoothstep(.84,.78,f.x)*smoothstep(.2,.27,f.y)*smoothstep(.8,.73,f.y);
            vec3 l=mix(vec3(1.,.62,.3),vec3(.36,.62,1.),step(.62,fract(r*17.+seed)));
            c+=l*on*win*(.35+.9*fract(r*31.)); 
            c+=vec3(.9,.25,.2)*smoothstep(.35,.0,abs(p.y-topY+.4))*step(.72,seed)*1.4;
            c+=vec3(.25,.4,1.)*smoothstep(.35,.0,abs(p.y-topY+.4))*step(seed,.3)*1.4; }
          float k=1.-exp(-dist*dist*.00007); gl_FragColor=vec4(mix(c,fog*vec3(1.,.8,1.),k*.82),1.); }`,
    }),
    spots.length,
  );
  mesh.frustumCulled = false;
  const m = new THREE.Matrix4();
  spots.forEach(([x, z, w, d, h], i) =>
    mesh.setMatrixAt(i, m.makeScale(w, h, d).setPosition(x, h / 2, z)),
  );
  group.add(mesh);
}
