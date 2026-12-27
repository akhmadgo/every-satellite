/* Scene units: 1 = 1000 km. World frame: TEME (inertial) turned so north is +y: (x, y, z)teme -> (x, z, -y).
   The selected satellite is drawn in a second scene, in metres, with the satellite at the origin,
   seen by a camera that shares the main camera's direction. That keeps true scale without number-precision trouble. */
{
const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const RE = 6.378137, FLAT = 6356.752 / 6378.137, RAD = Math.PI / 180, DAY = 864e5;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = (n, d = 0) => n.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/* ---------- state ---------- */
let sats = [], N = 0, sel = -1, hover = -1, filter = new Set(), dataT = Date.now();
let simT = Date.now(), speed = 1, playing = true, live = true, anchor = Date.now();
let mode = 'earth', loaded = false;
const cam = { az: 0, el: .35, d: 26, taz: 0, tel: .35, td: 26 }, near = { az: .7, el: .3, d: 40, taz: .7, tel: .3, td: 40 };
let fly = null, idle = 0, modelNow = null;

/* ---------- renderer ---------- */
const cv = $('c'), R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.autoClear = false; R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
const S = new THREE.Scene(), C = new THREE.PerspectiveCamera(45, 1, .01, 2000), S2 = new THREE.Scene(), C2 = new THREE.PerspectiveCamera(45, 1, .1, 1e6);
const small = R.capabilities.maxTextureSize < 8192 || innerWidth < 700;

/* ---------- loading with progress ---------- */
const parts = {}; const total = { sats: 2.6e6, debris: 3.4e5, stars: 2.3e5, day: small ? 1.23e6 : 3.64e6, night: 4.7e5, maps: 2.55e6 };
const bump = (k, b) => { parts[k] = Math.min(b, total[k]); const s = Object.values(parts).reduce((a, x) => a + x, 0), t = Object.values(total).reduce((a, x) => a + x, 0); $('bar').firstChild.style.width = 100 * s / t + '%'; $('msg').textContent = `Loading orbits and Earth imagery, ${(s / 1e6).toFixed(1)} of ${(t / 1e6).toFixed(1)} MB`; };
async function bytes(url, k) { const r = await fetch(url); if (!r.ok) throw Error(url + ' ' + r.status); const rd = r.body.getReader(), a = []; let n = 0; for (; ;) { const { done, value } = await rd.read(); if (done) break; a.push(value); n += value.length; bump(k, n); } bump(k, total[k]); return new Blob(a); }
const text = (u, k) => bytes(u, k).then(b => b.text());
async function tex(u, k) { const b = new Blob([await bytes(u, k)], { type: 'image/jpeg' }), im = new Image(); im.src = URL.createObjectURL(b); await im.decode(); const t = new THREE.Texture(im); t.needsUpdate = true; t.anisotropy = R.capabilities.getMaxAnisotropy(); t.wrapS = THREE.RepeatWrapping; return t; }
function csv(s) { const rows = []; let row = [], f = '', q = false; for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === '"') { if (s[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; } else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; } else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; } else f += c; } if (f || row.length) { row.push(f.replace(/\r$/, '')); rows.push(row); } const h = rows.shift(); return rows.filter(r => r.length === h.length).map(r => { const o = {}; h.forEach((k, i) => o[k] = r[i]); return o; }); }

