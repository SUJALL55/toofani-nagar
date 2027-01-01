// Toofan Nagar: fetches models and textures, then starts the game scripts in order.
const ASSETS = { bin: {}, tex: {}, people: null, cars: null, surf: null, small: matchMedia('(pointer:coarse)').matches || /[?&]phone\b/.test(location.search) }; // small: phones and tablets get lighter files and drawing
// Three levels of picture. Low is for weak laptops and phones, HDRI is the balanced one lit by a high-range sky, Ultra is everything.
// The first visit picks a level from the graphics chip. A level that crashed, or never finished loading, is not used again until chosen by hand.
const LEVELS = ['low', 'hdri', 'ultra'];
{ const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, put = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { } }, nav = navigator;
  let chip = '', ok = false; try { const g = document.createElement('canvas').getContext('webgl2'); if (g) { ok = true; const x = g.getExtension('WEBGL_debug_renderer_info'); chip = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); const l = g.getExtension('WEBGL_lose_context'); l && l.loseContext(); } } catch (e) { }
  ASSETS.can3d = ok; ASSETS.chip = chip; ASSETS.software = /swiftshader|llvmpipe|softpipe|basic render|software/i.test(chip);
  ASSETS.guess = (chip, mem, cores, phone) => { const weakPC = (mem && mem <= 4) || (cores && cores <= 2);
    if (/swiftshader|llvmpipe|softpipe|basic render|software/i.test(chip)) return 0;
    if (phone) return (mem && mem < 4) || (!/iPhone|iPad|Mac/.test(nav.userAgent) && cores && cores < 6) ? 0 : 1;
    if (/RTX|GTX 1[06]\d\d|Radeon (RX|Pro)|Arc\b.*[AB]\d{3}|Apple M\d/i.test(chip)) return weakPC ? 1 : 2;
    return weakPC || /Intel.*\b(U?HD|GMA)\b|Mali|Adreno|PowerVR|GeForce (GT |MX1|[6-9]\d\d)|Radeon (HD|R[2-7]\b)/i.test(chip) ? 0 : 1; };
  const was = get('toofan-gfx'), pref = was === 'high' ? 2 : LEVELS.indexOf(was), auto = ASSETS.guess(chip, nav.deviceMemory, nav.hardwareConcurrency, ASSETS.small);
  const cap = () => +(get('toofan-cap') ?? 2), drop = t => put('toofan-cap', Math.max(0, t - 1)), boot = get('toofan-boot'); if (boot !== null) { drop(boot === '1' || boot === '2' ? +boot : 2); put('toofan-boot', null); }
  const level = ASSETS.level = Math.min(pref >= 0 ? pref : auto, cap()); ASSETS.picked = pref >= 0; ASSETS.dropped = level < (pref >= 0 ? pref : auto);
  ASSETS.low = level === 0; ASSETS.mid = level < 2 || ASSETS.small; ASSETS.light = ASSETS.small || level < 2; ASSETS.fine = !ASSETS.low && !(ASSETS.small && nav.deviceMemory && nav.deviceMemory <= 4);
  if (level) { put('toofan-boot', String(level)); ASSETS.booted = () => { put('toofan-boot', null); ASSETS.booted = null; }; addEventListener('pagehide', () => put('toofan-boot', null)); }
  ASSETS.failed = () => drop(level); ASSETS.setGfx = v => { put('toofan-gfx', v); put('toofan-cap', null); put('toofan-weak', null); put('toofan-boot', null); ASSETS.booted = null; }; }
