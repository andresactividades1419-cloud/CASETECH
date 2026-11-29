import { expect, test, credenciales } from './support/fixtures.js';
import { LoginPage } from './support/login-page.js';

test.describe('Autenticación - CASETECH', () => {
  test('debe iniciar sesión exitosamente con credenciales de administrador', async ({ page }) => {
    // 1. ARRANGE (Preparar: ir al login). La contraseña llega del .env, nunca escrita aquí.
    const { email, password } = credenciales('admin');
    const login = new LoginPage(page);
    await login.goto();

    // 2. ACT (Actuar: llenar formulario y enviar). Este test SÍ prueba el login por la pantalla.
    await login.entrar(email, password);

    // 3. ASSERT (Verificar: comprobar que entra al sistema y se ve el Dashboard)
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('link', { name: /dashboard/i })).toBeVisible();
  });
});