/* ---------- sun and moon (low-precision almanac formulas) ---------- */
const teme = (x, y, z) => V(x, z, -y);
function sunDir(ms) { const n = (ms / DAY + 2440587.5) - 2451545, L = (280.46 + .9856474 * n) * RAD, g = (357.528 + .9856003 * n) * RAD, l = L + (1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, e = (23.439 - 4e-7 * n) * RAD; return teme(Math.cos(l), Math.cos(e) * Math.sin(l), Math.sin(e) * Math.sin(l)); }
function moonPos(ms) { const t = ((ms / DAY + 2440587.5) - 2451545) / 36525, s = a => Math.sin(a * RAD), c = a => Math.cos(a * RAD);
  const l = 218.32 + 481267.881 * t + 6.29 * s(135 + 477198.87 * t) - 1.27 * s(259.3 - 413335.36 * t) + .66 * s(235.7 + 890534.22 * t) + .21 * s(269.9 + 954397.74 * t) - .19 * s(357.5 + 35999.05 * t) - .11 * s(186.5 + 966404.03 * t);
  const b = 5.13 * s(93.3 + 483202.02 * t) + .28 * s(228.2 + 960400.89 * t) - .28 * s(318.3 + 6003.15 * t) - .17 * s(217.6 - 407332.21 * t);
  const p = .9508 + .0518 * c(135 + 477198.87 * t) + .0095 * c(259.3 - 413335.36 * t) + .0078 * c(235.7 + 890534.22 * t) + .0028 * c(269.9 + 954397.74 * t), r = RE / s(p), e = 23.439;
  return teme(c(b) * c(l), c(e) * c(b) * s(l) - s(e) * s(b), s(e) * c(b) * s(l) + c(e) * s(b)).multiplyScalar(r); }

/* ---------- Earth ---------- */
const U = { sun: { value: V(1, 0, 0) }, day: { value: null }, night: { value: null }, maps: { value: null }, eye: { value: V() } };
const earth = new THREE.Mesh(new THREE.SphereGeometry(RE, 360, 180), new THREE.ShaderMaterial({ uniforms: U,
  vertexShader: `varying vec2 vU; varying vec3 vN, vP; void main(){ vU=uv; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform sampler2D day,night,maps; uniform vec3 sun,eye; varying vec2 vU; varying vec3 vN,vP;
  void main(){ vec3 n=normalize(vN), v=normalize(eye-vP); float mu=dot(n,sun), nv=max(dot(n,v),0.);
    vec3 d=texture2D(day,vU).rgb; d=pow(d,vec3(2.2)); d*=vec3(1.05,1.0,.96);
    vec3 m=texture2D(maps,vU).rgb; float cloud=smoothstep(.12,.95,m.r), sea=m.g;
    float shade=texture2D(maps,vU+vec2(.0009,.0006)).r;
    float lit=smoothstep(-.09,.22,mu)*(.18+.92*max(mu,0.));
    vec3 warm=mix(vec3(1.,.42,.18),vec3(1.),smoothstep(-.02,.3,mu));
    vec3 col=d*1.55*lit*warm*(1.-.38*shade);
    vec3 h=normalize(sun+v); float s=pow(max(dot(n,h),0.),110.)*.6+pow(max(dot(n,h),0.),18.)*.07;
    col+=sea*(1.-cloud)*s*warm*smoothstep(0.,.2,mu)*vec3(1.,.93,.82);
    col=mix(col,vec3(.98)*lit*warm*1.02,cloud*.9);
    vec3 nt=pow(texture2D(night,vU).rgb,vec3(2.2)); float lum=max(nt.r,nt.g*.9); nt*=smoothstep(.03,.22,lum);
    float dark=1.-smoothstep(-.16,.04,mu);
    col+=dark*(1.-cloud*.65)*nt*vec3(1.6,1.18,.72)*1.5+dark*d*vec3(.010,.014,.024);
    float rim=pow(1.-nv,3.2); vec3 air=mix(vec3(.95,.42,.2),vec3(.28,.55,1.),smoothstep(-.08,.28,mu));
    col=mix(col,air*smoothstep(-.07,.25,mu)*.95,rim*.72+.045*smoothstep(-.05,.3,mu));
    col=col/(1.+col*.28)*1.2; gl_FragColor=vec4(pow(col,vec3(1./2.2)),1.); }` }));
earth.scale.y = FLAT; S.add(earth);
/* limb glow: brightness from how low the line of sight passes over the surface */
const AH = .1, air = new THREE.Mesh(new THREE.SphereGeometry(RE + AH, 256, 128), new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform vec3 sun,eye; varying vec3 vP; const float F=${FLAT.toFixed(6)}; const float R0=${RE.toFixed(6)};
  void main(){ vec3 e=eye/vec3(1.,F,1.), p=vP/vec3(1.,F,1.), r=normalize(p-e); float t=max(-dot(e,r),0.); vec3 q=e+r*t; float h=(length(q)-R0)/${AH.toFixed(2)};
    if(h>1.) discard; float a=exp(-max(h,0.)*5.5)*(1.-max(h,0.)); float mu=dot(normalize(q),sun);
    float day=smoothstep(-.2,.18,mu); vec3 c=mix(vec3(1.,.38,.12),mix(vec3(.62,.82,1.),vec3(.16,.42,1.),clamp(h*2.6,0.,1.)),smoothstep(-.1,.16,mu));
    gl_FragColor=vec4(c*a*day*1.15,1.); }` }));
air.scale.y = FLAT; S.add(air);

/* ---------- sky ---------- */
const sky = new THREE.Group(); S.add(sky);
const moon = new THREE.Mesh(new THREE.SphereGeometry(1.7374, 48, 32), new THREE.ShaderMaterial({ uniforms: { sun: U.sun, map: { value: null } }, vertexShader: `varying vec2 vU; varying vec3 vN; void main(){vU=uv;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `uniform sampler2D map;uniform vec3 sun;varying vec2 vU;varying vec3 vN;void main(){float l=smoothstep(-.03,.25,dot(normalize(vN),sun));gl_FragColor=vec4(texture2D(map,vU).rgb*(l*1.15+.015),1.);}` })); S.add(moon);
new THREE.TextureLoader().load('tex/moon.jpg', t => moon.material.uniforms.map.value = t);
const glow = canvasTex(256, 256, (g, w) => { const q = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.07, 'rgba(255,252,240,1)'); q.addColorStop(.12, 'rgba(255,240,205,.5)'); q.addColorStop(.35, 'rgba(255,225,170,.11)'); q.addColorStop(1, 'rgba(255,210,150,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
const sunSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sunSp.scale.setScalar(130); S.add(sunSp);
function stars(rows) {
  const p = [], c = [], s = []; for (const r of rows) { const a = r.ra * RAD, d = r.dec * RAD, v = teme(Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)), m = +r.mag, k = clamp((+r.ci + .3) / 1.9, 0, 1), b = clamp(1.12 - m * .15, .16, 1); p.push(v.x * 900, v.y * 900, v.z * 900); c.push((.72 + .28 * Math.min(1, k * 2)) * b, (.82 + .1 * (1 - Math.abs(k - .35))) * b, (1 - .5 * k) * b); s.push(clamp(3.7 - m * .42, 1.1, 5)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('s', new THREE.Float32BufferAttribute(s, 1));
  const q = new THREE.Points(g, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, uniforms: { dpr: { value: R.getPixelRatio() } }, vertexShader: `attribute float s; attribute vec3 color; varying vec3 vC; uniform float dpr; void main(){vC=color; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=s*dpr;}`, fragmentShader: `varying vec3 vC; void main(){float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vC*smoothstep(1.,.1,r),1.);}` })); q.renderOrder = -9; q.frustumCulled = false; sky.add(q);
}

/* ---------- satellites as points; the graphics card blends between two computed moments ---------- */
const PU = { u: { value: 0 }, h: { value: 60 }, px: { value: 2.4 }, dpr: { value: R.getPixelRatio() }, day: { value: 0 }, sel: { value: -1 }, eye: U.eye };
const pg = new THREE.BufferGeometry(), pts = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: PU, transparent: true, depthWrite: false,
  vertexShader: `attribute vec3 p0,v0,p1,v1,color; attribute vec2 meta; attribute float id; uniform float u,h,px,dpr,day,sel; varying vec3 vC;
  void main(){ float a=u*u,b=a*u; vec3 q=(2.*b-3.*a+1.)*p0+(b-2.*a+u)*h*v0+(-2.*b+3.*a)*p1+(b-a)*h*v1; vec3 w=vec3(q.x,q.z,-q.y)*.001; vC=color;
    bool off=dot(p0,p0)<1.||dot(p1,p1)<1.||meta.x>.5||meta.y>day||abs(id-sel)<.5; vec4 m=viewMatrix*vec4(w,1.);
    gl_Position=off?vec4(2.,2.,2.,1.):projectionMatrix*m; gl_PointSize=dpr*px*clamp(26./(-m.z+5.),.85,2.1); }`,
  fragmentShader: `varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.55,r); if(a<.02) discard; gl_FragColor=vec4(mix(vC,vec3(1.),.35*(1.-r)),a); }` }));
pts.frustumCulled = false; S.add(pts);
let keyA = null, keyB = null, keyC = null, gen = 0, asked = 0, W = null;
const ib = { a: null, b: null };
function setKeys() { for (const [k, n] of [[keyA, '0'], [keyB, '1']]) { const slot = n === '0' ? 'a' : 'b'; if (ib[slot] === k) continue; ib[slot] = k; if (!k.ib) k.ib = new THREE.InterleavedBuffer(k.buf, 6); pg.setAttribute('p' + n, new THREE.InterleavedBufferAttribute(k.ib, 3, 0)); pg.setAttribute('v' + n, new THREE.InterleavedBufferAttribute(k.ib, 3, 3)); } PU.h.value = (keyB.t - keyA.t) / 1000; }
const step = () => clamp(speed * 2, 30, 240) * 1000;
const ask = t => { asked = t; W.postMessage({ t, gen }); };
let pend = [], pendT = null; /* pendT: a time the viewer asked for, shown once its positions are ready */
function jump(t = simT) { gen++; keyC = null; pend = []; ask(t); ask(t + step()); }
function got(d) { if (d.gen !== gen) return; if (pend) { pend.push(d); if (pend.length === 2) { [keyA, keyB] = pend; pend = null; setKeys(); if (pendT !== null) { simT = pendT; pendT = null; if (sel >= 0) { drawOrbit(); liveInfo(); } clock(); } if (!loaded) start(); } return; } keyC = d; }
function advance() { if (!keyA || pend) return; if (simT > keyB.t && keyC) { keyA = keyB; keyB = keyC; keyC = null; setKeys(); } if (simT > keyB.t + 2000 && simT > asked || simT < keyA.t - 5) { jump(); return; } if (!keyC && asked <= keyB.t) ask(keyB.t + step()); }
const hp = V();
/* same blend as the shader, for picking; km -> scene units */
function where(i, out) { const A = keyA.buf, B = keyB.buf, o = i * 6; if (!A[o] && !A[o + 1] || !B[o] && !B[o + 1]) return null; const u = PU.u.value, h = PU.h.value, a = u * u, b = a * u, k0 = 2 * b - 3 * a + 1, k1 = (b - 2 * a + u) * h, k2 = -2 * b + 3 * a, k3 = (b - a) * h, f = j => k0 * A[o + j] + k1 * A[o + 3 + j] + k2 * B[o + j] + k3 * B[o + 3 + j], x = f(0), y = f(1), z = f(2); return out.set(x * .001, z * .001, -y * .001); }

