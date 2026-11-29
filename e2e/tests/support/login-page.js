/**
 * tests/support/login-page.js — Objeto de página de la pantalla de login.
 *
 * ¿Qué? Junta en un solo lugar los locators y la acción repetida de /login.
 * ¿Para qué? Varios tests escriben correo y contraseña y hacen clic en "Iniciar sesión";
 *   si cambia la pantalla, se corrige aquí y no en cada test.
 * ¿Impacto? No tiene aserciones a propósito: lo que se verifica queda en el test.
 */
export class LoginPage {
  constructor(page) {
    this.page = page;
    this.correo = page.getByRole('textbox', { name: /correo electrónico/i });
    this.contrasena = page.getByLabel('Contraseña', { exact: true });
    this.botonEntrar = page.getByRole('button', { name: /iniciar sesión/i });
    this.alerta = page.getByRole('alert');
  }

  async goto() {
    await this.page.goto('/login');
  }

  // Envía el formulario y espera la respuesta del backend: así cada intento
  // termina antes del siguiente (importante en el test del bloqueo de cuenta).
  async entrar(email, password) {
    await this.correo.fill(email);
    await this.contrasena.fill(password);
    await Promise.all([
      this.page.waitForResponse((r) => r.url().includes('/auth/login')),
      this.botonEntrar.click(),
    ]);
  }
}
