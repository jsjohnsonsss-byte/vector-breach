import {
  World,
  ReplayRecorder,
  runSelfCheck,
  startBossFight,
  GhostWorld,
  MODE_DAILY,
  MODE_MUTATOR,
  MODE_SANDBOX,
  dailySeed,
  mutatorCount,
  mutatorOfDay,
  stageFirstLevel,
} from '@vb/sim';
import type { RunReplay } from '@vb/sim';
import { AudioEngine } from '@vb/audio';
import { createSurface } from './gl/Context';
import { BloomPipeline } from './gl/BloomPipeline';
import { Program, SOLID_VS, SOLID_FS } from './gl/Program';
import { Batch } from './gl/Batch';
import { BackgroundGrid } from './render/BackgroundGrid';
import { EntityRenderer } from './render/EntityRenderer';
import { TrajectoryRenderer } from './render/TrajectoryRenderer';
import { ThreatLayer } from './render/ThreatLayer';
import { PulseRenderer } from './render/PulseRenderer';
import { FieldRenderer } from './render/FieldRenderer';
import { ArcRenderer } from './render/ArcRenderer';
import { HealthBarRenderer } from './render/HealthBarRenderer';
import { SectorTrackRenderer } from './render/SectorTrackRenderer';
import { HudRenderer } from './render/HudRenderer';
import { ArenaFxRenderer } from './render/ArenaFxRenderer';
import { GhostRenderer } from './render/GhostRenderer';
import { ModAuraRenderer } from './render/ModAuraRenderer';
import { Projection } from './render/Projection';
import { setPlayerPalette } from './render/palette';
import { Diagnostics, type DiagnosticsSnapshot } from './debug/Diagnostics';
import { SimCheckPanel } from './debug/SimCheckPanel';
import { WorldPanel } from './debug/WorldPanel';
import { checkDeterminism } from './debug/DeterminismCheck';
import { StatsOverlay } from './ui/StatsOverlay';
import { OverdriveHud } from './ui/OverdriveHud';
import { DeathOverlay } from './ui/DeathOverlay';
import { RunMenuButton } from './ui/RunMenuButton';
import { ContentPanel } from './ui/ContentPanel';
import { AchievementToast } from './ui/AchievementToast';
import { BossHud } from './ui/BossHud';
import { MatrixBackdrop } from './ui/MatrixBackdrop';
import { installGlobalGuard } from './ui/InputLock';
import { HubScreen } from './screens/HubScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { CardPickScreen } from './screens/CardPickScreen';
import { TerminalScreen } from './screens/TerminalScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { AchievementsScreen } from './screens/AchievementsScreen';
import { CosmeticsScreen } from './screens/CosmeticsScreen';
import { ChatScreen } from './screens/ChatScreen';
import { AccountScreen } from './screens/AccountScreen';
import { LeaderboardScreen } from './screens/LeaderboardScreen';
import { ClanScreen } from './screens/ClanScreen';
import { ClanCreateScreen } from './screens/ClanCreateScreen';
import { AuctionScreen } from './screens/AuctionScreen';
import { TreeScreen } from './screens/TreeScreen';
import { ModeSelectScreen } from './screens/ModeSelectScreen';
import { StageSelectScreen } from './screens/StageSelectScreen';
import { CodexScreen } from './screens/CodexScreen';
import { PrologueScreen } from './screens/PrologueScreen';
import { BossesScreen } from './screens/BossesScreen';
import { EndingScreen } from './screens/EndingScreen';
import { AdminScreen } from './admin/AdminScreen';
import { AdminAccess } from './admin/AdminAccess';
import { AdminStore } from './admin/AdminStore';
import { TutorialDirector } from './tutorial/TutorialDirector';
import { SaveStore } from './save/SaveStore';
import { SettingsStore } from './settings/SettingsStore';
import { AndroidBridge } from './platform/AndroidBridge';
import { FixedClock } from './game/FixedClock';
import { InputSampler } from './game/InputSampler';
import { InputQuantizer } from './game/InputQuantizer';
import { AudioBridge } from './game/AudioBridge';
import { LocalApi } from './net/LocalApi';
import { ConfigService } from './net/ConfigService';
import { AccountService } from './account/AccountService';
import { LeaderboardService } from './leaderboard/LeaderboardService';
import { ClanSystem } from './clan/ClanSystem';
import { ClanAuction } from './clan/ClanAuction';
import { TreeStore } from './progression/TreeStore';
import { ModeStore } from './modes/ModeStore';
import { DailyStore } from './modes/DailyStore';
import { CodexStore } from './codex/CodexStore';
import { CodexWatcher } from './codex/CodexWatcher';
import { ProgressEngine } from './meta/ProgressEngine';
import { paletteHex } from './meta/cosmetics';
import { ChatStub } from './chat/ChatStub';
import { loadBestEntry, saveBestReplay } from './duel/BestRun';