/* ---------- catalog ---------- */
const meta = {};
function useCatalog(rows) {
  rows = rows.concat(debrisRows);
  sats = rows.map(r => { const k = r.NORAD_CAT_ID, m = meta[k] || {}; r.GROUP = r.GROUP || m.GROUP || ''; r.OWNER = r.OWNER || m.OWNER || ''; r.LAUNCH = r.LAUNCH || m.LAUNCH || ''; if (!meta[k]) meta[k] = { GROUP: r.GROUP, OWNER: r.OWNER, LAUNCH: r.LAUNCH };
    const c = classify(r); return { name: r.OBJECT_NAME, id: k, rec: r, ...c, find: (r.OBJECT_NAME + ' ' + c.op + ' ' + k + ' ' + (OWNERS[r.OWNER] || '')).toLowerCase(), day: r.LAUNCH ? Date.parse(r.LAUNCH + 'T00:00Z') / DAY - 20000 : 0 }; });
  N = sats.length; const ep = sats.map(s => Date.parse(s.rec.EPOCH + 'Z')).sort((a, b) => a - b); dataT = ep[N >> 1];
  const col = new Float32Array(N * 3), id = new Float32Array(N), c = new THREE.Color(); sats.forEach((s, i) => { c.set((CATS[s.cat] || DEBRIS).color); col.set([c.r, c.g, c.b], i * 3); id[i] = i; });
  pg.setAttribute('color', new THREE.BufferAttribute(col, 3)); pg.setAttribute('id', new THREE.BufferAttribute(id, 1)); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); pg.setDrawRange(0, N); refilter();
  W.postMessage({ recs: sats.map(s => s.rec) }); jump(); drawCats(); drawList();
}
let mask = null; /* set by lessons: a test that replaces the type filter */
let debrisOn = false, debrisRows = [];
const shown = s => s.cat === 'debris' ? mask ? !!mask.debris && mask(s) : debrisOn : mask ? !mask.debris && mask(s) : !filter.size || filter.has(s.cat);
let nShown = 0;
const live0 = () => N - debrisRows.length; /* satellites, without the debris */
function refilter() { const a = new Float32Array(N * 2); let n = 0; sats.forEach((s, i) => { const ok = shown(s); a[i * 2] = ok ? 0 : 1; a[i * 2 + 1] = s.day; n += ok; }); pg.setAttribute('meta', new THREE.BufferAttribute(a, 2)); nShown = n; const d = debrisOn && !mask ? debrisRows.length : 0; $('count').textContent = mask && mask.debris ? `Showing ${fmt(n)} pieces of debris` : (filter.size || mask ? `Showing ${fmt(n - d)} of ${fmt(live0())}` : `${fmt(live0())} working satellites`) + (d ? ` and ${fmt(d)} pieces of debris` : ''); }

