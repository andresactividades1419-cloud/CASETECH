/**
 * components/common/SortSelect.jsx — Selector "Ordenar" para las listas (revisión, #206).
 *
 * ¿Qué? Un <select> con etiqueta visible "Ordenar" y las opciones de orden.
 * ¿Para qué? Que todas las listas ofrezcan el orden alfabético con el mismo control y
 *            el mismo estilo; se usa junto con sortList() de utils/sortList.js.
 * ¿Impacto? Si una lista no tiene fecha, se pasa withDates={false} y solo muestra A-Z / Z-A.
 *
 * Uso:
 *   const [sortMode, setSortMode] = useState(SORT_MODES.AZ);
 *   const ordered = sortList(items, sortMode, { getText: (m) => m.nombre, getDate: (m) => m.created_at });
 *   <SortSelect id="materials-sort" value={sortMode} onChange={setSortMode} />
 */

import { SORT_MODES } from '../../utils/sortList';

const OPTIONS = [
  { value: SORT_MODES.AZ, label: 'Nombre A → Z' },
  { value: SORT_MODES.ZA, label: 'Nombre Z → A' },
  { value: SORT_MODES.NEWEST, label: 'Más recientes', dated: true },
  { value: SORT_MODES.OLDEST, label: 'Más antiguos', dated: true },
];

export function SortSelect({ id, value, onChange, withDates = true, textLabel = 'Nombre' }) {
  const options = OPTIONS.filter((o) => withDates || !o.dated).map((o) => ({
    ...o,
    // Permite decir "Cliente A → Z" o "Proveedor A → Z" según la lista.
    label: o.dated ? o.label : o.label.replace('Nombre', textLabel),
  }));

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
      <label
        htmlFor={id}
        style={{ fontSize: '0.78rem', fontWeight: 600, color: '#94a3b8', whiteSpace: 'nowrap' }}
      >
        Ordenar
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{
          padding: '0.5rem 0.75rem',
          backgroundColor: '#0f172a',
          border: '1px solid #334155',
          borderRadius: '8px',
          color: '#f1f5f9',
          fontSize: '0.85rem',
          cursor: 'pointer',
        }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export default SortSelect;
