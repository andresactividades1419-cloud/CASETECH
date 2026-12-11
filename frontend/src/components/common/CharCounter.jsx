/**
 * components/common/CharCounter.jsx — Contador "N / máximo caracteres" (revisión, #206).
 *
 * ¿Qué? Muestra cuántos caracteres lleva un campo largo y su máximo; se pone rojo al llegar.
 * ¿Para qué? Reemplaza el contador de PALABRAS: el backend limita CARACTERES, y por eso un
 *            motivo de 80 palabras se veía bien pero el backend lo rechazaba (issue #194).
 * ¿Impacto? Va debajo del <textarea>, que además lleva maxLength={max}.
 */

export function CharCounter({ id, value, max }) {
  const length = String(value ?? '').length;
  const atLimit = length >= max;
  return (
    <span
      id={id}
      aria-live="polite"
      style={{ fontSize: '0.72rem', color: atLimit ? '#f87171' : '#64748b' }}
    >
      {length} / {max} caracteres
    </span>
  );
}

export default CharCounter;
