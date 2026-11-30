import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import NewRecipeModal from '../components/recipes/NewRecipeModal';
import productTypesApi from '../api/productTypesApi';
import { renderWithProviders } from './renderWithProviders';

vi.mock('../api/productTypesApi', () => ({
  default: {
    getProductTypes: vi.fn(),
    createProductType: vi.fn(),
  },
}));

const materiales = [
  { id: 1, nombre: 'Cemento gris', unidad_medida: 'kg' },
  { id: 2, nombre: 'Arena lavada', unidad_medida: 'm3' },
];

describe('NewRecipeModal (crear producto y receta)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('mantiene el botón Guardar Receta deshabilitado hasta completar nombre y materiales', () => {
    renderWithProviders(
      <NewRecipeModal
        isOpen
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        materials={materiales}
      />,
    );

    expect(screen.getByRole('button', { name: /guardar receta/i })).toBeDisabled();
  });

  it('permite agregar múltiples materiales y envía el payload completo al guardar', async () => {
    const creado = { id: 10, nombre: 'Panel térmico', descripcion: 'Uso industrial' };
    productTypesApi.createProductType.mockResolvedValue(creado);
    const onSuccess = vi.fn();
    const onClose = vi.fn();

    const { user } = renderWithProviders(
      <NewRecipeModal
        isOpen
        onClose={onClose}
        onSuccess={onSuccess}
        materials={materiales}
      />,
    );

    await user.type(screen.getByLabelText(/nombre del producto/i), 'Panel térmico');
    await user.type(screen.getByLabelText(/descripción/i), 'Uso industrial');
    await user.selectOptions(screen.getByLabelText('Material 1'), '1');
    await user.type(screen.getByLabelText('Cantidad 1'), '2.5');

    await user.click(screen.getByRole('button', { name: /\+ agregar material/i }));
    await user.selectOptions(screen.getByLabelText('Material 2'), '2');
    await user.type(screen.getByLabelText('Cantidad 2'), '0.75');

    const submitBtn = screen.getByRole('button', { name: /guardar receta/i });
    expect(submitBtn).toBeEnabled();
    await user.click(submitBtn);

    expect(productTypesApi.createProductType).toHaveBeenCalledWith({
      nombre: 'Panel térmico',
      descripcion: 'Uso industrial',
      materiales: [
        { material_id: '1', cantidad_por_unidad: '2.5' },
        { material_id: '2', cantidad_por_unidad: '0.75' },
      ],
    });
    expect(onSuccess).toHaveBeenCalledWith(creado);
    expect(onClose).toHaveBeenCalled();
  });
});
