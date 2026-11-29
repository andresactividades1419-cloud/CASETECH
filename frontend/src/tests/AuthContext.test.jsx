/**
 * tests/AuthContext.test.jsx — Restaurar la sesión al abrir la app (Issue #86, semana 7).
 *
 * ¿Qué? Dibuja AuthProvider dentro de React.StrictMode (igual que main.jsx) con un
 *       backend simulado por MSW, y prueba la restauración de la sesión, el login y
 *       el logout.
 * ¿Para qué? StrictMode ejecuta los efectos dos veces en desarrollo. El backend ROTA el
 *       refresh token en cada uso: si salían dos /auth/refresh, el segundo podía
 *       recibir 401 y cerrar la sesión (hallazgo E2E de la semana 7).
 * ¿Impacto? Es el test unitario del arreglo; el E2E "abrir la app con sesión envía un
 *       solo /auth/refresh" (e2e/tests/acceso.spec.js) queda como red de seguridad.
 */
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { StrictMode } from 'react';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { clearToken, getToken } from '../api/tokenStore';
import { AuthProvider, useAuth } from '../context/AuthContext';

const API = 'http://localhost:8000/api/v1';

// Token con el formato de un JWT: el frontend solo LEE el rol del contenido.
const payload = btoa(JSON.stringify({ sub: 'operario@casetech.com', rol: 'OPERARIO' }));
const TOKEN = `encabezado.${payload}.firma`;
const perfil = { id: 2, email: 'operario@casetech.com', nombre_completo: 'Operario', rol_id: 2 };

let refrescos = 0;
const server = setupServer(
  http.post(`${API}/auth/refresh`, () => {
    refrescos += 1;
    return HttpResponse.json({ access_token: TOKEN });
  }),
  http.get(`${API}/auth/me`, () => HttpResponse.json(perfil)),
  http.post(`${API}/auth/login`, () => HttpResponse.json({ access_token: TOKEN })),
  http.post(`${API}/auth/logout`, () => new HttpResponse(null, { status: 204 })),
);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  refrescos = 0;
  clearToken();
});
afterAll(() => server.close());

// Muestra el estado del contexto como texto, para poder verificarlo.
function EstadoDeSesion() {
  const { user, isAuthenticated, loading, login, logout } = useAuth();
  if (loading) return <p>cargando</p>;
  return (
    <div>
      <p>{isAuthenticated ? `sesión de ${user.email} (${user.rol})` : 'sin sesión'}</p>
      <button onClick={() => login('operario@casetech.com', 'Clave-Segura-123')}>entrar</button>
      <button onClick={logout}>salir</button>
    </div>
  );
}

function abrirApp() {
  return render(
    <StrictMode>
      <AuthProvider>
        <EstadoDeSesion />
      </AuthProvider>
    </StrictMode>,
  );
}

describe('AuthContext — restaurar la sesión', () => {
  it('en StrictMode envía UN solo /auth/refresh y restaura la sesión', async () => {
    // Act
    abrirApp();

    // Assert: la sesión quedó restaurada con el rol leído del token...
    expect(await screen.findByText('sesión de operario@casetech.com (OPERARIO)')).toBeInTheDocument();
    expect(getToken()).toBe(TOKEN);
    // ...y aunque el efecto corrió dos veces, salió un solo refresh
    expect(refrescos).toBe(1);
  });

  it('sin cookie de sesión termina de cargar y muestra "sin sesión"', async () => {
    // Arrange: no hay sesión previa
    server.use(
      http.post(`${API}/auth/refresh`, () =>
        HttpResponse.json({ detail: 'No hay una sesión activa.' }, { status: 401 }),
      ),
    );

    // Act
    abrirApp();

    // Assert
    expect(await screen.findByText('sin sesión')).toBeInTheDocument();
    expect(getToken()).toBeNull();
  });

  it('login guarda la sesión y logout la cierra', async () => {
    // Arrange: se abre sin sesión
    server.use(
      http.post(`${API}/auth/refresh`, () => HttpResponse.json({ detail: 'sin sesión' }, { status: 401 })),
    );
    const user = userEvent.setup();
    abrirApp();
    await screen.findByText('sin sesión');

    // Act + Assert: entrar
    await user.click(screen.getByRole('button', { name: 'entrar' }));
    expect(await screen.findByText('sesión de operario@casetech.com (OPERARIO)')).toBeInTheDocument();

    // Act + Assert: salir
    await act(async () => {
      await user.click(screen.getByRole('button', { name: 'salir' }));
    });
    await waitFor(() => expect(screen.getByText('sin sesión')).toBeInTheDocument());
    expect(getToken()).toBeNull();
  });
});
