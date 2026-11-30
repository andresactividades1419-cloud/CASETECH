import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import AdjustmentsPage from '../pages/AdjustmentsPage';
import adjustmentsApi from '../api/adjustmentsApi';
import { renderWithProviders, usuarioAdmin } from './renderWithProviders';

vi.mock('../api/adjustmentsApi', () => ({
  default: {
    getAdjustments: vi.fn(),
    getAdjustmentById: vi.fn(),
    createAdjustment: vi.fn(),
    reviewAdjustment: vi.fn(),
  },
}));

const baseSolicitud = {
  id: 1,
  material_id: 1,
  tipo: 'MERMA',
  cantidad: '2.000',
  motivo: 'Lona rota durante el traslado a planta',
  stock_antes: '10.000',
  stock_despues: null,
  estado: 'PENDIENTE',
  solicitante_id: 2,
  revisor_id: null,
  solicitante_nombre: 'Operario Prueba',
  material_nombre: 'Lona Impermeable 600D',
  revisor_nombre: null,
  created_at: '2026-11-20T10:00:00',
  updated_at: null,
};

function abrirPagina() {
  return renderWithProviders(<AdjustmentsPage />, {
    route: '/adjustments',
    auth: {
      user: usuarioAdmin,
      isAuthenticated: true,
      isAdmin: true,
    },
  });
}

describe('AdjustmentsPage — paginación de 10 solicitudes por página', () => {
  it('muestra 10 solicitudes en la primera página y navega entre páginas', async () => {
    // Arrange: 15 solicitudes para validar 2 páginas (10 en la 1, 5 en la 2)
    const muchasSolicitudes = Array.from({ length: 15 }, (_, i) => ({
      ...baseSolicitud,
      id: i + 1,
      material_nombre: `Material Ajuste ${i + 1}`,
      motivo: `Motivo de ajuste #${i + 1}`,
    }));
    adjustmentsApi.getAdjustments.mockResolvedValue({
      items: muchasSolicitudes,
      total: 15,
    });

    const { user } = abrirPagina();

    // Assert página 1: muestra del 1 al 10 y oculta el 11
    expect(await screen.findByText('Material Ajuste 1')).toBeInTheDocument();
    expect(screen.getByText('Material Ajuste 10')).toBeInTheDocument();
    expect(screen.queryByText('Material Ajuste 11')).not.toBeInTheDocument();
    expect(screen.getByText(/mostrando 1–10 de 15 solicitudes/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /anterior/i })).toBeDisabled();

    // Act: avanzar a la página 2 con "Siguiente"
    await user.click(screen.getByRole('button', { name: /siguiente/i }));

    // Assert página 2: muestra del 11 al 15 y oculta el 1
    expect(screen.getByText('Material Ajuste 11')).toBeInTheDocument();
    expect(screen.getByText('Material Ajuste 15')).toBeInTheDocument();
    expect(screen.queryByText('Material Ajuste 1')).not.toBeInTheDocument();
    expect(screen.getByText(/mostrando 11–15 de 15 solicitudes/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /siguiente/i })).toBeDisabled();

    // Act: volver a la página 1 con "Anterior" y luego ir con el botón numérico "Página 2"
    await user.click(screen.getByRole('button', { name: /anterior/i }));
    expect(screen.getByText('Material Ajuste 1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Página 2' }));
    expect(screen.getByText('Material Ajuste 11')).toBeInTheDocument();
  });
});
