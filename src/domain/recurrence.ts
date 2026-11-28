import type { Anchor, ISODate, Recurrence } from './types';
import { addDays, addMonths, fromISO, maxISO, mondayOf, weekday } from './dates';

/** Récurrences : calcul des échéances et libellés lisibles. */

export const clampEvery = (n: number): number => Math.min(365, Math.max(1, Math.round(n) || 1));

/** Première occurrence du calendrier strictement après `from`. */
export function nextOnSchedule(rec: Recurrence, from: ISODate, origin?: ISODate): ISODate | null {
  switch (rec.kind) {
    case 'once':
      return null;
    case 'days':
      return addDays(from, clampEvery(rec.every));
    case 'weeks': {
      const days = [...new Set(rec.weekdays)].filter((d) => d >= 0 && d <= 6).sort((a, b) => a - b);
      const every = clampEvery(rec.every);
      if (days.length === 0) return addDays(from, 7 * every);
      // Les semaines « actives » sont comptées depuis la semaine d'origine (une semaine sur deux, etc.).
      const base = mondayOf(origin ?? from);
      let monday = mondayOf(from);
      for (let guard = 0; guard < 60; guard++) {
        const weeks = Math.round((fromISO(monday).getTime() - fromISO(base).getTime()) / (7 * 86_400_000));
        if (((weeks % every) + every) % every === 0) {
          for (const d of days) {
            const candidate = addDays(monday, d);
            if (candidate > from) return candidate;
          }
        }
        monday = addDays(monday, 7);
      }
      return addDays(from, 7 * every);
    }
    case 'months': {
      const every = clampEvery(rec.every);
      const sameMonth = addMonths(from, 0, rec.day);
      if (sameMonth > from && every === 1) return sameMonth;
      return addMonths(from, every, rec.day);
    }
  }
}

/** Intervalle nominal en jours (pour les jauges d'entretien et la mise à l'échelle). */
export function intervalDays(rec: Recurrence): number {
  switch (rec.kind) {
    case 'once':
      return 0;
    case 'days':
      return clampEvery(rec.every);
    case 'weeks':
      return Math.round((7 * clampEvery(rec.every)) / Math.max(1, new Set(rec.weekdays).size));
    case 'months':
      return Math.round(30.44 * clampEvery(rec.every));
  }
}

/**
 * Prochaine échéance après une réalisation le `doneOn` d'une occurrence prévue le `due`.
 * - calendrier : prochaine date du calendrier après la plus tardive des deux (en avance ou en retard, on retombe sur le rythme) ;
 * - après réalisation : on repart du jour où c'est fait.
 */
export function nextDue(rec: Recurrence, anchor: Anchor, due: ISODate | null, doneOn: ISODate): ISODate | null {
  if (rec.kind === 'once') return null;
  if (anchor === 'apres' || due === null) {
    if (rec.kind === 'months') return addMonths(doneOn, clampEvery(rec.every));
    if (rec.kind === 'weeks') return addDays(doneOn, 7 * clampEvery(rec.every));
    return addDays(doneOn, clampEvery(rec.every));
  }
  return nextOnSchedule(rec, maxISO(due, doneOn), due);
}

/** Première échéance d'une tâche créée le `today` : aujourd'hui si le calendrier tombe aujourd'hui. */
export function firstDue(rec: Recurrence, today: ISODate): ISODate {
  if (rec.kind === 'weeks' && rec.weekdays.length > 0) {
    if (rec.weekdays.includes(weekday(today))) return today;
    return nextOnSchedule(rec, today, today) ?? today;
  }
  if (rec.kind === 'months') {
    const thisMonth = addMonths(today, 0, rec.day);
    return thisMonth >= today ? thisMonth : addMonths(today, 1, rec.day);
  }
  return today;
}

/** Occurrences de `from` à `to` inclus, à partir de l'échéance courante (projection pour la semaine). */
export function occurrences(rec: Recurrence, anchor: Anchor, due: ISODate | null, from: ISODate, to: ISODate, max = 31): ISODate[] {
  if (due === null) return [];
  const out: ISODate[] = [];
  let d: ISODate | null = due;
  let guard = 0;
  while (d !== null && d <= to && guard++ < 400) {
    if (d >= from) out.push(d);
    if (out.length >= max) break;
    // En projection, on suppose que chaque occurrence est faite à l'heure.
    d = nextDue(rec, anchor, d, d);
  }
  return out;
}

const SHORT_DAYS = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'];

export function describe(rec: Recurrence): string {
  switch (rec.kind) {
    case 'once':
      return 'Une fois';
    case 'days':
      return rec.every === 1 ? 'Chaque jour' : `Tous les ${rec.every} jours`;
    case 'weeks': {
      const days = [...new Set(rec.weekdays)].sort((a, b) => a - b);
      const prefix = rec.every === 1 ? 'Chaque semaine' : rec.every === 2 ? 'Une semaine sur deux' : `Toutes les ${rec.every} semaines`;
      if (days.length === 7) return rec.every === 1 ? 'Chaque jour' : prefix;
      if (days.length === 0) return prefix;
      const list = days.map((d) => SHORT_DAYS[d]).join(', ');
      return rec.every === 1 ? `Chaque ${list}` : `${prefix} · ${list}`;
    }
    case 'months': {
      const day = rec.day === 1 ? '1er' : String(rec.day);
      if (rec.every === 1) return `Chaque mois, le ${day}`;
      if (rec.every === 12) return 'Chaque année';
      if (rec.every % 12 === 0) return `Tous les ${rec.every / 12} ans`;
      return `Tous les ${rec.every} mois`;
    }
  }
}
