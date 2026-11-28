import type { Asset, ISODate, OdometerReading, Task } from './types';
import { addDays, diffDays, minISO } from './dates';
import { intervalDays } from './recurrence';

/** Entretien de la maison et de la voiture : estimation kilométrique, échéance effective et santé. */

/** Kilométrage quotidien par défaut (≈ 12 800 km/an, moyenne française). */
export const DEFAULT_KM_PER_DAY = 35;

export function sortedReadings(asset: Asset): OdometerReading[] {
  return [...asset.odometer].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.km - b.km));
}

/** Kilomètres par jour d'après les relevés couvrant au moins 14 jours ; sinon la moyenne par défaut. */
export function kmPerDay(asset: Asset): number {
  const r = sortedReadings(asset);
  if (r.length < 2) return DEFAULT_KM_PER_DAY;
  const first = r[0]!;
  const last = r[r.length - 1]!;
  const days = diffDays(last.date, first.date);
  if (days < 14 || last.km <= first.km) return DEFAULT_KM_PER_DAY;
  return Math.min(400, (last.km - first.km) / days);
}

/** Kilométrage estimé à une date, extrapolé depuis le dernier relevé. */
export function estimateKm(asset: Asset, on: ISODate): number | null {
  const r = sortedReadings(asset);
  const last = r[r.length - 1];
  if (!last) return null;
  return Math.round(last.km + Math.max(0, diffDays(on, last.date)) * kmPerDay(asset));
}

/** Date à laquelle l'entretien kilométrique sera dû (null si pas de suivi km). */
export function kmDueDate(task: Task, asset: Asset | undefined, today: ISODate): ISODate | null {
  if (!asset || !task.kmEvery || task.kmLast === null) return null;
  const now = estimateKm(asset, today);
  if (now === null) return null;
  const remaining = task.kmLast + task.kmEvery - now;
  return addDays(today, Math.floor(remaining / kmPerDay(asset)));
}

export function kmRemaining(task: Task, asset: Asset | undefined, today: ISODate): number | null {
  if (!asset || !task.kmEvery || task.kmLast === null) return null;
  const now = estimateKm(asset, today);
  return now === null ? null : task.kmLast + task.kmEvery - now;
}

/** Échéance effective : la première atteinte entre la date et le kilométrage. */
export function effectiveDue(task: Task, asset: Asset | undefined, today: ISODate): ISODate | null {
  const byKm = kmDueDate(task, asset, today);
  if (task.due === null) return byKm;
  return byKm ? minISO(task.due, byKm) : task.due;
}

export type Health = 'ok' | 'bientot' | 'retard';

/** Santé 0..1 (1 = tout juste fait) et état, pour la jauge d'entretien. */
export function health(task: Task, asset: Asset | undefined, today: ISODate): { ratio: number; state: Health; daysLeft: number | null } {
  const due = effectiveDue(task, asset, today);
  if (due === null) return { ratio: 1, state: 'ok', daysLeft: null };
  const left = diffDays(due, today);
  const span = Math.max(7, intervalDays(task.recurrence) || 30);
  let ratio = Math.max(0, Math.min(1, left / span));
  const km = kmRemaining(task, asset, today);
  if (km !== null && task.kmEvery) ratio = Math.min(ratio, Math.max(0, km / task.kmEvery));
  const state: Health = left < 0 ? 'retard' : left <= Math.max(7, span * 0.15) ? 'bientot' : 'ok';
  return { ratio, state, daysLeft: left };
}

export const formatKm = (km: number): string => `${Math.round(km).toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ')} km`;
