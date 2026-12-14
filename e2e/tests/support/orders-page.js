/**
 * tests/support/orders-page.js — Objeto de página de Pedidos de Producción.
 *
 * ¿Qué? Junta los locators y las acciones repetidas de /orders: registrar un pedido
 *       con el formulario y ubicar la fila de un pedido por su cliente.
 * ¿Para qué? Los tests del flujo "pedido → producción" repiten esos pasos.
 * ¿Impacto? No tiene aserciones: lo que se verifica queda en cada test.
 */
export class OrdersPage {
  constructor(page) {
    this.page = page;
    this.botonNuevo = page.getByRole('button', { name: /nuevo pedido/i });
    this.botonRegistrar = page.getByRole('button', { name: /registrar pedido/i });
    this.botonConfirmarInicio = page.getByRole('button', { name: /confirmar inicio de producción/i });
  }

  async goto() {
    await this.page.goto('/orders');
  }

  // Llena el formulario de "Nuevo Pedido" (sin enviarlo).
  async llenarPedido({ cliente, tipo, cantidad, fecha = '2099-12-31' }) {
    await this.botonNuevo.click();
    await this.page.getByLabel(/cliente \/ proyecto/i).fill(cliente);
    await this.page.getByLabel(/tipo de casetón/i).selectOption({ label: tipo });
    await this.page.getByLabel(/cantidad \(unidades\)/i).fill(String(cantidad));
    await this.page.getByLabel(/fecha entrega estimada/i).fill(fecha);
  }

  // La fila del pedido: el nombre del cliente está directo dentro de la fila.
  fila(cliente) {
    return this.page.getByText(cliente, { exact: true }).locator('..');
  }

  // ¿Qué? Abre el menú ⋮ del pedido y elige "Iniciar Producción" (revisión, #209).
  // ¿Para qué? Las acciones ya no son botones sueltos en la fila: están en el menú.
  // ¿Impacto? El menú se dibuja fuera de la fila (en un portal), por eso el menuitem
  //           se busca en toda la página y no dentro de la fila.
  async iniciarProduccion(cliente) {
    await this.fila(cliente).getByRole('button', { name: /acciones del pedido/i }).click();
    await this.page.getByRole('menuitem', { name: /iniciar producción/i }).click();
  }
}
