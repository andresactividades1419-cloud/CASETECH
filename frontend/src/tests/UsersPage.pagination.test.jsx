import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import UsersPage from '../pages/UsersPage';
import usersApi from '../api/usersApi';
import { renderWithProviders, usuarioAdmin } from './renderWithProviders';

vi.mock('../api/usersApi', () => ({
  default: {
    getUsers: vi.fn(),
    createUser: vi.fn(),
    updateUser: vi.fn(),
    toggleUserStatus: vi.fn(),
  },
}));

// 13 administradores + 13 operarios = 26 usuarios en total (> 10 en cada apartado)
const listaAmpliaUsuarios = [
  ...Array.from({ length: 13 }, (_, i) => ({
    id: i + 1,
    nombre_completo: `Admin Cuenta ${i + 1}`,
    email: `admin${i + 1}@casetech.com`,
    rol_id: 1,
    rol_nombre: 'ADMINISTRADOR',
    activo: true,
    created_at: '2026-11-01T10:00:00Z',
  })),
  ...Array.from({ length: 13 }, (_, i) => ({
    id: 100 + i + 1,
    nombre_completo: `Operario Cuenta ${i + 1}`,
    email: `operario${i + 1}@casetech.com`,
    rol_id: 2,
    rol_nombre: 'OPERARIO',
    activo: true,
    created_at: '2026-11-02T10:00:00Z',
  })),
];

function abrirPagina() {
  usersApi.getUsers.mockResolvedValue({
    items: listaAmpliaUsuarios,
    total: listaAmpliaUsuarios.length,
  });
  return renderWithProviders(<UsersPage />, {
    route: '/users',
    auth: { user: usuarioAdmin, isAuthenticated: true, isAdmin: true },
  });
}

describe('UsersPage — paginación de 10 usuarios por rol', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('pagina de a 10 en Todos los roles, Administradores y Operarios', async () => {
    const { user } = abrirPagina();

    // 1. Apartado "Todos los roles" (26 usuarios: páginas de 10, 10 y 6)
    expect(await screen.findByText('Admin Cuenta 1')).toBeInTheDocument();
    expect(screen.getByText('Admin Cuenta 10')).toBeInTheDocument();
    expect(screen.queryByText('Admin Cuenta 11')).not.toBeInTheDocument();
    expect(screen.getByText(/mostrando 1–10 de 26 usuarios/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Página 3' }));
    expect(screen.getByText('Operario Cuenta 13')).toBeInTheDocument();
    expect(screen.getByText(/mostrando 21–26 de 26 usuarios/i)).toBeInTheDocument();

    // 2. Apartado "Administradores" (13 usuarios: reinicia a página 1 con 1–10 y página 2 con 11–13)
    await user.click(screen.getByRole('button', { name: 'Administradores' }));
    expect(screen.getByText('Admin Cuenta 1')).toBeInTheDocument();
    expect(screen.getByText('Admin Cuenta 10')).toBeInTheDocument();
    expect(screen.queryByText('Admin Cuenta 11')).not.toBeInTheDocument();
    expect(screen.queryByText('Operario Cuenta 1')).not.toBeInTheDocument();
    expect(screen.getByText(/mostrando 1–10 de 13 usuarios/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /siguiente/i }));
    expect(screen.getByText('Admin Cuenta 11')).toBeInTheDocument();
    expect(screen.getByText('Admin Cuenta 13')).toBeInTheDocument();
    expect(screen.getByText(/mostrando 11–13 de 13 usuarios/i)).toBeInTheDocument();

    // 3. Apartado "Operarios" (13 usuarios: reinicia a página 1 con 1–10 y página 2 con 11–13)
    await user.click(screen.getByRole('button', { name: 'Operarios' }));
    expect(screen.getByText('Operario Cuenta 1')).toBeInTheDocument();
    expect(screen.getByText('Operario Cuenta 10')).toBeInTheDocument();
    expect(screen.queryByText('Operario Cuenta 11')).not.toBeInTheDocument();
    expect(screen.queryByText('Admin Cuenta 1')).not.toBeInTheDocument();
    expect(screen.getByText(/mostrando 1–10 de 13 usuarios/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /siguiente/i }));
    expect(screen.getByText('Operario Cuenta 11')).toBeInTheDocument();
    expect(screen.getByText('Operario Cuenta 13')).toBeInTheDocument();
    expect(screen.getByText(/mostrando 11–13 de 13 usuarios/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /anterior/i }));
    expect(screen.getByText('Operario Cuenta 1')).toBeInTheDocument();
  });
});
