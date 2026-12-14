/**
 * components/recipes/NewRecipeModal.jsx — Modal para crear un producto nuevo y su receta BOM completa (Issue #99).
 */

import React, { useEffect, useState } from 'react';
import productTypesApi from '../../api/productTypesApi';
import { primaryButtonStyle } from '../../styles/buttons';
import { NUMBER_LIMITS, TEXT_LIMITS } from '../../utils/fieldLimits';
import { isValidRecipeQuantity } from '../../utils/recipeQuantity';
import { sortOptions } from '../../utils/sortList';

const EMPTY_ROW = () => ({ material_id: '', cantidad_por_unidad: '' });

export function NewRecipeModal({ isOpen, onClose, onSuccess, materials = [] }) {
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [rows, setRows] = useState([EMPTY_ROW()]);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setNombre('');
      setDescripcion('');
      setRows([EMPTY_ROW()]);
      setApiError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const sortedMaterials = sortOptions(materials, (m) => m.nombre);
  const selectedIds = rows.map((r) => String(r.material_id)).filter(Boolean);
  const hasDuplicates = new Set(selectedIds).size !== selectedIds.length;
  const allRowsValid =
    rows.length > 0 &&
    rows.every(
      (r) => String(r.material_id).trim() !== '' && isValidRecipeQuantity(r.cantidad_por_unidad),
    );
  const isFormValid = nombre.trim().length > 0 && allRowsValid && !hasDuplicates;

  const handleRowChange = (index, field, value) => {
    setRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)),
    );
  };

  const handleAddRow = () => {
    setRows((prev) => [...prev, EMPTY_ROW()]);
  };

  const handleRemoveRow = (index) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isFormValid) return;
    setApiError(null);

    try {
      setLoading(true);
      const created = await productTypesApi.createProductType({
        nombre,
        descripcion,
        materiales: rows,
      });
      onSuccess(created);
      onClose();
    } catch (err) {
      console.error('Error al crear producto y receta:', err);
      if (err.response?.status === 409) {
        setApiError(err.response?.data?.detail || 'Ya existe un producto con ese nombre.');
      } else if (err.response?.status === 403) {
        setApiError('Acceso denegado: se requiere rol ADMINISTRADOR.');
      } else if (!err.response) {
        setApiError('No se pudo conectar con el servidor backend.');
      } else {
        setApiError(err.response?.data?.detail || 'Error inesperado al crear el producto.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(3, 7, 18, 0.8)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
        padding: '1rem',
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: '#111827',
          border: '1px solid #1f2937',
          borderRadius: '16px',
          maxWidth: '600px',
          width: '100%',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.8)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '90vh',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{
          padding: '1.25rem 1.5rem',
          borderBottom: '1px solid #1f2937',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: '#0d131f',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{ fontSize: '1.5rem' }}>🧾</span>
            <div>
              <h2 style={{ fontSize: '1.15rem', fontWeight: '700', margin: 0, color: '#f8fafc' }}>
                Nueva Receta de Producto
              </h2>
              <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: 0 }}>
                Registra un producto nuevo y sus materiales en un solo paso
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              backgroundColor: 'transparent',
              border: 'none',
              color: '#94a3b8',
              fontSize: '1.25rem',
              cursor: 'pointer',
              padding: '0.25rem',
              borderRadius: '6px',
            }}
          >
            ✕
          </button>
        </div>

        {apiError && (
          <div style={{
            margin: '1rem 1.5rem 0 1.5rem',
            padding: '0.75rem 1rem',
            backgroundColor: 'rgba(239, 68, 68, 0.12)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            borderRadius: '8px',
            color: '#fca5a5',
            fontSize: '0.85rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
          }}>
            <span>⚠️</span>
            <span>{apiError}</span>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          style={{
            padding: '1.5rem',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.15rem',
          }}
        >
          <div>
            <label
              htmlFor="new-product-nombre"
              style={{ display: 'block', fontSize: '0.8rem', fontWeight: '600', color: '#cbd5e1', marginBottom: '0.35rem' }}
            >
              Nombre del Producto <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <input
              id="new-product-nombre"
              type="text"
              maxLength={TEXT_LIMITS.productType.nombre}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              disabled={loading}
              placeholder="Ej: Bloque estructural, Panel térmico..."
              style={{
                width: '100%',
                padding: '0.7rem 0.85rem',
                backgroundColor: '#1f2937',
                border: '1px solid #374151',
                borderRadius: '8px',
                color: '#ffffff',
                fontSize: '0.9rem',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <div>
            <label
              htmlFor="new-product-descripcion"
              style={{ display: 'block', fontSize: '0.8rem', fontWeight: '600', color: '#cbd5e1', marginBottom: '0.35rem' }}
            >
              Descripción (opcional)
            </label>
            <input
              id="new-product-descripcion"
              type="text"
              maxLength={TEXT_LIMITS.productType.descripcion}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              disabled={loading}
              placeholder="Especificaciones o uso del producto"
              style={{
                width: '100%',
                padding: '0.7rem 0.85rem',
                backgroundColor: '#1f2937',
                border: '1px solid #374151',
                borderRadius: '8px',
                color: '#ffffff',
                fontSize: '0.9rem',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: '600', color: '#cbd5e1' }}>
                Materiales de la Receta <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <button
                type="button"
                onClick={handleAddRow}
                disabled={loading || rows.length >= materials.length}
                style={{
                  padding: '0.35rem 0.7rem',
                  backgroundColor: '#1e293b',
                  color: '#38bdf8',
                  border: '1px solid #334155',
                  borderRadius: '6px',
                  fontSize: '0.78rem',
                  fontWeight: '600',
                  cursor: loading || rows.length >= materials.length ? 'not-allowed' : 'pointer',
                  opacity: loading || rows.length >= materials.length ? 0.5 : 1,
                }}
              >
                + Agregar material
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {rows.map((row, idx) => {
                const selectedMat = materials.find((m) => String(m.id) === String(row.material_id));
                const otherSelected = new Set(
                  rows
                    .filter((_, i) => i !== idx)
                    .map((r) => String(r.material_id))
                    .filter(Boolean),
                );

                return (
                  <div
                    key={idx}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 140px auto',
                      gap: '0.5rem',
                      alignItems: 'center',
                      backgroundColor: '#0f172a',
                      padding: '0.6rem',
                      borderRadius: '8px',
                      border: '1px solid #1f2937',
                    }}
                  >
                    <select
                      aria-label={`Material ${idx + 1}`}
                      value={row.material_id}
                      onChange={(e) => handleRowChange(idx, 'material_id', e.target.value)}
                      disabled={loading}
                      style={{
                        width: '100%',
                        padding: '0.55rem 0.7rem',
                        backgroundColor: '#1f2937',
                        border: '1px solid #374151',
                        borderRadius: '6px',
                        color: '#ffffff',
                        fontSize: '0.85rem',
                        outline: 'none',
                      }}
                    >
                      <option value="">— Seleccionar material —</option>
                      {sortedMaterials.map((m) => (
                        <option
                          key={m.id}
                          value={m.id}
                          disabled={otherSelected.has(String(m.id))}
                        >
                          {m.nombre} ({m.unidad_medida})
                        </option>
                      ))}
                    </select>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <input
                        aria-label={`Cantidad ${idx + 1}`}
                        type="number"
                        step="0.0001"
                        min="0.0001"
                        max={NUMBER_LIMITS.recipeQuantity}
                        value={row.cantidad_por_unidad}
                        onChange={(e) => handleRowChange(idx, 'cantidad_por_unidad', e.target.value)}
                        disabled={loading}
                        placeholder="Cant."
                        style={{
                          width: '100%',
                          padding: '0.55rem 0.65rem',
                          backgroundColor: '#1f2937',
                          border: '1px solid #374151',
                          borderRadius: '6px',
                          color: '#ffffff',
                          fontSize: '0.85rem',
                          outline: 'none',
                        }}
                      />
                      <span style={{ fontSize: '0.75rem', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                        {selectedMat?.unidad_medida || 'u'}
                      </span>
                    </div>

                    <button
                      type="button"
                      aria-label={`Quitar material ${idx + 1}`}
                      onClick={() => handleRemoveRow(idx)}
                      disabled={loading || rows.length <= 1}
                      style={{
                        padding: '0.45rem 0.6rem',
                        backgroundColor: 'rgba(239, 68, 68, 0.12)',
                        color: '#f87171',
                        border: '1px solid rgba(239, 68, 68, 0.25)',
                        borderRadius: '6px',
                        fontSize: '0.8rem',
                        cursor: loading || rows.length <= 1 ? 'not-allowed' : 'pointer',
                        opacity: loading || rows.length <= 1 ? 0.35 : 1,
                      }}
                    >
                      ✕
                    </button>
                  </div>
                );
              })}
            </div>
            {hasDuplicates && (
              <span style={{ fontSize: '0.75rem', color: '#f87171', marginTop: '0.35rem', display: 'block' }}>
                No repitas el mismo material en la receta.
              </span>
            )}
          </div>

          <div style={{
            marginTop: '0.75rem',
            paddingTop: '1rem',
            borderTop: '1px solid #1f2937',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.75rem',
          }}>
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              style={{
                padding: '0.65rem 1.25rem',
                backgroundColor: '#1e293b',
                color: '#cbd5e1',
                border: '1px solid #334155',
                borderRadius: '8px',
                fontSize: '0.9rem',
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading || !isFormValid}
              style={primaryButtonStyle(isFormValid, loading)}
            >
              {loading ? 'Guardando...' : 'Guardar Receta'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default NewRecipeModal;
