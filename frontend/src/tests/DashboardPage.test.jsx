import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DashboardPage from '../pages/DashboardPage';
import dashboardApi from '../api/dashboardApi';
import { renderWithProviders, usuarioAdmin, usuarioOperario } from './renderWithProviders';

// Reemplaza las llamadas al backend del Dashboard.
vi.mock('../api/dashboardApi', () => ({
  default: {
    getDashboardMetrics: vi.fn(),
    getStockMovements: vi.fn(),
    getAuditLogs: vi.fn(),
    exportStockMovementsCSV: vi.fn(),
    exportAuditLogsCSV: vi.fn(),
  },
}));

const metricas = {
  kpis: {
    total_pedidos: 42,
    pedidos_en_produccion: 5,
    compras_mes_cop: 1500000,
    materiales_alerta_stock: 2,
  },
  produccion_por_tipo: [{ tipo_caseton: 'Guadua', total_unidades: 300, total_pedidos: 4 }],
};

const movimientoKardex = {
  id: 1,
  created_at: '2026-11-20T10:00:00',
  tipo_movimiento: 'INGRESO_COMPRA',
  material_nombre: 'Malla electrosoldada',
  cantidad: '50',
  stock_antes: '100',
  stock_despues: '150',
  referencia_tipo: 'COMPRA',
  referencia_id: 3,
  usuario_nombre: 'Admin Prueba',
};

function abrirDashboard(usuario) {
  return renderWithProviders(<DashboardPage />, {
    route: '/',
    auth: {
      user: usuario,
      isAuthenticated: true,
      isAdmin: usuario.rol === 'ADMINISTRADOR',
    },
  });
}

describe('DashboardPage (panel general)', () => {
  beforeEach(() => {
    dashboardApi.getDashboardMetrics.mockResolvedValue(metricas);
    dashboardApi.getStockMovements.mockResolvedValue({ items: [movimientoKardex], total: 1 });
    dashboardApi.getAuditLogs.mockResolvedValue({ items: [], total: 0 });
  });

  it('muestra los indicadores que calcula el backend', async () => {
    // Act
    abrirDashboard(usuarioAdmin);

    // Assert: el total de pedidos y la producción por tipo de casetón
    expect(await screen.findByText('42')).toBeInTheDocument();
    expect(screen.getByText('Guadua')).toBeInTheDocument();
  });

  it('muestra los movimientos del Kardex', async () => {
    // Act
    abrirDashboard(usuarioAdmin);

    // Assert
    expect(await screen.findByText('Malla electrosoldada')).toBeInTheDocument();
  });

  it('el administrador ve la pestaña de auditoría y el operario no', async () => {
    // Act: primero como ADMINISTRADOR
    const { unmount } = abrirDashboard(usuarioAdmin);

    // Assert
    expect(
      await screen.findByRole('button', { name: /bitácora de auditoría/i }),
    ).toBeInTheDocument();

    // Act: ahora como OPERARIO
    unmount();
    abrirDashboard(usuarioOperario);
    await screen.findByText('Malla electrosoldada');

    // Assert: queryBy porque esperamos que NO exista
    expect(
      screen.queryByRole('button', { name: /bitácora de auditoría/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /exportar kardex csv/i }),
    ).not.toBeInTheDocument();
  });

  it('pagina los movimientos del Kardex de a 10 por página', async () => {
    // Arrange: 25 movimientos totales (3 páginas de 10)
    const pagina1 = Array.from({ length: 10 }, (_, i) => ({
      ...movimientoKardex,
      id: i + 1,
      material_nombre: `Material ${i + 1}`,
    }));
    const pagina2 = Array.from({ length: 10 }, (_, i) => ({
      ...movimientoKardex,
      id: i + 11,
      material_nombre: `Material ${i + 11}`,
    }));
    dashboardApi.getStockMovements
      .mockResolvedValueOnce({ items: pagina1, total: 25 })
      .mockResolvedValueOnce({ items: pagina2, total: 25 });

    const { user } = abrirDashboard(usuarioAdmin);

    // Assert página 1
    expect(await screen.findByText('Material 1')).toBeInTheDocument();
    expect(screen.getByText(/mostrando 1–10 de 25 movimientos/i)).toBeInTheDocument();
    expect(dashboardApi.getStockMovements).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, limit: 10 }),
    );

    // Act: ir a la página 2
    await user.click(screen.getByRole('button', { name: /siguiente/i }));

    // Assert página 2
    expect(await screen.findByText('Material 11')).toBeInTheDocument();
    expect(screen.getByText(/mostrando 11–20 de 25 movimientos/i)).toBeInTheDocument();
    expect(dashboardApi.getStockMovements).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2, limit: 10 }),
    );
  });

  // ── Revisión del proyecto (#210) ─────────────────────────────────────────────
  it('el filtro de movimientos muestra "Todos" primero y el resto en orden alfabético', async () => {
    abrirDashboard(usuarioAdmin);
    await screen.findByText('Malla electrosoldada');

    const opciones = within(screen.getByRole('combobox', { name: /tipo de movimiento/i }))
      .getAllByRole('option')
      .map((o) => o.textContent);
    expect(opciones).toEqual([
      'Todos los movimientos', 'Ajustes de Inventario', 'Consumo de Producción', 'Devoluciones', 'Ingreso Compra',
    ]);
  });

  it('muestra la producción por tipo de casetón en orden alfabético', async () => {
    dashboardApi.getDashboardMetrics.mockResolvedValue({
      ...metricas,
      produccion_por_tipo: [
        { tipo_caseton: 'Lona', total_unidades: 10, total_pedidos: 1 },
        { tipo_caseton: 'Guadua', total_unidades: 30, total_pedidos: 2 },
      ],
    });
    abrirDashboard(usuarioAdmin);

    await screen.findByText('Lona');
    const tipos = screen.getAllByText(/^(Lona|Guadua)$/).map((el) => el.textContent);
    expect(tipos).toEqual(['Guadua', 'Lona']);
  });

  it('en la bitácora: entidades A → Z, exportar en azul y "Ver JSON" en el menú ⋮', async () => {
    // Arrange
    dashboardApi.getAuditLogs.mockResolvedValue({
      items: [{
        id: 5, created_at: '2026-11-20T10:00:00', accion: 'CREAR', entidad: 'pedidos', entidad_id: 9,
        usuario_nombre: 'Admin Prueba', ip_address: '127.0.0.1', detalles_json: { cliente: 'Obra Norte' },
      }],
      total: 1,
    });
    const { user } = abrirDashboard(usuarioAdmin);
    await user.click(await screen.findByRole('button', { name: /bitácora de auditoría/i }));

    // Assert: filtro ordenado y mismo color que el botón de exportar del Kardex
    const entidades = within(screen.getByRole('combobox', { name: /entidad/i }))
      .getAllByRole('option')
      .map((o) => o.textContent);
    expect(entidades).toEqual(['Todas las entidades', 'Ajustes Inventario', 'Compras', 'Pedidos', 'Proveedores']);
    expect(screen.getByRole('button', { name: /exportar bitácora csv/i })).toHaveStyle({ backgroundColor: '#2563eb' });

    // Act: ver el JSON desde el menú del registro
    await user.click(await screen.findByRole('button', { name: 'Acciones del registro #5' }));
    await user.click(screen.getByRole('menuitem', { name: /ver json/i }));

    // Assert
    expect(screen.getByText(/"cliente": "Obra Norte"/)).toBeInTheDocument();
  });
});
