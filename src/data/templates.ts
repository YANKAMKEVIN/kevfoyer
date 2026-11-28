import type { Anchor, Category, Recurrence } from '../domain/types';

/** Bibliothèque de tâches prêtes à l'emploi, regroupées en « packs » choisis à l'accueil. */

export const PACKS = ['essentiel', 'enfants', 'animaux', 'jardin', 'maison', 'voiture'] as const;
export type Pack = (typeof PACKS)[number];

export const PACK_INFO: Record<Pack, { label: string; emoji: string; hint: string }> = {
  essentiel: { label: 'Le quotidien', emoji: '🧽', hint: 'Vaisselle, sols, linge, poubelles…' },
  enfants: { label: 'Avec des enfants', emoji: '🧸', hint: 'Cartables, bains, rendez-vous…' },
  animaux: { label: 'Avec un animal', emoji: '🐾', hint: 'Gamelles, litière, vétérinaire…' },
  jardin: { label: 'Jardin & extérieur', emoji: '🌿', hint: 'Tonte, plantes, terrasse…' },
  maison: { label: 'Entretien de la maison', emoji: '🔧', hint: 'Chaudière, détecteurs, filtres…' },
  voiture: { label: 'La voiture', emoji: '🚗', hint: 'Vidange, pneus, contrôle technique…' },
};

export interface TaskTemplate {
  key: string;
  title: string;
  emoji: string;
  category: Category;
  effort: number;
  minutes: number;
  mental?: boolean;
  recurrence: Recurrence;
  anchor: Anchor;
  pack: Pack;
  kmEvery?: number;
}

const d = (every: number): Recurrence => ({ kind: 'days', every });
const w = (weekdays: number[], every = 1): Recurrence => ({ kind: 'weeks', every, weekdays });
const m = (every: number, day = 1): Recurrence => ({ kind: 'months', every, day });

