// The desk around the toys: wood, props, light and a soft-focus background.
// Units are millimetres, Z is up.
import * as T from './lib/three.min.js';

// X is right, Y is back.
const at = (right, back, z = 0) => new T.Vector3(right, back, z);

export const mat = (color, roughness = 0.6, extra = {}) =>
  new T.MeshStandardMaterial({ color, roughness, ...extra });

export function add(parent, geometry, material, position = [0, 0, 0], shadow = true) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export const box = (x, y, z, r = 0.5) => new T.RoundedBoxGeometry(x, y, z, 3, Math.min(r, x / 2, y / 2, z / 2));
export const upright = (geometry) => geometry.rotateX(Math.PI / 2); // from Y up to Z up

export function canvas(w, h, paint) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  paint(c.getContext('2d'), w, h);
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// ---------- Wood ----------

function woodTexture() {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  return canvas(1024, 1024, (c, w, h) => {
    const plank = h / 4;
    for (let p = 0; p < 4; p++) {
      const light = 57 + random() * 7;
      c.fillStyle = `hsl(${27 + random() * 4} 42% ${light}%)`;
      c.fillRect(0, p * plank, w, plank);
      c.save();
      c.beginPath();
      c.rect(0, p * plank, w, plank);
      c.clip();
      for (let i = 0; i < 230; i++) { // grain
        const y = (p + random()) * plank;
        const wave = 1 + Math.floor(random() * 2), size = random() * 5, phase = random() * 6.28;
        c.strokeStyle = random() < 0.7
          ? `hsl(24 45% ${28 + random() * 14}% / ${0.05 + random() * 0.16})`
          : `hsl(34 60% 78% / ${0.08 + random() * 0.12})`;
        c.lineWidth = 0.6 + random() * 2.4;
        c.beginPath();
        for (let x = 0; x <= w; x += 32) {
          const dy = Math.sin((x / w) * 6.283 * wave + phase) * size;
          if (x) c.lineTo(x, y + dy); else c.moveTo(x, y + dy);
        }
        c.stroke();
      }
      c.restore();
      c.fillStyle = 'hsl(22 40% 22% / .55)';
      c.fillRect(0, p * plank, w, 2);
    }
  });
}

// ---------- Props ----------

