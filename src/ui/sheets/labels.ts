import type { AssignMode } from '../../domain/types';

export const MODE_LABEL: Record<AssignMode, string> = {
  rotation: 'Tour de rôle',
  equilibre: 'Équilibre',
  fixe: 'Toujours la même personne',
  libre: 'Qui veut',
};

export const MODE_HINT: Record<AssignMode, string> = {
  rotation: 'Chacun son tour, dans l\'ordre du groupe.',
  equilibre: 'La personne la moins chargée ces 4 dernières semaines prend la suite.',
  fixe: 'Toujours confiée à la même personne.',
  libre: 'Le premier qui s\'y colle récolte les points.',
};
