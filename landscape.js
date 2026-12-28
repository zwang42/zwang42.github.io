// An ink-stippled reward landscape. Agents follow a noisy gradient uphill.
(() => {
  const canvas = document.getElementById("landscape");
  const ctx = canvas.getContext("2d");
  const styles = getComputedStyle(document.documentElement);
  const INK = styles.getPropertyValue("--text").trim();
  const SIGNAL = styles.getPropertyValue("--signal").trim();
  const PAPER = styles.getPropertyValue("--background").trim();

  const GRAIN = 1.5; // CSS pixels per ink dot
  const NEAR = 1.3, FAR = 9, CAMERA = 1.75;
  const MAX_AGENTS = 9;
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  // [x, z, height, radius]
  const PEAKS = [
    [1.5, 4.3, 1.75, 0.95], [-2.3, 4.6, 1.25, 0.9], [-0.5, 6.4, 1.5, 1.1],
    [4.2, 5.4, 1.35, 1.1], [-5.2, 6.2, 1.7, 1.3], [7.2, 7.4, 1.8, 1.4],
    [-0.5, 2.9, 0.5, 0.55], [2.9, 2.9, 0.45, 0.5], [-8.5, 7.8, 1.7, 1.4],
  ];

  const hash = (x, y) => {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    let u = x - xi, v = y - yi;
    u *= u * (3 - 2 * u);
    v *= v * (3 - 2 * v);
    const top = hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u;
    const low = hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u;
    return top * (1 - v) + low * v;
  };
  const height = (x, z) => {
    let h = 0.34 * noise(x * 1.3, z * 1.3) + 0.12 * noise(x * 3.7, z * 3.7) + 0.035 * noise(x * 11, z * 11);
    for (const [px, pz, a, r] of PEAKS) {
      h += a * Math.exp(-((x - px) ** 2 + (z - pz) ** 2) / (r * r));
    }
    return h;
  };
  const slope = (x, z, e) => [
    (height(x + e, z) - height(x - e, z)) / (2 * e),
    (height(x, z + e) - height(x, z - e)) / (2 * e),
  ];

  let w = 0, h = 0, focal, horizon, depth, backdrop;
  let agents = [], frame = 0, visible = true;

  const project = (x, z) => [w / 2 + (x * focal) / z, horizon + ((CAMERA - height(x, z)) * focal) / z];

  function render() {
    focal = h * 1.55;
    horizon = h * 0.3;
    depth = new Float32Array(w * h); // 0 means sky

    // March each column front to back, filling only what rises above nearer ground.
    for (let sx = 0; sx < w; sx++) {
      const dir = (sx - w / 2) / focal;
      let top = h, lastY = h, lastZ = NEAR;
      for (let z = NEAR; z < FAR && top > 0; z *= 1.006) {
        const y = horizon + ((CAMERA - height(dir * z, z)) * focal) / z;
        const from = Math.max(0, Math.ceil(y));
        for (let sy = top - 1; sy >= from; sy--) {
          const t = lastY > y ? Math.min(1, Math.max(0, (lastY - sy) / (lastY - y))) : 1;
          depth[sy * w + sx] = lastZ + (z - lastZ) * t;
        }
        top = Math.min(top, from);
        lastY = y;
        lastZ = z;
      }
    }

    const bands = new Int16Array(w * h);
    const tones = new Float32Array(w * h);
    for (let i = 0; i < depth.length; i++) {
      const z = depth[i];
      if (!z) continue;
      const x = (((i % w) - w / 2) / focal) * z;
      const [gx, gz] = slope(x, z, 0.03);
      const light = (0.75 * gx - 0.25 * gz + 0.55) / Math.hypot(gx, gz, 1);
      const haze = 1 - 0.55 * ((z - NEAR) / (FAR - NEAR));
      tones[i] = Math.min(0.9, Math.max(0.1, 0.8 - 1.15 * light)) * haze;
      bands[i] = Math.floor(height(x, z) * 9);
    }

    backdrop = document.createElement("canvas");
    backdrop.width = w;
    backdrop.height = h;
    const bctx = backdrop.getContext("2d");
    bctx.fillStyle = INK;
    for (let i = 0; i < depth.length; i++) {
      const z = depth[i];
      if (!z) continue;
      const sx = i % w, sy = (i / w) | 0;
      const above = sy ? depth[i - w] : z;
      const ridge = sy > 0 && (!above || above - z > 0.35);
      const contour = (sy > 0 && above && bands[i] !== bands[i - w]) || (sx > 0 && depth[i - 1] && bands[i] !== bands[i - 1]);
      // Interleaved gradient noise spaces dots evenly; the hash keeps it hand-inked.
      const even = (52.9829189 * ((0.06711056 * sx + 0.00583715 * sy) % 1)) % 1;
      const grain = 0.5 * even + 0.5 * hash(sx + 911, sy + 577);
      if ((ridge && grain < 0.9) || (contour && grain < 0.7) || grain < tones[i]) bctx.fillRect(sx, sy, 1, 1);
    }
  }

  function spawn(x, z) {
    agents.push({ x, z, vx: 0, vz: 0, trail: [[x, z]], age: 0, rest: 0 });
    if (agents.length > MAX_AGENTS) agents.shift();
  }

  function spawnRandom() {
    const z = 2 + Math.random() * 2.5;
    const reach = Math.min(5, ((w / 2) / focal) * z * 0.9);
    spawn((Math.random() * 2 - 1) * reach, z);
  }

  function step(a) {
    a.age++;
    const [gx, gz] = slope(a.x, a.z, 0.12);
    const steep = Math.hypot(gx, gz);
    if ((steep < 0.12 && a.age > 60) || a.age > 900) {
      a.rest++;
      return;
    }
    const n = steep || 1;
    a.vx = a.vx * 0.86 + (gx / n) * 0.0016 + (Math.random() - 0.5) * 0.0045;
    a.vz = a.vz * 0.86 + (gz / n) * 0.0016 + (Math.random() - 0.5) * 0.0045;
    a.x += a.vx;
    a.z = Math.min(FAR - 0.2, Math.max(NEAR + 0.1, a.z + a.vz));
    if (a.age % 3 === 0) a.trail.push([a.x, a.z]);
  }

  function shown(sx, sy, z) {
    const x = Math.round(sx), y = Math.round(sy) + 1;
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const d = depth[y * w + x];
    return !d || z < d + 0.2;
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(backdrop, 0, 0);
    for (const a of agents) {
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, a.rest - 180) / 90);
      ctx.beginPath();
      let pen = false;
      for (const [x, z] of a.trail) {
        const [sx, sy] = project(x, z);
        const on = shown(sx, sy, z);
        if (on && pen) ctx.lineTo(sx, sy);
        else if (on) ctx.moveTo(sx, sy);
        pen = on;
      }
      ctx.lineJoin = "round";
      ctx.strokeStyle = PAPER;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.strokeStyle = SIGNAL;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      const [sx, sy] = project(a.x, a.z);
      if (shown(sx, sy, a.z)) {
        ctx.beginPath();
        ctx.arc(sx, sy, 4, 0, Math.PI * 2);
        ctx.fillStyle = SIGNAL;
        ctx.fill();
        ctx.strokeStyle = PAPER;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  function settle() {
    for (const a of agents) while (!a.rest) step(a);
    draw();
  }

  let last = 0;
  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (now - last < 15) return; // same pace on high-refresh screens
    last = now;
    agents.forEach(step);
    agents = agents.filter((a) => a.rest < 270);
    while (agents.length < 4) spawnRandom();
    draw();
  }

  function play() {
    cancelAnimationFrame(frame);
    if (!w) return;
    if (still.matches) settle();
    else if (visible) frame = requestAnimationFrame(tick);
  }

  function resize() {
    const nw = Math.round(canvas.clientWidth / GRAIN), nh = Math.round(canvas.clientHeight / GRAIN);
    if (!nw || !nh || (nw === w && nh === h)) return;
    w = canvas.width = nw;
    h = canvas.height = nh;
    render();
    if (!agents.length) {
      for (let i = 0; i < 4; i++) spawnRandom();
      // Start mid-climb so the first frame already has paths.
      for (let i = 0; i < 240; i++) agents.forEach(step);
    }
    draw();
    play();
  }

  canvas.addEventListener("click", (e) => {
    const box = canvas.getBoundingClientRect();
    const sx = Math.min(w - 1, Math.floor(((e.clientX - box.left) / box.width) * w));
    const sy = Math.min(h - 1, Math.floor(((e.clientY - box.top) / box.height) * h));
    const z = depth[sy * w + sx];
    if (!z) return;
    spawn(((sx - w / 2) / focal) * z, z);
    if (still.matches) settle();
  });

  still.addEventListener("change", play);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    play();
  }).observe(canvas);

  resize(); // Draw now; the observer's first call can arrive late.
  let timer;
  new ResizeObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(resize, 120);
  }).observe(canvas);
})();
