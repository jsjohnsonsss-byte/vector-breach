import { runSelfCheck } from '@vb/sim';
import { createSurface } from './gl/Context';
import { Program, SOLID_VS, SOLID_FS } from './gl/Program';
import { Batch } from './gl/Batch';
import { strokePolyline } from './render/NeonStroke';
import { writeRegularPolygon, polygonCapacity } from './render/PolygonFactory';
import { BackgroundGrid } from './render/BackgroundGrid';
import { Diagnostics, type DiagnosticsSnapshot } from './debug/Diagnostics';
import { SimCheckPanel } from './debug/SimCheckPanel';
import { AndroidBridge } from './platform/AndroidBridge';

function boot(): void {
  const canvas = document.getElementById('stage') as HTMLCanvasElement | null;
  const host = document.getElementById('ui') as HTMLDivElement | null;
  if (!canvas || !host) throw new Error('Не найдены #stage или #ui');

  const diag = new Diagnostics(host);
  const surf = createSurface(canvas);
  const prog = new Program(surf.gl, SOLID_VS, SOLID_FS);

  const dbgInfo = surf.gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = dbgInfo
    ? String(surf.gl.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL))
    : 'renderer скрыт';
  diag.setRenderer(renderer);

  const bFill = new Batch(surf.gl, prog, 4096);
  const bGlow = new Batch(surf.gl, prog, 32768);
  const bCore = new Batch(surf.gl, prog, 16384);

  const grid = new BackgroundGrid(14);
  const bridge = new AndroidBridge();
  bridge.install();

  const report = runSelfCheck();
  new SimCheckPanel(host, report);
  console.info(
    `[sim] ${report.passed}/${report.total} checks, hash=${report.hash}, ${report.ms.toFixed(1)} ms`,
  );

  const poly = polygonCapacity(5);
  const snap: DiagnosticsSnapshot = {
    fps: 0, frameMs: 0, drawCalls: 0, vertices: 0, dpr: 1, cssW: 0, cssH: 0,
  };

  let last = performance.now();
  let fpsAccum = 0;
  let fpsFrames = 0;
  let t = 0;

  const frame = (now: number): void => {
    const rawMs = now - last;
    last = now;
    const dt = Math.min(rawMs, 50) / 1000;
    t += dt;

    fpsAccum += rawMs;
    fpsFrames++;
    let fps = snap.fps;
    if (fpsAccum >= 400) {
      fps = (fpsFrames * 1000) / fpsAccum;
      fpsAccum = 0;
      fpsFrames = 0;
    }

    const gl = surf.gl;
    const w = surf.cssWidth;
    const h = surf.cssHeight;

    gl.clear(gl.COLOR_BUFFER_BIT);

    bGlow.begin();
    grid.draw(bGlow, w, h, t);
    bGlow.flush('add', w, h);

    const cx = w * 0.5;
    const cy = h * 0.45;
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
    const radius = Math.min(w, h) * 0.115 * (1 + 0.05 * pulse);
    writeRegularPolygon(poly, cx, cy, radius, 5, -Math.PI / 2 + t * 0.35);

    bFill.begin();
    bFill.addConvexFan(cx, cy, poly, 5, 0.019607, 0.019607, 0.031372, 1);
    bFill.flush('normal', w, h);

    bGlow.begin();
    bCore.begin();
    strokePolyline(bGlow, bCore, poly, 5, true, {
      r: 0.0,
      g: 0.953,
      b: 1.0,
      width: 2.0,
      glowWidth: 12.0,
      glowAlpha: 0.55 + 0.45 * pulse,
      coreAlpha: 0.92,
    });
    bGlow.flush('add', w, h);
    bCore.flush('add', w, h);

    snap.fps = fps;
    snap.frameMs = rawMs;
    snap.drawCalls = bFill.drawCalls + bGlow.drawCalls + bCore.drawCalls;
    snap.vertices = bFill.vertexCount + bGlow.vertexCount + bCore.vertexCount;
    snap.dpr = surf.dpr;
    snap.cssW = w;
    snap.cssH = h;
    diag.update(snap, rawMs);

    requestAnimationFrame(frame);
  };

  window.addEventListener('vb:back', () => diag.toggle());
  window.addEventListener('vb:gl-lost', () => console.error('WebGL контекст потерян'));

  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => boot(), { once: true });
} else {
  boot();
}
