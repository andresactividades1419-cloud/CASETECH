import { NUMBER_LIMITS } from './fieldLimits';

export const RECIPE_MAX_DECIMALS = 4;

/**
 * Valida la cantidad por unidad de una línea de receta BOM (`NUMERIC(10,4)`):
 * mayor que 0, hasta `999999.9999` y con máximo 4 decimales.
 */
export function isValidRecipeQuantity(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return false;

  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0 || num > NUMBER_LIMITS.recipeQuantity) {
    return false;
  }

  const parts = raw.split('.');
  if (parts.length > 2) return false;

  const decimals = parts[1] ? parts[1].length : 0;
  return decimals <= RECIPE_MAX_DECIMALS;
}
