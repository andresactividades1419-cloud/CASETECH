/**
 * Flujo crítico de ACCESO (bootcamp semana 7 — Andrés).
 *
 * ¿Por qué es crítico? Controla quién entra al sistema y qué puede tocar: si falla,
 * un operario podría administrar usuarios o recetas, o una persona bloqueada no
 * entendería por qué no puede entrar.
 *
 * Datos: la sesión se abre por API (loginAs) y la cuenta del bloqueo se crea por API
 * con un correo único; por la pantalla solo se hace lo que el test prueba.
 */
import { API_URL, credenciales, expect, test, unico } from './support/fixtures.js';
import { LoginPage } from './support/login-page.js';

test.describe('Acceso por rol', () => {
  test('el operario ve sus módulos pero no Usuarios ni Recetas BOM', async ({ page, loginAs }) => {
    // Arrange: sesión de operario abierta por API
    await loginAs('operario');

    // Act
    await page.goto('/');

    // Assert: el menú muestra lo operativo y oculta lo de administración
    const menu = page.getByRole('navigation');
    await expect(menu.getByRole('link', { name: /pedidos/i })).toBeVisible();
    await expect(menu.getByRole('link', { name: /control de inventario/i })).toBeVisible();
    await expect(menu.getByRole('link', { name: /usuarios/i })).toHaveCount(0);
    await expect(menu.getByRole('link', { name: /recetas bom/i })).toHaveCount(0);
  });

  test('el operario que abre /users directamente ve "Acceso Restringido"', async ({ page, loginAs }) => {
    // Arrange
    await loginAs('operario');

    // Act: escribe la dirección a mano, sin pasar por el menú
    await page.goto('/users');

    // Assert: permiso denegado visible y la lista de usuarios no aparece
    await expect(page.getByRole('heading', { name: /acceso restringido/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /gestión de cuentas de usuario/i })).toHaveCount(0);
  });
});

test.describe('Restaurar la sesión al abrir la app', () => {
  test('abrir la app con sesión envía un solo /auth/refresh', async ({ page, loginAs }) => {
    // Arrange: el backend ROTA el refresh token en cada uso. Si al abrir la app salen
    // dos /auth/refresh con la misma cookie, el segundo puede recibir 401 y cerrar la
    // sesión (hallazgo E2E de la semana 7: el operario terminaba en el Dashboard).
    await loginAs('operario');
    const refrescos = [];
    page.on('request', (request) => {
      if (request.url().includes('/auth/refresh')) refrescos.push(request);
    });

    // Act: abrir una página directamente, como al pegar la dirección o al recargar (F5)
    await page.goto('/materials');

    // Assert: entró a la página pedida y la sesión se renovó UNA sola vez
    await expect(page.getByRole('heading', { level: 1, name: /control de inventario/i })).toBeVisible();
    expect(refrescos).toHaveLength(1);
  });
});

test.describe('Rotación del refresh token (defecto registrado)', () => {
  // DEFECTO DE TIEMPOS registrado: https://github.com/andresactividades1419-cloud/CASETECH/issues/154
  // test.fail() = "se espera que falle mientras el defecto exista". Cuando se corrija el
  // backend, este test empezará a pasar, Playwright lo reportará como error y habrá que
  // quitar el test.fail().
  test.fail();

  // @carrera: la carrera solo aparece con la máquina libre (si otros tests ocupan el
  // backend, atiende los refresh de a uno y el defecto no se ve). Por eso este test NO
  // corre en la suite normal; se corre aparte y SOLO (un trabajador):
  //   pnpm exec playwright test --grep @carrera --workers=1
  test('varios refresh simultáneos con la misma cookie: solo uno es aceptado @carrera', async ({ playwright }) => {
    const aceptadosPorRonda = [];
    // 10 rondas: la carrera depende del momento exacto, así el defecto aparece siempre
    for (let ronda = 0; ronda < 10; ronda += 1) {
      // Arrange: una sesión nueva y su refresh token
      const sesion = await playwright.request.newContext({ baseURL: `${API_URL}/` });
      const { email, password } = credenciales('operario');
      await sesion.post('auth/login', { form: { username: email, password } });
      const { cookies } = await sesion.storageState();
      const refreshToken = cookies.find((cookie) => cookie.name === 'refresh_token').value;
      const atacante = await playwright.request.newContext({ baseURL: `${API_URL}/` });

      // Act: 5 refresh AL MISMO TIEMPO con el mismo token
      const respuestas = await Promise.all(
        Array.from({ length: 5 }, () =>
          atacante.post('auth/refresh', { headers: { Cookie: `refresh_token=${refreshToken}` } }),
        ),
      );
      aceptadosPorRonda.push(respuestas.filter((r) => r.status() === 200).length);
      await sesion.dispose();
      await atacante.dispose();
    }

    // Assert: el token es de un solo uso → exactamente 1 aceptado en cada ronda
    expect(aceptadosPorRonda).toEqual(Array(10).fill(1));
  });
});

test.describe('Bloqueo de cuenta', () => {
  test('tras 5 contraseñas incorrectas la cuenta se bloquea y la persona ve el motivo', async ({ page, api }) => {
    // Arrange: una cuenta NUEVA, solo para este test (si se bloqueara la del
    // administrador, los demás tests no podrían entrar)
    const email = `${unico('bloqueo').replace(/\s/g, '-').toLowerCase()}@test.casetech.com`;
    const passwordCorrecta = 'Clave-Correcta-2026';
    const creada = await api.post('users/', {
      data: {
        email,
        nombre_completo: 'Cuenta Para Bloquear',
        password: passwordCorrecta,
        rol_id: 2,
        activo: true,
      },
    });
    expect(creada.ok()).toBeTruthy();
    const login = new LoginPage(page);
    await login.goto();

    // Act: 4 intentos fallidos → mensaje genérico; el 5.º bloquea la cuenta
    for (let intento = 1; intento <= 4; intento += 1) {
      await login.entrar(email, `Incorrecta-${intento}`);
      await expect(login.alerta).toHaveText(/credenciales inválidas/i);
    }
    await login.entrar(email, 'Incorrecta-5');

    // Assert: la persona ve que la cuenta quedó bloqueada (no "Credenciales inválidas")
    await expect(login.alerta).toHaveText(/cuenta bloqueada tras 5 intentos fallidos/i);

    // Y aunque ahora escriba la contraseña correcta, no entra y sabe por qué
    await login.entrar(email, passwordCorrecta);
    await expect(login.alerta).toHaveText(/la cuenta de usuario está desactivada/i);
    await expect(page).toHaveURL(/\/login$/);
  });
});
