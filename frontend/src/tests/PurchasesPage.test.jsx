import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PurchasesPage from '../pages/PurchasesPage';
import providersApi from '../api/providersApi';
import purchasesApi from '../api/purchasesApi';
import { renderWithProviders, usuarioAdmin } from './renderWithProviders';

// Reemplaza las llamadas al backend de la página de Abastecimiento.
vi.mock('../api/purchasesApi', () => ({
  default: { getPurchases: vi.fn(), getPurchaseById: vi.fn(), createPurchase: vi.fn() },
}));
vi.mock('../api/providersApi', () => ({
  default: { getProviders: vi.fn() },
}));

// Una compra con la forma EXACTA de PurchaseResponse del backend.
const compra = {
  id: 1,
  codigo_compra: 'COMP-2026-00001',
  proveedor_id: 4,
  proveedor_nombre: 'Aceros del Valle S.A.S.',
  fecha_compra: '2026-11-20',
  total: '60000.00',
  registrado_por: 1,
  registrado_por_nombre: 'Admin Prueba',
  observaciones: null,
  items: [
    {
      id: 1,
      compra_id: 1,
      material_id: 1,
      material_nombre: 'Lona Impermeable 600D',
      unidad_medida: 'm2',
      cantidad: '5.000',
      precio_unitario: '12000.00',
      subtotal: '60000.00',
    },
  ],
  created_at: '2026-11-20T10:00:00',
};

function abrirPagina() {
  return renderWithProviders(<PurchasesPage />, {
    route: '/purchases',
    auth: { user: usuarioAdmin, isAuthenticated: true, isAdmin: true },
  });
}

describe('PurchasesPage (abastecimiento)', () => {
  beforeEach(() => {
    providersApi.getProviders.mockResolvedValue({ items: [], total: 0 });
  });

  it('muestra las compras con el proveedor y quién las registró', async () => {
    // Arrange
    purchasesApi.getPurchases.mockResolvedValue({ items: [compra], total: 1 });

    // Act
    abrirPagina();

    // Assert: el nombre de quien registró viene de registrado_por_nombre
    expect(await screen.findByText('COMP-2026-00001')).toBeInTheDocument();
    expect(screen.getByText('Aceros del Valle S.A.S.')).toBeInTheDocument();
    expect(screen.getByText(/Admin Prueba/)).toBeInTheDocument();
    expect(screen.queryByText(/Usuario #undefined/)).not.toBeInTheDocument();
  });

  it('muestra un mensaje cuando no hay compras', async () => {
    // Arrange
    purchasesApi.getPurchases.mockResolvedValue({ items: [], total: 0 });

    // Act
    abrirPagina();

    // Assert
    expect(await screen.findByText(/no se encontraron compras registradas/i)).toBeInTheDocument();
  });

  it('muestra el mensaje del backend si no se pueden cargar las compras', async () => {
    // Arrange
    purchasesApi.getPurchases.mockRejectedValue({
      response: { data: { detail: 'Servicio de compras no disponible.' } },
    });

    // Act
    abrirPagina();

    // Assert
    expect(await screen.findByText('Servicio de compras no disponible.')).toBeInTheDocument();
  });

  // ── Revisión del proyecto (#209) ─────────────────────────────────────────────
  it('el filtro de proveedor muestra el nombre (no "undefined") y en orden alfabético', async () => {
    // Antes leía razon_social, que el backend no envía: cada opción decía "undefined (NIT)".
    providersApi.getProviders.mockResolvedValue({
      items: [
        { id: 2, nombre_empresa: 'Zinc y Aceros', nit: '800' },
        { id: 1, nombre_empresa: 'arenas del sur', nit: '900' },
      ],
    });
    purchasesApi.getPurchases.mockResolvedValue({ items: [], total: 0 });
    abrirPagina();

    const filtro = screen.getByRole('combobox', { name: 'Filtrar por proveedor' });
    await within(filtro).findByRole('option', { name: /zinc/i });

    const opciones = within(filtro).getAllByRole('option').map((o) => o.textContent);
    expect(opciones).toEqual(['Todos los proveedores', 'arenas del sur (900)', 'Zinc y Aceros (800)']);
  });

  it('abre el detalle desde el menú ⋮ de la compra y lo cierra con Escape', async () => {
    purchasesApi.getPurchases.mockResolvedValue({ items: [compra], total: 1 });
    const { user } = abrirPagina();

    await user.click(await screen.findByRole('button', { name: 'Acciones de la compra COMP-2026-00001' }));
    await user.click(screen.getByRole('menuitem', { name: /ver detalle/i }));

    expect(screen.getByRole('button', { name: 'Cerrar detalle' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: 'Cerrar detalle' })).not.toBeInTheDocument();
  });

  it('ordena por proveedor A → Z y limita el filtro de código a 100 caracteres', async () => {
    purchasesApi.getPurchases.mockResolvedValue({
      items: [
        { ...compra, id: 1, codigo_compra: 'C-1', proveedor_nombre: 'Zeta', created_at: '2026-11-21T00:00:00' },
        { ...compra, id: 2, codigo_compra: 'C-2', proveedor_nombre: 'Alfa', created_at: '2026-11-20T00:00:00' },
      ],
      total: 2,
    });
    const { user } = abrirPagina();
    await screen.findByText('Zeta');
    const proveedores = () => screen.getAllByText(/^(Zeta|Alfa)$/).map((el) => el.textContent);
    expect(proveedores()).toEqual(['Zeta', 'Alfa']); // más recientes primero

    await user.selectOptions(screen.getByLabelText('Ordenar'), 'az');

    expect(proveedores()).toEqual(['Alfa', 'Zeta']);
    expect(screen.getByLabelText('Filtrar por código de compra')).toHaveAttribute('maxLength', '100');
  });
});
