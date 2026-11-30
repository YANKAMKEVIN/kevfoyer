import type { AppState, Asset, AssignMode, Category, Completion, Member, OdometerReading, Recurrence, Role, Task } from '../domain/types';
import { ASSET_KINDS, ASSIGN_MODES, CATEGORIES, MEMBER_COLORS, ROLES, THEMES } from '../domain/types';
import { SCHEMA_VERSION } from '../domain/initial';
import { isISO } from '../domain/dates';
import { clampEvery } from '../domain/recurrence';

/**
 * Validation défensive d'un état venu du disque ou d'un import.
 * On ne jette jamais toute la sauvegarde pour une ligne abîmée : chaque élément invalide est écarté seul.
 */

type Json = Record<string, unknown>;

const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, fallback = '', max = 200): string => (typeof v === 'string' ? v.slice(0, max) : fallback);
const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const oneOf = <T extends string>(v: unknown, values: readonly T[], fallback: T): T => ((values as readonly unknown[]).includes(v) ? (v as T) : fallback);
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const isoOrNull = (v: unknown): string | null => (isISO(v) ? v : null);

export function member(v: unknown): Member | null {
  if (!isObj(v)) return null;
  const id = str(v.id);
  const name = str(v.name, '', 40).trim();
  if (!id || !name) return null;
  return {
    id,
    name,
    color: Math.abs(Math.round(num(v.color, 0))) % MEMBER_COLORS,
    emoji: str(v.emoji, '🙂', 8) || '🙂',
    role: oneOf<Role>(v.role, ROLES, 'adulte'),
    availability: clamp(num(v.availability, 1), 0.1, 1),
  };
}

export function recurrence(v: unknown): Recurrence {
  if (!isObj(v)) return { kind: 'days', every: 7 };
  switch (v.kind) {
    case 'once':
      return { kind: 'once' };
    case 'weeks':
      return { kind: 'weeks', every: clampEvery(num(v.every, 1)), weekdays: [...new Set(arr(v.weekdays).filter((d): d is number => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6))].sort() };
    case 'months':
      return { kind: 'months', every: clampEvery(num(v.every, 1)), day: clamp(Math.round(num(v.day, 1)), 1, 31) };
    default:
      return { kind: 'days', every: clampEvery(num(v.every, 7)) };
  }
}

export function task(v: unknown, memberIds: Set<string>): Task | null {
  if (!isObj(v)) return null;
  const id = str(v.id);
  const title = str(v.title, '', 80).trim();
  if (!id || !title) return null;
  const a = isObj(v.assign) ? v.assign : {};
  const pool = [...new Set(arr(a.pool).filter((p): p is string => typeof p === 'string' && memberIds.has(p)))];
  const current = typeof a.current === 'string' && memberIds.has(a.current) ? a.current : null;
  const kmEvery = num(v.kmEvery, 0);
  return {
    id,
    title,
    emoji: str(v.emoji, '✨', 8) || '✨',
    category: oneOf<Category>(v.category, CATEGORIES, 'rangement'),
    effort: clamp(Math.round(num(v.effort, 2)), 1, 5),
    minutes: clamp(Math.round(num(v.minutes, 15)), 0, 600),
    mental: v.mental === true,
    recurrence: recurrence(v.recurrence),
    anchor: v.anchor === 'apres' ? 'apres' : 'calendrier',
    due: isoOrNull(v.due),
    assign: { mode: oneOf<AssignMode>(a.mode, ASSIGN_MODES, 'rotation'), pool, current },
    note: str(v.note, '', 500),
    createdAt: num(v.createdAt, 0),
    createdBy: typeof v.createdBy === 'string' ? v.createdBy : null,
    archived: v.archived === true,
    assetId: typeof v.assetId === 'string' ? v.assetId : null,
    kmEvery: kmEvery > 0 ? clamp(Math.round(kmEvery), 100, 200_000) : null,
    kmLast: typeof v.kmLast === 'number' && Number.isFinite(v.kmLast) && v.kmLast >= 0 ? Math.round(v.kmLast) : null,
  };
}

