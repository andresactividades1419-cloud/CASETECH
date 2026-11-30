import { existsSync } from 'node:fs';
import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

// ¿Qué? Carga el .env de la raíz del repo (contraseñas de prueba E2E_ADMIN_PASSWORD y
//       E2E_OPERARIO_PASSWORD, ver .env.example).
// ¿Para qué? Que ninguna credencial quede escrita en los archivos de test.
// ¿Impacto? Sin esas variables, los tests que inician sesión fallan con un mensaje claro.
// (__dirname y no import.meta: esta carpeta no es "type": "module", Playwright la trata como CommonJS)
const rootEnv = path.resolve(__dirname, '..', '.env');
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

// ¿Qué? La app que prueba Playwright: frontend-e2e (3001) → backend-e2e (8001) → db-test.
// ¿Para qué? Los E2E nunca tocan la BD de desarrollo (bootcamp semana 7).
// ¿Impacto? Hay que levantarla antes: docker compose up -d --wait db-test backend-e2e frontend-e2e
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3001';

export default defineConfig({
  testDir: './tests',
  // ¿Qué? Los tests marcados @carrera (defectos de concurrencia, ej. Issue #154) quedan
  //       fuera de la suite normal.
  // ¿Para qué? Solo reproducen el defecto con la máquina libre; en paralelo con el resto
  //       darían resultados al azar. Se corren aparte y solos:
  //       pnpm exec playwright test --grep @carrera --workers=1
  // ¿Impacto? `pnpm test` no los incluye; con --grep @carrera, sí.
  grepInvert: process.argv.some((arg) => arg.includes('@carrera')) ? undefined : /@carrera/,
  use: {
    baseURL,
    // Traza en el primer reintento: con ella se ve qué pasó paso a paso en un fallo.
    trace: 'on-first-retry',
  },
  reporter: [['list'], ['html', { open: 'never' }]],
  retries: process.env.CI ? 1 : 0,
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
