/* Page behaviour shared by the home and /su-di-me/. Saved language is already applied by boot.js in <head>;
   this file wires the language toggle, the copy button, the method pipeline reveal and the hidden terminal.
   On a language change it fires a "langchange" event on <html> so the 3D scene (home.js) redraws its texts. */
(function () {
  var html = document.documentElement;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // localStorage can throw (private mode, blocked storage): preferences are a convenience, never a requirement.
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function $(id) { return document.getElementById(id); }
  var langBtn = $('lang-toggle'), termBtn = $('term-toggle'), closeBtn = $('console-close'), con = $('console');

  /* ---------- language ---------- */
  var LABELS = {
    it: { lang: 'EN, switch to English', term: 'Apri il terminale', close: 'Chiudi', con: 'Terminale', nav: 'Sezioni' },
    en: { lang: 'IT, passa all’italiano', term: 'Open the terminal', close: 'Close', con: 'Terminal', nav: 'Sections' }
  };
  function setLang(lang) {
    var l = LABELS[lang];
    html.setAttribute('data-lang', lang);
    html.setAttribute('lang', lang);
    if (langBtn) { langBtn.textContent = lang === 'it' ? 'EN' : 'IT'; langBtn.setAttribute('aria-label', l.lang); }
    if (termBtn) termBtn.setAttribute('aria-label', l.term);
    if (closeBtn) closeBtn.setAttribute('aria-label', l.close);
    if (con) con.setAttribute('aria-label', l.con);
    document.querySelectorAll('nav.nav').forEach(function (n) { n.setAttribute('aria-label', l.nav); });
    try { html.dispatchEvent(new CustomEvent('langchange', { detail: lang })); } catch (e) {}
  }
  setLang(html.getAttribute('data-lang') === 'en' ? 'en' : 'it');
  if (langBtn) langBtn.addEventListener('click', function () {
    var next = html.getAttribute('data-lang') === 'it' ? 'en' : 'it';
    setLang(next); store('portfolio-lang', next);
  });

  /* ---------- copy e-mail ---------- */
  document.querySelectorAll('button.copy').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var it = btn.querySelector('.lang-it'), en = btn.querySelector('.lang-en');
      function done() { it.textContent = 'copiato'; en.textContent = 'copied'; setTimeout(function () { it.textContent = 'copia'; en.textContent = 'copy'; }, 1800); }
      function fallback() { var a = btn.parentNode.querySelector('a'); var r = document.createRange(); r.selectNodeContents(a); var s = getSelection(); s.removeAllRanges(); s.addRange(r); }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(btn.getAttribute('data-copy')).then(done, fallback);
      else fallback();
    });
  });

  /* ---------- "su di me" round trip: back to the same point of the home, not the top ----------
     The offset is stored relative to the content sections, so it holds whether or not the 3D story
     (which adds a tall scroll track above them) is running. sessionStorage can throw: then it's a plain link. */
  var KEY = 'mwScroll', content = document.querySelector('main.content');
  function ss(op, v) { try { return op === 'get' ? sessionStorage.getItem(KEY) : op === 'set' ? sessionStorage.setItem(KEY, v) : sessionStorage.removeItem(KEY); } catch (e) { return null; } }
  var toAbout = $('toAbout');
  if (toAbout && content) toAbout.addEventListener('click', function () { ss('set', String(Math.round(scrollY - content.offsetTop))); });
  if (content) {
    var saved = ss('get');
    if (saved !== null) {
      ss('del');
      try { history.scrollRestoration = 'manual'; } catch (e) {}
      var back = function () { scrollTo(0, content.offsetTop + Number(saved)); };
      back(); addEventListener('load', back);
    }
    // page restored from the back/forward cache: it is already in place, just drop the stored offset
    addEventListener('pageshow', function (e) { if (e.persisted) ss('del'); });
  }
  var backLink = $('back');
  if (backLink) backLink.addEventListener('click', function (e) {
    var ref = '';
    try { ref = new URL(document.referrer).origin === location.origin ? new URL(document.referrer).pathname : ''; } catch (err) {}
    if (ss('get') !== null && (ref === '/' || ref === '/index.html') && history.length > 1) { e.preventDefault(); history.back(); }
    else ss('del');   // plain link to /#percorso: let the anchor decide, not a stale offset
  });

  /* ---------- method pipeline: lime bars run in when it scrolls into view ---------- */
  var pipe = $('pipe');
  if (pipe && html.classList.contains('anim')) {
    new IntersectionObserver(function (es, io) { es.forEach(function (e) { if (e.isIntersecting) { pipe.classList.add('run'); io.disconnect(); } }); }, { threshold: 0.4 }).observe(pipe);
  }

  /* ---------- easter-egg terminal ---------- */
  if (!con) return;
  var out = $('console-out'), form = $('console-form'), input = $('console-in');
  function t(it, en) { return html.getAttribute('data-lang') === 'en' ? en : it; }
  function print(text, cls) { var d = document.createElement('div'); if (cls) d.className = cls; d.textContent = text; out.appendChild(d); out.scrollTop = out.scrollHeight; }
  function openCon() {
    if (!con.hidden) { input.focus(); return; }
    con.hidden = false; termBtn.setAttribute('aria-expanded', 'true');
    if (!out.childNodes.length) print(t('Benvenuto. Scrivi "help" per i comandi.', 'Welcome. Type "help" for commands.'), 'hl');
    input.focus();
  }
  function closeCon() {
    if (con.hidden) return;
    var hadFocus = con.contains(document.activeElement);
    con.hidden = true; termBtn.setAttribute('aria-expanded', 'false');
    if (hadFocus) termBtn.focus();
  }
  termBtn.addEventListener('click', function () { con.hidden ? openCon() : closeCon(); });
  closeBtn.addEventListener('click', closeCon);
  document.addEventListener('keydown', function (e) {
    var el = document.activeElement;
    var typingField = el && (/INPUT|TEXTAREA|SELECT/.test(el.tagName) || el.isContentEditable);
    // Ignore Cmd/Ctrl combos. Alt stays allowed: Option+5 types ~ on Italian Macs.
    if ((e.key === '~' || e.key === '`' || e.key === '\\') && !typingField && !e.metaKey && !e.ctrlKey) { e.preventDefault(); openCon(); }
    else if (e.key === 'Escape' && !con.hidden) closeCon();
  });

  function rain(ms) {
    if (reduce) return wait(0);
    var c = $('rain'), x = c.getContext('2d');
    var lime = getComputedStyle(html).getPropertyValue('--lime').trim() || '#c8f031', bg = '#000000';
    c.hidden = false; c.style.opacity = '1';
    var dpr = Math.min(window.devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight, size = 16, cols = Math.ceil(w / size), drops = [];
    c.width = w * dpr; c.height = h * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (var i = 0; i < cols; i++) drops[i] = Math.random() * -40;
    var chars = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉ01<>/{}=';
    var stop = performance.now() + ms;
    return new Promise(function (resolve) {
      (function frame(now) {
        x.fillStyle = bg; x.globalAlpha = 0.12; x.fillRect(0, 0, w, h); x.globalAlpha = 1;
        x.fillStyle = lime; x.font = size + 'px "JetBrains Mono", monospace';
        for (var i = 0; i < cols; i++) {
          x.fillText(chars[(Math.random() * chars.length) | 0], i * size, drops[i] * size);
          if (drops[i] * size > h && Math.random() > 0.975) drops[i] = 0;
          drops[i] += 1;
        }
        if (now < stop) requestAnimationFrame(frame);
        else { c.style.opacity = '0'; setTimeout(function () { c.hidden = true; resolve(); }, 600); }
      })(performance.now());
    });
  }
  // Full-screen invert. Kept under WCAG 2.3.1 (max 3 flashes per second): 3 flashes, one every 400 ms.
  function flicker() {
    if (reduce) return;
    var n = 0, id = setInterval(function () { document.body.style.filter = (n % 2 === 0) ? 'invert(1)' : ''; if (++n > 5) { clearInterval(id); document.body.style.filter = ''; } }, 200);
  }
  function go(hash) { var el = document.querySelector(hash); if (el) { closeCon(); el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); } }

  var cmds = {
    help: function () { print(t('comandi: whoami, ls, cd <sezione>, cat caffe.txt, matrix, sudo assumimi, hal, stacca, 42, fuori-orario, clear, exit', 'commands: whoami, ls, cd <section>, cat caffe.txt, matrix, sudo hire-me, hal, stacca, 42, off-hours, clear, exit')); },
    whoami: function () { print(t('marco weger. consulente IT per aziende di produzione. collego macchine, gestionali e strumenti d’ufficio, dal 2017.', 'marco weger. IT consultant for manufacturing companies. I connect machines, ERPs and office tools, since 2017.')); },
    ls: function () { print(t('il-problema/  lavori/  metodo/  percorso/  contatti/  caffe.txt', 'the-problem/  work/  method/  background/  contact/  caffe.txt')); },
    'cat caffe.txt': function () { print(t('Offro io. hello@marcoweger.it', 'My treat. hello@marcoweger.it'), 'hl'); },
    matrix: async function () { print('Wake up, Neo...', 'hl'); await rain(3200); print(t('Segui il coniglio bianco: hello@marcoweger.it', 'Follow the white rabbit: hello@marcoweger.it')); },
    'sudo assumimi': function () { print('[sudo] password: ********'); print(t('Permesso concesso. Scrivi a hello@marcoweger.it', 'Permission granted. Write to hello@marcoweger.it'), 'hl'); },
    hal: function () { print(t('Mi dispiace, Dave. Temo di non poterlo fare.', 'I’m sorry, Dave. I’m afraid I can’t do that.')); },
    stacca: function () { flicker(); print('STACCA STACCA.', 'hl'); },
    '42': function () { print(t('La risposta c’è. È la domanda che va capita: per questo si comincia dall’audit.', 'The answer exists. It’s the question you need to understand: that’s why we start with an audit.')); },
    'rm -rf /': function () { print(t('Bel tentativo.', 'Nice try.')); },
    'fuori-orario': function () {
      print(t('Quando non collego sistemi:', 'When I’m not wiring systems together:'), 'hl');
      [['Tambeer Fest', t('fondatore e presidente', 'founder and president'), 'tambeerfest'],
       ['USO Trescore', t('presidente', 'president'), 'uso_trescore'],
       ['Milan Club Barlafüs', t('vicepresidente', 'vice-president'), 'barlafuscrema']].forEach(function (r) {
        var d = document.createElement('div');
        d.textContent = (r[0] + '                    ').slice(0, 20) + (r[1] + '                         ').slice(0, 25);
        var a = document.createElement('a'); a.href = 'https://www.instagram.com/' + r[2] + '/'; a.target = '_blank'; a.rel = 'noopener';
        a.textContent = '@' + r[2]; d.appendChild(a); out.appendChild(d);
      });
      out.scrollTop = out.scrollHeight;
    },
    clear: function () { out.textContent = ''; },
    exit: function () { print('Hasta la vista, baby.', 'hl'); setTimeout(closeCon, 900); }
  };
  var CD = { 'il-problema': '#cosa', 'the-problem': '#cosa', 'cosa-faccio': '#cosa', 'what-i-do': '#cosa', lavori: '#lavori', work: '#lavori', metodo: '#metodo', method: '#metodo', percorso: '#percorso', background: '#percorso', contatti: '#contatti', contact: '#contatti' };
  Object.keys(CD).forEach(function (k) { cmds['cd ' + k] = function () { go(CD[k]); }; });
  cmds['sudo hire-me'] = cmds['sudo assumimi']; cmds.aiuto = cmds.help; cmds['off-hours'] = cmds['fuori-orario']; cmds.hobby = cmds['fuori-orario']; cmds['cat coffee.txt'] = cmds['cat caffe.txt'];
  // Like a real shell: Up/Down walk the history, Tab completes a command name.
  var hist = [], hpos = 0;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var raw = input.value.trim(); input.value = '';
    if (!raw) return;
    hist.push(raw); hpos = hist.length;
    print('$ ' + raw, 'echo');
    var fn = cmds[raw.toLowerCase().replace(/\s+/g, ' ').replace(/\/$/, '')];
    if (fn) fn(); else print(t('comando non trovato: ' + raw + '. Prova "help".', 'command not found: ' + raw + '. Try "help".'));
  });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      if (!hist.length) return;
      e.preventDefault();
      hpos = Math.max(0, Math.min(hist.length, hpos + (e.key === 'ArrowUp' ? -1 : 1)));
      input.value = hist[hpos] || '';
    } else if (e.key === 'Tab' && input.value) {
      var v = input.value.toLowerCase(), hits = Object.keys(cmds).filter(function (k) { return k.indexOf(v) === 0; });
      if (!hits.length) return;
      e.preventDefault();
      if (hits.length === 1) input.value = hits[0];
      else print(hits.join('  '), 'echo');
    }
  });
})();
