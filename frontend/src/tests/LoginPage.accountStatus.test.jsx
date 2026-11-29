/**
 * tests/LoginPage.accountStatus.test.jsx — Mensaje de cuenta bloqueada o desactivada.
 *
 * ¿Qué? Prueba que LoginPage muestra el motivo que envía el backend cuando la cuenta
 *       está bloqueada (5 intentos fallidos) o desactivada, y el mensaje genérico
 *       cuando solo es una contraseña incorrecta.
 * ¿Para qué? Las 3 situaciones responden 401: antes todas decían "Credenciales
 *       inválidas" y una persona bloqueada seguía probando su contraseña correcta.
 * ¿Impacto? Es el test unitario del hallazgo de la semana 7; el E2E del bloqueo
 *       (e2e/tests/acceso.spec.js) queda como red de seguridad.
 */
import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import LoginPage from '../pages/LoginPage';
import { renderWithProviders } from './renderWithProviders';

async function intentarLogin(respuestaDelBackend) {
  const login = vi.fn().mockRejectedValue({ response: respuestaDelBackend });
  const { user } = renderWithProviders(
    <Routes>
      <Route path="/login" element={<LoginPage />} />
    </Routes>,
    { route: '/login', auth: { login } },
  );
  await user.type(screen.getByLabelText(/correo electrónico/i), 'carlos@casetech.com');
  await user.type(screen.getByLabelText(/^contraseña$/i), 'Clave-Segura-123');
  await user.click(screen.getByRole('button', { name: /iniciar sesión/i }));
  return screen.findByRole('alert');
}

describe('LoginPage — cuenta bloqueada o desactivada', () => {
  it.each([
    'Cuenta bloqueada tras 5 intentos fallidos. Contacte a un administrador para reactivarla.',
    'La cuenta de usuario está desactivada. Contacte a un administrador.',
  ])('muestra el motivo del backend: "%s"', async (motivo) => {
    // Act
    const alerta = await intentarLogin({ status: 401, data: { detail: motivo } });

    // Assert: la persona ve el motivo real, no "Credenciales inválidas"
    expect(alerta).toHaveTextContent(motivo);
    expect(alerta).not.toHaveTextContent(/credenciales inválidas/i);
  });

  it('con contraseña incorrecta sigue mostrando el mensaje genérico', async () => {
    // Act: el backend responde 401 con su mensaje de credenciales
    const alerta = await intentarLogin({
      status: 401,
      data: { detail: 'Email o contraseña incorrectos.' },
    });

    // Assert
    expect(alerta).toHaveTextContent(/credenciales inválidas/i);
  });
});
