// Aspecto de los vídeos: tinta y colores planos sobre la misma escena 3D, encuadre de toda la maniobra y primeros planos de las
// manos. Lo carga navegador.mjs en la página de gallery3d-touch.html; ver grabar.mjs.
const src = await (await fetch("/src/gallery/three/stage.ts")).text();
const T = await import(src.match(/"(\/node_modules\/\.vite\/deps\/three\.js[^"]*)"/)[1]);
const { Stage } = await import("/src/gallery/three/stage.ts");
const { skinOf } = await import("/src/gallery/three/skin.ts"); const { holdOn, closing } = await import("/src/gallery/three/grip.ts"); const { setFine } = await import("/src/gallery/three/examiner.ts");
const { loadMannequin } = await import("/src/gallery/three/mannequin.ts");
const { drawn: tests } = await import("/src/gallery/data/figuras.ts");
await loadMannequin(); setFine({ skin: skinOf(), hold: holdOn, closing });
// Ropa, piel y pelo segun el punto del cuerpo en reposo (cm). id: 1 piel, 2 prenda de arriba, 3 pantalon, 4 pelo, 5 zapato, 6 ceja, 7 labio
const REGION = `
int region(vec3 p, int role){
  float ax=abs(p.x); vec3 h=p-vec3(0.,71.5,5.);
  if(ax<3.9&&p.y>60.4+.17*ax*ax&&p.y<69.&&p.z>4.&&p.z<14.95-.21*ax*ax+.0*ax-min(1.3,max(0.,63.3-p.y)*.75)-max(0.,p.y-65.)*.6) return 7;
  if(p.y>58.&&ax<9.){
    float line = h.z>3. ? mix(3.6,7.4,smoothstep(3.,8.5,h.z)-.0) : mix(-6.5,3.6,smoothstep(-6.,3.,h.z));
    if(h.z>-1.5&&h.z<3.2) line = h.z>1.2? 1.2 : 3.4;
    bool ear = ax>7.35 && h.y<3.2 && h.z>-3.5;
    if(h.y>line && !ear) return 4;
    float bx=ax-3.5; if(h.z>5. && abs(bx)<1.9 && abs(h.y-(2.15-.10*bx*bx+.05*bx))<.34) return 6;
    return 1;
  }
  if(role==1){
    float s=(ax-17.4)*.3746+(49.-p.y)*.9272; float out_=(ax-17.4)*.9272-(49.-p.y)*.3746; bool arm=ax>15.5&&out_>-7.5&&p.y<56.&&(p.y>-12.);
    if(p.y<-82.5) return 5;
    if(arm && s>3.) return s<17.5?2:1;
    if(p.y>14.){ float v=56.2; if(p.z>2.) v=min(56.2,47.+ax*1.75); return p.y<v?2:1; }
    return ax>24.&&p.y>-34.?1:3;
  }
  if(p.y<5.&&p.y>-30.&&ax<20.8) return 3;
  return 1;
}`;
const FABRIC = `float fabric(vec3 p,int role){ int r=region(p,role); return r==2?.75:r==3?(role==1?.5:.75):r==5?.5:r==4?.45:0.; }`;
const PAL = {
  examiner: { 1: "#C98F6B", 2: "#2E7D5E", 3: "#235F48", 4: "#3A2A22", 5: "#F2F2EE", 6: "#3A2A22", 7: "#6E2F2C" },
  patient: { 1: "#E9BE9E", 2: "#5B7F99", 3: "#47687F", 4: "#6B4A33", 5: "#fff", 6: "#6B4A33", 7: "#6E2F2C" },
};
const vec = (h) => { const c = new T.Color(h); return new T.Vector3(c.r, c.g, c.b); };
const pal = (o) => Array.from({ length: 8 }, (_, i) => vec(o[i] ?? "#ffffff"));
const vert = `
varying vec3 vN; varying vec3 vB; varying float vZ;
uniform int uRole;
#include <common>
#include <skinning_pars_vertex>
${REGION}${FABRIC}
void main(){ vB=position;
 #include <beginnormal_vertex>
 #include <skinbase_vertex>
 #include <skinnormal_vertex>
 #include <defaultnormal_vertex>
 #include <begin_vertex>
 if(uRole>0) transformed+=normal*fabric(position,uRole);
 #include <skinning_vertex>
 #include <project_vertex>
 vN=normalize(transformedNormal); vZ=-mvPosition.z; }`;
