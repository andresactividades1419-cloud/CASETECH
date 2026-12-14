import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ReviewModal from '../components/adjustments/ReviewModal';
import adjustmentsApi from '../api/adjustmentsApi';
import { renderWithProviders, usuarioAdmin } from './renderWithProviders';

vi.mock('../api/adjustmentsApi', () => ({
  default: {
    reviewAdjustment: vi.fn(),
  },
}));

const ajuste = {
  id: 14,
  material_id: 3,
  material_nombre: 'Cemento gris',
  tipo: 'MERMA',
  cantidad: '5.000',
  motivo: 'Rotura en bodega durante traslado',
  solicitante_id: 2,
  solicitante_nombre: 'Operario Prueba',
};

describe('ReviewModal (decisión obligatoria al revisar ajuste)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('el botón de confirmar está deshabilitado hasta elegir una decisión', () => {
    // Arrange & Act
    renderWithProviders(
      <ReviewModal isOpen onClose={vi.fn()} adjustment={ajuste} onSuccess={vi.fn()} />,
      { auth: { user: usuarioAdmin, isAuthenticated: true, isAdmin: true } },
    );

    // Assert
    const btn = screen.getByRole('button', { name: /elija una decisión/i });
    expect(btn).toBeDisabled();
  });

  it('aprueba el ajuste cuando se elige APROBAR AJUSTE', async () => {
    // Arrange
    adjustmentsApi.reviewAdjustment.mockResolvedValue({ ...ajuste, estado: 'APROBADO' });
    const onSuccess = vi.fn();
    const onClose = vi.fn();
    const { user } = renderWithProviders(
      <ReviewModal isOpen onClose={onClose} adjustment={ajuste} onSuccess={onSuccess} />,
      { auth: { user: usuarioAdmin, isAuthenticated: true, isAdmin: true } },
    );

    // Act
    await user.click(screen.getByRole('button', { name: /aprobar ajuste/i }));
    const confirmBtn = screen.getByRole('button', { name: /confirmar aprobación/i });
    expect(confirmBtn).toBeEnabled();
    await user.click(confirmBtn);

    // Assert
    expect(adjustmentsApi.reviewAdjustment).toHaveBeenCalledWith(14, {
      aprobado: true,
      observaciones: '',
    });
    expect(onSuccess).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('rechaza el ajuste con botón en rojo cuando se elige RECHAZAR', async () => {
    // Arrange
    adjustmentsApi.reviewAdjustment.mockResolvedValue({ ...ajuste, estado: 'RECHAZADO' });
    const { user } = renderWithProviders(
      <ReviewModal isOpen onClose={vi.fn()} adjustment={ajuste} onSuccess={vi.fn()} />,
      { auth: { user: usuarioAdmin, isAuthenticated: true, isAdmin: true } },
    );

    // Act
    await user.click(screen.getByRole('button', { name: /rechazar/i }));
    const confirmBtn = screen.getByRole('button', { name: /confirmar rechazo/i });

    // Assert: color rojo (#dc2626 -> rgb(220, 38, 38))
    expect(confirmBtn).toBeEnabled();
    expect(confirmBtn).toHaveStyle({ backgroundColor: 'rgb(220, 38, 38)' });

    await user.click(confirmBtn);
    expect(adjustmentsApi.reviewAdjustment).toHaveBeenCalledWith(14, {
      aprobado: false,
      observaciones: '',
    });
  });

  it('limita las observaciones de auditoría a 500 caracteres con contador', async () => {
    // Arrange
    const { user } = renderWithProviders(
      <ReviewModal isOpen onClose={vi.fn()} adjustment={ajuste} onSuccess={vi.fn()} />,
      { auth: { user: usuarioAdmin, isAuthenticated: true, isAdmin: true } },
    );
    const textarea = screen.getByPlaceholderText(/notas adicionales/i);

    // Act
    await user.click(textarea);
    await user.paste('x'.repeat(550));

    // Assert
    expect(textarea).toHaveValue('x'.repeat(500));
    expect(screen.getByText('500 / 500 caracteres')).toBeInTheDocument();
  });

  it('muestra el error del backend si falla la revisión', async () => {
    // Arrange
    adjustmentsApi.reviewAdjustment.mockRejectedValue({
      response: { data: { detail: 'El ajuste ya fue procesado.' } },
    });
    const { user } = renderWithProviders(
      <ReviewModal isOpen onClose={vi.fn()} adjustment={ajuste} onSuccess={vi.fn()} />,
      { auth: { user: usuarioAdmin, isAuthenticated: true, isAdmin: true } },
    );

    // Act
    await user.click(screen.getByRole('button', { name: /aprobar ajuste/i }));
    await user.click(screen.getByRole('button', { name: /confirmar aprobación/i }));

    // Assert
    expect(await screen.findByText(/el ajuste ya fue procesado\./i)).toBeInTheDocument();
  });

  it('no renderiza nada cuando isOpen es false', () => {
    // Arrange & Act
    const { container } = renderWithProviders(
      <ReviewModal isOpen={false} onClose={vi.fn()} adjustment={ajuste} onSuccess={vi.fn()} />,
      { auth: { user: usuarioAdmin, isAuthenticated: true, isAdmin: true } },
    );

    // Assert
    expect(container).toBeEmptyDOMElement();
  });
});
