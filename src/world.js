// 草原の試合場。背景の光と影は Blender で計算済みの絵（assets/*.webp）なので、端末は貼るだけで済む
import * as THREE from 'three';

export const SUN = new THREE.Vector3(0.50, 0.62, 0.60).normalize();
const GAIN = 2; // 絵には半分の明るさで入っている
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const MODS = ['tentA', 'tentB', 'tentC', 'standL', 'standR', 'barrier', 'fence', 'bannerA', 'bannerB'];
export const TEXTURES = ['sky', 'env', 'sky_sea', 'env_sea', 'sky_rain', 'env_rain', 'people', 'grass', 'dirt', ...MODS];
const T = {}; let bin;
// 試合場ごとの光。tint は計算済みの絵に掛ける色
const VENUES = {
  meadow: { sky: 'sky', env: 'env', envI: 0.8, fog: ['#c3d5e2', 70, 900], hemi: ['#b9d2f2', '#6d6c3c', 2.0], sun: ['#ffeccd', 4.0, SUN], tint: [1, 1, 1], ground: [1, 1, 1], shade: 0.8, edge: -700, rain: 0, dust: 1 },
  sea: { sky: 'sky_sea', env: 'env_sea', envI: 1.0, fog: ['#c79a8c', 60, 800], hemi: ['#d6c4d4', '#7a6450', 2.8], sun: ['#ffb27a', 2.9, new THREE.Vector3(-0.72, 0.42, 0.35).normalize()], tint: [0.9, 0.7, 0.6], ground: [1.0, 0.86, 0.78], shade: 0.45, edge: -98, rain: 0, dust: 1 },
  rain: { sky: 'sky_rain', env: 'env_rain', envI: 1.0, fog: ['#56645f', 60, 900], hemi: ['#c4d2de', '#4f544a', 2.5], sun: ['#dfe8f0', 0.7, new THREE.Vector3(0.2, 0.95, 0.25).normalize()], tint: [0.48, 0.52, 0.56], ground: [0.52, 0.55, 0.6], shade: 0.35, edge: -700, rain: 1, dust: 0 },
};
export async function loadWorld(progress) {
  let done = 0; const step = () => progress(++done / (TEXTURES.length + 1));
  const get = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`); return r; };
  await Promise.all([get('assets/world.bin').then((r) => r.arrayBuffer()).then((b) => { bin = b; step(); }),
    ...TEXTURES.map(async (n) => {
      const im = new Image(); im.src = `assets/${n}.webp`; await im.decode();
      const t = T[n] = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; step();
    })]);
}

export function buildWorld(scene, renderer, Q) {
  const aniso = Math.min(Q.aniso, renderer.capabilities.getMaxAnisotropy());
  scene.fog = new THREE.Fog('#c3d5e2', 70, 900);
  const pm = new THREE.PMREMGenerator(renderer), envs = {}, tinted = [], shades = [];
  for (const v of Object.values(VENUES)) { T[v.env].mapping = THREE.EquirectangularReflectionMapping; envs[v.env] = pm.fromEquirectangular(T[v.env]).texture; } pm.dispose();
  const hemi = new THREE.HemisphereLight('#b9d2f2', '#6d6c3c', 2.0); scene.add(hemi); let skyMat, dir = SUN;
  const sun = new THREE.DirectionalLight('#ffeccd', 4.0);
  if (Q.shadow) {
    sun.castShadow = true; sun.shadow.mapSize.set(Q.shadow, Q.shadow); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
    const c = sun.shadow.camera; c.left = c.bottom = -5.2; c.right = c.top = 5.2; c.near = 1; c.far = 40;
  }
  scene.add(sun, sun.target);

  // 空・森・丘・城
  {
    const W = 48, E = [-4, -2, 0, 2, 5, 10, 16, 24, 36, 50, 66, 80, 90], p = [], u = [], ix = [], R = 1500;
    E.forEach((e, r) => { for (let i = 0; i <= W; i++) { const a = (i / W - 0.5) * 2 * Math.PI, c = Math.cos(e * Math.PI / 180); p.push(R * c * Math.sin(a), R * Math.sin(e * Math.PI / 180), -R * c * Math.cos(a)); u.push(i / W, (e + 4) / 94); if (r && i) { const k = r * (W + 1) + i; ix.push(k, k - 1, k - W - 2, k, k - W - 2, k - W - 1); } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix);
    for (const v of Object.values(VENUES)) { const s = T[v.sky]; s.wrapS = THREE.RepeatWrapping; s.minFilter = THREE.LinearFilter; s.generateMipmaps = false; }
    const m = new THREE.Mesh(g, skyMat = new THREE.MeshBasicMaterial({ map: T.sky, color: new THREE.Color(GAIN, GAIN, GAIN), side: THREE.DoubleSide, fog: false, depthWrite: false }));
    m.frustumCulled = false; m.renderOrder = -10; m.onBeforeRender = (r, s, c) => { m.position.set(c.position.x, 2.1, c.position.z); m.updateMatrixWorld(); m.modelViewMatrix.multiplyMatrices(c.matrixWorldInverse, m.matrixWorld); };
    scene.add(m);
  }
  // 芝と走路。細かい絵の上に大きなむらを重ね、繰り返しを目立たせない
  for (const n of ['grass', 'dirt']) { T[n].wrapS = T[n].wrapT = THREE.RepeatWrapping; T[n].anisotropy = aniso; }
  const ground = (tex, w, l, dirt) => {
    const g = new THREE.PlaneGeometry(w, l); g.rotateX(-Math.PI / 2);
    const m = new THREE.MeshLambertMaterial({ map: tex, transparent: !!dirt, depthWrite: false }); // 重ねて塗るだけ。奥行きを競わせると走路が消えることがある
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvG = position.xz; vMapUv = position.xz / 3.0;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <map_fragment>', `
        vec3 g1 = texture2D(map, vMapUv).rgb, g2 = texture2D(map, vMapUv.yx * 0.137 + 0.3).rgb, g3 = texture2D(map, vMapUv * 0.031).rgb;
        float far = smoothstep(12.0, 60.0, vFogDepth);
        vec3 big = g2 / ${dirt ? 'vec3(.30,.22,.14)' : 'vec3(.075,.105,.032)'};
        diffuseColor.rgb = diffuse * g1 * mix(vec3(1.0), clamp(big, .5, 1.7), ${dirt ? '.35' : '.45'});
        ${dirt ? `float ed = abs(abs(vG.x) - 1.3) + (g2.g * 2.2 + g3.g * 1.4 + g1.g * 1.2 - .95) * .75; diffuseColor.a = 1.0 - smoothstep(.95, 1.25, ed);`
          : `diffuseColor.rgb = mix(diffuseColor.rgb * vec3(1.25,1.2,1.05), diffuseColor.rgb * vec3(1.75,1.5,1.1), far);`}`);
    };
    const o = new THREE.Mesh(g, m); o.receiveShadow = true; scene.add(o); return o;
  };
  const field = ground(T.grass, 1400, 1400); field.renderOrder = -5; const lane = ground(T.dirt, 6.4, 170, true); lane.position.y = 0.012; lane.renderOrder = 1;

  // 焼き込み済みの物を並べる
  const J = new DataView(bin).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, J))), base = 4 + J;
  const spots = Object.fromEntries(MODS.map((n) => [n, []]));
  for (let z = -66; z <= 66; z += 4) spots.barrier.push([0, z]);
  for (const s of [-1, 1]) {
    for (let z = -73.5; z <= 73.5; z += 3) spots.fence.push([s * 6.3, z]);
    for (let z = -20; z <= 20; z += 8) spots[s < 0 ? 'standL' : 'standR'].push([s * 8.6, z]);
    for (let i = 0; i < 12; i++) spots[(i + (s > 0)) % 2 ? 'bannerA' : 'bannerB'].push([s * 7.4, -66 + i * 12]);
    for (let i = 0; i < 10; i++) { const z = -76 + i * 17 + rnd() * 5, by = Math.abs(z) < 27; spots[MODS[(i + (s > 0 ? 1 : 0)) % 3]].push([s * ((by ? 18 : 13) + rnd() * 6), z]); }
  }
  const m4 = new THREE.Matrix4();
  for (const n of MODS) {
    const I = info[n], g = new THREE.BufferGeometry(), P = new Int16Array(bin, base + I.p, I.n * 3), U = new Uint16Array(bin, base + I.u, I.n * 2);
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(P, (v) => v / 1000), 3)); g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(U, (v, i) => (i % 2 ? v / 4095 : v / 4095)), 2)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, base + I.i, I.m), 1));
    T[n].anisotropy = Math.min(4, aniso);
    const mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: T[n], color: new THREE.Color(GAIN, GAIN, GAIN), side: THREE.DoubleSide }), spots[n].length);
    // 地面に落ちる影
    const [qx, qz] = I.q, sg = new THREE.PlaneGeometry(qx * 2, qz * 2); sg.rotateX(-Math.PI / 2);
    const px = new Uint8Array(bin, base + I.g, 128 * 128), rgba = new Uint8Array(128 * 128 * 4); for (let r = 0; r < 128; r++) for (let c = 0; c < 128; c++) rgba[((127 - r) * 128 + c) * 4 + 3] = px[(127 - r) * 128 + c];
    const st = new THREE.DataTexture(rgba, 128, 128); st.magFilter = st.minFilter = THREE.LinearFilter; st.needsUpdate = true;
    const su = sg.attributes.uv; for (let i = 0; i < 4; i++) su.setY(i, sg.attributes.position.getZ(i) > 0 ? 0 : 1);
    const sh = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ map: st, color: '#0b1206', transparent: true, depthWrite: false, opacity: 0.8 }), spots[n].length); sh.renderOrder = 2;
    tinted.push(mesh.material); shades.push(sh.material);
    spots[n].forEach(([x, z], i) => { mesh.setMatrixAt(i, m4.makeTranslation(x, 0, z)); sh.setMatrixAt(i, m4.makeTranslation(x, 0.02, z)); });
    mesh.frustumCulled = sh.frustumCulled = false; scene.add(mesh, sh);
  }

  // 観客：3方向から描いた絵を、見る向きに合わせて切り替える
  const seats = [];
  for (let i = 0; i < Q.crowd; i++) {
    const s = i % 2 ? 1 : -1, r = i % 5; let x, y, z;
    if (r < 4) { const row = r % 3; x = s * (8.85 + row * 1.1 + rnd() * 0.3); y = 0.5 + row * 0.5; z = -23.4 + 46.8 * ((Math.floor(i / 2) * 0.618) % 1); } else { x = s * (7.05 + rnd() * 0.35); y = 0; z = (rnd() < 0.5 ? -1 : 1) * (25.5 + rnd() * 34); }
    seats.push([x, y, z, Math.floor(rnd() * 12), rnd() * 6.28, -s]);
  }
  const pg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(0.84, 2.1).translate(0, 0.98, 0)); pg.instanceCount = seats.length;
  pg.setAttribute('seat', new THREE.InstancedBufferAttribute(new Float32Array(seats.flatMap((s) => s.slice(0, 4))), 4)); pg.setAttribute('ex', new THREE.InstancedBufferAttribute(new Float32Array(seats.flatMap((s) => [s[4], s[5]])), 2));
  T.people.anisotropy = 2;
  const pm2 = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, tint: { value: new THREE.Vector3(1, 1, 1) }, time: { value: 0 }, cheer: { value: 0 } }]), fog: true, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 seat; attribute vec2 ex; uniform float time, cheer; varying vec2 vU; varying float vS;
      #include <fog_pars_vertex>
      void main() { vec2 d = normalize(cameraPosition.xz - seat.xz); vec3 r = vec3(d.y, 0., -d.x);
        float a = atan(d.x * 0. - d.y * ex.y, d.x * ex.y); a *= 1.; // 顔の向き(±x)と見る向きの差
        float row = a > .5 ? 1. : a < -.5 ? 2. : 0.;
        vU = vec2((seat.w + uv.x) / 12., 1. - (row + 1. - uv.y) / 3.); vS = .86 + .28 * fract(ex.x * 7.);
        vec3 p = seat.xyz + r * position.x + vec3(0., position.y + abs(sin(time * 6. + ex.x)) * .22 * cheer + sin(time * 1.3 + ex.x) * .008, 0.);
        vec4 mvPosition = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 tint; varying vec2 vU; varying float vS;
      #include <common>
      #include <fog_pars_fragment>
      void main() { vec4 c = texture2D(map, vU); if (c.a < .5) discard; gl_FragColor = vec4(c.rgb * ${GAIN.toFixed(1)} * vS * tint, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  pm2.uniforms.map.value = T.people;
  const crowd = new THREE.Mesh(pg, pm2); crowd.frustumCulled = false; scene.add(crowd);

  // 雨：カメラのまわりだけに降らせる
  const rg = new THREE.BufferGeometry(), rp = [], rk = [];
  for (let i = 0; i < Q.rain; i++) { const x = rnd() * 14, y = rnd() * 9, z = rnd() * 18; rp.push(x, y, z, x, y, z); rk.push(0, 1); }
  rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setAttribute('k', new THREE.Float32BufferAttribute(rk, 1));
  const rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: { value: 0 } },
    vertexShader: 'attribute float k; uniform float time; varying float a; void main() { vec3 o = cameraPosition - vec3(7., 3.5, 14.); vec3 p = position + vec3(time * 1.2, -time * 11., 0.); p = o + mod(p - o, vec3(14., 9., 18.)); p += vec3(-.045, .42, 0.) * k; a = .34 * (1. - k * .8); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }',
    fragmentShader: 'varying float a; void main() { gl_FragColor = vec4(.86, .91, .96, a); }' }));
  rain.frustumCulled = false; rain.visible = false; rain.renderOrder = 6; scene.add(rain);

  let tufts = null;
  // 柵ぎわの草むら
  if (Q.tufts) {
    const p = [], c = [], n = [], ix = [];
    for (let k = 0; k < 9; k++) { const a = k * 2.4, r = 0.02 + rnd() * 0.07, h = 0.09 + rnd() * 0.15, x = Math.cos(a) * r, z = Math.sin(a) * r, l = 0.03 + rnd() * 0.08, o = p.length / 3, wx = -Math.sin(a) * 0.006, wz = Math.cos(a) * 0.006; p.push(x - wx, 0, z - wz, x + wx, 0, z + wz, x + Math.cos(a) * l * 0.4 + wx * 0.7, h * 0.65, z + Math.sin(a) * l * 0.4 + wz * 0.7, x + Math.cos(a) * l * 0.4 - wx * 0.7, h * 0.65, z + Math.sin(a) * l * 0.4 - wz * 0.7, x + Math.cos(a) * l, h, z + Math.sin(a) * l); for (const q of [0.45, 0.45, 0.95, 0.95, 1.35]) { c.push(q, q, q); n.push(0, 1, 0); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3, o + 3, o + 2, o + 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix);
    const t = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), Q.tufts), col = new THREE.Color();
    for (let i = 0; i < Q.tufts; i++) { const s = i % 2 ? 1 : -1, e = rnd(), x = e < 0.62 ? 2.75 + rnd() * rnd() * 3.4 : e < 0.8 ? rnd() * 0.16 : 6.1 + rnd() * 0.5; t.setMatrixAt(i, m4.compose(new THREE.Vector3(s * x, 0, (rnd() - 0.5) * (i % 3 ? 44 : 130)), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6.28), new THREE.Vector3(1, 1, 1).multiplyScalar(0.7 + rnd() * 0.9))); t.setColorAt(i, col.setRGB(0.15 + rnd() * 0.12, 0.23 + rnd() * 0.08, 0.055)); }
    t.frustumCulled = false; scene.add(t); tufts = t;
  }
  return {
    update(time, cheer) { pm2.uniforms.time.value = time; pm2.uniforms.cheer.value = cheer; rain.material.uniforms.time.value = time; },
    // 試合場を替える
    venue(name) {
      const v = VENUES[name]; if (this.now === name) return v;
      if (this.now) T[VENUES[this.now].sky].dispose(); // 使わない空は画像メモリから外す
      this.now = name; skyMat.map = T[v.sky]; scene.environment = envs[v.env]; scene.environmentIntensity = GAIN * v.envI;
      scene.fog.color.set(v.fog[0]); scene.fog.near = v.fog[1]; scene.fog.far = v.fog[2];
      hemi.color.set(v.hemi[0]); hemi.groundColor.set(v.hemi[1]); hemi.intensity = v.hemi[2]; sun.color.set(v.sun[0]); sun.intensity = v.sun[1]; dir = v.sun[2];
      for (const m of tinted) m.color.setRGB(...v.tint).multiplyScalar(GAIN); for (const m of shades) m.opacity = v.shade; pm2.uniforms.tint.value.set(...v.tint);
      for (const g of [field, lane]) g.material.color.setRGB(...v.ground); field.position.z = v.edge + 700; rain.visible = !!v.rain;
      return v;
    },
    // 弱い端末では、影と草を省く
    lighten() { sun.castShadow = false; if (tufts) tufts.visible = false; },
    // 太陽の影は、いま見せたい場所のまわりだけ計算する
    focus(x, z) { sun.target.position.set(x, 0.8, z); sun.position.copy(dir).multiplyScalar(18).add(sun.target.position); },
    sun,
  };
}
