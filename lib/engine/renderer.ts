/** WebGL wrapper around the print shader: four layer slots, a camera, one draw call. */
import { FRAGMENT, VERTEX } from './shader';
import type { InkLayer } from './ink';

export interface Cam {
  x: number;
  y: number;
  z: number;
}

interface Slot {
  layer: InkLayer;
  tA: WebGLTexture;
  tL: WebGLTexture;
}

const PAPER: [number, number, number] = [42 / 255, 40 / 255, 44 / 255];
const INK: [number, number, number] = [184 / 255, 187 / 255, 195 / 255];
const UNIFORMS = ['uBox0', 'uBox1', 'uBox2', 'uBox3', 'uProg', 'uRes', 'uDpr', 'uCam', 'uPaper', 'uInk'] as const;

export class Printer {
  readonly ok: boolean;
  maxTex = 4096;
  /** camera at scroll 0; vertical scroll is added on top */
  cam: Cam = { x: 0, y: 0, z: 1 };
  /** reveal progress per slot */
  prog: [number, number, number, number] = [0, 0, 0, 0];
  private gl: WebGLRenderingContext | null = null;
  private u = {} as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  private slots: (Slot | null)[] = [null, null, null, null];
  private empty: WebGLTexture | null = null;
  private dpr = 1;
  private queued = false;
  private w = 0;
  private h = 0;
  /** render-resolution steps; drops automatically on slow GPUs, remembered per browser */
  static readonly QUALITY = [1, 0.8, 0.65, 0.5];
  quality = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.ok = this.init();
    try {
      this.quality = Math.min(Printer.QUALITY.length - 1, Math.max(0, Number(localStorage.getItem('vasu-quality') ?? 0) || 0));
    } catch {}
  }

  private init(): boolean {
    const gl = this.canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false });
    if (!gl) return false;
    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      return s;
    };
    try {
      if ((gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) as number) < 8) return false;
      const prog = gl.createProgram()!;
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERTEX));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAGMENT));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'link');
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      for (const n of UNIFORMS) this.u[n] = gl.getUniformLocation(prog, n);
      ['uA0', 'uL0', 'uA1', 'uL1', 'uA2', 'uL2', 'uA3', 'uL3'].forEach((n, i) => gl.uniform1i(gl.getUniformLocation(prog, n), i));
      gl.uniform3f(this.u.uPaper, ...PAPER);
      gl.uniform3f(this.u.uInk, ...INK);
      this.maxTex = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE) as number, 16384);
      this.empty = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.empty);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      this.gl = gl;
      return true;
    } catch (e) {
      console.error(e);
      return false;
    }
  }

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2) * Printer.QUALITY[this.quality];
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
  }

  private upload(cv: HTMLCanvasElement, t?: WebGLTexture) {
    const gl = this.gl!;
    t = t ?? gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  /** step render resolution down one notch (returns false if already at the lowest) */
  lowerQuality() {
    if (this.quality >= Printer.QUALITY.length - 1) return false;
    this.quality++;
    try {
      localStorage.setItem('vasu-quality', String(this.quality));
    } catch {}
    this.resize(this.w, this.h);
    return true;
  }

  /** put a layer in a slot (or clear it); the old textures are freed */
  setLayer(i: number, layer: InkLayer | null) {
    const gl = this.gl;
    if (!gl) return;
    const old = this.slots[i];
    if (old) {
      gl.deleteTexture(old.tA);
      gl.deleteTexture(old.tL);
    }
    this.slots[i] = layer ? { layer, tA: this.upload(layer.A), tL: this.upload(layer.L) } : null;
  }

  /** re-upload a slot after its canvases changed (e.g. a photo finished loading) */
  refresh(layer: InkLayer) {
    const s = this.slots.find((x) => x?.layer === layer);
    if (s && this.gl) {
      this.upload(layer.A, s.tA);
      this.upload(layer.L, s.tL);
      this.requestRender();
    }
  }

  requestRender() {
    if (this.queued) return;
    this.queued = true;
    requestAnimationFrame(() => {
      this.queued = false;
      this.render();
    });
  }

  render() {
    const gl = this.gl;
    if (!gl) return;
    const u = this.u,
      c = this.cam;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    this.slots.forEach((s, i) => {
      gl.activeTexture(gl.TEXTURE0 + i * 2);
      gl.bindTexture(gl.TEXTURE_2D, s ? s.tA : this.empty);
      gl.activeTexture(gl.TEXTURE0 + i * 2 + 1);
      gl.bindTexture(gl.TEXTURE_2D, s ? s.tL : this.empty);
      const b = s ? s.layer.box : [0, 0, 1, 1];
      gl.uniform4f(u[`uBox${i}` as 'uBox0'], b[0], b[1], b[2], b[3]);
    });
    const p = this.prog.map((v, i) => (this.slots[i] ? v : 0));
    gl.uniform4f(u.uProg, p[0], p[1], p[2], p[3]);
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform1f(u.uDpr, this.dpr);
    const y = c.y + window.scrollY / c.z;
    gl.uniform3f(u.uCam, c.x, Math.round(y * c.z * this.dpr) / (c.z * this.dpr), c.z);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  destroy() {
    for (let i = 0; i < 4; i++) this.setLayer(i, null);
  }
}