/* ---------- selected satellite ---------- */
const rec = s => s.sr || (s.sr = satellite.json2satrec(s.rec));
function exact(i, ms) { let q; try { q = satellite.propagate(rec(sats[i]), new Date(ms)); } catch (_) { return null; } if (!q || !q.position || !isFinite(q.position.x)) return null; const p = q.position, v = q.velocity; return { p: teme(p.x, p.y, p.z).multiplyScalar(.001), v: teme(v.x, v.y, v.z), raw: p }; }
const frame = V => { const y = V.p.clone().normalize(), z = V.v.clone().cross(y).normalize().negate(), x = y.clone().cross(z).normalize(); return new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)); };
const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(128, 128, g => { g.strokeStyle = '#ff5a26'; g.lineWidth = 9; g.beginPath(); g.arc(64, 64, 50, 0, 7); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 14, 0, 7); g.fill(); }), depthWrite: false, transparent: true, toneMapped: false, sizeAttenuation: false })); ring.visible = false; S.add(ring);
const orbit = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#ff5a26', transparent: true, toneMapped: false, opacity: .85 })); orbit.visible = false; orbit.frustumCulled = false; S.add(orbit);
const foot = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, toneMapped: false, opacity: .5 })); foot.visible = false; foot.frustumCulled = false; S.add(foot);
let orbitT = 0, sunL, skyL;
{ sunL = new THREE.DirectionalLight('#fff6e8', 3); skyL = new THREE.HemisphereLight('#0c0f14', '#7f9fc4', .8); S2.add(sunL, sunL.target, skyL); const e = new THREE.Scene(); e.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: `varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `varying vec3 p;void main(){vec3 c=mix(vec3(.30,.42,.60),vec3(.02,.025,.035),smoothstep(-.35,.05,p.y)); float s=max(dot(p,normalize(vec3(.4,.7,.5))),0.); c+=vec3(1.,.95,.85)*(pow(s,40.)*5.+pow(s,6.)*.35); gl_FragColor=vec4(c,1.);}` }))); const pm = new THREE.PMREMGenerator(R); S2.environment = pm.fromScene(e, .03).texture; }
function drawOrbit() { const s = sats[sel], per = 1440 / +s.rec.MEAN_MOTION * 6e4, n = +s.rec.ECCENTRICITY > .2 ? 720 : 360, a = []; for (let i = 0; i <= n; i++) { const e = exact(sel, simT - per / 2 + per * i / n); if (e) a.push(e.p.x, e.p.y, e.p.z); } orbit.geometry.dispose(); orbit.geometry = new THREE.BufferGeometry(); orbit.geometry.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); orbitT = simT; }
const tracked = e => { const t = Date.parse(e + 'Z'), d = Math.floor((Date.now() - t) / DAY); return new Date(t).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) + (d > 7 ? `, ${fmt(d)} days ago, so its position is less exact` : ''); };
function select(i, close) {
  globe.leave();
  sel = i; PU.sel.value = i; const s = sats[i], r = s.rec, sp = SPEC[s.model]; $('card').hidden = false; ring.visible = orbit.visible = foot.visible = true; drawOrbit();
  $('name').textContent = s.name; $('kind').lastChild.textContent = `${(CATS[s.cat] || DEBRIS).label}, ${s.op}`; $('kind').firstChild.style.setProperty('--c', (CATS[s.cat] || DEBRIS).color); $('what').textContent = s.what;
  const mm = +r.MEAN_MOTION, a = Math.cbrt(398600.4418 / (mm * 2 * Math.PI / 86400) ** 2), e = +r.ECCENTRICITY, lo = a * (1 - e) - 6378.1, hi = a * (1 + e) - 6378.1, per = 1440 / mm;
  const launched = r.LAUNCH ? new Date(r.LAUNCH + 'T12:00').toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : 'Not listed';
  const stand = sp.trust === 'stand', rows = [[s.cat === 'debris' ? 'Broke up' : 'Launched', launched], ['Orbit height', hi - lo < 15 ? `${fmt((lo + hi) / 2)} km` : `${fmt(lo)} to ${fmt(hi)} km`], ['One orbit', per < 200 ? `${fmt(per)} min` : `${fmt(per / 60, 1)} hours`], ['Tilt to equator', `${fmt(+r.INCLINATION, 1)}°`], ['Size', sp.size], ['Mass', sp.mass], ['Registered to', OWNERS[r.OWNER] || r.OWNER || 'Not listed'], ['Catalog number', s.id], ['Last tracked', tracked(r.EPOCH)]];
  $('facts').replaceChildren(...rows.flatMap(([k, v]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = k; d.textContent = v; return [t, d]; }));
  const [h, txt] = TRUST[sp.trust], mp = $('model').lastElementChild; $('model').firstElementChild.textContent = '3D model: ' + h.toLowerCase().replace('nasa 3d', 'NASA 3D'); mp.textContent = (stand && sp.note ? '' : txt + ' ') + (sp.note ? sp.note + ' ' : ''); if (sp.src) { const l = document.createElement('a'); l.href = sp.src; l.textContent = sp.file ? 'Model source' : 'Source'; mp.append(l); } if (sp.ref) { const l = document.createElement('a'); l.href = sp.ref; l.textContent = 'Size and mass source'; mp.append(' ', l); }
  showLook(i); $('card').scrollTop = 0; if (close) goNear(); else if (mode === 'near') goNear(); else buttons(); $('left').classList.remove('open'); $('browse').setAttribute('aria-expanded', 'false'); $('browse').textContent = 'Find'; liveInfo();
}
const addShadow = (l, n) => { l.castShadow = true; l.shadow.mapSize.set(n, n); l.shadow.autoUpdate = false; l.shadow.bias = -.0006; }, fitShadow = (l, dir, r) => { l.position.copy(dir).multiplyScalar(r * 3); const c = l.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = r; c.far = r * 5; c.updateProjectionMatrix(); l.shadow.normalBias = r * .0012; l.shadow.needsUpdate = true; };
addShadow(sunL, innerWidth < 700 ? 1024 : 4096);
/* only the finished model is ever shown; getting its shaders and pictures ready beforehand keeps it from stuttering in */
const withModel = (i, use) => getModel(i).then(async m => { if (!m.failed) await warm(m); use(m); });
const warmed = new WeakSet();
async function warm(m) { const seen = []; m.root.traverse(o => { if (o.isMesh) for (const a of [].concat(o.material)) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'bumpMap']) if (a[k] && a[k].image && !warmed.has(a[k])) { warmed.add(a[k]); seen.push(a[k]); } }); for (let n = 0; n < seen.length; n += 3) { seen.slice(n, n + 3).forEach(t => R.initTexture(t)); await new Promise(r => setTimeout(r, 12)); } }
const getModel = i => loadModel(sats[i].model, sats[i]).catch(e => { if (SPEC[sats[i].model].hd) return loadModel(sats[i].model, sats[i], true); throw e; }).catch(() => { if (sel === i) { $('model').firstElementChild.textContent = '3D model: generic stand-in'; $('model').lastElementChild.textContent = 'NASA’s model of this spacecraft could not be loaded, so a generic satellite is shown. It does not look like the real one.'; } return loadModel('smallwing').then(m => Object.assign(m, { failed: true })); });
/* the rotating view in the panel: drawn by the main renderer into a corner, then copied to the panel's own canvas before the main picture is drawn */
let lookSun; const S3 = new THREE.Scene(), C3 = new THREE.PerspectiveCamera(32, 1.6, .1, 1e4), lc = $('lookc'), lg = lc.getContext('2d'), keepM = new Set(Object.values(M)); let look = null, spin = .7, spinning = false, shadeN = 0;
{ const a = new THREE.DirectionalLight('#fff6e8', 2.6); a.position.set(2, 3, 2.5); addShadow(a, 1024); lookSun = a; S3.add(a, new THREE.HemisphereLight('#dfe8f2', '#6f7f90', .7)); S3.environment = S2.environment; }
function dropLook() { if (!look) return; S3.remove(look.root); if (!look.file) look.root.traverse(m => { if (m.isMesh) { m.geometry.dispose(); if (!keepM.has(m.material)) { m.material.map?.dispose(); m.material.dispose(); } } }); look = null; lg.clearRect(0, 0, lc.width, lc.height); }
function showLook(i) { dropLook(); spinning = false; const cap = $('look').lastElementChild; cap.textContent = 'Loading the 3D model'; withModel(i, m => { if (sel !== i) return; dropLook(); look = m; look.file = !m.failed && !!SPEC[sats[i].model].file; if (!spinning) spin = SPEC[sats[i].model].yaw ? -1.1 : .7; spinning = true; const z = new THREE.Box3().setFromObject(m.root).getSize(V()); look.hy = z.y / 2; look.hr = Math.hypot(z.x, z.z) / 2; S3.add(m.root); fitShadow(lookSun, V(2, 3, 2.5).normalize(), m.radius); cap.textContent = m.failed ? 'Generic stand-in' : TRUST[SPEC[sats[i].model].trust][0]; }); }
function drawLook(dt) { if (!look || mode === 'near' || $('card').hidden) return; const w = lc.clientWidth, h = lc.clientHeight, k = R.getPixelRatio(); if (!w || !h) return; const W2 = Math.round(w * k), H2 = Math.round(h * k); if (lc.width !== W2 || lc.height !== H2) { lc.width = W2; lc.height = H2; }
  if (!calm) spin += dt * .00035; const r = look.radius; C3.aspect = w / h; C3.near = r * .05; C3.far = r * 20; C3.position.set(Math.cos(spin) * .9, .42, Math.sin(spin) * .9).normalize().multiplyScalar(Math.max((look.hy + look.hr * .38) / .287, look.hr / (.287 * w / h)) * 1.06 + look.hr * .35); C3.lookAt(0, 0, 0); C3.updateProjectionMatrix(); look.root.traverse(m => { if (m.material) m.material.envMapIntensity = .85; });
  R.setViewport(0, 0, w, h); R.setScissor(0, 0, w, h); R.setScissorTest(true); R.setClearColor(0, 0); R.clear(); R.render(S3, C3); lg.clearRect(0, 0, W2, H2); lg.drawImage(cv, 0, cv.height - H2, W2, H2, 0, 0, W2, H2); R.setScissorTest(false); R.setViewport(0, 0, innerWidth, innerHeight); R.setClearColor(0, 1); }
const buttons = () => { $('look').hidden = mode === 'near'; $('near').hidden = mode === 'near'; $('far').textContent = mode === 'near' ? 'Back to Earth view' : 'Center on it'; };
function deselect() { if (mode === 'near') goEarth(); sel = -1; dropLook(); PU.sel.value = -1; $('card').hidden = true; ring.visible = orbit.visible = foot.visible = false; }
function pose() { return { p: C.position.clone(), q: C.quaternion.clone() }; }
function startFly(ms) { fly = calm ? null : { from: pose(), t: 0, ms }; }
function goNear() {
  const i = sel; startFly(C.position.length() < 12 ? 3800 : 3200); mode = 'near'; buttons(); idle = 0;
  if (modelNow) { S2.remove(modelNow.root); modelNow = null; }
  const sp = SPEC[sats[i].model], fit = innerWidth < 860 ? 4.2 : 3, e = exact(i, simT); near.d = near.td = (sp.len || 10) * .6 * fit;
  if (e) { /* finish on the side we come from, or the sunlit side when coming from straight above */ const F = frame(e).transpose(), l = U.sun.value.clone().applyMatrix4(F), d = C.position.clone().sub(e.p).normalize().applyMatrix4(F), side = C.position.length() > 12 && Math.hypot(d.x, d.z) > .35; near.az = near.taz = side ? Math.atan2(d.z, d.x) : Math.atan2(l.z, l.x) + .5; near.el = near.tel = side ? clamp(Math.asin(clamp(d.y, -1, 1)), .15, .7) : .45; }
  withModel(i, m => { if (sel !== i || mode !== 'near') return; if (modelNow) S2.remove(modelNow.root); modelNow = m; S2.add(m.root); near.td = m.radius * fit; shadeN = 0; if (!fly || fly.t < 300) near.d = near.td; });
}
function goEarth() { const p = C.position.clone(); startFly(1800); if (fly) fly.out = true; mode = 'earth'; buttons(); centre(p.normalize()); if (modelNow) { S2.remove(modelNow.root); modelNow = null; } }
function centre(dir) { const v = dir.clone(); if (lock) v.applyAxisAngle(V(0, 1, 0), -gm); cam.taz = cam.az = Math.atan2(v.x, v.z); cam.tel = cam.el = Math.asin(clamp(v.y, -1, 1)); }

function liveInfo() {
  if (sel < 0) return; const e = exact(sel, simT); if (!e) { $('alt').textContent = 'No data'; $('vel').textContent = $('pos').textContent = $('lit').textContent = '–'; return; }
  const g = satellite.eciToGeodetic(e.raw, satellite.gstime(new Date(simT))), la = g.latitude / RAD, lo = g.longitude / RAD; $('alt').textContent = `${fmt(g.height)} km`; $('vel').textContent = `${fmt(e.v.length() * 3600)} km/h`;
  $('pos').textContent = `${Math.abs(la).toFixed(1)}°${la < 0 ? 'S' : 'N'} ${Math.abs(lo).toFixed(1)}°${lo < 0 ? 'W' : 'E'}`; $('lit').textContent = shadow(e.p) < .5 ? 'In shadow' : 'In sunlight';
}
/* 0 in Earth's shadow, 1 in sunlight */
function shadow(p) { const s = U.sun.value, d = p.dot(s); if (d > 0) return 1; const m = p.clone().addScaledVector(s, -d).length(); return clamp((m - RE + .02) / .04, 0, 1); }

/* ---------- lists ---------- */
const PICKS = [['ISS (ZARYA)', 'Space Station'], ['CSS (TIANHE)', 'Tiangong station'], ['HST', 'Hubble Space Telescope'], [/^STARLINK-3[5-8]\d{3}$/, 'A Starlink V2 Mini'], [/^STARLINK-40\d{3}$/, 'A Starlink V3'], [/^SPACEMOBILE-00[6-9]/, 'A BlueBird phone satellite'], ['GOES 19', 'GOES weather satellite'], [/^NAVSTAR 8\d/, 'A GPS satellite']];
const li = (i, label, sub) => { const b = document.createElement('button'), d = document.createElement('i'), s = document.createElement('span'), t = document.createElement('b'); d.className = 'dot'; d.style.setProperty('--c', (CATS[sats[i].cat] || DEBRIS).color); s.textContent = label; t.textContent = sub; b.append(d, s, t); b.onpointerenter = () => { if (SPEC[sats[i].model].file) loadModel(sats[i].model, sats[i]).catch(() => { }); }; b.onclick = () => { if (sats[i].cat === 'debris') { if (!debrisOn) { debrisOn = true; refilter(); drawCats(); } } else if (filter.size && !filter.has(sats[i].cat)) { filter.clear(); refilter(); drawCats(); } select(i, true); }; return b; };
function drawList() { const q = $('q').value.trim().toLowerCase(), L = $('list'); if (!q) { L.replaceChildren(...PICKS.map(([p, l]) => { const i = sats.findIndex(s => typeof p === 'string' ? s.name === p : p.test(s.name)); return i < 0 ? '' : li(i, l, ''); })); $('cats').hidden = false; drawCats(); return; }
  const w = q.split(/\s+/), alias = { iss: 'iss (zarya)', hubble: 'hst', gps: 'navstar', tiangong: 'css (tianhe)', leo: 'kuiper' }, a = alias[q], hit = []; let n = 0; sats.forEach((s, i) => { if (w.every(x => s.find.includes(x)) || a && s.find.includes(a)) { n++; const nm = s.name.toLowerCase(); hit.push([a && nm.startsWith(a) ? -1 : nm === q ? 0 : nm.startsWith(q) ? 1 : nm.includes(q) ? 2 : 3, i]); } }); hit.sort((x, y) => x[0] - y[0]);
  L.replaceChildren(...hit.slice(0, 60).map(h => li(h[1], sats[h[1]].name, sats[h[1]].id))); $('cats').hidden = $('debris').hidden = true; $('hint').textContent = n ? n > 60 ? `First 60 of ${fmt(n)} matches` : `${fmt(n)} match${n > 1 ? 'es' : ''}` : 'No satellite matches. Try an operator, such as SpaceX or Planet.'; }
/* after picking a type: leave any close-up and stand far enough back to see all of them */
function showTypes() { const base = innerWidth < 860 ? 31 : 25, want = filter.has('comms') ? 105 : filter.has('nav') ? 75 : base; if (mode === 'near') cam.d = cam.td = want; else if (want > base ? cam.td < want : cam.td > 60) cam.td = want; if (sel >= 0 && !shown(sats[sel])) deselect(); else if (mode === 'near') goEarth(); }
function drawCats() { const n = {}; sats.forEach(s => n[s.cat] = (n[s.cat] || 0) + 1); { const b = $('debris'); b.hidden = !debrisRows.length; b.setAttribute('aria-pressed', debrisOn); b.lastElementChild.textContent = fmt(debrisRows.length); } $('cats').className = filter.size ? 'some' : ''; if (!$('q').value.trim()) $('hint').textContent = filter.size ? 'Click any dot to see that satellite. Click a type again to clear it.' : 'Pick types to show only those.'; $('cats').replaceChildren(...Object.entries(CATS).map(([k, c]) => { const b = document.createElement('button'); b.setAttribute('aria-pressed', filter.has(k)); b.innerHTML = `<i class="dot" style="--c:${c.color}"></i><span>${c.label}</span><b>${fmt(n[k] || 0)}</b>`; b.onclick = () => { globe.leave(); const on = !filter.has(k); on ? filter.add(k) : filter.delete(k); refilter(); drawCats(); if (on) showTypes(); $('cats').querySelectorAll('button')[Object.keys(CATS).indexOf(k)].focus(); }; return b; })); }

$('debris').onclick = () => { globe.leave(); debrisOn = !debrisOn; refilter(); drawCats(); if (debrisOn && mode === 'near') goEarth(); if (!debrisOn && sel >= 0 && sats[sel].cat === 'debris') deselect(); };

/* ---------- time controls ---------- */
const icon = () => { $('play').innerHTML = playing ? '<svg viewBox="0 0 18 18"><path d="M3 2h4v14H3zM11 2h4v14h-4z"/></svg>' : '<svg viewBox="0 0 18 18"><path d="M4 1l12 8-12 8z"/></svg>'; $('play').setAttribute('aria-label', playing ? 'Pause' : 'Play'); };
const local = ms => { const d = new Date(ms); return new Date(ms - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
let dragging = false;
function setTime(ms) { live = false; pendT = ms; jump(ms); }
function clock() { if (document.activeElement !== $('when')) $('when').value = local(simT); if (!dragging && pendT === null) $('slide').value = (simT - anchor) / 6e4; $('now').classList.toggle('on', live && playing && speed === 1);
  const d = (simT - dataT) / DAY, a = Math.abs(d), when = new Date(dataT).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }), h = a < 1 ? `${Math.max(1, Math.round(a * 24))} hour${Math.round(a * 24) > 1 ? 's' : ''}` : `${fmt(a, a < 10 ? 1 : 0)} days`;
  $('agetext').textContent = `Orbit data from ${when}. ` + (a < 3 ? `This moment is ${h} ${d < 0 ? 'before' : 'after'} it.` : a < 14 ? `This moment is ${h} away, so low satellites may be off by tens of km or more.` : `This moment is ${h} away, so positions are not reliable.`); $('age').className = a < 3 ? '' : 'warn'; }
$('play').onclick = () => { playing = !playing; live = false; icon(); clock(); };
$('speed').onchange = e => { speed = +e.target.value; live = false; playing = true; icon(); jump(pendT === null ? simT : pendT); clock(); };
$('now').onclick = () => { speed = 1; $('speed').value = '1'; playing = true; anchor = Date.now(); setTime(anchor); live = true; icon(); clock(); };
$('when').onchange = e => { const t = new Date(e.target.value).getTime(); if (isFinite(t)) { anchor = t; setTime(t); } };
let last = 0; $('slide').oninput = e => { dragging = true; const n = performance.now(); if (n - last > 60) { last = n; setTime(anchor + e.target.value * 6e4); } };
$('slide').onchange = e => { dragging = false; setTime(anchor + e.target.value * 6e4); e.target.blur(); };
let lock = false, gm = 0; $('lock').onchange = e => { const d = C.position.clone().normalize(); lock = e.target.checked; centre(d); };
$('q').oninput = drawList; $('browse').onclick = () => { const o = $('left').classList.toggle('open'); $('browse').setAttribute('aria-expanded', o); $('browse').textContent = o ? 'Close' : 'Find'; };
$('close').onclick = deselect; $('near').onclick = $('look').onclick = goNear; $('far').onclick = () => { if (mode === 'near') { goEarth(); return; } const e = exact(sel, simT); if (e) { startFly(1200); centre(e.p.clone().normalize()); cam.d = cam.td = Math.max(cam.td, e.p.length() * 1.7); } };
$('fresh').onclick = () => $('dfresh').showModal(); $('about').onclick = () => $('dabout').showModal();
$('file').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const rows = csv(await f.text()); const need = ['OBJECT_NAME', 'EPOCH', 'MEAN_MOTION', 'ECCENTRICITY', 'INCLINATION', 'RA_OF_ASC_NODE', 'ARG_OF_PERICENTER', 'MEAN_ANOMALY', 'NORAD_CAT_ID', 'BSTAR']; if (!rows.length || need.some(k => !(k in rows[0]))) throw 0; deselect(); useCatalog(rows); clock(); $('fmsg').textContent = `Loaded ${fmt(rows.length)} satellites.`; } catch (_) { $('fmsg').textContent = 'That file isn’t a CelesTrak CSV. On CelesTrak, download the active satellites with the CSV format.'; } };

/* ---------- pointer ---------- */
const P = new Map(); let moved = 0, pinch = 0, mouse = null;
const cur = () => mode === 'near' ? near : cam;
function zoom(f) { if (held) return; const k = cur(); idle = 0; if (mode === 'near') { const r = modelNow ? modelNow.radius : 5; near.td = clamp(near.td * f, r * 1.15, 3e7); } else cam.td = RE + clamp((k.td - RE) * f, .35, 400); }
function turn(dx, dy) { const k = cur(), s = mode === 'near' ? .006 : .0052 * clamp((cam.d - RE) / 14, .04, 1.2); k.taz -= dx * s; k.tel = clamp(k.tel + dy * s, -1.5, 1.5); idle = 0; }
cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 1) moved = 0; cv.classList.add('drag'); tip(-1); if (P.size === 2) { const a = [...P.values()]; pinch = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); moved = 99; } };
cv.onpointermove = e => { const p = P.get(e.pointerId); if (!p) { mouse = e.pointerType === 'mouse' ? [e.clientX, e.clientY] : null; return; } const dx = e.clientX - p[0], dy = e.clientY - p[1]; P.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy); if (P.size === 1) { if (moved > 4) turn(dx, dy); } else if (P.size === 2) { const a = [...P.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (d > 0) zoom(pinch / d); pinch = d; } };
cv.onpointerup = cv.onpointercancel = e => { const click = P.size === 1 && moved < 6 && e.type === 'pointerup'; P.delete(e.pointerId); cv.classList.remove('drag'); if (click) { const i = pick(e.clientX, e.clientY, e.pointerType === 'mouse' ? 11 : 24); if (i >= 0) select(i); } };
cv.onpointerleave = () => { mouse = null; tip(-1); };
cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -120, 120) * .0022)); }, { passive: false });
cv.onkeydown = e => { const k = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key]; if (k) { turn(...k); e.preventDefault(); } else if (e.key === '+' || e.key === '=') zoom(.8); else if (e.key === '-') zoom(1.25); else if (e.key === ' ') { $('play').click(); e.preventDefault(); } else if (e.key === 'Escape' && sel >= 0) deselect(); };
function pick(x, y, r) { if (!pts.visible || !keyA || !keyB || pend) return -1; let best = r * r, bi = -1; const M = new THREE.Matrix4().multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse), w = innerWidth / 2, h = innerHeight / 2, eye = C.position, q = V(), today = PU.day.value;
  for (let i = 0; i < N; i++) { const s = sats[i]; if (!shown(s) || s.day > today || i === sel || !where(i, hp)) continue; q.copy(hp).applyMatrix4(M); if (q.z > 1 || q.z < -1) continue; const dx = (q.x + 1) * w - x, dy = (1 - q.y) * h - y, d = dx * dx + dy * dy; if (d < best) { const v = hp.clone().sub(eye), L = v.length(), t = -eye.dot(v) / L; if (t > 0 && t < L && Math.sqrt(Math.max(0, eye.lengthSq() - t * t)) < RE) continue; best = d; bi = i; } } return bi; }
function tip(i) { const t = $('tip'); hover = i; cv.classList.toggle('hit', i >= 0); if (i < 0 || !mouse) { t.style.display = 'none'; return; } t.style.display = 'block'; t.textContent = sats[i].name; const w = t.offsetWidth; t.style.left = Math.min(mouse[0] + 14, innerWidth - w - 8) + 'px'; t.style.top = mouse[1] - 34 + 'px'; }

/* ---------- frame ---------- */
/* a slow computer draws the close-up films with fewer dots, so they stay smooth */
const pace = (() => {
let sharp = 1, cap = 1, calm = 0, late = 0, seen = 0, rest = 0, wasOver = null;
return (ms, over) => {
  if (over !== wasOver) { wasOver = over; rest = 12; late = seen = 0; cap = 1; calm = 0; if (!over && sharp < 1) { sharp = 1; R.setPixelRatio(Math.min(devicePixelRatio, 2)); } }
  if (!over || globe.full || document.hidden || ms > 1500 || rest-- > 0) return;
  seen++; late += ms; if (late < 500 || seen < 4) return;
  const mean = late / seen, was = sharp; late = seen = 0;
  if (mean > 25) { if (++calm < 0) cap = Math.max(.5, sharp / 1.25); calm = 0; sharp = Math.max(.5, sharp * Math.max(.6, Math.sqrt(19 / mean))); }
  else if (mean < 18.5 && sharp < cap && ++calm > 6) { sharp = Math.min(cap, sharp * 1.25); calm = -8; }
  if (sharp !== was) { rest = 3; R.setPixelRatio(Math.min(devicePixelRatio, 2) * sharp); }
};
})();
function size() { R.setSize(innerWidth, innerHeight, false); C.aspect = C2.aspect = innerWidth / innerHeight; const f = C.aspect < .8 ? 58 : 45; C.fov = C2.fov = f; C2.updateProjectionMatrix(); }
addEventListener('resize', size); size();
const X = new THREE.Matrix4(), O = V(), up = V(0, 1, 0); let prev = performance.now(), slow = 0, fc = 0;
function target() { /* where the camera should be this frame */
  if (held) return { p: held.p.clone(), q: held.q.clone() };
  if (mode === 'near' && sel >= 0) { const e = exact(sel, simT); if (e) { const F = frame(e), o = V(Math.cos(near.el) * Math.cos(near.az), Math.sin(near.el), Math.cos(near.el) * Math.sin(near.az)).multiplyScalar(near.d).applyMatrix4(F), y = V(0, 1, 0).applyMatrix4(F); X.lookAt(o, V(), y); return { p: e.p.clone().addScaledVector(o, 1e-6), q: new THREE.Quaternion().setFromRotationMatrix(X), o, e, F }; } }
  const p = V(Math.cos(cam.el) * Math.sin(cam.az), Math.sin(cam.el), Math.cos(cam.el) * Math.cos(cam.az)).multiplyScalar(cam.d); if (lock) p.applyAxisAngle(up, gm); X.lookAt(p, V(), up); return { p, q: new THREE.Quaternion().setFromRotationMatrix(X) }; }
let ox = null, oy = 0, held = null, zoomNow = 1; /* held: a fixed camera a lesson asks for, {p, q, zoom} */
function shift(dt) { /* glide the view centre so side panels don't cover the subject */ const w = innerWidth, h = innerHeight, wide = w > 860, card = !$('card').hidden || !$('learn').hidden, les = !$('learn').hidden, tx = les ? 0 : wide ? card ? -22 : 150 : 0, ty = les ? -$('learn').offsetHeight / 2 + (wide ? 0 : 26) : wide ? -30 : card ? -h * .23 : 0, k = ox === null || calm ? 1 : 1 - Math.exp(-dt / 320); ox = (ox ?? tx) + (tx - (ox ?? tx)) * k; oy += (ty - oy) * k; for (const c of [C, C2]) c.setViewOffset(w, h, -ox, -oy, w, h); }
const ease = (u, a, b) => { const x = clamp((u - a) / (b - a), 0, 1); return x * x * x * (x * (6 * x - 15) + 10); };
/* Flight to a satellite: the camera swings gently onto the straight line it will finish on, already facing the satellite,
   and glides in along that line, distance shrinking evenly on a log scale. From one satellite to another it lifts off first.
   Flight away: straight up, slow start. */
function flight(g, u) {
  const a = fly.from, Q = () => new THREE.Quaternion(), turnTo = (d0, d1, k) => Q().slerpQuaternions(Q(), Q().setFromUnitVectors(d0, d1), k);
  if (g.e) {
    const c = g.e.p, d1 = g.o.clone().normalize(), D1 = g.o.length() * 1e-6, la = a.p.length(), low = la < 12, top = low ? Math.max(la, c.length()) + .8 + 2.2 * a.p.angleTo(c) : la;
    const b = c.dot(d1), D0 = -b + Math.sqrt(Math.max(b * b + top * top - c.lengthSq(), 1)), D = D0 * Math.pow(D1 / D0, ease(u, .42, 1)), line = c.clone().addScaledVector(d1, D), w = ease(u, 0, .56);
    const na = a.p.clone().normalize(), p = w >= 1 ? line : na.clone().applyQuaternion(turnTo(na, line.clone().normalize(), w)).multiplyScalar(la + (line.length() - la) * w); const q = a.q.clone().slerp(g.q, w), fwd = V(0, 0, -1).applyQuaternion(q), aim = c.clone().multiplyScalar(w).sub(p).normalize(); return { p, q: turnTo(fwd, aim, low ? ease(u, 0, .45) : 1).multiply(q) }; /* aim slides from Earth's centre to the satellite */
  }
  const la = a.p.length(), lb = g.p.length(), s = ease(u, 0, 1), k = fly.out ? (Math.pow(400, s) - 1) / 399 : s, na = a.p.clone().normalize();
  return { p: na.clone().applyQuaternion(turnTo(na, g.p.clone().normalize(), s)).multiplyScalar(la + (lb - la) * k), q: a.q.clone().slerp(g.q, s) };
}
function tick(now) {
  requestAnimationFrame(tick); const dt = Math.min(100, now - prev); pace(now - prev, !!globe.over); prev = now; if (pendT === null) { if (live) simT = Date.now(); else if (playing) simT += dt * speed; }
  advance(); const date = new Date(simT); gm = satellite.gstime(date); earth.rotation.y = gm; U.sun.value.copy(sunDir(simT)); PU.day.value = simT / DAY - 20000; PU.u.value = clamp((simT - keyA.t) / (keyB.t - keyA.t), 0, 1);
  idle += dt; if (mode === 'earth' && idle > 4000 && !calm && sel < 0 && $('learn').hidden && P.size === 0) cam.taz += dt * .000012; const e1 = 1 - Math.exp(-dt / 90); for (const k of [cam, near]) { k.az += (k.taz - k.az) * e1; k.el += (k.tel - k.el) * e1; k.d *= Math.pow(k.td / k.d, e1); }
  globe.onTick(dt); /* lessons move things and the camera first, so both belong to the same moment */
  const g = target(); let off = g.o;
  if (fly) { fly.t += dt; const u = fly.t / fly.ms; if (u >= 1) fly = null; else { const f = flight(g, u); g.p = f.p; g.q = f.q; off = g.e ? g.p.clone().sub(g.e.p).multiplyScalar(1e6) : null; } }
  C.position.copy(g.p); C.quaternion.copy(g.q); const alt = Math.max(.02, C.position.length() - RE); shift(dt); { const z = held ? held.zoom : 1; zoomNow *= Math.pow(z / zoomNow, calm ? 1 : 1 - Math.exp(-dt / (held && fly ? 900 : 260))); C.zoom = zoomNow; } C.near = clamp(alt * .12, .004, 5); C.far = 2000; C.updateProjectionMatrix(); C.updateMatrixWorld(); U.eye.value.copy(C.position);
  sky.position.copy(C.position); sunSp.position.copy(C.position).addScaledVector(U.sun.value, 1000); moon.position.copy(moonPos(simT)); moon.lookAt(0, 0, 0); moon.rotateY(-Math.PI / 2);
  PU.px.value += ((mode === 'near' ? 1.7 : filter.size || mask ? nShown < 1500 ? 4.6 : 3.1 : 2.3) - PU.px.value) * (1 - Math.exp(-dt / 300));
  let e = null; if (sel >= 0) { e = g.e || exact(sel, simT); if (e) { const dd = C.position.distanceTo(e.p), far = dd > .25; ring.position.copy(e.p); ring.scale.setScalar(.026); ring.visible = far; orbit.visible = dd > .02; foot.visible = far; if (Math.abs(simT - orbitT) > 24e4 * Math.max(1, speed / 60)) drawOrbit(); if (foot.visible) { const l = e.p.length(), th = Math.acos(clamp(RE / l, 0, 1)), n = e.p.clone().normalize(), a = n.clone().cross(Math.abs(n.y) > .9 ? V(1, 0, 0) : up).normalize(), b = n.clone().cross(a), v = []; for (let i = 0; i < 96; i++) { const f = i / 96 * 6.28318, q = n.clone().multiplyScalar(Math.cos(th)).addScaledVector(a, Math.sin(th) * Math.cos(f)).addScaledVector(b, Math.sin(th) * Math.sin(f)).multiplyScalar(RE + .012); v.push(q.x, q.y * FLAT, q.z); } if (!foot.geometry.attributes.position) foot.geometry.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); else { foot.geometry.attributes.position.array.set(v); foot.geometry.attributes.position.needsUpdate = true; } } } }
  globe.onDraw(); drawLook(dt); R.clear(); R.render(S, C);
  { const w = $('wait'), on = mode === 'near' && !fly && !modelNow && sel >= 0; if (w.hidden === on) w.hidden = !on; if (on) { const p = PROGRESS[fileOf(SPEC[sats[sel].model] || {})]; w.textContent = p > 0 && p < 1 ? `Loading the 3D model, ${Math.round(p * 100)}%` : 'Loading the 3D model'; } }
  if (mode === 'near' && modelNow && off && g.e && off.length() < 2e6) { const d = off.length(), r = modelNow.radius; modelNow.root.quaternion.setFromRotationMatrix(g.F); const l = U.sun.value.clone().applyMatrix4(g.F.clone().transpose()); modelNow.track.rotation.z = Math.atan2(-l.x, l.y); if (SPEC[sats[sel].model].yaw) modelNow.root.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(-l.x, -l.z))); const sh = shadow(g.e.p), dayside = clamp(g.e.p.clone().normalize().dot(U.sun.value) + .25, 0, 1); if (shadeN++ % 8 === 0) fitShadow(sunL, U.sun.value, r); sunL.intensity = 3.1 * sh; skyL.position.copy(g.e.p).normalize(); skyL.intensity = .1 + .55 * (1 - sh) + .8 * dayside * clamp(1.6 - (g.e.p.length() - RE) / 12, .15, 1); modelNow.root.traverse(m => { if (m.material) m.material.envMapIntensity = .4 + .47 * sh; });
    C2.position.copy(off); C2.quaternion.copy(C.quaternion); C2.near = Math.max(d - r * 1.3, d * .02); C2.far = d + r * 1.5; C2.updateProjectionMatrix(); R.clearDepth(); R.render(S2, C2); }
  if (globe.over) { const o = globe.over, off = C.position.clone().sub(o.at).multiplyScalar(1e6), d = off.length(); if (d < 3e5) { C2.position.copy(off); C2.quaternion.copy(C.quaternion); C2.near = clamp(d * .008, .2, 500); C2.far = 7e4 + d * 2; C2.zoom = C.zoom; C2.updateProjectionMatrix(); C2.zoom = 1; R.clearDepth(); R.render(o.scene, C2); FX.glare(R, o.scene.glare); } }
  if (now - slow > 250) { slow = now; clock(); liveInfo(); }
  if (mouse && ++fc % 5 === 0 && !P.size) tip(pick(...mouse, 9));
}

/* ---------- what lessons.js may use ---------- */
let wasLive = true;
const fit = () => $('learn').hidden ? 1 : innerWidth <= 860 ? 1.75 : 1.28; /* stand further back when a lesson's panel covers the bottom of the screen */
const globe = window.globe = {
  S, C, V, RE, FLAT, RAD, exact, calm, teme, over: null, /* over: {scene, at}: a scene in metres around the point `at`, drawn on top */ get env() { return S2.environment; }, get sun() { return U.sun.value; }, leave() { }, onTick() { }, onDraw() { }, get sats() { return sats; }, get t() { return simT; }, get gm() { return gm; }, get fly() { return fly; },
  turnAt: ms => satellite.gstime(new Date(ms)),
  begin() { debrisOn = false; wasLive = live; if (sel >= 0) deselect(); filter.clear(); refilter(); drawCats(); $('left').classList.remove('open'); $('browse').setAttribute('aria-expanded', 'false'); $('browse').textContent = 'Find'; },
  end() { if (wasLive) $('now').onclick(); },
  /* look from distance d (thousands of km) and angle el; az is optional */
  view(d, el, az) { idle = 0; cam.td = d * fit(); cam.tel = el; if (az !== undefined) { cam.taz = az; while (cam.az - az > Math.PI) cam.az -= 2 * Math.PI; while (az - cam.az > Math.PI) cam.az += 2 * Math.PI; } },
  dist(d) { cam.td = d * fit(); },
  /* flat direction from Earth's centre to where the camera is heading */
  facing() { const v = V(Math.sin(cam.taz), 0, Math.cos(cam.taz)); return lock ? v.applyAxisAngle(V(0, 1, 0), gm) : v; },
  sunEquator(turn) { return U.sun.value.clone().setY(0).normalize().applyAxisAngle(V(0, 1, 0), turn); },
  fixed(h) { if (!h && !held) return; if (!h || !held) { startFly(1600); if (!h) { const d = C.position.clone().normalize(); held = null; centre(d); return; } } held = h; },
  mask(f) { if (!f && !mask) return 0; mask = f; refilter(); return nShown; },
  dots(on) { pts.visible = on; },
  lock(on) { if (lock !== on) { $('lock').checked = on; $('lock').onchange({ target: { checked: on } }); } },
  speed(n) { if (speed === n && playing) return; $('speed').value = String(n); $('speed').onchange({ target: { value: n } }); }
};

/* ---------- start ---------- */
let startWith = {};
function start() { loaded = true; const s = U.sun.value.copy(sunDir(simT)); const v = s.clone().applyAxisAngle(up, .75); cam.az = cam.taz = Math.atan2(v.x, v.z); cam.d = cam.td = innerWidth < 860 ? 31 : 25; if (startWith.az) Object.assign(cam, startWith.az); icon(); clock(); requestAnimationFrame(t => { prev = t; tick(t); $('load').classList.add('off'); }); if (startWith.sel) { const i = sats.findIndex(s => s.id === startWith.sel); if (i >= 0) select(i, startWith.near); } window.app = { get model() { return modelNow; }, select: (n, c) => select(sats.findIndex(s => s.name === n), c), get sats() { return sats; }, setTime, get cam() { return cur(); }, exact, where, get mode() { return mode; }, info: R.info, get fly() { return fly; }, get model() { return modelNow; }, sunDir, moonPos, C, get t() { return simT; }, get keys() { return keyA && keyA.t; } }; }
async function boot(d) {
  startWith = d || {}; if (startWith.t) { simT = anchor = startWith.t; live = false; } if (startWith.speed) { speed = startWith.speed; $('speed').value = String(speed); } if (startWith.paused) playing = false; if (startWith.filter) filter = new Set(startWith.filter);
  try { W = new Worker('worker.js?v=10'); W.onmessage = e => got(e.data); W.onerror = e => { $('msg').textContent = 'The orbit calculator could not start. Reload the page to try again.'; };
    const [a, db, b, dy, nt, mp] = await Promise.all([text('data/satellites.csv', 'sats'), text('data/debris.csv', 'debris').catch(() => ''), text('data/stars.csv', 'stars'), tex(small ? 'tex/day4k.jpg' : 'tex/day8k.jpg', 'day'), tex('tex/night4k.jpg', 'night'), tex('tex/maps4k.jpg', 'maps')]);
    U.day.value = dy; U.night.value = nt; U.maps.value = mp; stars(csv(b)); $('msg').textContent = 'Working out positions'; debrisRows = db ? csv(db).map(r => ({ ...r, LAUNCH: BREAKUPS[r.GROUP][0] })) : []; useCatalog(csv(a));
  } catch (e) { console.error(e); $('msg').textContent = 'Some files did not load. Check your connection and reload the page.'; } }
window.claude?.hot?.snapshot(() => ({ t: live ? 0 : simT, speed, paused: !playing, filter: [...filter], sel: sel >= 0 ? sats[sel].id : null, near: mode === 'near', az: { az: cam.az, taz: cam.az, el: cam.el, tel: cam.el, d: cam.d, td: cam.d } }));
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot({});
}
