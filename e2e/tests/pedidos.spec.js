/**
 * Flujo crítico PEDIDO → PRODUCCIÓN (bootcamp semana 7 — Javier).
 *
 * ¿Por qué es crítico? Es el corazón del negocio: lo que se fabrica y se vende. Si
 * falla, no se pueden registrar pedidos ni descontar los materiales de la receta.
 *
 * Datos: sesión por API (loginAs); el pedido del caso de error se crea por API;
 * todos los clientes llevan un nombre único (los tests corren en paralelo).
 */
import { expect, test, unico } from './support/fixtures.js';
import { OrdersPage } from './support/orders-page.js';

// El tipo con más margen de stock en los datos semilla (300 kg de icopor, 1 kg por unidad).
const TIPO = 'Casetón de Icopor 60x60';

test('registra un pedido por el formulario e inicia su producción', async ({ page, loginAs, api }) => {
  // Arrange
  await loginAs('admin');
  const pedidos = new OrdersPage(page);
  const cliente = unico('Constructora E2E');
  await pedidos.goto();

  // Act 1: registrar el pedido con el formulario
  await pedidos.llenarPedido({ cliente, tipo: TIPO, cantidad: 1 });
  await pedidos.botonRegistrar.click();

  // Assert 1: aparece en la lista como pendiente
  const fila = pedidos.fila(cliente);
  await expect(fila).toContainText(/pendiente/i);

  // Act 2: iniciar la producción desde la vista previa de la receta
  await pedidos.iniciarProduccion(cliente);
  await expect(page.getByText(/producción factible/i)).toBeVisible();
  await pedidos.botonConfirmarInicio.click();

  // Assert 2: la pantalla y el backend dicen EN_PRODUCCION
  await expect(page.getByText(/iniciada en producción/i)).toBeVisible();
  const respuesta = await api.get('orders/', { params: { cliente } });
  const { items } = await respuesta.json();
  expect(items.map((pedido) => [pedido.cliente, pedido.estado])).toEqual([[cliente, 'EN_PRODUCCION']]);
});

test('no deja iniciar la producción si falta material y muestra el déficit', async ({ page, loginAs, api }) => {
  // Arrange: un pedido ENORME creado por API (ningún stock alcanza para un millón)
  const tipos = await (await api.get('product-types/')).json();
  const icopor = tipos.items.find((tipo) => tipo.nombre === TIPO);
  const cliente = unico('Pedido Imposible');
  const creado = await api.post('orders/', {
    data: { cliente, tipo_caseton_id: icopor.id, cantidad: 1000000, fecha_entrega_estimada: '2099-12-31' },
  });
  expect(creado.ok()).toBeTruthy();
  await loginAs('admin');
  const pedidos = new OrdersPage(page);
  await pedidos.goto();

  // Act
  await pedidos.iniciarProduccion(cliente);

  // Assert: la persona ve el déficit y no puede confirmar
  await expect(page.getByText(/déficit de materiales detectado/i)).toBeVisible();
  await expect(pedidos.botonConfirmarInicio).toBeDisabled();

  // Act 2 (revisión, #209): el administrador va a comprar lo que falta
  await page.getByRole('button', { name: /comprar materiales faltantes/i }).click();

  // Assert 2: se abre el formulario de compra con los materiales ya cargados (sin comprar nada)
  await expect(page.getByText(/se cargaron \d+ material\(es\) faltante\(s\)/i)).toBeVisible();
  await expect(page.getByLabel('Cantidad de la línea 1')).not.toHaveValue('');
});

test('un doble clic en "Registrar Pedido" crea un solo pedido', async ({ page, loginAs, api }) => {
  // Arrange: el POST tarda en responder, como con una red lenta
  await page.route('**/api/v1/orders/', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    const respuesta = await route.fetch();
    await new Promise((resolve) => setTimeout(resolve, 800));
    await route.fulfill({ response: respuesta });
  });
  const posts = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().includes('/api/v1/orders')) posts.push(request);
  });
  await loginAs('admin');
  const pedidos = new OrdersPage(page);
  const cliente = unico('Doble Clic');
  await pedidos.goto();
  await pedidos.llenarPedido({ cliente, tipo: TIPO, cantidad: 1 });

  // Act
  await pedidos.botonRegistrar.dblclick();

  // Assert: un solo POST y un solo pedido en el backend
  await expect(pedidos.fila(cliente)).toBeVisible();
  expect(posts).toHaveLength(1);
  const { items } = await (await api.get('orders/', { params: { cliente } })).json();
  expect(items).toHaveLength(1);
});
