import * as THREE from 'three';
import type { Project } from '../../content';
import { COLS, type Pose } from './flight';
import { LEAD } from './lead';

/**
 * The work as a ring in the air: the screenshots bent round an open cylinder, tilted a little, with
 * the insides of the far ones showing through the gaps. It comes in as a
 * train: the screenshots roll in from the right in a line and bend round one after another until the
 * last one closes the ring. That is tied to the scroll, so scrolling back sends the train out again.
 * Then scrolling turns the ring, one project to the front at a time. It can
 * also be dragged round by hand: let go and the nearest project comes to the front, and the page
 * glides to match.
 *
 * The caller passes the scroll track; we report the project in front (-1 while the ring is still
 * coming in), and a click on a picture picks its project. The picture under the cursor (or under
 * `peek`, from the list of names) steps out of the ring, and `pill` follows the cursor saying what
 * a click does.
 */

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const mod = (v: number, n: number) => ((v % n) + n) % n;
/** each project rests in front for a fifth of its stretch, then turns on at an even pace */
const dwell = (p: number) => {
  const k = Math.floor(p);
  const x = clamp((p - k - 0.1) / 0.8, 0, 1);
  return k + x * x * (3 - 2 * x);
};

const EARLY = 0.55; // screens before the section settles that the train sets off

const ASPECT = 1.6; // the screenshots are 16:10, so a picture is 1.6 along the curve and 1 high

/**
 * Every picture rides one track: the ring itself and, while the train comes in (uTrain), a straight
 * line that leaves the ring at the angle uJoin. uAt is where its middle is, as an angle along that
 * track, so a picture bends exactly as it passes the join.
 */
const VERT = /* glsl */ `
  uniform mat4 uRing;
  uniform float uR;
  uniform float uJoin;
  uniform float uTrain;
  uniform float uAt;
  uniform float uOut;
  varying vec2 vUv;
  varying float vFace;
  void main() {
    vUv = uv;
    float at = uAt + atan(position.x, position.z);
    float past = uTrain * max(0.0, at - uJoin); // how far up the straight
    float a = at - past;
    vec3 n = vec3(sin(a), 0.0, cos(a));
    vec3 p = n * (uR + uOut) + past * uR * vec3(cos(a), 0.0, -sin(a));
    p.y = position.y;
    mat4 m = viewMatrix * uRing;
    vFace = abs(normalize(mat3(m) * n).z);
    gl_Position = projectionMatrix * m * vec4(p, 1.0);
  }
`;

/** rounded corners, a hairline so white screens show on the white page, darker as it turns away */
const FRAG = /* glsl */ `
  uniform sampler2D map;
  varying vec2 vUv;
  varying float vFace;
  void main() {
    vec2 p = (vUv - 0.5) * vec2(${ASPECT.toFixed(2)}, 1.0);
    vec2 q = abs(p) - vec2(${(ASPECT / 2).toFixed(2)}, 0.5) + 0.03;
    float d = length(max(q, 0.0)) - 0.03;
    float aa = fwidth(d);
    float edge = 1.0 - smoothstep(-aa, 0.0, d);
    vec3 c = texture2D(map, vUv).rgb;
    c *= mix(0.6, 1.0, smoothstep(0.1, 0.9, vFace)) * (gl_FrontFacing ? 1.0 : 0.72);
    c *= 1.0 - 0.22 * smoothstep(-0.006 - aa, -0.006, d);
    gl_FragColor = vec4(c, edge);
    #include <colorspace_fragment>
  }
`;

