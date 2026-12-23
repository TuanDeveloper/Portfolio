/**
 * Cảnh 3D ở đầu trang chủ (three.js): một vòng thẻ dự án dọc 9:16 xoay quanh lõi phát sáng có logo TT,
 * nền hạt sao, nghiêng theo chuột và đẩy máy quay theo cuộn trang.
 * Tự tạm dừng khi ra khỏi màn hình; người tắt chuyển động chỉ thấy một khung tĩnh.
 */
import * as THREE from 'three';

/** Đọc màu từ bảng màu đang dùng (biến CSS). */
const cssColor = (name: string, fallback: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim() || fallback;

const host = document.getElementById('hero-scene');

if (host) start(host);

function supportsWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

function start(el: HTMLElement) {
  if (!supportsWebGL()) return;
  const posters: string[] = JSON.parse(el.dataset.posters || '[]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = () => el.clientWidth < 768;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  el.appendChild(renderer.domElement);
  renderer.domElement.classList.add('h-full', 'w-full', 'block');

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x05040b, 0.045);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 120);

  // ---------- lõi phát sáng: quả cầu fresnel + khung đa diện ----------
  const core = new THREE.Group();
  scene.add(core);
  const fresnel = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uA: { value: new THREE.Color('#8b5cff') },
      uB: { value: new THREE.Color('#2ee6d6') },
    },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ vec4 wp = modelMatrix*vec4(position,1.); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition-wp.xyz); vP = position; gl_Position = projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `uniform float uTime; uniform vec3 uA; uniform vec3 uB; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ float f = pow(1.-max(dot(vN,vV),0.),2.4); float w = .5+.5*sin(vP.y*5.+uTime*1.3+vP.x*3.);
        vec3 c = mix(uA,uB,w); gl_FragColor = vec4(c*(f*1.6+.08), f*.95+.05); }`,
  });
  const orb = new THREE.Mesh(new THREE.SphereGeometry(1.15, 64, 64), fresnel);
  core.add(orb);
  const shell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.75, 1),
    new THREE.MeshBasicMaterial({
      color: 0xb9a2ff,
      wireframe: true,
      transparent: true,
      opacity: 0.16,
    }),
  );
  core.add(shell);
  // logo TT nổi ở giữa lõi: hai chữ T lệch tầng
  const glyphT = (x: number, y: number, w: number, h: number) =>
    new THREE.Shape(
      [
        [-w, 0],
        [-w, -0.17],
        [-0.085, -0.17],
        [-0.085, -h],
        [0.085, -h],
        [0.085, -0.17],
        [w, -0.17],
        [w, 0],
      ].map(([a = 0, b = 0]) => new THREE.Vector2(x + a, y + b)),
    );
  const glyph = [glyphT(-0.27, 0.5, 0.36, 1), glyphT(0.4, 0.2, 0.26, 0.7)];
  const letter = new THREE.Mesh(
    new THREE.ExtrudeGeometry(glyph, {
      depth: 0.12,
      bevelEnabled: true,
      bevelSize: 0.05,
      bevelThickness: 0.05,
      bevelSegments: 4,
    }),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x8b5cff,
      emissiveIntensity: 0.9,
      metalness: 0.3,
      roughness: 0.25,
    }),
  );
  letter.position.z = -0.06;
  core.add(letter);
  // vành quỹ đạo
  const orbitMat = new THREE.MeshBasicMaterial({
    color: 0x2ee6d6,
    transparent: true,
    opacity: 0.35,
  });
  const orbitA = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.008, 8, 160), orbitMat);
  orbitA.rotation.x = Math.PI / 2.3;
  const orbitMatB = new THREE.MeshBasicMaterial({
    color: 0xff7a59,
    transparent: true,
    opacity: 0.25,
  });
  const orbitB = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.006, 8, 160), orbitMatB);
  orbitB.rotation.set(Math.PI / 1.8, 0.5, 0);
  core.add(orbitA, orbitB);

  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const key = new THREE.PointLight(0x8b5cff, 40, 30);
  key.position.set(3, 3, 4);
  const rim = new THREE.PointLight(0x2ee6d6, 30, 30);
  rim.position.set(-4, -2, 3);
  scene.add(key, rim);

  // ---------- vòng thẻ video ----------
  const ring = new THREE.Group();
  ring.rotation.x = 0.16;
  ring.rotation.z = -0.08;
  scene.add(ring);
  const N = Math.max(10, Math.min(16, posters.length));
  const R = 4.6;
  const CW = 1.15;
  const CH = (CW * 16) / 9;
  const cardGeo = new THREE.PlaneGeometry(CW, CH);
  const loader = new THREE.ImageLoader();
  const cards: THREE.Mesh[] = [];

  function cardTexture(img: HTMLImageElement | null) {
    const w = 540;
    const h = 960;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    const r = 50;
    g.beginPath();
    g.roundRect(6, 6, w - 12, h - 12, r);
    g.save();
    g.clip();
    if (img) {
      const k = Math.max((w - 12) / img.width, (h - 12) / img.height);
      const iw = img.width * k;
      const ih = img.height * k;
      g.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
    } else {
      const gr = g.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, cssColor('raise', '#2a2650'));
      gr.addColorStop(1, cssColor('bg', '#0a0914'));
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    }
    const shade = g.createLinearGradient(0, h * 0.55, 0, h);
    shade.addColorStop(0, 'rgba(5,4,11,0)');
    shade.addColorStop(1, 'rgba(4,8,15,.15)');
    g.fillStyle = shade;
    g.fillRect(0, 0, w, h);
    g.restore();
    g.lineWidth = 5;
    const edge = g.createLinearGradient(0, 0, w, h);
    edge.addColorStop(0, cssColor('violet-ink', '#b9a2ff'));
    edge.addColorStop(0.5, 'rgba(255,255,255,.25)');
    edge.addColorStop(1, cssColor('mint', '#2ee6d6'));
    g.strokeStyle = edge;
    g.beginPath();
    g.roundRect(6, 6, w - 12, h - 12, r);
    g.stroke();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const mat = new THREE.MeshBasicMaterial({
      map: cardTexture(null),
      transparent: true,
      side: THREE.DoubleSide,
      toneMapped: false,
      fog: false, // giữ thẻ sáng, chữ trên thẻ đọc được
    });
    const m = new THREE.Mesh(cardGeo, mat);
    m.position.set(Math.sin(a) * R, Math.sin(a * 2) * 0.35, Math.cos(a) * R);
    m.lookAt(0, m.position.y, 0);
    m.rotateY(Math.PI);
    m.userData.a = a;
    ring.add(m);
    cards.push(m);
    const src = posters[i % posters.length];
    if (src)
      loader.load(src, (img) => {
        mat.map?.dispose();
        mat.map = cardTexture(img);
        mat.needsUpdate = true;
        if (reduced) draw();
      });
  }

  // ---------- hạt sao ----------
  const STARS = small() ? 900 : 1800;
  const pos = new Float32Array(STARS * 3);
  const col = new Float32Array(STARS * 3);
  for (let i = 0; i < STARS; i++) {
    const r = 6 + Math.random() * 28;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pos.set(
      [r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.6, r * Math.sin(ph) * Math.sin(th)],
      i * 3,
    );
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dot = document.createElement('canvas');
  dot.width = dot.height = 64;
  const dg = dot.getContext('2d')!;
  const rg = dg.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, 'rgba(255,255,255,1)');
  rg.addColorStop(0.3, 'rgba(255,255,255,.5)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  dg.fillStyle = rg;
  dg.fillRect(0, 0, 64, 64);
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      size: 0.11,
      map: new THREE.CanvasTexture(dot),
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  scene.add(stars);

  // ---------- sáng/tối: sương, cách hòa màu của hạt sao và lõi ----------
  function applyTheme() {
    const light = document.documentElement.dataset.theme === 'light';
    const brand = new THREE.Color(cssColor('violet', '#8b5cff'));
    const soft = new THREE.Color(cssColor('violet-ink', '#b9a2ff'));
    const accent = new THREE.Color(cssColor('mint', '#2ee6d6'));
    const warm = new THREE.Color(cssColor('warm', '#ff7a59'));

    const fog = scene.fog as THREE.FogExp2;
    fog.color.set(cssColor('bg', '#05040b'));
    fog.density = light ? 0.032 : 0.045;

    const dots = [brand, accent, light ? soft : new THREE.Color('#ffffff'), warm];
    const attr = starGeo.getAttribute('color') as THREE.BufferAttribute;
    for (let i = 0; i < STARS; i++) {
      const c = dots[i % 4]!;
      attr.setXYZ(i, c.r, c.g, c.b);
    }
    attr.needsUpdate = true;
    const sm = stars.material as THREE.PointsMaterial;
    sm.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
    sm.opacity = light ? 0.6 : 1;
    sm.needsUpdate = true;

    fresnel.uniforms.uA!.value = brand;
    fresnel.uniforms.uB!.value = accent;
    fresnel.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
    fresnel.needsUpdate = true;
    const shm = shell.material as THREE.MeshBasicMaterial;
    shm.color.copy(soft);
    shm.opacity = light ? 0.24 : 0.16;
    (letter.material as THREE.MeshStandardMaterial).emissive.copy(brand);
    orbitMat.color.copy(accent);
    orbitMatB.color.copy(warm);
    key.color.copy(brand);
    rim.color.copy(accent);
  }

  // ---------- tương tác ----------
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener(
    'pointermove',
    (e) => {
      mouse.tx = (e.clientX / innerWidth) * 2 - 1;
      mouse.ty = (e.clientY / innerHeight) * 2 - 1;
    },
    { passive: true },
  );
  let scrollK = 0;
  const onScroll = () => {
    const r = el.getBoundingClientRect();
    scrollK = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height)));
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  function resize() {
    const w = el.clientWidth;
    const h = el.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(el);
  resize();

  const t0 = performance.now();
  let spin = 0;
  function draw() {
    const t = (performance.now() - t0) / 1000;
    mouse.x += (mouse.tx - mouse.x) * 0.05;
    mouse.y += (mouse.ty - mouse.y) * 0.05;
    const mobile = small();
    // máy quay: trên điện thoại lùi xa hơn; cuộn xuống thì đẩy vào và hạ thấp
    const baseZ = mobile ? 17 : 11.5;
    camera.position.set(
      mouse.x * 1.2 + (mobile ? 0 : -2.2),
      1.6 - mouse.y * 0.8 - scrollK * 1.5,
      baseZ - scrollK * 4,
    );
    camera.lookAt(mobile ? 0 : -1.4, 0.2 - scrollK * 0.6, 0);
    core.position.x = mobile ? 0 : 3.2;
    ring.position.x = core.position.x;
    core.position.y = ring.position.y = mobile ? -4.6 : 0;

    spin += 0.0022 + scrollK * 0.01;
    ring.rotation.y = spin;
    fresnel.uniforms.uTime!.value = t;
    shell.rotation.set(t * 0.12, t * 0.18, 0);
    letter.rotation.y = Math.sin(t * 0.8) * 0.5;
    orbitA.rotation.z = t * 0.25;
    orbitB.rotation.z = -t * 0.18;
    stars.rotation.y = t * 0.012;
    // thẻ gần máy quay sáng và lớn hơn
    for (const m of cards) {
      const wp = m.getWorldPosition(new THREE.Vector3());
      const front = THREE.MathUtils.clamp((wp.z - ring.position.z + R) / (2 * R), 0, 1);
      const s = 0.82 + front * 0.32;
      m.scale.setScalar(s);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.25 + front * 0.75;
      m.position.y = Math.sin((m.userData.a as number) * 2 + t * 0.6) * 0.35;
    }
    renderer.render(scene, camera);
  }

  applyTheme();
  addEventListener('site:colors', () => {
    applyTheme();
    if (reduced) draw();
  });
  if (reduced) {
    draw();
    el.classList.add('is-ready');
    return;
  }
  let running = false;
  let raf = 0;
  const loop = () => {
    draw();
    raf = requestAnimationFrame(loop);
  };
  new IntersectionObserver(([e]) => {
    if (e?.isIntersecting && !running) {
      running = true;
      loop();
    } else if (!e?.isIntersecting && running) {
      running = false;
      cancelAnimationFrame(raf);
    }
  }).observe(el);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      running = false;
      cancelAnimationFrame(raf);
    } else if (!running && el.getBoundingClientRect().bottom > 0) {
      running = true;
      loop();
    }
  });
  el.classList.add('is-ready');
}
