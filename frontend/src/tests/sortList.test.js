/**
 * Tests de utils/sortList.js (revisión, #206).
 * ¿Qué? Orden alfabético en español y orden por fecha, sin tocar la lista original.
 * ¿Para qué? Es la regla que usan todas las listas y filtros.
 */
import { describe, expect, it } from 'vitest';
import { SORT_MODES, compareText, sortList, sortOptions } from '../utils/sortList';

const materiales = [
  { nombre: 'Malla', created_at: '2026-01-02' },
  { nombre: 'acero', created_at: '2026-03-01' },
  { nombre: 'Ángulo', created_at: '2026-02-15' },
  { nombre: 'Cemento', created_at: '2026-01-20' },
];
const nombres = (lista) => lista.map((m) => m.nombre);

describe('sortList', () => {
  it('ordena A → Z sin distinguir mayúsculas ni tildes', () => {
    const ordenada = sortList(materiales, SORT_MODES.AZ, { getText: (m) => m.nombre });
    expect(nombres(ordenada)).toEqual(['acero', 'Ángulo', 'Cemento', 'Malla']);
  });

  it('ordena Z → A', () => {
    const ordenada = sortList(materiales, SORT_MODES.ZA, { getText: (m) => m.nombre });
    expect(nombres(ordenada)).toEqual(['Malla', 'Cemento', 'Ángulo', 'acero']);
  });

  it('ordena por fecha: más recientes y más antiguos', () => {
    const getDate = (m) => m.created_at;
    expect(nombres(sortList(materiales, SORT_MODES.NEWEST, { getDate })))
      .toEqual(['acero', 'Ángulo', 'Cemento', 'Malla']);
    expect(nombres(sortList(materiales, SORT_MODES.OLDEST, { getDate })))
      .toEqual(['Malla', 'Cemento', 'Ángulo', 'acero']);
  });

  it('sin función de fecha, el orden por fecha deja la lista como estaba', () => {
    expect(nombres(sortList(materiales, SORT_MODES.NEWEST))).toEqual(nombres(materiales));
  });

  it('con un modo desconocido devuelve una copia en el mismo orden', () => {
    const copia = sortList(materiales, 'otro');
    expect(copia).toEqual(materiales);
    expect(copia).not.toBe(materiales);
  });

  it('no modifica la lista original', () => {
    const antes = nombres(materiales);
    sortList(materiales, SORT_MODES.AZ, { getText: (m) => m.nombre });
    expect(nombres(materiales)).toEqual(antes);
  });

  it('acepta una lista vacía o indefinida', () => {
    expect(sortList(undefined, SORT_MODES.AZ)).toEqual([]);
    expect(sortList([], SORT_MODES.ZA)).toEqual([]);
  });

  it('trata una fecha inválida como la más antigua', () => {
    const lista = [{ n: 'b', f: 'no es fecha' }, { n: 'a', f: '2026-01-01' }];
    expect(sortList(lista, SORT_MODES.NEWEST, { getDate: (x) => x.f }).map((x) => x.n))
      .toEqual(['a', 'b']);
  });
});

describe('compareText y sortOptions', () => {
  it('compara los números dentro del texto como números', () => {
    expect(compareText('Casetón 2', 'Casetón 10')).toBeLessThan(0);
  });

  it('trata null como texto vacío', () => {
    expect(compareText(null, 'a')).toBeLessThan(0);
  });

  it('sortOptions ordena siempre A → Z', () => {
    expect(sortOptions(['Zinc', 'arena', 'Cemento'])).toEqual(['arena', 'Cemento', 'Zinc']);
  });
});
