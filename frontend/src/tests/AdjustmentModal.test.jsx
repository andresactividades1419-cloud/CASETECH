import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdjustmentModal } from '../components/adjustments/AdjustmentModal';
import materialsApi from '../api/materialsApi';
import { renderWithProviders } from './renderWithProviders';

vi.mock('../api/materialsApi', () => ({
  default: { getMaterials: vi.fn() },
}));
vi.mock('../api/adjustmentsApi', () => ({
  default: { createAdjustment: vi.fn() },
}));

describe('AdjustmentModal (límite de 200 palabras en motivo)', () => {
  beforeEach(() => {
    materialsApi.getMaterials.mockResolvedValue({
      items: [{ id: 1, nombre: 'Lona', unidad_medida: 'm2', stock_actual: '50', activo: true }],
    });
  });

  it('muestra error y deshabilita el botón si el motivo supera 200 palabras', async () => {
    // Arrange
    const { user } = renderWithProviders(
      <AdjustmentModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} initialMaterialId={1} />,
    );
    await screen.findByRole('option', { name: /lona/i });
    await user.type(screen.getByPlaceholderText(/ej\. 15\.500/i), '5');
    const textoLargo = Array.from({ length: 201 }, () => 'ok').join(' ');

    // Act
    await user.click(screen.getByLabelText(/justificación \/ motivo del ajuste/i));
    await user.paste(textoLargo);

    // Assert
    expect(screen.getByText('201 / 200 palabras')).toBeInTheDocument();
    expect(
      screen.getByText(/la justificación no puede superar las 200 palabras/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /enviar solicitud/i })).toBeDisabled();
  });
});
