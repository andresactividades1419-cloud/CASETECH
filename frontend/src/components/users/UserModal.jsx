/**
 * components/users/UserModal.jsx — Modal para crear y editar cuentas de usuario (HU02).
 */

import React, { useEffect, useState } from 'react';
import { primaryButtonStyle } from '../../styles/buttons';
import { TEXT_LIMITS } from '../../utils/fieldLimits';

// ¿Qué? Máximos de cada campo, los mismos del backend (revisión, #210).
// ¿Para qué? Que la persona no pueda escribir más de lo que la base de datos guarda.
const LIMITS = TEXT_LIMITS.user;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*\d).{8,}$/;

export function UserModal({ isOpen, onClose, user, onSave, isSubmitting, errorMessage }) {
  const [formData, setFormData] = useState({
    nombre_completo: '',
    email: '',
    password: '',
    rol_id: 2,
    activo: true,
  });
  const [errors, setErrors] = useState({});

  const isEditing = !!user?.id;

  const getValidationErrors = () => {
    const errs = {};
    if (!formData.nombre_completo.trim() || formData.nombre_completo.trim().length < 3) {
      errs.nombre_completo = 'El nombre completo debe tener al menos 3 caracteres.';
    }
    if (!formData.email.trim() || !EMAIL_REGEX.test(formData.email.trim())) {
      errs.email = 'Ingrese un correo electrónico válido.';
    }
    if (!isEditing && !PASSWORD_REGEX.test(formData.password)) {
      errs.password = 'Mínimo 8 caracteres, 1 mayúscula y 1 número.';
    } else if (isEditing && formData.password && !PASSWORD_REGEX.test(formData.password)) {
      errs.password = 'Mínimo 8 caracteres, 1 mayúscula y 1 número.';
    }
    return errs;
  };

  const isFormValid = Object.keys(getValidationErrors()).length === 0;

  useEffect(() => {
    if (user) {
      setFormData({
        nombre_completo: user.nombre_completo || '',
        email: user.email || '',
        password: '',
        rol_id: user.rol_id || 2,
        activo: user.activo ?? true,
      });
    } else {
      setFormData({
        nombre_completo: '',
        email: '',
        password: '',
        rol_id: 2,
        activo: true,
      });
    }
    setErrors({});
  }, [user, isOpen]);

  // Cerrar con Escape
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    if (isOpen) window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = getValidationErrors();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    onSave(formData);
  };

  return (
    <div
      onClick={(e) => { if (e.target === e.currentTarget && !isSubmitting) onClose(); }}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        backdropFilter: 'blur(4px)',
        zIndex: 300,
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
          maxWidth: '520px',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.7)',
          overflow: 'hidden',
        }}
      >
        {/* Header Modal */}
        <div style={{
          padding: '1.25rem 1.5rem',
          borderBottom: '1px solid #1f2937',
          backgroundColor: '#0f172a',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span style={{ fontSize: '1.3rem' }}>{isEditing ? '✏️' : '👤'}</span>
            <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800', color: '#f8fafc' }}>
              {isEditing ? `Editar Usuario: ${user.email}` : 'Registrar Nuevo Usuario'}
            </h2>
          </div>
          <button
            onClick={onClose}
            disabled={isSubmitting}
            style={{ background: 'none', border: 'none', color: '#64748b', fontSize: '1.4rem', cursor: 'pointer', padding: '0.25rem' }}
          >
            ×
          </button>
        </div>

        {/* Formulario */}
        {/* ¿Qué? Cada <label> lleva htmlFor y su campo el mismo id (user-nombre, user-email, ...).
            ¿Para qué? Que el lector de pantalla anuncie el nombre de cada campo y que un clic
            en la etiqueta enfoque el campo (accesibilidad, bootcamp semana 6).
            ¿Impacto? Sin esto, los campos no tienen nombre accesible y getByLabelText no los encuentra. */}
        <form onSubmit={handleSubmit} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
          {errorMessage && (
            <div style={{
              backgroundColor: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: '8px',
              padding: '0.75rem 1rem',
              color: '#fca5a5',
              fontSize: '0.82rem',
            }}>
              ⚠️ {errorMessage}
            </div>
          )}

          <div>
            <label htmlFor="user-nombre" style={{ display: 'block', fontSize: '0.8rem', fontWeight: '600', color: '#94a3b8', marginBottom: '0.35rem' }}>
              Nombre Completo *
            </label>
            <input
              id="user-nombre"
              type="text"
              required
              placeholder="Ej: Carlos Gómez"
              maxLength={LIMITS.nombre_completo}
              value={formData.nombre_completo}
              onChange={(e) => {
                setFormData({ ...formData, nombre_completo: e.target.value });
                if (errors.nombre_completo) setErrors((prev) => ({ ...prev, nombre_completo: '' }));
              }}
              style={{
                width: '100%',
                backgroundColor: '#0b0f19',
                border: errors.nombre_completo ? '1px solid #ef4444' : '1px solid #334155',
                borderRadius: '8px',
                padding: '0.6rem 0.85rem',
                color: '#f8fafc',
                fontSize: '0.85rem',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
            {errors.nombre_completo && (
              <span style={{ fontSize: '0.75rem', color: '#f87171', marginTop: '0.25rem', display: 'block' }}>{errors.nombre_completo}</span>
            )}
          </div>

          <div>
            <label htmlFor="user-email" style={{ display: 'block', fontSize: '0.8rem', fontWeight: '600', color: '#94a3b8', marginBottom: '0.35rem' }}>
              Correo Electrónico *
            </label>
            <input
              id="user-email"
              type="email"
              required
              placeholder="usuario@casetech.com"
              maxLength={LIMITS.email}
              value={formData.email}
              onChange={(e) => {
                setFormData({ ...formData, email: e.target.value });
                if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
              }}
              style={{
                width: '100%',
                backgroundColor: '#0b0f19',
                border: errors.email ? '1px solid #ef4444' : '1px solid #334155',
                borderRadius: '8px',
                padding: '0.6rem 0.85rem',
                color: '#f8fafc',
                fontSize: '0.85rem',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
            {errors.email && (
              <span style={{ fontSize: '0.75rem', color: '#f87171', marginTop: '0.25rem', display: 'block' }}>{errors.email}</span>
            )}
          </div>

          <div>
            <label htmlFor="user-password" style={{ display: 'block', fontSize: '0.8rem', fontWeight: '600', color: '#94a3b8', marginBottom: '0.35rem' }}>
              {isEditing ? 'Nueva Contraseña (opcional)' : 'Contraseña * (mín 8 caracteres, 1 mayúscula, 1 número)'}
            </label>
            <input
              id="user-password"
              type="password"
              required={!isEditing}
              placeholder={isEditing ? '•••••••• (dejar en blanco para conservar)' : 'Contraseña segura'}
              maxLength={LIMITS.password}
              value={formData.password}
              onChange={(e) => {
                setFormData({ ...formData, password: e.target.value });
                if (errors.password) setErrors((prev) => ({ ...prev, password: '' }));
              }}
              style={{
                width: '100%',
                backgroundColor: '#0b0f19',
                border: errors.password ? '1px solid #ef4444' : '1px solid #334155',
                borderRadius: '8px',
                padding: '0.6rem 0.85rem',
                color: '#f8fafc',
                fontSize: '0.85rem',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
            {errors.password && (
              <span style={{ fontSize: '0.75rem', color: '#f87171', marginTop: '0.25rem', display: 'block' }}>{errors.password}</span>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div>
              <label htmlFor="user-rol" style={{ display: 'block', fontSize: '0.8rem', fontWeight: '600', color: '#94a3b8', marginBottom: '0.35rem' }}>
                Rol del Usuario *
              </label>
              <select
                id="user-rol"
                value={formData.rol_id}
                onChange={(e) => setFormData({ ...formData, rol_id: Number(e.target.value) })}
                style={{
                  width: '100%',
                  backgroundColor: '#0b0f19',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  padding: '0.6rem 0.85rem',
                  color: '#f8fafc',
                  fontSize: '0.85rem',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              >
                <option value={1}>ADMINISTRADOR</option>
                <option value={2}>OPERARIO</option>
              </select>
            </div>

            <div>
              <label htmlFor="user-activo" style={{ display: 'block', fontSize: '0.8rem', fontWeight: '600', color: '#94a3b8', marginBottom: '0.35rem' }}>
                Estado de la Cuenta
              </label>
              <select
                id="user-activo"
                value={formData.activo ? 'true' : 'false'}
                onChange={(e) => setFormData({ ...formData, activo: e.target.value === 'true' })}
                style={{
                  width: '100%',
                  backgroundColor: '#0b0f19',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  padding: '0.6rem 0.85rem',
                  color: '#f8fafc',
                  fontSize: '0.85rem',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              >
                <option value="true">Activo</option>
                <option value="false">Inactivo</option>
              </select>
            </div>
          </div>

          {/* Botones */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.75rem' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              style={{
                padding: '0.6rem 1.25rem',
                backgroundColor: 'transparent',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#94a3b8',
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !isFormValid}
              style={primaryButtonStyle(isFormValid, isSubmitting)}
            >
              {isSubmitting ? 'Guardando...' : isEditing ? 'Guardar Cambios' : 'Registrar Usuario'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default UserModal;
