import React, { useRef, useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
const { cos, sin, PI, sqrt } = Math;
const tau = 2 * PI;
const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function generator(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function Sky({ scanning }) {
  const ref = useRef(null);
  const [paused, pause] = useState(reduce);
  useEffect(() => {
    const canvas = ref.current,
      ctx = canvas.getContext("2d");
    const rand = generator(55);
    const points = Array.from({ length: 1400 }, () => {
      const r = 0.09 + rand() * 0.94,
        angle =
          3.35 * Math.log(0.17 + r) +
          0.36 +
          Math.round(rand()) * PI +
          (rand() - 0.5) * 0.91;
      return [r, angle, (rand() - 0.5) * 0.09, rand() ** 3, rand() * tau];
    });
    let frame,
      last = -100,
      time = 0,
      inView = true,
      width,
      height,
      dx = 0,
      dy = 0,
      px = 0,
      py = 0;
    const mouse = (e) => {
      const b = canvas.getBoundingClientRect();
      dx = ((e.clientX - b.left) / width - 0.5) * 18;
      dy = ((e.clientY - b.top) / height - 0.5) * 18;
    };
    const leave = () => {
      dx = dy = 0;
    };
    function size() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const scale = Math.min(2, devicePixelRatio || 1);
      canvas.width = width * scale;
      canvas.height = height * scale;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      if (paused) render(0);
    }
    function render(ms) {
      if (!paused && inView) frame = requestAnimationFrame(render);
      if (ms - last < 33 && ms !== 0) return;
      time += Math.min(70, ms - last) * 0.001;
      last = ms;
      px += (dx - px) * 0.08;
      py += (dy - py) * 0.08;
      const R = (width * 770) / 2048;
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.rotate(-0.38);
      ctx.lineWidth = 0.6;
      for (let n = 0; n < 2; n++) {
        const radius = R * (n ? 1.21 : 0.91);
        const eccentricity = n ? 0.39 : 0.54;
        ctx.strokeStyle = n ? "#ffdbb04a" : "#ffe4d25a";
        ctx.setLineDash(n ? [1, 4] : []);
        ctx.beginPath();
        ctx.ellipse(0, 0, radius, radius * eccentricity, 0, 0, tau);
        ctx.stroke();
        const a =
          (n ? 3.99 : 1.79) + time * (scanning ? 0.38 : 0.042) * (n ? 1 : -1);
        const x = cos(a) * radius,
          y = sin(a) * radius * eccentricity;
        ctx.beginPath();
        ctx.arc(x, y, 2.3, 0, tau);
        ctx.fillStyle = "#ffdbaf";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, tau);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      for (const [r, angle, z, b, phase] of points) {
        const a = angle + (time * (scanning ? 0.17 : 0.013)) / sqrt(r);
        const v = sin(a) * r;
        const depth = 0.87 * v - 0.49 * z;
        const x = cos(a) * r * R + px * depth,
          y = (0.49 * v + 0.87 * z) * R + py * depth;
        ctx.fillStyle = b > 0.67 ? "#fff8da" : "#b9d6ff";
        ctx.globalAlpha =
          (0.5 + 0.45 * sin(phase + time * 1.2)) * (0.38 + 0.62 * b);
        const d = 0.6 + b * 1.05;
        ctx.fillRect(x, y, d, d);
      }
      ctx.restore();
    }
    const resize = new ResizeObserver(size);
    const observer = new IntersectionObserver(([e]) => {
      if (inView === e.isIntersecting) return;
      inView = e.isIntersecting;
      if (!inView) cancelAnimationFrame(frame);
      else if (!paused) frame = requestAnimationFrame(render);
    });
    const parent = canvas.closest(".hero");
    size();
    resize.observe(canvas);
    observer.observe(canvas);
    if (!paused) {
      frame = requestAnimationFrame(render);
      parent.addEventListener("pointermove", mouse);
      parent.addEventListener("pointerleave", leave);
    }
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      parent.removeEventListener("pointermove", mouse);
      parent.removeEventListener("pointerleave", leave);
    };
  }, [paused, scanning]);
  return (
    <>
      <div className="sky" aria-hidden="true">
        <picture>
          <source media="(max-width: 740px)" srcSet="/andromeda-small.webp" />
          <img src="/andromeda.webp" fetchPriority="high" alt="" />
        </picture>
        <canvas ref={ref} />
      </div>
      <button
        className="motion"
        aria-label={paused ? "Play star motion" : "Pause star motion"}
        title={paused ? "Play star motion" : "Pause star motion"}
        onClick={() => pause(!paused)}
      >
        {paused ? <Play /> : <Pause />}
      </button>
    </>
  );
}
// Project parametric surfaces as point clouds. Depth controls the size and
// brightness of each point, including on low-power devices without WebGL.
export function Figure({ index }) {
  const ref = useRef();
  useEffect(() => {
    const canvas = ref.current,
      ctx = canvas.getContext("2d");
    const points = [];
    for (let i = 0; i < 52; i++)
      for (let j = 0; j < 32; j++) {
        const u = (i * tau) / 52,
          v = (j * tau) / 32;
        if (index === 0) {
          const r = 0.7 + 0.28 * cos(v);
          points.push([r * cos(u), r * sin(u), 0.28 * sin(v)]);
        } else if (index === 1) {
          const lat = (j / 31 - 0.5) * PI;
          points.push([
            0.83 * cos(u) * cos(lat),
            0.83 * sin(u) * cos(lat),
            0.83 * sin(lat),
          ]);
        } else {
          const x = (i / 51) * 1.7 - 0.85,
            y = (j / 31) * 1.54 - 0.77;
          points.push([
            x,
            y,
            0.42 * sin(x * 3.8 + y * 2.6) + 0.18 * cos(y * 4),
          ]);
        }
      }
    let angle = 0,
      frame;
    function draw() {
      ctx.clearRect(0, 0, 300, 240);
      const a = [0.95, 0.49, 0.98][index] + angle,
        b = [-0.59, 0.47, 0.37][index] + sin(angle) * 0.45;
      for (const [x, y, z] of points) {
        const sy = y * cos(a) - z * sin(a),
          depth = y * sin(a) + z * cos(a);
        const sx = x * cos(b) - sy * sin(b),
          vy = x * sin(b) + sy * cos(b);
        const r = 1.23 + 0.51 * depth;
        ctx.fillStyle = ["#ffbc86", "#a4c9ff", "#f2d8ac"][index];
        ctx.globalAlpha = Math.min(1, 0.59 + 0.49 * depth);
        ctx.beginPath();
        ctx.arc(150 + sx * 116, 120 + vy * 116, r, 0, tau);
        ctx.fill();
      }
    }
    const start = (e) => {
      if (reduce() || e.pointerType === "touch") return;
      const run = () => {
        angle += 0.009;
        draw();
        frame = requestAnimationFrame(run);
      };
      run();
    };
    const stop = () => cancelAnimationFrame(frame);
    const el = canvas.parentElement;
    el.addEventListener("pointerenter", start);
    el.addEventListener("pointerleave", stop);
    draw();
    return () => {
      stop();
      el.removeEventListener("pointerenter", start);
      el.removeEventListener("pointerleave", stop);
    };
  }, [index]);
  return <canvas ref={ref} width="300" height="240" aria-hidden="true" />;
}
