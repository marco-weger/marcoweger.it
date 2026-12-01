/* Fabbrica: game logic, from CoworkOS demo fabbrica-connessa. Needs /vendor/three.min.js (r128). */
(function () {
  "use strict";
  var C = { ink: 0x0b0b0b, floor: 0x111111, line: 0x262626, white: 0xf2f2ee, grey: 0x5e5e5e, dark: 0x1c1c1c, lime: 0xc8f031, alarm: 0xff7a45 };
  var REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- scene ----------
  var stage = document.getElementById("stage");
  var renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(C.ink);
  stage.appendChild(renderer.domElement);

  var scene = new THREE.Scene();
  scene.fog = new THREE.Fog(C.ink, 30, 60);
  var cam = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 200);
  var CAM_BASE = new THREE.Vector3(18, 17, 18);
  cam.position.copy(CAM_BASE);
  cam.lookAt(0, 0, 0);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x222222, 0.75));
  var sun = new THREE.DirectionalLight(0xffffff, 0.7);
  sun.position.set(8, 16, 4);
  scene.add(sun);

  // floor + grid
  var floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: C.floor, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  var grid = new THREE.GridHelper(40, 40, C.line, C.line);
  grid.position.y = 0.01;
  scene.add(grid);

  function edgeBox(w, h, d, fill, edge) {
    var g = new THREE.Group();
    var geo = new THREE.BoxGeometry(w, h, d);
    var mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: fill, roughness: 0.85, flatShading: true }));
    var lines = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: edge }));
    mesh.position.y = h / 2; lines.position.y = h / 2;
    g.add(mesh); g.add(lines);
    g.userData = { mesh: mesh, lines: lines };
    return g;
  }

  // ERP tower (centre)
  var ERP_TOP = new THREE.Vector3(0, 3.4, 0);
  var erp = edgeBox(2, 3.2, 2, C.dark, C.lime);
  scene.add(erp);
  var erpRing = new THREE.Mesh(new THREE.RingGeometry(1.7, 1.82, 48), new THREE.MeshBasicMaterial({ color: C.lime, side: THREE.DoubleSide }));
  erpRing.rotation.x = -Math.PI / 2; erpRing.position.y = 0.02;
  scene.add(erpRing);
  // rack lights on the tower
  var rackLeds = [];
  for (var i = 0; i < 6; i++) {
    var led = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.02), new THREE.MeshBasicMaterial({ color: C.grey }));
    led.position.set(0, 0.5 + i * 0.45, 1.01);
    erp.add(led); rackLeds.push(led);
  }

  // machines on a ring
  var DEFS = [
    { id: "pressa", name: "Pressa", proto: "Modbus", every: 2.3, shape: "press" },
    { id: "cnc", name: "Centro CNC", proto: "OPC UA", every: 2.0, shape: "cnc" },
    { id: "robot", name: "Robot saldatura", proto: "OPC UA", every: 1.7, shape: "robot" },
    { id: "forno", name: "Forno", proto: "Modbus", every: 2.9, shape: "oven" },
    { id: "imb", name: "Imballatrice", proto: "MQTT", every: 2.1, shape: "pack" },
    { id: "etich", name: "Etichettatrice", proto: "MQTT", every: 2.6, shape: "label" }
  ];
  var R = 7.2;
  var machines = [];
  var hitboxes = [];
  var MAXQ = 6;

  function makeShape(kind) {
    var g = new THREE.Group();
    var body;
    if (kind === "press") { body = edgeBox(1.8, 1.0, 1.4, C.white, C.ink); var top = edgeBox(1.2, 1.2, 0.8, C.white, C.ink); top.position.y = 1.0; g.add(top); g.userData.anim = top; }
    else if (kind === "cnc") { body = edgeBox(2.0, 1.5, 1.4, C.white, C.ink); var win = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshBasicMaterial({ color: C.dark })); win.position.set(0, 0.85, 0.71); g.add(win); }
    else if (kind === "robot") { body = edgeBox(1.0, 0.5, 1.0, C.white, C.ink); var arm = edgeBox(0.25, 1.4, 0.25, C.white, C.ink); arm.position.y = 0.5; var fore = edgeBox(0.2, 1.0, 0.2, C.white, C.ink); fore.position.y = 1.4; fore.rotation.z = -0.9; arm.add(fore); g.add(arm); g.userData.anim = arm; }
    else if (kind === "oven") { body = edgeBox(1.6, 1.3, 1.6, C.white, C.ink); var chim = edgeBox(0.3, 0.9, 0.3, C.white, C.ink); chim.position.set(0.5, 1.3, -0.5); g.add(chim); }
    else if (kind === "pack") { body = edgeBox(2.2, 0.7, 1.0, C.white, C.ink); for (var k = 0; k < 3; k++) { var bx = edgeBox(0.35, 0.35, 0.35, C.grey, C.ink); bx.position.set(-0.7 + k * 0.7, 0.7, 0); g.add(bx); } }
    else { body = edgeBox(1.2, 1.1, 1.2, C.white, C.ink); var roll = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.5, 20), new THREE.MeshStandardMaterial({ color: C.grey })); roll.rotation.x = Math.PI / 2; roll.position.set(0, 1.45, 0); g.add(roll); g.userData.anim = roll; }
    g.add(body);
    g.userData.body = body;
    return g;
  }

  DEFS.forEach(function (d, i) {
    var a = (i / DEFS.length) * Math.PI * 2 + Math.PI / 6;
    var pos = new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R);
    var grp = makeShape(d.shape);
    grp.position.copy(pos);
    grp.lookAt(0, 0, 0);
    scene.add(grp);
    // status lamp
    var lamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), new THREE.MeshBasicMaterial({ color: C.grey }));
    lamp.position.set(0, 2.15, 0);
    grp.add(lamp);
    // queue stack
    var stack = new THREE.Group();
    stack.position.set(0.9, 0, 0.9);
    grp.add(stack);
    // hitbox
    var hb = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3, 2.6), new THREE.MeshBasicMaterial({ visible: false }));
    hb.position.y = 1.5;
    grp.add(hb);
    var m = { def: d, grp: grp, pos: pos, lamp: lamp, stack: stack, hb: hb, q: 0, t: Math.random() * d.every, connected: false, down: false, downAt: 0, cable: null, sendT: 0, el: null, full: false };
    hb.userData.machine = m;
    hitboxes.push(hb);
    machines.push(m);
  });

  // Excel island
  var xlsPos = new THREE.Vector3(-3.2, 0, 11.2);
  var xls = edgeBox(1.6, 0.25, 2.0, C.white, C.ink);
  xls.position.copy(xlsPos);
  scene.add(xls);
  var sheetLines = [];
  for (var r = 0; r < 4; r++) {
    var sl = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.02, 0.05), new THREE.MeshBasicMaterial({ color: C.grey }));
    sl.position.set(0, 0.27, -0.7 + r * 0.45); xls.add(sl); sheetLines.push(sl);
  }
  var xlsHb = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 2.6), new THREE.MeshBasicMaterial({ visible: false }));
  xlsHb.position.y = 0.6; xls.add(xlsHb);
  xlsHb.userData.excel = true;
  hitboxes.push(xlsHb);
  var excel = { asking: false, askAt: 0, next: 18, done: 0, el: null };

  // packet pool
  var packetGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
  var packetMat = new THREE.MeshBasicMaterial({ color: C.lime });
  var flying = [];
  var cubeGeo = new THREE.BoxGeometry(0.3, 0.3, 0.3);
  var cubeMat = new THREE.MeshBasicMaterial({ color: C.lime });
  var cubeFullMat = new THREE.MeshBasicMaterial({ color: C.alarm });

  function cableFor(m) {
    var a = m.pos.clone(); a.y = 2.15;
    var b = ERP_TOP.clone();
    var mid = a.clone().add(b).multiplyScalar(0.5); mid.y = 5.2;
    var curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    var geo = new THREE.TubeGeometry(curve, 40, 0.07, 6, false);
    var mat = new THREE.MeshBasicMaterial({ color: C.lime, transparent: true, opacity: 1 });
    var mesh = new THREE.Mesh(geo, mat);
    mesh.userData.curve = curve;
    mesh.userData.grow = REDUCED ? 1 : 0;
    geo.setDrawRange(0, REDUCED ? Infinity : 0);
    scene.add(mesh);
    return mesh;
  }

  // ---------- labels ----------
  var labelsEl = document.getElementById("labels");
  function mkLabel(cls, html) { var d = document.createElement("div"); d.className = "lbl " + cls; d.innerHTML = html; labelsEl.appendChild(d); return d; }
  var erpLbl = mkLabel("erp", "GESTIONALE");
  machines.forEach(function (m) { m.el = mkLabel("", '<span>' + m.def.name + '</span><span class="tag">' + m.def.proto + '</span><span class="q">0/' + MAXQ + '</span>'); m.qEl = m.el.querySelector(".q"); });
  excel.el = mkLabel("xls", '<span>Excel_definitivo_v3.xlsx</span>');
  var tmpV = new THREE.Vector3();
  function placeLabel(el, world, dy) {
    tmpV.copy(world); tmpV.y += dy; tmpV.project(cam);
    var x = (tmpV.x * 0.5 + 0.5) * window.innerWidth, y = (-tmpV.y * 0.5 + 0.5) * window.innerHeight;
    el.style.left = x + "px"; el.style.top = y + "px";
  }

  // ---------- HUD ----------
  var $ = function (id) { return document.getElementById(id); };
  var hud = $("hud"), logEl = $("log"), lineEl = $("line"), toasts = $("toasts");
  function log(html) { lineEl.innerHTML = "&gt; " + html; }
  function toast(title, text, ko) {
    var t = document.createElement("div"); t.className = "toast" + (ko ? " ko" : "");
    t.innerHTML = "<b>" + title + "</b>" + text;
    toasts.appendChild(t);
    setTimeout(function () { t.remove(); }, 2600);
    while (toasts.children.length > 3) toasts.firstChild.remove();
  }
  function storeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function storeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  // ---------- game state ----------
  var DURATION = 120;
  var S;
  var ACH = [
    { id: "first", name: "Primo cavo" },
    { id: "all", name: "Fabbrica connessa" },
    { id: "flow", name: "Flusso continuo" },
    { id: "fast", name: "Riattaccato al volo" },
    { id: "xls", name: "Excel pensionato" },
    { id: "zero", name: "Zero perdite" }
  ];
  function reset() {
    machines.forEach(function (m) {
      if (m.cable) { scene.remove(m.cable); m.cable.geometry.dispose(); m.cable = null; }
      m.q = 0; m.t = Math.random() * m.def.every; m.connected = false; m.down = false; m.full = false;
      while (m.stack.children.length) m.stack.remove(m.stack.children[0]);
    });
    flying.forEach(function (p) { scene.remove(p.mesh); }); flying = [];
    excel.asking = false; excel.next = 16; excel.done = 0;
    S = { running: false, time: DURATION, score: 0, combo: 0, maxCombo: 0, delivered: 0, lost: 0, ports: 3, ach: {}, lastLoss: 0, elapsed: 0, nextFault: 14, speed: 1, unlock1: false, unlock2: false };
    updateHud(); log("turno in attesa");
  }
  function usedPorts() { return machines.filter(function (m) { return m.connected; }).length; }
  function mult() { return Math.min(4, 1 + Math.floor(S.combo / 10) * 0.5); }
  function updateHud() {
    $("sScore").textContent = S.score;
    $("sCombo").textContent = "x" + mult();
    $("sPorts").textContent = usedPorts() + "/" + S.ports;
    $("sLost").textContent = S.lost;
    var t = Math.max(0, Math.ceil(S.time)); $("sTime").textContent = Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0");
    $("timebar").style.transform = "scaleX(" + Math.max(0, S.time / DURATION) + ")";
  }
  function unlock(id, text) {
    if (S.ach[id]) return; S.ach[id] = true;
    var a = ACH.filter(function (x) { return x.id === id; })[0];
    toast("obiettivo", a.name + (text ? " · " + text : ""));
    S.score += 50; updateHud();
  }

  function connect(m) {
    if (usedPorts() >= S.ports) { log('<span class="ko">switch pieno</span>: scollega una macchina per liberare una porta'); flash(m, C.alarm); return; }
    m.connected = true; m.down = false; m.sendT = 0;
    m.cable = cableFor(m);
    log('<span class="ok">' + m.def.name.toLowerCase() + '</span> collegata via ' + m.def.proto);
    unlock("first");
    if (usedPorts() === machines.length) unlock("all", "6 macchine su 6");
    updateHud();
  }
  function disconnect(m) {
    m.connected = false; m.down = false;
    if (m.cable) { scene.remove(m.cable); m.cable.geometry.dispose(); m.cable = null; }
    log(m.def.name.toLowerCase() + " scollegata, porta libera");
    updateHud();
  }
  function repair(m) {
    var dt = S.elapsed - m.downAt;
    m.down = false;
    m.cable.material.color.setHex(C.lime); m.cable.material.opacity = 1;
    var bonus = dt < 2 ? 30 : 10;
    S.score += bonus;
    log('<span class="ok">cavo riparato</span> su ' + m.def.name.toLowerCase() + " in " + dt.toFixed(1) + "s (+" + bonus + ")");
    if (dt < 2) unlock("fast", dt.toFixed(1) + "s");
    updateHud();
  }
  function flash(m, col) { m.lamp.material.color.setHex(col); m.flashT = 0.4; }

  function produce(m) {
    if (m.q >= MAXQ) {
      S.lost++; S.combo = 0; S.lastLoss = S.elapsed; S.score = Math.max(0, S.score - 15);
      log('<span class="ko">' + m.def.name.toLowerCase() + ': dato perso</span>, coda piena');
      flash(m, C.alarm);
      updateHud();
      return;
    }
    m.q++;
    var c = new THREE.Mesh(cubeGeo, cubeMat);
    c.position.set(0, 0.2 + (m.q - 1) * 0.36, 0);
    m.stack.add(c);
  }
  function popStack(m) {
    m.q--;
    var last = m.stack.children[m.stack.children.length - 1];
    if (last) m.stack.remove(last);
  }
  function send(m) {
    popStack(m);
    var p = new THREE.Mesh(packetGeo, packetMat);
    scene.add(p);
    flying.push({ mesh: p, curve: m.cable.userData.curve, t: 0, m: m });
  }
  function deliver() {
    S.delivered++; S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo);
    S.score += Math.round(10 * mult());
    if (S.combo >= 50) unlock("flow", "50 dati di fila");
    erpPulse = 1;
    updateHud();
  }

  // ---------- input ----------
  var ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  renderer.domElement.addEventListener("pointerdown", function (e) {
    if (!S.running) return;
    var rect = renderer.domElement.getBoundingClientRect();
    ptr.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    ptr.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    ray.setFromCamera(ptr, cam);
    var hit = ray.intersectObjects(hitboxes, false)[0];
    if (!hit) return;
    if (hit.object.userData.excel) { clickExcel(); return; }
    var m = hit.object.userData.machine;
    if (!m) return;
    if (m.down) repair(m);
    else if (m.connected) disconnect(m);
    else connect(m);
  });
  function clickExcel() {
    if (!excel.asking) { log("excel_definitivo_v3.xlsx: tutto tranquillo, per ora"); return; }
    excel.asking = false; excel.done++; excel.next = 14 + Math.random() * 8;
    S.score += 60; updateHud();
    log('<span class="ok">foglio migrato</span> nel gestionale (+60)');
    for (var i = 0; i < 4; i++) {
      var p = new THREE.Mesh(packetGeo, packetMat);
      var a = xlsPos.clone(); a.y = 0.5 + i * 0.1;
      var mid = a.clone().add(ERP_TOP).multiplyScalar(0.5); mid.y = 6;
      scene.add(p);
      flying.push({ mesh: p, curve: new THREE.QuadraticBezierCurve3(a, mid, ERP_TOP.clone()), t: -i * 0.12, m: null, quiet: true });
    }
    if (excel.done >= 3) unlock("xls", "3 fogli migrati");
  }

  // ---------- loop ----------
  var erpPulse = 0, clock = new THREE.Clock(), wall = 0;
  function step(dt) {
    wall += dt;
    if (S.running) {
      S.time -= dt; S.elapsed += dt;
      // difficulty ramp: machines speed up over the shift
      S.speed = 1 + S.elapsed / 70;
      if (!S.unlock1 && S.score >= 250) { S.unlock1 = true; S.ports = 5; toast("switch nuovo", "ora hai 5 porte"); log('<span class="ok">switch aggiornato</span>: 5 porte'); }
      if (!S.unlock2 && S.score >= 700) { S.unlock2 = true; S.ports = 6; toast("switch nuovo", "ora hai 6 porte"); log('<span class="ok">switch aggiornato</span>: 6 porte'); }
      if (S.elapsed >= 30 && S.elapsed - S.lastLoss >= 30) unlock("zero", "30s senza perdite");

      machines.forEach(function (m) {
        m.t += dt * S.speed;
        if (m.t >= m.def.every) { m.t -= m.def.every; produce(m); }
        if (m.connected && !m.down && m.q > 0) {
          m.sendT += dt;
          if (m.sendT >= 0.55) { m.sendT = 0; send(m); }
        }
      });

      // faults
      S.nextFault -= dt;
      if (S.nextFault <= 0) {
        S.nextFault = Math.max(6, 15 - S.elapsed / 12) + Math.random() * 5;
        var live = machines.filter(function (m) { return m.connected && !m.down; });
        if (live.length) {
          var m = live[Math.floor(Math.random() * live.length)];
          m.down = true; m.downAt = S.elapsed;
          m.cable.material.color.setHex(C.alarm);
          log('<span class="ko">cavo caduto</span> su ' + m.def.name.toLowerCase() + ": toccala per riparare");
        }
      }

      // excel
      if (!excel.asking) { excel.next -= dt; if (excel.next <= 0) { excel.asking = true; excel.askAt = S.elapsed; log("excel_definitivo_v3.xlsx chiede aiuto: <span class=\"ok\">toccalo</span>"); } }
      else if (S.elapsed - excel.askAt > 7) {
        excel.asking = false; excel.next = 16 + Math.random() * 6;
        S.score = Math.max(0, S.score - 20); S.combo = 0;
        log('<span class="ko">qualcuno ha ricopiato i dati a mano</span> (-20)');
        toast("troppo tardi", "dati ricopiati a mano", true);
        updateHud();
      }

      if (S.time <= 0) finish();
      if (Math.floor(S.time * 4) !== Math.floor((S.time + dt) * 4)) updateHud();
    }

    // packets in flight
    for (var i = flying.length - 1; i >= 0; i--) {
      var p = flying[i];
      p.t += dt / 0.7;
      if (p.t < 0) { p.mesh.visible = false; continue; }
      p.mesh.visible = true;
      if (p.t >= 1) { scene.remove(p.mesh); flying.splice(i, 1); if (!p.quiet && S.running) deliver(); else erpPulse = 1; continue; }
      p.mesh.position.copy(p.curve.getPoint(p.t));
      p.mesh.rotation.y += dt * 6;
    }

    // visuals per machine
    machines.forEach(function (m) {
      if (m.cable && m.cable.userData.grow < 1) {
        m.cable.userData.grow = Math.min(1, m.cable.userData.grow + dt * 3);
        m.cable.geometry.setDrawRange(0, Math.floor(m.cable.geometry.index.count * m.cable.userData.grow / 3) * 3);
      }
      if (m.down) m.cable.material.opacity = 0.35 + 0.65 * Math.abs(Math.sin(wall * 8));
      var full = m.q >= MAXQ - 1;
      m.stack.children.forEach(function (c) { c.material = full ? cubeFullMat : cubeMat; });
      if (m.flashT > 0) m.flashT -= dt;
      else m.lamp.material.color.setHex(m.down ? C.alarm : m.connected ? C.lime : full ? C.alarm : C.grey);
      var anim = m.grp.userData.anim;
      if (anim && !REDUCED) {
        if (m.def.shape === "press") anim.position.y = 1.0 + Math.max(0, Math.sin(wall * 4 + m.pos.x)) * 0.25;
        else if (m.def.shape === "robot") anim.rotation.y = Math.sin(wall * 1.6 + m.pos.z) * 0.9;
        else anim.rotation.z = wall * 2;
      }
      m.el.className = "lbl" + (m.down ? " down" : m.connected ? " on" : "") + (full ? " full" : "");
      m.qEl.textContent = m.down ? "cavo caduto" : m.q + "/" + MAXQ;
      placeLabel(m.el, m.pos, 3.1);
    });

    // ERP pulse + rack leds
    erpPulse = Math.max(0, erpPulse - dt * 3);
    var s = 1 + erpPulse * 0.25;
    erpRing.scale.set(s, s, s);
    rackLeds.forEach(function (l, k) { l.material.color.setHex(k < usedPorts() ? C.lime : C.grey); });

    // excel visuals
    sheetLines.forEach(function (l, k) { l.material.color.setHex(excel.asking && Math.sin(wall * 10 + k) > 0 ? C.alarm : C.grey); });
    excel.el.className = "lbl xls" + (excel.asking ? " ask" : "");
    placeLabel(excel.el, xlsPos, 1.2);
    placeLabel(erpLbl, new THREE.Vector3(0, 0, 0), 4.2);

    // gentle camera sway
    if (!REDUCED) { cam.position.x = CAM_BASE.x + Math.sin(wall * 0.15) * 0.8; cam.position.z = CAM_BASE.z + Math.cos(wall * 0.15) * 0.8; cam.lookAt(0, 0, 0); }
  }
  function loop() {
    var dt = Math.min(0.05, clock.getDelta());
    if (!document.hidden) step(dt);
    renderer.render(scene, cam);
    requestAnimationFrame(loop);
  }

  // ---------- start / end ----------
  function bestScore() { return parseInt(storeGet("fabbrica-best") || "0", 10) || 0; }
  function showBest() { var b = bestScore(); $("bestStart").textContent = b ? "record: " + b + " punti" : ""; }
  function start() {
    reset();
    $("start").hidden = true; $("end").hidden = true;
    hud.hidden = false; logEl.hidden = false;
    S.running = true;
    log("turno iniziato: <span class=\"ok\">collega le macchine</span> prima che le code si riempiano");
    resize();
  }
  function rankFor(sc) {
    if (sc < 400) return "stagista del magazzino";
    if (sc < 900) return "capoturno";
    if (sc < 1500) return "responsabile IT";
    return "integration engineer";
  }
  function finish() {
    S.running = false; S.time = 0; updateHud();
    var best = Math.max(bestScore(), S.score); storeSet("fabbrica-best", String(best));
    $("eScore").textContent = S.score;
    $("eRank").textContent = rankFor(S.score);
    $("eDel").textContent = S.delivered;
    $("eLost").textContent = S.lost;
    var tot = S.delivered + S.lost;
    $("ePct").textContent = tot ? Math.round(S.delivered / tot * 100) + "%" : "0%";
    $("eCombo").textContent = S.maxCombo;
    $("eBest").textContent = best;
    $("eAch").innerHTML = ACH.map(function (a) { return '<span class="' + (S.ach[a.id] ? "got" : "") + '">' + a.name + "</span>"; }).join("");
    log("turno finito");
    $("end").hidden = false;
    $("again").focus();
  }
  $("go").addEventListener("click", start);
  $("again").addEventListener("click", start);
  $("copy").addEventListener("click", function () {
    var b = this, addr = $("addr").textContent;
    var done = function () { b.textContent = "copiato"; setTimeout(function () { b.textContent = "copia"; }, 1500); };
    try { navigator.clipboard.writeText(addr).then(done, sel); } catch (e) { sel(); }
    function sel() { var r = document.createRange(); r.selectNodeContents($("addr")); var s = getSelection(); s.removeAllRanges(); s.addRange(r); }
  });

  // ---------- resize ----------
  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h);
    var aspect = w / h;
    var view = Math.max(11.5, 13 / aspect);
    cam.left = -view * aspect; cam.right = view * aspect; cam.top = view; cam.bottom = -view;
    cam.zoom = 1; cam.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);

  reset(); showBest(); resize();
  // a few idle packets so the opening frame is alive behind the start card
  machines.slice(0, 3).forEach(function (m) { produce(m); produce(m); });
  loop();
})();