/** A soft round blur: the ring's shadow on the floor. */
function blur() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, '#000');
  fade.addColorStop(0.45, '#0009');
  fade.addColorStop(1, '#0000');
  g.fillStyle = fade;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function mountWorkScene(
  canvas: HTMLCanvasElement,
  track: HTMLElement,
  projects: Project[],
  onActive: (i: number) => void,
  onPick: (i: number) => void,
  onOpen: (i: number) => void,
  peek: { i: number },
  pill: HTMLElement,
) {
  const N = projects.length;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  const STEP = (Math.PI * 2) / N;
  const R = Math.max((ASPECT * 1.13) / STEP, 1.1); // room for every picture and a gap
  const arc = ASPECT / R;
  const JOIN = arc / 2; // right where the front picture ends
  const geo = new THREE.CylinderGeometry(R, R, 1, 40, 1, true, -arc / 2, arc);
  const ring = new THREE.Group();
  ring.position.z = -R;
  scene.add(ring);
  const loader = new THREE.TextureLoader();
  const tiles = projects.map((p, i) => {
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      side: THREE.DoubleSide,
      uniforms: {
        map: { value: new THREE.Texture() },
        uRing: { value: ring.matrixWorld },
        uR: { value: R },
        uJoin: { value: JOIN },
        uTrain: { value: 1 },
        uAt: { value: 0 },
        uOut: { value: 0 },
      },
    });
    loader.load(p.image, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      mat.uniforms.map.value = t;
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.project = i;
    mesh.frustumCulled = false; // the shader places it; the mesh itself is only turned for the cursor to hit
    ring.add(mesh);
    return { mesh, lit: 0 };
  });

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(R * 3, R * 3),
    new THREE.MeshBasicMaterial({ map: blur(), transparent: true, opacity: 0, depthWrite: false }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -0.82, -R);
  floor.renderOrder = -2; // under every picture
  scene.add(floor);

  let pxPerUnit = 1; // at the front picture, so a drag keeps up with the finger
  let journey = 0; // how far back the train starts, as an angle: all of it past the right edge
  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const tall = Math.max(2.3, 2.15 / camera.aspect); // the height in view at the front picture
    pxPerUnit = h / tall;
    camera.position.set(0, -0.37, tall / 2 / Math.tan(Math.PI / 12));
    // above the words: the picture is shifted, not the ring, so the floor never comes level with the eye
    camera.setViewOffset(w, h, 0, (tall * 0.16 - 0.37) * pxPerUnit, w, h);
    camera.updateProjectionMatrix();
    // where the straight crosses the edge of the view
    const k = Math.min(0.75, Math.tan(Math.PI / 12) * camera.aspect);
    const edge = (k * (camera.position.z + R * (1 - Math.cos(JOIN))) - R * Math.sin(JOIN)) / (Math.cos(JOIN) - k * Math.sin(JOIN));
    journey = (N - 1) * STEP + JOIN + (Math.max(0, edge) + ASPECT * 0.75) / R;
  };
  resize();

  // ---- input ----
  let come = still ? 1 : 0; // how far the train has come: 1 is a closed ring
  let gone = -1; // the picture that is in flight between pages
  let over = -1; // the picture under the cursor
  let shown = -2; // the one in front, as last reported
  let view = 0; // the project in front, as a running number: 1.5 is halfway from the 2nd to the 3rd
  let drag: { x: number; view: number; moved: boolean } | null = null;
  let dragged = false; // so the click that ends a drag is not taken for a click
  let held = -1; // after a drag: the project to stay on until the page has glided to it
  let heldUntil = 0;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const hit = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects(tiles.map((t) => t.mesh).filter((m) => m.visible))[0];
  };
  const leave = () => {
    over = -1;
    pill.dataset.on = '';
  };
  const down = (e: PointerEvent) => {
    dragged = false;
    if (e.button === 0 && come === 1) drag = { x: e.clientX, view, moved: false };
  };
  const move = (e: PointerEvent) => {
    if (drag && !drag.moved && Math.abs(e.clientX - drag.x) > 6) {
      drag.moved = true;
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      leave();
    }
    if (drag?.moved) {
      view = drag.view - (e.clientX - drag.x) / (pxPerUnit * R * STEP);
      return;
    }
    if (e.pointerType !== 'mouse') return;
    over = come < 1 ? -1 : (hit(e)?.object.userData.project ?? -1);
    const p = projects[over];
    canvas.style.cursor = p ? 'pointer' : 'grab';
    if (p) pill.textContent = over === shown ? 'Open project ↗' : p.name;
    pill.dataset.on = p ? '1' : '';
    const r = canvas.getBoundingClientRect();
    pill.style.translate = `${e.clientX - r.left + 16}px ${e.clientY - r.top + 16}px`;
  };
  const drop = () => {
    dragged = !!drag?.moved;
    drag = null;
    if (!dragged) return;
    const near = Math.round(view);
    held = mod(near, N);
    heldUntil = performance.now() + 1800;
    view += held - near; // whole turns look the same, so drop them: no spinning back
    canvas.style.cursor = 'grab';
    onPick(held);
  };
  const click = (e: PointerEvent) => {
    const i: number | undefined = hit(e)?.object.userData.project;
    if (dragged || i === undefined || come < 1) return;
    if (i === shown) onOpen(i);
    else onPick(i);
  };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', drop);
  canvas.addEventListener('pointercancel', drop);
  canvas.addEventListener('pointerleave', leave);
  canvas.addEventListener('click', click);
  addEventListener('resize', resize);

  // ---- loop ----
  let last = performance.now();
  let raf = 0;

  const frame = () => {
    raf = requestAnimationFrame(frame);
    const r = track.getBoundingClientRect();
    if (!r.height) return; // the page was just hidden: nothing to go by
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // the train follows the scroll, both ways, a touch behind it
    const x = clamp((innerHeight * EARLY - r.top) / (innerHeight * (EARLY + LEAD)), 0, 1);
    const goal = still ? 1 : 1 - (1 - x) ** 1.5; // easing in to the stop
    come += (goal - come) * (1 - Math.exp(-10 * dt));
    if (Math.abs(goal - come) < 0.0005) come = goal;
    const lead = LEAD * innerHeight;
    const t = clamp((-r.top - lead) / (r.height - innerHeight - lead), 0, 1);
    const act = clamp(dwell(t * (N - 0.5) - 0.25), 0, N - 1);
    if (held >= 0 && (Math.abs(act - held) < 0.02 || now > heldUntil)) held = -1;
    // light: Lenis already smooths the scroll
    if (!drag?.moved) view += ((held < 0 ? act : held) - view) * (still ? 1 : 1 - Math.exp(-(held < 0 ? 14 : 7) * dt));

    const on = come < 0.85 ? -1 : mod(Math.round(view), N);
    if (on !== shown) onActive((shown = on));

    const s = now / 1000;
    const sway = still ? 0 : clamp(come * 10 - 9, 0, 1);
    const breath = Math.sin(s * 0.5) * 0.05 * sway; // the scroll does the turning
    ring.rotation.set(0.13 + Math.sin(s * 0.4) * 0.02 * sway, 0, 0.1 + Math.sin(s * 0.33) * 0.015 * sway);

    const soft = 1 - Math.exp(-9 * dt);
    tiles.forEach((tile, i) => {
      const { mesh } = tile;
      tile.lit += ((over === i || peek.i === i ? 1 : 0) - tile.lit) * soft;
      // in the train the first project rides last, so it is the one that stops in front
      const seat = come < 1 ? (i ? i - N : 0) - view : mod(i - view + N / 2, N) - N / 2;
      const at = seat * STEP + (1 - come) * journey + breath;
      const past = come < 1 ? Math.max(0, at - JOIN) : 0;
      const u = mesh.material.uniforms;
      u.uTrain.value = come < 1 ? 1 : 0;
      u.uAt.value = at;
      u.uOut.value = tile.lit * 0.1;
      mesh.rotation.y = at;
      mesh.renderOrder = Math.cos(at - past) - past * Math.sin(JOIN); // all share one centre, so say which is nearer
      mesh.visible = come > 0 && gone !== i;
    });
    floor.material.opacity = come ** 3 * 0.2;
    floor.scale.setScalar(0.5 + 0.5 * come);

    renderer.render(scene, camera);
  };

  // run only while the work is on screen
  const io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !raf) raf = requestAnimationFrame(frame);
    if (!e.isIntersecting && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  });
  io.observe(track);

  // ---- for the flight between pages ----
  const seen = new THREE.Vector3();
  /** Where picture i is on the screen: the vertex shader again, along its top and bottom edges. */
  const pose = (i: number): Pose => {
    const box = canvas.getBoundingClientRect();
    const u = tiles[i].mesh.material.uniforms;
    ring.updateMatrixWorld();
    const edge = (y: number) =>
      Array.from({ length: COLS + 1 }, (_, c): [number, number] => {
        const at = u.uAt.value + (c / COLS - 0.5) * arc;
        const past = u.uTrain.value * Math.max(0, at - JOIN);
        const a = at - past;
        const r = R + u.uOut.value;
        seen.set(Math.sin(a) * r + past * R * Math.cos(a), y, Math.cos(a) * r - past * R * Math.sin(a));
        seen.applyMatrix4(ring.matrixWorld).project(camera);
        return [box.left + ((seen.x + 1) / 2) * box.width, box.top + ((1 - seen.y) / 2) * box.height];
      });
    return { top: edge(0.5), bottom: edge(-0.5), src: [0, 0, 1, 1], radius: 0.03 * pxPerUnit };
  };
  /** The ring as it is now, in two layers: without the picture in front, and that picture alone. */
  const shot = () => {
    const was = tiles.map((t) => t.mesh.visible);
    const layers = [false, true].map((front) => {
      tiles.forEach((t, i) => (t.mesh.visible = was[i] && (i === shown) === front));
      floor.visible = !front;
      renderer.render(scene, camera);
      const copy = document.createElement('canvas');
      [copy.width, copy.height] = [canvas.width, canvas.height];
      copy.getContext('2d')!.drawImage(canvas, 0, 0);
      return copy;
    });
    tiles.forEach((t, i) => (t.mesh.visible = was[i]));
    floor.visible = true;
    renderer.render(scene, camera);
    return layers;
  };

  const unmount = () => {
    io.disconnect();
    cancelAnimationFrame(raf);
    removeEventListener('resize', resize);
    canvas.removeEventListener('pointerdown', down);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerup', drop);
    canvas.removeEventListener('pointercancel', drop);
    canvas.removeEventListener('pointerleave', leave);
    canvas.removeEventListener('click', click);
    tiles.forEach(({ mesh }) => {
      mesh.material.uniforms.map.value.dispose();
      mesh.material.dispose();
    });
    floor.material.map?.dispose();
    floor.material.dispose();
    floor.geometry.dispose();
    geo.dispose();
    renderer.resetState(); // the next run gets the same canvas
    renderer.dispose();
  };

  return {
    unmount,
    pose,
    shot,
    image: (i: number) => tiles[i].mesh.material.uniforms.map.value.image as HTMLImageElement | undefined,
    hide: (i: number) => (gone = i),
    /** The ring closed, with project i in front, at once. */
    snap: (i: number) => {
      come = 1;
      view = i;
    },
  };
}