function mug() {
  const g = new T.Group();
  const glaze = new T.MeshPhysicalMaterial({ color: '#e39a96', roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const profile = [[0, 0], [32, 0], [36, 3], [38, 10], [38.5, 88], [37.5, 91], [35.5, 90], [35, 12], [0, 8]];
  add(g, upright(new T.LatheGeometry(profile.map((p) => new T.Vector2(...p)), 72)), glaze).material.side = T.DoubleSide;
  add(g, upright(new T.CylinderGeometry(35.2, 35.2, 1, 48)), mat('#4a2a1a', 0.15), [0, 0, 80]);
  const handle = new T.CatmullRomCurve3([[36, 74], [54, 76], [64, 60], [60, 36], [37, 24]].map(([x, z]) => new T.Vector3(x, 0, z)));
  add(g, new T.TubeGeometry(handle, 48, 5.2, 16), glaze);
  // A small heart, wrapped onto the front
  const heart = canvas(256, 256, (c) => {
    c.fillStyle = '#fff6ee';
    c.beginPath();
    c.moveTo(128, 232);
    c.bezierCurveTo(-60, 100, 50, -30, 128, 66);
    c.bezierCurveTo(206, -30, 316, 100, 128, 232);
    c.fill();
  });
  const width = 0.72; // radians
  const patch = upright(new T.CylinderGeometry(38.9, 38.9, 28, 24, 1, true, -width / 2, width));
  add(g, patch, mat('#ffffff', 0.35, { map: heart, transparent: true }), [0, 0, 50], false);
  return g;
}

function books() {
  const g = new T.Group();
  const paper = mat('#f4ead6', 0.9);
  [['#3f7d78', 150, 104, 20, 0.05], ['#e0a83c', 138, 98, 17, -0.08], ['#c2584a', 120, 88, 15, 0.12]]
    .reduce((z, [color, w, d, h, turn]) => {
      const book = new T.Group();
      const cover = mat(color, 0.65);
      add(book, box(w - 5, d - 4, h - 4), paper, [1, 1, h / 2]);
      add(book, box(w, d, 2, 0.8), cover, [0, 0, 1]);
      add(book, box(w, d, 2, 0.8), cover, [0, 0, h - 1]);
      add(book, box(w, 2.4, h, 1), cover, [0, -d / 2 + 1, h / 2]);
      add(book, box(w * 0.4, 0.6, 2, 0.2), mat('#fff3da', 0.5), [0, -d / 2 - 0.3, h / 2], false);
      book.position.z = z;
      book.rotation.z = turn;
      g.add(book);
      return z + h;
    }, 0);
  return g;
}

function plant() {
  const g = new T.Group();
  const pot = [[0, 0], [27, 0], [35, 48], [38, 48], [38, 56], [34, 56], [33, 50], [0, 50]];
  add(g, upright(new T.LatheGeometry(pot.map((p) => new T.Vector2(...p)), 48)), mat('#f1ece2', 0.5, { side: T.DoubleSide }));
  add(g, upright(new T.CylinderGeometry(33, 33, 2, 32)), mat('#4b3527', 1), [0, 0, 50]);
  const leaf = new T.SphereGeometry(1, 20, 14);
  const greens = [mat('#4f8a52', 0.55), mat('#6aa564', 0.55), mat('#8dbb76', 0.55)];
  for (let ring = 0; ring < 3; ring++) {
    const count = 11 - ring * 2;
    for (let i = 0; i < count; i++) {
      const turn = new T.Group();
      turn.rotation.z = (i / count) * 6.283 + ring * 0.4;
      const m = add(turn, leaf, greens[ring], [26 - ring * 8, 0, 66 + ring * 15]);
      m.scale.set(9, 6, 32 - ring * 3);
      m.rotation.y = 0.95 - ring * 0.32;
      g.add(turn);
    }
  }
  return g;
}

function house(color, w, h, windows) {
  const g = new T.Group();
  const front = new T.Shape();
  front.moveTo(-w / 2, 0); front.lineTo(w / 2, 0); front.lineTo(w / 2, h * 0.68);
  front.lineTo(0, h); front.lineTo(-w / 2, h * 0.68);
  const body = new T.ExtrudeGeometry(front, { depth: 24, bevelEnabled: true, bevelSize: 0.8, bevelThickness: 0.8 });
  add(g, body.rotateX(Math.PI / 2), mat(color, 0.8), [0, 12, 0]);
  const glow = new T.MeshBasicMaterial({ color: new T.Color('#ffc66b').multiplyScalar(2.6) });
  for (const [x, z] of windows) add(g, box(7, 1, 10, 0.4), glow, [x, -13.2, z], false);
  return g;
}

function fairyLights() {
  const g = new T.Group();
  const bulb = new T.SphereGeometry(3.2, 12, 10);
  const glow = new T.MeshBasicMaterial({ color: new T.Color('#ffbe5c').multiplyScalar(9) });
  const points = [];
  for (let i = 0; i <= 44; i++) {
    const s = i / 44;
    const z = 128 - 40 * Math.sin(s * Math.PI * 3) ** 2 + 6 * Math.sin(i * 2.3);
    points.push(at(-420 + s * 840, 460, z));
    if (i % 2) add(g, bulb, glow, points[i].toArray(), false);
  }
  add(g, new T.TubeGeometry(new T.CatmullRomCurve3(points), 160, 0.8, 6), mat('#4d6b4f', 0.8), [0, 0, 0], false);
  return g;
}

function paperClip() {
  const path = [[0, -8], [0, 9], [2.8, 12.5], [5.6, 9], [5.6, -10], [3.4, -13.5], [1.2, -10.5], [1.2, 5]]
    .map(([x, y]) => new T.Vector3(x, y, 0.6));
  return new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path), 120, 0.55, 10), mat('#d9dde0', 0.25, { metalness: 0.9 }));
}

// ---------- The small screen ----------

function screen() {
  const g = new T.Group();
  const c = Object.assign(document.createElement('canvas'), { width: 960, height: 540 });
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  add(g, box(92, 6, 55, 2.4), mat('#f6f3ec', 0.4));
  const face = new T.Mesh(new T.PlaneGeometry(85, 47.8), new T.MeshBasicMaterial({ map: texture, color: new T.Color(1.7, 1.7, 1.7) }));
  face.rotation.x = Math.PI / 2;
  face.position.y = -3.1;
  g.add(face);
  add(g, box(40, 26, 3, 1.2), mat('#f6f3ec', 0.4), [0, 8, -28]);
  g.rotation.set(-0.16, 0, -0.2, 'ZXY');
  g.position.copy(at(118, 128, 58));
  return { group: g, canvas: c, refresh: () => { texture.needsUpdate = true; } };
}

// ---------- Background, light and lens ----------

