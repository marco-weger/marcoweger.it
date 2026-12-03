/* Home hero: scroll-driven 3D story (paper cloud, papers burn into particles, particles land on a monitor that boots
   into a live dashboard). Ported from the CoworkOS prototype "portfolio-home".
   - Starts on the first user gesture, and only with WebGL and without prefers-reduced-motion;
     otherwise the hero stays the static HTML block and nothing here runs.
   - three.js r128 is vendored in /vendor/ and loaded on demand.
   - Every canvas text follows the IT/EN toggle (script.js fires "langchange" on <html>). Example data only. */
(function () {
  "use strict";
  var html = document.documentElement;
  var REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (REDUCED || !document.getElementById("stage")) return;
  function hasWebGL() { try { var c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl") || c.getContext("experimental-webgl"))); } catch (e) { return false; } }
  if (!hasWebGL()) return;

  // The 3D starts on the first gesture (touch, mouse move, wheel, key, scroll), not on load: the page is
  // complete and readable as static HTML first, and the ~600 KB of three.js costs nothing until someone is there.
  // ponytail: no timer fallback; a visitor who never touches the page keeps the static hero.
  var EVENTS = ["pointerdown", "pointermove", "touchstart", "wheel", "keydown", "scroll"], booted = false;
  function boot() {
    if (booted) return; booted = true;
    EVENTS.forEach(function (e) { removeEventListener(e, boot, true); });
    // already past the hero: keep the static page, inserting the scroll story now would move the content away
    if (scrollY > innerHeight * 0.6) return;
    var s = document.createElement("script");
    s.src = "vendor/three.min.js?v=12";
    s.onload = function () { try { start(); } catch (e) { html.classList.remove("webgl"); } };
    document.body.appendChild(s);
  }
  EVENTS.forEach(function (e) { addEventListener(e, boot, { capture: true, passive: true }); });

  function start() {
  var MOBILE = window.innerWidth < 720;
  var SANS = '"Space Grotesk", "Helvetica Neue", Arial, sans-serif';
  var MONO = '"JetBrains Mono", Menlo, Consolas, monospace';
  var HAND = '"Caveat", "Comic Sans MS", cursive';
  function EN() { return html.getAttribute("data-lang") === "en"; }
  function T(it, en) { return EN() ? en : it; }
  function LOC() { return EN() ? "en-GB" : "it-IT"; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function ri(a, b) { return Math.floor(rnd(a, b + 1)); }
  function clamp(x) { return Math.max(0, Math.min(1, x)); }
  function ease(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function band(p, a, b, c, d) { return clamp((p - a) / (b - a)) * (1 - clamp((p - c) / (d - c))); }
  function nn(n) { return String(n).padStart(2, "0"); }

  // ---------- noise shared by GLSL and JS, so particles leave exactly where the paper burns ----------
  function h2(x, y) { var s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
  function vn(x, y) { var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    var a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
    return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uy; }
  function burn(u, v, seed) { return 0.65 * vn(u * 4 + seed, v * 5.6 + seed) + 0.35 * vn(u * 10.8 + seed, v * 15.1 + seed); }
  var GLSL_NOISE = [
    "float h2(vec2 p){ return fract(sin(p.x*127.1+p.y*311.7)*43758.5453); }",
    "float vn(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);",
    "  float a=h2(i), b=h2(i+vec2(1.0,0.0)), c=h2(i+vec2(0.0,1.0)), d=h2(i+vec2(1.0,1.0));",
    "  return mix(mix(a,b,u.x), mix(c,d,u.x), u.y); }",
    "float burn(vec2 uv, float s){ return 0.65*vn(vec2(uv.x*4.0+s, uv.y*5.6+s)) + 0.35*vn(vec2(uv.x*10.8+s, uv.y*15.1+s)); }"
  ].join("\n");

  // ---------- example data: generic names on purpose; display strings are built per language ----------
  var data = [];
  var nM = MOBILE ? 12 : 16;
  for (var i = 1; i <= nM; i++) data.push({ kind: "macchina", n: i, rep: 1 + (i % 3), pz: ri(300, 2400), scarti: ri(0, 18), oee: ri(62, 94), stato: Math.random() < 0.12 ? "fermo" : "in linea" });
  for (var o = 0; o < (MOBILE ? 7 : 9); o++) data.push({ kind: "ordine", n: ri(1000, 1999), fasi: ri(1, 4), tot: 4 + (o % 2), qta: ri(200, 5000), cons: ri(1, 28) + "/12" });
  for (var s = 1; s <= (MOBILE ? 4 : 6); s++) data.push({ kind: "turno", n: 1 + ((s - 1) % 3), linea: "ABC"[s % 3], pz: ri(4000, 12000), fermi: ri(4, 55) });
  for (var l = 0; l < 5; l++) data.push({ kind: "lotto", n: ri(1, 99), sc: "ABCDE"[l] + ri(1, 9), giac: ri(40, 900) });
  var KIND = { macchina: ["macchina", "machine"], ordine: ["ordine", "order"], turno: ["turno", "shift"], lotto: ["lotto", "lot"] };
  function kindL(d) { return KIND[d.kind][EN() ? 1 : 0]; }
  function title(d) {
    if (d.kind === "macchina") return T("Macchina ", "Machine ") + nn(d.n);
    if (d.kind === "ordine") return T("Ordine ", "Order ") + d.n;
    if (d.kind === "turno") return T("Turno ", "Shift ") + d.n;
    return T("Lotto ", "Lot ") + nn(d.n);
  }
  function pairs(d) {
    if (d.kind === "macchina") return [[T("reparto", "dept"), T("Reparto ", "Dept ") + d.rep], [T("pezzi", "parts"), String(d.pz)], [T("scarti", "scrap"), String(d.scarti)], [T("stato", "status"), d.stato === "fermo" ? T("ferma", "stopped") : "ok"]];
    if (d.kind === "ordine") return [[T("fase", "phase"), d.fasi + " / " + d.tot], [T("quantità", "quantity"), String(d.qta)], [T("consegna", "delivery"), d.cons]];
    if (d.kind === "turno") return [[T("linea", "line"), T("Linea ", "Line ") + d.linea], [T("pezzi", "parts"), String(d.pz)], [T("fermi", "downtime"), d.fermi + " min"]];
    return [[T("giacenza", "stock"), String(d.giac)], [T("posizione", "location"), T("Scaffale ", "Shelf ") + d.sc]];
  }

  // ---------- paper texture: printed form, filled in by hand ----------
  var PW = 360, PH = 504, INK = "#1f3a8a", GRAIN = MOBILE ? 600 : 1400;
  function paperBg(g, w, h) {
    g.fillStyle = "#ece8dc"; g.fillRect(0, 0, w, h);
    for (var k = 0; k < GRAIN; k++) { g.fillStyle = "rgba(60,50,30," + rnd(0.02, 0.07) + ")"; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 2.4), rnd(1, 2.4)); }
    var gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, "rgba(255,255,255,.18)"); gr.addColorStop(1, "rgba(120,100,60,.12)"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
  function field(g, label, y) {
    g.font = "400 13px " + MONO; g.fillStyle = "#6a655a"; g.textAlign = "left"; g.fillText(label, 24, y);
    g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(140, y + 4); g.lineTo(PW - 24, y + 4); g.stroke(); g.setLineDash([]);
  }
  function hand(g, txt, y, x, rot) {
    g.save(); g.translate(x || 150, y); g.rotate(rot);
    g.font = "600 30px " + HAND; g.fillStyle = INK; g.textAlign = "left"; g.fillText(txt, 0, 0); g.restore();
  }
  var SRC = ["modulo", "excel", "email", "postit", "display"];
  function srcLabel(k) { return { modulo: T("modulo cartaceo", "paper form"), excel: T("Excel stampato", "printed Excel"), email: "email", postit: T("post-it", "sticky note"), display: T("HMI, lettura a vista", "HMI, read by eye") }[k]; }
  function drawPaper(d, cv) {
    var g = cv.getContext("2d"), pr = pairs(d), y, ttl = title(d), r = d.rots;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, PW, PH);
    if (d.src === "excel") {
      paperBg(g, PW, PH);
      g.fillStyle = "#d8dcd2"; g.fillRect(0, 0, PW, 40);
      g.font = "700 13px " + MONO; g.fillStyle = "#2a2720"; g.textAlign = "left"; g.fillText(ttl.replace(/ /g, "_").toLowerCase() + T("_def_v3.xlsx", "_final_v3.xlsx"), 14, 26);
      g.strokeStyle = "rgba(0,0,0,.25)"; g.lineWidth = 1;
      for (var gx = 0; gx <= 4; gx++) { g.beginPath(); g.moveTo(14 + gx * 83, 60); g.lineTo(14 + gx * 83, PH - 40); g.stroke(); }
      for (var gy = 0; gy <= 12; gy++) { g.beginPath(); g.moveTo(14, 60 + gy * 34); g.lineTo(PW - 14, 60 + gy * 34); g.stroke(); }
      g.font = "700 12px " + MONO; ["A", "B", "C", "D"].forEach(function (c, k) { g.fillStyle = "#6a655a"; g.fillText(c, 50 + k * 83, 82); });
      g.font = "400 14px " + MONO; g.fillStyle = "#2a2720"; g.fillText(ttl, 22, 116);
      pr.forEach(function (q, k) { g.fillStyle = "#6a655a"; g.fillText(q[0], 22, 150 + k * 34); g.fillStyle = "#2a2720"; g.fillText(q[1].slice(0, 9), 105, 150 + k * 34); });
      g.fillStyle = "rgba(255,230,0,.35)"; g.fillRect(98, 132, 83, 24);
      g.font = "700 14px " + MONO; g.fillStyle = "#b42318"; g.fillText(T("#RIF!", "#REF!"), 188, 150);
      hand(g, T("da ricontrollare", "to double-check"), 380, 40, r[0]);
    } else if (d.src === "email") {
      paperBg(g, PW, PH);
      g.font = "400 13px " + MONO; g.fillStyle = "#2a2720"; g.textAlign = "left";
      [T("Da: produzione@", "From: production@"), T("A: ufficio@", "To: office@"), T("Oggetto: R: R: R: ", "Subject: Re: Re: Re: ") + ttl.toLowerCase(), T("Inviato: ieri 18:52", "Sent: yesterday 18:52")].forEach(function (t, k) { g.fillText(t, 22, 44 + k * 22); });
      g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(22, 138, PW - 44, 1);
      g.font = "400 15px " + SANS; g.fillStyle = "#2a2720"; g.fillText(T("Ciao, ti giro i numeri di oggi:", "Hi, here are today's numbers:"), 22, 172);
      y = 206; pr.forEach(function (q) { g.fillText("- " + q[0] + ": " + q[1], 22, y); y += 26; });
      g.fillText(T("Fammi sapere se tornano.", "Let me know if they add up."), 22, y + 14);
      g.fillStyle = "#6a655a"; g.font = "400 12px " + MONO; g.fillText(T("> Il giorno 28 ha scritto:", "> On the 28th you wrote:"), 22, y + 52); g.fillText(T("> mi mandi l'aggiornamento?", "> can you send me the update?"), 22, y + 70);
    } else if (d.src === "postit") {
      g.fillStyle = "#07090b"; g.fillRect(0, 0, PW, PH);
      g.fillStyle = "#f3e26a"; g.fillRect(20, 40, PW - 40, PW - 40);
      g.fillStyle = "rgba(0,0,0,.08)"; g.fillRect(20, 40, PW - 40, 26);
      g.save(); g.translate(40, 110); g.rotate(-0.03); g.font = "600 36px " + HAND; g.fillStyle = INK; g.fillText(ttl, 0, 0);
      pr.slice(0, 3).forEach(function (q, k) { g.fillText(q[0] + " " + q[1], 0, 56 + k * 48); }); g.restore();
      g.font = "600 34px " + HAND; g.fillStyle = "#b42318"; g.fillText(T("NON TOCCARE", "DO NOT TOUCH"), 60, PW - 10);
    } else if (d.src === "display") {
      g.fillStyle = "#2b2f2c"; g.fillRect(0, 0, PW, PH);
      g.fillStyle = "#0f1a12"; g.fillRect(24, 40, PW - 48, 260);
      g.font = "700 16px " + MONO; g.fillStyle = "#6fae7a"; g.textAlign = "left"; g.fillText(ttl.toUpperCase(), 40, 74);
      y = 120; pr.forEach(function (q) { g.fillText(q[0].toUpperCase().slice(0, 8), 40, y); g.textAlign = "right"; g.fillText(q[1], PW - 40, y); g.textAlign = "left"; y += 40; });
      g.fillStyle = "#3a3f3b"; for (var b = 0; b < 4; b++) g.fillRect(30 + b * 78, 330, 64, 40);
      g.font = "600 28px " + HAND; g.fillStyle = "#f2f2ee"; g.fillText(T("copiare a fine turno", "copy at end of shift"), 30, 440);
    } else {
      paperBg(g, PW, PH);
      g.fillStyle = "#07090b"; g.beginPath(); g.arc(PW / 2, 28, 10, 0, 6.283); g.fill();
      g.font = "700 12px " + MONO; g.fillStyle = "#2a2720"; g.textAlign = "left"; g.fillText(T("MODULO ", "FORM ") + kindL(d).toUpperCase(), 24, 66);
      g.textAlign = "right"; g.font = "400 12px " + MONO; g.fillText("rev. 3", PW - 24, 66);
      g.fillStyle = "rgba(0,0,0,.6)"; g.fillRect(24, 74, PW - 48, 2);
      g.textAlign = "left"; g.font = "700 26px " + SANS; g.fillStyle = "#2a2720"; g.fillText(ttl, 24, 112);
      y = 160; pr.forEach(function (q, k) { field(g, q[0], y); hand(g, q[1].replace("Reparto ", "rep. "), y + 2, 150, r[k + 1]); y += 46; });
      field(g, T("firma", "signature"), y); hand(g, "M.R.", y + 2, 150, r[0]);
      g.save(); g.translate(PW - 92, PH - 84); g.rotate(-0.22); g.strokeStyle = "rgba(170,40,40,.55)"; g.lineWidth = 3; g.strokeRect(-46, -18, 92, 36);
      g.font = "700 14px " + MONO; g.fillStyle = "rgba(170,40,40,.6)"; g.textAlign = "center"; g.fillText(T("VISTO", "CHECKED"), 0, 6); g.restore();
      if (d.stain) { g.strokeStyle = "rgba(110,70,30,.18)"; g.lineWidth = 6; g.beginPath(); g.arc(d.stain[0], d.stain[1], d.stain[2], 0.3, 5.9); g.stroke(); }
    }
  }

  // ---------- three ----------
  var stage = document.getElementById("stage");
  var renderer = new THREE.WebGLRenderer({ antialias: !MOBILE });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MOBILE ? 1.5 : 2));
  renderer.setClearColor(0x07090b);
  stage.appendChild(renderer.domElement);
  html.classList.add("webgl");
  var scene = new THREE.Scene();
  var cam = new THREE.PerspectiveCamera(MOBILE ? 60 : 46, 1, 0.1, 220);

  var CW = 1.5, CH = 2.1;
  var paperGeo = new THREE.PlaneGeometry(CW, CH, 8, 16);
  function bendZ(v) { return Math.pow(v, 2) * 0.3 - 0.05 * Math.sin((v - 0.5) * CH * 2.4); }
  (function () { var p = paperGeo.attributes.position, uv = paperGeo.attributes.uv; for (var i = 0; i < p.count; i++) p.setZ(i, bendZ(uv.getY(i))); paperGeo.computeVertexNormals(); })();

  var paperVS = [
    "varying vec2 vUv; varying vec3 vN; varying float vDepth;",
    "void main(){ vUv=uv; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.0); vDepth=-mv.z; gl_Position=projectionMatrix*mv; }"
  ].join("\n");
  var paperFS = [
    "uniform sampler2D map; uniform float uProg; uniform float uSeed; uniform float uFade; uniform vec3 uBg;",
    "varying vec2 vUv; varying vec3 vN; varying float vDepth;",
    GLSL_NOISE,
    "void main(){",
    "  float n = burn(vUv, uSeed);",
    "  float th = uProg*1.25 - 0.12;",
    "  if (n < th) discard;",
    "  vec3 N = normalize(vN); if(!gl_FrontFacing) N=-N;",
    "  float light = 0.72 + 0.28*max(dot(N, normalize(vec3(-0.4,0.5,0.8))),0.0);",
    "  vec3 col = texture2D(map, vUv).rgb * light;",
    "  float e = n - th;",
    "  col = mix(vec3(0.20,0.16,0.10), col, smoothstep(0.0, 0.09, e));",
    "  col = mix(vec3(0.85,1.0,0.35), col, smoothstep(0.0, 0.035, e));",
    "  float fog = smoothstep(18.0, 52.0, vDepth);",
    "  gl_FragColor = vec4(mix(col, uBg, fog), uFade);",
    "}"
  ].join("\n");

  // ---------- layout: particle landing spots spread over the monitor screen ----------
  var WALLZ = -60;
  var COLS = MOBILE ? 4 : 10, ROWS = MOBILE ? 9 : 5;
  var TWd = 2.24, THd = 1.4, GX = 2.5, GY = 1.66;
  var cells = [];
  for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) cells.push({ x: (c - (COLS - 1) / 2) * GX, y: ((ROWS - 1) / 2 - r) * GY, col: c });
  cells.sort(function (a, b) { return (a.x * a.x + a.y * a.y * 2) - (b.x * b.x + b.y * b.y * 2); });
  var N = Math.min(data.length, cells.length);
  data = data.slice(0, N);
  data.forEach(function (d, i) {
    d.src = SRC[(i * 3 + (i >> 2)) % SRC.length];
    d.rots = [rnd(-0.04, 0.04), rnd(-0.04, 0.04), rnd(-0.04, 0.04), rnd(-0.04, 0.04), rnd(-0.04, 0.04)];   // handwriting tilt, fixed so a redraw looks the same
    d.stain = Math.random() < 0.4 ? [rnd(70, 200), rnd(300, 420), rnd(30, 42)] : null;
  });
  var MACH = data.filter(function (d) { return d.kind === "macchina"; });
  if (!MACH.some(function (d) { return d.stato === "fermo"; })) MACH[Math.min(6, MACH.length - 1)].stato = "fermo";

  var items = [];
  var BG = new THREE.Color(0x07090b);
  data.forEach(function (d, i) {
    var cell = cells[i];
    var seed = rnd(0, 50);
    var cv = document.createElement("canvas"); cv.width = PW; cv.height = PH;
    var pTex = new THREE.CanvasTexture(cv);
    var pMat = new THREE.ShaderMaterial({ uniforms: { map: { value: pTex }, uProg: { value: 0 }, uSeed: { value: seed }, uFade: { value: 1 }, uBg: { value: BG } },
      vertexShader: paperVS, fragmentShader: paperFS, side: THREE.DoubleSide, transparent: true });
    var paper = new THREE.Mesh(paperGeo, pMat); scene.add(paper);
    var z = rnd(-44, 10), a = rnd(0, 6.283), rad = rnd(2.0, MOBILE ? 5.5 : 9);
    items.push({
      d: d, cv: cv, tex: pTex, paper: paper, seed: seed, cell: new THREE.Vector3(cell.x, cell.y, WALLZ),
      cloud: new THREE.Vector3(Math.cos(a) * rad * 1.3, Math.sin(a) * rad * 0.8, z),
      rot: new THREE.Euler(rnd(-0.4, 0.4), rnd(-0.9, 0.9), rnd(-0.4, 0.4)),
      pre: new THREE.Vector3(cell.x + rnd(-0.4, 0.4), cell.y + rnd(-0.3, 0.3), WALLZ + rnd(3.5, 6)),
      preRot: new THREE.Euler(rnd(-0.25, 0.25), rnd(-0.35, 0.35), rnd(-0.2, 0.2)),
      st: (cell.x / (COLS * GX) + 0.5) * 0.06 + rnd(0, 0.015),
      phase: rnd(0, 6.283)
    });
  });
  function drawPapers() { items.forEach(function (it) { drawPaper(it.d, it.cv); it.tex.needsUpdate = true; }); }

  // ---------- particles: born on the paper where it burns, landing on the screen ----------
  var PER = MOBILE ? 36 : 64, NP = items.length * PER;
  var pPos = new Float32Array(NP * 3), pAlpha = new Float32Array(NP), pSize = new Float32Array(NP);
  var parts = [];
  items.forEach(function (it, k) {
    for (var q = 0; q < PER; q++) {
      var u = Math.random(), v = Math.random();
      parts.push({ k: k, u: u, v: v, r: burn(u, v, it.seed), swirl: new THREE.Vector3(rnd(-2, 2), rnd(-1.5, 2.5), rnd(1, 4)), sz: rnd(0.6, 1.4) });
    }
  });
  var pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute("aAlpha", new THREE.BufferAttribute(pAlpha, 1));
  pGeo.setAttribute("aSize", new THREE.BufferAttribute(pSize, 1));
  var pMat = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 1 } },
    vertexShader: "attribute float aAlpha; attribute float aSize; uniform float uScale; varying float vA; void main(){ vA=aAlpha; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize = aSize*uScale*(26.0/ -mv.z); gl_Position=projectionMatrix*mv; }",
    fragmentShader: "varying float vA; void main(){ vec2 c=gl_PointCoord-0.5; float d=length(c); if(d>0.5) discard; float a=smoothstep(0.5,0.0,d); gl_FragColor=vec4(mix(vec3(0.78,0.94,0.19), vec3(1.0), a*0.6), a*vA); }",
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
  var points = new THREE.Points(pGeo, pMat); points.frustumCulled = false; scene.add(points);

  // ---------- the monitor ----------
  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  var key = new THREE.DirectionalLight(0xffffff, 0.8); key.position.set(-8, 12, 10); scene.add(key);
  var MW_ = (COLS - 1) * GX + TWd + 1.0, MH = (ROWS - 1) * GY + THd + 0.9;
  var monitor = new THREE.Group(); monitor.position.set(0, 0, WALLZ); scene.add(monitor);
  var shellMat = new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: 0.55, metalness: 0.35 });
  var bez = new THREE.Mesh(new THREE.BoxGeometry(MW_ + 0.7, MH + 0.7, 0.7), shellMat); bez.position.z = -0.42; monitor.add(bez);
  var bezEdges = new THREE.LineSegments(new THREE.EdgesGeometry(bez.geometry), new THREE.LineBasicMaterial({ color: 0x2c3237 })); bezEdges.position.copy(bez.position); monitor.add(bezEdges);
  var screenMat = new THREE.MeshBasicMaterial({ color: 0x030405 });
  var screenM = new THREE.Mesh(new THREE.PlaneGeometry(MW_, MH), screenMat); screenM.position.z = -0.06; monitor.add(screenM);
  var neckH = MOBILE ? 2.6 : 3.6;
  var neck = new THREE.Mesh(new THREE.BoxGeometry(MOBILE ? 1 : 1.6, neckH, 0.7), shellMat); neck.position.set(0, -MH / 2 - 0.35 - neckH / 2, -0.9); monitor.add(neck);
  var base = new THREE.Mesh(new THREE.BoxGeometry(MOBILE ? 4.5 : 8, 0.28, 3.2), shellMat); base.position.set(0, -MH / 2 - 0.35 - neckH, -0.9); monitor.add(base);
  var led = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.02), new THREE.MeshBasicMaterial({ color: 0x3a3f43 })); led.position.set(MW_ / 2 - 0.2, -MH / 2 - 0.2, -0.06); monitor.add(led);
  var brandCv = document.createElement("canvas"); brandCv.width = 256; brandCv.height = 48;
  var brandTex = new THREE.CanvasTexture(brandCv);
  var brand = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.3), new THREE.MeshBasicMaterial({ map: brandTex, transparent: true })); brand.position.set(0, -MH / 2 - 0.2, -0.06); monitor.add(brand);
  function drawBrand() { var g = brandCv.getContext("2d"); g.clearRect(0, 0, 256, 48); g.font = "700 26px " + SANS; g.fillStyle = "#6b7176"; g.textAlign = "center"; g.fillText("MW", 118, 34); g.fillStyle = "#c8f031"; g.fillText("_", 150, 34); brandTex.needsUpdate = true; }

  // ---------- screen content: quick boot, then one dashboard ----------
  var SW = MOBILE ? 720 : 2048, SH = Math.round(SW * MH / MW_);
  var sCv = document.createElement("canvas"); sCv.width = SW; sCv.height = SH;
  var sTex = new THREE.CanvasTexture(sCv); sTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  var screenD = new THREE.Mesh(new THREE.PlaneGeometry(MW_, MH), new THREE.MeshBasicMaterial({ map: sTex, transparent: true, opacity: 0 }));
  screenD.position.z = -0.05; screenD.visible = false; monitor.add(screenD);

  var HOURS = MOBILE ? 8 : 10, hourly = [];
  for (var hh = 0; hh < HOURS; hh++) hourly.push(ri(2600, 4200));
  hourly[HOURS - 1] = ri(500, 1400);
  var kpi = { oee: 0, fermi: ri(25, 45), late: ri(1, 3), open: MOBILE ? 7 : 9 };
  function pzToday() { return hourly.reduce(function (s, v) { return s + v; }, 0); }
  function calcOee() { var o = 0, n = 0; MACH.forEach(function (d) { if (d.stato !== "fermo") { o += d.oee; n++; } }); kpi.oee = Math.round(o / Math.max(1, n)); }
  calcOee();
  var chips = [], hoverChip = -1;
  var LIME = "#c8f031", ORANGE = "#ff7a45", TXT = "#f2f2ee", DIM = "#8d9398", CARD = "#0e1215", LINE = "#1f262b";
  function num(n) { return n.toLocaleString(LOC()); }
  function bootSrc() { return [T("modulo cartaceo", "paper form"), "Excel", "email", T("post-it", "sticky note"), "HMI"]; }

  function card(g, x, y, w, h, accent, label, value, unit, sub, s) {
    g.fillStyle = CARD; g.fillRect(x, y, w, h);
    g.strokeStyle = LINE; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
    g.fillStyle = accent; g.fillRect(x, y, 6 * s, h);
    g.textAlign = "left"; g.font = "500 " + Math.round(Math.max(21, 25 * s)) + "px " + MONO; g.fillStyle = DIM; g.fillText(label.toUpperCase(), x + 30 * s, y + 46 * s);
    g.font = "700 " + Math.round(100 * s) + "px " + SANS; g.fillStyle = accent === ORANGE ? ORANGE : TXT; g.fillText(value, x + 28 * s, y + 146 * s);
    var vw = g.measureText(value).width;
    g.font = "500 " + Math.round(32 * s) + "px " + MONO; g.fillStyle = DIM; g.fillText(unit, x + 40 * s + vw, y + 146 * s);
    g.font = "400 " + Math.round(Math.max(20, 22 * s)) + "px " + MONO; g.fillStyle = accent === ORANGE ? ORANGE : LIME; g.fillText(sub, x + 30 * s, y + 188 * s);
  }

  function drawScreen(mode, k) {
    var g = sCv.getContext("2d"), W = SW, H = SH;
    g.fillStyle = "#07090a"; g.fillRect(0, 0, W, H);
    if (mode === "boot") {
      var cx = W / 2, top = H * (MOBILE ? 0.34 : 0.3), BS = bootSrc();
      g.textAlign = "center"; g.font = "700 " + (MOBILE ? 120 : 130) + "px " + SANS;
      g.fillStyle = TXT; g.fillText("MW", cx - 34, top); g.fillStyle = LIME; g.fillText("_", cx + (MOBILE ? 92 : 100), top);
      var bw = MOBILE ? 520 : 640, bx = cx - bw / 2, ly = top + 70;
      g.textAlign = "left"; g.font = "500 " + (MOBILE ? 28 : 30) + "px " + MONO;
      BS.forEach(function (s, i) {
        if (k < (i + 0.4) / (BS.length + 1)) return;
        g.fillStyle = DIM; g.fillText("> sync " + s, bx, ly + i * 44);
        g.textAlign = "right"; g.fillStyle = LIME; g.fillText("ok", bx + bw, ly + i * 44); g.textAlign = "left";
      });
      var by = ly + BS.length * 44 + 24;
      g.fillStyle = LINE; g.fillRect(bx, by, bw, 12);
      g.fillStyle = LIME; g.fillRect(bx, by, bw * k, 12);
      g.fillStyle = DIM; g.font = "500 26px " + MONO; g.fillText(T("avvio gestionale", "starting ERP"), bx, by + 52);
      g.textAlign = "right"; g.fillStyle = TXT; g.fillText(Math.round(k * 100) + " %", bx + bw, by + 52);
      sTex.needsUpdate = true; return;
    }
    var s = MOBILE ? 0.74 : 1, pad = MOBILE ? 28 : 48;
    g.textAlign = "left"; g.font = "700 " + Math.round(26 * (MOBILE ? 0.92 : 1)) + "px " + MONO;
    var hy = 30, hh2 = MOBILE ? 38 : 42, head = T("GESTIONALE", "ERP");
    var tw = g.measureText(head).width;
    g.fillStyle = LIME; g.fillRect(pad, hy, tw + 32, hh2);
    g.fillStyle = "#0b0b0b"; g.fillText(head, pad + 16, hy + hh2 * 0.7);
    if (!MOBILE) { g.font = "500 26px " + MONO; g.fillStyle = DIM; g.fillText(T("stabilimento · oggi", "plant · today"), pad + tw + 56, hy + hh2 * 0.7); }
    g.textAlign = "right"; g.font = "700 " + (MOBILE ? 24 : 26) + "px " + MONO;
    var clk = new Date().toLocaleTimeString(LOC());
    g.fillStyle = DIM; g.fillText(clk, W - pad, hy + hh2 * 0.7);
    var cw = g.measureText(clk).width; g.fillStyle = LIME; g.fillText("● LIVE", W - pad - cw - 26, hy + hh2 * 0.7);
    var nMs = MACH.filter(function (d) { return d.stato === "fermo"; }).length;
    var K = [
      [LIME, T("Pezzi oggi", "Parts today"), num(pzToday()), T("pz", "pcs"), "+" + num(hourly[HOURS - 1]) + T(" quest'ora", " this hour")],
      [LIME, "OEE", String(kpi.oee), "%", "target 85 %"],
      [LIME, T("Fermi", "Downtime"), String(kpi.fermi), "min", nMs + (nMs === 1 ? T(" macchina ferma", " machine stopped") : T(" macchine ferme", " machines stopped"))],
      [ORANGE, T("In ritardo", "Late"), String(kpi.late), T("ordini", "orders"), T("su ", "of ") + kpi.open + T(" aperti", " open")]
    ];
    var ky = MOBILE ? 92 : 104, kh = Math.round(210 * s), gap = MOBILE ? 18 : 28;
    if (MOBILE) {
      var kw2 = (W - pad * 2 - gap) / 2;
      K.forEach(function (q, i) { card(g, pad + (i % 2) * (kw2 + gap), ky + Math.floor(i / 2) * (kh + gap), kw2, kh, q[0], q[1], q[2], q[3], q[4], s); });
      ky += 2 * kh + 2 * gap;
    } else {
      var kw = (W - pad * 2 - gap * 3) / 4;
      K.forEach(function (q, i) { card(g, pad + i * (kw + gap), ky, kw, kh, q[0], q[1], q[2], q[3], q[4], s); });
      ky += kh + 36;
    }
    var bx0 = pad, bw0 = MOBILE ? W - pad * 2 : 1080, by0 = ky, bh0 = MOBILE ? 250 : H - ky - 30;
    g.textAlign = "left"; g.font = "500 " + Math.round(25 * s) + "px " + MONO; g.fillStyle = DIM; g.fillText(T("PEZZI PER ORA", "PARTS PER HOUR"), bx0, by0 + 26 * s);
    var top0 = by0 + 56 * s, base0 = by0 + bh0 - 40 * s, mx = 4500, bgap = MOBILE ? 12 : 18;
    var bw1 = (bw0 - bgap * (HOURS - 1)) / HOURS;
    var h0 = (new Date().getHours() - HOURS + 1 + 24) % 24;
    g.strokeStyle = LINE; g.lineWidth = 2; g.beginPath(); g.moveTo(bx0, base0 + 1); g.lineTo(bx0 + bw0, base0 + 1); g.stroke();
    hourly.forEach(function (v, i) {
      var x = bx0 + i * (bw1 + bgap), bh = (base0 - top0) * Math.min(1, v / mx), cur = i === HOURS - 1;
      g.fillStyle = cur ? LIME : "rgba(200,240,49,.28)"; g.fillRect(x, base0 - bh, bw1, bh);
      g.textAlign = "center"; g.font = "500 " + Math.round(20 * s) + "px " + MONO; g.fillStyle = cur ? TXT : DIM;
      g.fillText(nn((h0 + i) % 24), x + bw1 / 2, base0 + 30 * s);
      if (cur) { g.fillStyle = LIME; g.fillText(num(v), x + bw1 / 2, base0 - bh - 12); }
    });
    var mx0 = MOBILE ? pad : bx0 + bw0 + 72, mw0 = MOBILE ? W - pad * 2 : W - pad - mx0, my0 = MOBILE ? by0 + bh0 + 30 : by0;
    var stopped = nMs + (nMs === 1 ? T(" ferma", " stopped") : T(" ferme", " stopped"));
    g.textAlign = "left"; g.font = "500 " + Math.round(25 * s) + "px " + MONO; g.fillStyle = DIM; g.fillText(T("MACCHINE", "MACHINES"), mx0, my0 + 26 * s);
    g.textAlign = "right"; g.fillStyle = TXT; g.fillText((MACH.length - nMs) + T(" in linea · ", " running · "), mx0 + mw0 - g.measureText(stopped).width, my0 + 26 * s);
    g.fillStyle = ORANGE; g.fillText(stopped, mx0 + mw0, my0 + 26 * s);
    var mc = MOBILE ? 4 : 8, mgap = MOBILE ? 12 : 14, cwid = (mw0 - mgap * (mc - 1)) / mc, chh = MOBILE ? 66 : 92;
    chips = [];
    MACH.forEach(function (d, i) {
      var x = mx0 + (i % mc) * (cwid + mgap), y = my0 + 52 * s + Math.floor(i / mc) * (chh + mgap), down = d.stato === "fermo", hv = i === hoverChip;
      chips.push({ x: x, y: y, w: cwid, h: chh });
      g.fillStyle = hv ? "#182027" : CARD; g.fillRect(x, y, cwid, chh);
      g.strokeStyle = hv ? LIME : (down ? ORANGE : LINE); g.lineWidth = hv ? 4 : 2; g.strokeRect(x + 1, y + 1, cwid - 2, chh - 2);
      g.fillStyle = down ? ORANGE : LIME; g.fillRect(x, y + chh - 8, cwid, 8);
      g.textAlign = "center"; g.font = "700 " + Math.round(Math.max(24, 26 * s)) + "px " + MONO; g.fillStyle = down ? ORANGE : TXT;
      g.fillText("M" + nn(d.n), x + cwid / 2, y + chh / 2 + 6);
    });
    var lastY = chips.length ? chips[chips.length - 1].y + chh : my0;
    g.textAlign = "left"; g.font = "400 " + Math.round(Math.max(20, 21 * s)) + "px " + MONO; g.fillStyle = DIM;
    g.fillText(T("clicca una macchina per il dettaglio", "click a machine for details"), mx0, lastY + 36 * s);
    if (k < 1) { g.fillStyle = "rgba(7,9,10," + (1 - k) + ")"; g.fillRect(0, 0, W, H); g.fillStyle = LIME; g.fillRect(0, H * k, W, 4); }
    sTex.needsUpdate = true;
  }

  // dust
  var dn = MOBILE ? 260 : 600, dp = new Float32Array(dn * 3);
  for (var di = 0; di < dn; di++) { dp[di * 3] = rnd(-18, 18); dp[di * 3 + 1] = rnd(-11, 11); dp[di * 3 + 2] = rnd(-75, 24); }
  var dGeo = new THREE.BufferGeometry(); dGeo.setAttribute("position", new THREE.BufferAttribute(dp, 3));
  scene.add(new THREE.Points(dGeo, new THREE.PointsMaterial({ color: 0x6b6b6b, size: 0.035 })));

  // ---------- scroll ----------
  var target = 0, prog = 0;
  var trackEl = document.querySelector(".track"), past = false;
  var panel = document.getElementById("panel"), panelIt = null, panelDigital = false;
  function readScroll() { var max = trackEl.offsetHeight - innerHeight; target = max > 0 ? clamp(scrollY / max) : 0; var ps = scrollY > trackEl.offsetHeight - innerHeight * 0.55; if (ps !== past) { past = ps; document.body.classList.toggle("past", past); if (past) { panel.hidden = true; panelIt = null; } } }
  addEventListener("scroll", readScroll, { passive: true });

  // ---------- live ticking (digital only: paper never updates itself) ----------
  var clockEl = document.getElementById("clock"), liveEl = document.getElementById("live"), liveLbl = document.getElementById("liveLbl");
  var digitalOn = false, scrMode = "off", bootT = 0, BOOT = 1.3;
  setInterval(function () {
    clockEl.textContent = new Date().toLocaleTimeString(LOC());
    if (scrMode !== "live" || past || document.hidden) return;
    var add = 0;
    MACH.forEach(function (d) { if (d.stato !== "fermo" && Math.random() < 0.5) { var n = ri(1, 6); d.pz += n; add += n; } });
    hourly[HOURS - 1] += add;
    if (Math.random() < 0.06) { kpi.fermi += 1; }
    if (Math.random() < 0.1) { var m = MACH[ri(0, MACH.length - 1)]; m.oee = Math.max(55, Math.min(96, m.oee + ri(-1, 1))); calcOee(); }
    drawScreen("dash", 1);
  }, 1000);

  // ---------- captions ----------
  var capHero = document.getElementById("capHero"), capMid = document.getElementById("capMid"), capEnd = document.getElementById("capEnd"), midText = document.getElementById("midText");
  var MID = [
    [0.10, "Linea, magazzino, uffici: carta, Excel, email, macchine non connesse.", "Line, warehouse, offices: paper, Excel, email, machines that aren't connected."],
    [0.24, "Formati diversi, data entry manuale, latenza di giorni.", "Different formats, manual data entry, days of latency."],
    [0.40, "Normalizzo.", "I normalise."],
    [0.50, "Integro le sorgenti. Il data entry sparisce.", "I integrate the sources. Data entry disappears."],
    [0.64, "Ogni evento arriva in real time.", "Every event arrives in real time."]
  ];
  function caption(p) { var t = "", e = EN(); MID.forEach(function (m) { if (p >= m[0]) t = e ? m[2] : m[1]; }); return t; }

  // ---------- interaction: parallax, hover, detail ----------
  var mouse = new THREE.Vector2(0, 0), ptr = new THREE.Vector2(-9, -9), par = new THREE.Vector2(0, 0), hovered = null;
  var ray = new THREE.Raycaster();
  addEventListener("pointermove", function (e) { ptr.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); mouse.copy(ptr); });
  function pickItem() {
    ray.setFromCamera(ptr, cam);
    var objs = [];
    items.forEach(function (it) { if (it.paper.visible && it.dis < 0.25) objs.push(it.paper); });
    var h = ray.intersectObjects(objs, false)[0];
    if (!h) return null;
    for (var k = 0; k < items.length; k++) if (items[k].paper === h.object) return { it: items[k], digital: false };
    return null;
  }
  // a machine chip on the dashboard, found through the screen's UV
  function pickChip() {
    if (!digitalOn) return -1;
    ray.setFromCamera(ptr, cam);
    var h = ray.intersectObject(screenD, false)[0];
    if (!h || !h.uv) return -1;
    var x = h.uv.x * SW, y = (1 - h.uv.y) * SH;
    for (var k = 0; k < chips.length; k++) { var c = chips[k]; if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) return k; }
    return -1;
  }
  function fillPanel() {
    if (!panelIt) return;
    var d = panelIt.d;
    panel.classList.toggle("is-live", panelDigital);
    document.getElementById("pKind").textContent = panelDigital ? "● live · " + kindL(d) : kindL(d) + " · offline";
    document.getElementById("pTitle").textContent = title(d);
    document.getElementById("pSrc").textContent = panelDigital ? T("sorgente: gestionale · ultimo dato: adesso", "source: ERP · last data: now") : T("sorgente: ", "source: ") + srcLabel(d.src) + T(" · ultimo dato: ieri 18:40", " · last data: yesterday 18:40");
    var dl = document.getElementById("pData"); dl.textContent = "";
    pairs(d).forEach(function (q) { var dt = document.createElement("dt"), dd = document.createElement("dd"); dt.textContent = q[0]; dd.textContent = q[1]; dl.appendChild(dt); dl.appendChild(dd); });
  }
  // drag: left = orbit, right or shift = pan. Eases back to the scripted path after a few idle seconds.
  var touched = false, cueEl = document.getElementById("cue");
  var orbit = { yaw: 0, pitch: 0, panX: 0, panY: 0, down: false, mode: "rot", lx: 0, ly: 0, moved: 0, idle: 99 };
  var cnv = renderer.domElement;
  cnv.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  cnv.addEventListener("pointerdown", function (e) {
    orbit.down = true; touched = true; orbit.moved = 0; orbit.lx = e.clientX; orbit.ly = e.clientY;
    orbit.mode = (e.button === 2 || e.shiftKey) ? "pan" : "rot";
    if (e.pointerType === "mouse") cnv.setPointerCapture(e.pointerId);
  });
  cnv.addEventListener("pointermove", function (e) {
    if (!orbit.down) return;
    var dx = e.clientX - orbit.lx, dy = e.clientY - orbit.ly; orbit.lx = e.clientX; orbit.ly = e.clientY;
    orbit.moved += Math.abs(dx) + Math.abs(dy);
    if (orbit.moved > 6) document.body.classList.add("dragging");
    if (orbit.mode === "pan") { orbit.panX -= dx * 0.03; orbit.panY += dy * 0.03; }
    else { orbit.yaw -= dx * 0.005; if (e.pointerType === "mouse") orbit.pitch = Math.max(-0.9, Math.min(0.9, orbit.pitch + dy * 0.004)); }
    orbit.yaw = Math.max(-1.3, Math.min(1.3, orbit.yaw)); orbit.panX = Math.max(-12, Math.min(12, orbit.panX)); orbit.panY = Math.max(-8, Math.min(8, orbit.panY));
    orbit.idle = 0;
  });
  function endDrag() { orbit.down = false; setTimeout(function () { document.body.classList.remove("dragging"); }, 0); }
  cnv.addEventListener("pointerup", endDrag); cnv.addEventListener("pointercancel", endDrag);
  addEventListener("dblclick", function () { orbit.idle = 99; });

  addEventListener("click", function (e) {
    if (orbit.moved > 6) { orbit.moved = 0; return; }
    if (past || (e.target.closest && e.target.closest("button, a, .mail, .panel, .content, .top, .console"))) return;
    ptr.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    var h = pickItem();
    if (!h) { var c = pickChip(); if (c >= 0) h = { it: { d: MACH[c] }, digital: true }; }
    if (!h) { panel.hidden = true; panelIt = null; return; }
    panelIt = h.it; panelDigital = h.digital; fillPanel(); panel.hidden = false;
  });
  document.getElementById("pClose").addEventListener("click", function () { panel.hidden = true; panelIt = null; });
  addEventListener("keydown", function (e) { if (e.key === "Escape") { panel.hidden = true; panelIt = null; } });

  // language toggle: redraw every canvas text
  html.addEventListener("langchange", function () {
    drawPapers();
    if (scrMode === "live" || scrMode === "dash") drawScreen("dash", 1);
    fillPanel();
    midText.textContent = caption(prog);
    clockEl.textContent = new Date().toLocaleTimeString(LOC());
  });

  // ---------- frame ----------
  var sph = new THREE.Spherical();
  var clock = new THREE.Clock(), t = 0, look = new THREE.Vector3(), v3 = new THREE.Vector3(), a3 = new THREE.Vector3(), b3 = new THREE.Vector3(), c3 = new THREE.Vector3();
  var FINAL_D = MOBILE ? 25 : 23.5;
  var LIFT = MOBILE ? -1.2 : -1.9;
  var FINAL = new THREE.Vector3(0, LIFT, WALLZ + FINAL_D), WALL_C = new THREE.Vector3(0, LIFT, WALLZ);
  var hoverMq = window.matchMedia("(hover: hover)");
  function frame() {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, clock.getDelta());
    // nothing to do while the 3D intro is scrolled away or the tab is hidden
    if (document.hidden || scrollY > trackEl.offsetHeight + 50) return;
    t += dt;
    prog += (target - prog) * Math.min(1, dt * 3.5);
    var p = prog;

    var fly = ease(clamp((p - 0.05) / 0.33));
    var gather = ease(clamp((p - 0.34) / 0.14));
    var settle = ease(clamp((p - 0.36) / 0.14));

    var flyZ = 24 + (-22 - 24) * fly;
    cam.position.set(Math.sin(fly * 5) * 2 * (1 - settle), Math.cos(fly * 4) * 1 * (1 - settle), flyZ);
    cam.position.lerp(FINAL, settle);
    par.lerp(mouse, Math.min(1, dt * 2.5)); cam.position.x += par.x * (1.2 - 0.5 * settle); cam.position.y += par.y * (0.7 - 0.3 * settle);
    look.set(0, 0, flyZ - 20).lerp(WALL_C, settle);
    if (!orbit.down && Math.abs(target - prog) > 0.0015) orbit.idle = Math.max(orbit.idle, 6);
    if (!orbit.down) { orbit.idle += dt; if (orbit.idle > 4) { var k = Math.min(1, dt * (orbit.idle > 5.5 ? 5 : 1.5)); orbit.yaw -= orbit.yaw * k; orbit.pitch -= orbit.pitch * k; orbit.panX -= orbit.panX * k; orbit.panY -= orbit.panY * k; } }
    // until the first drag, the intro sways slowly so the scene reads as 3D and grabbable
    var sway = !touched ? Math.sin(t * 0.7) * 0.22 * (1 - clamp(prog / 0.06)) : 0;
    if (cueEl) cueEl.style.opacity = String(1 - clamp(prog / 0.03));
    if (orbit.yaw || orbit.pitch || orbit.panX || orbit.panY || sway) {
      v3.copy(cam.position).sub(look);
      sph.setFromVector3(v3); sph.theta += orbit.yaw + sway; sph.phi = Math.max(0.25, Math.min(Math.PI - 0.25, sph.phi + orbit.pitch));
      v3.setFromSpherical(sph);
      cam.position.copy(look).add(v3);
      cam.lookAt(look);
      a3.set(1, 0, 0).applyQuaternion(cam.quaternion).multiplyScalar(orbit.panX); b3.set(0, 1, 0).applyQuaternion(cam.quaternion).multiplyScalar(orbit.panY);
      cam.position.add(a3).add(b3); look.add(a3).add(b3);
    }
    cam.lookAt(look);

    items.forEach(function (it) {
      var bob = Math.sin(t * 0.7 + it.phase) * 0.16 * (1 - gather);
      it.paper.position.copy(it.cloud).lerp(it.pre, gather); it.paper.position.y += bob;
      it.paper.rotation.set(it.rot.x + (it.preRot.x - it.rot.x) * gather, it.rot.y + (it.preRot.y - it.rot.y) * gather, it.rot.z + (it.preRot.z - it.rot.z) * gather);
      it.paper.updateMatrixWorld();
      var dis = clamp((p - 0.48 - it.st) / 0.1);
      it.paper.material.uniforms.uProg.value = dis;
      it.paper.visible = dis < 1;
      it.dis = dis; it.rev = clamp((p - 0.6 - it.st) / 0.08);
    });

    // screen (from p 0.6): off, then a quick time-based boot (~1.3 s), then the dashboard
    if (p < 0.6) {
      bootT = 0;
      if (scrMode !== "off") { scrMode = "off"; screenD.visible = false; screenD.material.opacity = 0; hoverChip = -1; }
    } else {
      bootT += dt; screenD.visible = true; screenD.material.opacity = 1;
      if (bootT < BOOT) { scrMode = "boot"; drawScreen("boot", bootT / BOOT); }
      else if (bootT < BOOT + 0.4) { scrMode = "dash"; drawScreen("dash", (bootT - BOOT) / 0.4); }
      else if (scrMode !== "live") { scrMode = "live"; drawScreen("dash", 1); }
    }
    digitalOn = scrMode === "dash" || scrMode === "live";

    var pa = pGeo.attributes.position.array, al = pGeo.attributes.aAlpha.array, sz = pGeo.attributes.aSize.array;
    for (var i = 0; i < parts.length; i++) {
      var q = parts[i], it = items[q.k];
      var th = it.dis * 1.25 - 0.12;
      if (th <= q.r || it.rev >= 1) { al[i] = 0; continue; }
      var released = 0.48 + it.st + ((q.r + 0.12) / 1.25) * 0.1;
      var s2 = ease(clamp((p - released) / 0.16));
      a3.set((q.u - 0.5) * CW, (q.v - 0.5) * CH, bendZ(q.v)).applyMatrix4(it.paper.matrixWorld);
      b3.copy(it.cell); b3.x += (q.u - 0.5) * TWd; b3.y += (q.v - 0.5) * THd; b3.z += 0.02;
      c3.copy(a3).lerp(b3, 0.5).add(q.swirl);
      var u1 = 1 - s2;
      v3.set(u1 * u1 * a3.x + 2 * u1 * s2 * c3.x + s2 * s2 * b3.x, u1 * u1 * a3.y + 2 * u1 * s2 * c3.y + s2 * s2 * b3.y, u1 * u1 * a3.z + 2 * u1 * s2 * c3.z + s2 * s2 * b3.z);
      v3.y += Math.sin(t * 3 + i) * 0.04 * (1 - s2);
      pa[i * 3] = v3.x; pa[i * 3 + 1] = v3.y; pa[i * 3 + 2] = v3.z;
      al[i] = (1 - it.rev) * (0.55 + 0.45 * Math.sin(s2 * 3.1416));
      sz[i] = q.sz * (1 + 1.2 * Math.sin(s2 * 3.1416));
    }
    pGeo.attributes.position.needsUpdate = true; pGeo.attributes.aAlpha.needsUpdate = true; pGeo.attributes.aSize.needsUpdate = true;

    led.material.color.setHex(scrMode !== "off" ? 0xc8f031 : 0x3a3f43);
    screenMat.color.setHex(scrMode !== "off" ? 0x07090a : 0x030405);

    // hover (pointer devices): papers, then machine chips on the screen
    if (!past && hoverMq.matches) {
      var hv = pickItem(); hovered = hv ? hv.it : null;
      var hc = hv ? -1 : pickChip();
      if (hc !== hoverChip) { hoverChip = hc; if (scrMode === "live") drawScreen("dash", 1); }
      document.body.style.cursor = (hv || hc >= 0) ? "pointer" : "";
    }
    items.forEach(function (it) {
      var on = it === hovered ? 1 : 0; it.hv = (it.hv || 0) + (on - (it.hv || 0)) * Math.min(1, dt * 10);
      var sc = 1 + it.hv * 0.08; it.paper.scale.set(sc, sc, sc);
    });
    if (panelIt && panelDigital && Math.floor(t * 2) !== Math.floor((t - dt) * 2)) fillPanel();

    capHero.style.opacity = String(1 - clamp((p - 0.03) / 0.06));
    var txt = caption(p); if (midText.textContent !== txt) midText.textContent = txt;
    capMid.style.opacity = String(band(p, 0.09, 0.12, 0.8, 0.84));
    capEnd.style.opacity = String(clamp((p - 0.80) / 0.05));
    capEnd.style.pointerEvents = p > 0.84 ? "auto" : "none";
    liveEl.classList.toggle("on", digitalOn);
    liveLbl.textContent = digitalOn ? "LIVE" : "OFFLINE";

    renderer.render(scene, cam);
  }

  function resize() {
    renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
    pMat.uniforms.uScale.value = innerHeight / 800 * renderer.getPixelRatio();
  }
  addEventListener("resize", resize);

  var started = false;
  function go() {
    if (started) return; started = true;
    drawPapers(); drawBrand(); clockEl.textContent = new Date().toLocaleTimeString(LOC());
    resize(); readScroll(); frame();
  }
  // textures need the fonts (Caveat for handwriting); draw once they are in, or after 1.8 s anyway
  try {
    Promise.all([document.fonts.load("700 26px 'Space Grotesk'"), document.fonts.load("700 18px 'JetBrains Mono'"), document.fonts.load("400 13px 'JetBrains Mono'"), document.fonts.load("600 30px 'Caveat'")]).then(go, go);
  } catch (e) { go(); }
  setTimeout(go, 1800);
  }
})();
