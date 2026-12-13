import { World, runSelfCheck } from '@vb/sim';
import { createSurface } from './gl/Context';
import { Program, SOLID_VS, SOLID_FS } from './gl/Program';
import { Batch } from './gl/Batch';
import { BackgroundGrid } from './render/BackgroundGrid';
import { EntityRenderer } from './render/EntityRenderer';
import { Diagnostics, type DiagnosticsSnapshot } from './debug/Diagnostics';
import { SimCheckPanel } from './debug/SimCheckPanel';
import { WorldPanel } from './debug/WorldPanel';
import { checkDeterminism } from './debug/DeterminismCheck';
import { AndroidBridge } from './platform/AndroidBridge';
import { FixedClock } from './game/FixedClock';

const RUN_SEED = 20261213;

function boot(): void {
  const canvas = document.getElementById('stage') as HTMLCanvasElement | null;
  const host = document.getElementById('ui') as HTMLDivElement | null;
  if (!canvas || !host) throw new Error('Не найдены #stage или #ui');

  const diag = new Diagnostics(host);
  const surf = createSurface(canvas);
  const prog = new Program(surf.gl, SOLID_VS, SOLID_FS);

  const dbgInfo = surf.gl.getExtension('WEBGL_debug_renderer_info');
  const rendererName = dbgInfo
    ? String(surf.gl.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL))
    : 'renderer скрыт';
  diag.setRenderer(rendererName);

  const bFill = new Batch(surf.gl, prog, 16384);
  const bGlow = new Batch(surf.gl, prog, 32768);
  const bCore = new Batch(surf.gl, prog, 16384);

  const grid = new BackgroundGrid(14);
  const bridge = new AndroidBridge();
  bridge.install();

  const report = runSelfCheck();
  new SimCheckPanel(host, report);

  const det = checkDeterminism(RUN_SEED, 10000);
  const world = new World({ runSeed: RUN_SEED });
  const clock = new FixedClock(8);
  const entities = new EntityRenderer();
  const worldPanel = new WorldPanel(host, det);

  console.info(
    `[sim] selfcheck ${report.passed}/${report.total}, det ${det.ok ? 'OK' : 'FAIL'} ${det.hashA}`,
  );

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

    // Симуляция: строго фиксированный шаг 1/120, независимо от fps.
    const steps = clock.advance(rawMs);
    for (let i = 0; i < steps; i++) world.step();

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
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);

    gl.clear(gl.COLOR_BUFFER_BIT);

    let draws = 0;
    let verts = 0;

    // Слой 1 — фон: пружинная сетка.
    bGlow.begin();
    grid.draw(bGlow, w, h, t);
    bGlow.flush('add', w, h);
    draws += bGlow.drawCalls;
    verts += bGlow.vertexCount;

    // Проекция арены и её границы.
    entities.project(w, h, world.arenaW, world.arenaH);

    bGlow.begin();
    bCore.begin();
    entities.drawArena(bGlow, bCore);
    bGlow.flush('add', w, h);
    bCore.flush('add', w, h);
    draws += bGlow.drawCalls + bCore.drawCalls;
    verts += bGlow.vertexCount + bCore.vertexCount;

    // Слой 3 — сущности.
    bFill.begin();
    bGlow.begin();
    bCore.begin();
    entities.draw(world.store, bFill, bGlow, bCore, pulse);
    bFill.flush('normal', w, h);
    bGlow.flush('add', w, h);
    bCore.flush('add', w, h);
    draws += bFill.drawCalls + bGlow.drawCalls + bCore.drawCalls;
    verts += bFill.vertexCount + bGlow.vertexCount + bCore.vertexCount;

    snap.fps = fps;
    snap.frameMs = rawMs;
    snap.drawCalls = draws;
    snap.vertices = verts;
    snap.dpr = surf.dpr;
    snap.cssW = w;
    snap.cssH = h;

    diag.update(snap, rawMs);
    worldPanel.update(world, clock, rawMs);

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
