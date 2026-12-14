import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RecipePreviewModal from '../components/orders/RecipePreviewModal';
import ordersApi from '../api/ordersApi';

vi.mock('../api/ordersApi', () => ({
  default: {
    getRecipePreview: vi.fn(),
  },
}));

const pedido = {
  id: 12,
  codigo_pedido: 'PED-2026-00012',
  tipo_caseton_nombre: 'Lona',
  cantidad: 10,
};

const previewFactible = {
  es_factible: true,
  items: [
    {
      material_id: 1,
      material_nombre: 'Lona 600D',
      unidad_medida: 'm2',
      cantidad_requerida: 20,
      stock_disponible: 50,
      deficit: 0,
      suficiente: true,
    },
  ],
};

const previewDeficit = {
  es_factible: false,
  resumen_deficits: ['Lona 600D: faltan 10 m2'],
  items: [
    {
      material_id: 1,
      material_nombre: 'Lona 600D',
      unidad_medida: 'm2',
      cantidad_requerida: 20,
      stock_disponible: 10,
      deficit: 10,
      suficiente: false,
    },
  ],
};

describe('RecipePreviewModal (previsualización BOM)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('no renderiza nada cuando isOpen es false', () => {
    // Arrange & Act
    const { container } = render(
      <RecipePreviewModal
        order={pedido}
        isOpen={false}
        onClose={vi.fn()}
        onConfirmStart={vi.fn()}
        isStarting={false}
      />,
    );

    // Assert
    expect(container).toBeEmptyDOMElement();
  });

  it('muestra el indicador de carga mientras consulta la receta', () => {
    // Arrange
    ordersApi.getRecipePreview.mockReturnValue(new Promise(() => {}));

    // Act
    render(
      <RecipePreviewModal
        order={pedido}
        isOpen
        onClose={vi.fn()}
        onConfirmStart={vi.fn()}
        isStarting={false}
      />,
    );

    // Assert
    expect(screen.getByText(/calculando explosión de materiales bom/i)).toBeInTheDocument();
  });

  it('con stock suficiente muestra el banner verde, habilita confirmar y llama onConfirmStart', async () => {
    // Arrange
    ordersApi.getRecipePreview.mockResolvedValue(previewFactible);
    const onConfirmStart = vi.fn();
    const user = userEvent.setup();

    render(
      <RecipePreviewModal
        order={pedido}
        isOpen
        onClose={vi.fn()}
        onConfirmStart={onConfirmStart}
        isStarting={false}
      />,
    );

    // Assert
    expect(await screen.findByText(/stock suficiente — producción factible/i)).toBeInTheDocument();
    expect(screen.getByText('Lona 600D')).toBeInTheDocument();
    expect(screen.getByText('✓ Suficiente')).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', { name: /confirmar inicio de producción/i });
    expect(confirmBtn).toBeEnabled();

    // Act
    await user.click(confirmBtn);

    // Assert
    expect(onConfirmStart).toHaveBeenCalledWith(pedido);
  });

  it('soporta la forma alternativa es_viable y materiales en la respuesta', async () => {
    // Arrange
    ordersApi.getRecipePreview.mockResolvedValue({
      es_viable: true,
      materiales: [
        {
          material_id: 2,
          material_nombre: 'Cemento gris',
          unidad_medida: 'kg',
          cantidad_total_requerida: 15,
          stock_actual: 30,
          deficit: 0,
          suficiente: true,
        },
      ],
    });

    // Act
    render(
      <RecipePreviewModal
        order={pedido}
        isOpen
        onClose={vi.fn()}
        onConfirmStart={vi.fn()}
        isStarting={false}
      />,
    );

    // Assert
    expect(await screen.findByText('Cemento gris')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /confirmar inicio de producción/i }),
    ).toBeEnabled();
  });

  it('con déficit de material lista lo que falta y bloquea el botón de confirmar', async () => {
    // Arrange
    ordersApi.getRecipePreview.mockResolvedValue(previewDeficit);

    // Act
    render(
      <RecipePreviewModal
        order={pedido}
        isOpen
        onClose={vi.fn()}
        onConfirmStart={vi.fn()}
        isStarting={false}
      />,
    );

    // Assert
    expect(await screen.findByText(/déficit de materiales detectado/i)).toBeInTheDocument();
    expect(screen.getByText(/lona 600d: faltan 10 m2/i)).toBeInTheDocument();
    expect(screen.getByText('✗ Déficit')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /confirmar inicio de producción/i }),
    ).toBeDisabled();
  });

  it('con es_viable en false bloquea el botón de confirmar', async () => {
    // Arrange
    ordersApi.getRecipePreview.mockResolvedValue({ es_viable: false, items: [] });

    // Act
    render(
      <RecipePreviewModal
        order={pedido}
        isOpen
        onClose={vi.fn()}
        onConfirmStart={vi.fn()}
        isStarting={false}
      />,
    );

    // Assert
    expect(await screen.findByText(/déficit de materiales detectado/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /confirmar inicio de producción/i }),
    ).toBeDisabled();
  });

  it('si falla la consulta con detalle del servidor muestra el error y mantiene bloqueado confirmar', async () => {
    // Arrange
    ordersApi.getRecipePreview.mockRejectedValue({
      response: { data: { detail: 'Pedido sin receta configurada.' } },
    });

    // Act
    render(
      <RecipePreviewModal
        order={pedido}
        isOpen
        onClose={vi.fn()}
        onConfirmStart={vi.fn()}
        isStarting={false}
      />,
    );

    // Assert
    expect(await screen.findByText(/pedido sin receta configurada\./i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /confirmar inicio de producción/i }),
    ).toBeDisabled();
  });

  it('si falla la consulta sin detalle muestra mensaje genérico y mantiene bloqueado confirmar', async () => {
    // Arrange
    ordersApi.getRecipePreview.mockRejectedValue(new Error('Network Error'));

    // Act
    render(
      <RecipePreviewModal
        order={pedido}
        isOpen
        onClose={vi.fn()}
        onConfirmStart={vi.fn()}
        isStarting={false}
      />,
    );

    // Assert
    expect(
      await screen.findByText(/no se pudo cargar la previsualización de la receta bom\./i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /confirmar inicio de producción/i }),
    ).toBeDisabled();
  });

  it('ya no tiene botón "Cancelar": se cierra con × o con Escape (revisión, #209)', async () => {
    // Arrange
    ordersApi.getRecipePreview.mockResolvedValue(previewFactible);
    const onClose = vi.fn();
    const user = userEvent.setup();

    render(
      <RecipePreviewModal
        order={pedido}
        isOpen
        onClose={onClose}
        onConfirmStart={vi.fn()}
        isStarting={false}
      />,
    );
    await screen.findByText(/stock suficiente/i);

    // Assert: el botón Cancelar ya no existe
    expect(screen.queryByRole('button', { name: /cancelar/i })).not.toBeInTheDocument();

    // Act
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    await user.keyboard('{Escape}');

    // Assert
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('muestra "Iniciando Producción..." y deshabilita botones cuando isStarting es true', async () => {
    // Arrange
    ordersApi.getRecipePreview.mockResolvedValue(previewFactible);

    // Act
    render(
      <RecipePreviewModal
        order={pedido}
        isOpen
        onClose={vi.fn()}
        onConfirmStart={vi.fn()}
        isStarting
      />,
    );

    // Assert
    expect(await screen.findByText(/iniciando producción\.\.\./i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /iniciando producción/i })).toBeDisabled();
  });

  // ── Revisión del proyecto (#209): atajo "Comprar materiales faltantes" ──────────
  const previewConMinimo = {
    es_viable: false,
    materiales: [
      { material_id: 1, material_nombre: 'Lona 600D', unidad_medida: 'm2', deficit: 30, stock_minimo: 50, suficiente: false },
      { material_id: 2, material_nombre: 'Guadua', unidad_medida: 'und', deficit: 0, stock_minimo: 5, suficiente: true },
    ],
  };

  it('con déficit, el administrador puede comprar lo que falta con la cantidad sugerida', async () => {
    // Arrange
    ordersApi.getRecipePreview.mockResolvedValue(previewConMinimo);
    const onBuyMissing = vi.fn();
    const user = userEvent.setup();
    render(
      <RecipePreviewModal order={pedido} isOpen onClose={vi.fn()} onConfirmStart={vi.fn()} isStarting={false} onBuyMissing={onBuyMissing} />,
    );

    // Act
    await user.click(await screen.findByRole('button', { name: /comprar materiales faltantes/i }));

    // Assert: solo la Lona (la Guadua alcanza); (30 + 50) × 1,10 = 88
    expect(onBuyMissing).toHaveBeenCalledWith([
      { material_id: 1, material_nombre: 'Lona 600D', unidad_medida: 'm2', cantidad: 88 },
    ]);
  });

  it('sin onBuyMissing (operario) no aparece el botón de comprar', async () => {
    ordersApi.getRecipePreview.mockResolvedValue(previewConMinimo);
    render(<RecipePreviewModal order={pedido} isOpen onClose={vi.fn()} onConfirmStart={vi.fn()} isStarting={false} />);

    await screen.findByText(/déficit de materiales detectado/i);

    expect(screen.queryByRole('button', { name: /comprar materiales faltantes/i })).not.toBeInTheDocument();
  });

  it('con stock suficiente no aparece el botón de comprar y confirmar es verde', async () => {
    ordersApi.getRecipePreview.mockResolvedValue(previewFactible);
    render(
      <RecipePreviewModal order={pedido} isOpen onClose={vi.fn()} onConfirmStart={vi.fn()} isStarting={false} onBuyMissing={vi.fn()} />,
    );

    const confirmar = await screen.findByRole('button', { name: /confirmar inicio de producción/i });

    expect(screen.queryByRole('button', { name: /comprar materiales faltantes/i })).not.toBeInTheDocument();
    expect(confirmar).toHaveStyle({ backgroundColor: '#16a34a' });
  });
});
