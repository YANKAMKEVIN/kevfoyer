import type { ISODate } from './types';

/** Dates calendaires locales, sans fuseau : « 2026-11-23 ». Calculs à midi pour ignorer les changements d'heure. */

const pad = (n: number) => String(n).padStart(2, '0');

export function toISO(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromISO(iso: ISODate): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y!, m! - 1, d!, 12);
}

export const isISO = (v: unknown): v is ISODate => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(fromISO(v).getTime());

export function addDays(iso: ISODate, n: number): ISODate {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((fromISO(a).getTime() - fromISO(b).getTime()) / 86_400_000);
}

/** 0 = lundi … 6 = dimanche. */
export function weekday(iso: ISODate): number {
  return (fromISO(iso).getDay() + 6) % 7;
}

export function mondayOf(iso: ISODate): ISODate {
  return addDays(iso, -weekday(iso));
}

export function daysInMonth(year: number, month0: number): number {
  return new Date(year, month0 + 1, 0).getDate();
}

/** Même jour `day` (ramené à la fin du mois si besoin), `n` mois plus tard. */
export function addMonths(iso: ISODate, n: number, day?: number): ISODate {
  const d = fromISO(iso);
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1, 12);
  const want = day ?? d.getDate();
  target.setDate(Math.min(want, daysInMonth(target.getFullYear(), target.getMonth())));
  return toISO(target);
}

export const maxISO = (a: ISODate, b: ISODate): ISODate => (a > b ? a : b);
export const minISO = (a: ISODate, b: ISODate): ISODate => (a < b ? a : b);

const WEEKDAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const WEEKDAYS_SHORT = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'];
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

export const weekdayName = (i: number): string => WEEKDAYS[i] ?? '';
export const weekdayShort = (i: number): string => WEEKDAYS_SHORT[i] ?? '';

export function longDate(iso: ISODate): string {
  const d = fromISO(iso);
  return `${weekdayName(weekday(iso))} ${d.getDate() === 1 ? '1er' : d.getDate()} ${MONTHS[d.getMonth()]}`;
}

const MONTHS_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

export function shortDate(iso: ISODate): string {
  const d = fromISO(iso);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

export function monthYear(iso: ISODate): string {
  const d = fromISO(iso);
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** « aujourd'hui », « demain », « hier », « dans 3 j », « il y a 2 j », puis la date courte. */
export function relativeDay(iso: ISODate, today: ISODate): string {
  const n = diffDays(iso, today);
  if (n === 0) return "aujourd'hui";
  if (n === 1) return 'demain';
  if (n === -1) return 'hier';
  if (n > 1 && n < 7) return weekdayName(weekday(iso));
  if (n < 0 && n > -30) return `il y a ${-n} j`;
  if (n >= 7 && n < 60) return `dans ${n} j`;
  return shortDate(iso);
}
