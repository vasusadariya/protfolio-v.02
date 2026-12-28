import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import type { Icon } from '../../icons';
import { siGithub, siInstagram, siX } from 'simple-icons';

/** The real marks on a 24px grid. LinkedIn's is written out: simple-icons no longer ships it. */
const MARKS: Record<string, { path: string; color: string }> = {
  GitHub: { path: siGithub.path, color: '#181717' },
  LinkedIn: {
    color: '#0A66C2',
    path: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z',
  },
  X: { path: siX.path, color: '#0b0b0b' },
  Instagram: { path: siInstagram.path, color: '#ffffff' }, // tinted by its own gradient below
};
/** For a place with no mark of its own: a ring. */
const RING = { path: 'M12 0a12 12 0 1 0 0 24a12 12 0 1 0 0-24zM12 6a6 6 0 1 1 0 12a6 6 0 1 1 0-12z', color: '#111111' };

/** A mark as a thick, rounded solid, one unit tall, centred, facing the camera. */
function solid(path: string) {
  const { paths } = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${path}"/></svg>`);
  const geo = new THREE.ExtrudeGeometry(paths.flatMap((p) => p.toShapes()), {
    depth: 4,
    curveSegments: 20,
    bevelSize: 0.22,
    bevelThickness: 0.5,
    bevelOffset: -0.22,
    bevelSegments: 6,
  });
  geo.center();
  geo.rotateX(Math.PI); // SVG's y runs down
  geo.scale(1 / 24, 1 / 24, 1 / 24);
  // colour across the whole mark, front to back, rather than per face
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) + 0.5, p.getY(i) + 0.5);
  return geo;
}

/** Instagram's own colours: yellow at the bottom left, through pink, to blue at the top left. */
function instagramTint() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d')!;
  x.fillStyle = '#d300c5';
  x.fillRect(0, 0, 256, 256);
  const warm = x.createRadialGradient(70, 270, 0, 70, 270, 260);
  for (const [at, color] of [[0, '#ffd600'], [0.25, '#ff9a00'], [0.55, '#ff0169'], [1, '#d300c500']] as const) warm.addColorStop(at, color);
  const cool = x.createRadialGradient(10, 0, 0, 10, 0, 170);
  cool.addColorStop(0, '#7638fa');
  cool.addColorStop(1, '#7638fa00');
  for (const g of [cool, warm]) {
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 256);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const LOOK = 0.28; // the furthest a mark turns to the cursor, in radians
const REST = { x: -0.22, y: 0.1 }; // the angle they stand at with no cursor about

/** A value on a spring: `pull` is how hard it goes for the target, `drag` how little it bounces. */
const spring = () => ({ at: 0, v: 0 });
function step(s: { at: number; v: number }, to: number, pull: number, drag: number, dt: number) {
  s.v += ((to - s.at) * pull - s.v * drag) * dt;
  s.at += s.v * dt;
}

/**
 * One solid mark over each link in `links`, drawn on a canvas that lies over all of them.
 * They all watch the cursor, wherever it is. The one it is on comes forward with a bounce while
 * the others step back. Returns the clean-up.
 */
