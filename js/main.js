/* ==========================================================================
   main.js
   Scroll-triggered reveals, animated counters, nav interactions.
   Written defensively: core navigation must work even if GSAP/ScrollTrigger
   fail to load (blocked CDN, offline, ad-blocker, slow network). Animation
   is a progressive enhancement layered on top, never a requirement for
   the content to be visible or the nav to function.
   ========================================================================== */
(function () {
  "use strict";

  var prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.addEventListener("DOMContentLoaded", function () {

    /* ---------------- mobile nav toggle (no dependency on GSAP) -------- */
    var navToggle = document.getElementById("navToggle");
    var navLinks = document.getElementById("navLinks");
    if (navToggle && navLinks) {
      navToggle.addEventListener("click", function () {
        var open = navLinks.classList.toggle("open");
        navToggle.setAttribute("aria-expanded", open ? "true" : "false");
      });
      navLinks.querySelectorAll("a").forEach(function (a) {
        a.addEventListener("click", function () {
          navLinks.classList.remove("open");
          navToggle.setAttribute("aria-expanded", "false");
        });
      });
    }

    /* ---------------- active nav link on scroll (no GSAP needed) ------- */
    var sections = document.querySelectorAll("section[id]");
    var navAnchors = document.querySelectorAll("[data-nav]");
    function setActiveNav() {
      var scrollPos = window.scrollY + window.innerHeight * 0.35;
      sections.forEach(function (sec) {
        var top = sec.offsetTop, bottom = top + sec.offsetHeight;
        var id = sec.getAttribute("id");
        var link = document.querySelector('[data-nav][href="#' + id + '"]');
        if (!link) return;
        if (scrollPos >= top && scrollPos < bottom) {
          navAnchors.forEach(function (a) { a.classList.remove("active"); });
          link.classList.add("active");
        }
      });
    }
    window.addEventListener("scroll", setActiveNav, { passive: true });
    setActiveNav();

    /* ---------------- nav background solidify on scroll (plain JS) ----- */
    var nav = document.querySelector(".nav");
    if (nav) {
      window.addEventListener("scroll", function () {
        nav.style.background = window.scrollY > 40
          ? "rgba(12,13,18,.82)"
          : "rgba(16,18,24,.6)";
      }, { passive: true });
    }

    /* ---------------- everything below this line is optional polish --- */
    var gsapReady = typeof gsap !== "undefined";
    var stReady = gsapReady && typeof ScrollTrigger !== "undefined";

    if (prefersReducedMotion || !gsapReady) {
      // No animation library, or the user asked for reduced motion:
      // content is already visible by default CSS, nothing more to do.
      return;
    }

    try {
      document.documentElement.classList.add("js-anim");
      if (stReady) gsap.registerPlugin(ScrollTrigger);

      /* ---------------- hero entrance timeline ------------ */
      var heroEls = document.querySelectorAll(".hero [data-reveal]");
      if (heroEls.length) {
        gsap.set(heroEls, { opacity: 0, y: 28 });
        gsap.timeline({ defaults: { ease: "power3.out" } })
          .to(heroEls, {
            opacity: 1, y: 0, duration: 1, stagger: 0.12,
            onStart: function () { heroEls.forEach(function (e) { e.classList.add("is-visible"); }); }
          }, 0.15);
      }

      if (stReady) {
        /* ---------------- scroll reveals for the rest ------- */
        var revealEls = document.querySelectorAll("[data-reveal]:not(.hero [data-reveal])");
        revealEls.forEach(function (el) {
          gsap.set(el, { opacity: 0, y: 28 });
          ScrollTrigger.create({
            trigger: el,
            start: "top 85%",
            once: true,
            onEnter: function () {
              el.classList.add("is-visible");
              gsap.to(el, { opacity: 1, y: 0, duration: 0.9, ease: "power3.out" });
            }
          });
        });

        /* ---------------- animated stat counters ------------ */
        var counters = document.querySelectorAll(".stat-num[data-count]");
        counters.forEach(function (el) {
          var target = parseFloat(el.getAttribute("data-count"));
          var suffix = el.getAttribute("data-suffix") || "";
          var obj = { val: 0 };
          ScrollTrigger.create({
            trigger: el,
            start: "top 90%",
            once: true,
            onEnter: function () {
              gsap.to(obj, {
                val: target, duration: 1.6, ease: "power2.out",
                onUpdate: function () {
                  var v = Math.floor(obj.val);
                  el.textContent = (target >= 1000 ? v.toLocaleString() : v) + suffix;
                }
              });
            }
          });
        });

        /* ---------------- subtle parallax on portrait -------- */
        var portrait = document.querySelector(".portrait-frame");
        if (portrait) {
          gsap.to(portrait, {
            yPercent: 8, ease: "none",
            scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true }
          });
        }
      } else {
        // GSAP loaded but ScrollTrigger didn't: make sure non-hero reveals
        // are still visible since nothing will ever flip .is-visible.
        document.querySelectorAll("[data-reveal]:not(.hero [data-reveal])").forEach(function (el) {
          el.classList.add("is-visible");
        });
      }
    } catch (err) {
      // Any animation error should never take the content down with it.
      document.documentElement.classList.remove("js-anim");
      console.warn("Animation layer failed, content remains visible:", err);
    }

  });
})();
