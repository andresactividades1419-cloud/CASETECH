/**
 * Tests de SortSelect y CharCounter (revisión, #206).
 * ¿Qué? El selector "Ordenar" avisa el modo elegido; el contador muestra caracteres.
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SortSelect } from '../components/common/SortSelect';
import { CharCounter } from '../components/common/CharCounter';
import { SORT_MODES } from '../utils/sortList';

describe('SortSelect', () => {
  it('tiene la etiqueta "Ordenar" y avisa el modo elegido', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SortSelect id="orden" value={SORT_MODES.AZ} onChange={onChange} />);

    await user.selectOptions(screen.getByLabelText('Ordenar'), SORT_MODES.NEWEST);

    expect(onChange).toHaveBeenCalledWith(SORT_MODES.NEWEST);
    expect(screen.getAllByRole('option')).toHaveLength(4);
  });

  it('sin fechas solo ofrece A → Z y Z → A, con el nombre del campo', () => {
    render(
      <SortSelect id="orden" value={SORT_MODES.AZ} onChange={vi.fn()} withDates={false} textLabel="Cliente" />,
    );

    const opciones = screen.getAllByRole('option').map((o) => o.textContent);
    expect(opciones).toEqual(['Cliente A → Z', 'Cliente Z → A']);
  });
});

describe('CharCounter', () => {
  it('muestra los caracteres usados y el máximo', () => {
    render(<CharCounter id="c" value="Rotura" max={500} />);
    expect(screen.getByText('6 / 500 caracteres')).toBeInTheDocument();
  });

  it('se pone rojo al llegar al máximo', () => {
    render(<CharCounter id="c" value="12345" max={5} />);
    expect(screen.getByText('5 / 5 caracteres')).toHaveStyle({ color: '#f87171' });
  });

  it('acepta un valor vacío', () => {
    render(<CharCounter id="c" value={null} max={10} />);
    expect(screen.getByText('0 / 10 caracteres')).toBeInTheDocument();
  });
});