export function completion(v: unknown): Completion | null {
  if (!isObj(v)) return null;
  const id = str(v.id);
  const date = v.date;
  if (!id || !isISO(date) || typeof v.by !== 'string' || typeof v.taskId !== 'string') return null;
  const prev = isObj(v.prev) ? v.prev : {};
  return {
    id,
    taskId: v.taskId,
    by: v.by,
    at: num(v.at, 0),
    date,
    points: clamp(Math.round(num(v.points, 1)), 1, 5),
    mental: v.mental === true,
    category: oneOf<Category>(v.category, CATEGORIES, 'rangement'),
    title: str(v.title, 'Tâche', 80),
    lateDays: Math.max(0, Math.round(num(v.lateDays, 0))),
    prev: { due: isoOrNull(prev.due), current: typeof prev.current === 'string' ? prev.current : null, kmLast: typeof prev.kmLast === 'number' ? prev.kmLast : null },
  };
}

function reading(v: unknown): OdometerReading | null {
  if (!isObj(v) || !isISO(v.date)) return null;
  const km = num(v.km, -1);
  return km >= 0 && km <= 2_000_000 ? { date: v.date, km: Math.round(km) } : null;
}

export function asset(v: unknown): Asset | null {
  if (!isObj(v)) return null;
  const id = str(v.id);
  const name = str(v.name, '', 40).trim();
  if (!id || !name) return null;
  return {
    id,
    name,
    kind: oneOf(v.kind, ASSET_KINDS, 'maison'),
    emoji: str(v.emoji, '🏠', 8) || '🏠',
    odometer: arr(v.odometer)
      .map(reading)
      .filter((r): r is OdometerReading => !!r)
      .sort((a, b) => (a.date < b.date ? -1 : 1))
      .slice(-60),
  };
}

/** Migrations successives : `MIGRATIONS[n]` transforme un état de version n en version n+1. */
export const MIGRATIONS: Record<number, (s: Json) => Json> = {
  // v0 : prototype où les tâches s'appelaient `chores` et le journal `history`.
  0: (s) => ({ ...s, tasks: s.tasks ?? s.chores ?? [], log: s.log ?? s.history ?? [] }),
};

export function migrate(raw: Json): Json {
  let s = raw;
  let v = typeof s.version === 'number' ? s.version : 0;
  while (v < SCHEMA_VERSION) {
    const step = MIGRATIONS[v];
    if (step) s = step(s);
    v++;
  }
  return { ...s, version: SCHEMA_VERSION };
}

export interface LoadResult {
  state: AppState | null;
  warnings: string[];
}

function keep<T>(raw: unknown[], parse: (v: unknown) => T | null, label: string, warnings: string[]): T[] {
  const seen = new Set<string>();
  const out = raw.map(parse).filter((x): x is T => x !== null && !seen.has((x as { id: string }).id) && !!seen.add((x as { id: string }).id));
  if (out.length < raw.length) warnings.push(`${raw.length - out.length} ${label} abîmé(s) écarté(s)`);
  return out;
}

export function validateState(raw: unknown): LoadResult {
  const warnings: string[] = [];
  if (!isObj(raw)) return { state: null, warnings: ['Sauvegarde illisible'] };
  if (typeof raw.version === 'number' && raw.version > SCHEMA_VERSION) warnings.push('Sauvegarde créée par une version plus récente de Foyer');
  const s = migrate(raw);
  const members = keep(arr(s.members), member, 'membre(s)', warnings);
  const memberIds = new Set(members.map((m) => m.id));
  const tasks = keep(arr(s.tasks), (v) => task(v, memberIds), 'tâche(s)', warnings);
  const assets = keep(arr(s.assets), asset, 'bien(s)', warnings);
  const assetIds = new Set(assets.map((a) => a.id));
  for (const t of tasks) if (t.assetId && !assetIds.has(t.assetId)) t.assetId = null;
  const log = keep(arr(s.log), completion, 'réalisation(s)', warnings).sort((a, b) => a.at - b.at);
  const settings = isObj(s.settings) ? s.settings : {};
  return {
    state: {
      version: SCHEMA_VERSION,
      members,
      tasks,
      log,
      assets,
      settings: {
        householdName: str(settings.householdName, 'Notre foyer', 40) || 'Notre foyer',
        theme: oneOf(settings.theme, THEMES, 'auto'),
        me: typeof settings.me === 'string' && memberIds.has(settings.me) ? settings.me : null,
        onboarded: settings.onboarded === true || members.length > 0,
      },
    },
    warnings,
  };
}
