import { PRESETS, presetById } from './Presets';
import { applyTone } from './DifficultyTone';
import { sanitizeTrack, type TrackDef } from './Track';

const KEY = 'vb.tracks.v2';
const DIFF_COUNT = 5;

interface Stored {
  version: number;
  custom: TrackDef[];
  /** id трека на каждую сложность; пустая строка — первый пресет. */
  assign: string[];
}

function fresh(): Stored {
  return { version: 2, custom: [], assign: new Array(DIFF_COUNT).fill('') };
}

function isTrack(v: unknown): v is TrackDef {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  return typeof o['id'] === 'string' && typeof o['name'] === 'string';
}

/**
 * Библиотека треков: пресеты, пользовательские сборки и назначение
 * трека на каждую сложность. Игрок выбирает, админ собирает.
 */
export class TrackLibrary {
  private data: Stored;
  private activeDiff = 1;

  constructor() {
    this.data = this.load();
  }

  private load(): Stored {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw === null) return fresh();

      const parsed = JSON.parse(raw) as Partial<Stored>;
      const base = fresh();

      const custom: TrackDef[] = [];
      if (Array.isArray(parsed.custom)) {
        for (const t of parsed.custom) {
          if (isTrack(t)) custom.push(sanitizeTrack({ ...t, custom: true }));
        }
      }

      const assign: string[] = [];
      for (let i = 0; i < DIFF_COUNT; i++) {
        const src = Array.isArray(parsed.assign) ? parsed.assign[i] : '';
        assign.push(typeof src === 'string' ? src : '');
      }

      return { version: base.version, custom, assign };
    } catch {
      return fresh();
    }
  }

  private persist(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      // приватный режим
    }
  }

  all(): TrackDef[] {
    const out: TrackDef[] = [];
    for (const p of PRESETS) out.push({ ...p });
    for (const c of this.data.custom) out.push({ ...c });
    return out;
  }

  find(id: string): TrackDef | null {
    for (const t of this.all()) if (t.id === id) return t;
    return null;
  }

  setActiveDifficulty(diff: number): void {
    this.activeDiff = diff < 0 ? 0 : diff >= DIFF_COUNT ? DIFF_COUNT - 1 : diff;
  }

  get activeDifficulty(): number {
    return this.activeDiff;
  }

  assignedId(diff: number): string {
    const i = diff < 0 ? 0 : diff >= DIFF_COUNT ? DIFF_COUNT - 1 : diff;
    return this.data.assign[i] ?? '';
  }

  assign(diff: number, trackId: string): void {
    const i = diff < 0 ? 0 : diff >= DIFF_COUNT ? DIFF_COUNT - 1 : diff;
    this.data.assign[i] = trackId;
    this.persist();
  }

  clearAssign(diff: number): void {
    this.assign(diff, '');
  }

  /** Итоговый трек для активной сложности, с характером сложности. */
  resolveActive(): TrackDef {
    const id = this.assignedId(this.activeDiff);
    const base = id === '' ? null : this.find(id);
    const track = base ?? presetById(PRESETS[0].id) ?? PRESETS[0];
    return applyTone(track, this.activeDiff);
  }

  resolveFor(diff: number): TrackDef {
    const id = this.assignedId(diff);
    const base = id === '' ? null : this.find(id);
    const track = base ?? presetById(PRESETS[0].id) ?? PRESETS[0];
    return applyTone(track, diff);
  }

  saveCustom(track: TrackDef): TrackDef {
    const clean = sanitizeTrack({ ...track, custom: true });
    const id = clean.id.startsWith('c_') ? clean.id : `c_${Date.now().toString(36)}`;
    const next: TrackDef = { ...clean, id, custom: true };

    const idx = this.data.custom.findIndex((t) => t.id === id);
    if (idx >= 0) this.data.custom[idx] = next;
    else this.data.custom.push(next);

    this.persist();
    return next;
  }

  deleteCustom(id: string): boolean {
    if (!id.startsWith('c_')) return false;

    const before = this.data.custom.length;
    this.data.custom = this.data.custom.filter((t) => t.id !== id);
    if (this.data.custom.length === before) return false;

    for (let i = 0; i < DIFF_COUNT; i++) {
      if (this.data.assign[i] === id) this.data.assign[i] = '';
    }

    this.persist();
    return true;
  }

  customCount(): number {
    return this.data.custom.length;
  }
}

let shared: TrackLibrary | null = null;

export function getTrackLibrary(): TrackLibrary {
  if (shared === null) shared = new TrackLibrary();
  return shared;
}