const RUN_SEED = 20261213;
const BLOOM_STRENGTH = 1.45;

type ScreenId =
  | 'hub'
  | 'settings'
  | 'run'
  | 'profile'
  | 'achievements'
  | 'cosmetics'
  | 'codex'
  | 'bosses'
  | 'chat'
  | 'account'
  | 'rating'
  | 'clan'
  | 'clanCreate'
  | 'auction'
  | 'tree'
  | 'modes'
  | 'stages'
  | 'admin'
  | 'ending';

function boot(): void {
  const canvas = document.getElementById('stage') as HTMLCanvasElement | null;
  const host = document.getElementById('ui') as HTMLDivElement | null;
  if (!canvas || !host) throw new Error('Не найдены #stage или #ui');

  const diag = new Diagnostics(host);
  const surf = createSurface(canvas);
  const prog = new Program(surf.gl, SOLID_VS, SOLID_FS);
  const bloom = new BloomPipeline(surf.gl);

  const dbgInfo = surf.gl.getExtension('WEBGL_debug_renderer_info');
  diag.setRenderer(
    dbgInfo ? String(surf.gl.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL)) : 'renderer скрыт',
  );

  const bFill = new Batch(surf.gl, prog, 16384);
  const bGlow = new Batch(surf.gl, prog, 32768);
  const bCore = new Batch(surf.gl, prog, 16384);

  const grid = new BackgroundGrid(14);
  const bridge = new AndroidBridge();
  bridge.install();

  installGlobalGuard();

  const simReport = runSelfCheck();
  new SimCheckPanel(host, simReport);

  const det = checkDeterminism(RUN_SEED, 10000);
  const clock = new FixedClock(8);

  const save = new SaveStore();
  const settings = new SettingsStore(save);
  const progress = new ProgressEngine();
  const tree = new TreeStore(save);
  const modeStore = new ModeStore();
  const dailyStore = new DailyStore();
  const codexStore = new CodexStore();

  const adminAccess = new AdminAccess(save);
  const adminStore = new AdminStore(save);
  const clanSystem = new ClanSystem(save);
  const auction = new ClanAuction(clanSystem);

  const api = new LocalApi();
  const account = new AccountService(api, save);
  const leaderboard = new LeaderboardService(api);
  const recorder = new ReplayRecorder();

  setPlayerPalette(paletteHex(save.data.meta.palette));

  const audio = new AudioEngine();
  const audioBridge = new AudioBridge(audio);

  const proj = new Projection();
  const entities = new EntityRenderer(proj);
  const trajectory = new TrajectoryRenderer(proj);
  const threats = new ThreatLayer(proj);
  const pulses = new PulseRenderer(proj);
  const fields = new FieldRenderer(proj);
  const arcs = new ArcRenderer(proj);
  const bars = new HealthBarRenderer(proj);
  const sectorTrack = new SectorTrackRenderer();
  const arenaFx = new ArenaFxRenderer(proj);
  const ghostRenderer = new GhostRenderer(proj);
  const modAura = new ModAuraRenderer(proj);
  const hud = new HudRenderer(proj);
  const worldPanel = new WorldPanel(host, det);
  const stats = new StatsOverlay(host);
  const overdrive = new OverdriveHud(host);
  const contentPanel = new ContentPanel(host);
  const toast = new AchievementToast(host);
  const backdrop = new MatrixBackdrop(host);
  const codexWatcher = new CodexWatcher(host, codexStore);
  const bossHud = new BossHud(host, { onFinish: () => finishBossFight() });

  let currentMode = 0;
  let currentDiff = 1;
  let currentSeed = RUN_SEED;
  let world = new World({ runSeed: RUN_SEED, mode: 0, difficulty: 1 });
  let ghost: GhostWorld | null = null;

  const quantizer = new InputQuantizer(
    {
      push: (tick: number, kind: number, ax: number, ay: number, id: number): boolean => {
        recorder.pushCommand(tick, kind, ax, ay);
        return world.commands.push(tick, kind, ax, ay, id);
      },
    },
    (sx, sy, out) => {
      proj.toArenaQ(sx, sy, out);
    },
  );
  new InputSampler(canvas, (kind, sx, sy) => quantizer.on(kind, sx, sy));

  const unlockAudio = (): void => audio.unlock();
  canvas.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('pointerdown', unlockAudio, { passive: true });

  contentPanel.setPending();
  const configService = new ConfigService();
  void configService
    .load(api)
    .then((res) => {
      contentPanel.set({
        version: res.version,
        enemies: res.enemies,
        fromCache: res.fromCache,
        errors: res.errors,
      });
      adminStore.captureBase();
      console.info(
        `[content] v${res.version} enemies=${res.enemies} modes=${res.modes} cache=${res.fromCache} errors=${res.errors.length}`,
      );
    })
    .catch((err: unknown) => {
      console.error('[content] загрузка не удалась', err);
      contentPanel.set({ version: 0, enemies: 0, fromCache: false, errors: ['загрузка не удалась'] });
      adminStore.captureBase();
    });

  void account.init().then((p) => {
    console.info(`[account] ${p.nickname} · ${p.id.slice(0, 8)}`);
  });

  const chat = new ChatStub();

  let screen: ScreenId = 'hub';
  let deathCommitted = false;
  let overlayShown = false;
  let volAcc = 0;
  let bossMode = false;
  let endingShown = false;

  const menuButton = new RunMenuButton(host, () => showHub());

  const death = new DeathOverlay(host, {
    onRestart: () => startRun(currentMode, currentDiff, false, 1),
    onHub: () => showHub(),
  });

  const cardPick = new CardPickScreen(
    host,
    (slot) => {
      recorder.noteMeta(world.tick, 'card', slot);
      world.chooseCard(slot);
      cardPick.hide();
      overlayShown = false;
    },
    () => {
      world.rerollOffers();
      cardPick.show(world);
    },
  );

  const terminal = new TerminalScreen(
    host,
    (kind) => {
      recorder.noteMeta(world.tick, 'buy', kind);
      world.buyTerminal(kind);
      terminal.show(world);
    },
    () => {
      recorder.noteMeta(world.tick, 'close', 0);
      world.closeTerminal();
      terminal.hide();
      overlayShown = false;
    },
  );

  const tutorial = new TutorialDirector(host, () => {
    save.data.flags.tutorialSeen = true;
    save.commit();
    showHub();
  });

  const prologue = new PrologueScreen(host, () => {
    save.data.flags.prologueSeen = true;
    save.commit();
    showHub();
  });

  const ending = new EndingScreen(host, () => showHub());

  function setDifficulty(diff: number): void {
    currentDiff = diff;
    hub.setDifficulty(diff);
    modesScreen.setDifficulty(diff);
    stageScreen.setContext(diff);
  }

  const hub = new HubScreen(host, {
    onPlay: () => startRun(0, currentDiff, false, 1),
    onModes: () => showModes(),
    onTutorial: () => startRun(0, currentDiff, true, 1),
    onProfile: () => showProfile(),
    onCosmetics: () => showCosmetics(),
    onCodex: () => showCodex(),
    onBosses: () => showBosses(),
    onChat: () => showChat(),
    onClan: () => showClan(),
    onAuction: () => showAuction(),
    onRating: () => showRating(),
    onSettings: () => showSettings(),
    onAdmin: () => showAdmin(),
    onDifficulty: (diff: number) => setDifficulty(diff),
  });

  const settingsScreen = new SettingsScreen(host, settings, {
    onBack: () => showHub(),
    onResetProgress: () => save.resetProgress(),
    tryUnlock: (code) => adminAccess.tryUnlock(code),
    onUnlocked: () => {
      hub.refresh(save.data);
      void account.init();
    },
  });

  const profileScreen = new ProfileScreen(host, save, {
    onBack: () => showHub(),
    onAccount: () => showAccount(),
    onTree: () => showTree(),
    onAchievements: () => showAchievements(),
    onCosmetics: () => showCosmetics(),
  });

  const achievementsScreen = new AchievementsScreen(host, save, () => showProfile());

  const cosmeticsScreen = new CosmeticsScreen(host, save, {
    onBack: () => showHub(),
    onPaletteChanged: (hex) => setPlayerPalette(hex),
  });

  const codexScreen = new CodexScreen(host, codexStore, {
    onBack: () => showHub(),
    onReward: (bits) => {
      save.addBits(bits);
      hub.refresh(save.data);
    },
  });

  const bossesScreen = new BossesScreen(host, () => showHub());
  const chatScreen = new ChatScreen(host, chat, () => showHub());

  const accountScreen = new AccountScreen(
    host,
    account,
    () => showProfile(),
    () => hub.refresh(save.data),
  );

  const ratingScreen = new LeaderboardScreen(
    host,
    {
      load: () => leaderboard.fetch(currentSeed),
      ownId: () => (account.profile === null ? '' : account.profile.id),
    },
    () => showHub(),
  );

  const treeScreen = new TreeScreen(
    host,
    tree,
    save,
    () => showProfile(),
    () => hub.refresh(save.data),
  );

  const modesScreen = new ModeSelectScreen(host, modeStore, dailyStore, {
    onBack: () => showHub(),
    onStart: (mode, diff) => {
      currentDiff = diff;
      hub.setDifficulty(diff);
      stageScreen.setContext(diff);

      if (mode === 1) showStages(diff);
      else startRun(mode, diff, false, 1);
    },
  });

  const stageScreen = new StageSelectScreen(host, modeStore, {
    onBack: () => showModes(),
    onStart: (stage) => startRun(1, currentDiff, false, stageFirstLevel(stage)),
  });

  const clanScreen = new ClanScreen(
    host,
    clanSystem,
    () => showHub(),
    () => showHub(),
    () => startBossFightRun(),
  );

  const clanCreateScreen = new ClanCreateScreen(
    host,
    clanSystem,
    () => showHub(),
    () => showClan(),
  );

  const auctionScreen = new AuctionScreen(host, auction, () => showHub());

  const adminScreen = new AdminScreen(host, adminStore, tree, audio, () => showHub());

  function hideAll(): void {
    hub.setVisible(false);
    backdrop.setVisible(false);
    settingsScreen.setVisible(false);
    profileScreen.setVisible(false);
    achievementsScreen.setVisible(false);
    cosmeticsScreen.setVisible(false);
    codexScreen.setVisible(false);
    bossesScreen.setVisible(false);
    chatScreen.setVisible(false);
    accountScreen.setVisible(false);
    ratingScreen.setVisible(false);
    treeScreen.setVisible(false);
    modesScreen.setVisible(false);
    stageScreen.setVisible(false);
    clanScreen.setVisible(false);
    clanCreateScreen.setVisible(false);
    auctionScreen.setVisible(false);
    adminScreen.setVisible(false);
    prologue.setVisible(false);
    ending.setVisible(false);
    death.setVisible(false);
    cardPick.hide();
    terminal.hide();
    menuButton.setVisible(false);
    bossHud.setVisible(false);
  }

  function pushVolumes(): void {
    const s = settings.current;
    audio.setVolumes(s.masterVolume, s.musicVolume, s.sfxVolume);
  }

  function startRun(mode: number, diff: number, forceTutorial: boolean, startLevel: number): void {
    bossMode = false;
    bossHud.setVisible(false);
    codexWatcher.hide();

    currentMode = mode;
    currentDiff = diff;

    const isDaily = mode === MODE_DAILY || mode === MODE_MUTATOR;
    currentSeed = isDaily ? dailySeed() : RUN_SEED;

    const mutatorId = mode === MODE_MUTATOR ? mutatorOfDay(mutatorCount()) : undefined;

    world = new World({
      runSeed: currentSeed,
      mode,
      difficulty: diff,
      startLevel,
      mutatorId,
    });

    ghost = null;
    if (mode === 6) {
      const best = loadBestEntry();
      if (best !== null) ghost = new GhostWorld(best.replay);
    }

    settings.applyToWorld(world);
    tree.applyToWorld(world);
    clock.reset();
    deathCommitted = false;
    overlayShown = false;
    endingShown = false;
    recorder.begin(currentSeed);

    hideAll();
    screen = 'run';
    menuButton.setVisible(true);

    audio.unlock();
    audio.setMode('run');
    audioBridge.reset(world);
    pushVolumes();

    if (forceTutorial) tutorial.begin(world);
    else tutorial.stop();

    if (mode === MODE_SANDBOX) console.info('[sandbox] бессмертие включено');
  }

  function startBossFightRun(): void {
    if (!clanSystem.inClan) return;

    hideAll();
    codexWatcher.hide();
    screen = 'run';
    bossMode = true;
    ghost = null;

    currentSeed = RUN_SEED;
    world = new World({ runSeed: RUN_SEED, mode: 0, difficulty: currentDiff });
    startBossFight(world);
    settings.applyToWorld(world);
    tree.applyToWorld(world);

    clock.reset();
    deathCommitted = false;
    overlayShown = false;
    recorder.begin(RUN_SEED);
    tutorial.stop();
    bossHud.setVisible(true);

    audio.unlock();
    audio.setMode('run');
    audioBridge.reset(world);
    pushVolumes();
  }

  function finishBossFight(): void {
    if (!bossMode) return;

    const dmg = world.run.bossFightDamage;
    const msg = clanSystem.recordBossResult(dmg);
    console.info(`[boss] ${msg}`);

    recorder.stop();
    bossHud.setVisible(false);
    bossMode = false;

    world = new World({ runSeed: RUN_SEED, mode: currentMode, difficulty: currentDiff });
    clock.reset();

    showClan();
  }

  function commitRunResult(): void {
    const r = world.run;
    const win = r.victory;

    save.recordRun({
      score: r.score,
      sector: r.sectorIndex,
      kills: r.kills,
      parries: r.parryCount,
      cash: r.cash,
    });
    toast.push(progress.applyRun(world, save));

    clanSystem.onRun({
      score: r.score,
      kills: r.kills,
      parries: r.parryCount,
      sectors: r.sectorIndex,
    });

    modeStore.record(currentMode, currentDiff, r.score, r.sectorIndex, r.endlessDepth, win);

    if (currentMode === MODE_DAILY || currentMode === MODE_MUTATOR) {
      dailyStore.record(r.score);
    }

    const replay: RunReplay | null = recorder.finish(world);
    if (replay !== null) saveBestReplay(replay, r.score);

    const base = {
      seed: currentSeed,
      score: r.score,
      sector: r.sectorIndex,
      kills: r.kills,
      parries: r.parryCount,
      verified: false,
    };

    window.setTimeout(() => {
      void leaderboard.submit(replay, currentSeed, base).then((out) => {
        console.info(
          `[submit] rank=${out.result.rank} ${out.result.reason} · verify ${out.verifyReason} ${out.verifyMs.toFixed(0)}ms`,
        );
      });
    }, 80);
  }

  function maybeShowEnding(): void {
    if (endingShown) return;
    if (!world.run.victory) return;
    if (currentMode !== 0) return;

    endingShown = true;
    save.data.flags.endingSeen = true;
    save.data.meta.title = 'eternal';
    save.commit();

    hideAll();
    screen = 'ending';
    backdrop.setVisible(true);
    ending.setVisible(true);

    audio.setMode('hub');
    audio.sector();
  }

  function showHub(): void {
    tutorial.stop();
    overlayShown = false;
    codexWatcher.hide();
    hideAll();
    screen = 'hub';

    hub.refresh(save.data);
    hub.setVisible(true);
    backdrop.setVisible(true);

    audio.setMode('hub');
    audio.ui();
  }

  function showPrologue(): void {
    hideAll();
    screen = 'hub';
    backdrop.setVisible(true);
    prologue.setVisible(true);
  }

  function showSettings(): void {
    tutorial.stop();
    hideAll();
    screen = 'settings';
    settingsScreen.setVisible(true);
    audio.ui();
  }

  function showProfile(): void {
    hideAll();
    screen = 'profile';
    profileScreen.setVisible(true);
    audio.ui();
  }

  function showTree(): void {
    hideAll();
    screen = 'tree';
    treeScreen.setVisible(true);
    audio.ui();
  }

  function showModes(): void {
    hideAll();
    screen = 'modes';
    modesScreen.setVisible(true);
    audio.ui();
  }

  function showStages(diff: number): void {
    hideAll();
    screen = 'stages';
    stageScreen.setContext(diff);
    stageScreen.setVisible(true);
    audio.ui();
  }

  function showAchievements(): void {
    hideAll();
    screen = 'achievements';
    achievementsScreen.setVisible(true);
    audio.ui();
  }

  function showCosmetics(): void {
    hideAll();
    screen = 'cosmetics';
    cosmeticsScreen.setVisible(true);
    audio.ui();
  }

  function showCodex(): void {
    hideAll();
    screen = 'codex';
    codexScreen.setVisible(true);
    audio.ui();
  }

  function showBosses(): void {
    hideAll();
    screen = 'bosses';
    bossesScreen.setVisible(true);
    audio.ui();
  }

  function showChat(): void {
    hideAll();
    screen = 'chat';
    chatScreen.setVisible(true);
    audio.ui();
  }

  function showAccount(): void {
    hideAll();
    screen = 'account';
    accountScreen.setVisible(true);
    audio.ui();
  }

  function showRating(): void {
    hideAll();
    screen = 'rating';
    ratingScreen.setVisible(true);
    audio.ui();
  }

  function showClan(): void {
    hideAll();
    if (clanSystem.inClan) {
      screen = 'clan';
      clanScreen.setVisible(true);
    } else {
      screen = 'clanCreate';
      clanCreateScreen.setVisible(true);
    }
    audio.ui();
  }

  function showAuction(): void {
    hideAll();
    screen = 'auction';
    auctionScreen.setVisible(true);
    audio.ui();
  }

  function showAdmin(): void {
    if (!adminAccess.unlocked) return;
    hideAll();
    screen = 'admin';
    adminScreen.setVisible(true);
    audio.ui();
  }

  setDifficulty(currentDiff);

  if (save.data.flags.prologueSeen) showHub();
  else showPrologue();

  pushVolumes();

  const snap: DiagnosticsSnapshot = {
    fps: 0, frameMs: 0, drawCalls: 0, vertices: 0, dpr: 1, cssW: 0, cssH: 0,
  };

  let last = performance.now();
  let fpsAccum = 0;
  let fpsFrames = 0;
  let t = 0;
  let lowFpsStreak = 0;

  const frame = (now: number): void => {
    const rawMs = now - last;
    last = now;

    const dt = Math.min(rawMs, 50) / 1000;
    t += dt;

    const steps = clock.advance(rawMs);

    if (screen === 'run') {
      quantizer.setTick(world.tick);
      quantizer.flush();

      if (!bossMode && tutorial.active) tutorial.beforeStep(world);
      for (let i = 0; i < steps; i++) world.step();
      if (!bossMode && tutorial.active) tutorial.tick(world);

      if (ghost !== null) ghost.sync(world.tick);

      audioBridge.tick(world, rawMs);

      codexWatcher.poll(world, rawMs);
      codexWatcher.tickToast(rawMs);

      if (bossMode) {
        bossHud.update(world, rawMs);
      } else {
        const r = world.run;

        if (r.pendingCardPick && !overlayShown) {
          overlayShown = true;
          cardPick.show(world);
        } else if (r.pendingTerminal && !overlayShown) {
          overlayShown = true;
          terminal.show(world);
        }

        const over = r.dead || r.victory;
        if (over && !deathCommitted) {
          deathCommitted = true;
          commitRunResult();
        } else if (!over) {
          deathCommitted = false;
        }

        if (r.victory) maybeShowEnding();
      }
    }

    if (screen === 'hub') backdrop.tick(rawMs);
    if (screen === 'chat') chatScreen.tick(rawMs);
    toast.tick(rawMs);

    volAcc += rawMs;
    if (volAcc >= 500) {
      volAcc = 0;
      pushVolumes();
    }

    audio.update(rawMs, {
      aiming: bossMode ? false : world.run.aiming,
      overdriveMult: world.run.overdriveQ / 1024,
      running: screen === 'run' && !world.run.dead && !world.run.victory,
      dead: world.run.dead || world.run.victory,
      sector: world.run.sectorIndex,
    });

    fpsAccum += rawMs;
    fpsFrames++;
    let fps = snap.fps;
    if (fpsAccum >= 400) {
      fps = (fpsFrames * 1000) / fpsAccum;
      fpsAccum = 0;
      fpsFrames = 0;

      if (fps < 40) lowFpsStreak++;
      else lowFpsStreak = 0;
      bloom.setEnabled(lowFpsStreak < 3);
    }

    const gl = surf.gl;
    const w = surf.cssWidth;
    const h = surf.cssHeight;

    if (screen !== 'run') {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, surf.pixelWidth, surf.pixelHeight);
      gl.clear(gl.COLOR_BUFFER_BIT);

      snap.fps = fps;
      snap.frameMs = rawMs;
      snap.drawCalls = 0;
      snap.vertices = 0;
      snap.dpr = surf.dpr;
      snap.cssW = w;
      snap.cssH = h;

      diag.update(snap, rawMs);
      requestAnimationFrame(frame);
      return;
    }

    const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);

    proj.fit(w, h, world.arenaW, world.arenaH);

    bloom.resize(surf.pixelWidth, surf.pixelHeight);
    bloom.beginScene();

    let draws = 0;
    let verts = 0;

    bGlow.begin();
    grid.draw(bGlow, w, h, t);
    bGlow.flush('add', w, h);
    draws += bGlow.drawCalls;
    verts += bGlow.vertexCount;

    bGlow.begin();
    bCore.begin();
    arenaFx.drawBorder(world, bGlow, bCore, t, pulse);
    bGlow.flush('add', w, h);
    bCore.flush('add', w, h);
    draws += bGlow.drawCalls + bCore.drawCalls;
    verts += bGlow.vertexCount + bCore.vertexCount;

    bFill.begin();
    bGlow.begin();
    bCore.begin();
    arenaFx.drawObstacles(world, bFill, bGlow, bCore, t, pulse);
    bFill.flush('normal', w, h);
    bGlow.flush('add', w, h);
    bCore.flush('add', w, h);
    draws += bFill.drawCalls + bGlow.drawCalls + bCore.drawCalls;
    verts += bFill.vertexCount + bGlow.vertexCount + bCore.vertexCount;

    bGlow.begin();
    bCore.begin();
    fields.draw(world, bGlow, bCore, pulse);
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
    hud.drawHealth(world, bFill, bGlow, bCore);
    modAura.draw(world, bGlow, bCore, pulse);
    bFill.flush('normal', w, h);
    bGlow.flush('add', w, h);
    bCore.flush('add', w, h);
    draws += bFill.drawCalls + bGlow.drawCalls + bCore.drawCalls;
    verts += bFill.vertexCount + bGlow.vertexCount + bCore.vertexCount;

    if (ghost !== null && ghost.alive) {
      bGlow.begin();
      bCore.begin();
      ghostRenderer.draw(ghost.x, ghost.y, ghost.angle, bGlow, bCore, pulse);
      bGlow.flush('add', w, h);
      bCore.flush('add', w, h);
      draws += bGlow.drawCalls + bCore.drawCalls;
      verts += bGlow.vertexCount + bCore.vertexCount;
    }

    bFill.begin();
    bGlow.begin();
    bCore.begin();
    bars.draw(world, bFill, bGlow, bCore);
    bFill.flush('normal', w, h);
    bGlow.flush('add', w, h);
    bCore.flush('add', w, h);
    draws += bFill.drawCalls + bGlow.drawCalls + bCore.drawCalls;
    verts += bFill.vertexCount + bGlow.vertexCount + bCore.vertexCount;

    bGlow.begin();
    bCore.begin();
    pulses.draw(world, bGlow, bCore);
    bGlow.flush('add', w, h);
    bCore.flush('add', w, h);
    draws += bGlow.drawCalls + bCore.drawCalls;
    verts += bGlow.vertexCount + bCore.vertexCount;

    bGlow.begin();
    bCore.begin();
    arcs.draw(world, bGlow, bCore);
    bGlow.flush('add', w, h);
    bCore.flush('add', w, h);
    draws += bGlow.drawCalls + bCore.drawCalls;
    verts += bGlow.vertexCount + bCore.vertexCount;

    bGlow.begin();
    bCore.begin();
    sectorTrack.draw(world, bGlow, bCore, w, pulse);
    bGlow.flush('add', w, h);
    bCore.flush('add', w, h);
    draws += bGlow.drawCalls + bCore.drawCalls;
    verts += bGlow.vertexCount + bCore.vertexCount;

    bGlow.begin();
    bCore.begin();
    threats.draw(world, bGlow, bCore, pulse);
    bGlow.flush('add', w, h);
    bCore.flush('add', w, h);
    draws += bGlow.drawCalls + bCore.drawCalls;
    verts += bGlow.vertexCount + bCore.vertexCount;

    bloom.present(BLOOM_STRENGTH);

    snap.fps = fps;
    snap.frameMs = rawMs;
    snap.drawCalls = draws;
    snap.vertices = verts;
    snap.dpr = surf.dpr;
    snap.cssW = w;
    snap.cssH = h;

    diag.update(snap, rawMs);
    worldPanel.update(world, clock, rawMs);

    if (!bossMode) {
      stats.update(world, rawMs);
      overdrive.update(world, rawMs);
      death.update(world);
    }

    requestAnimationFrame(frame);
  };

  window.addEventListener('vb:back', () => {
    if (screen === 'run') {
      if (bossMode) finishBossFight();
      else showHub();
    } else if (screen === 'hub') {
      diag.toggle();
    } else if (screen === 'stages') {
      showModes();
    } else if (screen === 'ending') {
      showHub();
    } else {
      showHub();
    }
  });
  window.addEventListener('vb:gl-lost', () => console.error('WebGL контекст потерян'));

  console.info(
    `[sim] selfcheck ${simReport.passed}/${simReport.total}, det ${det.ok ? 'OK' : 'FAIL'} ${det.hashA}`,
  );

  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => boot(), { once: true });
} else {
  boot();
}
