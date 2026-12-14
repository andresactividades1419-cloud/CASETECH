/**
 * components/purchases/PurchaseModal.jsx — Modal interactivo de creación de Órdenes de Compra (HU07).
 *
 * Características:
 * - Selector dinámico de Proveedores activos.
 * - Fecha de compra y observaciones (factura / remisión).
 * - Lista dinámica de materias primas con cálculo reactivo de subtotales y gran total en COP.
 * - Validación por cada línea de material.
 * - Ingreso automático de stock y movimiento de kardex al confirmar.
 * - Revisión del proyecto (#209): puede abrirse con materiales ya cargados (initialItems,
 *   desde "Comprar materiales faltantes" de Pedidos), listas A → Z y límites del backend.
 */

import React, { useEffect, useRef, useState } from 'react';
import materialsApi from '../../api/materialsApi';
import providersApi from '../../api/providersApi';
import purchasesApi from '../../api/purchasesApi';
import { primaryButtonStyle } from '../../styles/buttons';
import { getLocalToday } from '../../utils/dateUtils';
import CharCounter from '../common/CharCounter';
import { NUMBER_LIMITS, TEXT_LIMITS } from '../../utils/fieldLimits';
import { sortOptions } from '../../utils/sortList';

// ¿Qué? Cuántos decimales acepta el backend: cantidad NUMERIC(12,3), precio NUMERIC(12,2).
const decimalsOf = (value) => (String(value).includes('.') ? String(value).split('.')[1].length : 0);
const OBS_MAX = TEXT_LIMITS.purchase.observaciones;
const EMPTY_ITEM = () => ({ material_id: '', cantidad: '', precio_unitario: '' });

const formatCOP = (val) => {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(val || 0);
};

const INPUT_STYLE = {
  width: '100%',
  padding: '0.6rem 0.85rem',
  backgroundColor: '#0f172a',
  border: '1px solid #334155',
  borderRadius: '8px',
  color: '#f1f5f9',
  fontSize: '0.875rem',
  outline: 'none',
  boxSizing: 'border-box',
  transition: 'border-color 0.15s ease',
};

const LABEL_STYLE = {
  display: 'block',
  fontSize: '0.75rem',
  fontWeight: '700',
  color: '#94a3b8',
  marginBottom: '0.35rem',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
};

/**
 * @param {Array} [initialItems] - Líneas ya cargadas: [{ material_id, cantidad, material_nombre,
 *        unidad_medida }]. El precio queda vacío para que la persona lo escriba.
 */
