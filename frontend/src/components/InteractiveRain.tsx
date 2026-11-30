import { useEffect, useRef } from "react";

type Drop = {
  x: number;
  y: number;
  depth: number;
  sideways: number;
};

type Spray = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
};

type Ripple = { x: number; y: number; age: number };
const rippleDuration = 0.78;

export function InteractiveRain() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const scene = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !scene || !ctx) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const drops: Drop[] = [];
    const spray: Spray[] = [];
    const ripples: Ripple[] = [];
    const cursor = { x: 0, y: 0, strength: 0, active: false };
    let width = 0;
    let height = 0;
    let frame = 0;
    let lastFrame = 0;
    let visible = true;
    let lastRippleAt = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      const resolution = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.round(width * resolution);
      canvas.height = Math.round(height * resolution);
      ctx.setTransform(resolution, 0, 0, resolution, 0, 0);

      const count = Math.min(185, Math.max(65, Math.round(width * height / 6200)));
      drops.length = 0;
      for (let i = 0; i < count; i++) {
        drops.push({ x: Math.random() * width, y: Math.random() * height, depth: Math.random(), sideways: 0 });
      }
    };

    const followPointer = (event: PointerEvent) => {
      if (motion.matches || !event.isPrimary) return;
      const { left, top } = scene.getBoundingClientRect();
      const x = event.clientX - left;
      const y = event.clientY - top;
      const distance = Math.hypot(x - cursor.x, y - cursor.y);
      const pressed = event.type === "pointerdown";
      if (pressed || (cursor.active && distance > 12 && event.timeStamp - lastRippleAt > 90)) {
        if (ripples.length === 9) ripples.shift();
        ripples.push({ x, y, age: 0 });
        lastRippleAt = event.timeStamp;
      }
      if (cursor.active && distance > 12 && spray.length < 44) {
        for (let i = 0; i < 3; i++) {
          spray.push({
            x: x + (Math.random() - 0.5) * 24,
            y: y + (Math.random() - 0.5) * 16,
            vx: (Math.random() - 0.5) * 145,
            vy: -25 - Math.random() * 75,
            life: 0.26 + Math.random() * 0.15,
          });
        }
      }
      cursor.x = x;
      cursor.y = y;
      cursor.active = true;
    };

    const releasePointer = () => { cursor.active = false; };
    const releaseTouch = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") releasePointer();
    };

    const draw = (now: number) => {
      const dt = Math.min((now - lastFrame) / 1000 || 0.016, 0.035);
      lastFrame = now;
      ctx.clearRect(0, 0, width, height);
      cursor.strength += ((cursor.active ? 1 : 0) - cursor.strength) * Math.min(1, 9 * dt);
      const radius = Math.min(155, Math.max(100, width * 0.11));
      ctx.lineCap = "round";

      if (cursor.strength > 0.01) {
        const glow = ctx.createRadialGradient(cursor.x, cursor.y, 0, cursor.x, cursor.y, radius * 1.6);
        glow.addColorStop(0, "rgba(255, 185, 91, 0.14)");
        glow.addColorStop(1, "rgba(255, 185, 91, 0)");
        ctx.globalAlpha = cursor.strength;
        ctx.fillStyle = glow;
        ctx.fillRect(cursor.x - radius * 1.6, cursor.y - radius * 1.6, radius * 3.2, radius * 3.2);
      }

      ctx.strokeStyle = "#ffdd9f";
      ctx.lineWidth = 1;
      for (let i = ripples.length - 1; i >= 0; i--) {
        const ripple = ripples[i];
        ripple.age += dt;
        const progress = ripple.age / rippleDuration;
        if (progress >= 1) {
          ripples.splice(i, 1);
          continue;
        }
        const spread = 10 + 87 * (1 - (1 - progress) ** 2);
        ctx.globalAlpha = 0.48 * (1 - progress) ** 2;
        ctx.beginPath();
        ctx.ellipse(ripple.x, ripple.y, spread, spread * 0.37, -0.13, 0, Math.PI * 2);
        ctx.stroke();
      }

      for (const drop of drops) {
        const dx = drop.x - cursor.x;
        const dy = drop.y - cursor.y;
        const distance = Math.hypot(dx, dy);
        const influence = Math.max(0, 1 - distance / radius) * cursor.strength;
        const drift = -54 - 65 * drop.depth;
        const fall = 270 + 450 * drop.depth;
        drop.sideways += ((dx / (distance || 1)) * influence * 530 - drop.sideways) * Math.min(1, 8 * dt);
        const vx = drift + drop.sideways;
        drop.x += vx * dt;
        drop.y += fall * (1 - influence * 0.34) * dt;

        if (drop.y > height + 30 || drop.x < -45 || drop.x > width + 45) {
          drop.x = Math.random() * (width + 120);
          drop.y = -Math.random() * 45;
          drop.sideways = 0;
        }

        const length = 5 + drop.depth * 23;
        ctx.beginPath();
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x - (vx / fall) * length, drop.y - length);
        ctx.lineWidth = 0.55 + drop.depth * 0.65;
        ctx.strokeStyle = influence > 0.2 ? "#fff0c8" : "#d8e9ff";
        ctx.globalAlpha = 0.13 + drop.depth * 0.24 + influence * 0.4;
        ctx.stroke();
      }

      ctx.fillStyle = "#ffe7ae";
      for (let i = spray.length - 1; i >= 0; i--) {
        const particle = spray[i];
        particle.life -= dt;
        if (particle.life <= 0) {
          spray.splice(i, 1);
          continue;
        }
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.vy += 320 * dt;
        ctx.globalAlpha = particle.life * 1.6;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, 1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(draw);
    };

    const updatePlayback = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      lastFrame = 0;
      if (visible && !document.hidden && !motion.matches) frame = requestAnimationFrame(draw);
      else {
        cursor.active = false;
        cursor.strength = 0;
        ripples.length = 0;
        spray.length = 0;
        ctx.clearRect(0, 0, width, height);
      }
    };

    const resizeObserver = new ResizeObserver(resize);
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updatePlayback();
    });

    resize();
    resizeObserver.observe(canvas);
    intersectionObserver.observe(scene);
    scene.addEventListener("pointermove", followPointer, { passive: true });
    scene.addEventListener("pointerdown", followPointer, { passive: true });
    scene.addEventListener("pointerup", releaseTouch);
    scene.addEventListener("pointerleave", releasePointer);
    scene.addEventListener("pointercancel", releasePointer);
    document.addEventListener("visibilitychange", updatePlayback);
    motion.addEventListener("change", updatePlayback);
    updatePlayback();

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      scene.removeEventListener("pointermove", followPointer);
      scene.removeEventListener("pointerdown", followPointer);
      scene.removeEventListener("pointerup", releaseTouch);
      scene.removeEventListener("pointerleave", releasePointer);
      scene.removeEventListener("pointercancel", releasePointer);
      document.removeEventListener("visibilitychange", updatePlayback);
      motion.removeEventListener("change", updatePlayback);
    };
  }, []);

  return <canvas ref={canvasRef} className="ride-intro__rain" aria-hidden="true" />;
}