export function socialsScene(canvas: HTMLCanvasElement, links: HTMLAnchorElement[], icons: Record<string, Icon>) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping; // keeps the brand colours true

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.03);
  scene.environment = env.texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(-3, 5, 6);
  scene.add(key);
  // one world unit is one pixel at the marks' depth
  const camera = new THREE.PerspectiveCamera(24, 1, 10, 20000);

  const tint = instagramTint();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const marks = links.map((link, i) => {
    const name = link.dataset.mark!;
    const { path, color } = MARKS[name] ?? (icons[name] ? { path: icons[name].path, color: `#${icons[name].hex}` } : RING);
    const mesh = new THREE.Mesh(
      solid(path),
      new THREE.MeshPhysicalMaterial({
        color,
        map: link.dataset.mark === 'Instagram' ? tint : null,
        envMap: env.texture, // its own, so each mark's reflections can be turned down
        roughness: 0.32,
        clearcoat: 1,
        clearcoatRoughness: 0.12,
      }),
    );
    scene.add(mesh);
    return { link, mesh, i, x: 0, y: 0, size: 0, yaw: spring(), pitch: spring(), grow: spring(), dim: 0, hot: false };
  });

  const layout = () => {
    const box = canvas.getBoundingClientRect();
    renderer.setSize(box.width, box.height, false);
    camera.aspect = box.width / Math.max(1, box.height);
    camera.position.z = box.height / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.updateProjectionMatrix();
    for (const m of marks) {
      const r = m.link.querySelector('[data-logo]')!.getBoundingClientRect();
      m.x = r.left + r.width / 2 - box.left - box.width / 2;
      m.y = box.top + box.height / 2 - (r.top + r.height / 2);
      m.size = r.width;
    }
  };

  const off = new AbortController();
  let cursor: { x: number; y: number } | null = null;
  if (!still) {
    addEventListener('pointermove', (e) => (cursor = { x: e.clientX, y: e.clientY }), { signal: off.signal });
    document.documentElement.addEventListener('pointerleave', () => (cursor = null), { signal: off.signal });
  }
  for (const m of marks) {
    const on = (type: string, fn: () => void) => m.link.addEventListener(type, fn, { signal: off.signal });
    // only the logo itself brings it forward, not the words under it
    const logo = m.link.querySelector('[data-logo]')!;
    logo.addEventListener('pointerenter', () => (m.hot = true), { signal: off.signal });
    logo.addEventListener('pointerleave', () => (m.hot = false), { signal: off.signal });
    on('focus', () => (m.hot = m.link.matches(':focus-visible')));
    on('blur', () => (m.hot = false));
  }

  let raf = 0;
  let last = 0;
  let since = 0; // seconds since the marks first came on screen
  const frame = (now: number) => {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    since += dt;
    const any = marks.some((m) => m.hot);
    const box = canvas.getBoundingClientRect();
    for (const m of marks) {
      let aim = REST;
      if (cursor) {
        const x = cursor.x - box.left - box.width / 2 - m.x;
        const y = cursor.y - box.top - box.height / 2 + m.y;
        const turn = LOOK / Math.hypot(x, y, m.size);
        aim = { x: x * turn, y: y * turn };
      }
      // each bounces up in its place, one after another
      const size = since < m.i * 0.12 ? 0 : m.hot ? 1.12 : any ? 0.94 : 1;
      if (still) m.grow.at = size;
      else step(m.grow, size, 170, 13, dt);
      step(m.yaw, aim.x, 60, 14, dt);
      step(m.pitch, aim.y, 60, 14, dt);
      // facing the cursor square on, the front catches the whole room: less of it, so the colour stays
      m.dim += ((m.hot ? 1 : 0) - m.dim) * (1 - Math.exp(-8 * dt));
      m.mesh.material.envMapIntensity = 1 - 0.45 * m.dim;
      m.mesh.material.clearcoat = 1 - 0.6 * m.dim;
      m.mesh.position.set(m.x, m.y, 0);
      m.mesh.rotation.set(m.pitch.at, m.yaw.at, 0);
      m.mesh.scale.setScalar(Math.max(0.0001, m.size * m.grow.at));
    }
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };

  const ro = new ResizeObserver(layout);
  ro.observe(canvas);
  // runs only while it can be seen
  const io = new IntersectionObserver(
    ([e]) => {
      cancelAnimationFrame(raf);
      if (!e.isIntersecting) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    { threshold: 0.15 },
  );
  io.observe(canvas);

  return () => {
    cancelAnimationFrame(raf);
    off.abort();
    ro.disconnect();
    io.disconnect();
    for (const { mesh } of marks) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    tint.dispose();
    room.dispose();
    env.dispose();
    pmrem.dispose();
    renderer.resetState(); // the next run gets the same canvas
    renderer.dispose();
  };
}
