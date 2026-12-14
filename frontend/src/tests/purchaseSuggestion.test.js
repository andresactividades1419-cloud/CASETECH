/**
 * Tests de utils/purchaseSuggestion.js (revisión, #209).
 * ¿Qué? La cantidad sugerida para comprar = (lo que falta + stock mínimo) × 1,10, hacia arriba.
 * ¿Para qué? Es lo que el administrador ve cargado al tocar "Comprar materiales faltantes".
 */
import { describe, expect, it } from 'vitest';
import { buildMissingPurchaseItems, suggestedQuantity } from '../utils/purchaseSuggestion';

describe('suggestedQuantity', () => {
  it('suma lo que falta y el stock mínimo, y agrega 10 %', () => {
    // (30 + 50) × 1,10 = 88 exacto. En JavaScript da 88.00000000000001: no debe subir a 89.
    expect(suggestedQuantity(30, 50)).toBe(88);
  });

  it('redondea hacia arriba', () => {
    expect(suggestedQuantity(2.5, 0)).toBe(3); // 2,75 → 3
    expect(suggestedQuantity(10, 1)).toBe(13); // 12,1 → 13
  });

  it('sin déficit no sugiere comprar nada', () => {
    expect(suggestedQuantity(0, 50)).toBe(0);
    expect(suggestedQuantity(-5, 50)).toBe(0);
  });

  it('acepta números en texto y un stock mínimo vacío', () => {
    expect(suggestedQuantity('10', undefined)).toBe(11);
  });

  it('nunca pasa del máximo que cabe en la base de datos', () => {
    expect(suggestedQuantity(999999999, 999999999)).toBe(999999999);
  });
});

describe('buildMissingPurchaseItems', () => {
  it('devuelve solo los materiales con déficit, en orden alfabético', () => {
    const materiales = [
      { material_id: 3, material_nombre: 'Varilla', unidad_medida: 'm', deficit: 4, stock_minimo: 6 },
      { material_id: 1, material_nombre: 'Cemento', unidad_medida: 'kg', deficit: 0, stock_minimo: 10 },
      { material_id: 2, material_nombre: 'arena', unidad_medida: 'm3', deficit: 1, stock_minimo: 1 },
    ];

    expect(buildMissingPurchaseItems(materiales)).toEqual([
      { material_id: 2, material_nombre: 'arena', unidad_medida: 'm3', cantidad: 3 },
      { material_id: 3, material_nombre: 'Varilla', unidad_medida: 'm', cantidad: 11 },
    ]);
  });

  it('acepta una lista vacía o indefinida', () => {
    expect(buildMissingPurchaseItems(undefined)).toEqual([]);
  });
});