// Phones always play in landscape. If the page is taller than wide, the whole game is turned a quarter, so it fills the
// phone sideways even when the phone's own rotation is locked. at() turns a finger's position the same way.
const SCREEN = {
  turned: false, w: innerWidth, h: innerHeight,
  fit() { const t = SCREEN.turned = ASSETS.small && innerHeight > innerWidth, w = SCREEN.w = t ? innerHeight : innerWidth, h = SCREEN.h = t ? innerWidth : innerHeight, s = document.documentElement.style; document.documentElement.classList.toggle('turned', t); document.body.classList.toggle('short', h < 520); s.setProperty('--vw', w / 100 + 'px'); s.setProperty('--vh', h / 100 + 'px'); },
  at(e) { return SCREEN.turned ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY }; },
  box(el) { const r = el.getBoundingClientRect(); return SCREEN.turned ? { left: r.top, top: innerWidth - r.right, width: r.height, height: r.width } : r; }
};
if (ASSETS.small) document.body.classList.add('touch'); SCREEN.fit(); addEventListener('resize', SCREEN.fit);
// scanned surfaces, one layer each: colour with crevice shading in alpha, and normal with roughness in blue
const LAYERS = ['plaster', 'ground', 'paving', 'grass', 'brick', 'concrete', 'wood', 'zinc', 'paint', 'shutter', 'marble', 'sandstone', 'rooftile'];
(async () => {
  const btn = document.getElementById('play'), base = 'assets/';
  if (!ASSETS.can3d) { btn.disabled = true; btn.textContent = '3D is switched off'; document.getElementById('blurb').textContent = 'This browser cannot draw 3D (WebGL 2). In Chrome or Edge, open Settings, then System, turn on "Use graphics acceleration when available" and restart the browser. If that is already on, update the browser and your graphics driver.'; if (ASSETS.booted) ASSETS.booted(); return; }
  let done = 0, all = 0, busy = 0;
  const step = p => { all++; return p.then(v => { done++; btn.textContent = 'Loading the city ' + Math.round(done / all * 100) + '%'; return v; }); }, wait = [], gate = async f => { // six files at a time, and up to five tries each: small servers drop connections when asked for everything at once
    if (busy >= 6) await new Promise(r => wait.push(r)); else busy++;
    try { for (let t = 0; ; t++) try { return await f(t); } catch (e) { if (t > 3) throw e; await new Promise(r => setTimeout(r, 300 * (t + 1))); } } finally { const n = wait.shift(); if (n) n(); else busy--; }
  }, need = (u, k) => gate(async () => { const r = await fetch(base + u); if (!r.ok) throw Error(u + ' ' + r.status); return r[k](); });
  // phones: squeezed models from assets/m, or the full ones where the browser cannot unpack them
  const bin = async (u, light) => { if ((ASSETS.light || light) && window.DecompressionStream) try { return [await gate(async () => { const r = await fetch(base + 'm/' + u); if (!r.ok) throw Error(r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }), true]; } catch (e) { if (light) return [null, false]; } return [await need(u, 'arrayBuffer'), false]; }, pic = u => ASSETS.light && !(ASSETS.fine && u.startsWith('world/')) && u.endsWith('.webp') && !/eye|world\/(leaf|frond|cloth_n)/.test(u) ? 'm/' + u : u;
  const tex = (n, u, o = {}) => step(gate(t0 => new Promise((ok, no) => new THREE.TextureLoader().load(base + (t0 ? u : pic(u)), t => { t.flipY = false; t.anisotropy = o.a || 4; if (!o.clamp) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (o.srgb) t.encoding = THREE.sRGBEncoding; ASSETS.tex[n] = t; ok(); }, undefined, () => no(Error(u))))));
  try {
    [ASSETS.people, ASSETS.cars] = await Promise.all([need('people/people.json', 'json'), need('cars/vehicles.json', 'json')]); const J = [];
    J.push(step(need('cow/cow.json', 'json').then(j => ASSETS.cow = j))); for (const l of [0, 1]) J.push(step(bin('cow/cow' + l + '.bin').then(([b]) => ASSETS.bin['cow' + l] = b)));
    for (const [d, set] of [['people/', ASSETS.people], ['cars/', ASSETS.cars]]) for (const n in set) for (const l of ['0', '1']) if (set[n][l]) J.push(step(bin(d + n + l + '.bin').then(([b, m]) => { ASSETS.bin[n + l] = b; if (m && l === '0' && set[n][2]) set[n][0] = set[n][2]; })));
    // desktop also takes the phones' lighter vehicles, for anything more than a few metres away
    if (!ASSETS.light && window.DecompressionStream) for (const n in ASSETS.cars) if (ASSETS.cars[n][2]) J.push(step(bin('cars/' + n + '0.bin', true).then(([b, m]) => { if (m) ASSETS.bin[n + 2] = b; })));
    for (const n in ASSETS.people) J.push(tex(n, 'people/' + n + '.webp', { clamp: 1 })); J.push(tex('eye', 'people/eye.webp', { clamp: 1 }), tex('kit_c', 'people/kit_c.webp', { clamp: 1 }), tex('kit_n', 'people/kit_n.webp', { clamp: 1 }), tex('kit_h', 'people/kit_h.webp', { clamp: 1, a: 8 }));
    for (const n of ['hatch', 'taxi', 'suv', 'jeep', 'auto', 'scooter', 'truck', 'bus']) J.push(tex(n + '_a', 'cars/' + n + '_a.webp', { clamp: 1, a: 8 }), tex(n + '_b', 'cars/' + n + '_b.webp', { clamp: 1, a: 8 }));
    const S = ASSETS.fine ? 1024 : 512, sheets = ['d', 'n'].map(() => new Uint8Array(S * S * 4 * LAYERS.length)), cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true }); cv.width = cv.height = S;
    LAYERS.forEach((n, k) => ['_d', '_n'].forEach((m, q) => J.push(step(gate(t0 => new Promise((ok, no) => { const im = new Image(); im.onload = () => { cx.clearRect(0, 0, S, S); cx.drawImage(im, 0, 0, S, S); sheets[q].set(cx.getImageData(0, 0, S, S).data, k * S * S * 4); ok(); }; im.onerror = () => no(Error(n + m)); im.src = base + (t0 ? 'world/' + n + m + '.webp' : pic('world/' + n + m + '.webp')); }))))));
    for (const n of ['bark']) J.push(tex(n + '_d', 'world/' + n + '_d.webp', { a: 8 }), tex(n + '_n', 'world/' + n + '_n.webp', { a: 8 })); J.push(tex('cloth_n', 'world/cloth_n.webp'), tex('leaf', 'world/leaf.webp', { clamp: 1, srgb: 1 }), tex('frond', 'world/frond.webp', { clamp: 1, srgb: 1 }));
    await Promise.all(J); ASSETS.surf = sheets.map(a => { const t = new THREE.DataTexture2DArray(a, S, S, LAYERS.length); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = ASSETS.mid ? 8 : 16; t.needsUpdate = true; return t; }); btn.textContent = 'Building the city'; await new Promise(f => setTimeout(f, 30));
    for (const s of ['cities.js', 'details.js', 'sky.js', 'world.js', 'models.js', 'rig.js', 'smoke.js', 'blood.js', 'ragdoll.js', 'sparks.js', 'actors.js', 'moves.js', 'cattle.js', 'plumage.js', 'boids.js', 'air.js', 'kites.js', 'boats.js', 'afloat.js', 'forces.js', 'audio.js', 'music.js', 'post.js', 'game.js']) await gate(() => new Promise((ok, no) => { const e = document.createElement('script'); e.src = s + '?v=' + (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? Date.now() : 33); /* never an old copy from the browser's cache */ e.onload = ok; e.onerror = () => no(Error(s)); document.body.append(e); }));
  } catch (e) { console.error(e); btn.disabled = true; btn.textContent = 'Could not load the city'; document.getElementById('blurb').textContent = location.protocol === 'file:' ? 'The models can only load from a web address. Start the local server and open http://localhost:8080 instead of double-clicking this file.' : 'Some of the city files did not arrive. Check your connection and reload the page.'; }
})();
