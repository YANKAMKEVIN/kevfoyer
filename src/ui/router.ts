import { useEffect, useState } from 'preact/hooks';

export const ROUTES = ['aujourdhui', 'semaine', 'equilibre', 'entretien', 'foyer'] as const;
export type Route = (typeof ROUTES)[number];

export function parseHash(hash: string): Route {
  const h = hash.replace(/^#\/?/, '');
  return (ROUTES as readonly string[]).includes(h) ? (h as Route) : 'aujourdhui';
}

/** Navigation par ancre : fonctionne hors ligne, sur GitHub Pages et avec le bouton retour. */
export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  useEffect(() => {
    const on = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