const frag = `
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
varying vec3 vN; varying vec3 vB; varying float vZ; uniform int uRole; uniform vec3 uPal[8]; uniform vec3 uCol; uniform float uId; uniform vec3 uL; uniform float uFar;
${REGION}
void main(){ vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.); vec3 c=uCol; float id=uId; if(uRole>0){ int r=region(vB,uRole); c=uPal[r]; id=float(uRole)*.3+float(r)*.03; }
 float d=dot(n,normalize(uL)); float t=smoothstep(-.14,-.02,d); float hi=smoothstep(.80,.88,d);
 vec3 sh=c*mix(vec3(.74,.70,.78),vec3(1.),t); sh=mix(sh,sh+vec3(.05),hi*(uRole>0?1.:0.));
 o0=vec4(sh,1.); o1=vec4(n.xy*.5+.5, id, vZ/uFar); }`;
const comp = `
varying vec2 vUv; uniform sampler2D a; uniform sampler2D b; uniform vec2 px; uniform vec3 bg; uniform vec3 ink;
void main(){ vec4 c=texture2D(a,vUv); vec4 m=texture2D(b,vUv); float e=0.,f=0.; 
 for(int i=0;i<8;i++){ float g=float(i)*.7854; vec2 o=vec2(cos(g),sin(g))*px; vec4 s=texture2D(b,vUv+o*W), s2=texture2D(b,vUv+o*W*.5);
  float dz=(abs(s.a-m.a))/max(min(s.a,m.a),.001); e=max(e,smoothstep(.010,.022,dz)*(m.a<=s.a+.0001?1.:.6)); 
  e=max(e,step(.012,abs(s.b-m.b))*.85);
  vec3 n1=vec3(m.xy*2.-1.,0.); n1.z=sqrt(max(0.,1.-dot(n1.xy,n1.xy))); vec3 n2=vec3(s2.xy*2.-1.,0.); n2.z=sqrt(max(0.,1.-dot(n2.xy,n2.xy))); if(m.a<1.&&s2.a<1.) f=max(f,smoothstep(.30,.75,1.-dot(n1,n2))*.7); }
 vec3 col=c.a>.5?c.rgb:bg; float k=max(e,c.a>.5?f:0.); col=mix(col,ink,clamp(k,0.,1.)*.92); gl_FragColor=vec4(col,1.); 
 #include <colorspace_fragment>
}`;
function draw2d(st, W) {
  const R = st.renderer, raw = R.render.bind(R); const size = R.getDrawingBufferSize(new T.Vector2());
  const rt = new T.WebGLRenderTarget(size.x, size.y, { count: 2, type: T.HalfFloatType, samples: 0, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  const q = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ defines: { W: W.toFixed(2) }, uniforms: { a: { value: rt.textures[0] }, b: { value: rt.textures[1] }, px: { value: new T.Vector2(1 / size.x, 1 / size.y) }, bg: { value: vec("#F6F4EE") }, ink: { value: vec("#2A2622") } }, vertexShader: "varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: comp, depthTest: false }));
  const qs = new T.Scene(); qs.add(q); const qc = new T.OrthographicCamera(); let n = 0; const mats = new Map(); const L = new T.Vector3();
  const mat = (o) => { if (!mats.has(o)) { const role = st.examiner?.group.children.includes(o) ? 1 : o.isSkinnedMesh && st.patient.group.children.includes(o) ? 2 : 0; mats.set(o, [o.material, new T.ShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, uniforms: { uRole: { value: role }, uPal: { value: pal(role === 1 ? PAL.examiner : PAL.patient) }, uCol: { value: o.material.color ? vec("#" + o.material.color.getHexString()) : vec("#fff") }, uId: { value: .02 + (n++ % 9) * .02 }, uL: { value: L }, uFar: { value: 1 } }, vertexShader: vert, fragmentShader: frag })]); } return mats.get(o); };
  R.toneMapping = T.NoToneMapping;
  R.render = (sc, cam) => { const solid = [], over = [], hid = []; sc.traverseVisible((o) => { if (o.isSprite || (o.isMesh && (o.material.transparent || o.material.depthTest === false))) over.push(o); else if (o.isMesh) (o.geometry.type === "PlaneGeometry" ? hid : solid).push(o); });
    L.set(-.45, .8, .55); const bg = sc.background, fog = sc.fog; sc.background = null; sc.fog = null; for (const o of [...over, ...hid]) o.visible = false; for (const o of solid) { const m = mat(o); m[1].uniforms.uFar.value = 1000; o.material = m[1]; }
    R.setRenderTarget(rt); R.setClearColor(0, 0); R.clear(); raw(sc, cam); R.setRenderTarget(null); raw(qs, qc);
    for (const o of solid) { o.material = mat(o)[0]; o.visible = false; } for (const o of over) o.visible = true; R.autoClear = false; raw(sc, cam); R.autoClear = true; for (const o of [...solid, ...hid]) o.visible = true; sc.background = bg; sc.fog = fog; };
}
let st = null, cams = [];
const handBones = (p, s) => p.meta.bones.map((n, i) => [n, i]).filter(([n]) => n.startsWith(s + "_f") && /\d\d$/.test(n) && !n.includes("fa") || n === s + "_ha").map(([, i]) => i);
const handAt = (s) => { const p = st.examiner, v = new T.Vector3(), a = new T.Vector3(); const B = handBones(p, s); for (const i of B) a.add(v.setFromMatrixPosition(p.bones[i].matrixWorld)); return a.divideScalar(B.length); };
// Direccion desde la que mejor se ve la mano y lo que toca, contando lo que se pone delante, a lo largo de la maniobra. null: no se ve bien desde ninguna.
const WHEN = [.22, .36, .5, .66, .8];
function pick(s) {
  const base = st.base, sum = new Map(), ray = new T.Raycaster(), solid = []; st.scene.updateMatrixWorld(); st.scene.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh && !o.material.transparent && o.material.depthTest !== false && !o.parent?.userData.mark) solid.push(o); });
  for (const when of WHEN) { st.render(when);
    const p = st.examiner, m = p.group.children[0], g = m.geometry, si = g.attributes.skinIndex.array, sw = g.attributes.skinWeight.array, B = new Set(handBones(p, s)), v = new T.Vector3(), c = handAt(s), pts = [];
    const sk = [st.patient.group.children[0], m].map((o) => { const q = o.geometry, n = q.attributes.position.count, P = new Float32Array(n * 3); o.skeleton.update(); for (let i = 0; i < n; i++) { v.fromBufferAttribute(q.attributes.position, i); o.applyBoneTransform(i, v); v.sub(c).toArray(P, i * 3); } return { P, ix: q.index.array }; });
    for (let i = 0; i < si.length / 4; i += 3) if (B.has(si[i * 4]) && sw[i * 4] > 130) pts.push(new T.Vector3().fromArray(sk[1].P, i * 3));
    for (const da of [0, -25, 25, -50, 50, -75, 75, 100, -100, 130, -130]) for (const el of [8, 25, 45, 62]) { const az = base.az + da * Math.PI / 180, e = el * Math.PI / 180, d = new T.Vector3(Math.cos(e) * Math.sin(az), Math.sin(e), Math.cos(e) * Math.cos(az));
      const r = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), d).normalize(), u = new T.Vector3().crossVectors(d, r); if (!sum.has('x' + da + '/' + el)) { ray.far = 100; if ([[0, 0], [8, 0], [-8, 0], [0, 7], [0, -7], [8, 7], [-8, 7]].some(([i, j]) => { ray.set(c.clone().addScaledVector(r, i).addScaledVector(u, j).addScaledVector(d, 9), d); return ray.intersectObjects(solid, false).length > 0; })) sum.set('x' + da + '/' + el, null); } const N = 40, H = 14, z = new Float32Array(N * N).fill(-1e9);
      for (const { P, ix } of sk) { const n = P.length / 3, X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n); for (let i = 0; i < n; i++) { const a = P[i * 3], b = P[i * 3 + 1], q = P[i * 3 + 2]; const D = a * d.x + b * d.y + q * d.z, k = 105 / Math.max(5, 105 - D); X[i] = ((a * r.x + b * r.y + q * r.z) * k / H + 1) * N / 2; Y[i] = ((a * u.x + b * u.y + q * u.z) * k / H + 1) * N / 2; Z[i] = D; }
        for (let k = 0; k < ix.length; k += 3) { const [i, j, l] = [ix[k], ix[k + 1], ix[k + 2]]; const x0 = Math.min(X[i], X[j], X[l]), x1 = Math.max(X[i], X[j], X[l]), y0 = Math.min(Y[i], Y[j], Y[l]), y1 = Math.max(Y[i], Y[j], Y[l]); if (x1 < 0 || y1 < 0 || x0 >= N || y0 >= N || Z[i] > 100) continue; const D = Math.max(Z[i], Z[j], Z[l]); for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(N - 1, Math.floor(y1)); y++) for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(N - 1, Math.floor(x1)); x++) if (D > z[y * N + x]) z[y * N + x] = D; } }
      const seen = new Set(); for (const q of pts) { const D = q.dot(d), k = 105 / (105 - D), x = Math.floor((q.dot(r) * k / H + 1) * N / 2), y = Math.floor((q.dot(u) * k / H + 1) * N / 2); if (x < 0 || y < 0 || x >= N || y >= N) continue; if (D > z[y * N + x] - 1.3) seen.add(y * N + x); }
      const key = da + "/" + el, o = sum.get(key) ?? { d, n: 0, low: 1e9, da }; o.n += seen.size; o.low = Math.min(o.low, seen.size); sum.set(key, o); } }
  let best = null; for (const [k, o] of sum) { if (!o || sum.has('x' + k)) continue; const score = o.n / WHEN.length + o.low * .5 - Math.abs(o.da) * .2; if (!best || score > best.score) best = { ...o, score }; }
  if (!best) return null; best.d.vis = best.low; return best.low < 45 ? null : best.d;
}
// Encuadre: las cabezas, las manos del fisio y lo que toca del paciente, a lo largo de toda la maniobra, llenan la imagen.
function frame(f) { const at = (p, n) => new T.Vector3().setFromMatrixPosition(p.bones[p.boneIndex(n)].matrixWorld); const pts = [];
  const J = ["hd","sp0","l_ua0","r_ua0","l_fa0","r_fa0","l_ha","r_ha","l_th0","r_th0","l_sh0","r_sh0","l_ft","r_ft"];
  const lying = Math.abs(at(st.patient, 'hd').y - at(st.patient, 'sp0').y) < 30;
  for (let i = 0; i < 8; i++) { st.render(i / 8 + .03); const E = st.examiner ? st.plan.arms.map((a) => handAt(a.side)) : []; const head = (p) => at(p, "hd").add(new T.Vector3(0, 2, 0)); pts.push([head(st.patient), 15], ...(st.faceOnly ? [[at(st.patient, 'hd').add(new T.Vector3(0, -7, 3)), 13]] : []), ...(st.examiner ? [[head(st.examiner), 15]] : []), ...E.map((h) => [h, 13]));
    for (const n of J) { const q = at(st.patient, n); if (lying || f.camera?.whole || !st.examiner && !st.faceOnly || /_ha/.test(n) && !st.faceOnly || E.some((h) => h.distanceTo(q) < 50)) pts.push([q, /_ha/.test(n) ? 19 : /_ft/.test(n) ? 17 : 11]); } }
  const v = st.view, dir = st.camera.position.clone().sub(v.center).normalize(), R = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), dir).normalize(), U = new T.Vector3().crossVectors(dir, R); const tv = Math.tan(st.camera.fov * Math.PI / 360), th = tv * st.camera.aspect, old = v.dist; let C = v.center.clone(), D = old;
  for (let it = 0; it < 12; it++) { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const [q, r] of pts) { const d = q.clone().sub(C), z = D - d.dot(dir), x = d.dot(R) / (z * th), y = d.dot(U) / (z * tv), rx = r / (z * th), ry = r / (z * tv); x0 = Math.min(x0, x - rx); x1 = Math.max(x1, x + rx); y0 = Math.min(y0, y - ry); y1 = Math.max(y1, y + ry + .04); }
    C.addScaledVector(R, (x0 + x1) / 2 * D * th).addScaledVector(U, (y0 + y1) / 2 * D * tv); D *= Math.max(x1 - x0, y1 - y0) / 2 / .95; }
  v.center.copy(C); v.dist = Math.max(old * .4, D); st.updateCamera(); }
