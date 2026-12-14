import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PurchaseModal from '../components/purchases/PurchaseModal';
import providersApi from '../api/providersApi';
import materialsApi from '../api/materialsApi';
import purchasesApi from '../api/purchasesApi';

vi.mock('../api/providersApi', () => ({
  default: { getProviders: vi.fn() },
}));

vi.mock('../api/materialsApi', () => ({
  default: { getMaterials: vi.fn() },
}));

vi.mock('../api/purchasesApi', () => ({
  default: { createPurchase: vi.fn() },
}));

const proveedores = [
  { id: 1, nombre_empresa: 'Aceros del Valle', nit: '900111222-3', activo: true },
  { id: 2, nombre_empresa: 'Proveedor Inactivo', nit: '800000000-1', activo: false },
];

const materiales = [
  { id: 10, nombre: 'Cemento gris', unidad_medida: 'kg', stock_actual: 100, activo: true },
  { id: 11, nombre: 'Arena lavada', unidad_medida: 'm3', stock_actual: 20, activo: true },
  { id: 12, nombre: 'Material Inactivo', unidad_medida: 'und', stock_actual: 0, activo: false },
];

describe('PurchaseModal (registro de compras)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    providersApi.getProviders.mockResolvedValue({ items: proveedores });
    materialsApi.getMaterials.mockResolvedValue({ items: materiales });
  });

  it('no renderiza nada cuando isOpen es false', () => {
    // Arrange & Act
    const { container } = render(
      <PurchaseModal isOpen={false} onClose={vi.fn()} onSuccess={vi.fn()} />,
    );

    // Assert
    expect(container).toBeEmptyDOMElement();
  });

  it('empieza sin datos: el botón de confirmar está bloqueado', async () => {
    // Arrange & Act
    render(<PurchaseModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);

    // Assert
    await screen.findByRole('option', { name: /aceros del valle/i });
    expect(
      screen.getByRole('button', { name: /confirmar compra & ingresar stock/i }),
    ).toBeDisabled();
  });

  it('carga únicamente proveedores y materiales activos', async () => {
    // Arrange & Act
    render(<PurchaseModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);

    // Assert
    expect(await screen.findByRole('option', { name: /aceros del valle/i })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /proveedor inactivo/i })).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: /cemento gris/i })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /material inactivo/i })).not.toBeInTheDocument();
  });

  it('muestra error si falla la carga de catálogos', async () => {
    // Arrange
    providersApi.getProviders.mockRejectedValue(new Error('Network Error'));

    // Act
    render(<PurchaseModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);

    // Assert
    expect(
      await screen.findByText(/error al cargar catálogos de proveedores o materiales/i),
    ).toBeInTheDocument();
  });

  it('permite agregar y eliminar líneas de materiales manteniendo al menos una', async () => {
    // Arrange
    const user = userEvent.setup();
    render(<PurchaseModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);
    await screen.findByRole('option', { name: /cemento gris/i });

    // Assert: inicialmente hay 1 material y el botón eliminar está deshabilitado
    expect(screen.getByText('1 material')).toBeInTheDocument();
    expect(screen.getByTitle('Eliminar fila')).toBeDisabled();

    // Act: agregar segunda fila y luego eliminarla
    await user.click(screen.getByRole('button', { name: /agregar material/i }));
    expect(screen.getByText('2 materiales')).toBeInTheDocument();
    expect(screen.getByLabelText('Material de la línea 2')).toBeInTheDocument();

    const deleteButtons = screen.getAllByTitle('Eliminar fila');
    await user.click(deleteButtons[1]);

    // Assert
    expect(screen.getByText('1 material')).toBeInTheDocument();
    expect(screen.queryByLabelText('Material de la línea 2')).not.toBeInTheDocument();
  });

  it('calcula subtotales y total en pesos al ingresar cantidad y precio', async () => {
    // Arrange
    const user = userEvent.setup();
    render(<PurchaseModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);
    await screen.findByRole('option', { name: /cemento gris/i });
    // ¿Qué? Espera a que el modal mueva el foco al campo Proveedor (lo hace 80 ms después de abrir).
    // ¿Para qué? Si ese salto de foco ocurre mientras user.type escribe, el resto de los dígitos
    //            cae en otro campo y el total no da $50.000: el test fallaba a veces (CI de develop).
    // ¿Impacto? El test deja de depender de la velocidad de la máquina.
    await waitFor(() => expect(screen.getByLabelText(/proveedor/i)).toHaveFocus());

    // Act
    await user.type(screen.getByLabelText('Cantidad de la línea 1'), '10');
    await user.type(screen.getByLabelText('Precio unitario de la línea 1'), '5000');

    // Assert
    const totales = screen.getAllByText(/\$\s*50\.000/);
    expect(totales.length).toBeGreaterThanOrEqual(2);
  });

  it('muestra el stock actual al seleccionar un material', async () => {
    // Arrange
    const user = userEvent.setup();
    render(<PurchaseModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);
    await screen.findByRole('option', { name: /cemento gris/i });

    // Act
    await user.selectOptions(screen.getByLabelText('Material de la línea 1'), '10');

    // Assert
    expect(screen.getByText(/stock actual: 100 kg/i)).toBeInTheDocument();
  });

  it('envía el payload correcto al confirmar y cierra el modal con el código de compra', async () => {
    // Arrange
    purchasesApi.createPurchase.mockResolvedValue({ codigo_compra: 'COM-2026-00015' });
    const onSuccess = vi.fn();
    const onClose = vi.fn();
    const user = userEvent.setup();

    render(<PurchaseModal isOpen onClose={onClose} onSuccess={onSuccess} />);
    await screen.findByRole('option', { name: /aceros del valle/i });

    // Act
    await user.selectOptions(screen.getByLabelText(/proveedor/i), '1');
    const fechaInput = screen.getByLabelText(/fecha de compra/i);
    await user.clear(fechaInput);
    await user.type(fechaInput, '2026-11-30');
    await user.type(screen.getByLabelText(/observaciones/i), '  Factura FE-123  ');
    await user.selectOptions(screen.getByLabelText('Material de la línea 1'), '10');
    await user.type(screen.getByLabelText('Cantidad de la línea 1'), '25');
    await user.type(screen.getByLabelText('Precio unitario de la línea 1'), '12000');

    const submitBtn = screen.getByRole('button', { name: /confirmar compra & ingresar stock/i });
    expect(submitBtn).toBeEnabled();
    await user.click(submitBtn);

    // Assert
    expect(purchasesApi.createPurchase).toHaveBeenCalledWith({
      proveedor_id: 1,
      fecha_compra: '2026-11-30',
      items: [{ material_id: 10, cantidad: 25, precio_unitario: 12000 }],
      observaciones: 'Factura FE-123',
    });
    expect(onSuccess).toHaveBeenCalledWith(
      'Orden de compra COM-2026-00015 registrada exitosamente con ingreso a inventario.',
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('envía observaciones null si está vacío y usa mensaje genérico sin codigo_compra', async () => {
    // Arrange
    purchasesApi.createPurchase.mockResolvedValue({});
    const onSuccess = vi.fn();
    const user = userEvent.setup();

    render(<PurchaseModal isOpen onClose={vi.fn()} onSuccess={onSuccess} />);
    await screen.findByRole('option', { name: /aceros del valle/i });

    // Act
    await user.selectOptions(screen.getByLabelText(/proveedor/i), '1');
    await user.selectOptions(screen.getByLabelText('Material de la línea 1'), '11');
    await user.type(screen.getByLabelText('Cantidad de la línea 1'), '5');
    await user.type(screen.getByLabelText('Precio unitario de la línea 1'), '0');
    await user.click(screen.getByRole('button', { name: /confirmar compra & ingresar stock/i }));

    // Assert
    expect(purchasesApi.createPurchase).toHaveBeenCalledWith(
      expect.objectContaining({ observaciones: null }),
    );
    expect(onSuccess).toHaveBeenCalledWith('Orden de compra registrada exitosamente.');
  });

  it('muestra error de cadena cuando el backend rechaza con detail string', async () => {
    // Arrange
    purchasesApi.createPurchase.mockRejectedValue({
      response: { data: { detail: 'El proveedor seleccionado está inactivo.' } },
    });
    const user = userEvent.setup();
    render(<PurchaseModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);
    await screen.findByRole('option', { name: /aceros del valle/i });

    // Act
    await user.selectOptions(screen.getByLabelText(/proveedor/i), '1');
    await user.selectOptions(screen.getByLabelText('Material de la línea 1'), '10');
    await user.type(screen.getByLabelText('Cantidad de la línea 1'), '2');
    await user.type(screen.getByLabelText('Precio unitario de la línea 1'), '100');
    await user.click(screen.getByRole('button', { name: /confirmar compra & ingresar stock/i }));

    // Assert
    expect(
      await screen.findByText(/el proveedor seleccionado está inactivo\./i),
    ).toBeInTheDocument();
  });

  it('muestra errores de validación cuando el backend retorna detail como arreglo (422)', async () => {
    // Arrange
    purchasesApi.createPurchase.mockRejectedValue({
      response: { data: { detail: [{ msg: 'cantidad inválida' }, { msg: 'precio inválido' }] } },
    });
    const user = userEvent.setup();
    render(<PurchaseModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);
    await screen.findByRole('option', { name: /aceros del valle/i });

    // Act
    await user.selectOptions(screen.getByLabelText(/proveedor/i), '1');
    await user.selectOptions(screen.getByLabelText('Material de la línea 1'), '10');
    await user.type(screen.getByLabelText('Cantidad de la línea 1'), '2');
    await user.type(screen.getByLabelText('Precio unitario de la línea 1'), '100');
    await user.click(screen.getByRole('button', { name: /confirmar compra & ingresar stock/i }));

    // Assert
    expect(await screen.findByText(/cantidad inválida, precio inválido/i)).toBeInTheDocument();
  });

  it('muestra el mensaje de red cuando no hay respuesta del servidor', async () => {
    // Arrange
    purchasesApi.createPurchase.mockRejectedValue(new Error('Network Error'));
    const user = userEvent.setup();
    render(<PurchaseModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);
    await screen.findByRole('option', { name: /aceros del valle/i });

    // Act
    await user.selectOptions(screen.getByLabelText(/proveedor/i), '1');
    await user.selectOptions(screen.getByLabelText('Material de la línea 1'), '10');
    await user.type(screen.getByLabelText('Cantidad de la línea 1'), '2');
    await user.type(screen.getByLabelText('Precio unitario de la línea 1'), '100');
    await user.click(screen.getByRole('button', { name: /confirmar compra & ingresar stock/i }));

    // Assert
    expect(await screen.findByText(/network error/i)).toBeInTheDocument();
  });

  it('limpia el mensaje de error de API cuando el usuario edita una línea', async () => {
    // Arrange
    purchasesApi.createPurchase.mockRejectedValue(new Error('Error temporal'));
    const user = userEvent.setup();
    render(<PurchaseModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);
    await screen.findByRole('option', { name: /aceros del valle/i });

    await user.selectOptions(screen.getByLabelText(/proveedor/i), '1');
    await user.selectOptions(screen.getByLabelText('Material de la línea 1'), '10');
    await user.type(screen.getByLabelText('Cantidad de la línea 1'), '2');
    await user.type(screen.getByLabelText('Precio unitario de la línea 1'), '100');
    await user.click(screen.getByRole('button', { name: /confirmar compra & ingresar stock/i }));
    await screen.findByText(/error temporal/i);

    // Act
    await user.type(screen.getByLabelText('Cantidad de la línea 1'), '0');

    // Assert
    expect(screen.queryByText(/error temporal/i)).not.toBeInTheDocument();
  });

  it('muestra estado de envío "Procesando Ingreso..." mientras se guarda', async () => {
    // Arrange
    purchasesApi.createPurchase.mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();
    render(<PurchaseModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);
    await screen.findByRole('option', { name: /aceros del valle/i });

    // Act
    await user.selectOptions(screen.getByLabelText(/proveedor/i), '1');
    await user.selectOptions(screen.getByLabelText('Material de la línea 1'), '10');
    await user.type(screen.getByLabelText('Cantidad de la línea 1'), '2');
    await user.type(screen.getByLabelText('Precio unitario de la línea 1'), '100');
    await user.click(screen.getByRole('button', { name: /confirmar compra & ingresar stock/i }));

    // Assert
    expect(await screen.findByText(/procesando ingreso\.\.\./i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /cancelar/i })).toBeDisabled();
  });

  it('cierra al hacer clic en Cancelar o en ✕', async () => {
    // Arrange
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<PurchaseModal isOpen onClose={onClose} onSuccess={vi.fn()} />);
    await screen.findByRole('option', { name: /aceros del valle/i });

    // Act
    await user.click(screen.getByRole('button', { name: /cancelar/i }));
    await user.click(screen.getByRole('button', { name: '✕' }));

    // Assert
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  // ── Revisión del proyecto (#209) ─────────────────────────────────────────────
  it('muestra los materiales en orden alfabético', async () => {
    render(<PurchaseModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);
    const lista = screen.getByLabelText('Material de la línea 1');
    await within(lista).findByRole('option', { name: /cemento gris/i });

    const opciones = within(lista).getAllByRole('option').slice(1).map((o) => o.textContent);
    expect(opciones).toEqual(['Arena lavada (m3)', 'Cemento gris (kg)']);
  });

  it('llega con los materiales faltantes ya cargados y el precio vacío', async () => {
    // Arrange: el material 99 no vino entre los 100 primeros: se agrega igual a la lista.
    const sugeridos = [
      { material_id: 10, material_nombre: 'Cemento gris', unidad_medida: 'kg', cantidad: 88 },
      { material_id: 99, material_nombre: 'Varilla 3/8', unidad_medida: 'm', cantidad: 13 },
    ];
    render(<PurchaseModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} initialItems={sugeridos} />);
    await screen.findByRole('option', { name: /aceros del valle/i });

    // Assert
    expect(screen.getByRole('status')).toHaveTextContent(/se cargaron 2 material\(es\) faltante\(s\)/i);
    expect(screen.getByLabelText('Material de la línea 1')).toHaveValue('10');
    expect(screen.getByLabelText('Cantidad de la línea 1')).toHaveValue(88);
    expect(screen.getByLabelText('Material de la línea 2')).toHaveValue('99');
    expect(screen.getByLabelText('Cantidad de la línea 2')).toHaveValue(13);
    expect(screen.getByLabelText('Precio unitario de la línea 1')).toHaveValue(null);
  });

  it.each([
    ['1000000000', '5'], // cantidad que no cabe en NUMERIC(12,3)
    ['1.2345', '5'], // 4 decimales en la cantidad
    ['2', '10.555'], // 3 decimales en el precio (NUMERIC(12,2))
  ])('cantidad %s y precio %s bloquean el registro', async (cantidad, precio) => {
    const user = userEvent.setup();
    render(<PurchaseModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);
    await screen.findByRole('option', { name: /aceros del valle/i });
    await waitFor(() => expect(screen.getByLabelText(/proveedor/i)).toHaveFocus());

    await user.selectOptions(screen.getByLabelText(/proveedor/i), '1');
    await user.selectOptions(screen.getByLabelText('Material de la línea 1'), '10');
    await user.type(screen.getByLabelText('Cantidad de la línea 1'), cantidad);
    await user.type(screen.getByLabelText('Precio unitario de la línea 1'), precio);

    expect(screen.getByRole('button', { name: /confirmar compra/i })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: /confirmar compra/i }));
    expect(purchasesApi.createPurchase).not.toHaveBeenCalled();
  });

  it('las observaciones no pasan de 500 caracteres', async () => {
    const user = userEvent.setup();
    render(<PurchaseModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />);
    await screen.findByRole('option', { name: /aceros del valle/i });
    await waitFor(() => expect(screen.getByLabelText(/proveedor/i)).toHaveFocus());
    const campo = screen.getByLabelText(/observaciones/i);

    await user.click(campo);
    await user.paste('x'.repeat(600));

    expect(campo.value).toHaveLength(500);
    expect(screen.getByText('500 / 500 caracteres')).toBeInTheDocument();
  });
});
