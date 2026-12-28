// Builds the robot that falls through the skills section: node scripts/robot.mjs
// Plain shapes hung on a skeleton whose joints have the names SkillsScene.tsx moves, already in its falling pose.
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((b) => ((this.result = b), this.onloadend()));
  }
};

const LOOK = {
  shell: { color: '#f3f4f6', roughness: 0.38 },
  dark: { color: '#191a1f', roughness: 0.62 },
  screen: { color: '#050608', roughness: 0.12 },
  lime: { color: '#c4f21d', roughness: 0.32 },
  glow: { color: '#d4ff3f', roughness: 0.5, emissive: '#d4ff3f', emissiveIntensity: 0.9 },
  steel: { color: '#aeb4bf', roughness: 0.28, metalness: 0.9 },
};

/* ── the skeleton: name, parent, where it hangs, how it is turned (degrees) ── */
const JOINTS = [
  ['hips', null, [0, 0, 0], [6, 0, -7]],
  ['spine', 'hips', [0, 0.26, 0], [-7, 0, 4]],
  ['chest', 'spine', [0, 0.3, 0], [-5, 6, 5]],
  ['neck', 'chest', [0, 0.52, 0], [5, 0, 2]],
  ['head', 'neck', [0, 0.14, 0.02], [-9, 10, 10]],
  ['clavicle.L', 'chest', [0.42, 0.34, 0], [0, 0, 22]],
  ['upperarm.L', 'clavicle.L', [0.2, 0, 0], [0, -14, 28]],
  ['forearm.L', 'upperarm.L', [0.62, 0, 0], [0, -22, 42]],
  ['hand.L', 'forearm.L', [0.6, 0, 0], [0, 0, 14]],
  ['clavicle.R', 'chest', [-0.42, 0.34, 0], [0, 0, -16]],
  ['upperarm.R', 'clavicle.R', [-0.2, 0, 0], [0, 26, -6]],
  ['forearm.R', 'upperarm.R', [-0.62, 0, 0], [0, 26, -66]],
  ['hand.R', 'forearm.R', [-0.6, 0, 0], [0, 0, -12]],
  ['thigh.L', 'hips', [0.25, -0.18, 0], [-62, 0, 16]],
  ['shin.L', 'thigh.L', [0, -0.66, 0], [84, 0, -4]],
  ['foot.L', 'shin.L', [0, -0.66, 0], [18, 0, 0]],
  ['thigh.R', 'hips', [-0.25, -0.18, 0], [-6, 0, -17]],
  ['shin.R', 'thigh.R', [0, -0.66, 0], [40, 0, 6]],
  ['foot.R', 'shin.R', [0, -0.66, 0], [30, 0, 0]],
];

const root = new THREE.Group();
const bones = {};
for (const [name, parent, at, turn] of JOINTS) {
  const b = new THREE.Bone();
  b.name = name;
  b.position.set(...at);
  b.rotation.set(...turn.map(THREE.MathUtils.degToRad));
  (parent ? bones[parent] : root).add(b);
  bones[name] = b;
}
root.updateMatrixWorld(true);
const order = JOINTS.map(([n]) => n);

/* ── the shapes ── */
const parts = Object.fromEntries(Object.keys(LOOK).map((k) => [k, []]));
const put = (look, joint, geo, at = [0, 0, 0], turn = [0, 0, 0]) => {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn.map(THREE.MathUtils.degToRad))), new THREE.Vector3(1, 1, 1)));
  g.applyMatrix4(bones[joint].matrixWorld);
  const n = g.attributes.position.count;
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4).map((_, i) => (i % 4 ? 0 : order.indexOf(joint))), 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 ? 0 : 1)), 4));
  parts[look].push(g);
};
const box = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, r);
const pill = (r, l) => new THREE.CapsuleGeometry(r, l, 5, 18);
const ball = (r) => new THREE.SphereGeometry(r, 20, 14);
const rod = (a, b, h) => new THREE.CylinderGeometry(a, b, h, 24);
const ring = (R, r) => new THREE.TorusGeometry(R, r, 7, 26);

// head: a screen for a face, and glasses on it
put('shell', 'head', box(1.12, 0.86, 0.8, 0.24), [0, 0.42, 0]);
put('screen', 'head', box(0.92, 0.62, 0.12, 0.058), [0, 0.42, 0.37]);
for (const s of [-1, 1]) {
  put('glow', 'head', pill(0.052, 0.1), [s * 0.2, 0.45, 0.425]);
  put('steel', 'head', ring(0.165, 0.017), [s * 0.2, 0.45, 0.46]);
  put('dark', 'head', rod(0.17, 0.17, 0.1), [s * 0.58, 0.42, 0], [0, 0, 90]);
  put('lime', 'head', rod(0.09, 0.09, 0.05), [s * 0.64, 0.42, 0], [0, 0, 90]);
}
put('steel', 'head', new THREE.TorusGeometry(0.05, 0.015, 10, 20, Math.PI), [0, 0.45, 0.46]);
put('glow', 'head', new THREE.TorusGeometry(0.09, 0.016, 10, 24, Math.PI), [0, 0.29, 0.435], [0, 0, 180]);
put('steel', 'head', rod(0.018, 0.018, 0.24), [0.2, 0.95, 0]);
put('lime', 'head', ball(0.07), [0.2, 1.1, 0]);
put('dark', 'neck', rod(0.15, 0.17, 0.2), [0, 0.05, 0]);

