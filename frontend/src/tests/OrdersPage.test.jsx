import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import OrdersPage from '../pages/OrdersPage';
import ordersApi from '../api/ordersApi';
import materialsApi from '../api/materialsApi';
import providersApi from '../api/providersApi';
import { renderWithProviders, usuarioAdmin, usuarioOperario } from './renderWithProviders';

// Reemplaza las llamadas al backend de la página de Pedidos.
vi.mock('../api/ordersApi', () => ({
  default: {
    getOrders: vi.fn(),
    updateOrderStatus: vi.fn(),
    exportOrdersCSV: vi.fn(),
    getRecipePreview: vi.fn(),
  },
}));
// El atajo "Comprar materiales faltantes" abre el formulario de compra, que carga catálogos.
vi.mock('../api/materialsApi', () => ({ default: { getMaterials: vi.fn() } }));
vi.mock('../api/providersApi', () => ({ default: { getProviders: vi.fn() } }));
vi.mock('../api/purchasesApi', () => ({ default: { createPurchase: vi.fn() } }));

const pedidoEnProduccion = {
  id: 7,
  codigo_pedido: 'PED-2026-00007',
  cliente: 'Constructora Andina',
  tipo_caseton_id: 1,
  tipo_caseton_nombre: 'Lona',
  cantidad: 120,
  fecha_entrega_estimada: '2099-12-31',
  estado: 'EN_PRODUCCION',
};

function abrirPagina({ admin = true } = {}) {
  return renderWithProviders(<OrdersPage />, {
    route: '/orders',
    auth: admin
      ? { user: usuarioAdmin, isAuthenticated: true, isAdmin: true }
      : { user: usuarioOperario, isAuthenticated: true, isAdmin: false },
  });
}

