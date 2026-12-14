import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import MaterialsPage from '../pages/MaterialsPage';
import materialsApi from '../api/materialsApi';
import { renderWithProviders, usuarioAdmin, usuarioOperario } from './renderWithProviders';

// Reemplaza las llamadas al backend de la página de Inventario.
vi.mock('../api/materialsApi', () => ({
  default: {
    getMaterials: vi.fn(),
    toggleMaterialStatus: vi.fn(),
    exportMaterialsCSV: vi.fn(),
  },
}));

const cemento = {
  id: 3,
  nombre: 'Cemento gris',
  unidad_medida: 'kg',
  stock_actual: '500',
  stock_minimo: '100',
  activo: true,
};

function abrirPagina() {
  return renderWithProviders(<MaterialsPage />, {
    route: '/materials',
    auth: { user: usuarioAdmin, isAuthenticated: true, isAdmin: true },
  });
}

describe('MaterialsPage (control de inventario)', () => {
  it('muestra los materiales que llegan del backend', async () => {
    // Arrange
    materialsApi.getMaterials.mockResolvedValue({ items: [cemento], total: 1 });

    // Act
    abrirPagina();

    // Assert
    expect(await screen.findByText('Cemento gris')).toBeInTheDocument();
    expect(screen.getByText('ACTIVO')).toBeInTheDocument();
  });

  it('muestra un mensaje cuando no hay materiales', async () => {
    // Arrange
    materialsApi.getMaterials.mockResolvedValue({ items: [], total: 0 });

    // Act
    abrirPagina();

    // Assert
    expect(
      await screen.findByText(/no se encontraron materiales con los filtros aplicados/i),
    ).toBeInTheDocument();
  });

  it('muestra un error si el backend no responde', async () => {
    // Arrange
    materialsApi.getMaterials.mockRejectedValue(new Error('Network Error'));

    // Act
    abrirPagina();

    // Assert
    expect(
      await screen.findByText(/no se pudieron recuperar los insumos de inventario/i),
    ).toBeInTheDocument();
  });

  it('pagina los materiales de a 10 por página', async () => {
    // Arrange: 15 materiales para validar 2 páginas (10 en la 1, 5 en la 2)
    const muchosMateriales = Array.from({ length: 15 }, (_, i) => ({
      ...cemento,
      id: i + 1,
      nombre: `Material ${i + 1}`,
    }));
    materialsApi.getMaterials.mockResolvedValue({ items: muchosMateriales, total: 15 });

    const { user } = abrirPagina();

    // Assert página 1: muestra del 1 al 10
    expect(await screen.findByText('Material 1')).toBeInTheDocument();
    expect(screen.getByText('Material 10')).toBeInTheDocument();
    expect(screen.queryByText('Material 11')).not.toBeInTheDocument();
    expect(screen.getByText(/mostrando 1–10 de 15 materiales/i)).toBeInTheDocument();

    // Act: ir a la página 2
    await user.click(screen.getByRole('button', { name: /siguiente/i }));

    // Assert página 2: muestra del 11 al 15
    expect(screen.getByText('Material 11')).toBeInTheDocument();
    expect(screen.getByText('Material 15')).toBeInTheDocument();
    expect(screen.queryByText('Material 1')).not.toBeInTheDocument();
    expect(screen.getByText(/mostrando 11–15 de 15 materiales/i)).toBeInTheDocument();
  });

  it('ordena alfabéticamente A → Z por defecto, permite cambiar el orden y limita el buscador a 100', async () => {
    // Arrange
    const items = [
      { ...cemento, id: 1, nombre: 'Zinc', created_at: '2026-11-22T10:00:00' },
      { ...cemento, id: 2, nombre: 'Arena', created_at: '2026-11-20T10:00:00' },
    ];
    materialsApi.getMaterials.mockResolvedValue({ items, total: 2 });

    const { user } = abrirPagina();
    await screen.findByText('Arena');

    // Assert orden por defecto A -> Z y maxLength 100
    expect(screen.getByPlaceholderText(/buscar material/i)).toHaveAttribute('maxlength', '100');
    const nombresAZ = screen.getAllByText(/Arena|Zinc/).map((el) => el.textContent);
    expect(nombresAZ).toEqual(['Arena', 'Zinc']);

    // Act: cambiar a Z -> A
    await user.selectOptions(screen.getByLabelText(/ordenar/i), 'za');
    const nombresZA = screen.getAllByText(/Arena|Zinc/).map((el) => el.textContent);
    expect(nombresZA).toEqual(['Zinc', 'Arena']);
  });

  it('muestra Editar, Ajustar stock y Desactivar en el menú ⋮ para admin y solo Ajustar stock para operario', async () => {
    // Arrange
    materialsApi.getMaterials.mockResolvedValue({ items: [cemento], total: 1 });
    const { user, unmount } = abrirPagina();
    await screen.findByText('Cemento gris');

    // Act: abrir menú como admin
    await user.click(screen.getByRole('button', { name: /acciones de cemento gris/i }));
    expect(screen.getByRole('menuitem', { name: /editar/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /ajustar stock/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /desactivar/i })).toBeInTheDocument();

    // Act: abrir como operario
    unmount();
    const resOp = renderWithProviders(<MaterialsPage />, {
      route: '/materials',
      auth: { user: usuarioOperario, isAuthenticated: true, isAdmin: false },
    });
    await screen.findByText('Cemento gris');
    await resOp.user.click(screen.getByRole('button', { name: /acciones de cemento gris/i }));

    expect(screen.getByRole('menuitem', { name: /ajustar stock/i })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /editar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /desactivar/i })).not.toBeInTheDocument();
  });
});

