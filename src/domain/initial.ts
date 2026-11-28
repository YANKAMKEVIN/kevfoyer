import type { AppState } from './types';

export const SCHEMA_VERSION = 1;

/** État vierge : l'accueil guidé remplit le foyer au premier lancement. */
export function emptyState(): AppState {
  return {
    version: SCHEMA_VERSION,
    members: [],
    tasks: [],
    log: [],
    assets: [],
    settings: { householdName: 'Notre foyer', theme: 'auto', me: null, onboarded: false },
  };
}
