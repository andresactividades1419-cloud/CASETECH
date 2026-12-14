import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RecipesPage from '../pages/RecipesPage';
import recipesApi from '../api/recipesApi';
import materialsApi from '../api/materialsApi';
import productTypesApi from '../api/productTypesApi';
import { renderWithProviders, usuarioAdmin } from './renderWithProviders';

vi.mock('../api/recipesApi', () => ({
  default: {
    getRecipes: vi.fn(),
    createRecipe: vi.fn(),
    updateRecipe: vi.fn(),
    deleteRecipe: vi.fn(),
  },
}));

vi.mock('../api/materialsApi', () => ({
  default: {
    getMaterials: vi.fn(),
  },
}));

vi.mock('../api/productTypesApi', () => ({
  default: {
    getProductTypes: vi.fn(),
    createProductType: vi.fn(),
  },
}));

const tipos = [
  { id: 1, nombre: 'Lona' },
  { id: 2, nombre: 'Guadua' },
];

const materiales = [
  { id: 10, nombre: 'Cemento gris', unidad_medida: 'kg' },
  { id: 11, nombre: 'Lona 600D', unidad_medida: 'm2' },
];

const recetaLona = {
  id: 50,
  tipo_caseton_id: 1,
  material_id: 11,
  material_nombre: 'Lona 600D',
  cantidad_por_unidad: '2.5',
  unidad_medida: 'm2',
};

function abrirPagina() {
  return renderWithProviders(<RecipesPage />, {
    route: '/recipes',
    auth: { user: usuarioAdmin, isAuthenticated: true, isAdmin: true },
  });
}

