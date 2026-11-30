import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PurchasesPage from '../pages/PurchasesPage';
import providersApi from '../api/providersApi';
import purchasesApi from '../api/purchasesApi';
import { renderWithProviders, usuarioAdmin } from './renderWithProviders';

vi.mock('../api/purchasesApi', () => ({
  default: { getPurchases: vi.fn(), getPurchaseById: vi.fn(), createPurchase: vi.fn() },
}));
vi.mock('../api/providersApi', () => ({
  default: { getProviders: vi.fn() },
}));

const baseCompra = {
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

describe('PurchasesPage — paginación de 10 compras por página', () => {
  beforeEach(() => {
    providersApi.getProviders.mockResolvedValue({ items: [], total: 0 });
  });

  it('muestra 10 compras en la primera página y navega entre páginas', async () => {
    // Arrange: 15 compras para validar 2 páginas (10 en la 1, 5 en la 2)
    const muchasCompras = Array.from({ length: 15 }, (_, i) => ({
      ...baseCompra,
      id: i + 1,
      codigo_compra: `COMP-2026-${String(i + 1).padStart(5, '0')}`,
      proveedor_nombre: `Proveedor Compra ${i + 1}`,
    }));
    purchasesApi.getPurchases.mockResolvedValue({
      items: muchasCompras,
      total: 15,
    });

    const { user } = abrirPagina();

    // Assert página 1: muestra de la 1 a la 10 y oculta la 11
    expect(await screen.findByText('COMP-2026-00001')).toBeInTheDocument();
    expect(screen.getByText('COMP-2026-00010')).toBeInTheDocument();
    expect(screen.queryByText('COMP-2026-00011')).not.toBeInTheDocument();
    expect(screen.getByText(/mostrando 1–10 de 15 compras/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /anterior/i })).toBeDisabled();

    // Act: avanzar a la página 2 con "Siguiente"
    await user.click(screen.getByRole('button', { name: /siguiente/i }));

    // Assert página 2: muestra de la 11 a la 15 y oculta la 1
    expect(screen.getByText('COMP-2026-00011')).toBeInTheDocument();
    expect(screen.getByText('COMP-2026-00015')).toBeInTheDocument();
    expect(screen.queryByText('COMP-2026-00001')).not.toBeInTheDocument();
    expect(screen.getByText(/mostrando 11–15 de 15 compras/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /siguiente/i })).toBeDisabled();

    // Act: regresar con "Anterior" y volver a saltar con "Página 2"
    await user.click(screen.getByRole('button', { name: /anterior/i }));
    expect(screen.getByText('COMP-2026-00001')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Página 2' }));
    expect(screen.getByText('COMP-2026-00011')).toBeInTheDocument();
  });
});
