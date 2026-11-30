import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ErrorBoundary from '../components/common/ErrorBoundary';

function ComponenteSano() {
  return <div>Contenido normal</div>;
}

function ComponenteRoto() {
  throw new Error('Fallo simulado de render');
}

describe('ErrorBoundary (pantalla de respaldo)', () => {
  const originalLocation = window.location;

  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: originalLocation,
    });
  });

  it('muestra a sus hijos cuando no ocurre ningún error', () => {
    // Arrange & Act
    render(
      <ErrorBoundary>
        <ComponenteSano />
      </ErrorBoundary>,
    );

    // Assert
    expect(screen.getByText('Contenido normal')).toBeInTheDocument();
  });

  it('captura la excepción de un hijo y muestra la pantalla de recuperación con el detalle', () => {
    // Arrange
    vi.spyOn(console, 'error').mockImplementation(() => {});

    // Act
    render(
      <ErrorBoundary>
        <ComponenteRoto />
      </ErrorBoundary>,
    );

    // Assert
    expect(screen.getByText(/ha ocurrido un problema inesperado/i)).toBeInTheDocument();
    expect(screen.getByText(/fallo simulado de render/i)).toBeInTheDocument();
  });

  it('los botones "Recargar página" e "Ir al inicio" responden sin romper la pantalla', async () => {
    // Arrange
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const reloadMock = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { href: '/orders', reload: reloadMock },
    });
    const user = userEvent.setup();

    render(
      <ErrorBoundary>
        <ComponenteRoto />
      </ErrorBoundary>,
    );

    // Act
    await user.click(screen.getByRole('button', { name: /recargar página/i }));
    await user.click(screen.getByRole('button', { name: /ir al inicio/i }));

    // Assert
    expect(reloadMock).toHaveBeenCalledTimes(1);
    expect(window.location.href).toBe('/');
  });
});
