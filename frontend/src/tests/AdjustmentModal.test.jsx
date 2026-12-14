import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdjustmentModal } from '../components/adjustments/AdjustmentModal';
import materialsApi from '../api/materialsApi';
import adjustmentsApi from '../api/adjustmentsApi';
import { renderWithProviders } from './renderWithProviders';

vi.mock('../api/materialsApi', () => ({
  default: { getMaterials: vi.fn() },
}));
vi.mock('../api/adjustmentsApi', () => ({
  default: { createAdjustment: vi.fn() },
}));

const materialesMock = [
  { id: 1, nombre: 'Lona 600D', unidad_medida: 'm2', stock_actual: '50', activo: true },
  { id: 2, nombre: 'Ángulo metálico', unidad_medida: 'm', stock_actual: '30', activo: true },
  { id: 3, nombre: 'Cemento gris', unidad_medida: 'kg', stock_actual: '100', activo: true },
];

describe('AdjustmentModal (caracteres en motivo y buscador de materiales)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    materialsApi.getMaterials.mockResolvedValue({ items: materialesMock });
  });

  it('no renderiza nada cuando isOpen es false', () => {
    // Arrange & Act
    const { container } = renderWithProviders(
      <AdjustmentModal isOpen={false} onClose={vi.fn()} onSuccess={vi.fn()} />,
    );

    // Assert
    expect(container).toBeEmptyDOMElement();
  });

  it('mantiene el botón deshabilitado hasta tener material, cantidad > 0 y al menos 10 caracteres en motivo', async () => {
    // Arrange
    const { user } = renderWithProviders(
      <AdjustmentModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />,
    );
    await screen.findByRole('option', { name: /lona 600d/i });

    const submitBtn = screen.getByRole('button', { name: /enviar solicitud/i });
    expect(submitBtn).toBeDisabled();

    // Act: seleccionar material y cantidad, motivo corto (< 10)
    await user.selectOptions(screen.getByLabelText(/materia prima/i), '1');
    await user.type(screen.getByPlaceholderText(/ej\. 15\.500/i), '5');
    await user.type(screen.getByLabelText(/justificación \/ motivo/i), 'Corto');
    expect(submitBtn).toBeDisabled();

    // Act: completar 10+ caracteres
    await user.type(screen.getByLabelText(/justificación \/ motivo/i), ' suficiente');

    // Assert
    expect(submitBtn).toBeEnabled();
  });

  it('no deja escribir más de 500 caracteres en el motivo', async () => {
    // Arrange
    const { user } = renderWithProviders(
      <AdjustmentModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} initialMaterialId={1} />,
    );
    await screen.findByRole('option', { name: /lona 600d/i });
    const textarea = screen.getByLabelText(/justificación \/ motivo/i);
    const texto600 = 'a'.repeat(600);

    // Act
    await user.click(textarea);
    await user.paste(texto600);

    // Assert: maxLength={500} trunca a 500 caracteres
    expect(textarea).toHaveValue('a'.repeat(500));
    expect(screen.getByText('500 / 500 caracteres')).toBeInTheDocument();
  });

  it('permite enviar un motivo de 80 palabras si tiene menos de 500 caracteres (#194)', async () => {
    // Arrange: 80 palabras de 3 letras con espacio = 319 caracteres (< 500)
    adjustmentsApi.createAdjustment.mockResolvedValue({ id: 99 });
    const onSuccess = vi.fn();
    const { user } = renderWithProviders(
      <AdjustmentModal isOpen onClose={vi.fn()} onSuccess={onSuccess} initialMaterialId={1} />,
    );
    await screen.findByRole('option', { name: /lona 600d/i });
    await user.type(screen.getByPlaceholderText(/ej\. 15\.500/i), '4');
    const motivo80Palabras = Array.from({ length: 80 }, () => 'abc').join(' ');

    // Act
    await user.click(screen.getByLabelText(/justificación \/ motivo/i));
    await user.paste(motivo80Palabras);
    const submitBtn = screen.getByRole('button', { name: /enviar solicitud/i });
    expect(submitBtn).toBeEnabled();
    await user.click(submitBtn);

    // Assert
    expect(adjustmentsApi.createAdjustment).toHaveBeenCalledWith({
      material_id: 1,
      tipo: 'MERMA',
      cantidad: 4,
      motivo: motivo80Palabras,
    });
    expect(onSuccess).toHaveBeenCalled();
  });

  it('ordena las opciones de materia prima alfabéticamente A → Z', async () => {
    // Arrange & Act
    renderWithProviders(
      <AdjustmentModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />,
    );
    await screen.findByRole('option', { name: /ángulo metálico/i });

    // Assert: Ángulo metálico -> Cemento gris -> Lona 600D
    const options = screen
      .getAllByRole('option')
      .map((o) => o.textContent)
      .filter((t) => !t.startsWith('--'));
    expect(options[0]).toMatch(/ángulo metálico/i);
    expect(options[1]).toMatch(/cemento gris/i);
    expect(options[2]).toMatch(/lona 600d/i);
  });

  it('filtra materiales sin distinguir mayúsculas ni tildes', async () => {
    // Arrange
    const { user } = renderWithProviders(
      <AdjustmentModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />,
    );
    await screen.findByRole('option', { name: /ángulo metálico/i });

    // Act
    await user.type(screen.getByPlaceholderText(/buscar materia prima/i), 'angulo');

    // Assert
    expect(screen.getByRole('option', { name: /ángulo metálico/i })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /cemento gris/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /lona 600d/i })).not.toBeInTheDocument();
  });

  it('mantiene visible el material ya seleccionado aunque no coincida con la búsqueda', async () => {
    // Arrange
    const { user } = renderWithProviders(
      <AdjustmentModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} initialMaterialId={1} />,
    );
    await screen.findByRole('option', { name: /lona 600d/i });

    // Act: buscar cemento mientras Lona 600D está seleccionada
    await user.type(screen.getByPlaceholderText(/buscar materia prima/i), 'cemento');

    // Assert
    expect(screen.getByRole('option', { name: /lona 600d/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /cemento gris/i })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /ángulo metálico/i })).not.toBeInTheDocument();
  });

  it('permite cambiar el tipo de ajuste y muestra el impacto estimado', async () => {
    // Arrange
    const { user } = renderWithProviders(
      <AdjustmentModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} initialMaterialId={1} />,
    );
    await screen.findByRole('option', { name: /lona 600d/i });

    // Act
    await user.click(screen.getByRole('button', { name: /sobrante/i }));
    await user.type(screen.getByPlaceholderText(/ej\. 15\.500/i), '12');

    // Assert
    expect(screen.getByText(/suma 12 m2/i)).toBeInTheDocument();
  });

  it('muestra error si falla la carga de materiales', async () => {
    // Arrange
    materialsApi.getMaterials.mockRejectedValue(new Error('Network error'));

    // Act
    renderWithProviders(
      <AdjustmentModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />,
    );

    // Assert
    expect(
      await screen.findByText(/error al cargar la lista de materiales/i),
    ).toBeInTheDocument();
  });

  it('muestra error del backend si falla el registro del ajuste', async () => {
    // Arrange
    adjustmentsApi.createAdjustment.mockRejectedValue({
      response: { data: { detail: 'Stock insuficiente para merma.' } },
    });
    const { user } = renderWithProviders(
      <AdjustmentModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} initialMaterialId={1} />,
    );
    await screen.findByRole('option', { name: /lona 600d/i });

    // Act
    await user.type(screen.getByPlaceholderText(/ej\. 15\.500/i), '5');
    await user.type(
      screen.getByLabelText(/justificación \/ motivo/i),
      'Motivo válido de prueba',
    );
    await user.click(screen.getByRole('button', { name: /enviar solicitud/i }));

    // Assert
    expect(await screen.findByText(/stock insuficiente para merma\./i)).toBeInTheDocument();
  });
});
