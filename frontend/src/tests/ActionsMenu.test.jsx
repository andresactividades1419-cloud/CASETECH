/**
 * Tests de components/common/ActionsMenu.jsx (revisión, #206).
 * ¿Qué? El menú ⋮ abre, ejecuta la acción elegida, oculta las que no aplican y se
 *       maneja con el teclado.
 * ¿Para qué? Todas las listas lo van a usar en lugar de sus botones por fila.
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ActionsMenu } from '../components/common/ActionsMenu';

function renderMenu(overrides = {}) {
  const onEdit = vi.fn();
  const onDeactivate = vi.fn();
  render(
    <ActionsMenu
      label="Acciones de Cemento"
      items={[
        { label: 'Editar', icon: '✏️', onClick: onEdit },
        { label: 'Ajustar stock', onClick: vi.fn(), disabled: true },
        { label: 'Desactivar', variant: 'danger', onClick: onDeactivate, hidden: overrides.hideDeactivate },
      ]}
    />,
  );
  return { onEdit, onDeactivate };
}

describe('ActionsMenu (menú de 3 puntos)', () => {
  it('empieza cerrado y abre la lista de acciones con un clic', async () => {
    const user = userEvent.setup();
    renderMenu();
    const boton = screen.getByRole('button', { name: 'Acciones de Cemento' });
    expect(boton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    await user.click(boton);

    expect(boton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menuitem', { name: /editar/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /desactivar/i })).toBeInTheDocument();
  });

  it('ejecuta la acción elegida y se cierra', async () => {
    const user = userEvent.setup();
    const { onDeactivate } = renderMenu();
    await user.click(screen.getByRole('button', { name: 'Acciones de Cemento' }));

    await user.click(screen.getByRole('menuitem', { name: /desactivar/i }));

    expect(onDeactivate).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('no muestra las acciones ocultas y bloquea las deshabilitadas', async () => {
    const user = userEvent.setup();
    renderMenu({ hideDeactivate: true });
    await user.click(screen.getByRole('button', { name: 'Acciones de Cemento' }));

    expect(screen.queryByRole('menuitem', { name: /desactivar/i })).not.toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /ajustar stock/i })).toBeDisabled();
  });

  it('no dibuja nada si todas las acciones están ocultas', () => {
    render(<ActionsMenu label="Acciones" items={[{ label: 'X', onClick: vi.fn(), hidden: true }]} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('se maneja con el teclado: abre, recorre con flechas y cierra con Escape', async () => {
    const user = userEvent.setup();
    const { onEdit } = renderMenu();
    const boton = screen.getByRole('button', { name: 'Acciones de Cemento' });
    boton.focus();

    await user.keyboard('{Enter}');
    expect(screen.getByRole('menuitem', { name: /editar/i })).toHaveFocus();

    // La acción deshabilitada se salta: de Editar pasa a Desactivar, y vuelve a Editar
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: /desactivar/i })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: /editar/i })).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('menuitem', { name: /desactivar/i })).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(boton).toHaveFocus();

    await user.keyboard('{Enter}');
    await user.keyboard('{Enter}');
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it('se cierra al hacer clic fuera, al hacer scroll o con Tab', async () => {
    const user = userEvent.setup();
    renderMenu();
    const boton = screen.getByRole('button', { name: 'Acciones de Cemento' });

    await user.click(boton);
    await user.click(document.body);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    await user.click(boton);
    window.dispatchEvent(new Event('scroll'));
    expect(await screen.findByRole('button', { name: 'Acciones de Cemento' })).toHaveAttribute('aria-expanded', 'false');

    await user.click(boton);
    await user.keyboard('{Tab}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('un segundo clic en ⋮ cierra el menú', async () => {
    const user = userEvent.setup();
    renderMenu();
    const boton = screen.getByRole('button', { name: 'Acciones de Cemento' });
    await user.click(boton);
    await user.click(boton);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('se abre hacia arriba si no cabe debajo del botón', async () => {
    const user = userEvent.setup();
    renderMenu();
    const boton = screen.getByRole('button', { name: 'Acciones de Cemento' });
    boton.getBoundingClientRect = () => ({ top: 700, bottom: 732, right: 600, left: 568 });
    const alto = window.innerHeight;
    window.innerHeight = 760;

    await user.click(boton);

    expect(parseFloat(screen.getByRole('menu').style.top)).toBeLessThan(700);
    window.innerHeight = alto;
  });
});
