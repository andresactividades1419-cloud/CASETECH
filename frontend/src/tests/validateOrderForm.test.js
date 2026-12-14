import { describe, expect, it } from 'vitest';
import { countWords, validateOrderForm } from '../utils/validateOrderForm';

// Fecha fija: los tests no dependen del día en que se corran (FIRST: Repeatable).
const HOY = '2026-11-20';

// Un pedido válido; cada test cambia solo el campo que quiere probar.
const pedidoValido = {
  cliente: 'Constructora Andina',
  tipo_caseton_id: '1',
  cantidad: '10',
  fecha_entrega_estimada: '2026-11-25',
};

describe('validateOrderForm', () => {
  it('no devuelve errores cuando todos los campos son válidos', () => {
    // Arrange
    const form = { ...pedidoValido };

    // Act
    const errores = validateOrderForm(form, HOY);

    // Assert
    expect(errores).toEqual({});
  });

  it.each([
    ['', true],
    ['   ', true], // solo espacios
    ['Ab', true], // 2 caracteres: justo debajo del límite
    [' Ab ', true], // 2 caracteres con espacios alrededor
    ['Abc', false], // 3 caracteres: el límite exacto es válido
  ])('cliente "%s" → ¿error? %s', (cliente, hayError) => {
    // Act
    const errores = validateOrderForm({ ...pedidoValido, cliente }, HOY);

    // Assert
    expect('cliente' in errores).toBe(hayError);
  });

  it.each([
    ['', true],
    ['abc', true], // no es un número
    ['-1', true],
    ['0', true], // límite: 0 no es válido
    ['1', false], // límite: 1 es el mínimo válido
    ['500', false],
  ])('cantidad "%s" → ¿error? %s', (cantidad, hayError) => {
    // Act
    const errores = validateOrderForm({ ...pedidoValido, cantidad }, HOY);

    // Assert
    expect('cantidad' in errores).toBe(hayError);
  });

  it.each([
    ['', 'Ingrese la fecha estimada de entrega.'],
    ['2026-11-19', 'La fecha de entrega no puede ser pasada.'], // ayer
    ['2026-11-20', undefined], // límite: hoy es válido
    ['2026-11-21', undefined], // mañana
  ])('fecha de entrega "%s" → %s', (fecha, mensaje) => {
    // Act
    const errores = validateOrderForm(
      { ...pedidoValido, fecha_entrega_estimada: fecha },
      HOY,
    );

    // Assert
    expect(errores.fecha_entrega_estimada).toBe(mensaje);
  });

  it('exige seleccionar un tipo de casetón', () => {
    // Act
    const errores = validateOrderForm({ ...pedidoValido, tipo_caseton_id: '' }, HOY);

    // Assert
    expect(errores.tipo_caseton_id).toBe('Seleccione un tipo de casetón.');
  });

  // Revisión del proyecto (#209): el límite es de 1000 CARACTERES, igual que el backend.
  // Antes eran 200 palabras y 150 palabras (~1.100 caracteres) pasaban aquí pero daban 422.
  it.each([
    [0, false], // opcional (vacío)
    [1000, false], // límite exacto: 1000 caracteres es válido
    [1001, true], // 1001 caracteres supera el límite
  ])('observaciones con %i caracteres → ¿error? %s', (cantidadCaracteres, hayError) => {
    // Arrange
    const observaciones = 'x'.repeat(cantidadCaracteres);

    // Act
    const errores = validateOrderForm({ ...pedidoValido, observaciones }, HOY);

    // Assert
    expect('observaciones' in errores).toBe(hayError);
  });

  it('150 palabras de más de 1000 caracteres ya no pasan (antes sí, y el backend daba 422)', () => {
    const observaciones = Array.from({ length: 150 }, () => 'materiales').join(' ');
    expect(observaciones.length).toBeGreaterThan(1000);

    expect(validateOrderForm({ ...pedidoValido, observaciones }, HOY).observaciones)
      .toBe('Las observaciones no pueden superar los 1000 caracteres.');
  });

  it.each([
    ['2147483647', false], // el INTEGER más grande de PostgreSQL
    ['2147483648', true], // uno más ya no cabe (daba 500)
  ])('cantidad %s → ¿error? %s', (cantidad, hayError) => {
    expect('cantidad' in validateOrderForm({ ...pedidoValido, cantidad }, HOY)).toBe(hayError);
  });

  it('rechaza un cliente de más de 255 caracteres', () => {
    expect(validateOrderForm({ ...pedidoValido, cliente: 'a'.repeat(256) }, HOY).cliente)
      .toBe('El nombre del cliente no puede superar los 255 caracteres.');
  });

  it('countWords sigue contando palabras', () => {
    expect(countWords('  dos   palabras ')).toBe(2);
    expect(countWords('')).toBe(0);
  });
});
