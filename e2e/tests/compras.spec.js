/**
 * Flujo crítico COMPRA DE MATERIAL (bootcamp semana 7 — Oscar).
 *
 * ¿Por qué es crítico? Mueve dinero e inventario: si una compra no sube el stock (o lo
 * sube dos veces), producción trabaja con números falsos.
 *
 * Datos: sesión por API (loginAs); el proveedor y el material de cada test se crean
 * por API con nombres únicos que empiezan por "000" (el formulario carga los primeros
 * 100 por orden alfabético) y se desactivan al terminar (limpieza).
 */
import { expect, test, unico } from './support/fixtures.js';
import { PurchasesPage } from './support/purchases-page.js';

let porDesactivar = [];

async function crearProveedor(api) {
  const nit = `9${Date.now().toString().slice(-8)}-${Math.floor(Math.random() * 10)}`;
  const respuesta = await api.post('providers/', {
    data: { nit, nombre_empresa: unico('000 Ferretería E2E') },
  });
  expect(respuesta.ok()).toBeTruthy();
  return respuesta.json();
}

async function crearMaterial(api) {
  const respuesta = await api.post('materials/', {
    data: { nombre: unico('000 Arena E2E'), unidad_medida: 'kg', stock_actual: '0', stock_minimo: '0' },
  });
  expect(respuesta.ok()).toBeTruthy();
  return respuesta.json();
}

async function stockDe(api, material) {
  const respuesta = await api.get(`materials/${material.id}`);
  return Number((await respuesta.json()).stock_actual);
}

// Limpieza: desactiva lo que creó el test, para que no se acumulen en los listados.
test.afterEach(async ({ api }) => {
  for (const ruta of porDesactivar) await api.patch(ruta);
  porDesactivar = [];
});

test('registrar una compra sube el stock del material', async ({ page, loginAs, api }) => {
  // Arrange: proveedor y material propios, con stock 0
  const proveedor = await crearProveedor(api);
  const material = await crearMaterial(api);
  porDesactivar.push(`providers/${proveedor.id}/status`, `materials/${material.id}/status`);
  await loginAs('admin');
  const compras = new PurchasesPage(page);
  await compras.goto();

  // Act
  await compras.abrirFormulario();
  await compras.llenarCompra({ proveedor, material, cantidad: 12.5, precio: 1000 });
  await compras.botonConfirmar.click();

  // Assert: el formulario se cierra y el stock subió exactamente lo comprado
  await expect(compras.botonConfirmar).toBeHidden();
  await expect.poll(() => stockDe(api, material)).toBe(12.5);
});

test('un proveedor desactivado no aparece para registrar compras', async ({ page, loginAs, api }) => {
  // Arrange: un proveedor activo y otro desactivado por API
  const activo = await crearProveedor(api);
  const inactivo = await crearProveedor(api);
  await api.patch(`providers/${inactivo.id}/status`);
  porDesactivar.push(`providers/${activo.id}/status`); // el inactivo ya quedó desactivado
  await loginAs('admin');
  const compras = new PurchasesPage(page);
  await compras.goto();

  // Act
  await compras.abrirFormulario();

  // Assert: se espera a que cargue el activo y se verifica que el inactivo no está
  await expect(compras.proveedor.locator('option', { hasText: activo.nit })).toHaveCount(1);
  await expect(compras.proveedor.locator('option', { hasText: inactivo.nit })).toHaveCount(0);
});

test('un doble clic en "Confirmar Compra" registra una sola compra', async ({ page, loginAs, api }) => {
  // Arrange: el POST de la compra tarda en responder, como con una red lenta
  await page.route('**/api/v1/purchases/', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    const respuesta = await route.fetch();
    await new Promise((resolve) => setTimeout(resolve, 800));
    await route.fulfill({ response: respuesta });
  });
  const posts = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().includes('/api/v1/purchases')) posts.push(request);
  });
  const proveedor = await crearProveedor(api);
  const material = await crearMaterial(api);
  porDesactivar.push(`providers/${proveedor.id}/status`, `materials/${material.id}/status`);
  await loginAs('admin');
  const compras = new PurchasesPage(page);
  await compras.goto();
  await compras.abrirFormulario();
  await compras.llenarCompra({ proveedor, material, cantidad: 7, precio: 500 });

  // Act
  await compras.botonConfirmar.dblclick();

  // Assert: un solo POST y el stock subió UNA vez (7, no 14)
  await expect(compras.botonConfirmar).toBeHidden();
  expect(posts).toHaveLength(1);
  await expect.poll(() => stockDe(api, material)).toBe(7);
});