// body
put('dark', 'chest', box(1.02, 0.78, 0.66, 0.2), [0, 0.12, 0]);
put('shell', 'chest', box(0.66, 0.44, 0.1, 0.048), [0, 0.15, 0.31]);
put('lime', 'chest', rod(0.075, 0.075, 0.04), [0.19, 0.24, 0.36], [90, 0, 0]);
for (let i = 0; i < 3; i++) put('dark', 'chest', box(0.26, 0.032, 0.03, 0.014), [-0.13, 0.27 - i * 0.075, 0.362]);
put('dark', 'chest', box(0.5, 0.08, 0.03, 0.014), [0, 0.02, 0.36]);
put('shell', 'chest', box(0.62, 0.56, 0.2, 0.09), [0, 0.14, -0.37]);
for (let i = 0; i < 4; i++) put('steel', 'spine', ring(0.27, 0.05), [0, -0.12 + i * 0.1, 0], [90, 0, 0]);
put('dark', 'spine', rod(0.27, 0.27, 0.5), [0, 0.04, 0]);
put('shell', 'hips', box(0.78, 0.34, 0.54, 0.15), [0, -0.02, 0]);

// arms and legs: ribbed hose above, shell below
const hose = (joint, length, r, along) => {
  const down = along === 'y';
  const side = Math.sign(along === 'y' ? -1 : along);
  const turn = down ? [0, 0, 0] : [0, 0, 90];
  const at = (d) => (down ? [0, -d, 0] : [side * d, 0, 0]);
  put('dark', joint, pill(r * 0.86, length - r), at(length / 2), turn);
  for (let i = 1; i < 6; i++) put('dark', joint, ring(r * 0.86, r * 0.2), at((length * i) / 6), down ? [90, 0, 0] : [0, 90, 0]);
};
for (const [S, s] of [['L', 1], ['R', -1]]) {
  put('shell', `upperarm.${S}`, ball(0.2));
  hose(`upperarm.${S}`, 0.62, 0.135, s);
  put('steel', `forearm.${S}`, ball(0.14));
  put('shell', `forearm.${S}`, pill(0.165, 0.24), [s * 0.31, 0, 0], [0, 0, 90]);
  put('lime', `forearm.${S}`, ring(0.155, 0.03), [s * 0.5, 0, 0], [0, 90, 0]);
  put('dark', `hand.${S}`, box(0.2, 0.24, 0.14, 0.065), [s * 0.11, 0, 0]);
  for (const f of [-1, 0, 1]) put('dark', `hand.${S}`, pill(0.042, 0.13), [s * 0.28, f * 0.085, 0], [0, 0, 90 + f * 14 * s]);
  put('dark', `hand.${S}`, pill(0.042, 0.1), [s * 0.12, -0.02, 0.12], [40, 0, 90 - 40 * s]);

  put('shell', `thigh.${S}`, ball(0.2));
  hose(`thigh.${S}`, 0.66, 0.16, 'y');
  put('steel', `shin.${S}`, ball(0.165));
  put('shell', `shin.${S}`, pill(0.2, 0.24), [0, -0.36, 0]);
  put('dark', `foot.${S}`, rod(0.15, 0.17, 0.16), [0, -0.0, 0]);
  put('lime', `foot.${S}`, box(0.38, 0.3, 0.52, 0.13), [0, -0.12, 0.08]);
  put('lime', `foot.${S}`, box(0.4, 0.22, 0.4, 0.105), [0, -0.17, 0.26]);
  put('shell', `foot.${S}`, box(0.44, 0.1, 0.74, 0.045), [0, -0.29, 0.12]);
}

const skeleton = new THREE.Skeleton(order.map((n) => bones[n]));
for (const [look, geos] of Object.entries(parts)) {
  const mesh = new THREE.SkinnedMesh(mergeVertices(mergeGeometries(geos), 1e-3), new THREE.MeshStandardMaterial({ name: look, ...LOOK[look] }));
  mesh.name = look;
  root.add(mesh);
  mesh.bind(skeleton, new THREE.Matrix4());
}
const glb = await new GLTFExporter().parseAsync(root, { binary: true });
writeFileSync(new URL('../public/me/me.glb', import.meta.url), Buffer.from(glb));
console.log(`public/me/me.glb, ${Math.round(glb.byteLength / 1024)} KB`);
