import { World, runSelfCheck } from '@vb/sim';
import { createSurface } from './gl/Context';
import { Program, SOLID_VS, SOLID_FS } from './gl/Program';
import { Batch } from './gl/Batch';
import { BackgroundGrid } from './render/BackgroundGrid';
import { EntityRenderer } from './render/EntityRenderer';
import { TrajectoryRenderer } from './render/TrajectoryRenderer';
import { ThreatLayer } from './render/ThreatLayer';
import { PulseRenderer } from './render/PulseRenderer';
import { SectorTrackRenderer } from './render/SectorTrackRenderer';
import { HudRenderer } from './render/HudRenderer';
import { Projection } from './render/Projection';
import { Diagnostics, type DiagnosticsSnapshot } from './debug/Diagnostics';
import { SimCheckPanel } from './debug/SimCheckPanel';
import { WorldPanel } from './debug/WorldPanel';
import { checkDeterminism } from './debug/DeterminismCheck';
import { StatsOverlay } from './ui/StatsOverlay';
import { OverdriveHud } from './ui/OverdriveHud';
import { DeathOverlay } from './ui/DeathOverlay';
import { AndroidBridge } from './platform/AndroidBridge';
import { FixedClock } from './game/FixedClock';
import { InputSampler } from './game/InputSampler';
import { InputQuantizer } from './game/InputQuantizer';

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

  const proj = new Projection();
  const entities = new EntityRenderer(proj);
  const trajectory = new TrajectoryRenderer(proj);
  const threats = new ThreatLayer(proj);
  const pulses = new PulseRenderer(proj);
  const sectorTrack = new SectorTrackRenderer();
  const hud = new HudRenderer(proj);
  const worldPanel = new WorldPanel(host, det);
  const stats = new StatsOverlay(host);
  const overdrive = new OverdriveHud(host);
  const death = new DeathOverlay(host);

  const quantizer = new InputQuantizer(world.commands, (sx, sy, out) => {
    proj.toArenaQ(sx, sy, out);
  });
  new InputSampler(canvas, (kind, sx, sy) => quantizer.on(kind, sx, sy));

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

    const steps = clock.advance(rawMs);
    quantizer.setTick(world.tick);
    quantizer.flush();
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
    proj.fit(w, h, world.arenaW, world.arenaH);

    let draws = 0;
    let verts = 0;

    bGlow.begin();
    grid.draw(bGlow, w, h, t);
    bGlow.flush('add', w, h);
    draws += bGlow.drawCalls;
    verts += bGlow.vertexCount;

    bGlow.begin();
    bCore.begin();
    entities.drawArena(bGlow, bCore, world.run.overheatTicks, world.wallInsetQ);
    bGlow.flush('add', w, h);
    bCore.flush('add', w, h);
    draws += bGlow.drawCalls + bCore.drawCalls;
    verts += bGlow.vertexCount + bCore.vertexCount;

    bGlow.begin();
    bCore.begin();
    trajectory.draw(bGlow, bCore, world);
    bGlow.flush('add', w, h);
    bCore.flush('add', w, h);
    draws += bGlow.drawCalls + bCore.drawCalls;
    verts += bGlow.vertexCount + bCore.vertexCount;

    bFill.begin();
    bGlow.begin();
    bCore.begin();
    entities.draw(world, bFill, bGlow, bCore, pulse);
    hud.drawCharges(world, bGlow, pulse);
    bFill.flush('normal', w, h);
    bGlow.flush('add', w, h);
    bCore.flush('add', w, h);
    draws += bFill.drawCalls + bGlow.drawCalls + bCore.drawCalls;
    verts += bFill.vertexCount + bGlow.vertexCount + bCore.vertexCount;

    // Кольцо импульса и перезарядка.
    bGlow.begin();
    bCore.begin();
    pulses.draw(world, bGlow, bCore);
    bGlow.flush('add', w, h);
    bCore.flush('add', w, h);
    draws += bGlow.drawCalls + bCore.drawCalls;
    verts += bGlow.vertexCount + bCore.vertexCount;

    // Шкала секторов.
    bGlow.begin();
    bCore.begin();
    sectorTrack.draw(world, bGlow, bCore, w, pulse);
    bGlow.flush('add', w, h);
    bCore.flush('add', w, h);
    draws += bGlow.drawCalls + bCore.drawCalls;
    verts += bGlow.vertexCount + bCore.vertexCount;

    // Слой угроз — всегда поверх остального.
    bGlow.begin();
    bCore.begin();
    threats.draw(world, bGlow, bCore, pulse);
    bGlow.flush('add', w, h);
    bCore.flush('add', w, h);
    draws += bGlow.drawCalls + bCore.drawCalls;
    verts += bGlow.vertexCount + bCore.vertexCount;

    snap.fps = fps;
    snap.frameMs = rawMs;
    snap.drawCalls = draws;
    snap.vertices = verts;
    snap.dpr = surf.dpr;
    snap.cssW = w;
    snap.cssH = h;

    diag.update(snap, rawMs);
    worldPanel.update(world, clock, rawMs);
    stats.update(world, rawMs);
    overdrive.update(world, rawMs);
    death.update(world);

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
