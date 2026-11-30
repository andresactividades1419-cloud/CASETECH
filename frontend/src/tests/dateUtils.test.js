/**
 * tests/dateUtils.test.js — Pruebas unitarias de manejo de fechas locales (#118).
 *
 * Verifica:
 * - Formateo de fechas sin hora ('YYYY-MM-DD') en 'DD/MM/YYYY' sin retroceder un día por UTC.
 * - Obtención de la fecha local actual ('YYYY-MM-DD') en horarios nocturnos (ej. 22:00 local /
 *   03:00 UTC del día siguiente) usando vi.useFakeTimers() y vi.setSystemTime().
 * - Manejo seguro de casos borde (null, undefined, vacíos, fechas inválidas y timestamps ISO).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatLocalDate, getLocalToday } from '../utils/dateUtils';

describe('dateUtils — getLocalToday (#118)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('mantiene la fecha del día local en horario nocturno (22:00 local) sin saltar al día siguiente', () => {
    // Arrange: 15 de diciembre de 2026 a las 22:00:00 en la zona horaria local del entorno
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 15, 22, 0, 0));

    // Act
    const resultado = getLocalToday();

    // Assert
    expect(resultado).toBe('2026-12-15');
  });

  it('no usa UTC cuando el reloj UTC ya cruzó a las 03:00Z del día siguiente (22:00 UTC-5)', () => {
    // Arrange: instante 2026-12-16T03:00:00Z visto desde un reloj en UTC-5 (2026-12-15 22:00)
    const relojUtcMenosCinco = {
      getFullYear: () => 2026,
      getMonth: () => 11, // diciembre (0-indexado)
      getDate: () => 15,
      toISOString: () => '2026-12-16T03:00:00.000Z',
    };

    // Act
    const resultado = getLocalToday(relojUtcMenosCinco);

    // Assert: toISOString() daría '2026-12-16', pero getLocalToday conserva '2026-12-15'
    expect(resultado).toBe('2026-12-15');
  });

  it('rellena con cero a la izquierda meses y días de un solo dígito', () => {
    // Arrange: 5 de enero de 2026 a las 23:59:59 hora local
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 5, 23, 59, 59));

    // Act / Assert
    expect(getLocalToday()).toBe('2026-01-05');
  });
});

describe('dateUtils — formatLocalDate (#118)', () => {
  it.each([
    ['2026-12-15', '15/12/2026'],
    ['2026-01-01', '01/01/2026'], // borde de inicio de año (en UTC-5 antes salía 31/12/2025)
    ['2028-02-29', '29/02/2028'], // año bisiesto válido
    ['  2099-12-31  ', '31/12/2099'], // espacios alrededor
  ])('formatea "%s" como "%s" sin retroceder un día por offset UTC', (entrada, esperado) => {
    expect(formatLocalDate(entrada)).toBe(esperado);
  });

  it('formatea instancias Date y timestamps ISO completos válidos', () => {
    expect(formatLocalDate(new Date(2026, 10, 20, 14, 30))).toBe('20/11/2026');
    expect(formatLocalDate('2026-11-20T10:00:00')).toBe('20/11/2026');
  });

  it.each([
    [null],
    [undefined],
    [''],
    ['   '],
    ['fecha-invalida'],
    ['2026-02-31'], // fecha inexistente en el calendario
    ['2027-02-29'], // 2027 no es bisiesto
    [new Date('invalid')],
    [12345],
  ])('devuelve el respaldo por defecto ("—") ante caso borde: %o', (entrada) => {
    expect(formatLocalDate(entrada)).toBe('—');
  });

  it('permite personalizar el texto de respaldo cuando el valor es vacío', () => {
    expect(formatLocalDate(null, 'Sin fecha')).toBe('Sin fecha');
  });
});
