/**
 * components/orders/RecipePreviewModal.jsx — Previsualización de Consumo BOM (HU11).
 *
 * Muestra la explosión de materiales requeridos vs disponibles en inventario
 * antes de confirmar el paso a producción.
 *
 * Revisión del proyecto (#209):
 * - Se quitó el botón "Cancelar" (se cierra con ✕ o con Escape).
 * - Si falta material, el ADMINISTRADOR ve "Comprar materiales faltantes": abre el
 *   formulario de compra con esos materiales y una cantidad sugerida ya cargados.
 * - "Confirmar Inicio de Producción" es verde, igual que las demás confirmaciones.
 */

import React, { useEffect, useState } from 'react';
import ordersApi from '../../api/ordersApi';
import { actionButtonStyle } from '../../styles/buttons';
import { buildMissingPurchaseItems } from '../../utils/purchaseSuggestion';

/**
 * @param {Function} [onBuyMissing] - Recibe las líneas sugeridas para la compra. Si no se
 *        pasa (por ejemplo, para el OPERARIO), el botón de comprar no aparece.
 */
export function RecipePreviewModal({ order, isOpen, onClose, onConfirmStart, isStarting, onBuyMissing }) {
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || !order?.id) return;

    setLoading(true);
    setError('');
    setPreview(null);

    ordersApi.getRecipePreview(order.id)
      .then((data) => {
        setPreview(data);
      })
      .catch((err) => {
        const msg = err?.response?.data?.detail || 'No se pudo cargar la previsualización de la receta BOM.';
        setError(typeof msg === 'string' ? msg : JSON.stringify(msg));
      })
      .finally(() => {
        setLoading(false);
      });
  }, [isOpen, order?.id]);

  // Cerrar con Escape
  useEffect(() => {
    const handleKey = (e) => { if (e.key === 'Escape') onClose(); };
    if (isOpen) window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isFeasibleNow = Boolean(preview?.es_factible ?? preview?.es_viable);
  // Materiales con déficit y su cantidad sugerida (lo que falta + stock mínimo + 10 %).
  const missingItems = preview ? buildMissingPurchaseItems(preview.items || preview.materiales) : [];

  return (
    <div
      onClick={(e) => { if (e.target === e.currentTarget && !isStarting) onClose(); }}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        backdropFilter: 'blur(4px)',
        zIndex: 250,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem',
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        style={{
          backgroundColor: '#111827',
          border: '1px solid #1f2937',
          borderRadius: '16px',
          width: '100%',
          maxWidth: '680px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.7)',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div style={{
          padding: '1.25rem 1.75rem',
          borderBottom: '1px solid #1f2937',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: '#0f172a',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{ fontSize: '1.5rem' }}>🧱</span>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '800', color: '#f8fafc' }}>
                Previsualización de Consumo BOM
              </h2>
              <p style={{ margin: '0.15rem 0 0', fontSize: '0.8rem', color: '#94a3b8' }}>
                Pedido: <strong style={{ color: '#38bdf8' }}>{order?.codigo_pedido}</strong> · {order?.tipo_caseton_nombre || 'Casetón'} ({order?.cantidad} uds)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isStarting}
            aria-label="Cerrar"
            style={{ background: 'none', border: 'none', color: '#64748b', fontSize: '1.5rem', cursor: 'pointer', padding: '0.25rem' }}
          >
            ×
          </button>
        </div>

        {/* Content */}
        <div style={{ padding: '1.5rem 1.75rem', overflowY: 'auto', flex: 1 }}>
          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>
              <div style={{
                width: '36px', height: '36px', border: '3px solid #1f2937',
                borderTopColor: '#38bdf8', borderRadius: '50%',
                animation: 'spin 0.8s linear infinite', margin: '0 auto 1rem',
              }} />
              <p style={{ margin: 0, fontSize: '0.9rem' }}>Calculando explosión de materiales BOM...</p>
              <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            </div>
          ) : error ? (
            <div style={{
              backgroundColor: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: '10px',
              padding: '1rem 1.25rem',
              color: '#fca5a5',
              fontSize: '0.88rem',
            }}>
              ⚠️ {error}
            </div>
          ) : preview ? (
            (() => {
              const isFeasible = preview.es_factible ?? preview.es_viable ?? false;
              const itemsList = preview.items || preview.materiales || [];

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  {/* Banner de Viabilidad */}
                  <div style={{
                    padding: '1rem 1.25rem',
                    borderRadius: '12px',
                    backgroundColor: isFeasible ? 'rgba(52, 211, 153, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                    border: `1px solid ${isFeasible ? 'rgba(52, 211, 153, 0.35)' : 'rgba(239, 68, 68, 0.35)'}`,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.85rem',
                  }}>
                    <span style={{ fontSize: '1.6rem' }}>{isFeasible ? '✅' : '⚠️'}</span>
                    <div>
                      <div style={{
                        fontSize: '0.95rem',
                        fontWeight: '700',
                        color: isFeasible ? '#34d399' : '#f87171',
                      }}>
                        {isFeasible ? 'Stock Suficiente — Producción Factible' : 'Déficit de Materiales Detectado'}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: isFeasible ? '#6ee7b7' : '#fca5a5', marginTop: '0.15rem' }}>
                        {isFeasible
                          ? 'Todas las materias primas cuentan con existencias suficientes en bodega para fabricar las unidades solicitadas.'
                          : 'El inventario no cuenta con suficiente stock de una o más materias primas para completar la orden.'}
                      </div>
                    </div>
                  </div>

                  {/* Resumen de Déficits si no es factible */}
                  {!isFeasible && preview.resumen_deficits?.length > 0 && (
                    <div style={{
                      backgroundColor: '#1f1315',
                      border: '1px solid #451a1a',
                      borderRadius: '10px',
                      padding: '0.9rem 1.1rem',
                      fontSize: '0.82rem',
                      color: '#fca5a5',
                    }}>
                      <div style={{ fontWeight: '700', color: '#f87171', marginBottom: '0.4rem' }}>
                        Materias primas faltantes:
                      </div>
                      <ul style={{ margin: 0, paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        {preview.resumen_deficits.map((d, i) => (
                          <li key={i}>{d}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Tabla de Explosión de Materiales */}
                  <div style={{
                    backgroundColor: '#0b0f19',
                    border: '1px solid #1f2937',
                    borderRadius: '10px',
                    overflow: 'hidden',
                  }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#111827', borderBottom: '1px solid #1f2937', color: '#94a3b8', fontSize: '0.72rem', textTransform: 'uppercase' }}>
                          <th style={{ padding: '0.75rem 1rem' }}>Materia Prima</th>
                          <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Requerido Total</th>
                          <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Stock Disponible</th>
                          <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Déficit</th>
                          <th style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>Estado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {itemsList.map((m) => {
                          const cantReq = Number(m.cantidad_requerida ?? m.cantidad_total_requerida ?? 0);
                          const stockDisp = Number(m.stock_disponible ?? m.stock_actual ?? 0);
                          const def = Number(m.deficit ?? 0);

                          return (
                            <tr key={m.material_id} style={{ borderBottom: '1px solid #1a2332' }}>
                              <td style={{ padding: '0.75rem 1rem', fontWeight: '600', color: '#f8fafc' }}>
                                {m.material_nombre}
                              </td>
                              <td style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: '700', color: '#e2e8f0' }}>
                                {cantReq.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {m.unidad_medida}
                              </td>
                              <td style={{
                                padding: '0.75rem 1rem',
                                textAlign: 'right',
                                fontWeight: '700',
                                color: m.suficiente ? '#34d399' : '#f87171',
                              }}>
                                {stockDisp.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {m.unidad_medida}
                              </td>
                              <td style={{
                                padding: '0.75rem 1rem',
                                textAlign: 'right',
                                fontWeight: '600',
                                color: def > 0 ? '#f87171' : '#64748b',
                              }}>
                                {def > 0 ? `${def.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${m.unidad_medida}` : '0.00'}
                              </td>
                              <td style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>
                                <span style={{
                                  padding: '0.2rem 0.55rem',
                                  borderRadius: '9999px',
                                  fontSize: '0.72rem',
                                  fontWeight: '700',
                                  backgroundColor: m.suficiente ? 'rgba(52, 211, 153, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                                  color: m.suficiente ? '#34d399' : '#f87171',
                                  border: `1px solid ${m.suficiente ? 'rgba(52, 211, 153, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                                }}>
                                  {m.suficiente ? '✓ Suficiente' : '✗ Déficit'}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()
          ) : null}
        </div>

        {/* Footer */}
        <div style={{
          padding: '1.25rem 1.75rem',
          borderTop: '1px solid #1f2937',
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '0.75rem',
          backgroundColor: '#0f172a',
        }}>
          {/* ¿Qué? Atajo del administrador cuando falta material (revisión, #209). */}
          {onBuyMissing && missingItems.length > 0 && (
            <button
              type="button"
              onClick={() => onBuyMissing(missingItems)}
              disabled={isStarting}
              style={{ ...actionButtonStyle('primary', { enabled: !isStarting }), padding: '0.6rem 1.25rem', fontSize: '0.88rem' }}
            >
              🛒 Comprar materiales faltantes
            </button>
          )}

          <button
            type="button"
            onClick={() => onConfirmStart(order)}
            disabled={isStarting || loading || !isFeasibleNow}
            style={{ ...actionButtonStyle('success', { enabled: isFeasibleNow, busy: isStarting }), padding: '0.6rem 1.25rem', fontSize: '0.88rem' }}
          >
            {isStarting ? (
              <>
                <span style={{
                  width: '14px', height: '14px', border: '2px solid #ffffff',
                  borderTopColor: 'transparent', borderRadius: '50%',
                  display: 'inline-block', animation: 'spin 0.7s linear infinite',
                }} />
                Iniciando Producción...
              </>
            ) : (
              '⚙️ Confirmar Inicio de Producción'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default RecipePreviewModal;
