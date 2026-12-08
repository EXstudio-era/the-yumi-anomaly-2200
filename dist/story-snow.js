(() => {
  'use strict';

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const random = (min, max) => min + Math.random() * (max - min);

  for (const canvas of document.querySelectorAll('canvas[data-flakes]')) {
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    const flakes = [];
    let width = 0;
    let height = 0;
    let lastTime = 0;
    let wind = 0;
    let gust = 0;
    let nextGust = 0;
    let frame = 0;

    function draw(time) {
      const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 0;
      lastTime = time;
      if (time >= nextGust) {
        gust = random(-49, 49);
        nextGust = time + random(1300, 4200);
      }
      wind += (gust - wind) * dt * 0.9;
      ctx.clearRect(0, 0, width, height);

      for (const flake of flakes) {
        const sway = Math.sin(time / 940 + flake.phase) * (4 + 13 * flake.depth);
        flake.x += (wind * (0.3 + flake.depth) + sway) * dt;
        flake.y += flake.speed * dt;
        if (flake.y > height + 8) {
          flake.y = -8;
          flake.x = random(0, width);
        }
        if (flake.x < -8) flake.x = width + 8;
        if (flake.x > width + 8) flake.x = -8;

        const radius = 0.85 + flake.depth * 1.9;
        ctx.fillStyle = `rgba(225, 240, 249, ${0.17 + 0.5 * flake.depth})`;
        ctx.beginPath();
        ctx.ellipse(flake.x, flake.y, radius, radius * 0.66, flake.phase, 0, Math.PI * 2);
        ctx.fill();
      }
      frame = requestAnimationFrame(draw);
    }

    function resize() {
      cancelAnimationFrame(frame);
      lastTime = 0;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height || reducedMotion.matches || document.hidden) return;
      const scale = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      flakes.length = 0;
      for (let i = 0; i < Number(canvas.dataset.flakes); i++) {
        const depth = Math.random();
        flakes.push({ x: random(0, width), y: random(0, height), depth,
          speed: 13 + depth * 48, phase: random(0, 2 * Math.PI) });
      }
      frame = requestAnimationFrame(draw);
    }

    new ResizeObserver(resize).observe(canvas);
    reducedMotion.addEventListener('change', resize);
    document.addEventListener('visibilitychange', resize);
  }
})();
