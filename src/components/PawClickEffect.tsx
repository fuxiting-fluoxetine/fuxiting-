import React, { useEffect, useRef } from 'react';

interface PawStamp {
  x: number;
  y: number;
  rotation: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface MiniSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

const PAW_COLORS = ['#ff4f72', '#a855f7', '#ec4899'];
const MAX_STAMPS = 36;
const MAX_SPARKS = 90;

function drawBearPaw(ctx: CanvasRenderingContext2D, r: number, color: string) {
  ctx.fillStyle = color;

  // Main heart-like palm pad
  ctx.beginPath();
  ctx.ellipse(0, r * 0.28, r * 0.52, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  // Four cute toe beans arranged in a natural arc
  const toes = [
    { x: -r * 0.52, y: -r * 0.22, rx: r * 0.19, ry: r * 0.24, rot: -0.38 },
    { x: -r * 0.19, y: -r * 0.46, rx: r * 0.2, ry: r * 0.26, rot: -0.14 },
    { x: r * 0.19, y: -r * 0.46, rx: r * 0.2, ry: r * 0.26, rot: 0.14 },
    { x: r * 0.52, y: -r * 0.22, rx: r * 0.19, ry: r * 0.24, rot: 0.38 },
  ];

  for (const toe of toes) {
    ctx.beginPath();
    ctx.ellipse(toe.x, toe.y, toe.rx, toe.ry, toe.rot, 0, Math.PI * 2);
    ctx.fill();
  }
}

export default function PawClickEffect() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;
    let running = false;
    let lastTime = 0;
    let stepIndex = 0;

    const stamps: PawStamp[] = [];
    const sparks: MiniSpark[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      // Tiny accent dots popping around each paw print
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        const t = s.life / s.maxLife;
        s.vx *= Math.pow(0.25, dt);
        s.vy *= Math.pow(0.25, dt);
        s.x += s.vx * dt;
        s.y += s.vy * dt;

        ctx.save();
        ctx.globalAlpha = Math.max(0, (1 - t) * 0.85);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius * (1 - t * 0.45), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Bear paw stamps with gentle pop-in, slight rise, and smooth fade
      for (let i = stamps.length - 1; i >= 0; i--) {
        const p = stamps[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          stamps.splice(i, 1);
          continue;
        }

        const t = p.life / p.maxLife;
        let scale = 1;
        if (t < 0.16) {
          // Elastic pop-in
          const k = t / 0.16;
          scale = 0.4 + k * 0.74;
        } else if (t < 0.28) {
          const k = (t - 0.16) / 0.12;
          scale = 1.14 - k * 0.14;
        } else {
          scale = 1 + (t - 0.28) * 0.08;
        }

        const floatY = -14 * Math.pow(t, 0.85);
        const opacity = t < 0.35 ? 0.92 : 0.92 * (1 - (t - 0.35) / 0.65);

        ctx.save();
        ctx.translate(p.x, p.y + floatY);
        ctx.rotate(p.rotation);
        ctx.scale(scale, scale);
        ctx.globalAlpha = Math.max(0, opacity);
        ctx.shadowColor = 'rgba(255, 255, 255, 0.9)';
        ctx.shadowBlur = 4;
        drawBearPaw(ctx, p.size, p.color);
        ctx.restore();
      }

      if (stamps.length > 0 || sparks.length > 0) {
        rafId = window.requestAnimationFrame(renderFrame);
      } else {
        running = false;
        ctx.clearRect(0, 0, width, height);
      }
    };

    const startLoop = () => {
      if (running) return;
      running = true;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(renderFrame);
    };

    const spawnPaw = (x: number, y: number) => {
      if (stamps.length >= MAX_STAMPS) {
        stamps.shift();
      }

      const isLeftStep = stepIndex % 2 === 0;
      const color = PAW_COLORS[stepIndex % PAW_COLORS.length];
      stepIndex += 1;

      const baseTilt = isLeftStep ? -0.34 : 0.34;
      const jitterTilt = (Math.random() - 0.5) * 0.18;

      stamps.push({
        x,
        y,
        rotation: baseTilt + jitterTilt,
        size: 16 + Math.random() * 3,
        color,
        life: 0,
        maxLife: 0.95,
      });

      const sparkCount = 4;
      for (let i = 0; i < sparkCount; i++) {
        if (sparks.length >= MAX_SPARKS) sparks.shift();
        const angle = (Math.PI * 2 * i) / sparkCount + (Math.random() - 0.5) * 0.55;
        const speed = 38 + Math.random() * 34;
        sparks.push({
          x: x + Math.cos(angle) * 8,
          y: y + Math.sin(angle) * 8,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 8,
          radius: 2.2 + Math.random() * 1.4,
          color,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.18,
        });
      }

      startLoop();
    };

    const handlePointerDown = (e: PointerEvent) => {
      spawnPaw(e.clientX, e.clientY);
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none select-none z-[9999]"
    />
  );
}
