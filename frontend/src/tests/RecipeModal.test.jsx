/**
 * tests/RecipeModal.test.jsx — Formulario para agregar o editar un material de una receta BOM.
 *
 * ¿Qué? Prueba crear (material + cantidad), editar (solo la cantidad), la validación de
 *       la cantidad > 0, los mensajes de error del backend y cerrar el modal.
 * ¿Para qué? La receta decide cuánto material descuenta cada pedido: una cantidad mal
 *       guardada desordena todo el inventario.
 * ¿Impacto? El backend se reemplaza con vi.mock; si cambia lo que el formulario envía
 *       o muestra, estos tests fallan.
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import recipesApi from '../api/recipesApi';
import { RecipeModal } from '../components/recipes/RecipeModal';

vi.mock('../api/recipesApi', () => ({
  default: { createRecipe: vi.fn(), updateRecipe: vi.fn() },
}));

const materiales = [
  { id: 1, nombre: 'Cemento gris', unidad_medida: 'kg' },
  { id: 2, nombre: 'Guadua', unidad_medida: 'culmo' },
];

const recetaExistente = {
  id: 9,
  material_id: 2,
  material_nombre: 'Guadua',
  unidad_medida: 'culmo',
  cantidad_por_unidad: 1.2,
};

function abrirModal(props = {}) {
  const onSuccess = vi.fn();
  const onClose = vi.fn();
  render(
    <RecipeModal
      isOpen
      onClose={onClose}
      onSuccess={onSuccess}
      tipoCasetonId={3}
      tipoCasetonNombre="Casetón de Guadua 60x60"
      materials={materiales}
      {...props}
    />,
  );
  return { user: userEvent.setup(), onSuccess, onClose };
}

describe('RecipeModal (material de una receta BOM)', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('no muestra nada cuando está cerrado', () => {
    // Act
    render(<RecipeModal isOpen={false} onClose={vi.fn()} onSuccess={vi.fn()} materials={materiales} />);

    // Assert
    expect(screen.queryByText(/agregar material a receta/i)).not.toBeInTheDocument();
  });

  it('agrega un material a la receta con la cantidad escrita', async () => {
    // Arrange
    recipesApi.createRecipe.mockResolvedValue({ id: 10 });
    const { user, onSuccess, onClose } = abrirModal();

    // Act
    await user.selectOptions(screen.getByRole('combobox'), '2');
    await user.type(screen.getByRole('spinbutton'), '2.5');
    await user.click(screen.getByRole('button', { name: /agregar a receta/i }));

    // Assert: lo que se envía, el aviso y el cierre
    expect(screen.queryByText('culmo')).not.toBeNull(); // muestra la unidad del material elegido
    expect(recipesApi.createRecipe).toHaveBeenCalledWith({
      tipo_caseton_id: 3,
      material_id: '2',
      cantidad_por_unidad: '2.5',
    });
    expect(onSuccess).toHaveBeenCalledWith('Material agregado a la receta.');
    expect(onClose).toHaveBeenCalled();
  });

  it.each([
    ['sin material', null, '2.5'],
    ['con cantidad 0', '1', '0'],
    ['con cantidad negativa', '1', '-1'],
    ['con cantidad mayor al límite', '1', '1000000'],
    ['con más de 4 decimales', '1', '2.12345'],
  ])('no deja agregar %s', async (_caso, material, cantidad) => {
    // Arrange
    const { user } = abrirModal();

    // Act
    if (material) await user.selectOptions(screen.getByRole('combobox'), material);
    await user.type(screen.getByRole('spinbutton'), cantidad);

    // Assert
    expect(screen.getByRole('button', { name: /agregar a receta/i })).toBeDisabled();
  });

  it('ordena los materiales alfabéticamente en el selector', () => {
    abrirModal({
      materials: [
        { id: 10, nombre: 'Zamak', unidad_medida: 'kg' },
        { id: 11, nombre: 'Acero', unidad_medida: 'kg' },
      ],
    });
    const opciones = screen.getAllByRole('option').map((o) => o.textContent);
    expect(opciones).toEqual(['— Seleccionar material —', 'Acero (kg)', 'Zamak (kg)']);
  });

  it('al editar, muestra el material fijo y guarda solo la cantidad nueva', async () => {
    // Arrange
    recipesApi.updateRecipe.mockResolvedValue({});
    const { user, onSuccess } = abrirModal({ recipeToEdit: recetaExistente });
    expect(screen.getByText('Editar Cantidad de Receta')).toBeInTheDocument();
    expect(screen.getByText('Guadua (culmo)')).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();

    // Act
    const cantidad = screen.getByRole('spinbutton');
    await user.clear(cantidad);
    await user.type(cantidad, '3');
    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));

    // Assert
    expect(recipesApi.updateRecipe).toHaveBeenCalledWith(9, '3');
    expect(onSuccess).toHaveBeenCalledWith('Receta actualizada correctamente.');
  });

  it.each([
    [{ response: { status: 409, data: { detail: 'Guadua ya está en esta receta.' } } }, 'Guadua ya está en esta receta.'],
    [{ response: { status: 404, data: {} } }, 'Tipo de casetón o material no encontrado.'],
    [{ response: { status: 403 } }, 'Acceso denegado: se requiere rol ADMINISTRADOR.'],
    [new Error('Network Error'), 'No se pudo conectar con el servidor backend.'],
    [{ response: { status: 500, data: {} } }, 'Error inesperado al guardar la receta.'],
  ])('muestra el error del backend (%#)', async (error, mensaje) => {
    // Arrange
    recipesApi.createRecipe.mockRejectedValue(error);
    const { user, onClose } = abrirModal();

    // Act
    await user.selectOptions(screen.getByRole('combobox'), '1');
    await user.type(screen.getByRole('spinbutton'), '1');
    await user.click(screen.getByRole('button', { name: /agregar a receta/i }));

    // Assert: el mensaje aparece y el modal NO se cierra
    expect(await screen.findByText(mensaje)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('se cierra con Cancelar, con la ✕ y con clic en el fondo, pero no con clic dentro', async () => {
    // Arrange
    const { user, onClose } = abrirModal();

    // Act + Assert
    await user.click(screen.getByText('Casetón de Guadua 60x60')); // clic dentro del modal
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: /cancelar/i }));
    await user.click(screen.getByRole('button', { name: '✕' }));
    // El fondo oscuro: formulario → tarjeta del modal → fondo
    const formulario = screen.getByRole('button', { name: /agregar a receta/i }).closest('form');
    await user.click(formulario.parentElement.parentElement);
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});
