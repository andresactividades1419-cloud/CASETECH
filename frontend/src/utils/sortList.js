/**
 * utils/sortList.js — Ordenar listas y opciones de filtros (revisión del proyecto, #206).
 *
 * ¿Qué? Funciones puras para ordenar alfabéticamente (A → Z / Z → A) o por fecha
 *       (más recientes / más antiguos), sin modificar la lista original.
 * ¿Para qué? Que todas las listas y todos los selectores de filtro ordenen igual:
 *       en español, sin distinguir mayúsculas ni tildes ("ángel" va junto a "Andrés").
 * ¿Impacto? Las páginas ordenan ANTES de paginar: el orden vale para todos los
 *       registros cargados, no solo para los 10 de la página actual.
 */

export const SORT_MODES = Object.freeze({
  AZ: 'az',
  ZA: 'za',
  NEWEST: 'newest',
  OLDEST: 'oldest',
});

// Comparador en español: "a" y "A" y "á" se consideran la misma letra; los números
// dentro del texto se comparan como números ("Casetón 2" antes que "Casetón 10").
const collator = new Intl.Collator('es', { sensitivity: 'base', numeric: true });

export function compareText(a, b) {
  return collator.compare(String(a ?? ''), String(b ?? ''));
}

function toTime(value) {
  const time = new Date(value ?? 0).getTime();
  return Number.isNaN(time) ? 0 : time;
}

/**
 * Devuelve una copia ordenada de `items`.
 * @param {Array} items
 * @param {string} mode  - uno de SORT_MODES
 * @param {{ getText?: (item) => string, getDate?: (item) => string|Date }} accessors
 *   getText: el texto por el que se ordena alfabéticamente (ej. (m) => m.nombre)
 *   getDate: la fecha por la que se ordena por tiempo (ej. (o) => o.created_at)
 */
export function sortList(items, mode, { getText = (x) => x, getDate } = {}) {
  const copy = [...(items || [])];
  switch (mode) {
    case SORT_MODES.AZ:
      return copy.sort((a, b) => compareText(getText(a), getText(b)));
    case SORT_MODES.ZA:
      return copy.sort((a, b) => compareText(getText(b), getText(a)));
    case SORT_MODES.NEWEST:
      return getDate ? copy.sort((a, b) => toTime(getDate(b)) - toTime(getDate(a))) : copy;
    case SORT_MODES.OLDEST:
      return getDate ? copy.sort((a, b) => toTime(getDate(a)) - toTime(getDate(b))) : copy;
    default:
      return copy;
  }
}

/**
 * Atajo para las <option> de un <select>: siempre A → Z.
 * Ej.: sortOptions(materials, (m) => m.nombre).map((m) => <option ...>)
 */
export function sortOptions(items, getText = (x) => x) {
  return sortList(items, SORT_MODES.AZ, { getText });
}
