import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MaterialModal from '../components/materials/MaterialModal';
import materialsApi from '../api/materialsApi';

vi.mock('../api/materialsApi', () => ({
  default: {
    createMaterial: vi.fn(),
    updateMaterial: vi.fn(),
  },
}));

describe('MaterialModal (crear y editar insumos)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('no renderiza nada cuando isOpen es false', () => {
    // Arrange & Act
    const { container } = render(
      <MaterialModal isOpen={false} onClose={vi.fn()} onSuccess={vi.fn()} />,
    );

    // Assert
    expect(container).toBeEmptyDOMElement();
  });

  it('en creación mantiene deshabilitado el botón hasta ingresar el nombre', async () => {
    // Arrange
    const user = userEvent.setup();
    render(<MaterialModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);

    const submitBtn = screen.getByRole('button', { name: /registrar insumo/i });
    expect(submitBtn).toBeDisabled();

    // Act
    await user.type(screen.getByPlaceholderText(/icopor eps/i), 'Lona 600D');

    // Assert
    expect(submitBtn).toBeEnabled();
  });

  it('crea un insumo estándar (m2) limpiando espacios y avisa al completar', async () => {
    // Arrange
    materialsApi.createMaterial.mockResolvedValue({});
    const onSuccess = vi.fn();
    const onClose = vi.fn();
    const user = userEvent.setup();

    render(<MaterialModal isOpen onClose={onClose} onSuccess={onSuccess} />);

    // Act
    await user.type(screen.getByPlaceholderText(/icopor eps/i), '  Lona 600D  ');
    await user.click(screen.getByRole('button', { name: /registrar insumo/i }));

    // Assert
    expect(materialsApi.createMaterial).toHaveBeenCalledWith({
      nombre: 'Lona 600D',
      unidad_medida: 'm2',
      stock_actual: 0,
      stock_minimo: 10,
    });
    expect(onSuccess).toHaveBeenCalledWith('Insumo registrado exitosamente en el inventario.');
    expect(onClose).toHaveBeenCalled();
  });

  it('formatea unidad lineal "m" con longitud de pieza como "m (6m/und)"', async () => {
    // Arrange
    materialsApi.createMaterial.mockResolvedValue({});
    const user = userEvent.setup();

    render(<MaterialModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);

    // Act
    await user.type(screen.getByPlaceholderText(/icopor eps/i), 'Guadua');
    await user.selectOptions(screen.getByRole('combobox'), 'm');
    await user.type(screen.getByPlaceholderText(/6\.00, 3\.00/i), '6');

    expect(screen.getByText(/corresponderá a/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /registrar insumo/i }));

    // Assert
    expect(materialsApi.createMaterial).toHaveBeenCalledWith({
      nombre: 'Guadua',
      unidad_medida: 'm (6m/und)',
      stock_actual: 0,
      stock_minimo: 10,
    });
  });

  it('si se elige unidad "m" sin longitud de pieza envía "m"', async () => {
    // Arrange
    materialsApi.createMaterial.mockResolvedValue({});
    const user = userEvent.setup();

    render(<MaterialModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);

    // Act
    await user.type(screen.getByPlaceholderText(/icopor eps/i), 'Alambre');
    await user.selectOptions(screen.getByRole('combobox'), 'm');
    await user.click(screen.getByRole('button', { name: /registrar insumo/i }));

    // Assert
    expect(materialsApi.createMaterial).toHaveBeenCalledWith(
      expect.objectContaining({ unidad_medida: 'm' }),
    );
  });

  it('en modo edición precarga un insumo lineal "m (6m/und)" y actualiza por ID', async () => {
    // Arrange
    materialsApi.updateMaterial.mockResolvedValue({});
    const onSuccess = vi.fn();
    const user = userEvent.setup();
    const material = {
      id: 7,
      nombre: 'Guadua rolliza',
      unidad_medida: 'm (6m/und)',
      stock_actual: '30',
      stock_minimo: '5',
    };

    render(
      <MaterialModal
        isOpen
        onClose={vi.fn()}
        onSuccess={onSuccess}
        materialToEdit={material}
      />,
    );

    // Assert precarga
    expect(screen.getByText(/editar insumo de producción/i)).toBeInTheDocument();
    expect(screen.getByText('ID #7')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/icopor eps/i)).toHaveValue('Guadua rolliza');
    expect(screen.getByPlaceholderText(/6\.00, 3\.00/i)).toHaveValue(6);

    // Act
    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));

    // Assert
    expect(materialsApi.updateMaterial).toHaveBeenCalledWith(7, {
      nombre: 'Guadua rolliza',
      unidad_medida: 'm (6m/und)',
      stock_actual: 30,
      stock_minimo: 5,
    });
    expect(onSuccess).toHaveBeenCalledWith('Insumo actualizado correctamente.');
  });

  it('en modo edición precarga correctamente unidades no lineales (ej. kg)', async () => {
    // Arrange
    materialsApi.updateMaterial.mockResolvedValue({});
    const user = userEvent.setup();
    const material = {
      id: 3,
      nombre: 'Cemento gris',
      unidad_medida: 'kg',
      stock_actual: '120',
      stock_minimo: '20',
    };

    render(
      <MaterialModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} materialToEdit={material} />,
    );

    // Act
    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));

    // Assert
    expect(materialsApi.updateMaterial).toHaveBeenCalledWith(3, {
      nombre: 'Cemento gris',
      unidad_medida: 'kg',
      stock_actual: 120,
      stock_minimo: 20,
    });
  });

  it('muestra error 409 cuando ya existe un material con ese nombre', async () => {
    // Arrange
    materialsApi.createMaterial.mockRejectedValue({ response: { status: 409 } });
    const user = userEvent.setup();
    render(<MaterialModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);

    // Act
    await user.type(screen.getByPlaceholderText(/icopor eps/i), 'Cemento');
    await user.click(screen.getByRole('button', { name: /registrar insumo/i }));

    // Assert
    expect(
      await screen.findByText(/ya existe un material registrado con el nombre "cemento"\./i),
    ).toBeInTheDocument();
  });

  it('muestra error 422 con detalle del backend cuando los datos son inválidos', async () => {
    // Arrange
    materialsApi.createMaterial.mockRejectedValue({
      response: { status: 422, data: { detail: 'Stock mínimo inválido.' } },
    });
    const user = userEvent.setup();
    render(<MaterialModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);

    // Act
    await user.type(screen.getByPlaceholderText(/icopor eps/i), 'Arena');
    await user.click(screen.getByRole('button', { name: /registrar insumo/i }));

    // Assert
    expect(await screen.findByText(/stock mínimo inválido\./i)).toBeInTheDocument();
  });

  it('muestra mensaje por defecto en error 422 cuando no hay detail', async () => {
    // Arrange
    materialsApi.createMaterial.mockRejectedValue({ response: { status: 422, data: {} } });
    const user = userEvent.setup();
    render(<MaterialModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);

    // Act
    await user.type(screen.getByPlaceholderText(/icopor eps/i), 'Arena');
    await user.click(screen.getByRole('button', { name: /registrar insumo/i }));

    // Assert
    expect(
      await screen.findByText(/datos no válidos\. verifique los valores ingresados\./i),
    ).toBeInTheDocument();
  });

  it('muestra error 403 cuando el usuario no es administrador', async () => {
    // Arrange
    materialsApi.createMaterial.mockRejectedValue({ response: { status: 403 } });
    const user = userEvent.setup();
    render(<MaterialModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);

    // Act
    await user.type(screen.getByPlaceholderText(/icopor eps/i), 'Arena');
    await user.click(screen.getByRole('button', { name: /registrar insumo/i }));

    // Assert
    expect(
      await screen.findByText(/acceso denegado: se requiere rol administrador\./i),
    ).toBeInTheDocument();
  });

  it('muestra error de red cuando no hay respuesta del servidor', async () => {
    // Arrange
    materialsApi.createMaterial.mockRejectedValue(new Error('Network Error'));
    const user = userEvent.setup();
    render(<MaterialModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);

    // Act
    await user.type(screen.getByPlaceholderText(/icopor eps/i), 'Arena');
    await user.click(screen.getByRole('button', { name: /registrar insumo/i }));

    // Assert
    expect(
      await screen.findByText(/no se pudo conectar con el servidor backend\./i),
    ).toBeInTheDocument();
  });

  it('muestra error inesperado en códigos de estado distintos (ej. 500)', async () => {
    // Arrange
    materialsApi.createMaterial.mockRejectedValue({ response: { status: 500, data: {} } });
    const user = userEvent.setup();
    render(<MaterialModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);

    // Act
    await user.type(screen.getByPlaceholderText(/icopor eps/i), 'Arena');
    await user.click(screen.getByRole('button', { name: /registrar insumo/i }));

    // Assert
    expect(
      await screen.findByText(/error inesperado al guardar el material\./i),
    ).toBeInTheDocument();
  });

  it('cierra el modal al hacer clic en Cancelar o en el botón ✕', async () => {
    // Arrange
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<MaterialModal isOpen onClose={onClose} onSuccess={vi.fn()} />);

    // Act
    await user.click(screen.getByRole('button', { name: /cancelar/i }));
    await user.click(screen.getByTitle('Cerrar modal'));

    // Assert
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('deshabilita los botones mientras se está guardando', async () => {
    // Arrange
    materialsApi.createMaterial.mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();
    render(<MaterialModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);

    // Act
    await user.type(screen.getByPlaceholderText(/icopor eps/i), 'Arena');
    await user.click(screen.getByRole('button', { name: /registrar insumo/i }));

    // Assert
    expect(screen.getByRole('button', { name: /registrar insumo/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /cancelar/i })).toBeDisabled();
  });

  it('no cierra el modal al hacer clic dentro del contenido', async () => {
    // Arrange
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<MaterialModal isOpen onClose={onClose} onSuccess={vi.fn()} />);

    // Act
    await user.click(screen.getByText(/registrar nuevo insumo/i));

    // Assert
    expect(onClose).not.toHaveBeenCalled();
  });

  it('muestra las unidades ordenadas alfabéticamente y aplica maxLength 255 al nombre', () => {
    // Arrange & Act
    render(<MaterialModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);

    // Assert
    expect(screen.getByPlaceholderText(/icopor eps/i)).toHaveAttribute('maxlength', '255');
    const options = screen.getAllByRole('option').map((o) => o.textContent);
    expect(options[0]).toMatch(/^Kilogramos/i);
    expect(options[options.length - 1]).toMatch(/^Unidades/i);
  });
});