describe('OrdersPage (listado de pedidos)', () => {
  it('muestra los pedidos que llegan del backend', async () => {
    // Arrange
    ordersApi.getOrders.mockResolvedValue({ items: [pedidoEnProduccion], total: 1 });

    // Act
    abrirPagina();

    // Assert
    expect(await screen.findByText('PED-2026-00007')).toBeInTheDocument();
    expect(screen.getByText('Constructora Andina')).toBeInTheDocument();
    expect(screen.queryByText(/no se encontraron pedidos/i)).not.toBeInTheDocument();
  });

  it('muestra un mensaje cuando no hay pedidos', async () => {
    // Arrange
    ordersApi.getOrders.mockResolvedValue({ items: [], total: 0 });

    // Act
    abrirPagina();

    // Assert
    expect(await screen.findByText(/no se encontraron pedidos/i)).toBeInTheDocument();
  });

  it('marca un pedido en producción como completado', async () => {
    // Arrange
    ordersApi.getOrders.mockResolvedValue({ items: [pedidoEnProduccion], total: 1 });
    ordersApi.updateOrderStatus.mockResolvedValue({});
    const { user } = abrirPagina();
    await screen.findByText('PED-2026-00007');

    // Act: "Completar" está dentro del menú ⋮ del pedido (revisión, #209)
    await user.click(screen.getByRole('button', { name: 'Acciones del pedido PED-2026-00007' }));
    await user.click(screen.getByRole('menuitem', { name: /completar/i }));

    // Assert: se pidió el cambio correcto y la persona ve la confirmación
    expect(ordersApi.updateOrderStatus).toHaveBeenCalledWith(7, 'COMPLETADO');
    expect(
      await screen.findByText(/pedido PED-2026-00007 marcada como completada/i),
    ).toBeInTheDocument();
  });

  it('pagina los pedidos de a 10 por página', async () => {
    // Arrange: 15 pedidos para validar 2 páginas (10 en la 1, 5 en la 2)
    const muchosPedidos = Array.from({ length: 15 }, (_, i) => ({
      ...pedidoEnProduccion,
      id: i + 1,
      codigo_pedido: `PED-2026-${String(i + 1).padStart(5, '0')}`,
      cliente: `Cliente ${i + 1}`,
    }));
    ordersApi.getOrders.mockResolvedValue({ items: muchosPedidos, total: 15 });

    const { user } = abrirPagina();

    // Assert página 1: muestra del 1 al 10
    expect(await screen.findByText('PED-2026-00001')).toBeInTheDocument();
    expect(screen.getByText('PED-2026-00010')).toBeInTheDocument();
    expect(screen.queryByText('PED-2026-00011')).not.toBeInTheDocument();
    expect(screen.getByText(/mostrando 1–10 de 15 pedidos/i)).toBeInTheDocument();

    // Act: ir a la página 2
    await user.click(screen.getByRole('button', { name: /siguiente/i }));

    // Assert página 2: muestra del 11 al 15
    expect(screen.getByText('PED-2026-00011')).toBeInTheDocument();
    expect(screen.getByText('PED-2026-00015')).toBeInTheDocument();
    expect(screen.queryByText('PED-2026-00001')).not.toBeInTheDocument();
    expect(screen.getByText(/mostrando 11–15 de 15 pedidos/i)).toBeInTheDocument();
  });

  // ── Revisión del proyecto (#209) ─────────────────────────────────────────────
  const pedidoPendiente = { ...pedidoEnProduccion, id: 8, codigo_pedido: 'PED-2026-00008', estado: 'PENDIENTE' };
  const previewConDeficit = {
    order_id: 8,
    es_viable: false,
    resumen_deficits: ['Falta Lona 600D'],
    materiales: [
      { material_id: 11, material_nombre: 'Lona 600D', unidad_medida: 'm2', deficit: 30, stock_minimo: 50, suficiente: false },
    ],
  };

  it('un pedido pendiente tiene Iniciar Producción y Cancelar pedido en el menú ⋮', async () => {
    ordersApi.getOrders.mockResolvedValue({ items: [pedidoPendiente], total: 1 });
    const { user } = abrirPagina();

    await user.click(await screen.findByRole('button', { name: 'Acciones del pedido PED-2026-00008' }));

    const opciones = screen.getAllByRole('menuitem').map((o) => o.textContent);
    expect(opciones).toEqual(['⚙️Iniciar Producción', '✖Cancelar pedido']);
  });

  it('el administrador compra lo que falta desde la previsualización con los datos ya cargados', async () => {
    // Arrange
    ordersApi.getOrders.mockResolvedValue({ items: [pedidoPendiente], total: 1 });
    ordersApi.getRecipePreview.mockResolvedValue(previewConDeficit);
    providersApi.getProviders.mockResolvedValue({ items: [{ id: 4, nombre_empresa: 'Aceros SAS', nit: '900', activo: true }] });
    materialsApi.getMaterials.mockResolvedValue({
      items: [{ id: 11, nombre: 'Lona 600D', unidad_medida: 'm2', stock_actual: '10', activo: true }],
    });
    const { user } = abrirPagina();

    // Act
    await user.click(await screen.findByRole('button', { name: 'Acciones del pedido PED-2026-00008' }));
    await user.click(screen.getByRole('menuitem', { name: /iniciar producción/i }));
    await user.click(await screen.findByRole('button', { name: /comprar materiales faltantes/i }));

    // Assert: se cerró la previsualización y el formulario de compra trae la Lona con 88 m2
    expect(await screen.findByText(/se cargaron 1 material\(es\) faltante\(s\)/i)).toBeInTheDocument();
    expect(screen.queryByText(/previsualización de consumo bom/i)).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('Material de la línea 1')).toHaveValue('11'));
    expect(screen.getByLabelText('Cantidad de la línea 1')).toHaveValue(88);
    expect(screen.getByLabelText('Precio unitario de la línea 1')).toHaveValue(null);
  });

  it('el operario no ve el atajo de compra en la previsualización', async () => {
    ordersApi.getOrders.mockResolvedValue({ items: [pedidoPendiente], total: 1 });
    ordersApi.getRecipePreview.mockResolvedValue(previewConDeficit);
    const { user } = abrirPagina({ admin: false });

    await user.click(await screen.findByRole('button', { name: 'Acciones del pedido PED-2026-00008' }));
    await user.click(screen.getByRole('menuitem', { name: /iniciar producción/i }));
    await screen.findByText(/déficit de materiales detectado/i);

    expect(screen.queryByRole('button', { name: /comprar materiales faltantes/i })).not.toBeInTheDocument();
  });

  it('ordena por cliente A → Z al elegirlo en "Ordenar"', async () => {
    ordersApi.getOrders.mockResolvedValue({
      items: [
        { ...pedidoEnProduccion, id: 1, codigo_pedido: 'PED-1', cliente: 'Zeta Obras', created_at: '2026-11-02T00:00:00Z' },
        { ...pedidoEnProduccion, id: 2, codigo_pedido: 'PED-2', cliente: 'alfa construcciones', created_at: '2026-11-01T00:00:00Z' },
      ],
      total: 2,
    });
    const { user } = abrirPagina();
    await screen.findByText('Zeta Obras');
    const clientes = () => screen.getAllByText(/^(Zeta Obras|alfa construcciones)$/).map((el) => el.textContent);
    expect(clientes()).toEqual(['Zeta Obras', 'alfa construcciones']); // más recientes primero

    await user.selectOptions(screen.getByLabelText('Ordenar'), 'az');

    expect(clientes()).toEqual(['alfa construcciones', 'Zeta Obras']);
  });

  it('el buscador de cliente no deja escribir más de 100 caracteres', () => {
    ordersApi.getOrders.mockResolvedValue({ items: [], total: 0 });
    abrirPagina();

    expect(screen.getByRole('textbox', { name: /buscar pedidos/i })).toHaveAttribute('maxLength', '100');
  });
});
