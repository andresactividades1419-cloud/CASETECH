import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ProviderModal } from '../components/providers/ProviderModal';
import providersApi from '../api/providersApi';
import { renderWithProviders } from './renderWithProviders';

vi.mock('../api/providersApi', () => ({
  default: {
    createProvider: vi.fn(),
    updateProvider: vi.fn(),
  },
}));

function abrirModal(props = {}) {
  const onClose = vi.fn();
  const onSuccess = vi.fn();
  const resultado = renderWithProviders(
    <ProviderModal isOpen onClose={onClose} onSuccess={onSuccess} {...props} />,
  );
  return { ...resultado, onClose, onSuccess };
}

async function llenarProveedorValido(user) {
  await user.type(screen.getByPlaceholderText('Ej: 900123456-1'), '900123456-1');
  await user.type(
    screen.getByPlaceholderText('Ej: Materiales del Valle S.A.S.'),
    'Materiales del Valle S.A.S.',
  );
}

describe('ProviderModal (validación y registro de proveedores)', () => {
  it('mantiene el botón deshabilitado cuando los campos obligatorios están vacíos o solo con espacios', async () => {
    const { user } = abrirModal();
    const boton = screen.getByRole('button', { name: /registrar proveedor/i });

    expect(boton).toBeDisabled();

    await user.type(screen.getByPlaceholderText('Ej: 900123456-1'), '   ');
    await user.type(screen.getByPlaceholderText('Ej: Materiales del Valle S.A.S.'), '   ');

    expect(boton).toBeDisabled();
    expect(providersApi.createProvider).not.toHaveBeenCalled();
  });

  it('deshabilita el botón si el NIT tiene caracteres inválidos', async () => {
    const { user } = abrirModal();
    await llenarProveedorValido(user);

    const inputNit = screen.getByPlaceholderText('Ej: 900123456-1');
    await user.clear(inputNit);
    await user.type(inputNit, '900@123!');

    expect(screen.getByRole('button', { name: /registrar proveedor/i })).toBeDisabled();
  });

  it('deshabilita el botón si la razón social tiene menos de 2 caracteres', async () => {
    const { user } = abrirModal();
    await llenarProveedorValido(user);

    const inputEmpresa = screen.getByPlaceholderText('Ej: Materiales del Valle S.A.S.');
    await user.clear(inputEmpresa);
    await user.type(inputEmpresa, 'A');

    expect(screen.getByRole('button', { name: /registrar proveedor/i })).toBeDisabled();
  });

  it('deshabilita el botón si el correo electrónico opcional tiene formato inválido', async () => {
    const { user } = abrirModal();
    await llenarProveedorValido(user);

    await user.type(screen.getByPlaceholderText('Ej: ventas@materiales.com'), 'correo-sin-arroba');

    expect(screen.getByRole('button', { name: /registrar proveedor/i })).toBeDisabled();
  });

  it('registra el proveedor cuando los datos son válidos y cierra el modal', async () => {
    providersApi.createProvider.mockResolvedValue({ id: 10 });
    const { user, onSuccess, onClose } = abrirModal();

    await llenarProveedorValido(user);
    await user.type(screen.getByPlaceholderText('Ej: ventas@materiales.com'), 'ventas@valle.com');

    const boton = screen.getByRole('button', { name: /registrar proveedor/i });
    expect(boton).toBeEnabled();

    await user.click(boton);

    expect(providersApi.createProvider).toHaveBeenCalledWith(
      expect.objectContaining({
        nit: '900123456-1',
        nombre_empresa: 'Materiales del Valle S.A.S.',
        contacto_email: 'ventas@valle.com',
      }),
    );
    expect(onSuccess).toHaveBeenCalledWith('Proveedor registrado exitosamente.');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('en modo edición bloquea el NIT y actualiza con datos válidos', async () => {
    providersApi.updateProvider.mockResolvedValue({ id: 4 });
    const proveedor = {
      id: 4,
      nit: '900123456-7',
      nombre_empresa: 'Aceros del Valle S.A.S.',
      contacto_nombre: 'Laura Gómez',
      contacto_telefono: '3001234567',
      contacto_email: 'laura@aceros.com',
      direccion: 'Cali',
    };

    const { user, onSuccess, onClose } = abrirModal({ providerToEdit: proveedor });

    expect(screen.getByPlaceholderText('Ej: 900123456-1')).toBeDisabled();

    const inputEmpresa = screen.getByPlaceholderText('Ej: Materiales del Valle S.A.S.');
    await user.clear(inputEmpresa);
    await user.type(inputEmpresa, 'Aceros Renovados S.A.S.');

    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));

    expect(providersApi.updateProvider).toHaveBeenCalledWith(
      4,
      expect.objectContaining({
        nit: '900123456-7',
        nombre_empresa: 'Aceros Renovados S.A.S.',
      }),
    );
    expect(onSuccess).toHaveBeenCalledWith('Proveedor actualizado con éxito.');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['NIT', 'Ej: 900123456-1', '20'],
    ['Razón Social', 'Ej: Materiales del Valle S.A.S.', '255'],
    ['Contacto', 'Ej: Carlos Gómez', '255'],
    ['Teléfono', 'Ej: +57 321 456 7890', '20'],
    ['Correo', 'Ej: ventas@materiales.com', '254'],
    ['Dirección', 'Ej: Cra 10 # 25-40 Zona Industrial, Cali', '1000'],
  ])('limita el campo %s al máximo del backend (%s)', (_campo, placeholder, maxLen) => {
    abrirModal();
    expect(screen.getByPlaceholderText(placeholder)).toHaveAttribute('maxLength', maxLen);
  });

  it('recorta un NIT pegado que supere 20 caracteres', async () => {
    const { user } = abrirModal();
    const inputNit = screen.getByPlaceholderText('Ej: 900123456-1');

    await user.click(inputNit);
    await user.paste('9001234567890123456789012345');

    expect(inputNit.value).toHaveLength(20);
    expect(inputNit.value).toBe('90012345678901234567');
  });

  it('muestra error 409 cuando el NIT ya existe y no cierra el modal', async () => {
    providersApi.createProvider.mockRejectedValue({ response: { status: 409 } });
    const { user, onClose } = abrirModal();
    await llenarProveedorValido(user);

    await user.click(screen.getByRole('button', { name: /registrar proveedor/i }));

    expect(await screen.findByText(/ya está registrado en el sistema/i)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('muestra error 422 del backend y no cierra el modal', async () => {
    providersApi.createProvider.mockRejectedValue({
      response: { status: 422, data: { detail: 'NIT con formato inválido en servidor.' } },
    });
    const { user, onClose } = abrirModal();
    await llenarProveedorValido(user);

    await user.click(screen.getByRole('button', { name: /registrar proveedor/i }));

    expect(await screen.findByText(/nit con formato inválido en servidor/i)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('muestra error 403 cuando no tiene permisos de administrador y no cierra el modal', async () => {
    providersApi.createProvider.mockRejectedValue({ response: { status: 403 } });
    const { user, onClose } = abrirModal();
    await llenarProveedorValido(user);

    await user.click(screen.getByRole('button', { name: /registrar proveedor/i }));

    expect(await screen.findByText(/acceso denegado: se requiere rol administrador/i)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('muestra error de red cuando el backend no responde y no cierra el modal', async () => {
    providersApi.createProvider.mockRejectedValue(new Error('Network Error'));
    const { user, onClose } = abrirModal();
    await llenarProveedorValido(user);

    await user.click(screen.getByRole('button', { name: /registrar proveedor/i }));

    expect(await screen.findByText(/no se pudo conectar con el servidor backend/i)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('muestra error 500 inesperado y no cierra el modal', async () => {
    providersApi.createProvider.mockRejectedValue({
      response: { status: 500, data: {} },
    });
    const { user, onClose } = abrirModal();
    await llenarProveedorValido(user);

    await user.click(screen.getByRole('button', { name: /registrar proveedor/i }));

    expect(await screen.findByText(/error inesperado al guardar el proveedor/i)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});