export const TEMPLATES: readonly TaskTemplate[] = [
  // Le quotidien
  { key: 'vaisselle', title: 'Vaisselle / lave-vaisselle', emoji: '🍽️', category: 'cuisine', effort: 2, minutes: 15, recurrence: d(1), anchor: 'calendrier', pack: 'essentiel' },
  { key: 'cuisine-plans', title: 'Nettoyer les plans de travail', emoji: '🧽', category: 'cuisine', effort: 1, minutes: 10, recurrence: d(2), anchor: 'apres', pack: 'essentiel' },
  { key: 'repas', title: 'Préparer le dîner', emoji: '🍲', category: 'cuisine', effort: 3, minutes: 40, recurrence: d(1), anchor: 'calendrier', pack: 'essentiel' },
  { key: 'menus', title: 'Prévoir les menus de la semaine', emoji: '🗓️', category: 'organisation', effort: 2, minutes: 20, mental: true, recurrence: w([5]), anchor: 'calendrier', pack: 'essentiel' },
  { key: 'courses', title: 'Faire les courses', emoji: '🛒', category: 'courses', effort: 3, minutes: 60, recurrence: w([5]), anchor: 'calendrier', pack: 'essentiel' },
  { key: 'liste-courses', title: 'Tenir la liste de courses', emoji: '📝', category: 'organisation', effort: 1, minutes: 10, mental: true, recurrence: w([4]), anchor: 'calendrier', pack: 'essentiel' },
  { key: 'poubelles', title: 'Sortir les poubelles', emoji: '🗑️', category: 'rangement', effort: 1, minutes: 5, recurrence: w([1, 4]), anchor: 'calendrier', pack: 'essentiel' },
  { key: 'tri', title: 'Sortir le tri sélectif', emoji: '♻️', category: 'rangement', effort: 1, minutes: 5, recurrence: w([2], 2), anchor: 'calendrier', pack: 'essentiel' },
  { key: 'aspirateur', title: "Passer l'aspirateur", emoji: '🧹', category: 'sols', effort: 3, minutes: 30, recurrence: w([2, 6]), anchor: 'calendrier', pack: 'essentiel' },
  { key: 'serpilliere', title: 'Laver les sols', emoji: '🪣', category: 'sols', effort: 3, minutes: 30, recurrence: d(7), anchor: 'apres', pack: 'essentiel' },
  { key: 'sdb', title: 'Nettoyer la salle de bain', emoji: '🛁', category: 'sdb', effort: 3, minutes: 30, recurrence: d(7), anchor: 'apres', pack: 'essentiel' },
  { key: 'wc', title: 'Nettoyer les toilettes', emoji: '🚽', category: 'sdb', effort: 2, minutes: 10, recurrence: d(4), anchor: 'apres', pack: 'essentiel' },
  { key: 'machine', title: 'Lancer une machine', emoji: '🫧', category: 'linge', effort: 1, minutes: 5, recurrence: d(2), anchor: 'apres', pack: 'essentiel' },
  { key: 'etendre', title: 'Étendre et plier le linge', emoji: '👕', category: 'linge', effort: 2, minutes: 20, recurrence: d(2), anchor: 'apres', pack: 'essentiel' },
  { key: 'draps', title: 'Changer les draps', emoji: '🛏️', category: 'linge', effort: 2, minutes: 20, recurrence: d(14), anchor: 'apres', pack: 'essentiel' },
  { key: 'frigo', title: 'Trier et nettoyer le frigo', emoji: '🧊', category: 'cuisine', effort: 2, minutes: 20, recurrence: d(14), anchor: 'apres', pack: 'essentiel' },
  { key: 'poussiere', title: 'Faire la poussière', emoji: '🪶', category: 'rangement', effort: 2, minutes: 20, recurrence: d(10), anchor: 'apres', pack: 'essentiel' },
  { key: 'factures', title: 'Vérifier factures et papiers', emoji: '📬', category: 'organisation', effort: 2, minutes: 20, mental: true, recurrence: m(1, 5), anchor: 'calendrier', pack: 'essentiel' },
  // Avec des enfants
  { key: 'cartables', title: 'Vérifier cartables et cahiers', emoji: '🎒', category: 'enfants', effort: 1, minutes: 10, mental: true, recurrence: w([0, 1, 3, 4]), anchor: 'calendrier', pack: 'enfants' },
  { key: 'bain', title: 'Bain et pyjamas', emoji: '🛀', category: 'enfants', effort: 2, minutes: 30, recurrence: d(1), anchor: 'calendrier', pack: 'enfants' },
  { key: 'ecole-mots', title: "Lire les mots de l'école", emoji: '✉️', category: 'enfants', effort: 1, minutes: 5, mental: true, recurrence: w([0, 3]), anchor: 'calendrier', pack: 'enfants' },
  { key: 'vetements-taille', title: 'Trier les vêtements trop petits', emoji: '👟', category: 'enfants', effort: 2, minutes: 40, mental: true, recurrence: m(3, 1), anchor: 'calendrier', pack: 'enfants' },
  { key: 'pediatre', title: 'Rendez-vous médicaux des enfants', emoji: '🩺', category: 'enfants', effort: 2, minutes: 15, mental: true, recurrence: m(6, 1), anchor: 'apres', pack: 'enfants' },
  { key: 'jouets', title: 'Ranger la chambre des enfants', emoji: '🧸', category: 'rangement', effort: 2, minutes: 20, recurrence: w([2, 6]), anchor: 'calendrier', pack: 'enfants' },
  { key: 'anniversaires', title: 'Préparer cadeaux et anniversaires', emoji: '🎁', category: 'organisation', effort: 2, minutes: 30, mental: true, recurrence: m(1, 1), anchor: 'calendrier', pack: 'enfants' },
  // Avec un animal
  { key: 'gamelles', title: 'Gamelles et eau fraîche', emoji: '🥣', category: 'animaux', effort: 1, minutes: 5, recurrence: d(1), anchor: 'calendrier', pack: 'animaux' },
  { key: 'litiere', title: 'Changer la litière', emoji: '🐈', category: 'animaux', effort: 2, minutes: 10, recurrence: d(3), anchor: 'apres', pack: 'animaux' },
  { key: 'promenade', title: 'Promenade du chien', emoji: '🐕', category: 'animaux', effort: 2, minutes: 30, recurrence: d(1), anchor: 'calendrier', pack: 'animaux' },
  { key: 'antiparasitaire', title: 'Traitement antiparasitaire', emoji: '💊', category: 'animaux', effort: 1, minutes: 5, mental: true, recurrence: m(1, 1), anchor: 'apres', pack: 'animaux' },
  { key: 'veto', title: 'Vaccins chez le vétérinaire', emoji: '🏥', category: 'animaux', effort: 2, minutes: 60, mental: true, recurrence: m(12, 1), anchor: 'apres', pack: 'animaux' },
  // Jardin & extérieur
  { key: 'plantes', title: 'Arroser les plantes', emoji: '🪴', category: 'exterieur', effort: 1, minutes: 10, recurrence: d(3), anchor: 'apres', pack: 'jardin' },
  { key: 'tonte', title: 'Tondre la pelouse', emoji: '🌱', category: 'exterieur', effort: 4, minutes: 60, recurrence: d(14), anchor: 'apres', pack: 'jardin' },
  { key: 'terrasse', title: 'Balayer la terrasse', emoji: '🍂', category: 'exterieur', effort: 2, minutes: 20, recurrence: d(7), anchor: 'apres', pack: 'jardin' },
  { key: 'haie', title: 'Tailler la haie', emoji: '✂️', category: 'exterieur', effort: 5, minutes: 120, recurrence: m(6, 15), anchor: 'apres', pack: 'jardin' },
  // Entretien de la maison
  { key: 'chaudiere', title: 'Entretien annuel de la chaudière', emoji: '🔥', category: 'maison', effort: 2, minutes: 20, mental: true, recurrence: m(12, 1), anchor: 'apres', pack: 'maison' },
  { key: 'detecteurs', title: 'Tester les détecteurs de fumée', emoji: '🚨', category: 'maison', effort: 1, minutes: 10, recurrence: m(3, 1), anchor: 'apres', pack: 'maison' },
  { key: 'hotte', title: 'Nettoyer le filtre de la hotte', emoji: '🌬️', category: 'maison', effort: 2, minutes: 20, recurrence: m(3, 1), anchor: 'apres', pack: 'maison' },
  { key: 'vmc', title: 'Nettoyer les bouches de VMC', emoji: '🌀', category: 'maison', effort: 2, minutes: 20, recurrence: m(6, 1), anchor: 'apres', pack: 'maison' },
  { key: 'detartrage', title: 'Détartrer bouilloire et cafetière', emoji: '☕', category: 'maison', effort: 1, minutes: 15, recurrence: m(2, 1), anchor: 'apres', pack: 'maison' },
  { key: 'lave-linge-filtre', title: 'Nettoyer le filtre du lave-linge', emoji: '🧺', category: 'maison', effort: 2, minutes: 15, recurrence: m(3, 1), anchor: 'apres', pack: 'maison' },
  { key: 'ramonage', title: 'Ramonage de la cheminée', emoji: '🏠', category: 'maison', effort: 2, minutes: 15, mental: true, recurrence: m(12, 1), anchor: 'apres', pack: 'maison' },
  { key: 'gouttieres', title: 'Vider les gouttières', emoji: '🌧️', category: 'maison', effort: 4, minutes: 60, recurrence: m(12, 15), anchor: 'apres', pack: 'maison' },
  // La voiture
  { key: 'vidange', title: 'Vidange et révision', emoji: '🛢️', category: 'voiture', effort: 2, minutes: 30, mental: true, recurrence: m(12, 1), anchor: 'apres', pack: 'voiture', kmEvery: 15000 },
  { key: 'pneus-pression', title: 'Vérifier la pression des pneus', emoji: '🛞', category: 'voiture', effort: 1, minutes: 10, recurrence: m(1, 1), anchor: 'apres', pack: 'voiture' },
  { key: 'controle-technique', title: 'Contrôle technique', emoji: '📋', category: 'voiture', effort: 2, minutes: 60, mental: true, recurrence: m(24, 1), anchor: 'apres', pack: 'voiture' },
  { key: 'lave-glace', title: 'Niveau de lave-glace', emoji: '💧', category: 'voiture', effort: 1, minutes: 5, recurrence: m(2, 1), anchor: 'apres', pack: 'voiture' },
  { key: 'assurance', title: "Comparer l'assurance auto", emoji: '🛡️', category: 'voiture', effort: 2, minutes: 45, mental: true, recurrence: m(12, 1), anchor: 'apres', pack: 'voiture' },
  { key: 'lavage-voiture', title: 'Laver la voiture', emoji: '🧼', category: 'voiture', effort: 2, minutes: 30, recurrence: m(1, 1), anchor: 'apres', pack: 'voiture' },
  { key: 'pneus-hiver', title: 'Pneus hiver / été', emoji: '❄️', category: 'voiture', effort: 2, minutes: 60, mental: true, recurrence: m(6, 1), anchor: 'apres', pack: 'voiture' },
];

export const CATEGORY_INFO: Record<Category, { label: string; emoji: string }> = {
  cuisine: { label: 'Cuisine', emoji: '🍳' },
  sols: { label: 'Sols', emoji: '🧹' },
  sdb: { label: 'Salle de bain', emoji: '🛁' },
  linge: { label: 'Linge', emoji: '👕' },
  rangement: { label: 'Rangement', emoji: '📦' },
  courses: { label: 'Courses', emoji: '🛒' },
  exterieur: { label: 'Extérieur', emoji: '🌿' },
  animaux: { label: 'Animaux', emoji: '🐾' },
  enfants: { label: 'Enfants', emoji: '🧸' },
  organisation: { label: 'Organisation', emoji: '🗂️' },
  maison: { label: 'Entretien maison', emoji: '🔧' },
  voiture: { label: 'Voiture', emoji: '🚗' },
};

export const MEMBER_EMOJIS = ['🦊', '🐻', '🦉', '🐼', '🦁', '🐨', '🐯', '🐰', '🐸', '🐙', '🦄', '🐝'];
