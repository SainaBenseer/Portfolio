/* ==========================================================================
   three-scene.js
   Abstract WebGL "data field" background.
   Particles are seeded into loose clusters (a quiet nod to the k-means
   clustering work in the resume) that drift, breathe, and respond to
   mouse parallax + scroll progress. Kept intentionally sparse and dim so
   it reads as atmosphere behind the UI, never competes with it.
   ========================================================================== */
(function () {
  "use strict";

  var canvas = document.getElementById("bg-canvas");
  if (!canvas || typeof THREE === "undefined") return;

  var prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var isMobile = window.innerWidth < 760;
  var isCoarse = window.matchMedia("(pointer: coarse)").matches;

  // ---- renderer / scene / camera -----------------------------------------
  var renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(
    50,
    window.innerWidth / window.innerHeight,
    0.1,
    100
  );
  camera.position.set(0, 0, 14);

  // ---- particle field: seeded into soft clusters -------------------------
  var CLUSTERS = 5;
  var COUNT = isMobile || isCoarse ? 900 : 2600;

  var clusterCenters = [];
  for (var c = 0; c < CLUSTERS; c++) {
    var angle = (c / CLUSTERS) * Math.PI * 2;
    var radius = 5.5 + Math.random() * 2.5;
    clusterCenters.push(
      new THREE.Vector3(
        Math.cos(angle) * radius,
        Math.sin(angle) * radius * 0.6 + (Math.random() - 0.5) * 3,
        (Math.random() - 0.5) * 8
      )
    );
  }

  var positions = new Float32Array(COUNT * 3);
  var seeds = new Float32Array(COUNT); // per-particle drift phase
  var colorMix = new Float32Array(COUNT); // 0 -> accent violet, 1 -> accent teal
  var sizes = new Float32Array(COUNT);

  var accent1 = new THREE.Color(0x8b7cff);
  var accent2 = new THREE.Color(0x52d9c9);

  for (var i = 0; i < COUNT; i++) {
    var center = clusterCenters[i % CLUSTERS];
    var spread = 2.6 + Math.random() * 1.6;
    var v = new THREE.Vector3(
      (Math.random() - 0.5) * 2,
      (Math.random() - 0.5) * 2,
      (Math.random() - 0.5) * 2
    ).normalize().multiplyScalar(Math.random() * spread);

    positions[i * 3] = center.x + v.x;
    positions[i * 3 + 1] = center.y + v.y;
    positions[i * 3 + 2] = center.z + v.z;

    seeds[i] = Math.random() * Math.PI * 2;
    colorMix[i] = Math.random();
    sizes[i] = Math.random();
  }

  var geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute("aMix", new THREE.BufferAttribute(colorMix, 1));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));

  var uniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uScroll: { value: 0 },
    uColorA: { value: accent1 },
    uColorB: { value: accent2 },
    uMouse: { value: new THREE.Vector2(0, 0) }
  };

  var material = new THREE.ShaderMaterial({
    uniforms: uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: [
      "attribute float aSeed;",
      "attribute float aMix;",
      "attribute float aSize;",
      "uniform float uTime;",
      "uniform float uPixelRatio;",
      "uniform float uScroll;",
      "varying float vMix;",
      "varying float vFade;",
      "void main(){",
      "  vMix = aMix;",
      "  vec3 pos = position;",
      "  float drift = uTime * 0.15 + aSeed;",
      "  pos.x += sin(drift) * 0.35;",
      "  pos.y += cos(drift * 0.8) * 0.35;",
      "  pos.z += sin(drift * 0.6) * 0.5;",
      "  pos.y -= uScroll * 4.0;",
      "  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);",
      "  float depthFade = smoothstep(-18.0, 6.0, -mvPosition.z);",
      "  vFade = depthFade;",
      "  gl_PointSize = (1.6 + aSize * 2.6) * uPixelRatio * (12.0 / -mvPosition.z);",
      "  gl_Position = projectionMatrix * mvPosition;",
      "}"
    ].join("\n"),
    fragmentShader: [
      "uniform vec3 uColorA;",
      "uniform vec3 uColorB;",
      "varying float vMix;",
      "varying float vFade;",
      "void main(){",
      "  float d = length(gl_PointCoord - vec2(0.5));",
      "  float alpha = smoothstep(0.5, 0.0, d);",
      "  vec3 col = mix(uColorA, uColorB, vMix);",
      "  gl_FragColor = vec4(col, alpha * 0.85 * vFade);",
      "}"
    ].join("\n")
  });

  var points = new THREE.Points(geometry, material);
  scene.add(points);

  // ---- faint constellation lines within each cluster (static, cheap) ----
  var lineGeom = new THREE.BufferGeometry();
  var linePositions = [];
  var perCluster = Math.floor(COUNT / CLUSTERS);
  for (c = 0; c < CLUSTERS; c++) {
    var base = c * perCluster;
    var links = isMobile ? 10 : 26;
    for (var l = 0; l < links; l++) {
      var a = base + Math.floor(Math.random() * perCluster);
      var b = base + Math.floor(Math.random() * perCluster);
      linePositions.push(
        positions[a * 3], positions[a * 3 + 1], positions[a * 3 + 2],
        positions[b * 3], positions[b * 3 + 1], positions[b * 3 + 2]
      );
    }
  }
  lineGeom.setAttribute("position", new THREE.Float32BufferAttribute(linePositions, 3));
  var lineMaterial = new THREE.LineBasicMaterial({
    color: 0x8b7cff,
    transparent: true,
    opacity: 0.06,
    blending: THREE.AdditiveBlending
  });
  var lines = new THREE.LineSegments(lineGeom, lineMaterial);
  scene.add(lines);

  // ---- interaction state ---------------------------------------------------
  var mouseTarget = { x: 0, y: 0 };
  var mouseCurrent = { x: 0, y: 0 };

  window.addEventListener("mousemove", function (e) {
    mouseTarget.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouseTarget.y = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  window.addEventListener("touchmove", function (e) {
    if (!e.touches || !e.touches[0]) return;
    mouseTarget.x = (e.touches[0].clientX / window.innerWidth) * 2 - 1;
    mouseTarget.y = (e.touches[0].clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  var scrollProgress = 0;
  function updateScroll() {
    var h = document.documentElement;
    var max = h.scrollHeight - h.clientHeight;
    scrollProgress = max > 0 ? h.scrollTop / max : 0;
  }
  window.addEventListener("scroll", updateScroll, { passive: true });
  updateScroll();

  // ---- resize ---------------------------------------------------------------
  function onResize() {
    var w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);
  }
  window.addEventListener("resize", onResize);

  // ---- render loop ------------------------------------------------------
  var clock = new THREE.Clock();

  function renderFrame() {
    var t = clock.getElapsedTime();
    uniforms.uTime.value = t;
    uniforms.uScroll.value += (scrollProgress - uniforms.uScroll.value) * 0.06;

    mouseCurrent.x += (mouseTarget.x - mouseCurrent.x) * 0.04;
    mouseCurrent.y += (mouseTarget.y - mouseCurrent.y) * 0.04;

    points.rotation.y = t * 0.02 + mouseCurrent.x * 0.25;
    points.rotation.x = mouseCurrent.y * 0.15;
    lines.rotation.copy(points.rotation);

    camera.position.x += (mouseCurrent.x * 1.2 - camera.position.x) * 0.05;
    camera.position.y += (-mouseCurrent.y * 0.8 - camera.position.y) * 0.05;
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);
  }

  if (prefersReducedMotion) {
    // Render a single static, centred frame — no continuous animation.
    renderFrame();
  } else {
    (function loop() {
      renderFrame();
      requestAnimationFrame(loop);
    })();
  }

  // Expose scroll-tint hook for main.js if it wants to sync section accents.
  window.__bgScene = { uniforms: uniforms };
})();
