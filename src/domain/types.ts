/** Modèle de données de Foyer. Toutes les dates « calendrier » sont des chaînes locales AAAA-MM-JJ. */

export type Id = string;
export type ISODate = string;

export const CATEGORIES = ['cuisine', 'sols', 'sdb', 'linge', 'rangement', 'courses', 'exterieur', 'animaux', 'enfants', 'organisation', 'maison', 'voiture'] as const;
export type Category = (typeof CATEGORIES)[number];

export const ROLES = ['adulte', 'ado', 'enfant'] as const;
export type Role = (typeof ROLES)[number];

export const MEMBER_COLORS = 8;

export interface Member {
  id: Id;
  name: string;
  /** Indice de couleur 0..7 (voir tokens.css). */
  color: number;
  emoji: string;
  role: Role;
  /** Part de disponibilité relative (0,1 à 1) : sert de cible pour l'équilibre. */
  availability: number;
}

export type Recurrence =
  | { kind: 'once' }
  | { kind: 'days'; every: number }
  /** `weekdays` : 0 = lundi … 6 = dimanche. */
  | { kind: 'weeks'; every: number; weekdays: number[] }
  /** `day` : jour du mois 1..31, ramené au dernier jour pour les mois courts. */
  | { kind: 'months'; every: number; day: number };

/** `calendrier` : l'échéance suit le calendrier (chaque lundi). `apres` : elle repart de la date de réalisation. */
export type Anchor = 'calendrier' | 'apres';

export const ASSIGN_MODES = ['rotation', 'equilibre', 'fixe', 'libre'] as const;
export type AssignMode = (typeof ASSIGN_MODES)[number];

export interface Assignment {
  mode: AssignMode;
  /** Membres qui participent à cette tâche, dans l'ordre du tour. */
  pool: Id[];
  /** Personne en charge de la prochaine occurrence (null : qui veut). */
  current: Id | null;
}

export interface Task {
  id: Id;
  title: string;
  emoji: string;
  category: Category;
  /** Effort 1..5 : ce sont les points crédités à la réalisation. */
  effort: number;
  minutes: number;
  /** Tâche de « charge mentale » : anticiper, prévoir, prendre rendez-vous, penser à… */
  mental: boolean;
  recurrence: Recurrence;
  anchor: Anchor;
  /** Prochaine échéance ; null pour une tâche ponctuelle déjà faite. */
  due: ISODate | null;
  assign: Assignment;
  note: string;
  createdAt: number;
  createdBy: Id | null;
  archived: boolean;
  /** Entretien : bien concerné (maison, voiture). */
  assetId: Id | null;
  /** Entretien kilométrique : tous les N km (voiture). */
  kmEvery: number | null;
  /** Kilométrage relevé à la dernière réalisation. */
  kmLast: number | null;
}

export interface Completion {
  id: Id;
  taskId: Id;
  by: Id;
  at: number;
  date: ISODate;
  points: number;
  mental: boolean;
  category: Category;
  title: string;
  lateDays: number;
  /** Pour annuler : état de la tâche avant la réalisation. */
  prev: { due: ISODate | null; current: Id | null; kmLast: number | null };
}

export const ASSET_KINDS = ['maison', 'voiture'] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];

export interface OdometerReading {
  date: ISODate;
  km: number;
}

export interface Asset {
  id: Id;
  name: string;
  kind: AssetKind;
  emoji: string;
  odometer: OdometerReading[];
}

export const THEMES = ['auto', 'clair', 'sombre'] as const;
export type Theme = (typeof THEMES)[number];

export interface Settings {
  householdName: string;
  theme: Theme;
  /** Membre qui utilise cet appareil (filtre « Pour moi »). */
  me: Id | null;
  onboarded: boolean;
}

export interface AppState {
  version: number;
  members: Member[];
  tasks: Task[];
  log: Completion[];
  assets: Asset[];
  settings: Settings;
}