window.mk = (id, i = 0) => { st?.dispose(); document.body.style.margin = 0; const x = tests.find((q) => q.id === id), f = x.figures[i]; document.body.innerHTML = '<div id="stage" style="position:relative;width:480px;height:360px;overflow:hidden;background:#F6F4EE"></div><canvas id="det" width="1440" height="660" style="position:absolute;left:0;top:360px;width:480px;height:220px"></canvas>';
  st = new Stage(document.getElementById("stage"), f, x.name, { style: "mannequin" }); window.st = st; st.renderer.setPixelRatio(2.25); st.renderer.setSize(480, 360); draw2d(st, 1.8); const g = { "lum-nervio-femoral": -60, "hom-lag-rotacion-externa": -60, "hom-lag-rotacion-interna": -60, "hom-neer": -60 }[id]; if (g) { st.base.az += g * Math.PI / 180; st.view.az = st.base.az; st.updateCamera(); } st.render(.5);
  cams = st.examiner && st.plan ? st.plan.arms.map((a) => a.side).map((s) => ({ s, dir: pick(s) })).filter((c) => c.dir) : []; const seen = cams.map((c) => c.dir.vis); 
  if (cams.length === 2 && handAt("r").distanceTo(handAt("l")) < 13) cams = [{ s: "both", dir: cams[0].dir }];
  frame(f); return { d: st.clock.duration, n: cams.length, seen }; };
