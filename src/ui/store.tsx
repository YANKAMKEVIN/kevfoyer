import { createContext, type ComponentChildren } from 'preact';
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { AppState } from '../domain/types';
import { reducer, type Action } from '../domain/reducer';
import { emptyState } from '../domain/initial';
import { toISO } from '../domain/dates';
import { load, save, type KV, type SaveOutcome } from '../storage/persist';
import { useSync, type SyncApi } from './useSync';

export interface Toast {
  id: number;
  text: string;
  undo?: () => void;
  tone?: 'info' | 'alerte' | 'bravo';
}

interface Store {
  state: AppState;
  dispatch: (a: Action) => void;
  today: string;
  toast: (t: Omit<Toast, 'id'>) => void;
  toasts: Toast[];
  dismissToast: (id: number) => void;
  saveStatus: SaveOutcome;
  /** Partage en direct avec les téléphones du foyer. */
  sync: SyncApi;
}

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore hors de <StoreProvider>');
  return s;
}

export function browserStorage(): KV {
  try {
    const ls = window.localStorage;
    ls.getItem('kevfoyer:test');
    return ls;
  } catch {
    const mem = new Map<string, string>();
    return { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v), removeItem: (k) => void mem.delete(k) };
  }
}

/** Date du jour, rafraîchie au retour au premier plan et chaque minute (passage de minuit). */
function useToday(): string {
  const [today, setToday] = useState(() => toISO(new Date()));
  useEffect(() => {
    const tick = () => setToday(toISO(new Date()));
    const id = window.setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return today;
}

export function StoreProvider({ children, kv = browserStorage(), initial }: { children: ComponentChildren; kv?: KV; initial?: AppState }) {
  const booted = useMemo(() => {
    if (initial) return { state: initial, warnings: [] as string[] };
    const r = load(kv);
    return { state: r.state ?? emptyState(), warnings: r.warnings };
  }, [kv, initial]);
  // État tenu dans une référence et remplacé de façon synchrone : plusieurs actions d'affilée
  // et les changements reçus des autres téléphones s'enchaînent sans jamais se marcher dessus.
  const [state, setState] = useState(booted.state);
  const ref = useRef(state);
  const onLocal = useRef<(s: AppState) => void>(() => undefined);
  const commit = useCallback((next: AppState) => {
    if (next === ref.current) return;
    ref.current = next;
    setState(next);
    onLocal.current(next);
  }, []);
  const dispatch = useCallback((a: Action) => commit(reducer(ref.current, a)), [commit]);
  const sync = useSync(kv, ref, commit);
  onLocal.current = sync.onLocal;
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [saveStatus, setSaveStatus] = useState<SaveOutcome>('ok');
  const today = useToday();
  const seq = useRef(0);

  const toast = useCallback((t: Omit<Toast, 'id'>) => {
    const id = ++seq.current;
    setToasts((ts) => [...ts.slice(-2), { ...t, id }]);
    window.setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), t.undo ? 6000 : 3500);
  }, []);
  const dismissToast = useCallback((id: number) => setToasts((ts) => ts.filter((x) => x.id !== id)), []);

  useEffect(() => {
    for (const w of booted.warnings) toast({ text: w, tone: 'alerte' });
  }, [booted, toast]);

  // Sauvegarde différée : regroupe les rafales, et force l'écriture au passage en arrière-plan.
  const latest = useRef(state);
  latest.current = state;
  useEffect(() => {
    const t = window.setTimeout(() => setSaveStatus(save(kv, state)), 250);
    return () => window.clearTimeout(t);
  }, [state, kv]);
  useEffect(() => {
    const flush = () => {
      if (document.visibilityState === 'hidden') setSaveStatus(save(kv, latest.current));
    };
    document.addEventListener('visibilitychange', flush);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', flush);
      window.removeEventListener('pagehide', flush);
    };
  }, [kv]);

  useEffect(() => {
    if (saveStatus === 'plein') toast({ text: 'Mémoire du téléphone pleine : exportez une sauvegarde depuis Foyer.', tone: 'alerte' });
  }, [saveStatus, toast]);

  const syncApi = sync.api;
  const value = useMemo(
    () => ({ state, dispatch, today, toast, toasts, dismissToast, saveStatus, sync: syncApi }),
    [state, dispatch, today, toast, toasts, dismissToast, saveStatus, syncApi.code, syncApi.status, syncApi.available],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Raccourcis de lecture. */
export function useMember(id: string | null) {
  const { state } = useStore();
  return id ? state.members.find((m) => m.id === id) : undefined;
}
