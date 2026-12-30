// Points and lines of light on black: the look that all scenes share.
import * as T from './lib/three.min.js';

export const color = (hex) => new T.Color(hex);
export const ZERO = color('#2f8bff'), ONE = color('#ff3f7f'), ICE = color('#9ecbff'), VIOLET = color('#9a7bff'), AMBER = color('#ffa12e');
export const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
export const mix = (a, b, t) => a + (b - a) * t;
export const ramp = (t, a, b) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
export const follow = (value, goal, dt, speed) => value + (goal - value) * (1 - Math.exp(-dt * speed));

const FOV = 38;

// Soft round points. Away from the focus distance they get larger and fainter, like in a camera.
export const pointMaterial = new T.ShaderMaterial({
  transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending,
  uniforms: { focus: { value: 16 }, blur: { value: 0.5 }, px: { value: 1 } },
  vertexShader: `
    attribute vec3 tint; attribute float size; varying vec3 vTint;
    uniform float focus, blur, px;
    void main() {
      vec4 p = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * p;
      float d = -p.z, sharp = size * px / d, soft = blur * size * abs(d - focus) / focus * px / focus * 6.0;
      float r = max(sqrt(sharp * sharp + soft * soft), 1.4);
      gl_PointSize = min(r, 90.0);
      vTint = tint * max(sharp * sharp, 0.6) / (r * r) * step(0.2, d) * 1.6;
    }`,
  fragmentShader: `
    varying vec3 vTint;
    void main() {
      vec2 q = gl_PointCoord * 2.0 - 1.0;
      float a = exp(-dot(q, q) * 3.2) - 0.04;
      if (a <= 0.0) discard;
      gl_FragColor = vec4(vTint * a, 1.0);
    }`,
});

export class Cloud {
  constructor(parent, count) {
    this.count = count;
    const g = new T.BufferGeometry();
    const make = (name, n) => { const a = new T.BufferAttribute(new Float32Array(count * n), n); g.setAttribute(name, a); return a.array; };
    this.p = make('position', 3);
    this.c = make('tint', 3);
    this.s = make('size', 1);
    this.points = new T.Points(g, pointMaterial);
    this.points.frustumCulled = false;
    parent.add(this.points);
  }

  set(i, x, y, z, tint, power, size) {
    const { p, c, s } = this;
    p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z;
    c[i * 3] = tint.r * power; c[i * 3 + 1] = tint.g * power; c[i * 3 + 2] = tint.b * power;
    s[i] = size;
  }

  update() { for (const a of Object.values(this.points.geometry.attributes)) a.needsUpdate = true; }
}

const glow = { transparent: true, blending: T.AdditiveBlending, depthTest: false, depthWrite: false };
export const solid = (geometry, tint = ICE, extra = {}) => new T.Mesh(geometry, new T.MeshBasicMaterial({ ...glow, color: tint, ...extra }));
export const line = (points, tint, opacity = 0.5, Kind = T.Line) => new Kind(
  new T.BufferGeometry().setFromPoints(points.map((p) => new T.Vector3(...p))), new T.LineBasicMaterial({ ...glow, color: tint, opacity }));

export class Stage {
  constructor(canvas) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(FOV, 1, 0.1, 400);
    this.composer = new T.EffectComposer(this.renderer);
    this.composer.addPass(new T.RenderPass(this.scene, this.camera));
    this.composer.addPass(new T.UnrealBloomPass(new T.Vector2(1, 1), 0.38, 0.55, 0.12));
    this.composer.addPass(new T.OutputPass());
  }

  resize(w, h, ratio) {
    this.renderer.setPixelRatio(ratio);
    this.composer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    pointMaterial.uniforms.px.value = (h * ratio) / 2 / Math.tan((FOV * Math.PI) / 360);
  }

  render(focus, blur) {
    pointMaterial.uniforms.focus.value = focus;
    pointMaterial.uniforms.blur.value = blur;
    this.composer.render();
  }
}
