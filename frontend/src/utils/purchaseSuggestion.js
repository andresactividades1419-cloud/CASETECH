/**
 * utils/purchaseSuggestion.js — Cantidad sugerida para comprar lo que falta (revisión, #209).
 *
 * ¿Qué? A partir de la previsualización de la receta de un pedido, arma las líneas de una
 *       compra con los materiales que tienen déficit y una cantidad sugerida:
 *         (lo que falta para producir + stock mínimo del material) × 1,10, redondeado hacia arriba.
 * ¿Para qué? Que el administrador, desde "Iniciar Producción", pueda comprar lo que falta
 *       sin escribir cada material: después de la compra queda con lo del pedido y además
 *       con su stock mínimo, más un 10 % de margen. La cantidad se puede cambiar antes de comprar.
 * ¿Impacto? Si la fórmula cambia (por ejemplo otro margen), se cambia solo aquí.
 */
import { NUMBER_LIMITS } from './fieldLimits';

export const SUGGESTION_MARGIN = 0.10;

/**
 * Cantidad sugerida para un material con déficit.
 * Ej.: faltan 30 kg y el stock mínimo es 50 kg → (30 + 50) × 1,10 = 88 kg.
 */
export function suggestedQuantity(deficit, stockMinimo = 0) {
  const falta = Math.max(0, Number(deficit) || 0);
  if (falta === 0) return 0;
  const minimo = Math.max(0, Number(stockMinimo) || 0);
  // toFixed(3) primero: (30 + 50) * 1.1 da 88.00000000000001 en JavaScript y sin esto
  // Math.ceil lo subiría a 89.
  const conMargen = Number(((falta + minimo) * (1 + SUGGESTION_MARGIN)).toFixed(3));
  return Math.min(Math.ceil(conMargen), Math.floor(NUMBER_LIMITS.stock));
}

/**
 * Líneas para el formulario de compra: solo los materiales con déficit, A → Z.
 * @param {Array} materiales  - preview.materiales de GET /orders/{id}/recipe-preview
 * @returns {Array<{material_id, material_nombre, unidad_medida, cantidad}>}
 */
export function buildMissingPurchaseItems(materiales) {
  return (materiales || [])
    .filter((m) => Number(m.deficit) > 0)
    .map((m) => ({
      material_id: m.material_id,
      material_nombre: m.material_nombre,
      unidad_medida: m.unidad_medida,
      cantidad: suggestedQuantity(m.deficit, m.stock_minimo),
    }))
    .sort((a, b) => a.material_nombre.localeCompare(b.material_nombre, 'es', { sensitivity: 'base' }));
}
