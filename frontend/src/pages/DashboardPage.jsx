/**
 * pages/DashboardPage.jsx — Panel de Control Ejecutivo, Kardex de Trazabilidad y Auditoría para CASETECH ERP.
 *
 * Características:
 * - Tarjetas KPI consolidadas en tiempo real (Gasto compras restringido a ADMINISTRADOR).
 * - Desglose de producción por tipo de casetón (Lona, Guadua, Icopor) sin distinciones de recuperabilidad.
 * - Pestañas de Kardex y Bitácora de Auditoría (auditoría exclusiva para ADMINISTRADOR).
 * - Sin botones de exportación CSV ni tarjetas de ajustes manuales.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import dashboardApi from '../api/dashboardApi';
import { useAuth } from '../context/AuthContext';

const formatCOP = (val) => {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(val || 0);
};

const MOVEMENT_TYPE_CONFIG = {
  INGRESO_COMPRA: { label: 'Ingreso Compra', icon: '📥', color: '#4ade80', bg: 'rgba(74, 222, 128, 0.12)', border: 'rgba(74, 222, 128, 0.3)' },
  DESCUENTO_PRODUCCION: { label: 'Consumo de Producción', icon: '🧱', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.15)', border: 'rgba(245, 158, 11, 0.35)' },
  DESCUENTO_PRODUCCION_DEFINITIVO: { label: 'Consumo de Producción', icon: '🧱', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.15)', border: 'rgba(245, 158, 11, 0.35)' },
  CONSUMO_PRODUCCION: { label: 'Consumo de Producción', icon: '🧱', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.15)', border: 'rgba(245, 158, 11, 0.35)' },
  AJUSTE_APROBADO: { label: 'Ajuste Aprobado', icon: '⚖️', color: '#c084fc', bg: 'rgba(192, 132, 252, 0.12)', border: 'rgba(192, 132, 252, 0.3)' },
  DEVOLUCION_CANCELACION: { label: 'Devolución Cancelación', icon: '↩️', color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.12)', border: 'rgba(251, 191, 36, 0.3)' },
};

const ITEMS_PER_PAGE = 10;

function getPageNumbers(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) pages.push('...');
  for (let i = start; i <= end; i += 1) pages.push(i);
  if (end < totalPages - 1) pages.push('...');
  pages.push(totalPages);
  return pages;
}

function PaginationBar({ currentPage, totalItems, itemsPerPage, onPageChange, itemLabel }) {
  if (totalItems <= 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems);
  const pageNumbers = getPageNumbers(safePage, totalPages);

  return (
    <div style={{
      padding: '0.85rem 1.25rem',
      borderTop: '1px solid #1f2937',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: '0.75rem',
      fontSize: '0.8rem',
      color: '#64748b',
    }}>
      <span>
        Mostrando {startIndex + 1}–{endIndex} de {totalItems} {itemLabel}
      </span>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          disabled={safePage === 1}
          style={{
            padding: '0.35rem 0.75rem',
            borderRadius: '7px',
            border: '1px solid #334155',
            backgroundColor: '#0f172a',
            color: safePage === 1 ? '#475569' : '#e2e8f0',
            fontSize: '0.78rem',
            fontWeight: '600',
            cursor: safePage === 1 ? 'not-allowed' : 'pointer',
            opacity: safePage === 1 ? 0.5 : 1,
            transition: 'all 0.15s ease',
          }}
        >
          ← Anterior
        </button>

        {pageNumbers.map((page, idx) => (
          page === '...' ? (
            <span key={`ellipsis-${idx}`} style={{ padding: '0 0.25rem', color: '#475569' }}>
              …
            </span>
          ) : (
            <button
              key={page}
              type="button"
              aria-label={`Página ${page}`}
              aria-current={page === safePage ? 'page' : undefined}
              onClick={() => onPageChange(page)}
              style={{
                minWidth: '32px',
                padding: '0.35rem 0.55rem',
                borderRadius: '7px',
                border: `1px solid ${page === safePage ? 'rgba(56,189,248,0.5)' : '#334155'}`,
                backgroundColor: page === safePage ? 'rgba(56,189,248,0.15)' : '#0f172a',
                color: page === safePage ? '#38bdf8' : '#94a3b8',
                fontSize: '0.78rem',
                fontWeight: page === safePage ? '700' : '500',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              {page}
            </button>
          )
        ))}

        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          disabled={safePage === totalPages}
          style={{
            padding: '0.35rem 0.75rem',
            borderRadius: '7px',
            border: '1px solid #334155',
            backgroundColor: '#0f172a',
            color: safePage === totalPages ? '#475569' : '#e2e8f0',
            fontSize: '0.78rem',
            fontWeight: '600',
            cursor: safePage === totalPages ? 'not-allowed' : 'pointer',
            opacity: safePage === totalPages ? 0.5 : 1,
            transition: 'all 0.15s ease',
          }}
        >
          Siguiente →
        </button>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { user, isAdmin } = useAuth();

  // Estados de datos
  const [metrics, setMetrics] = useState(null);
  const [loadingMetrics, setLoadingMetrics] = useState(true);

  // Pestañas
  const [activeTab, setActiveTab] = useState('kardex'); // 'kardex' | 'audit'

  // Kardex state
  const [movements, setMovements] = useState([]);
  const [totalMovements, setTotalMovements] = useState(0);
  const [movementsPage, setMovementsPage] = useState(1);
  const [movementTypeFilter, setMovementTypeFilter] = useState('TODOS');
  const [loadingMovements, setLoadingMovements] = useState(false);
  const [exportingKardexCsv, setExportingKardexCsv] = useState(false);
  const [exportingAuditCsv, setExportingAuditCsv] = useState(false);
  const [toast, setToast] = useState(null);

  // Audit logs state
  const [auditLogs, setAuditLogs] = useState([]);
  const [totalAuditLogs, setTotalAuditLogs] = useState(0);
  const [auditPage, setAuditPage] = useState(1);
  const [entityFilter, setEntityFilter] = useState('TODAS');
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [selectedJsonPayload, setSelectedJsonPayload] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
  };

  // Exportar Kardex a CSV (HU06, RF12)
  const handleExportKardexCsv = async () => {
    setExportingKardexCsv(true);
    try {
      await dashboardApi.exportStockMovementsCSV({
        tipo_movimiento: movementTypeFilter !== 'TODOS' ? movementTypeFilter : undefined,
      });
      showToast('Reporte de Kardex descargado exitosamente en formato CSV.', 'success');
    } catch (err) {
      console.error('Error al exportar CSV de Kardex:', err);
      showToast('Error al descargar el reporte CSV de Kardex.', 'error');
    } finally {
      setExportingKardexCsv(false);
    }
  };

  // Exportar Bitácora de Auditoría a CSV (HU06, RF12)
  const handleExportAuditCsv = async () => {
    setExportingAuditCsv(true);
    try {
      await dashboardApi.exportAuditLogsCSV({
        entidad: entityFilter !== 'TODAS' ? entityFilter : undefined,
      });
      showToast('Bitácora de auditoría descargada exitosamente en formato CSV.', 'success');
    } catch (err) {
      console.error('Error al exportar CSV de auditoría:', err);
      showToast('Error al descargar la bitácora de auditoría.', 'error');
    } finally {
      setExportingAuditCsv(false);
    }
  };


  // 1. Cargar Métricas Principales
  const fetchMetrics = useCallback(async () => {
    setLoadingMetrics(true);
    try {
      const data = await dashboardApi.getDashboardMetrics();
      setMetrics(data);
    } catch (err) {
      console.error('Error fetching dashboard metrics:', err);
    } finally {
      setLoadingMetrics(false);
    }
  }, []);

  // 2. Cargar Kardex
  const fetchMovements = useCallback(async () => {
    setLoadingMovements(true);
    try {
      const data = await dashboardApi.getStockMovements({
        page: movementsPage,
        limit: ITEMS_PER_PAGE,
        tipo_movimiento: movementTypeFilter !== 'TODOS' ? movementTypeFilter : undefined,
      });
      setMovements(data.items || []);
      setTotalMovements(data.total || 0);
    } catch (err) {
      console.error('Error fetching stock movements:', err);
    } finally {
      setLoadingMovements(false);
    }
  }, [movementsPage, movementTypeFilter]);

  // 3. Cargar Auditoría
  const fetchAuditLogs = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingAudit(true);
    try {
      const data = await dashboardApi.getAuditLogs({
        page: auditPage,
        limit: ITEMS_PER_PAGE,
        entidad: entityFilter !== 'TODAS' ? entityFilter : undefined,
      });
      setAuditLogs(data.items || []);
      setTotalAuditLogs(data.total || 0);
    } catch (err) {
      console.error('Error fetching audit logs:', err);
    } finally {
      setLoadingAudit(false);
    }
  }, [isAdmin, auditPage, entityFilter]);

  useEffect(() => {
    fetchMetrics();
  }, [fetchMetrics]);

  useEffect(() => {
    if (activeTab === 'kardex') {
      fetchMovements();
    } else if (activeTab === 'audit') {
      fetchAuditLogs();
    }
  }, [activeTab, fetchMovements, fetchAuditLogs]);

  const kpis = metrics?.kpis || {
    total_pedidos: 0,
    pedidos_en_produccion: 0,
    compras_mes_cop: 0,
    materiales_alerta_stock: 0,
  };

  const produccion = metrics?.produccion_por_tipo || [];
  const totalUnidadesProd = produccion.reduce((acc, p) => acc + (parseFloat(p.total_unidades) || 0), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
      {/* Toast Notification */}
      {toast && (
        <div style={{
          position: 'fixed',
          bottom: '1.5rem',
          right: '1.5rem',
          zIndex: 999,
          maxWidth: '460px',
          backgroundColor: toast.type === 'success' ? '#064e3b' : '#7f1d1d',
          border: `1px solid ${toast.type === 'success' ? '#059669' : '#dc2626'}`,
          borderRadius: '12px',
          padding: '0.85rem 1.25rem',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          color: '#ffffff',
          animation: 'slideUp 0.25s ease-out',
        }}>
          <span style={{ fontSize: '1.25rem' }}>{toast.type === 'success' ? '✅' : '⚠️'}</span>
          <div style={{ flex: 1, fontSize: '0.875rem', lineHeight: '1.4' }}>{toast.message}</div>
          <button
            onClick={() => setToast(null)}
            style={{
              background: 'none',
              border: 'none',
              color: '#ffffff',
              cursor: 'pointer',
              fontSize: '1rem',
              padding: '0.2rem',
              lineHeight: 1,
              opacity: 0.7,
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Banner de Bienvenida */}
      <div style={{
        backgroundColor: '#111827',
        borderRadius: '16px',
        padding: '1.75rem 2rem',
        border: '1px solid #1f2937',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '1.5rem',
        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.4)',
        background: 'linear-gradient(135deg, #111827 0%, #0f172a 100%)',
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.4rem' }}>
            <h1 style={{ fontSize: '1.75rem', fontWeight: '800', margin: 0, color: '#f8fafc', letterSpacing: '-0.02em' }}>
              Panel General de Operaciones
            </h1>
            <span style={{
              fontSize: '0.75rem',
              fontWeight: '700',
              padding: '0.25rem 0.65rem',
              borderRadius: '9999px',
              backgroundColor: isAdmin ? 'rgba(59, 130, 246, 0.12)' : 'rgba(100, 116, 139, 0.16)',
              color: isAdmin ? '#93c5fd' : '#94a3b8',
              border: isAdmin ? '1px solid rgba(59, 130, 246, 0.25)' : '1px solid rgba(148, 163, 184, 0.25)',
            }}>
              {user?.rol || (isAdmin ? 'ADMINISTRADOR' : 'OPERARIO')}
            </span>
          </div>
          <p style={{ color: '#94a3b8', margin: 0, fontSize: '0.9rem' }}>
            Monitor central de producción, abastecimiento a proveedores y trazabilidad de inventario.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            onClick={() => { fetchMetrics(); if (activeTab === 'kardex') fetchMovements(); else fetchAuditLogs(); }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.6rem 1rem',
              backgroundColor: '#1e293b',
              color: '#cbd5e1',
              borderRadius: '8px',
              border: '1px solid #334155',
              fontWeight: '600',
              fontSize: '0.85rem',
              cursor: 'pointer',
            }}
          >
            <span>🔄</span>
            <span>Refrescar</span>
          </button>

          <button
            onClick={() => window.print()}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.6rem 1rem',
              backgroundColor: '#0f172a',
              color: '#94a3b8',
              borderRadius: '8px',
              border: '1px solid #334155',
              fontWeight: '600',
              fontSize: '0.85rem',
              cursor: 'pointer',
            }}
          >
            <span>🖨️</span>
            <span>Imprimir</span>
          </button>
        </div>
      </div>

      {/* Tarjetas KPI Superiores (Gasto compras solo para Administrador) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
        {/* KPI 1: Pedidos Totales */}
        <Link to="/orders" style={{ textDecoration: 'none' }}>
          <div style={{
            backgroundColor: '#111827',
            border: '1px solid #1f2937',
            borderRadius: '14px',
            padding: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
            transition: 'all 0.15s ease',
            cursor: 'pointer',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#38bdf8'; }}
          onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#1f2937'; }}
          >
            <div style={{
              width: '46px',
              height: '46px',
              borderRadius: '10px',
              backgroundColor: 'rgba(56, 189, 248, 0.12)',
              border: '1px solid rgba(56, 189, 248, 0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.35rem',
            }}>
              📦
            </div>
            <div>
              <div style={{ fontSize: '0.72rem', fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase' }}>
                Órdenes Totales
              </div>
              <div style={{ fontSize: '1.45rem', fontWeight: '800', color: '#38bdf8', marginTop: '0.15rem' }}>
                {loadingMetrics ? '—' : kpis.total_pedidos}
              </div>
            </div>
          </div>
        </Link>

        {/* KPI 2: En Fabricación */}
        <Link to="/orders" style={{ textDecoration: 'none' }}>
          <div style={{
            backgroundColor: '#111827',
            border: '1px solid #1f2937',
            borderRadius: '14px',
            padding: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
            transition: 'all 0.15s ease',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#38bdf8'; }}
          onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#1f2937'; }}
          >
            <div style={{
              width: '46px',
              height: '46px',
              borderRadius: '10px',
              backgroundColor: 'rgba(56, 189, 248, 0.12)',
              border: '1px solid rgba(56, 189, 248, 0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.35rem',
            }}>
              ⚙️
            </div>
            <div>
              <div style={{ fontSize: '0.72rem', fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase' }}>
                En Fabricación Activa
              </div>
              <div style={{ fontSize: '1.45rem', fontWeight: '800', color: '#0284c7', marginTop: '0.15rem' }}>
                {loadingMetrics ? '—' : kpis.pedidos_en_produccion}
              </div>
            </div>
          </div>
        </Link>

        {/* KPI 3: Inversión en Compras (Solo para Administrador) */}
        {isAdmin && (
          <Link to="/purchases" style={{ textDecoration: 'none' }}>
            <div style={{
              backgroundColor: '#111827',
              border: '1px solid #1f2937',
              borderRadius: '14px',
              padding: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              gap: '1rem',
              transition: 'all 0.15s ease',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#34d399'; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#1f2937'; }}
            >
              <div style={{
                width: '46px',
                height: '46px',
                borderRadius: '10px',
                backgroundColor: 'rgba(52, 211, 153, 0.12)',
                border: '1px solid rgba(52, 211, 153, 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.35rem',
              }}>
                💵
              </div>
              <div>
                <div style={{ fontSize: '0.72rem', fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase' }}>
                  Gasto Compras (COP)
                </div>
                <div style={{ fontSize: '1.25rem', fontWeight: '800', color: '#34d399', marginTop: '0.15rem' }}>
                  {loadingMetrics ? '—' : formatCOP(kpis.compras_mes_cop)}
                </div>
              </div>
            </div>
          </Link>
        )}

        {/* KPI 4: Alertas de Stock */}
        <Link to="/materials" style={{ textDecoration: 'none' }}>
          <div style={{
            backgroundColor: '#111827',
            border: kpis.materiales_alerta_stock > 0 ? '1px solid rgba(239, 68, 68, 0.4)' : '1px solid #1f2937',
            borderRadius: '14px',
            padding: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
            transition: 'all 0.15s ease',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#f87171'; }}
          onMouseLeave={(e) => { e.currentTarget.style.borderColor = kpis.materiales_alerta_stock > 0 ? 'rgba(239, 68, 68, 0.4)' : '#1f2937'; }}
          >
            <div style={{
              width: '46px',
              height: '46px',
              borderRadius: '10px',
              backgroundColor: kpis.materiales_alerta_stock > 0 ? 'rgba(239, 68, 68, 0.15)' : 'rgba(148, 163, 184, 0.12)',
              border: `1px solid ${kpis.materiales_alerta_stock > 0 ? 'rgba(239, 68, 68, 0.3)' : 'rgba(148, 163, 184, 0.2)'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.35rem',
            }}>
              ⚠️
            </div>
            <div>
              <div style={{ fontSize: '0.72rem', fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase' }}>
                Stock Crítico
              </div>
              <div style={{ fontSize: '1.45rem', fontWeight: '800', color: kpis.materiales_alerta_stock > 0 ? '#f87171' : '#cbd5e1', marginTop: '0.15rem' }}>
                {loadingMetrics ? '—' : kpis.materiales_alerta_stock}
              </div>
            </div>
          </div>
        </Link>
      </div>

      {/* Desglose de Producción por Tipo de Casetón */}
      <div style={{
        backgroundColor: '#111827',
        border: '1px solid #1f2937',
        borderRadius: '14px',
        padding: '1.5rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.25rem',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '700', color: '#f8fafc' }}>
              Distribución de Producción por Tipo de Casetón
            </h3>
            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.8rem', color: '#94a3b8' }}>
              Volumen total fabricado por referencia de casetón.
            </p>
          </div>
          <div style={{ fontSize: '0.85rem', color: '#38bdf8', fontWeight: '700' }}>
            Total Fabricado: {totalUnidadesProd} unidades
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
          {produccion.map((item, idx) => {
            const percentage = totalUnidadesProd > 0 ? Math.round((parseFloat(item.total_unidades) / totalUnidadesProd) * 100) : 0;

            return (
              <div
                key={idx}
                style={{
                  backgroundColor: '#0b0f19',
                  border: '1px solid #1f2937',
                  borderRadius: '12px',
                  padding: '1.1rem 1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontWeight: '700', color: '#f8fafc', fontSize: '0.95rem' }}>
                    {item.tipo_caseton}
                  </span>
                  <span style={{
                    fontSize: '0.75rem',
                    fontWeight: '700',
                    color: '#38bdf8',
                  }}>
                    {percentage}%
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '1.35rem', fontWeight: '800', color: '#38bdf8' }}>
                    {item.total_unidades} <span style={{ fontSize: '0.8rem', fontWeight: '500', color: '#94a3b8' }}>unidades</span>
                  </span>
                  <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                    {item.total_pedidos} {item.total_pedidos === 1 ? 'pedido' : 'pedidos'}
                  </span>
                </div>

                {/* Barra de progreso */}
                <div style={{ width: '100%', height: '6px', backgroundColor: '#1e293b', borderRadius: '9999px', overflow: 'hidden' }}>
                  <div style={{
                    width: `${percentage}%`,
                    height: '100%',
                    backgroundColor: '#38bdf8',
                    borderRadius: '9999px',
                    transition: 'width 0.4s ease',
                  }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Pestañas de Kardex y Auditoría */}
      <div style={{
        backgroundColor: '#111827',
        border: '1px solid #1f2937',
        borderRadius: '14px',
        overflow: 'hidden',
      }}>
        {/* Cabecera de Tabs */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0.75rem 1.25rem',
          borderBottom: '1px solid #1f2937',
          backgroundColor: '#1e293b',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              onClick={() => setActiveTab('kardex')}
              style={{
                padding: '0.55rem 1.1rem',
                borderRadius: '8px',
                border: activeTab === 'kardex' ? '1px solid #38bdf8' : '1px solid transparent',
                backgroundColor: activeTab === 'kardex' ? 'rgba(56, 189, 248, 0.15)' : 'transparent',
                color: activeTab === 'kardex' ? '#38bdf8' : '#94a3b8',
                fontWeight: '700',
                fontSize: '0.85rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <span>📊</span>
              <span>Trazabilidad de Stock (Kardex)</span>
            </button>

            {isAdmin && (
              <button
                onClick={() => setActiveTab('audit')}
                style={{
                  padding: '0.55rem 1.1rem',
                  borderRadius: '8px',
                  border: activeTab === 'audit' ? '1px solid #c084fc' : '1px solid transparent',
                  backgroundColor: activeTab === 'audit' ? 'rgba(192, 132, 252, 0.15)' : 'transparent',
                  color: activeTab === 'audit' ? '#c084fc' : '#94a3b8',
                  fontWeight: '700',
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                }}
              >
                <span>🛡️</span>
                <span>Bitácora de Auditoría del Sistema</span>
              </button>
            )}
          </div>

          {/* Filtros para la pestaña activa */}
          {activeTab === 'kardex' ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
              <select
                value={movementTypeFilter}
                onChange={(e) => { setMovementTypeFilter(e.target.value); setMovementsPage(1); }}
                style={{
                  padding: '0.4rem 0.75rem',
                  backgroundColor: '#0f172a',
                  border: '1px solid #334155',
                  borderRadius: '6px',
                  color: '#cbd5e1',
                  fontSize: '0.8rem',
                  outline: 'none',
                }}
              >
                <option value="TODOS">Todos los movimientos</option>
                <option value="INGRESO_COMPRA">Ingreso Compra</option>
                <option value="CONSUMO_PRODUCCION">Consumo de Producción</option>
                <option value="AJUSTE_APROBADO">Ajustes de Inventario</option>
                <option value="DEVOLUCION_CANCELACION">Devoluciones</option>
              </select>

              {isAdmin && (
                <button
                  id="btn-export-kardex-csv"
                  onClick={handleExportKardexCsv}
                  disabled={exportingKardexCsv}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.4rem 0.85rem',
                    backgroundColor: '#2563eb',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '6px',
                    fontSize: '0.8rem',
                    fontWeight: '600',
                    cursor: exportingKardexCsv ? 'wait' : 'pointer',
                    transition: 'background-color 0.15s ease',
                  }}
                  onMouseEnter={(e) => { if (!exportingKardexCsv) e.currentTarget.style.backgroundColor = '#1d4ed8'; }}
                  onMouseLeave={(e) => { if (!exportingKardexCsv) e.currentTarget.style.backgroundColor = '#2563eb'; }}
                >
                  <span>📥</span>
                  <span>{exportingKardexCsv ? 'Descargando...' : 'Exportar Kardex CSV'}</span>
                </button>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
              <select
                value={entityFilter}
                onChange={(e) => { setEntityFilter(e.target.value); setAuditPage(1); }}
                style={{
                  padding: '0.4rem 0.75rem',
                  backgroundColor: '#0f172a',
                  border: '1px solid #334155',
                  borderRadius: '6px',
                  color: '#cbd5e1',
                  fontSize: '0.8rem',
                  outline: 'none',
                }}
              >
                <option value="TODAS">Todas las entidades</option>
                <option value="pedidos">Pedidos</option>
                <option value="compras">Compras</option>
                <option value="ajustes_inventario">Ajustes Inventario</option>
                <option value="proveedores">Proveedores</option>
              </select>

              <button
                id="btn-export-audit-csv"
                onClick={handleExportAuditCsv}
                disabled={exportingAuditCsv}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.4rem 0.85rem',
                  backgroundColor: '#7c3aed',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '0.8rem',
                  fontWeight: '600',
                  cursor: exportingAuditCsv ? 'wait' : 'pointer',
                  transition: 'background-color 0.15s ease',
                }}
                onMouseEnter={(e) => { if (!exportingAuditCsv) e.currentTarget.style.backgroundColor = '#6d28d9'; }}
                onMouseLeave={(e) => { if (!exportingAuditCsv) e.currentTarget.style.backgroundColor = '#7c3aed'; }}
              >
                <span>📥</span>
                <span>{exportingAuditCsv ? 'Descargando...' : 'Exportar Bitácora CSV'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Contenido: Tab 1 (Kardex) */}
        {activeTab === 'kardex' && (
          <div>
            {loadingMovements ? (
              <div style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>
                <div style={{ fontSize: '1.75rem', animation: 'spin 1s linear infinite', display: 'inline-block' }}>⏳</div>
                <div style={{ marginTop: '0.5rem' }}>Cargando movimientos de inventario...</div>
              </div>
            ) : movements.length === 0 ? (
              <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
                No se registraron movimientos con los filtros seleccionados.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#0b0f19', borderBottom: '1px solid #1f2937', color: '#94a3b8', fontSize: '0.72rem', textTransform: 'uppercase' }}>
                      <th style={{ padding: '0.75rem 1rem' }}>Fecha / Hora</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Materia Prima</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Tipo Movimiento</th>
                      <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Cantidad</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Trazabilidad Stock</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Referencia</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Ejecutado Por</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movements.map((mov) => {
                      const cfg = MOVEMENT_TYPE_CONFIG[mov.tipo_movimiento] || { label: mov.tipo_movimiento, icon: '🔹', color: '#94a3b8', bg: '#1e293b', border: '#334155' };
                      const isPositive = parseFloat(mov.cantidad) > 0 && mov.tipo_movimiento === 'INGRESO_COMPRA';

                      return (
                        <tr key={mov.id} style={{ borderBottom: '1px solid #1f2937' }}>
                          <td style={{ padding: '0.75rem 1rem', whiteSpace: 'nowrap', color: '#94a3b8', fontSize: '0.78rem' }}>
                            {new Date(mov.created_at).toLocaleString()}
                          </td>
                          <td style={{ padding: '0.75rem 1rem', fontWeight: '600', color: '#f8fafc' }}>
                            {mov.material_nombre}
                          </td>
                          <td style={{ padding: '0.75rem 1rem' }}>
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              padding: '0.2rem 0.55rem',
                              borderRadius: '6px',
                              fontSize: '0.75rem',
                              fontWeight: '600',
                              backgroundColor: cfg.bg,
                              color: cfg.color,
                              border: `1px solid ${cfg.border}`,
                            }}>
                              <span>{cfg.icon}</span>
                              <span>{cfg.label}</span>
                            </span>
                          </td>
                          <td style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: '700', color: isPositive ? '#4ade80' : '#f87171' }}>
                            {isPositive ? `+${mov.cantidad}` : `-${Math.abs(mov.cantidad)}`}
                          </td>
                          <td style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', color: '#94a3b8' }}>
                            <span>{mov.stock_antes}</span> <span style={{ color: '#64748b' }}>➔</span> <strong style={{ color: '#38bdf8' }}>{mov.stock_despues}</strong>
                          </td>
                          <td style={{ padding: '0.75rem 1rem', fontSize: '0.78rem', color: '#cbd5e1' }}>
                            {mov.referencia_tipo ? `${mov.referencia_tipo} #${mov.referencia_id}` : '—'}
                          </td>
                          <td style={{ padding: '0.75rem 1rem', fontSize: '0.78rem', color: '#cbd5e1' }}>
                            👤 {mov.usuario_nombre || 'Sistema'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {!loadingMovements && (
              <PaginationBar
                currentPage={movementsPage}
                totalItems={totalMovements}
                itemsPerPage={ITEMS_PER_PAGE}
                onPageChange={setMovementsPage}
                itemLabel="movimientos"
              />
            )}
          </div>
        )}

        {/* Contenido: Tab 2 (Auditoría del Sistema — Solo Administrador) */}
        {activeTab === 'audit' && isAdmin && (
          <div>
            {loadingAudit ? (
              <div style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>
                <div style={{ fontSize: '1.75rem', animation: 'spin 1s linear infinite', display: 'inline-block' }}>⏳</div>
                <div style={{ marginTop: '0.5rem' }}>Cargando bitácora de auditoría...</div>
              </div>
            ) : auditLogs.length === 0 ? (
              <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
                No se registraron logs con los filtros actuales.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#0b0f19', borderBottom: '1px solid #1f2937', color: '#94a3b8', fontSize: '0.72rem', textTransform: 'uppercase' }}>
                      <th style={{ padding: '0.75rem 1rem' }}>Fecha / Hora</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Acción</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Entidad Afectada</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Usuario Ejecutor</th>
                      <th style={{ padding: '0.75rem 1rem' }}>IP Origen</th>
                      <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Detalle JSON</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.map((log) => (
                      <tr key={log.id} style={{ borderBottom: '1px solid #1f2937' }}>
                        <td style={{ padding: '0.75rem 1rem', whiteSpace: 'nowrap', color: '#94a3b8', fontSize: '0.78rem' }}>
                          {new Date(log.created_at).toLocaleString()}
                        </td>
                        <td style={{ padding: '0.75rem 1rem' }}>
                          <span style={{
                            padding: '0.2rem 0.55rem',
                            borderRadius: '4px',
                            backgroundColor: 'rgba(168, 85, 247, 0.15)',
                            color: '#c084fc',
                            fontWeight: '700',
                            fontSize: '0.75rem',
                            border: '1px solid rgba(168, 85, 247, 0.3)',
                          }}>
                            {log.accion}
                          </span>
                        </td>
                        <td style={{ padding: '0.75rem 1rem', color: '#f8fafc', fontWeight: '600' }}>
                          {log.entidad} {log.entidad_id ? `(#${log.entidad_id})` : ''}
                        </td>
                        <td style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', color: '#cbd5e1' }}>
                          👤 {log.usuario_nombre || 'Sistema'}
                        </td>
                        <td style={{ padding: '0.75rem 1rem', fontSize: '0.78rem', color: '#64748b' }}>
                          {log.ip_address || 'localhost'}
                        </td>
                        <td style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>
                          <button
                            onClick={() => setSelectedJsonPayload(log.detalles_json)}
                            style={{
                              padding: '0.35rem 0.65rem',
                              backgroundColor: '#1e293b',
                              border: '1px solid #334155',
                              borderRadius: '6px',
                              color: '#38bdf8',
                              fontSize: '0.75rem',
                              fontWeight: '600',
                              cursor: 'pointer',
                            }}
                          >
                            Ver JSON
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {!loadingAudit && (
              <PaginationBar
                currentPage={auditPage}
                totalItems={totalAuditLogs}
                itemsPerPage={ITEMS_PER_PAGE}
                onPageChange={setAuditPage}
                itemLabel="registros"
              />
            )}
          </div>
        )}
      </div>

      {/* Modal Visor de JSON para Auditoría */}
      {selectedJsonPayload && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(0,0,0,0.75)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 100,
          padding: '1.5rem',
        }}>
          <div style={{
            backgroundColor: '#111827',
            border: '1px solid #1f2937',
            borderRadius: '14px',
            width: '100%',
            maxWidth: '600px',
            maxHeight: '80vh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}>
            <div style={{
              padding: '1rem 1.25rem',
              borderBottom: '1px solid #1f2937',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}>
              <span style={{ fontWeight: '700', color: '#f8fafc', fontSize: '1rem' }}>
                🔍 Payload de Auditoría
              </span>
              <button
                onClick={() => setSelectedJsonPayload(null)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '1.25rem', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>
            <div style={{ padding: '1.25rem', overflowY: 'auto', flex: 1 }}>
              <pre style={{
                backgroundColor: '#0b0f19',
                padding: '1rem',
                borderRadius: '8px',
                border: '1px solid #1f2937',
                color: '#38bdf8',
                fontSize: '0.8rem',
                margin: 0,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-all',
              }}>
                {JSON.stringify(selectedJsonPayload, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default DashboardPage;
