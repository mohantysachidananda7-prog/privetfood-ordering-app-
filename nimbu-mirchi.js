import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// Renders an interactive 3D nimbu mirchi charm with Verlet rope physics.
export function createNimbuMirchi(opts = {}) {
  const {
    container,
    canvas = container?.querySelector("canvas"),
    anchorY = () => 0,
    active = () => true,
    shadows = true,
    breeze = true,
  } = opts;

  if (!container || !canvas) {
    return { dispose() {}, setBreeze() {}, pulse() {} };
  }

  let breezeEnabled = breeze;
  const { Vector3, Quaternion } = THREE;
  const smooth = THREE.MathUtils.smoothstep;
  const disposables = [];
  const track = (resource) => {
    disposables.push(resource);
    return resource;
  };

  // Renderer, camera, and lighting
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = THREE.VSMShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 10);

  const BASE_H = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  let viewHeight = BASE_H;

  const resize = () => {
    const w = container.clientWidth || 320;
    const h = container.clientHeight || 420;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.zoom = Math.min(1, Math.sqrt(camera.aspect / 0.85));
    viewHeight = BASE_H / camera.zoom;
    camera.updateProjectionMatrix();
  };

  resize();
  const resizer = new ResizeObserver(resize);
  resizer.observe(container);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.85;
  pmrem.dispose();

  const keyLight = new THREE.DirectionalLight(0xfff1e0, 1.6);
  keyLight.position.set(-3, 4, 5);
  keyLight.castShadow = shadows;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.radius = 10;
  keyLight.shadow.blurSamples = 16;
  keyLight.shadow.bias = -0.0005;
  Object.assign(keyLight.shadow.camera, {
    left: -6,
    right: 6,
    top: 6,
    bottom: -6,
    near: 1,
    far: 20,
  });

  // Backlight keeps the charm silhouette crisp against dark backgrounds
  const rimLight = new THREE.DirectionalLight(0xffe3b5, 2.4);
  rimLight.position.set(2.5, 3, -6);
  scene.add(keyLight, rimLight);

  const shadowWall = new THREE.Mesh(
    track(new THREE.PlaneGeometry(60, 60)),
    track(new THREE.ShadowMaterial({ color: 0x1a0000, opacity: 0.34 }))
  );
  shadowWall.position.z = -1.6;
  shadowWall.receiveShadow = true;
  if (shadows) scene.add(shadowWall);

  // Procedural peel & chilli textures
  function makeCanvasTexture(w, h, draw, repeat) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d"), w, h);
    const tex = track(new THREE.CanvasTexture(c));
    if (repeat) {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(...repeat);
    }
    return tex;
  }

  const peelColor = makeCanvasTexture(512, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#a9b02a");
    grad.addColorStop(0.16, "#e2cf35");
    grad.addColorStop(0.5, "#f3d838");
    grad.addColorStop(0.84, "#e2cf35");
    grad.addColorStop(1, "#a9b02a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle =
        Math.random() < 0.5 ? "rgba(255,240,140,.35)" : "rgba(170,140,20,.25)";
      ctx.beginPath();
      ctx.arc(Math.random() * w, Math.random() * h, 0.6 + Math.random() * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  peelColor.colorSpace = THREE.SRGBColorSpace;

  const peelBump = makeCanvasTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 4200; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const r = 1 + Math.random() * 2.4;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(30,30,30,.6)");
      g.addColorStop(1, "rgba(128,128,128,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });

  const chiliBump = makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = "#808080";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 120; i++) {
        ctx.strokeStyle = `rgba(${Math.random() < 0.5 ? "60,60,60" : "200,200,200"},.25)`;
        ctx.lineWidth = 0.5 + Math.random() * 1.5;
        const x = Math.random() * w;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.bezierCurveTo(x + 6, h * 0.3, x - 6, h * 0.7, x + 3, h);
        ctx.stroke();
      }
    },
    [2, 1]
  );

  // Materials
  const chiliShades = [0x2c7a1c, 0x37881f, 0x25691a, 0x3b8f24, 0x2f7f1d, 0x2a7019];
  const chiliMats = chiliShades.map((hex) =>
    track(
      new THREE.MeshPhysicalMaterial({
        color: hex,
        roughness: 0.3,
        clearcoat: 1,
        clearcoatRoughness: 0.1,
        bumpMap: chiliBump,
        bumpScale: 0.6,
        sheen: 0.3,
        sheenColor: new THREE.Color(0x9fdc6a),
      })
    )
  );
  const calyxMat = track(
    new THREE.MeshStandardMaterial({ color: 0x4d6e1d, roughness: 0.8, envMapIntensity: 0.5 })
  );
  const stemMat = track(
    new THREE.MeshStandardMaterial({ color: 0x6b7f2a, roughness: 0.85, envMapIntensity: 0.5 })
  );
  const threadMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf1e9d6, roughness: 0.95 })
  );
  const lemonMat = track(
    new THREE.MeshPhysicalMaterial({
      map: peelColor,
      roughness: 0.42,
      clearcoat: 0.5,
      clearcoatRoughness: 0.3,
      bumpMap: peelBump,
      bumpScale: 1.4,
    })
  );

  // Geometry builders
  function createChiliGeometry(len, radius, curl, sway) {
    const pts = [];
    const steps = 36;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const body = Math.pow(Math.sin((Math.min(t / 0.86, 1) * Math.PI) / 2), 0.68) * (1 - 0.1 * t);
      const shoulder = 1 + 0.1 * smooth(t, 0.7, 0.92);
      pts.push(new THREE.Vector2(Math.max(radius * body * shoulder, 0.003), t * len));
    }
    pts.push(
      new THREE.Vector2(radius * 0.8, len + 0.02),
      new THREE.Vector2(radius * 0.42, len + 0.04),
      new THREE.Vector2(0.001, len + 0.045)
    );

    const geo = new THREE.LatheGeometry(pts, 28);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let z = pos.getZ(i);
      const y = pos.getY(i);
      const t = Math.min(y / len, 1);
      const ang = Math.atan2(z, x);
      const lobe = 1 + 0.07 * Math.cos(3 * ang + t * 2.5) * smooth(t, 0.08, 0.45);
      const wrinkle = 1 + 0.02 * Math.sin(t * 34 + ang * 2);

      x *= lobe * wrinkle;
      z *= lobe * wrinkle;

      const f = 1 - t;
      x += curl * f * f * f;
      z += sway * Math.sin(f * Math.PI) * f;
      pos.setX(i, x);
      pos.setZ(i, z);
    }
    geo.translate(0, -len, 0);
    geo.computeVertexNormals();
    return track(geo);
  }

  function createCalyxGeometry(radius) {
    const geo = new THREE.CylinderGeometry(radius * 0.5, radius * 1.1, 0.07, 40, 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ang = Math.atan2(z, x);
      const low = y < 0 ? 1 : 0.35;
      const k = 1 + 0.24 * Math.cos(5 * ang) * low;
      pos.setXYZ(i, x * k, y - 0.045 * Math.max(0, Math.cos(5 * ang)) * low, z * k);
    }
    geo.translate(0, 0.02, 0);
    geo.computeVertexNormals();
    return track(geo);
  }

  function createStemGeometry(bend) {
    const curve = new THREE.QuadraticBezierCurve3(
      new Vector3(0, 0.04, 0),
      new Vector3(0.02, 0.15, 0),
      new Vector3(-bend, 0.22, 0.02)
    );
    return track(new THREE.TubeGeometry(curve, 12, 0.024, 8, false));
  }

  function createLemonGeometry(radius) {
    const geo = new THREE.SphereGeometry(radius, 72, 54);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const u = y / radius;
      const absU = Math.abs(u);
      const tip = Math.sign(u) * radius * 0.26 * Math.pow(Math.max(0, absU - 0.62) / 0.38, 3);
      const pinch = 1 - 0.12 * smooth(absU, 0.55, 1);
      pos.setXYZ(i, x * pinch, y * 1.12 + tip, z * pinch);
    }
    geo.computeVertexNormals();
    return track(geo);
  }

  // Assemble the chillies and lemon charm
  const CHILI_COUNT = 6;
  const CHILI_GAP = 0.26;
  const LEMON_R = 0.6;
  const pseudoRand = (i, k) => {
    const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
    return s - Math.floor(s);
  };
  const makeMesh = (geo, mat) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = shadows;
    return m;
  };

  const chiliGroup = new THREE.Group();
  for (let i = 0; i < CHILI_COUNT; i++) {
    const len = 1.0 + pseudoRand(i, 1) * 0.3;
    const radius = 0.135 + pseudoRand(i, 2) * 0.03;

    const chili = new THREE.Group();
    chili.add(
      makeMesh(
        createChiliGeometry(
          len,
          radius,
          0.25 + pseudoRand(i, 3) * 0.25,
          (pseudoRand(i, 4) - 0.5) * 0.18
        ),
        chiliMats[i % chiliMats.length]
      ),
      makeMesh(createCalyxGeometry(radius), calyxMat),
      makeMesh(createStemGeometry(0.04 + pseudoRand(i, 5) * 0.06), stemMat)
    );
    chili.rotation.z = Math.PI / 2 - 0.62 - (pseudoRand(i, 6) - 0.5) * 0.35;
    chili.position.x = 0.05;

    const pivot = new THREE.Group();
    pivot.position.y = -0.12 - i * CHILI_GAP;
    pivot.rotation.y = i * 2.35 + pseudoRand(i, 7) * 0.4;
    pivot.add(chili);
    chiliGroup.add(pivot);
  }

  const CHILI_SPAN = 0.12 + (CHILI_COUNT - 1) * CHILI_GAP + 0.14;
  const makeThreadSegment = (len) =>
    makeMesh(
      track(new THREE.CylinderGeometry(0.02, 0.02, len, 6).translate(0, -len / 2, 0)),
      threadMat
    );

  const chiliThread = makeThreadSegment(CHILI_SPAN);
  chiliGroup.add(chiliThread);

  const lemonGroup = new THREE.Group();
  const LEMON_GAP = 0.1;
  const lemon = makeMesh(createLemonGeometry(LEMON_R), lemonMat);
  lemon.position.y = -LEMON_GAP - LEMON_R * 1.38;
  lemon.rotation.y = 0.6;
  lemonGroup.add(lemon, makeThreadSegment(LEMON_GAP + 0.1));
  const LEMON_SPAN = LEMON_GAP + LEMON_R * 2.76;

  const charm = new THREE.Group();
  charm.add(chiliGroup, lemonGroup);
  scene.add(charm);

  // Verlet chain: anchor + 3 rope nodes + top/joint/bottom of the charm
  const SEG = 0.3;
  const GRAVITY = -40;
  const STEP = 1 / 120;
  const DAMPING = 0.985;
  const MAX_SPEED = 0.05;
  const STRETCH_MAX = 3.5;
  const ROPE_LEN = 4 * SEG;
  const MAX_BEND = THREE.MathUtils.degToRad(35);

  let stretch = 1;
  let recoil = 0;

  const getAnchorPoint = () => {
    const h = container.clientHeight || 1;
    return new Vector3(0, viewHeight / 2 - (anchorY() / h) * viewHeight + 0.1, 0);
  };
  const makeNode = (y, mass) => {
    const p = new Vector3(0, y, 0);
    return { p, q: p.clone(), w: mass ? 1 / mass : 0 };
  };

  const y0 = getAnchorPoint().y;
  const nodes = [0, 1, 2, 3, 4].map((i) => makeNode(y0 - i * SEG, i ? (i < 4 ? 1 : 1.5) : 0));
  nodes.push(
    makeNode(y0 - ROPE_LEN - CHILI_SPAN, 1),
    makeNode(y0 - ROPE_LEN - CHILI_SPAN - LEMON_SPAN, 1.5)
  );
  const [top, joint, bottom] = nodes.slice(4);

  const links = [
    ...nodes.slice(0, 4).map((a, i) => [a, nodes[i + 1], 0, SEG]),
    [top, joint, CHILI_SPAN, CHILI_SPAN],
    [joint, bottom, LEMON_SPAN, LEMON_SPAN],
    [
      top,
      bottom,
      Math.sqrt(
        CHILI_SPAN ** 2 + LEMON_SPAN ** 2 + 2 * CHILI_SPAN * LEMON_SPAN * Math.cos(MAX_BEND)
      ),
      Infinity,
    ],
  ];

  // Three-ply twisted thread mesh
  const knotEnd = new Vector3();
  const threadCurve = new THREE.CatmullRomCurve3(
    [...nodes.slice(0, 5).map((n) => n.p), knotEnd],
    false,
    "chordal"
  );
  const plies = [0, 1, 2].map(() => {
    const m = makeMesh(new THREE.BufferGeometry(), threadMat);
    scene.add(m);
    return m;
  });
  const SAMPLES = 64;
  const PLY_OFFSET = 0.022;
  const PLY_R = 0.024;
  const TWIST = 0.3;

  // Pointer drag, fling, and cursor-wind interaction
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const dragPlane = new THREE.Plane(new Vector3(0, 0, 1), 0);
  const dragTarget = new Vector3();
  const cursor = new Vector3();
  const prevCursor = new Vector3();
  const cursorPush = new Vector3();

  let hasCursor = false;
  let activeGrab = null;
  let justDragged = false;

  const updateRay = (clientX, clientY) => {
    const rect = container.getBoundingClientRect();
    ndc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(ndc, camera);
  };

  const hitTestCharm = (clientX, clientY) => {
    updateRay(clientX, clientY);
    return raycaster.intersectObject(charm, true)[0];
  };

  const onPointerDown = (e) => {
    const hit = hitTestCharm(e.clientX, e.clientY);
    if (!hit) return;
    e.preventDefault();

    const pick = [top, joint, bottom].reduce((closest, node) =>
      node.p.distanceTo(hit.point) < closest.p.distanceTo(hit.point) ? node : closest
    );
    dragPlane.constant = -pick.p.z;
    raycaster.ray.intersectPlane(dragPlane, dragTarget);

    const reach =
      ROPE_LEN + (pick === top ? 0 : CHILI_SPAN) + (pick === bottom ? LEMON_SPAN : 0);
    activeGrab = { node: pick, offset: pick.p.clone().sub(dragTarget), w: pick.w, reach };
    pick.w = 0;

    container.setPointerCapture?.(e.pointerId);
    container.style.cursor = "grabbing";
  };

  const onPointerMove = (e) => {
    updateRay(e.clientX, e.clientY);
    if (activeGrab) {
      raycaster.ray.intersectPlane(dragPlane, dragTarget);
      return;
    }

    dragPlane.constant = 0;
    if (raycaster.ray.intersectPlane(dragPlane, cursor)) {
      if (hasCursor) {
        cursorPush.add(cursor.clone().sub(prevCursor).clampLength(0, 0.4));
      }
      prevCursor.copy(cursor);
      hasCursor = true;
    }
    container.style.cursor = raycaster.intersectObject(charm, true).length ? "grab" : "";
  };

  const onPointerUp = () => {
    if (!activeGrab) return;
    activeGrab.node.w = activeGrab.w;
    activeGrab = null;
    justDragged = true;
    container.style.cursor = "";
    if (stretch > 1.05) recoil = 0.8;
  };

  const onPointerLeave = () => {
    hasCursor = false;
  };

  const onClickCapture = (e) => {
    if (justDragged) {
      e.preventDefault();
      e.stopPropagation();
    }
    justDragged = false;
  };

  const onTouchStart = (e) => {
    if (e.touches[0] && hitTestCharm(e.touches[0].clientX, e.touches[0].clientY)) {
      e.preventDefault();
    }
  };

  container.addEventListener("pointerdown", onPointerDown);
  container.addEventListener("pointermove", onPointerMove);
  container.addEventListener("pointerup", onPointerUp);
  container.addEventListener("pointercancel", onPointerUp);
  container.addEventListener("pointerleave", onPointerLeave);
  container.addEventListener("click", onClickCapture, true);
  container.addEventListener("touchstart", onTouchStart, { passive: false });

  // Physics step
  let twist = 0;
  let spin = 0;
  let simTime = 0;

  function stepPhysics() {
    simTime += STEP;
    const wind = breezeEnabled
      ? (Math.sin(simTime * 0.6) * 0.6 + Math.sin(simTime * 1.7 + 1) * 0.3) * 1.6
      : 0;
    recoil = Math.max(0, recoil - STEP);
    if (!activeGrab) stretch = 1 + (stretch - 1) * 0.9;

    const speedCap = recoil || stretch > 1.02 ? 0.2 : MAX_SPEED;
    for (const node of nodes) {
      if (!node.w) continue;
      const vel = node.p.clone().sub(node.q).multiplyScalar(DAMPING).clampLength(0, speedCap);
      node.q.copy(node.p);
      node.p.add(vel);
      node.p.y += GRAVITY * STEP * STEP;
      node.p.x += wind * STEP * STEP;
      node.p.z *= 0.98;
    }

    if (cursorPush.lengthSq() > 1e-8) {
      for (const node of nodes) {
        if (!node.w) continue;
        const dist = node.p.distanceTo(cursor);
        if (dist < 0.9) {
          node.p.addScaledVector(cursorPush, 0.06 * (1 - dist / 0.9));
        }
      }
      cursorPush.multiplyScalar(0.8);
    }

    if (activeGrab) {
      const goal = dragTarget.clone().add(activeGrab.offset);
      const fromAnchor = goal.clone().sub(nodes[0].p);
      const rigid = activeGrab.reach - ROPE_LEN;
      stretch = Math.min(Math.max((fromAnchor.length() - rigid) / ROPE_LEN, 1), STRETCH_MAX);
      const maxReach = rigid + ROPE_LEN * stretch;
      if (fromAnchor.length() > maxReach) {
        goal.copy(nodes[0].p).add(fromAnchor.setLength(maxReach));
      }
      activeGrab.node.q.copy(activeGrab.node.p);
      activeGrab.node.p.lerp(goal, 0.35);
    }

    // Keep the lemon softly aligned below the chillies
    const totalW = top.w + bottom.w;
    if (totalW) {
      const align = joint.p
        .clone()
        .sub(top.p)
        .setLength(LEMON_SPAN)
        .add(joint.p)
        .sub(bottom.p)
        .multiplyScalar(8e-4 / totalW);
      bottom.p.addScaledVector(align, bottom.w);
      top.p.addScaledVector(align, -top.w);
    }

    for (let iter = 0; iter < 30; iter++) {
      for (const [a, b, minLen, maxLen] of links) {
        const ws = a.w + b.w;
        if (!ws) continue;
        const upper = maxLen === SEG ? SEG * stretch : maxLen;
        const delta = b.p.clone().sub(a.p);
        const dist = delta.length() || 1e-6;
        const targetLen = Math.min(Math.max(dist, minLen), upper);
        if (targetLen === dist) continue;

        delta.multiplyScalar((dist - targetLen) / dist / ws);
        a.p.addScaledVector(delta, a.w);
        b.p.addScaledVector(delta, -b.w);
      }
    }

    if (!activeGrab) spin += (bottom.p.x - bottom.q.x) * 0.12;
    spin = (spin - twist * 0.01) * 0.93;
    twist += spin;
  }

  const DOWN = new Vector3(0, -1, 0);
  const UP = new Vector3(0, 1, 0);
  const qChili = new Quaternion();
  const qLemon = new Quaternion();

  function syncMeshes() {
    chiliGroup.position.copy(top.p);
    chiliThread.scale.y = Math.max(1, top.p.distanceTo(joint.p) / CHILI_SPAN);
    chiliGroup.quaternion
      .setFromUnitVectors(DOWN, joint.p.clone().sub(top.p).normalize())
      .multiply(qChili.setFromAxisAngle(UP, twist));

    lemonGroup.position.copy(joint.p);
    lemonGroup.quaternion
      .setFromUnitVectors(DOWN, bottom.p.clone().sub(joint.p).normalize())
      .multiply(qLemon.setFromAxisAngle(UP, twist * 0.9));

    knotEnd.copy(joint.p).sub(top.p).setLength(0.08).add(top.p);

    const points = threadCurve.getSpacedPoints(SAMPLES);
    const { normals, binormals } = threadCurve.computeFrenetFrames(SAMPLES, false);
    const curveLen = threadCurve.getLength();

    plies.forEach((ply, idx) => {
      const plyPath = points.map((pt, i) => {
        const angle =
          (2 * Math.PI * curveLen * (1 - i / SAMPLES)) / TWIST +
          (idx * 2 * Math.PI) / 3 +
          twist;
        return pt
          .clone()
          .addScaledVector(normals[i], Math.cos(angle) * PLY_OFFSET)
          .addScaledVector(binormals[i], Math.sin(angle) * PLY_OFFSET);
      });
      ply.geometry.dispose();
      ply.geometry = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(plyPath),
        SAMPLES,
        PLY_R,
        5
      );
    });
  }

  let sway = 0;
  let lastFrame = performance.now();
  let accumulator = 0;
  syncMeshes();

  renderer.setAnimationLoop((now) => {
    const dt = Math.min(now - lastFrame, 50) / 1000;
    lastFrame = now;
    if (!active()) return;

    accumulator += dt;
    const steps = Math.floor(accumulator / STEP);
    accumulator -= steps * STEP;

    const from = nodes[0].p.clone();
    const to = getAnchorPoint();
    sway += (Math.max(-0.6, Math.min(0.6, (to.y - from.y) * 4)) - sway) * Math.min(1, dt * 5);
    to.x = sway;

    for (let i = 1; i <= steps; i++) {
      nodes[0].p.lerpVectors(from, to, i / steps);
      stepPhysics();
    }
    syncMeshes();
    renderer.render(scene, camera);
  });

  return {
    setBreeze(enabled) {
      breezeEnabled = Boolean(enabled);
    },
    pulse(forceX = 0.14) {
      bottom.p.x += forceX;
      joint.p.x += forceX * 0.6;
      recoil = 0.5;
    },
    dispose() {
      renderer.setAnimationLoop(null);
      resizer.disconnect();
      container.removeEventListener("pointerdown", onPointerDown);
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerup", onPointerUp);
      container.removeEventListener("pointercancel", onPointerUp);
      container.removeEventListener("pointerleave", onPointerLeave);
      container.removeEventListener("click", onClickCapture, true);
      container.removeEventListener("touchstart", onTouchStart);
      plies.forEach((p) => p.geometry.dispose());
      disposables.forEach((d) => d.dispose());
      envTex.dispose();
      renderer.dispose();
    },
  };
}
