/**
 * Tests de utils/fieldLimits.js y de los colores con significado de styles/buttons.js (#206).
 * ¿Qué? Que los límites coincidan con el backend y que cada acción tenga un color fijo.
 * ¿Para qué? Si alguien cambia un límite o un color por error, el test lo avisa.
 */
import { describe, expect, it } from 'vitest';
import { NUMBER_LIMITS, TEXT_LIMITS, TEXT_MINIMUMS, remainingChars } from '../utils/fieldLimits';
import {
  ACTION_COLORS,
  DISABLED_BG,
  actionButtonStyle,
  softButtonStyle,
} from '../styles/buttons';

describe('fieldLimits', () => {
  it('usa los mismos máximos que el backend en los campos que fallaban (#194)', () => {
    expect(TEXT_LIMITS.adjustment.motivo).toBe(500);
    expect(TEXT_LIMITS.order.observaciones).toBe(1000);
    expect(TEXT_MINIMUMS.adjustment.motivo).toBe(10);
  });

  it('no se puede modificar por accidente', () => {
    expect(Object.isFrozen(TEXT_LIMITS)).toBe(true);
    expect(Object.isFrozen(TEXT_LIMITS.material)).toBe(true);
    expect(Object.isFrozen(NUMBER_LIMITS)).toBe(true);
  });

  it('remainingChars cuenta lo que falta y nunca da negativo', () => {
    expect(remainingChars('hola', 10)).toBe(6);
    expect(remainingChars('', 5)).toBe(5);
    expect(remainingChars(null, 5)).toBe(5);
    expect(remainingChars('demasiado largo', 3)).toBe(0);
  });
});

describe('colores de las acciones', () => {
  it('aprobar es verde y rechazar es rojo en todas las pantallas', () => {
    expect(ACTION_COLORS.success.solid).toBe('#16a34a');
    expect(ACTION_COLORS.danger.solid).toBe('#dc2626');
  });

  it('el botón sólido usa el color de su variante y se apaga deshabilitado', () => {
    expect(actionButtonStyle('success').backgroundColor).toBe(ACTION_COLORS.success.solid);
    expect(actionButtonStyle('success', { busy: true }).backgroundColor).toBe(ACTION_COLORS.success.hover);
    const apagado = actionButtonStyle('danger', { enabled: false });
    expect(apagado.backgroundColor).toBe(DISABLED_BG);
    expect(apagado.cursor).toBe('not-allowed');
  });

  it('una variante desconocida usa el azul principal', () => {
    expect(actionButtonStyle('inventada').backgroundColor).toBe(ACTION_COLORS.primary.solid);
  });

  it('el botón suave usa el fondo translúcido y el texto de su variante', () => {
    const estilo = softButtonStyle('warning');
    expect(estilo.backgroundColor).toBe(ACTION_COLORS.warning.soft);
    expect(estilo.color).toBe(ACTION_COLORS.warning.text);
    expect(softButtonStyle('warning', { enabled: false }).cursor).toBe('not-allowed');
  });
});
