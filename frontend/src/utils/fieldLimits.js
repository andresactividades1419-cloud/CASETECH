/**
 * utils/fieldLimits.js — Límite máximo de cada campo de los formularios.
 *
 * ¿Qué? Un solo lugar con el máximo de caracteres (texto) y el valor máximo (números)
 *       que acepta cada campo. Los números salen del tamaño de la columna en la base
 *       de datos y del max_length de los schemas de Pydantic del backend.
 * ¿Para qué? Que la persona no pueda escribir más de lo que el backend acepta: si un
 *       texto pasa del límite, el backend responde 422 (o 500 si llegara a la BD) y el
 *       formulario no se guarda (pasó con el motivo del Ajuste Manual, issue #194).
 * ¿Impacto? Si cambia una columna o un schema del backend, se cambia aquí y todos los
 *       formularios quedan alineados.
 *
 * Uso en un campo de texto:   <input maxLength={TEXT_LIMITS.material.nombre} ... />
 * Uso en un campo numérico:   <input type="number" max={NUMBER_LIMITS.stock} ... />
 * (El navegador ignora maxLength en type="number": ahí se usa max.)
 */

// Texto: máximo de caracteres por campo (igual al backend).
export const TEXT_LIMITS = Object.freeze({
  material: Object.freeze({ nombre: 255, unidad_medida: 30 }),
  provider: Object.freeze({
    nit: 20,
    nombre_empresa: 255,
    contacto_nombre: 255,
    contacto_telefono: 20,
    contacto_email: 254,
    direccion: 1000,
  }),
  order: Object.freeze({ cliente: 255, observaciones: 1000 }),
  productType: Object.freeze({ nombre: 255, descripcion: 1000 }),
  purchase: Object.freeze({ observaciones: 500 }),
  adjustment: Object.freeze({ motivo: 500, observaciones: 500 }),
  user: Object.freeze({ nombre_completo: 255, email: 254, password: 128 }),
  // Cajas de búsqueda de las listas (no se guardan; solo evitan textos absurdos).
  search: 100,
});

// Mínimos de texto que el backend exige (para el contador y la validación).
export const TEXT_MINIMUMS = Object.freeze({
  adjustment: Object.freeze({ motivo: 10 }),
  order: Object.freeze({ cliente: 3 }),
});

// Números: valor máximo que cabe en la columna de la base de datos.
export const NUMBER_LIMITS = Object.freeze({
  // NUMERIC(12,3): stock, cantidades de compra y de ajuste.
  stock: 999999999.999,
  // INTEGER de PostgreSQL: cantidad de casetones de un pedido.
  orderQuantity: 2147483647,
  // NUMERIC(12,2): precio unitario de una compra.
  price: 9999999999.99,
  // NUMERIC(10,4): cantidad de material por cada casetón en una receta.
  recipeQuantity: 999999.9999,
});

/**
 * ¿Qué? Devuelve cuántos caracteres quedan antes del límite (nunca negativo).
 * ¿Para qué? Mostrar el contador "N / máximo" debajo de los campos largos.
 */
export function remainingChars(text, max) {
  const length = String(text ?? '').length;
  return Math.max(0, max - length);
}