window.seek = (t) => { const rr = st.renderer.render; st.renderer.render = () => {}; st.render(t); st.renderer.render = rr; const cx = document.getElementById("det").getContext("2d"); cx.fillStyle = "#F6F4EE"; cx.fillRect(0, 0, 1440, 660); const n = cams.length; if (!n) { st.renderer.render(st.scene, st.camera); return; } const cv = st.renderer.domElement, W = 1440 / n;
  cams.forEach((c, k) => { const at = c.s === "both" ? handAt("r").add(handAt("l")).multiplyScalar(.5) : handAt(c.s); const cam = new T.PerspectiveCamera(16, 4 / 3, 5, 800); const D = c.s === "both" ? 130 : 105; cam.position.copy(at).addScaledVector(c.dir, D); cam.lookAt(at); const vis = []; st.scene.traverse((o) => { if (o.isSprite || (o.isMesh && (o.material.transparent || o.material.depthTest === false))) { vis.push([o, o.visible]); o.visible = false; } }); st.scene.updateMatrixWorld(); cam.updateMatrixWorld(); st.renderer.render(st.scene, cam); for (const [o, v] of vis) o.visible = v;
    const sw = cv.height * W / 660; const cw = Math.min(cv.width, sw), ch = cw * 660 / W; cx.drawImage(cv, (cv.width - cw) / 2, (cv.height - ch) / 2, cw, ch, k * W + (k ? 6 : 0), 6, W - 6, 654); });
  st.renderer.render(st.scene, st.camera); };
window.frame = frame; window.okk = true;
