/**
 * components/adjustments/ReviewModal.jsx — Modal de revisión de ajustes para ADMINISTRADORES.
 *
 * Permite:
 * - Visualizar la auditoría de la solicitud (Material, Tipo, Cantidad, Solicitante, Motivo).
 * - Seleccionar decisión: APROBAR (aplica al inventario vía SP) o RECHAZAR.
 * - Agregar observaciones de auditoría opcionales.
 * - Control y aviso informativo de regla de doble firma, habilitado para administradores.
 */

import React, { useEffect, useState } from 'react';
import adjustmentsApi from '../../api/adjustmentsApi';
import { useAuth } from '../../context/AuthContext';
import CharCounter from '../common/CharCounter';
import { TEXT_LIMITS } from '../../utils/fieldLimits';
import { ACTION_COLORS, actionButtonStyle } from '../../styles/buttons';

export function ReviewModal({ isOpen, onClose, adjustment, onSuccess }) {
  const { user, isAdmin } = useAuth();
  const [aprobado, setAprobado] = useState(null);
  const [observaciones, setObservaciones] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setAprobado(null);
      setObservaciones('');
      setApiError('');
    }
  }, [isOpen, adjustment?.id]);

  if (!isOpen || !adjustment) return null;

  const isSelfRequester = user && (Number(user.id) === Number(adjustment.solicitante_id) || Number(user.id) === Number(adjustment.solicitado_por));
  const hasDecision = aprobado !== null;
  const canSubmit = hasDecision && !(!isAdmin && isSelfRequester);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setApiError('');

    try {
      const response = await adjustmentsApi.reviewAdjustment(adjustment.id, {
        aprobado: aprobado,
        observaciones: observaciones,
      });

      const actionText = aprobado ? 'aprobado y aplicado al stock' : 'rechazado';
      onSuccess(response, `Ajuste #${adjustment.id} ${actionText} correctamente.`);
      onClose();
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || 'Error al procesar la revisión del ajuste.';
      setApiError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.8)',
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
        maxWidth: '540px',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
        overflow: 'hidden',
        animation: 'fadeIn 0.2s ease-out',
      }}>
        {/* Header */}
        <div style={{
          padding: '1.25rem 1.5rem',
          borderBottom: '1px solid #1f2937',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: '#1e293b',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              backgroundColor: 'rgba(168, 85, 247, 0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.2rem',
              color: '#c084fc',
            }}>
              🛡️
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '700', color: '#f8fafc' }}>
                Revisión de Ajuste #{adjustment.id}
              </h3>
              <p style={{ margin: 0, fontSize: '0.75rem', color: '#94a3b8' }}>
                Autorización de Administrador · Doble Firma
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

        {/* Resumen del ajuste a auditar */}
        <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #1f2937', backgroundColor: '#0b0f19' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', fontSize: '0.85rem' }}>
            <div>
              <span style={{ color: '#64748b', fontSize: '0.75rem', textTransform: 'uppercase', display: 'block' }}>Materia Prima</span>
              <strong style={{ color: '#f1f5f9' }}>{adjustment.material_nombre || `ID #${adjustment.material_id}`}</strong>
            </div>
            <div>
              <span style={{ color: '#64748b', fontSize: '0.75rem', textTransform: 'uppercase', display: 'block' }}>Tipo de Ajuste</span>
              <span style={{
                fontSize: '0.75rem',
                fontWeight: '700',
                padding: '0.2rem 0.5rem',
                borderRadius: '4px',
                backgroundColor: adjustment.tipo === 'SOBRANTE' ? 'rgba(74, 222, 128, 0.15)' : 'rgba(248, 113, 113, 0.15)',
                color: adjustment.tipo === 'SOBRANTE' ? '#4ade80' : '#f87171',
              }}>
                {adjustment.tipo}
              </span>
            </div>
            <div>
              <span style={{ color: '#64748b', fontSize: '0.75rem', textTransform: 'uppercase', display: 'block' }}>Cantidad Involucrada</span>
              <strong style={{ color: '#38bdf8', fontSize: '0.95rem' }}>{adjustment.cantidad}</strong>
            </div>
            <div>
              <span style={{ color: '#64748b', fontSize: '0.75rem', textTransform: 'uppercase', display: 'block' }}>Solicitante</span>
              <span style={{ color: '#cbd5e1' }}>{adjustment.solicitante_nombre || `Usuario #${adjustment.solicitante_id || adjustment.solicitado_por}`}</span>
            </div>
          </div>

          <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid #1e293b' }}>
            <span style={{ color: '#64748b', fontSize: '0.75rem', textTransform: 'uppercase', display: 'block' }}>Justificación / Motivo</span>
            <p style={{ margin: '0.25rem 0 0 0', color: '#e2e8f0', fontSize: '0.82rem', lineHeight: '1.4', fontStyle: 'italic' }}>
              "{adjustment.motivo}"
            </p>
          </div>
        </div>

        {/* Formulario de Decisión */}
        <form onSubmit={handleSubmit} style={{ padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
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

          {isSelfRequester && (
            <div style={{
              padding: '0.75rem 1rem',
              backgroundColor: 'rgba(56, 189, 248, 0.12)',
              border: '1px solid rgba(56, 189, 248, 0.3)',
              borderRadius: '8px',
              color: '#38bdf8',
              fontSize: '0.8rem',
              display: 'flex',
              gap: '0.5rem',
            }}>
              <span>ℹ️</span>
              <span>
                <strong>Aviso de Auditoría:</strong> Fuiste el solicitante inicial de este ajuste. Como Administrador, estás facultado para autorizar la aplicación en stock.
              </span>
            </div>
          )}

          {/* Opciones de Decisión */}
          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '600', color: '#94a3b8', marginBottom: '0.5rem', textTransform: 'uppercase' }}>
              Decisión del Revisor
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={() => setAprobado(true)}
                style={{
                  padding: '0.75rem',
                  borderRadius: '8px',
                  border: aprobado === true ? `2px solid ${ACTION_COLORS.success.solid}` : '1px solid #334155',
                  backgroundColor: aprobado === true ? ACTION_COLORS.success.soft : '#0f172a',
                  color: aprobado === true ? ACTION_COLORS.success.text : '#94a3b8',
                  fontWeight: '700',
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  transition: 'all 0.15s ease',
                }}
              >
                <span>✅</span>
                <span>APROBAR AJUSTE</span>
              </button>

              <button
                type="button"
                onClick={() => setAprobado(false)}
                style={{
                  padding: '0.75rem',
                  borderRadius: '8px',
                  border: aprobado === false ? `2px solid ${ACTION_COLORS.danger.solid}` : '1px solid #334155',
                  backgroundColor: aprobado === false ? ACTION_COLORS.danger.soft : '#0f172a',
                  color: aprobado === false ? ACTION_COLORS.danger.text : '#94a3b8',
                  fontWeight: '700',
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  transition: 'all 0.15s ease',
                }}
              >
                <span>❌</span>
                <span>RECHAZAR</span>
              </button>
            </div>
          </div>

          {/* Observaciones opcionales */}
          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '600', color: '#94a3b8', marginBottom: '0.35rem', textTransform: 'uppercase' }}>
              Observaciones de Auditoría (Opcional)
            </label>
            <textarea
              id="rm-observaciones"
              rows={2}
              maxLength={TEXT_LIMITS.adjustment.observaciones}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Notas adicionales sobre la inspección o motivo de la resolución..."
              style={{
                width: '100%',
                padding: '0.6rem 0.85rem',
                backgroundColor: '#0f172a',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#f1f5f9',
                fontSize: '0.85rem',
                outline: 'none',
                boxSizing: 'border-box',
                resize: 'vertical',
              }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.25rem' }}>
              <CharCounter id="rm-obs-counter" value={observaciones} max={TEXT_LIMITS.adjustment.observaciones} />
            </div>
          </div>

          {/* Botones de acción */}
          <div style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.75rem',
            paddingTop: '0.75rem',
            borderTop: '1px solid #1f2937',
          }}>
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
              disabled={submitting || !canSubmit}
              style={actionButtonStyle(aprobado === false ? 'danger' : 'success', {
                enabled: canSubmit && !submitting,
                busy: submitting,
              })}
            >
              {submitting ? (
                <>
                  <span style={{ display: 'inline-block', animation: 'spin 1s linear infinite' }}>⏳</span>
                  <span>Procesando...</span>
                </>
              ) : !hasDecision ? (
                <span>Elija una decisión</span>
              ) : (
                <span>{aprobado ? '✨ Confirmar Aprobación' : '⛔ Confirmar Rechazo'}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ReviewModal;
