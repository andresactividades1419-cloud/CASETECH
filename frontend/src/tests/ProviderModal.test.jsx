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
});
