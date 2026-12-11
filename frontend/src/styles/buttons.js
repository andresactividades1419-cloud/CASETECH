/**
 * styles/buttons.js — Paleta única para botones de acción primaria.
 *
 * Antes había 3+ tonos de azul distintos repartidos entre los modales
 * (#2563eb, #0284c7, #0369a1). Este archivo centraliza el color para que
 * "Guardar", "Registrar", "Agregar", "Confirmar", etc. se vean siempre
 * iguales en todo el sistema, y para que el estado deshabilitado
 * (formulario incompleto o guardando) también sea consistente.
 */

export const PRIMARY_COLOR = '#2563eb';
export const PRIMARY_HOVER = '#1d4ed8';
export const DISABLED_BG = '#334155';
export const DISABLED_TEXT = '#64748b';

/**
 * Estilo del botón primario de un formulario (submit/agregar/confirmar).
 * @param {boolean} enabled - true si el formulario es válido y no está guardando.
 * @param {boolean} busy - true mientras se está enviando (muestra cursor "wait").
 */
export function primaryButtonStyle(enabled, busy = false) {
  return {
    padding: '0.65rem 1.5rem',
    backgroundColor: !enabled ? DISABLED_BG : busy ? PRIMARY_HOVER : PRIMARY_COLOR,
    color: !enabled ? DISABLED_TEXT : '#ffffff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '0.9rem',
    fontWeight: '700',
    cursor: !enabled ? 'not-allowed' : busy ? 'wait' : 'pointer',
    opacity: !enabled ? 0.7 : 1,
    transition: 'background-color 0.15s ease, opacity 0.15s ease',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    boxShadow: enabled && !busy ? '0 4px 12px rgba(37, 99, 235, 0.35)' : 'none',
  };
}

/** Estilo del botón "+ Nuevo X" / abrir modal — mismo color, siempre habilitado. */
export const openModalButtonStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.5rem',
  padding: '0.75rem 1.25rem',
  backgroundColor: PRIMARY_COLOR,
  color: '#ffffff',
  border: 'none',
  borderRadius: '10px',
  fontWeight: '700',
  fontSize: '0.9rem',
  cursor: 'pointer',
  boxShadow: '0 4px 14px rgba(37, 99, 235, 0.4)',
  transition: 'background-color 0.15s ease',
};


/**
 * ¿Qué? Colores con SIGNIFICADO para los botones de acción (revisión del proyecto, #206).
 * ¿Para qué? La misma acción se ve igual en todas las pantallas: si "Aprobar" un ajuste
 *            es verde, "Completar" un pedido también. Antes cada archivo escribía su
 *            propio verde, rojo o celeste.
 * ¿Impacto? Las pantallas importan estos estilos en vez de escribir colores a mano.
 *
 * Qué variante usar:
 *   primary → guardar, registrar, crear, abrir un formulario        (azul)
 *   success → aprobar, confirmar, completar, iniciar producción     (verde)
 *   danger  → rechazar, desactivar, eliminar, cancelar un pedido    (rojo)
 *   warning → ajustar stock, acciones que piden cuidado              (ámbar)
 *   neutral → editar, ver detalle, cerrar, volver                    (gris)
 */
export const ACTION_COLORS = Object.freeze({
  primary: Object.freeze({ solid: PRIMARY_COLOR, hover: PRIMARY_HOVER, text: '#93c5fd', soft: 'rgba(37, 99, 235, 0.12)', softHover: 'rgba(37, 99, 235, 0.25)' }),
  success: Object.freeze({ solid: '#16a34a', hover: '#15803d', text: '#4ade80', soft: 'rgba(34, 197, 94, 0.12)', softHover: 'rgba(34, 197, 94, 0.25)' }),
  danger: Object.freeze({ solid: '#dc2626', hover: '#b91c1c', text: '#f87171', soft: 'rgba(239, 68, 68, 0.12)', softHover: 'rgba(239, 68, 68, 0.25)' }),
  warning: Object.freeze({ solid: '#d97706', hover: '#b45309', text: '#fbbf24', soft: 'rgba(245, 158, 11, 0.12)', softHover: 'rgba(245, 158, 11, 0.25)' }),
  neutral: Object.freeze({ solid: '#334155', hover: '#475569', text: '#cbd5e1', soft: 'rgba(148, 163, 184, 0.12)', softHover: 'rgba(148, 163, 184, 0.25)' }),
});

function colorsOf(variant) {
  return ACTION_COLORS[variant] || ACTION_COLORS.primary;
}

/**
 * Botón sólido (el botón principal de un formulario o de un modal de confirmación).
 * @param {'primary'|'success'|'danger'|'warning'|'neutral'} variant
 * @param {{ enabled?: boolean, busy?: boolean }} options
 */
export function actionButtonStyle(variant, { enabled = true, busy = false } = {}) {
  const c = colorsOf(variant);
  return {
    padding: '0.65rem 1.5rem',
    backgroundColor: !enabled ? DISABLED_BG : busy ? c.hover : c.solid,
    color: !enabled ? DISABLED_TEXT : '#ffffff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '0.9rem',
    fontWeight: '700',
    cursor: !enabled ? 'not-allowed' : busy ? 'wait' : 'pointer',
    opacity: !enabled ? 0.7 : 1,
    transition: 'background-color 0.15s ease, opacity 0.15s ease',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
  };
}

/**
 * Botón suave (fondo translúcido y texto de color): acciones dentro de una tarjeta o fila,
 * por ejemplo "Iniciar Producción" o "Completar" en Pedidos.
 */
export function softButtonStyle(variant, { enabled = true } = {}) {
  const c = colorsOf(variant);
  return {
    padding: '0.45rem 0.9rem',
    backgroundColor: enabled ? c.soft : 'transparent',
    color: enabled ? c.text : DISABLED_TEXT,
    border: `1px solid ${enabled ? c.text : DISABLED_BG}`,
    borderRadius: '8px',
    fontSize: '0.8rem',
    fontWeight: '600',
    cursor: enabled ? 'pointer' : 'not-allowed',
    opacity: enabled ? 1 : 0.6,
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    transition: 'background-color 0.15s ease',
  };
}