describe('RecipesPage (Recetas BOM)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    productTypesApi.getProductTypes.mockResolvedValue({ items: tipos });
    materialsApi.getMaterials.mockResolvedValue({ items: materiales });
    recipesApi.getRecipes.mockResolvedValue({ items: [recetaLona] });
  });

  it('muestra las pestañas ordenadas A-Z y carga la receta del primero', async () => {
    // Arrange & Act
    abrirPagina();

    // Assert: Guadua aparece antes que Lona en orden alfabético
    const guaduaTab = await screen.findByRole('button', { name: 'Guadua' });
    const lonaTab = screen.getByRole('button', { name: 'Lona' });
    expect(guaduaTab.compareDocumentPosition(lonaTab) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(await screen.findByText('Lona 600D')).toBeInTheDocument();
    expect(screen.getByText('2.5')).toBeInTheDocument();
  });

  it('cambia de pestaña y consulta las recetas del nuevo tipo', async () => {
    // Arrange
    recipesApi.getRecipes
      .mockResolvedValueOnce({ items: [recetaLona] })
      .mockResolvedValueOnce({ items: [] });
    const { user } = abrirPagina();
    await screen.findByText('Lona 600D');

    // Act
    await user.click(screen.getByRole('button', { name: 'Lona' }));

    // Assert
    expect(recipesApi.getRecipes).toHaveBeenCalledWith({ tipo_caseton_id: 1 });
    expect(
      await screen.findByText(/lona todavía no tiene materiales en su receta/i),
    ).toBeInTheDocument();
  });

  it('muestra estado vacío cuando la receta no tiene materiales', async () => {
    // Arrange
    recipesApi.getRecipes.mockResolvedValue({ items: [] });

    // Act
    abrirPagina();

    // Assert
    expect(
      await screen.findByText(/guadua todavía no tiene materiales en su receta/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /\+ agregar el primer material/i }),
    ).toBeInTheDocument();
  });

  it('muestra error si falla la carga de recetas', async () => {
    // Arrange
    recipesApi.getRecipes.mockRejectedValue(new Error('Server down'));

    // Act
    abrirPagina();

    // Assert
    expect(
      await screen.findByText(/no se pudo cargar la receta de este tipo de casetón/i),
    ).toBeInTheDocument();
  });

  it('si falla la carga de tipos de producto registra el error sin romper la pantalla', async () => {
    // Arrange
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    productTypesApi.getProductTypes.mockRejectedValue(new Error('Network error'));

    // Act
    abrirPagina();

    // Assert
    await vi.waitFor(() => {
      expect(errorSpy).toHaveBeenCalled();
    });
    expect(screen.getByText(/recetas bom/i)).toBeInTheDocument();
    errorSpy.mockRestore();
  });

  it('permite agregar un material a la receta activa mediante el modal', async () => {
    // Arrange
    recipesApi.createRecipe.mockResolvedValue({});
    const { user } = abrirPagina();
    await screen.findByText('Lona 600D');

    // Act
    await user.click(screen.getByRole('button', { name: /agregar material/i }));
    await user.selectOptions(screen.getByRole('combobox'), '10');
    await user.type(screen.getByPlaceholderText(/ej: 2\.5/i), '4');
    await user.click(screen.getByRole('button', { name: /agregar a receta/i }));

    // Assert
    expect(recipesApi.createRecipe).toHaveBeenCalledWith({
      tipo_caseton_id: 2,
      material_id: '10',
      cantidad_por_unidad: '4',
    });
    expect(await screen.findByText(/material agregado a la receta/i)).toBeInTheDocument();
  });

  it('permite editar la cantidad de un material existente desde el menú de acciones', async () => {
    // Arrange
    recipesApi.updateRecipe.mockResolvedValue({});
    const { user } = abrirPagina();
    await screen.findByText('Lona 600D');

    // Act
    await user.click(screen.getByRole('button', { name: /acciones de lona 600d/i }));
    await user.click(screen.getByRole('menuitem', { name: /editar cantidad/i }));
    const input = screen.getByPlaceholderText(/ej: 2\.5/i);
    await user.clear(input);
    await user.type(input, '3.5');
    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));

    // Assert
    expect(recipesApi.updateRecipe).toHaveBeenCalledWith(50, '3.5');
    expect(await screen.findByText(/receta actualizada correctamente/i)).toBeInTheDocument();
  });

  it('ordena las filas de la receta alfabéticamente por material', async () => {
    // Arrange
    recipesApi.getRecipes.mockResolvedValue({
      items: [
        recetaLona,
        {
          id: 51,
          tipo_caseton_id: 2,
          material_id: 10,
          material_nombre: 'Cemento gris',
          cantidad_por_unidad: '1.2',
          unidad_medida: 'kg',
        },
      ],
    });

    // Act
    abrirPagina();
    await screen.findByText('Cemento gris');

    // Assert
    const filas = screen.getAllByRole('row').slice(1);
    expect(filas[0]).toHaveTextContent('Cemento gris');
    expect(filas[1]).toHaveTextContent('Lona 600D');
  });

  it('abre el modal Nueva Receta y selecciona el producto recién creado', async () => {
    // Arrange
    productTypesApi.createProductType.mockResolvedValue({ id: 9, nombre: 'Panel Nuevo' });
    const { user } = abrirPagina();
    await screen.findByText('Lona 600D');

    // Act
    await user.click(screen.getByRole('button', { name: /nueva receta/i }));
    await user.type(screen.getByLabelText(/nombre del producto/i), 'Panel Nuevo');
    await user.selectOptions(screen.getByLabelText('Material 1'), '10');
    await user.type(screen.getByLabelText('Cantidad 1'), '1.5');
    await user.click(screen.getByRole('button', { name: /guardar receta/i }));

    // Assert
    expect(
      await screen.findByText(/producto "panel nuevo" y su receta creados correctamente/i),
    ).toBeInTheDocument();
    expect(recipesApi.getRecipes).toHaveBeenCalledWith({ tipo_caseton_id: 9 });
  });

  it('quitar un material pide confirmación desde el menú y luego lo elimina con el ID correcto', async () => {
    // Arrange
    recipesApi.deleteRecipe.mockResolvedValue(true);
    const { user } = abrirPagina();
    await screen.findByText('Lona 600D');

    // Act: cancelar primero, luego confirmar
    await user.click(screen.getByRole('button', { name: /acciones de lona 600d/i }));
    await user.click(screen.getByRole('menuitem', { name: /quitar de la receta/i }));
    await user.click(screen.getByRole('button', { name: /cancelar/i }));
    expect(recipesApi.deleteRecipe).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /acciones de lona 600d/i }));
    await user.click(screen.getByRole('menuitem', { name: /quitar de la receta/i }));
    await user.click(screen.getByRole('button', { name: /confirmar/i }));

    // Assert
    expect(recipesApi.deleteRecipe).toHaveBeenCalledWith(50);
    expect(await screen.findByText(/material eliminado de la receta/i)).toBeInTheDocument();
  });

  it('muestra toast de error si falla la eliminación de un material', async () => {
    // Arrange
    recipesApi.deleteRecipe.mockRejectedValue({
      response: { data: { detail: 'No se pudo eliminar la línea.' } },
    });
    const { user } = abrirPagina();
    await screen.findByText('Lona 600D');

    // Act
    await user.click(screen.getByRole('button', { name: /acciones de lona 600d/i }));
    await user.click(screen.getByRole('menuitem', { name: /quitar de la receta/i }));
    await user.click(screen.getByRole('button', { name: /confirmar/i }));

    // Assert
    expect(await screen.findByText(/no se pudo eliminar la línea\./i)).toBeInTheDocument();
  });
});
