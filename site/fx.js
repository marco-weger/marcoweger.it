/* Interaction layer: scroll reveal, keyword sweep, scroll-linked timelines, active nav;
   pointer only (and not with reduced motion): spotlight, case tilt, magnetic controls, stack proximity colour, ambient glow.
   No dependencies. Styles in home.css ("interaction layer"). */
(function () {
  "use strict";
  if (!("IntersectionObserver" in window)) return;
  var RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var FINE = matchMedia("(hover: hover) and (pointer: fine)").matches;
  var $ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var idx = function (el) { return Array.prototype.indexOf.call(el.parentNode.children, el); };
  document.documentElement.classList.add("fx");

  // headline lines get an inner wrapper so they can rise out of a mask
  $(".ln").forEach(function (ln) {
    if (ln.firstElementChild && ln.firstElementChild.tagName === "I" && ln.childNodes.length === 1) return;
    var w = document.createElement("i");
    while (ln.firstChild) w.appendChild(ln.firstChild);
    ln.appendChild(w);
    ln.style.setProperty("--d", idx(ln));
  });

  // reveal targets, with stagger inside groups
  var groups = [".sh", ".content h2", ".statement", ".kicker-k", ".lead", ".case", ".ph", ".ops > div", ".stack-l", ".tl > div", ".mail", ".links", "#toAbout"];
  $(groups.join(",")).forEach(function (el) { if (!el.classList.contains("ln")) el.classList.add("rv"); });
  $(".ops > div, .tl > div, .ph").forEach(function (el) { el.style.setProperty("--d", idx(el)); });
  $(".logos li").forEach(function (el, i) { el.classList.add("rv"); el.style.setProperty("--d", i % 9 * 0.6); });
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { rootMargin: "0px 0px -12% 0px", threshold: 0.08 });
  $(".rv, .k").forEach(function (el) { io.observe(el); });

  // active nav item
  var links = $(".nav a"), secs = links.map(function (a) { return document.querySelector(a.getAttribute("href")); });
  var nio = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) links.forEach(function (a, i) { a.classList.toggle("on", secs[i] === e.target); }); });
  }, { rootMargin: "-45% 0px -50% 0px" });
  $(".sec").forEach(function (s) { nio.observe(s); });

  // scroll-linked timelines (the only layout reads on scroll), rAF-throttled
  var tls = $(".tl, .tline"), sraf = 0;
  function fill() {
    sraf = 0;
    var vh = innerHeight;
    tls.forEach(function (t) {
      var r = t.getBoundingClientRect(), p = (vh * 0.75 - r.top) / (r.height || 1);
      t.style.setProperty("--p", Math.max(0, Math.min(1, p)).toFixed(3));
    });
  }
  function onScroll() { if (!sraf) sraf = requestAnimationFrame(fill); }
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll, { passive: true });
  fill();
  if (RM || !FINE) return;

  // spotlight that follows the pointer inside each surface
  $(".case, .ops > div, .st-i, .tl > div, .logos li").forEach(function (el) {
    el.classList.add("fx-spot");
    el.addEventListener("pointermove", function (e) {
      var r = el.getBoundingClientRect();
      el.style.setProperty("--mx", (e.clientX - r.left) + "px");
      el.style.setProperty("--my", (e.clientY - r.top) + "px");
    }, { passive: true });
  });

  // case cards lean slightly toward the pointer
  $(".case").forEach(function (el) {
    el.addEventListener("pointermove", function (e) {
      var r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      el.style.transform = "perspective(1400px) rotateX(" + (-y * 2.2).toFixed(2) + "deg) rotateY(" + (x * 2.2).toFixed(2) + "deg) translateY(-3px)";
    }, { passive: true });
    el.addEventListener("pointerleave", function () { el.style.transform = ""; });
  });

  // magnetic controls
  $(".cta, .copy, .links a, .nav a").forEach(function (el) {
    el.classList.add("fx-mag");
    var k = el.matches(".nav a") ? 0.18 : 0.3;
    el.addEventListener("pointermove", function (e) {
      var r = el.getBoundingClientRect();
      el.style.transform = "translate(" + ((e.clientX - r.left - r.width / 2) * k).toFixed(1) + "px," + ((e.clientY - r.top - r.height / 2) * k).toFixed(1) + "px)";
    }, { passive: true });
    el.addEventListener("pointerleave", function () { el.style.transform = ""; });
  });

  // stack: icons pick up their brand colour as the pointer gets close (radius 260px)
  var stack = document.querySelector(".logos"), tiles = $(".logos li:not(.more)");
  if (stack) {
    stack.addEventListener("pointermove", function (e) {
      tiles.forEach(function (t) {
        var r = t.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        t.style.setProperty("--px", Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / 260).toFixed(3));
      });
    }, { passive: true });
    stack.addEventListener("pointerleave", function () { tiles.forEach(function (t) { t.style.setProperty("--px", 0); }); });
  }

  // soft ambient light following the pointer, eased
  var g = document.createElement("div");
  g.className = "fx-glow"; g.setAttribute("aria-hidden", "true"); document.body.appendChild(g);
  var tx = innerWidth / 2, ty = innerHeight / 2, cx = tx, cy = ty, raf = 0;
  function tick() {
    cx += (tx - cx) * 0.12; cy += (ty - cy) * 0.12;
    g.style.transform = "translate3d(" + cx.toFixed(1) + "px," + cy.toFixed(1) + "px,0)";
    raf = (Math.abs(tx - cx) + Math.abs(ty - cy) > 0.5) ? requestAnimationFrame(tick) : 0;
  }
  addEventListener("pointermove", function (e) { tx = e.clientX; ty = e.clientY; g.classList.add("on"); if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
  document.addEventListener("pointerleave", function () { g.classList.remove("on"); });
})();
