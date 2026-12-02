/* ============================================================
   Three.js 3D Background Scene
   Floating stars, glowing orbs, and birthday gift boxes.
   Gracefully skips if WebGL or Three.js is unavailable.
   ============================================================ */
(function () {
  "use strict";

  const canvas = document.getElementById("bg-canvas");
  if (!canvas) return;

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function initWhenReady() {
    if (typeof THREE === "undefined") {
      setTimeout(initWhenReady, 120);
      return;
    }
    build();
  }

  function build() {
    let renderer, scene, camera;
    let stars, gifts = [], orbs = [];
    let mouseX = 0, mouseY = 0, targetX = 0, targetY = 0;
    let running = true;
    let frameId = null;

    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance"
      });
    } catch (e) {
      return; // no WebGL — CSS gradients still look great
    }

    const DPR = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(DPR);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.setClearColor(0x000000, 0);

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x120826, 0.028);

    camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 0, 16);

    // ---- Lights ----
    const ambient = new THREE.AmbientLight(0xfff8e7, 0.55);
    scene.add(ambient);

    const keyLight = new THREE.PointLight(0xffd700, 1.4, 60);
    keyLight.position.set(6, 8, 10);
    scene.add(keyLight);

    const fillLight = new THREE.PointLight(0xff6b9d, 1.0, 50);
    fillLight.position.set(-8, -4, 8);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(0x4ecdc4, 0.8, 40);
    rimLight.position.set(0, -8, 6);
    scene.add(rimLight);

    // ---- Starfield ----
    const starCount = window.innerWidth < 640 ? 350 : 750;
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(starCount * 3);
    const starSizes = new Float32Array(starCount);
    for (let i = 0; i < starCount; i++) {
      const r = 20 + Math.random() * 40;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      starPos[i * 3 + 2] = r * Math.cos(phi) - 10;
      starSizes[i] = Math.random() * 2 + 0.4;
    }
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute("size", new THREE.BufferAttribute(starSizes, 1));

    const starMat = new THREE.PointsMaterial({
      color: 0xfff8e7,
      size: 0.14,
      transparent: true,
      opacity: 0.85,
      sizeAttenuation: true,
      depthWrite: false
    });
    stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // ---- Floating gift boxes (3D) ----
    const giftColors = [0xff6b9d, 0xffd700, 0x4ecdc4, 0xff8c42, 0x6c9cff];
    const giftCount = window.innerWidth < 640 ? 5 : 9;

    for (let i = 0; i < giftCount; i++) {
      const size = 0.6 + Math.random() * 0.9;
      const geo = new THREE.BoxGeometry(size, size, size);

      const mat = new THREE.MeshStandardMaterial({
        color: giftColors[i % giftColors.length],
        metalness: 0.35,
        roughness: 0.35,
        emissive: giftColors[i % giftColors.length],
        emissiveIntensity: 0.12
      });

      const mesh = new THREE.Mesh(geo, mat);

      // Ribbon cross
      const ribbonMat = new THREE.MeshStandardMaterial({
        color: 0xfff8e7, metalness: 0.5, roughness: 0.25,
        emissive: 0xfff8e7, emissiveIntensity: 0.08
      });
      const ribbonA = new THREE.Mesh(new THREE.BoxGeometry(size * 1.02, size * 0.18, size * 1.02), ribbonMat);
      const ribbonB = new THREE.Mesh(new THREE.BoxGeometry(size * 0.18, size * 1.02, size * 1.02), ribbonMat);
      mesh.add(ribbonA, ribbonB);

      // Keep gifts toward the edges so hero text stays readable
      const side = i % 2 === 0 ? 1 : -1;
      const edgeX = side * (7 + Math.random() * 6);
      const edgeY = (Math.random() - 0.5) * 13;
      mesh.position.set(edgeX, edgeY, (Math.random() - 0.5) * 10 - 4);
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);

      mesh.userData = {
        rotSpeed: {
          x: (Math.random() - 0.5) * 0.008,
          y: (Math.random() - 0.5) * 0.01,
          z: (Math.random() - 0.5) * 0.006
        },
        floatSpeed: 0.4 + Math.random() * 0.7,
        floatAmp: 0.4 + Math.random() * 0.9,
        baseY: mesh.position.y,
        phase: Math.random() * Math.PI * 2
      };

      scene.add(mesh);
      gifts.push(mesh);
    }

    // ---- Glowing orbs (bokeh) ----
    const orbCount = window.innerWidth < 640 ? 8 : 16;
    const orbColors = [0xffd700, 0xff6b9d, 0x4ecdc4, 0xff8c42];
    for (let i = 0; i < orbCount; i++) {
      const radius = 0.12 + Math.random() * 0.3;
      const geo = new THREE.SphereGeometry(radius, 16, 16);
      const color = orbColors[i % orbColors.length];
      const mat = new THREE.MeshBasicMaterial({
        color: color,
        transparent: true,
        opacity: 0.28 + Math.random() * 0.3
      });
      const mesh = new THREE.Mesh(geo, mat);
      // Bias orbs away from the center reading zone
      const oSide = i % 2 === 0 ? 1 : -1;
      mesh.position.set(
        oSide * (5 + Math.random() * 8),
        (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 12 - 3
      );
      mesh.userData = {
        baseX: mesh.position.x,
        baseY: mesh.position.y,
        speed: 0.25 + Math.random() * 0.5,
        amp: 0.6 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2
      };
      scene.add(mesh);
      orbs.push(mesh);
    }

    // ---- Pointer parallax ----
    function onPointerMove(e) {
      const x = (e.touches ? e.touches[0].clientX : e.clientX);
      const y = (e.touches ? e.touches[0].clientY : e.clientY);
      mouseX = (x / window.innerWidth) * 2 - 1;
      mouseY = (y / window.innerHeight) * 2 - 1;
    }
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    // ---- Resize ----
    function onResize() {
      const w = window.innerWidth, h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }
    window.addEventListener("resize", onResize, { passive: true });

    // ---- Visibility pause ----
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        running = false;
        if (frameId) { cancelAnimationFrame(frameId); frameId = null; }
      } else {
        running = true;
        animate();
      }
    });

    // ---- Animate ----
    const clock = new THREE.Clock();

    function animate() {
      if (!running) return;
      frameId = requestAnimationFrame(animate);

      const t = clock.getElapsedTime();

      // Smooth camera parallax
      targetX += (mouseX * 1.4 - targetX) * 0.035;
      targetY += (-mouseY * 1.0 - targetY) * 0.035;
      camera.position.x = targetX;
      camera.position.y = targetY;
      camera.lookAt(0, 0, 0);

      // Slow star drift
      if (stars) {
        stars.rotation.y = t * 0.012;
        stars.rotation.x = Math.sin(t * 0.05) * 0.03;
      }

      // Gift boxes
      for (let i = 0; i < gifts.length; i++) {
        const g = gifts[i];
        const d = g.userData;
        g.rotation.x += d.rotSpeed.x;
        g.rotation.y += d.rotSpeed.y;
        g.rotation.z += d.rotSpeed.z;
        g.position.y = d.baseY + Math.sin(t * d.floatSpeed + d.phase) * d.floatAmp;
      }

      // Orbs
      for (let i = 0; i < orbs.length; i++) {
        const o = orbs[i];
        const d = o.userData;
        o.position.x = d.baseX + Math.sin(t * d.speed + d.phase) * d.amp;
        o.position.y = d.baseY + Math.cos(t * d.speed * 0.8 + d.phase) * d.amp * 0.7;
        o.material.opacity = 0.2 + (Math.sin(t * d.speed * 1.5 + d.phase) * 0.5 + 0.5) * 0.35;
      }

      // Lights breathe
      keyLight.intensity = 1.2 + Math.sin(t * 1.3) * 0.25;
      fillLight.intensity = 0.9 + Math.cos(t * 1.1) * 0.2;

      renderer.render(scene, camera);
    }

    if (prefersReduced) {
      // Render one static frame, no loop
      renderer.render(scene, camera);
    } else {
      animate();
    }

    // Expose a tiny hook for celebration moments
    window.BirthdayScene = {
      celebrate() {
        // quick camera push-in
        const start = camera.position.z;
        const target = start - 2.5;
        const t0 = performance.now();
        (function push() {
          const p = Math.min(1, (performance.now() - t0) / 600);
          camera.position.z = start + (target - start) * (1 - Math.pow(1 - p, 3));
          if (p < 1 && running) requestAnimationFrame(push);
          else setTimeout(() => { camera.position.z = start; }, 400);
        })();
      }
    };
  }

  initWhenReady();
})();