function backdrop() {
  const texture = canvas(1024, 512, (c, w, h) => {
    c.fillStyle = '#cfdcd6';
    c.fillRect(0, 0, w, h);
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#bcd9ee'); sky.addColorStop(0.7, '#f3efe4'); sky.addColorStop(1, '#fdf3df');
    c.fillStyle = '#fbfaf6';
    c.fillRect(330, 0, 560, h * 0.86);
    c.fillStyle = sky;
    for (const x of [348, 535, 722]) for (const y of [0, 236]) c.fillRect(x, y, 170, y ? 186 : 218);
    c.fillStyle = 'rgba(120,160,120,.35)';
    for (let i = 0; i < 26; i++) { c.beginPath(); c.arc(350 + ((i * 97) % 540), 400 + ((i * 31) % 40), 20 + (i % 4) * 9, 0, 7); c.fill(); }
    c.fillStyle = '#fbfaf6';
    for (const x of [518, 705]) c.fillRect(x, 0, 17, h * 0.86);
    c.fillRect(310, h * 0.82, 600, 26);
  });
  const wall = new T.Mesh(new T.PlaneGeometry(2200, 1100), new T.MeshBasicMaterial({ map: texture, color: new T.Color(1.35, 1.32, 1.25) }));
  wall.position.copy(at(0, 760, 300));
  wall.rotation.set(Math.PI / 2, 0, 0, 'ZXY');
  return wall;
}

function sunlight(scene) {
  const sun = new T.DirectionalLight('#ffe2b8', 4.2);
  sun.position.copy(at(-230, -30, 270));
  sun.target.position.copy(at(0, 0, 10));
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -260, right: 260, top: 260, bottom: -260, near: 5, far: 900 });
  sun.shadow.radius = 3;
  sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);
}

export function buildDesk(scene, renderer) {
  const room = new T.PMREMGenerator(renderer);
  scene.environment = room.fromScene(new T.RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  scene.background = new T.Color('#cfdcd6');

  const wood = woodTexture();
  wood.wrapS = wood.wrapT = T.RepeatWrapping;
  wood.repeat.set(3.2, 3.2);
  const desk = add(scene, new T.PlaneGeometry(1300, 1300), mat('#ffffff', 0.62, { map: wood }), at(0, -110, 0).toArray(), false);
  desk.rotation.z = 0.12;

  const place = (object, position, turn = 0) => {
    object.position.copy(position);
    object.rotation.z = turn;
    scene.add(object);
    return object;
  };
  place(mug(), at(-128, 178), -0.25).scale.setScalar(0.84);
  place(books(), at(190, 285), 0.1);
  place(plant(), at(-215, 270));
  place(house('#f3e6d2', 44, 74, [[-9, 16], [9, 16], [-9, 36], [9, 36]]), at(12, 350), 0.05);
  place(house('#7f98b5', 36, 58, [[-7, 14], [7, 14], [0, 32]]), at(58, 362), -0.08);
  place(house('#d98b6a', 38, 66, [[-8, 18], [8, 18], [0, 38]]), at(-30, 372), 0.12);
  place(paperClip(), at(-132, -62), 0.7);
  scene.add(fairyLights(), backdrop());
  sunlight(scene);

  add(scene, box(64, 40, 27, 2), mat('#3f7d78', 0.65), [120, 134, 13.5]).rotation.z = -0.2;
  const display = screen();
  scene.add(display.group);
  return display;
}

// Draws the scene with a soft background, like a camera lens focused on the toy.
export class Lens {
  constructor(renderer, camera) {
    Object.assign(this, { renderer, camera });
    this.target = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 });
    this.target.depthTexture = new T.DepthTexture(1, 1);
    this.material = new T.ShaderMaterial({
      uniforms: {
        image: { value: this.target.texture }, depth: { value: this.target.depthTexture },
        size: { value: new T.Vector2() }, near: { value: camera.near }, far: { value: camera.far },
        focus: { value: 300 },
      },
      vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        varying vec2 at;
        uniform sampler2D image, depth;
        uniform vec2 size;
        uniform float near, far, focus;
        float away(vec2 p) {
          float z = texture2D(depth, p).x * 2.0 - 1.0;
          return 2.0 * near * far / (far + near - z * (far - near));
        }
        float blur(float d) { return smoothstep(focus, focus * 2.4, d); }
        void main() {
          float here = blur(away(at));
          float radius = here * size.y * 0.021;
          vec3 sum = texture2D(image, at).rgb;
          float total = 1.0;
          if (radius > 0.6) {
            for (int i = 1; i <= 56; i++) {
              float r = sqrt(float(i) / 56.0), a = float(i) * 2.39996;
              vec2 p = at + vec2(cos(a), sin(a)) * r * radius / size;
              float weight = smoothstep(0.0, 0.35, blur(away(p)) / max(here, 0.01));
              sum += min(texture2D(image, p).rgb, vec3(12.0)) * weight;
              total += weight;
            }
          }
          gl_FragColor = vec4(sum / total, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      depthTest: false, depthWrite: false,
    });
    this.scene = new T.Scene();
    this.scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), this.material));
    this.flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  resize() {
    const size = this.renderer.getDrawingBufferSize(this.material.uniforms.size.value);
    this.target.setSize(size.x, size.y);
  }

  render(scene, focus) {
    this.material.uniforms.focus.value = focus;
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.scene, this.flat);
  }
}
