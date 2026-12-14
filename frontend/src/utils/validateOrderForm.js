/**
 * utils/validateOrderForm.js — Reglas de validación del formulario "Nuevo Pedido".
 *
 * ¿Qué? Revisa los campos del pedido y devuelve un objeto { campo: mensaje }.
 * ¿Para qué? Sacar la regla del componente OrderModal para probarla como unidad.
 * ¿Impacto? Si falla, se podrían crear pedidos con cantidad 0 o con fecha pasada.
 *
 * @param {object} form  Valores del formulario (cliente, tipo_caseton_id, cantidad,
 *                       fecha_entrega_estimada) tal como los guarda el componente.
 * @param {string} today Fecha de hoy en formato 'AAAA-MM-DD'. Se recibe por
 *                       parámetro para que los tests no dependan del reloj real.
 * @returns {object} Errores por campo. Vacío si el formulario es válido.
 */
import { NUMBER_LIMITS, TEXT_LIMITS } from './fieldLimits';

// ¿Qué? Máximo de las observaciones en CARACTERES, el mismo del backend (max_length=1000).
// ¿Para qué? Antes se contaban 200 PALABRAS: unas observaciones de 150 palabras (~1.100
//            caracteres) se veían bien aquí y el backend las rechazaba con 422 (#194, #209).
export const MAX_OBSERVACIONES_CHARS = TEXT_LIMITS.order.observaciones;

// countWords se conserva porque es una utilidad que otros archivos pueden usar.
export function countWords(text) {
  const trimmed = (text || '').trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function validateOrderForm(form, today) {
  const errs = {};
  if (!form.cliente.trim() || form.cliente.trim().length < 3) {
    errs.cliente = 'El nombre del cliente debe tener al menos 3 caracteres.';
  } else if (form.cliente.trim().length > TEXT_LIMITS.order.cliente) {
    errs.cliente = `El nombre del cliente no puede superar los ${TEXT_LIMITS.order.cliente} caracteres.`;
  }
  if (!form.tipo_caseton_id) {
    errs.tipo_caseton_id = 'Seleccione un tipo de casetón.';
  }
  const qty = parseInt(form.cantidad, 10);
  if (!form.cantidad || isNaN(qty) || qty < 1) {
    errs.cantidad = 'La cantidad debe ser un número entero mayor a 0.';
  } else if (qty > NUMBER_LIMITS.orderQuantity) {
    // Más que esto no cabe en la columna INTEGER y daba 500 en PostgreSQL (hallazgo S6).
    errs.cantidad = 'La cantidad es demasiado grande.';
  }
  if (!form.fecha_entrega_estimada) {
    errs.fecha_entrega_estimada = 'Ingrese la fecha estimada de entrega.';
  } else if (form.fecha_entrega_estimada < today) {
    errs.fecha_entrega_estimada = 'La fecha de entrega no puede ser pasada.';
  }
  if ((form.observaciones || '').trim().length > MAX_OBSERVACIONES_CHARS) {
    errs.observaciones = `Las observaciones no pueden superar los ${MAX_OBSERVACIONES_CHARS} caracteres.`;
  }
  return errs;
}

export default validateOrderForm;
