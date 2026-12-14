import React from 'react';

/**
 * Ilustración decorativa de un casetón de icopor (EPS) con flotación suave.
 * Respeta la preferencia del sistema `prefers-reduced-motion`.
 */
export function IcoporCaseton({ width = 240, height = 220 }) {
  return (
    <div
      data-testid="icopor-caseton"
      aria-hidden="true"
      className="icopor-caseton-wrapper"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        userSelect: 'none',
      }}
    >
      <svg
        width={width}
        height={height}
        viewBox="0 0 240 220"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="icopor-caseton-svg"
        style={{
          filter: 'drop-shadow(0 24px 32px rgba(15, 23, 42, 0.55))',
        }}
      >
        <defs>
          <linearGradient id="epsTop" x1="40" y1="28" x2="200" y2="108" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#e2e8f0" />
          </linearGradient>
          <linearGradient id="epsLeft" x1="36" y1="78" x2="120" y2="188" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#cbd5e1" />
            <stop offset="100%" stopColor="#94a3b8" />
          </linearGradient>
          <linearGradient id="epsRight" x1="120" y1="118" x2="204" y2="188" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#e2e8f0" />
            <stop offset="100%" stopColor="#64748b" />
          </linearGradient>
        </defs>

        {/* Sombra proyectada en la base */}
        <ellipse cx="120" cy="198" rx="74" ry="12" fill="rgba(37, 99, 235, 0.22)" />

        {/* Bloque isométrico de casetón de icopor */}
        <polygon points="120,30 206,74 120,118 34,74" fill="url(#epsTop)" stroke="#f8fafc" strokeWidth="1.5" />
        <polygon points="34,74 120,118 120,184 34,140" fill="url(#epsLeft)" stroke="#cbd5e1" strokeWidth="1.2" />
        <polygon points="206,74 120,118 120,184 206,140" fill="url(#epsRight)" stroke="#94a3b8" strokeWidth="1.2" />

        {/* Nervaduras / aligeramiento superior */}
        <polygon points="120,44 182,76 120,106 58,76" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="1" />
        <line x1="89" y1="60" x2="151" y2="91" stroke="#cbd5e1" strokeWidth="1.2" />
        <line x1="151" y1="60" x2="89" y2="91" stroke="#cbd5e1" strokeWidth="1.2" />

        {/* Textura sutil de perlas EPS */}
        <circle cx="62" cy="116" r="2" fill="#e2e8f0" opacity="0.7" />
        <circle cx="78" cy="132" r="2.2" fill="#e2e8f0" opacity="0.65" />
        <circle cx="96" cy="144" r="1.8" fill="#e2e8f0" opacity="0.7" />
        <circle cx="152" cy="134" r="2" fill="#f8fafc" opacity="0.55" />
        <circle cx="176" cy="122" r="2.2" fill="#f8fafc" opacity="0.55" />
      </svg>

      <style>{`
        .icopor-caseton-svg {
          animation: casetonFloat 4.2s ease-in-out infinite;
        }
        @keyframes casetonFloat {
          0%, 100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-10px);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .icopor-caseton-svg {
            animation: none !important;
          }
        }
      `}</style>
    </div>
  );
}

export default IcoporCaseton;
