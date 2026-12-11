/**
 * components/common/ActionsMenu.jsx — Menú de 3 puntos (⋮) para las acciones de una fila.
 *
 * ¿Qué? Un botón ⋮ que despliega las acciones de un registro (Editar, Ajustar, Desactivar…).
 * ¿Para qué? La revisión pidió que los botones ocupen menos espacio: en vez de 2-3 botones
 *            por fila, un solo botón que abre la lista de acciones (#206).
 * ¿Impacto? Las tablas quedan más angostas. El menú se dibuja sobre toda la página
 *            (createPortal), así que no lo corta el overflow de la tabla.
 *
 * Accesibilidad: el botón tiene nombre ("Acciones de <registro>"), aria-haspopup y
 * aria-expanded; el menú es role="menu" con role="menuitem". Teclado: Enter/Espacio
 * abre, ↑/↓ recorren, Escape cierra y devuelve el foco al botón.
 *
 * Uso:
 *   <ActionsMenu
 *     label={`Acciones de ${m.nombre}`}
 *     items={[
 *       { label: 'Editar', icon: '✏️', onClick: () => onEdit(m) },
 *       { label: 'Desactivar', icon: '⛔', variant: 'danger', onClick: () => onDeactivate(m), hidden: !isAdmin },
 *     ]}
 *   />
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ACTION_COLORS } from '../../styles/buttons';

const MENU_WIDTH = 190;

export function ActionsMenu({ label, items }) {
  const visibleItems = (items || []).filter((item) => !item.hidden);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  const close = useCallback((returnFocus = false) => {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  }, []);

  const focusItem = (index) => {
    const buttons = menuRef.current?.querySelectorAll('[role="menuitem"]:not([disabled])');
    if (!buttons || buttons.length === 0) return;
    const next = (index + buttons.length) % buttons.length;
    buttons[next].focus();
  };

  const openMenu = () => {
    const rect = buttonRef.current.getBoundingClientRect();
    const estimatedHeight = visibleItems.length * 40 + 12;
    // Si no cabe abajo, se abre hacia arriba.
    const top = rect.bottom + estimatedHeight > window.innerHeight
      ? Math.max(8, rect.top - estimatedHeight)
      : rect.bottom + 4;
    const left = Math.max(8, rect.right - MENU_WIDTH);
    setPosition({ top, left });
    setOpen(true);
  };

  // Al abrir, el foco va a la primera acción disponible.
  useEffect(() => {
    if (open) focusItem(0);
  }, [open]);

  // Cerrar al hacer clic fuera, al hacer scroll o al cambiar el tamaño de la ventana.
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (!menuRef.current?.contains(e.target) && !buttonRef.current?.contains(e.target)) close();
    };
    const onScrollOrResize = () => close();
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [open, close]);

  if (visibleItems.length === 0) return null;

  const onMenuKeyDown = (e) => {
    const buttons = Array.from(menuRef.current.querySelectorAll('[role="menuitem"]:not([disabled])'));
    const current = buttons.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); focusItem(current + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); focusItem(current - 1); }
    else if (e.key === 'Escape') { e.preventDefault(); close(true); }
    else if (e.key === 'Tab') { close(); }
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? close() : openMenu())}
        style={{
          width: '32px',
          height: '32px',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: open ? ACTION_COLORS.neutral.softHover : 'transparent',
          color: '#cbd5e1',
          border: '1px solid #334155',
          borderRadius: '8px',
          fontSize: '1.1rem',
          lineHeight: 1,
          cursor: 'pointer',
        }}
      >
        ⋮
      </button>
      {open && createPortal(
        <div
          ref={menuRef}
          role="menu"
          aria-label={label}
          onKeyDown={onMenuKeyDown}
          style={{
            position: 'fixed',
            top: position.top,
            left: position.left,
            width: `${MENU_WIDTH}px`,
            padding: '0.35rem',
            backgroundColor: '#111827',
            border: '1px solid #334155',
            borderRadius: '10px',
            boxShadow: '0 12px 30px rgba(0, 0, 0, 0.5)',
            zIndex: 1000,
          }}
        >
          {visibleItems.map((item) => {
            const colors = ACTION_COLORS[item.variant] || ACTION_COLORS.neutral;
            return (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => { close(true); item.onClick(); }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.55rem',
                  padding: '0.55rem 0.7rem',
                  backgroundColor: 'transparent',
                  color: item.disabled ? '#64748b' : colors.text,
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '0.85rem',
                  textAlign: 'left',
                  cursor: item.disabled ? 'not-allowed' : 'pointer',
                }}
                onMouseEnter={(e) => { if (!item.disabled) e.currentTarget.style.backgroundColor = colors.soft; }}
                onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                onFocus={(e) => { if (!item.disabled) e.currentTarget.style.backgroundColor = colors.soft; }}
                onBlur={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
              >
                {item.icon && <span aria-hidden="true">{item.icon}</span>}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>,
        document.body,
      )}
    </>
  );
}

export default ActionsMenu;
