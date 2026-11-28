import type { AppState } from '../domain/types';
import { validateState, type LoadResult } from './schema';

/** Export / import d'une sauvegarde complète en JSON (fichier partageable entre téléphones). */

export const FILE_KIND = 'kevfoyer-sauvegarde';

export function exportJSON(state: AppState, at: number): string {
  return JSON.stringify({ kind: FILE_KIND, exportedAt: at, state }, null, 1);
}

export function importJSON(text: string): LoadResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { state: null, warnings: ["Ce fichier n'est pas une sauvegarde Foyer lisible"] };
  }
  const wrapped = typeof raw === 'object' && raw !== null && (raw as { kind?: unknown }).kind === FILE_KIND ? (raw as { state: unknown }).state : raw;
  const r = validateState(wrapped);
  if (r.state && r.state.members.length === 0 && r.state.tasks.length === 0) return { state: null, warnings: ['Sauvegarde vide : rien à importer'] };
  return r;
}
