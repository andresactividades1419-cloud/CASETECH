/**
 * utils/dateUtils.js — Utilidades de fechas en zona horaria local (#118).
 *
 * ¿Qué? Obtiene la fecha local actual ('YYYY-MM-DD') y formatea fechas sin hora
 *       ('YYYY-MM-DD') o timestamps ISO sin desplazamiento por UTC.
 * ¿Para qué? Evitar dos errores clásicos de zona horaria (ej. Colombia UTC-5):
 *   1. `new Date('2026-12-15')` se interpreta como medianoche UTC y al mostrarse
 *      en UTC-5 retrocede al día anterior ('14/12/2026').
 *   2. `new Date().toISOString().split('T')[0]` usa UTC y después de las 19:00
 *      hora local devuelve la fecha de mañana en los formularios y reportes.
 */

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

const ES_CO_DATE_OPTIONS = {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
};

/**
 * Devuelve la fecha actual en hora local con formato 'YYYY-MM-DD'.
 *
 * @param {Date} [now=new Date()] Instancia de fecha a evaluar (permite inyección en tests).
 * @returns {string} Fecha local en formato 'YYYY-MM-DD'.
 */
export function getLocalToday(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formatea una cadena 'YYYY-MM-DD' (o un timestamp ISO / Date) en formato 'DD/MM/YYYY'
 * respetando la fecha calendario local sin retroceder un día por offset UTC.
 *
 * @param {string | Date | null | undefined} dateValue Valor de fecha a formatear.
 * @param {string} [fallback='—'] Texto de respaldo cuando el valor es vacío o inválido.
 * @returns {string} Fecha formateada ('DD/MM/YYYY') o `fallback`.
 */
export function formatLocalDate(dateValue, fallback = '—') {
  if (dateValue === null || dateValue === undefined) return fallback;

  if (dateValue instanceof Date) {
    if (Number.isNaN(dateValue.getTime())) return fallback;
    return dateValue.toLocaleDateString('es-CO', ES_CO_DATE_OPTIONS);
  }

  if (typeof dateValue !== 'string') return fallback;

  const trimmed = dateValue.trim();
  if (!trimmed) return fallback;

  const match = DATE_ONLY_REGEX.exec(trimmed);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const localDate = new Date(year, month - 1, day);

    if (
      localDate.getFullYear() !== year ||
      localDate.getMonth() !== month - 1 ||
      localDate.getDate() !== day
    ) {
      return fallback;
    }

    return localDate.toLocaleDateString('es-CO', ES_CO_DATE_OPTIONS);
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return fallback;

  return parsed.toLocaleDateString('es-CO', ES_CO_DATE_OPTIONS);
}

export default {
  getLocalToday,
  formatLocalDate,
};
