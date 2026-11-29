/**
 * tests/support/fixtures.js — Sesión y datos por API para los E2E (bootcamp semana 7).
 *
 * ¿Qué? Extiende el `test` de Playwright con dos herramientas:
 *   - loginAs('admin' | 'operario'): abre la sesión POR API (no por la pantalla de
 *     login) y deja la cookie de sesión en el navegador del test.
 *   - api: un cliente del backend con token de administrador, para preparar datos.
 * ¿Para qué? Que cada test pruebe por la pantalla SOLO lo suyo; la sesión y los datos
 *   que necesita se preparan por API, rápido y sin depender de lo que ya hay en la BD.
 * ¿Impacto? Se importa `test` desde aquí en vez de '@playwright/test'.
 *
 * Por qué la sesión NO se guarda una vez y se reutiliza (storageState):
 *   el backend ROTA el refresh token en cada /auth/refresh (Issue #86): el token usado
 *   queda revocado. Si todos los tests reutilizaran la misma cookie guardada, solo el
 *   primero entraría. Por eso cada test abre su propia sesión por API (~100 ms).
 */
import { test as base, expect } from '@playwright/test';

// El backend de los E2E (backend-e2e, conectado a la BD de pruebas db-test).
export const API_URL = process.env.E2E_API_URL ?? 'http://localhost:8001/api/v1';

const CUENTAS = {
  admin: { email: 'admin@casetech.com', variable: 'E2E_ADMIN_PASSWORD' },
  operario: { email: 'operario@casetech.com', variable: 'E2E_OPERARIO_PASSWORD' },
};

// Devuelve el correo y la contraseña de prueba de un rol, leída del .env.
export function credenciales(rol) {
  const cuenta = CUENTAS[rol];
  const password = process.env[cuenta.variable];
  if (!password) {
    throw new Error(`Falta ${cuenta.variable} en el .env de la raíz (ver .env.example).`);
  }
  return { email: cuenta.email, password };
}

// Texto único por test y por corrida: los tests corren en paralelo sobre la misma BD.
export function unico(prefijo) {
  return `${prefijo} ${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
}

// Inicia sesión contra el API y devuelve el token y las cookies (refresh token).
async function iniciarSesionPorApi(playwright, { email, password }) {
  const contexto = await playwright.request.newContext({ baseURL: `${API_URL}/` });
  const respuesta = await contexto.post('auth/login', {
    form: { username: email, password },
  });
  if (!respuesta.ok()) {
    throw new Error(`Login por API de ${email} falló (${respuesta.status()}): ${await respuesta.text()}`);
  }
  const { access_token: accessToken } = await respuesta.json();
  const { cookies } = await contexto.storageState();
  await contexto.dispose();
  return { accessToken, cookies };
}

export const test = base.extend({
  loginAs: async ({ page, playwright }, use) => {
    await use(async (rol) => {
      const { cookies } = await iniciarSesionPorApi(playwright, credenciales(rol));
      // Al abrir la app, AuthContext llama a /auth/refresh con esta cookie y entra.
      await page.context().addCookies(cookies);
    });
  },

  api: async ({ playwright }, use) => {
    const { accessToken } = await iniciarSesionPorApi(playwright, credenciales('admin'));
    const api = await playwright.request.newContext({
      baseURL: `${API_URL}/`,
      extraHTTPHeaders: { Authorization: `Bearer ${accessToken}` },
    });
    await use(api);
    await api.dispose();
  },
});

export { expect };
