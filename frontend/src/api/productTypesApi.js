/**
 * api/productTypesApi.js — Servicio API para el catálogo de Tipos de Casetón.
 *
 * Conecta con el endpoint /api/v1/product-types para poblar
 * el selector dinámico en el formulario de creación de pedidos.
 */

import apiClient from './client';

export const productTypesApi = {
  /**
   * Obtiene todos los tipos de casetón activos (Lona, Guadua, Icopor, etc.).
   * @returns {Promise<{ total: number, items: Array }>}
   */
  async getProductTypes() {
    const response = await apiClient.get('/product-types/');
    return response.data;
  },

  /**
   * Crea un producto nuevo junto con su receta BOM completa (Issue #99).
   * @param {Object} data - { nombre, descripcion?, materiales: [{ material_id, cantidad_por_unidad }] }
   */
  async createProductType(data) {
    const payload = {
      nombre: String(data.nombre).trim(),
      descripcion: data.descripcion?.trim() || null,
      materiales: (data.materiales || []).map((item) => ({
        material_id: Number(item.material_id),
        cantidad_por_unidad: Number(item.cantidad_por_unidad),
      })),
    };
    const response = await apiClient.post('/product-types/', payload);
    return response.data;
  },
};

export default productTypesApi;
