import React, { useEffect, useRef } from 'react';

interface Snowflake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftAmp: number;
  driftSpeed: number;
  phase: number;
  opacity: number;
  isStar: boolean;
  rotation: number;
  rotationSpeed: number;
}

const FLAKE_COUNT = 52;

function createSnowflake(width: number, height: number, randomY: boolean): Snowflake {
  const depth = Math.random(); // 0 = far, 1 = close
  const isStar = depth > 0.72 && Math.random() > 0.45;
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -12 - Math.random() * 40,
    radius: isStar ? 4.5 + depth * 3.5 : 1.8 + depth * 4.2,
    speedY: 18 + depth * 38,
    driftAmp: 10 + Math.random() * 22,
    driftSpeed: 0.45 + Math.random() * 0.7,
    phase: Math.random() * Math.PI * 2,
    opacity: 0.45 + depth * 0.5,
    isStar,
    rotation: Math.random() * Math.PI * 2,
    rotationSpeed: (Math.random() - 0.5) * 0.9,
  };
}

function drawCrystalFlake(ctx: CanvasRenderingContext2D, r: number) {
  ctx.lineWidth = Math.max(1, r * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    ctx.moveTo(0, 0);
    ctx.lineTo(cos * r, sin * r);

    const branchStart = r * 0.58;
    const branchLen = r * 0.28;
    const bx = cos * branchStart;
    const by = sin * branchStart;
    ctx.moveTo(bx, by);
    ctx.lineTo(
      bx + Math.cos(angle + Math.PI / 4) * branchLen,
      by + Math.sin(angle + Math.PI / 4) * branchLen
    );
    ctx.moveTo(bx, by);
    ctx.lineTo(
      bx + Math.cos(angle - Math.PI / 4) * branchLen,
      by + Math.sin(angle - Math.PI / 4) * branchLen
    );
  }
  ctx.stroke();
}

export default function SnowfallBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;
    let lastTime = performance.now();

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

    resize();
    const flakes: Snowflake[] = Array.from({ length: FLAKE_COUNT }, () =>
      createSnowflake(width, height, true)
    );

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const elapsed = now / 1000;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i++) {
        const flake = flakes[i];

        if (!prefersReducedMotion) {
          flake.y += flake.speedY * dt;
          flake.rotation += flake.rotationSpeed * dt;
          if (flake.y - flake.radius > height + 16) {
            flakes[i] = createSnowflake(width, height, false);
            continue;
          }
        }

        const swayX =
          flake.x + Math.sin(elapsed * flake.driftSpeed + flake.phase) * flake.driftAmp;

        ctx.save();
        ctx.translate(swayX, flake.y);
        ctx.globalAlpha = flake.opacity;

        if (flake.isStar) {
          ctx.rotate(flake.rotation);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
          ctx.shadowColor = 'rgba(255, 255, 255, 0.85)';
          ctx.shadowBlur = 4;
          drawCrystalFlake(ctx, flake.radius);
        } else {
          const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, flake.radius);
          grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
          grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.82)');
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, flake.radius, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);
    window.addEventListener('resize', resize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none select-none -z-10"
    />
  );
}
