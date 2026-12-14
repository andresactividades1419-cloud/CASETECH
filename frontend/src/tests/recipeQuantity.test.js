import { describe, expect, it } from 'vitest';
import { isValidRecipeQuantity } from '../utils/recipeQuantity';

describe('isValidRecipeQuantity', () => {
  it('acepta enteros positivos dentro del rango', () => {
    expect(isValidRecipeQuantity('1')).toBe(true);
    expect(isValidRecipeQuantity(25)).toBe(true);
  });

  it('acepta hasta 4 decimales', () => {
    expect(isValidRecipeQuantity('2.1')).toBe(true);
    expect(isValidRecipeQuantity('2.12')).toBe(true);
    expect(isValidRecipeQuantity('2.123')).toBe(true);
    expect(isValidRecipeQuantity('2.1234')).toBe(true);
  });

  it('acepta el límite máximo 999999.9999', () => {
    expect(isValidRecipeQuantity('999999.9999')).toBe(true);
  });

  it('rechaza 5 o más decimales (NUMERIC(10,4))', () => {
    expect(isValidRecipeQuantity('2.12345')).toBe(false);
  });

  it('rechaza cero y valores negativos', () => {
    expect(isValidRecipeQuantity('0')).toBe(false);
    expect(isValidRecipeQuantity('0.0000')).toBe(false);
    expect(isValidRecipeQuantity('-1.5')).toBe(false);
  });

  it('rechaza valores que superan 999999.9999', () => {
    expect(isValidRecipeQuantity('1000000')).toBe(false);
    expect(isValidRecipeQuantity('999999.99991')).toBe(false);
  });

  it('rechaza vacío, null y undefined', () => {
    expect(isValidRecipeQuantity('')).toBe(false);
    expect(isValidRecipeQuantity('   ')).toBe(false);
    expect(isValidRecipeQuantity(null)).toBe(false);
    expect(isValidRecipeQuantity(undefined)).toBe(false);
  });

  it('rechaza texto no numérico', () => {
    expect(isValidRecipeQuantity('abc')).toBe(false);
  });

  it('rechaza múltiples puntos decimales', () => {
    expect(isValidRecipeQuantity('1.2.3')).toBe(false);
  });

  it('acepta valores con espacios alrededor', () => {
    expect(isValidRecipeQuantity('  3.5  ')).toBe(true);
  });
});
