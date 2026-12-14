/**
 * pages/LoginPage.jsx — Pantalla de inicio de sesión centrada para CASETECH.
 */

import React, { useState } from 'react';
import { useNavigate, useLocation, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { BrandIcon, BrandTitle } from '../components/common/BrandLogo';
import { IcoporCaseton } from '../components/login/IcoporCaseton';
import { TEXT_LIMITS } from '../utils/fieldLimits';

export function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const isFormValid = email.trim().length > 0 && password.length > 0;

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const from = location.state?.from?.pathname || '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Por favor complete todos los campos.');
      return;
    }

    try {
      setLoading(true);
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      console.error('Error durante inicio de sesión:', err);
      if (err.response?.status === 401) {
        const detalle = err.response?.data?.detail;
        const cuentaNoDisponible = typeof detalle === 'string' && /bloquead|desactivad/i.test(detalle);
        setError(
          cuentaNoDisponible ? detalle : 'Credenciales inválidas. Verifique su correo y contraseña.',
        );
      } else if (err.response?.status === 422) {
        setError('Formato de datos no procesable. Revise la información ingresada.');
      } else if (!err.response) {
        setError('No se pudo conectar con el servidor backend. Verifique que esté encendido.');
      } else {
        setError(err.response?.data?.detail || 'Ocurrió un error inesperado al iniciar sesión.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        backgroundColor: '#0b0f19',
        backgroundImage: 'radial-gradient(circle at 20% 20%, rgba(37, 99, 235, 0.14), transparent 45%), radial-gradient(circle at 80% 80%, rgba(56, 189, 248, 0.1), transparent 45%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem',
        fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
        color: '#f8fafc',
        boxSizing: 'border-box',
      }}
    >
      <div
        className="login-card"
        style={{
          width: '100%',
          maxWidth: '940px',
          backgroundColor: '#111827',
          border: '1px solid #1f2937',
          borderRadius: '20px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.65)',
          overflow: 'hidden',
          display: 'grid',
          gridTemplateColumns: 'repeat(12, minmax(0, 1fr))',
        }}
      >
        {/* Columna izquierda: Formulario más grande */}
        <div
          className="login-form-col"
          style={{
            gridColumn: 'span 12',
            padding: '2.75rem 2.25rem',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
          }}
        >
          <div style={{ maxWidth: '460px', width: '100%', margin: '0 auto' }}>
            <div style={{ marginBottom: '2rem', display: 'inline-flex', alignItems: 'center', gap: '0.9rem' }}>
              <BrandIcon size={50} />
              <BrandTitle size="2rem" letterSpacing="0.04em" />
            </div>

            <div style={{ marginBottom: '1.75rem' }}>
              <h1 style={{
                fontSize: '2.15rem',
                fontWeight: '800',
                letterSpacing: '-0.03em',
                color: '#f8fafc',
                margin: '0 0 0.45rem 0',
                lineHeight: '1.15',
              }}>
                Iniciar sesión
              </h1>
              <p style={{ fontSize: '0.95rem', color: '#94a3b8', margin: 0, lineHeight: '1.45' }}>
                Ingresa tus credenciales para acceder al sistema
              </p>
            </div>

            {error && (
              <div
                role="alert"
                style={{
                  padding: '0.85rem 1rem',
                  backgroundColor: 'rgba(239, 68, 68, 0.12)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  borderRadius: '12px',
                  color: '#fca5a5',
                  fontSize: '0.875rem',
                  marginBottom: '1.35rem',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.65rem',
                  lineHeight: '1.4',
                }}
              >
                <span>⚠️</span>
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
              <div>
                <label
                  htmlFor="login-email"
                  style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#cbd5e1', marginBottom: '0.45rem' }}
                >
                  Correo electrónico
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoFocus
                  maxLength={TEXT_LIMITS.user.email}
                  placeholder="Correo electrónico (dominio de la empresa)"
                  aria-label="Correo electrónico"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                  style={{
                    width: '100%',
                    padding: '1rem 1.1rem',
                    backgroundColor: '#0b0f19',
                    border: '1.5px solid #334155',
                    borderRadius: '12px',
                    color: '#f1f5f9',
                    fontSize: '1rem',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#cbd5e1', marginBottom: '0.45rem' }}
                >
                  Contraseña
                </label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    maxLength={TEXT_LIMITS.user.password}
                    placeholder="Contraseña"
                    aria-label="Contraseña"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    style={{
                      width: '100%',
                      padding: '1rem 3.1rem 1rem 1.1rem',
                      backgroundColor: '#0b0f19',
                      border: '1.5px solid #334155',
                      borderRadius: '12px',
                      color: '#f1f5f9',
                      fontSize: '1rem',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                    title={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                    style={{
                      position: 'absolute',
                      right: '0.85rem',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: '#94a3b8',
                      padding: '4px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {showPassword ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>

              <div style={{ textAlign: 'right', marginTop: '-0.2rem' }}>
                <a
                  href="#recuperar"
                  onClick={(e) => {
                    e.preventDefault();
                    alert('Para restablecer su contraseña, contacte al Administrador del sistema CASETECH (admin@casetech.com).');
                  }}
                  style={{ fontSize: '0.85rem', color: '#94a3b8', textDecoration: 'none', fontWeight: '500' }}
                >
                  ¿No recuerdas tu contraseña?
                </a>
              </div>

              <button
                type="submit"
                disabled={loading || !isFormValid}
                style={{
                  marginTop: '0.35rem',
                  padding: '1rem 1.5rem',
                  backgroundColor: !isFormValid ? '#334155' : '#2563eb',
                  color: !isFormValid ? '#94a3b8' : '#ffffff',
                  border: 'none',
                  borderRadius: '12px',
                  fontSize: '1rem',
                  fontWeight: '700',
                  cursor: !isFormValid ? 'not-allowed' : loading ? 'wait' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.6rem',
                  opacity: !isFormValid ? 0.7 : loading ? 0.8 : 1,
                }}
              >
                {loading ? 'Iniciando sesión...' : 'Iniciar sesión'}
              </button>
            </form>
          </div>
        </div>

        {/* Columna derecha: Casetón de icopor animado (oculto en pantallas angostas) */}
        <div
          className="login-caseton-col"
          style={{
            display: 'none',
            backgroundColor: '#0d1424',
            borderLeft: '1px solid #1f2937',
            padding: '2.5rem',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            gap: '1rem',
          }}
        >
          <IcoporCaseton />
          <p style={{ fontSize: '0.9rem', color: '#94a3b8', margin: 0, maxWidth: '240px', lineHeight: '1.5' }}>
            Control integral de inventario, recetas BOM y producción CASETECH
          </p>
        </div>
      </div>

      <style>{`
        @media (min-width: 768px) {
          .login-form-col {
            grid-column: span 7 !important;
            padding: 3.25rem 3rem !important;
          }
          .login-caseton-col {
            grid-column: span 5 !important;
            display: flex !important;
          }
        }
      `}</style>
    </div>
  );
}

export default LoginPage;
