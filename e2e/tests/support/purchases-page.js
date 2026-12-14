/**
 * tests/support/purchases-page.js — Objeto de página de Abastecimiento (compras).
 *
 * ¿Qué? Junta los locators y las acciones repetidas de /purchases: abrir el formulario
 *       de compra y llenar el proveedor y la primera línea.
 * ¿Para qué? Los tests del flujo "compra de material" repiten esos pasos.
 * ¿Impacto? No tiene aserciones: lo que se verifica queda en cada test.
 */
export class PurchasesPage {
  constructor(page) {
    this.page = page;
    this.botonRegistrar = page.getByRole('button', { name: /registrar compra/i });
    // ¿Qué? "Empieza con Proveedor" (revisión, #209): la página ahora también tiene el filtro
    //       "Filtrar por proveedor"; con /proveedor/i Playwright encontraba 2 campos y fallaba.
    this.proveedor = page.getByLabel(/^proveedor/i);
    this.botonConfirmar = page.getByRole('button', { name: /confirmar compra/i });
  }

  async goto() {
    await this.page.goto('/purchases');
  }

  async abrirFormulario() {
    await this.botonRegistrar.click();
  }

  // Llena el proveedor y la línea 1 (sin enviar). Las opciones se eligen por su texto.
  async llenarCompra({ proveedor, material, cantidad, precio }) {
    await this.proveedor.selectOption({ label: `${proveedor.nombre_empresa} (NIT: ${proveedor.nit})` });
    await this.page
      .getByLabel('Material de la línea 1')
      .selectOption({ label: `${material.nombre} (${material.unidad_medida})` });
    await this.page.getByLabel('Cantidad de la línea 1').fill(String(cantidad));
    await this.page.getByLabel('Precio unitario de la línea 1').fill(String(precio));
  }
}
