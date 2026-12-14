import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import AdjustmentsPage from '../pages/AdjustmentsPage';
import adjustmentsApi from '../api/adjustmentsApi';
import { renderWithProviders, usuarioAdmin, usuarioOperario } from './renderWithProviders';

// Reemplaza las llamadas al backend de la página de Ajustes de Inventario.
vi.mock('../api/adjustmentsApi', () => ({
  default: {
    getAdjustments: vi.fn(),
    getAdjustmentById: vi.fn(),
    createAdjustment: vi.fn(),
    reviewAdjustment: vi.fn(),
  },
}));

// Una solicitud con la forma EXACTA de StockAdjustmentResponse del backend.
const ajustePendiente = {
  id: 7,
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

function abrirPagina(usuario) {
  return renderWithProviders(<AdjustmentsPage />, {
    route: '/adjustments',
    auth: {
      user: usuario,
      isAuthenticated: true,
      isAdmin: usuario.rol === 'ADMINISTRADOR',
    },
  });
}

describe('AdjustmentsPage (ajustes con doble firma)', () => {
  it('muestra la solicitud con el material, quién la pidió y el motivo', async () => {
    // Arrange
    adjustmentsApi.getAdjustments.mockResolvedValue({ items: [ajustePendiente], total: 1 });

    // Act
    abrirPagina(usuarioAdmin);

    // Assert
    expect(await screen.findByText('Lona Impermeable 600D')).toBeInTheDocument();
    expect(screen.getByText(/Operario Prueba/)).toBeInTheDocument();
    expect(screen.getByText('Lona rota durante el traslado a planta')).toBeInTheDocument();
  });

  it('el ADMINISTRADOR puede abrir Revisar desde el menú de acciones de una solicitud pendiente', async () => {
    // Arrange
    adjustmentsApi.getAdjustments.mockResolvedValue({ items: [ajustePendiente], total: 1 });

    // Act
    const { user } = abrirPagina(usuarioAdmin);
    await screen.findByText('Lona Impermeable 600D');
    await user.click(screen.getByRole('button', { name: /acciones de ajuste #7/i }));

    // Assert
    const revisarItem = screen.getByRole('menuitem', { name: /revisar/i });
    expect(revisarItem).toBeInTheDocument();

    await user.click(revisarItem);
    expect(await screen.findByText(/revisión de ajuste #7/i)).toBeInTheDocument();
  });

  it('el OPERARIO no ve el botón de revisar (la doble firma es del administrador)', async () => {
    // Arrange
    adjustmentsApi.getAdjustments.mockResolvedValue({ items: [ajustePendiente], total: 1 });

    // Act
    abrirPagina(usuarioOperario);
    await screen.findByText('Lona Impermeable 600D');

    // Assert: queryBy porque esperamos que NO exista ni el menú ni la acción Revisar
    expect(screen.queryByRole('button', { name: /acciones de ajuste #7/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /revisar/i })).not.toBeInTheDocument();
  });

  it('muestra un mensaje cuando no hay solicitudes', async () => {
    // Arrange
    adjustmentsApi.getAdjustments.mockResolvedValue({ items: [], total: 0 });

    // Act
    abrirPagina(usuarioAdmin);

    // Assert
    expect(
      await screen.findByText(/no se encontraron solicitudes de ajuste/i),
    ).toBeInTheDocument();
  });

  it('muestra el mensaje del backend si no se pueden cargar las solicitudes', async () => {
    // Arrange
    adjustmentsApi.getAdjustments.mockRejectedValue({
      response: { data: { detail: 'Servicio de inventario no disponible.' } },
    });

    // Act
    abrirPagina(usuarioAdmin);

    // Assert
    expect(await screen.findByText('Servicio de inventario no disponible.')).toBeInTheDocument();
  });

  it('permite ordenar la lista por material A → Z y limita el buscador a 100 caracteres', async () => {
    // Arrange
    const ajusteB = { ...ajustePendiente, id: 8, material_nombre: 'Zapatilla', created_at: '2026-11-22T10:00:00' };
    const ajusteA = { ...ajustePendiente, id: 9, material_nombre: 'Arena', created_at: '2026-11-21T10:00:00' };
    adjustmentsApi.getAdjustments.mockResolvedValue({ items: [ajusteA, ajusteB], total: 2 });

    const { user } = abrirPagina(usuarioAdmin);
    await screen.findByText('Arena');

    // Assert buscador máx 100
    expect(screen.getByPlaceholderText(/buscar por material/i)).toHaveAttribute('maxlength', '100');

    // Act: ordenar A -> Z
    await user.selectOptions(screen.getByLabelText(/ordenar/i), 'az');
    const textos = screen.getAllByText(/Arena|Zapatilla/).map((el) => el.textContent);
    expect(textos).toEqual(['Arena', 'Zapatilla']);
  });
});