export function PurchaseModal({ isOpen, onClose, onSuccess, initialItems = null }) {
  const [providers, setProviders] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [loadingData, setLoadingData] = useState(false);

  const [proveedorId, setProveedorId] = useState('');
  const [fechaCompra, setFechaCompra] = useState(() => getLocalToday());
  const [observaciones, setObservaciones] = useState('');

  const [items, setItems] = useState([EMPTY_ITEM()]);

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');

  const firstSelectRef = useRef(null);

  // Cargar catálogo de proveedores y materiales al abrir modal
  useEffect(() => {
    if (!isOpen) return;

    setLoadingData(true);
    setApiError('');
    setErrors({});
    setProveedorId('');
    setFechaCompra(getLocalToday());
    setObservaciones('');
    // ¿Qué? Si llegan líneas sugeridas, el formulario empieza con ellas (precio vacío).
    setItems(initialItems?.length
      ? initialItems.map((it) => ({ material_id: String(it.material_id), cantidad: String(it.cantidad), precio_unitario: '' }))
      : [EMPTY_ITEM()]);

    Promise.all([
      providersApi.getProviders({ limit: 100, include_inactive: false }),
      materialsApi.getMaterials({ limit: 100, activo: true }),
    ])
      .then(([provData, matData]) => {
        const activeProviders = (provData.items || []).filter((p) => p.activo !== false);
        const activeMaterials = (matData.items || []).filter((m) => m.activo !== false);
        // Un material sugerido que no vino entre los primeros 100 se agrega igual a la lista,
        // para que su línea no quede en blanco.
        const missing = (initialItems || [])
          .filter((it) => !activeMaterials.some((m) => String(m.id) === String(it.material_id)))
          .map((it) => ({ id: it.material_id, nombre: it.material_nombre, unidad_medida: it.unidad_medida }));
        setProviders(sortOptions(activeProviders, (p) => p.nombre_empresa));
        setMaterials(sortOptions([...activeMaterials, ...missing], (m) => m.nombre));
      })
      .catch((err) => {
        setApiError('Error al cargar catálogos de proveedores o materiales.');
      })
      .finally(() => setLoadingData(false));
  }, [isOpen, initialItems]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => firstSelectRef.current?.focus(), 80);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Manejo de ítems dinámicos
  const handleItemChange = (index, field, value) => {
    const updated = [...items];
    updated[index][field] = value;
    setItems(updated);

    if (errors[`item_${index}_${field}`]) {
      setErrors((prev) => ({ ...prev, [`item_${index}_${field}`]: '' }));
    }
    if (apiError) setApiError('');
  };

  const addItemRow = () => {
    setItems([...items, EMPTY_ITEM()]);
  };

  const removeItemRow = (index) => {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== index));
  };

  // Cálculo del Total General
  const calculateTotal = () => {
    return items.reduce((acc, it) => {
      const cant = parseFloat(it.cantidad) || 0;
      const precio = parseFloat(it.precio_unitario) || 0;
      return acc + (cant * precio);
    }, 0);
  };

  const getValidationErrors = () => {
    const newErrors = {};

    if (!proveedorId) {
      newErrors.proveedor_id = 'Seleccione un proveedor.';
    }

    if (!fechaCompra) {
      newErrors.fecha_compra = 'Indique la fecha de la compra.';
    }

    if (items.length === 0) {
      newErrors.general = 'Debe agregar al menos un material a la compra.';
    }

    items.forEach((it, idx) => {
      if (!it.material_id) {
        newErrors[`item_${idx}_material_id`] = 'Seleccione material.';
      }
      const c = parseFloat(it.cantidad);
      if (!it.cantidad || isNaN(c) || c <= 0) {
        newErrors[`item_${idx}_cantidad`] = 'Cantidad > 0.';
      } else if (c > NUMBER_LIMITS.stock || decimalsOf(it.cantidad) > 3) {
        // Lo que no cabe en NUMERIC(12,3) el backend lo rechaza con 422 (revisión, #209).
        newErrors[`item_${idx}_cantidad`] = 'Máx. 999999999.999 y 3 decimales.';
      }
      const p = parseFloat(it.precio_unitario);
      if (it.precio_unitario === '' || isNaN(p) || p < 0) {
        newErrors[`item_${idx}_precio_unitario`] = 'Precio >= 0.';
      } else if (p > NUMBER_LIMITS.price || decimalsOf(it.precio_unitario) > 2) {
        newErrors[`item_${idx}_precio_unitario`] = 'Máx. 2 decimales.';
      }
    });

    return newErrors;
  };

  const isFormValid = Object.keys(getValidationErrors()).length === 0;

  const validate = () => {
    const newErrors = getValidationErrors();
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setApiError('');

    try {
      const payload = {
        proveedor_id: Number(proveedorId),
        fecha_compra: fechaCompra,
        items: items.map((it) => ({
          material_id: Number(it.material_id),
          cantidad: Number(it.cantidad),
          precio_unitario: Number(it.precio_unitario),
        })),
        observaciones: observaciones ? observaciones.trim() : null,
      };

      const response = await purchasesApi.createPurchase(payload);
      const successMsg = response?.codigo_compra
        ? `Orden de compra ${response.codigo_compra} registrada exitosamente con ingreso a inventario.`
        : 'Orden de compra registrada exitosamente.';

      onSuccess(successMsg);
      onClose();
    } catch (err) {
      console.error('Error al registrar orden de compra:', err);
      const detail = err.response?.data?.detail;
      const errorMsg = typeof detail === 'string'
        ? detail
        : (Array.isArray(detail) ? detail.map((d) => d.msg).join(', ') : (err.message || 'Error al procesar la compra.'));
      setApiError(errorMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const totalCOP = calculateTotal();

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.78)',
      backdropFilter: 'blur(4px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 50,
      padding: '1rem',
    }}>
      <div style={{
        backgroundColor: '#111827',
        border: '1px solid #1f2937',
        borderRadius: '16px',
        width: '100%',
        maxWidth: '840px',
        maxHeight: '90vh',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        animation: 'fadeIn 0.2s ease-out',
      }}>
        {/* Header */}
        <div style={{
          padding: '1.25rem 1.75rem',
          borderBottom: '1px solid #1f2937',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: '#1e293b',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              backgroundColor: 'rgba(56, 189, 248, 0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.25rem',
              color: '#38bdf8',
            }}>
              🛒
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '700', color: '#f8fafc' }}>
                Registrar Orden de Compra & Abastecimiento
              </h3>
              <p style={{ margin: 0, fontSize: '0.75rem', color: '#94a3b8' }}>
                Ingreso atómico de stock e historial inmutable en Kardex
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              fontSize: '1.25rem',
              padding: '0.25rem',
              lineHeight: 1,
            }}
          >
            ✕
          </button>
        </div>

        {/* Cuerpo del Formulario con scroll */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflowY: 'auto' }}>
          <div style={{ padding: '1.5rem 1.75rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {apiError && (
              <div style={{
                padding: '0.75rem 1rem',
                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                borderRadius: '8px',
                color: '#f87171',
                fontSize: '0.85rem',
                display: 'flex',
                gap: '0.5rem',
              }}>
                <span>⚠️</span>
                <span>{apiError}</span>
              </div>
            )}

            {/* ¿Qué? Cada etiqueta lleva htmlFor y su campo el mismo id (pm-proveedor, pm-fecha, pm-obs);
                los campos de cada línea llevan aria-label ("Material de la línea 1", ...).
                ¿Para qué? Que el lector de pantalla anuncie cada campo y que los tests los encuentren
                por su nombre (getByLabel), como pide el bootcamp (semana 7).
                ¿Impacto? Sin esto, los campos no tienen nombre accesible. No cambia nada visual. */}
            {/* Cabecera: Proveedor y Fecha */}
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1rem' }}>
              <div>
                <label htmlFor="pm-proveedor" style={LABEL_STYLE}>
                  Proveedor <span style={{ color: '#f87171' }}>*</span>
                </label>
                <select
                  id="pm-proveedor"
                  ref={firstSelectRef}
                  value={proveedorId}
                  onChange={(e) => {
                    setProveedorId(e.target.value);
                    if (errors.proveedor_id) setErrors((prev) => ({ ...prev, proveedor_id: '' }));
                  }}
                  disabled={loadingData}
                  style={{
                    ...INPUT_STYLE,
                    borderColor: errors.proveedor_id ? '#f87171' : '#334155',
                    cursor: 'pointer',
                  }}
                >
                  <option value="">-- Seleccione un proveedor activo --</option>
                  {providers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre_empresa} (NIT: {p.nit})
                    </option>
                  ))}
                </select>
                {errors.proveedor_id && (
                  <div style={{ color: '#f87171', fontSize: '0.75rem', marginTop: '0.25rem' }}>
                    {errors.proveedor_id}
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="pm-fecha" style={LABEL_STYLE}>
                  Fecha de Compra <span style={{ color: '#f87171' }}>*</span>
                </label>
                <input
                  id="pm-fecha"
                  type="date"
                  value={fechaCompra}
                  onChange={(e) => setFechaCompra(e.target.value)}
                  style={{
                    ...INPUT_STYLE,
                    borderColor: errors.fecha_compra ? '#f87171' : '#334155',
                  }}
                />
              </div>
            </div>

            {/* Observaciones / Factura */}
            <div>
              <label htmlFor="pm-obs" style={LABEL_STYLE}>Observaciones / N° Factura o Remisión (Opcional)</label>
              <input
                id="pm-obs"
                type="text"
                maxLength={OBS_MAX}
                placeholder="Ej. Factura Electrónica FE-8921 - Entrega directa en bodega central"
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                style={INPUT_STYLE}
              />
              <div style={{ textAlign: 'right' }}>
                <CharCounter id="pm-obs-contador" value={observaciones} max={OBS_MAX} />
              </div>
            </div>

            {/* Aviso cuando el formulario llegó con los materiales faltantes de un pedido */}
            {initialItems?.length > 0 && (
              <div role="status" style={{
                padding: '0.75rem 1rem',
                backgroundColor: 'rgba(37, 99, 235, 0.12)',
                border: '1px solid rgba(37, 99, 235, 0.35)',
                borderRadius: '8px',
                color: '#93c5fd',
                fontSize: '0.82rem',
              }}>
                🛒 Se cargaron {initialItems.length} material(es) faltante(s) con una cantidad sugerida:
                lo que falta para el pedido + el stock mínimo + 10 %. Puede cambiar la cantidad y
                debe escribir el proveedor y el precio.
              </div>
            )}

            {/* Tabla Dinámica de Ítems */}
            <div style={{ marginTop: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: '700', color: '#e2e8f0', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Detalle de Materias Primas a Abastecer
                </div>
                <button
                  type="button"
                  onClick={addItemRow}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.35rem 0.75rem',
                    backgroundColor: 'rgba(56, 189, 248, 0.12)',
                    border: '1px solid rgba(56, 189, 248, 0.3)',
                    borderRadius: '6px',
                    color: '#38bdf8',
                    fontSize: '0.78rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  <span>➕</span>
                  <span>Agregar Material</span>
                </button>
              </div>

              <div style={{
                backgroundColor: '#0b0f19',
                border: '1px solid #1f2937',
                borderRadius: '10px',
                overflow: 'hidden',
              }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#1e293b', borderBottom: '1px solid #334155', color: '#94a3b8', fontSize: '0.72rem', textTransform: 'uppercase' }}>
                      <th style={{ padding: '0.6rem 0.75rem', textAlign: 'left', width: '40%' }}>Materia Prima</th>
                      <th style={{ padding: '0.6rem 0.75rem', textAlign: 'right', width: '20%' }}>Cantidad</th>
                      <th style={{ padding: '0.6rem 0.75rem', textAlign: 'right', width: '20%' }}>Precio Unit. (COP)</th>
                      <th style={{ padding: '0.6rem 0.75rem', textAlign: 'right', width: '15%' }}>Subtotal</th>
                      <th style={{ padding: '0.6rem 0.5rem', textAlign: 'center', width: '5%' }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((it, idx) => {
                      const selMat = materials.find((m) => String(m.id) === String(it.material_id));
                      const cantNum = parseFloat(it.cantidad) || 0;
                      const precNum = parseFloat(it.precio_unitario) || 0;
                      const subtotal = cantNum * precNum;

                      return (
                        <tr key={idx} style={{ borderBottom: '1px solid #1e293b' }}>
                          {/* Selector de Material */}
                          <td style={{ padding: '0.5rem 0.75rem' }}>
                            <select
                              aria-label={`Material de la línea ${idx + 1}`}
                              value={it.material_id}
                              onChange={(e) => handleItemChange(idx, 'material_id', e.target.value)}
                              style={{
                                ...INPUT_STYLE,
                                padding: '0.45rem 0.6rem',
                                fontSize: '0.8rem',
                                borderColor: errors[`item_${idx}_material_id`] ? '#f87171' : '#334155',
                              }}
                            >
                              <option value="">-- Seleccione --</option>
                              {materials.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.nombre} ({m.unidad_medida})
                                </option>
                              ))}
                            </select>
                            {selMat && (
                              <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '0.15rem' }}>
                                Stock actual: {selMat.stock_actual} {selMat.unidad_medida}
                              </div>
                            )}
                          </td>

                          {/* Cantidad */}
                          <td style={{ padding: '0.5rem 0.75rem' }}>
                            <div style={{ position: 'relative' }}>
                              <input
                                aria-label={`Cantidad de la línea ${idx + 1}`}
                                type="number"
                                step="0.001"
                                min="0.001"
                                max={NUMBER_LIMITS.stock}
                                placeholder="0.00"
                                value={it.cantidad}
                                onChange={(e) => handleItemChange(idx, 'cantidad', e.target.value)}
                                style={{
                                  ...INPUT_STYLE,
                                  padding: '0.45rem 0.6rem',
                                  fontSize: '0.8rem',
                                  textAlign: 'right',
                                  borderColor: errors[`item_${idx}_cantidad`] ? '#f87171' : '#334155',
                                }}
                              />
                            </div>
                          </td>

                          {/* Precio Unitario */}
                          <td style={{ padding: '0.5rem 0.75rem' }}>
                            <input
                              aria-label={`Precio unitario de la línea ${idx + 1}`}
                              type="number"
                              step="0.01"
                              min="0"
                              max={NUMBER_LIMITS.price}
                              placeholder="$ 0.00"
                              value={it.precio_unitario}
                              onChange={(e) => handleItemChange(idx, 'precio_unitario', e.target.value)}
                              style={{
                                ...INPUT_STYLE,
                                padding: '0.45rem 0.6rem',
                                fontSize: '0.8rem',
                                textAlign: 'right',
                                borderColor: errors[`item_${idx}_precio_unitario`] ? '#f87171' : '#334155',
                              }}
                            />
                          </td>

                          {/* Subtotal Calculado */}
                          <td style={{ padding: '0.5rem 0.75rem', textAlign: 'right', fontWeight: '700', color: '#38bdf8', fontSize: '0.85rem' }}>
                            {formatCOP(subtotal)}
                          </td>

                          {/* Botón Eliminar */}
                          <td style={{ padding: '0.5rem 0.5rem', textAlign: 'center' }}>
                            <button
                              type="button"
                              onClick={() => removeItemRow(idx)}
                              disabled={items.length <= 1}
                              title="Eliminar fila"
                              style={{
                                background: 'transparent',
                                border: 'none',
                                color: items.length > 1 ? '#f87171' : '#475569',
                                cursor: items.length > 1 ? 'pointer' : 'not-allowed',
                                fontSize: '1rem',
                                padding: '0.2rem',
                              }}
                            >
                              🗑️
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Footer con Resumen y Total */}
          <div style={{
            padding: '1.25rem 1.75rem',
            borderTop: '1px solid #1f2937',
            backgroundColor: '#111827',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
              <div>
                <span style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', display: 'block' }}>
                  Ítems
                </span>
                <strong style={{ color: '#f8fafc', fontSize: '1.05rem' }}>
                  {items.length} {items.length === 1 ? 'material' : 'materiales'}
                </strong>
              </div>
              <div style={{ borderLeft: '1px solid #334155', paddingLeft: '1.5rem' }}>
                <span style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', display: 'block' }}>
                  Total Compra
                </span>
                <strong style={{ color: '#4ade80', fontSize: '1.35rem', fontWeight: '800' }}>
                  {formatCOP(totalCOP)}
                </strong>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                style={{
                  padding: '0.6rem 1.2rem',
                  backgroundColor: 'transparent',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#94a3b8',
                  fontSize: '0.85rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting || !isFormValid}
                style={primaryButtonStyle(isFormValid, submitting)}
              >
                {submitting ? (
                  <>
                    <span style={{ display: 'inline-block', animation: 'spin 1s linear infinite' }}>⏳</span>
                    <span>Procesando Ingreso...</span>
                  </>
                ) : (
                  <>
                    <span>📦</span>
                    <span>Confirmar Compra & Ingresar Stock</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export default PurchaseModal;
