// One 3D stage with two views: the cut-away crop field, and the satellite map with 10 m columns.
// Everything that moves every frame runs on the GPU, so the page itself stays free.
window.Stage = (() => {
  const box = document.getElementById('stage'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const off = { set() {}, pour() {}, mode() {}, field() {}, layer() {}, photo() {}, onPick() {} };
  if (!window.THREE) return off;
  const T = THREE; let R; try { R = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch { return off; }
  const W = 9, D = 5.4, H = 3.4, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lin = c => new T.Color(c).convertSRGBToLinear();
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  let ratio = Math.min(devicePixelRatio, 1.5); R.setPixelRatio(ratio); R.outputEncoding = T.sRGBEncoding;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; box.prepend(R.domElement);
  const S = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .5, 90), F = new T.Group(), M = new T.Group(); S.add(F, M); S.fog = new T.Fog(lin('#d9edf3'), 200, 300);
  S.add(new T.HemisphereLight(0xeaf6ff, 0x9c7a50, .72)); const sun = new T.DirectionalLight(0xfff1d2, 1.25); sun.position.set(-7, 10, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 3; sun.shadow.bias = -.0012; Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 2, far: 26 }); S.add(sun);
  const std = (c, o = {}) => new T.MeshStandardMaterial({ roughness: .9, ...o, color: lin(c) });
  const U = { t: { value: 0 }, zero: { value: 0 }, grow: { value: .5 }, wilt: { value: 0 }, dry: { value: 0 }, tas: { value: 0 }, cob: { value: 0 }, h: { value: 1.5 }, flux: { value: .5 } };

  /* maize: one merged plant, drawn many times in a single call */
  const A = { p: [], n: [], c: [], a: [], i: [] };
  function part(verts, idx, col, info) { const o = A.p.length / 3, g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(verts, 3)); g.setIndex(idx); g.computeVertexNormals(); A.p.push(...verts); A.n.push(...g.attributes.normal.array); for (let k = 0; k < verts.length / 3; k++) { A.c.push(...col(k)); A.a.push(...info(k)); } A.i.push(...idx.map(x => x + o)); }
  const rgb = h => lin(h).toArray(), g1 = rgb('#23802f'), g2 = rgb('#57a83a'), rib = rgb('#97c866'), stem = rgb('#79ad48'), stemB = rgb('#8a9a4a'), gold = rgb('#e2b04c'), cobC = rgb('#f4b81f'), husk = rgb('#8fbf5a');
  { const v = [], ix = []; for (let j = 0; j <= 6; j++) for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283, r = .052 * (1 - j / 6 * .62); v.push(Math.cos(a) * r, j / 6 * 2.25, Math.sin(a) * r); if (j < 6) { const q = j * 6 + k, w = j * 6 + (k + 1) % 6; ix.push(q, q + 6, w, w, q + 6, w + 6); } } part(v, ix, k => k < 12 ? stemB : stem, () => [0, 0, 0, 0]); }
  for (let l = 0; l < 11; l++) {
    const y0 = .16 + l * .185, len = 1.18 * Math.sin((l + 2.2) / 13.2 * Math.PI) + .22, az = (l % 2) * Math.PI + (rnd() - .5) * .9, up = .75 + l * .035, v = [], ix = [], ca = Math.cos(az), sa = Math.sin(az);
    for (let j = 0; j <= 9; j++) { const t = j / 9, w = .085 * Math.pow(Math.sin(Math.min(1, t * .86 + .14) * Math.PI), .7), x = .03 + len * (t * .92 - t * t * .12), y = len * (up * t - 1.02 * t * t); for (let k = -1; k <= 1; k++) { const z = k * w, yy = y0 + y + Math.abs(k) * w * .45; v.push(x * ca - z * sa, yy, x * sa + z * ca); } if (j < 9) for (let k = 0; k < 2; k++) { const q = j * 3 + k; ix.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); } }
    part(v, ix, k => k % 3 === 1 ? rib : g1.map((x, i) => x + (g2[i] - x) * (Math.floor(k / 3) / 9 * .55 + l * .025)), k => [1, y0, Math.floor(k / 3) / 9, l]);
  }
  for (let q = 0; q < 9; q++) { const a = q * 2.4, s = q ? .32 : .06, L = q ? .36 : .5, x = Math.cos(a) * s * L, z = Math.sin(a) * s * L; part([-.012, 2.2, 0, .012, 2.2, 0, x + .02, 2.2 + L, z, x - .02, 2.2 + L * .97, z + .02], [0, 1, 2, 0, 2, 3], () => gold, () => [2, 2.2, 0, 0]); }
  { const v = [], ix = []; for (let j = 0; j <= 6; j++) for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283, t = j / 6, r = .078 * Math.pow(Math.sin(clamp(t * .92 + .08, 0, 1) * Math.PI), .5); v.push(.09 + t * .13 + Math.cos(a) * r, 1.02 + t * .42, Math.sin(a) * r); if (j < 6) { const q = j * 7 + k, w = j * 7 + (k + 1) % 7; ix.push(q, q + 7, w, w, q + 7, w + 7); } } part(v, ix, k => k > 20 ? cobC : husk, () => [3, 1.02, 0, 0]); }
  const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(A.p, 3)); pg.setAttribute('normal', new T.Float32BufferAttribute(A.n, 3)); pg.setAttribute('color', new T.Float32BufferAttribute(A.c, 3)); pg.setAttribute('aI', new T.Float32BufferAttribute(A.a, 4)); pg.setIndex(A.i);
  const bend = (m, time) => { m.onBeforeCompile = s => { Object.assign(s.uniforms, { uT: time, uG: U.grow, uW: U.wilt, uD: U.dry, uTa: U.tas, uC: U.cob }); s.vertexShader = 'attribute vec4 aI;uniform float uT,uG,uW,uD,uTa,uC;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position;float k=1.;
    if(aI.x>.5&&aI.x<1.5){k=clamp(uG*13.-aI.w,0.,1.);transformed.y-=uW*aI.z*aI.z*.95;transformed.xz*=1.-.45*uW*aI.z;}
    if(aI.x>1.5&&aI.x<2.5)k=uTa;if(aI.x>2.5)k=uC;
    vec3 pv=vec3(0.,aI.y,0.);transformed=pv+(transformed-pv)*max(k,.001);transformed*=.16+.84*uG;
    #ifdef USE_INSTANCING
    vec2 ip=instanceMatrix[3].xz;float gust=sin(uT*1.25+ip.x*.55+ip.y*.4)+.45*sin(uT*2.9+ip.x*1.7+ip.y);
    transformed.x+=gust*.022*transformed.y*transformed.y*step(.0001,uT);transformed.y+=sin(uT*3.1+ip.x*3.+aI.w)*.02*aI.z*step(.0001,uT);
    #endif`).replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_COLOR\nfloat dr=clamp(uD*1.35-aI.w*.03,0.,1.);vColor=mix(vColor,vec3(.56,.36,.11),dr*.88);\n#endif'); }; return m; };
  const rows = 6, per = 15, N = rows * per, plants = new T.InstancedMesh(pg, bend(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), U.t), N), o3 = new T.Object3D(), xs = [];
  plants.customDepthMaterial = bend(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }), U.zero); plants.castShadow = plants.receiveShadow = true; plants.frustumCulled = false;
  const rowZ = r => -D / 2 + .45 + r * .9;
  for (let i = 0; i < N; i++) { const r = Math.floor(i / per), x = -W / 2 + .32 + i % per * .597 + (rnd() - .5) * .12; o3.position.set(x, .16, rowZ(r) + (rnd() - .5) * .08); o3.rotation.set((rnd() - .5) * .08, rnd() * 6.28, (rnd() - .5) * .08); o3.scale.setScalar(.88 + rnd() * .22); o3.updateMatrix(); plants.setMatrixAt(i, o3.matrix); if (r === rows - 1) xs.push(x); } F.add(plants);

  /* soil */
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 400; const cx = cv.getContext('2d'), tex = new T.CanvasTexture(cv); tex.encoding = T.sRGBEncoding; tex.anisotropy = 4;
  const sideM = new T.MeshStandardMaterial({ map: tex, roughness: 1 }), topG = new T.PlaneGeometry(W, D, 110, 72); topG.rotateX(-Math.PI / 2);
  { const p = topG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), edge = Math.min(1, (W / 2 - Math.abs(x)) * 8), rg = .5 + .5 * Math.cos((z + D / 2 - .45) / .9 * 6.283); p.setY(i, (.2 * rg * rg - .035 + (rnd() - .5) * .035) * (.75 + .25 * edge)); } topG.computeVertexNormals(); }
  const topM = std('#6b4527', { roughness: 1 }), top = new T.Mesh(topG, topM); top.receiveShadow = true; F.add(top);
  const soil = new T.Mesh(new T.BoxGeometry(W, H, D), [sideM, sideM, topM, topM, sideM, sideM]); soil.position.y = -H / 2 - .035; F.add(soil);
  function paint(c) {
    const k = f => '#' + new T.Color(c).multiplyScalar(f).getHexString(), g = cx.createLinearGradient(0, 0, 0, 400); g.addColorStop(0, k(.55)); g.addColorStop(.13, k(.62)); g.addColorStop(.2, k(.86)); g.addColorStop(.55, k(1)); g.addColorStop(1, k(1.22)); cx.fillStyle = g; cx.fillRect(0, 0, 1024, 400); seed = 11;
    for (let i = 0; i < 2600; i++) { cx.fillStyle = i % 2 ? 'rgba(0,0,0,.10)' : 'rgba(255,235,205,.09)'; const r = .6 + rnd() * 2.2; cx.fillRect(rnd() * 1024, rnd() * 400, r * 2, r); }
    for (let i = 0; i < 70; i++) { const y = 60 + rnd() * 340, r = 2 + rnd() * 6; cx.fillStyle = i % 3 ? k(.7) : k(1.4); cx.beginPath(); cx.ellipse(rnd() * 1024, y, r * 1.5, r, rnd() * 3, 0, 7); cx.fill(); } tex.needsUpdate = true;
  }
  paint('#8a5a35');
  /* roots of the front row */
  const rv = [], rn = [], ri = [], rootG = new T.BufferGeometry(); xs.forEach(x => { for (let i = 0; i < 7; i++) { const a = (i - 3) * .1, dp = 1 - Math.abs(i - 3) * .13, pts = []; for (let k = 0; k <= 5; k++) pts.push(new T.Vector3(clamp(x + a * k * .75 + (rnd() - .5) * .11 * k * .5, -W / 2 + .03, W / 2 - .03), -k / 5 * dp, D / 2 + .012)); const g = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 12, i === 3 ? .017 : .009, 4), o = rv.length / 3; rv.push(...g.attributes.position.array); rn.push(...g.attributes.normal.array); ri.push(...[...g.index.array].map(q => q + o)); } });
  rootG.setAttribute('position', new T.Float32BufferAttribute(rv, 3)); rootG.setAttribute('normal', new T.Float32BufferAttribute(rn, 3)); rootG.setIndex(ri); const roots = new T.Mesh(rootG, std('#f3e2bf', { emissive: '#5a4526' })); F.add(roots);
  /* soil water, wave on the GPU */
  const wg = new T.BoxGeometry(W + .05, 1, D + .05, 60, 1, 24); wg.translate(0, .5, 0); const wm = new T.MeshPhongMaterial({ color: lin('#0f86f5'), emissive: lin('#0b62d6'), emissiveIntensity: .6, shininess: 90, specular: 0x9fd4ff, transparent: true, opacity: .7, depthWrite: false });
  wm.onBeforeCompile = s => { Object.assign(s.uniforms, { uT: U.t, uH: U.h }); s.vertexShader = 'uniform float uT,uH;varying float vY;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position;vY=position.y;transformed.y=position.y*uH+position.y*(sin(position.x*1.9+uT*1.7)+cos(position.z*2.3+position.x+uT*1.3))*.024;'); s.fragmentShader = 'varying float vY;\n' + s.fragmentShader.replace('#include <dithering_fragment>', 'gl_FragColor.rgb+=vec3(.22,.34,.32)*smoothstep(.93,1.,vY);gl_FragColor.rgb*=.78+.22*vY;'); };
  const water = new T.Mesh(wg, wm); water.position.y = -H - .02; water.frustumCulled = false; F.add(water);
  const line = new T.Mesh(new T.BoxGeometry(W + .1, .035, D + .1), new T.MeshBasicMaterial({ color: lin('#ffc233') })); line.position.y = -H / 2; F.add(line);
  /* water climbing from the roots into the crop */
  const dn = 220, dp = new Float32Array(dn * 3), da = new Float32Array(dn * 2); for (let i = 0; i < dn; i++) { dp.set([xs[i % xs.length], 0, D / 2 + .06], i * 3); da.set([rnd(), rnd()], i * 2); } const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(dp, 3)); dg.setAttribute('aR', new T.BufferAttribute(da, 2));
  const dm = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: U.t, uG: U.grow, uF: U.flux, uH: U.h, uP: { value: ratio } }, vertexShader: 'attribute vec2 aR;uniform float uT,uG,uF,uH,uP;varying float vA;void main(){float f=fract(aR.x+uT*(.05+.06*aR.y));float y0=-3.4+uH*(.35+.6*aR.y);float y=mix(y0,.2+uG*2.1,f);float s=clamp((-y)/2.5,0.,1.);vec3 p=position;p.x+=(aR.y-.5)*.9*s;p.z+=y>0.?-.45*min(1.,y*3.):0.;p.y=y;vA=smoothstep(0.,.15,f)*smoothstep(1.,.8,f)*step(aR.x*.7+aR.y*.3,uF);vec4 q=modelViewMatrix*vec4(p,1.);gl_PointSize=uP*70./-q.z;gl_Position=projectionMatrix*q;}', fragmentShader: 'varying float vA;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(.72,.92,1.,vA*smoothstep(.5,.2,d));}' });
  const drops = new T.Points(dg, dm); drops.frustumCulled = false; F.add(drops);
  /* straw, second crop, furrow water, rain */
  const straw = new T.InstancedMesh(new T.BoxGeometry(.3, .012, .026), std('#e3c67c'), 1500); for (let i = 0; i < 1500; i++) { const z = (rnd() - .5) * (D - .2), rg = .5 + .5 * Math.cos((z + D / 2 - .45) / .9 * 6.283); o3.position.set((rnd() - .5) * (W - .35), .2 * rg * rg - .005 + rnd() * .03, z); o3.rotation.set((rnd() - .5) * .3, rnd() * 3.1, (rnd() - .5) * .3); o3.scale.setScalar(.7 + rnd() * .6); o3.updateMatrix(); straw.setMatrixAt(i, o3.matrix); } straw.receiveShadow = true; straw.count = 0; F.add(straw);
  const bush = new T.InstancedMesh(new T.IcosahedronGeometry(.13, 1), std('#4fae4a'), 5 * 17 * 3); for (let i = 0; i < bush.count; i++) { const r = i % 5, c = Math.floor(i / 5) % 17; o3.position.set(-W / 2 + .35 + c * .52 + (rnd() - .5) * .2, .08 + rnd() * .16, rowZ(r) + .45 + (rnd() - .5) * .2); o3.rotation.set(rnd(), rnd() * 6, 0); o3.scale.set(.8 + rnd() * .6, .6 + rnd() * .4, .8 + rnd() * .6); o3.updateMatrix(); bush.setMatrixAt(i, o3.matrix); } bush.castShadow = true; bush.visible = false; F.add(bush);
  const furG = new T.PlaneGeometry(1, D - .04); furG.rotateX(-Math.PI / 2); furG.translate(.5, 0, 0); const fur = new T.Mesh(furG, new T.MeshPhongMaterial({ color: lin('#3aa0f2'), emissive: lin('#0c5fb5'), emissiveIntensity: .35, shininess: 120, specular: 0xffffff, transparent: true, opacity: .85 })); fur.position.set(-W / 2, .055, 0); fur.visible = false; F.add(fur);
  const rp = new Float32Array(1200 * 3); for (let i = 0; i < 600; i++) { const x = (rnd() - .5) * W, y = rnd() * 6, z = (rnd() - .5) * D; rp.set([x, y, z, x + .02, y + .26, z], i * 6); } const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(rp, 3)); const re = new Float32Array(1200); for (let i = 0; i < 1200; i++) re[i] = i % 2; rg.setAttribute('aE', new T.BufferAttribute(re, 1));
  const rain = new T.LineSegments(rg, new T.ShaderMaterial({ transparent: true, uniforms: { uT: U.t }, vertexShader: 'attribute float aE;uniform float uT;void main(){vec3 p=position;p.y=mod(position.y-aE*.26-uT*8.,6.)+aE*.26;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(.12,.42,.72,.55);}' })); rain.visible = false; rain.frustumCulled = false; F.add(rain);

  /* map: satellite picture and one column per 10 m square */
  const u = .5, SZ = 96 * u, pm = () => new T.MeshBasicMaterial({ transparent: true, opacity: 1 }), g0 = new T.PlaneGeometry(SZ, SZ); g0.rotateX(-Math.PI / 2);
  const m0 = new T.Mesh(g0, pm()), m1 = new T.Mesh(g0, pm()), land = new T.Group(); m1.position.y = .012; m1.visible = false; land.add(m0, m1); M.add(land); M.visible = false;
  const cg = new T.BoxGeometry(u * .93, 1, u * .93); cg.translate(0, .5, 0); const MAX = 700, cols = new T.InstancedMesh(cg, new T.MeshLambertMaterial({ color: 0xc4c4c4 }), MAX); cols.frustumCulled = false; const cc = new T.Color(); for (let i = 0; i < MAX; i++) cols.setColorAt(i, cc); cols.count = 0; M.add(cols);
  const cache = {}; let cells = [], hN = [], hT = [], cN = [], cT = [], moving = true, outline = null, span = 4, cen = [48, 48], fade = 0, shown = null, pickCb = null;
  function field(poly, cs, g) { for (const k in cache) { cache[k].dispose(); delete cache[k]; } shown = null; fade = 0; m1.visible = false;
    cells = cs.slice(0, MAX); const X = poly.map(p => p[0]), Y = poly.map(p => p[1]); cen = [(Math.min(...X) + Math.max(...X)) / 2, (Math.min(...Y) + Math.max(...Y)) / 2]; span = Math.max(Math.max(...X) - Math.min(...X), Math.max(...Y) - Math.min(...Y)) * u;
    land.position.set((g.x + g.w / 2 - cen[0]) * u, 0, (g.y + g.w / 2 - cen[1]) * u); land.scale.set(g.w / 96, 1, g.w / 96); cols.count = cells.length; hN = cells.map(() => 0); hT = cells.map(() => 0); cN = cells.map(() => lin('#ffffff')); cT = cells.map(() => lin('#ffffff'));
    if (outline) { M.remove(outline); outline.geometry.dispose(); } const c = new T.CurvePath(), v = poly.map(p => new T.Vector3((p[0] - cen[0]) * u, .06, (p[1] - cen[1]) * u)); v.forEach((a, i) => c.add(new T.LineCurve3(a, v[(i + 1) % v.length]))); outline = new T.Mesh(new T.TubeGeometry(c, v.length * 16, .045, 6, true), new T.MeshBasicMaterial({ color: 0xffffff })); M.add(outline); moving = true;
  }
  function layer(vals) { cells.forEach((_, i) => { hT[i] = vals ? .12 + vals[i].f * 1.35 : 0; if (vals) cT[i] = lin(vals[i].c); }); moving = true; }
  function photo(k, canvas) { if (shown === k) return; const t = cache[k] = cache[k] || Object.assign(new T.CanvasTexture(canvas()), { encoding: T.sRGBEncoding, anisotropy: 4 }); if (shown == null || still) { m0.material.map = t; m0.material.needsUpdate = true; } else { if (m1.visible) m0.material.map = m1.material.map; m1.material.map = t; m1.material.needsUpdate = m0.material.needsUpdate = true; m1.visible = true; fade = .001; } shown = k; }

  /* state, easing, camera */
  const N0 = { thr: .5, avail: 60, zr: .5, grow: .5, ks: 1, late: 0, tas: 0, cob: 0, flux: .4 }, B = { ...N0 }; let mix = 0, mixT = 0, flow = 0, yaw = [-.42, .35], tilt = [0, 0], drag = null, vis = true, first = true, soilNow = '';
  function set(s) {
    if (s.soil !== soilNow) { soilNow = s.soil; paint(s.soil); topM.color.copy(lin(s.soil)).multiplyScalar(.8); }
    Object.assign(B, { avail: clamp(s.avail, 0, 100), zr: s.zr, ks: s.ks, grow: clamp(Math.min(1.06 / (1 + Math.exp(-(s.das - 33) / 10)), .08 + s.fc * 1.75), .07, 1), late: clamp((s.das - 100) / 34, 0, 1), tas: s.fc > .25 ? clamp((s.das - 48) / 8, 0, 1) : 0, cob: s.fc > .25 ? clamp((s.das - 62) / 16, 0, 1) : 0, thr: s.thr, flux: clamp(s.need / 7, .05, 1) }); rain.visible = s.rain; bush.visible = s.inter || !s.maize; plants.visible = s.maize; straw.count = Math.round(1500 * s.mulch); if (first) { Object.assign(N0, B); first = false; } dirty = 3;
  }
  let dirty = 3; const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, tags = [['tF', 1], ['tI', .5], ['tD', .03]].map(([i, f]) => ({ e: document.getElementById(i), f, w: 60 })), v3 = new T.Vector3(); let bw = 1, bh = 1, phone = false;
  function frame(dt, t) {
    const k = still ? 1 : 1 - Math.exp(-dt * 5); let ch = 0; for (const q in N0) { const d = (B[q] - N0[q]) * k; N0[q] += d; ch += Math.abs(d); }
    U.t.value = still ? .0001 : t; U.grow.value = N0.grow; U.wilt.value = clamp((1 - N0.ks) * 1.5 + N0.late * .35, 0, 1); U.dry.value = Math.max(N0.late * .95, (1 - N0.ks) * .8); U.tas.value = N0.tas; U.cob.value = N0.cob; U.flux.value = N0.flux * N0.ks; U.h.value = Math.max(.02, N0.avail / 100 * H); line.position.y = -H * (1 - N0.thr); tags[1].f = N0.thr; roots.scale.y = N0.zr / .9 * H * .97; bush.scale.y = clamp(N0.grow * 1.5, .3, 1.3);
    if (flow > 0) { flow = Math.max(0, flow - dt / 5); fur.visible = flow > 0; fur.scale.x = W * clamp((1 - flow) * 3, .001, 1); fur.material.opacity = clamp(flow * 4, 0, .85); }
    if (mix !== mixT) mix = still ? mixT : clamp(mix + Math.sign(mixT - mix) * dt / 1.15, 0, 1); const m = ease(mix), a = cam.aspect;
    F.visible = m < .995; M.visible = m > .005; F.scale.setScalar(Math.max(.001, 1 - m * .82)); F.position.y = m * .9; land.position.y = -(1 - m) * 7; if (outline) outline.position.y = -(1 - m) * 7; cols.position.y = -(1 - m) * 7; m0.material.opacity = clamp(m * 1.6 - .5, 0, 1);
    if (fade) { fade = Math.min(1, fade + dt * 2.2); m1.material.opacity = fade; if (fade === 1) { m0.material.map = m1.material.map; m1.visible = false; fade = 0; } }
    if (moving && M.visible) { let s = 0; cells.forEach((c, i) => { const d = (hT[i] - hN[i]) * k; hN[i] += d; s += Math.abs(hT[i] - hN[i]); cN[i].lerp(cT[i], k); o3.position.set((c[0] + .5 - cen[0]) * u, .02, (c[1] + .5 - cen[1]) * u); o3.rotation.set(0, 0, 0); o3.scale.set(1, Math.max(.001, hN[i]), 1); o3.updateMatrix(); cols.setMatrixAt(i, o3.matrix); cols.setColorAt(i, cN[i]); }); cols.instanceMatrix.needsUpdate = cols.instanceColor.needsUpdate = true; if (s < .002) moving = false; }
    if (ch > .0005 || dirty > 0) { R.shadowMap.needsUpdate = true; dirty--; }
    const sway = still || drag ? 0 : Math.sin(t * .22) * .05; F.rotation.y = yaw[0] + sway; M.rotation.y = yaw[1] + sway;
    const z = Math.max(1.24, 1.26 / a), q = Math.max(1.3, 1.25 / a) * clamp(span / 4, .8, 3.2), L = (x, y) => x + (y - x) * m; S.fog.near = L(200, 17 * q); S.fog.far = L(300, 34 * q);
    cam.position.set(L(.2, 0), L((3.9 + tilt[0]) * z, (8.6 + tilt[1]) * q), L(16.2 * z, 10.6 * q)); cam.lookAt(L(.2, 0), L(-.55, .2), 0); const up = L(phone ? 34 : 24, phone ? 46 : 40); cam.setViewOffset(bw, bh, 0, up, bw, bh); R.render(S, cam);
    for (const g of tags) { g.e.style.opacity = 1 - Math.min(1, m * 4); if (m < .3) { v3.set(W / 2 + .1, -H + g.f * H, D / 2).applyMatrix4(F.matrixWorld).project(cam); g.e.style.transform = `translate3d(${Math.min(bw - g.w - 6, (v3.x + 1) / 2 * bw + 6)}px,${(1 - v3.y) / 2 * bh - 13}px,0)`; } }
  }
  new ResizeObserver(() => { bw = box.clientWidth; bh = box.clientHeight; phone = innerWidth < 861; if (!bw || !bh) return; R.setSize(bw, bh, false); cam.aspect = bw / bh; cam.updateProjectionMatrix(); tags.forEach(g => g.w = g.e.offsetWidth); }).observe(box);
  const el = R.domElement, ray = new T.Raycaster(); let down = null;
  el.addEventListener('pointerdown', e => { const i = mixT; down = [e.clientX, e.clientY]; drag = [e.clientX, e.clientY, yaw[i], tilt[i], i]; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => { if (!drag) return; const i = drag[4], lim = i ? [-3.2, 3.2] : [-1.15, 1]; yaw[i] = clamp(drag[2] + (e.clientX - drag[0]) * .007, ...lim); if (e.pointerType === 'mouse') tilt[i] = clamp(drag[3] + (e.clientY - drag[1]) * .025, -3, 6); });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, e => { drag = null; if (n === 'pointerup' && down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6 && mixT && pickCb) { const b = el.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - b.left) / b.width * 2 - 1, y: 1 - (e.clientY - b.top) / b.height * 2 }, cam); const h = ray.intersectObject(cols)[0]; pickCb(h ? h.instanceId : -1); } });
  new IntersectionObserver(e => vis = e[0].isIntersecting).observe(box);
  /* draw loop; lowers resolution by itself on slow phones */
  let last = 0, acc = 0, cnt = 0, clock = 0; const loop = ms => { requestAnimationFrame(loop); const raw = (ms - last) / 1000; last = ms; if (!vis || document.hidden) return; const dt = Math.min(raw, .05); clock += dt; frame(dt, clock + 1); acc += raw; if (++cnt === 45) { const av = acc / 45; api.fps = Math.round(1 / av); if (av > .024 && av < .4 && ratio > .8) { ratio = Math.max(.75, ratio * .8); R.setPixelRatio(ratio); R.setSize(bw, bh, false); dm.uniforms.uP.value = ratio; if (ratio < 1) { R.shadowMap.enabled = false; sun.castShadow = false; } } acc = cnt = 0; } };
  const api = { set, field, layer, photo, pour() { flow = 1; }, mode(m) { mixT = m === 'map' ? 1 : 0; moving = true; }, onPick(f) { pickCb = f; }, info: () => R.info.render, step: frame, fps: 0 }; requestAnimationFrame(loop); return api;
})();
