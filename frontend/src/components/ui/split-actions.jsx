import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';

/**
 * SplitActions Component
 * Renders a primary action button paired with a portaled dropdown menu so adjacent rows or overflow:hidden cards never overlap or clip it.
 */
export function SplitActions({
  primaryLabel,
  primaryIcon: PrimaryIcon,
  onPrimaryClick,
  primaryVariant = 'primary',
  dropdownActions = [],
  ariaLabel = 'More management actions',
  className = ''
}) {
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, right: 0 });
  const containerRef = useRef(null);
  const menuRef = useRef(null);

  const visibleActions = dropdownActions.filter(a => !a.hidden);

  const updateMenuPosition = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const estimatedHeight = menuRef.current?.offsetHeight || visibleActions.length * 38 + 20;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
    setMenuPos({
      top: openUp ? Math.max(8, rect.top - estimatedHeight - 4) : rect.bottom + 4,
      right: Math.max(8, window.innerWidth - rect.right),
    });
  }, [visibleActions.length]);

  useEffect(() => {
    if (!open) return;
    updateMenuPosition();

    const handleClickOutside = (e) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target) &&
        (!menuRef.current || !menuRef.current.contains(e.target))
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    // A scroll event triggered by focusing the row can arrive after the menu
    // opens. Keep its actions anchored while that row remains in view.
    const handleReposition = () => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect || rect.bottom <= 0 || rect.top >= window.innerHeight ||
          rect.right <= 0 || rect.left >= window.innerWidth) {
        setOpen(false);
      } else {
        updateMenuPosition();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('resize', handleReposition);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleReposition, true);
      window.removeEventListener('resize', handleReposition);
    };
  }, [open, updateMenuPosition]);

  const primaryBg = isLight ? '#ffffff' : 'var(--bg-card, #0f172a)';
  const primaryBorder = 'var(--edge)';
  const primaryText = 'var(--color-green)';
  const primaryHover = 'var(--green-50)';

  const menuBg = 'var(--surface)';
  const menuBorder = 'var(--edge)';
  const menuShadow = isLight ? '0 10px 25px -5px rgba(15, 23, 42, 0.16)' : '0 14px 35px rgba(0, 0, 0, 0.55)';
  const itemText = isLight ? '#111827' : '#f8fafc';
  const itemHover = 'var(--subtle)';
  const destructiveText = isLight ? '#dc2626' : '#ef4444';
  const destructiveHover = isLight ? '#fef2f2' : 'rgba(239, 68, 68, 0.12)';

  if (visibleActions.length === 0) {
    return (
      <button
        type="button"
        className={`btn btn-${primaryVariant} btn-sm ${className}`}
        onClick={onPrimaryClick}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, pointerEvents: 'auto', cursor: 'pointer' }}
      >
        {PrimaryIcon && <PrimaryIcon size={14} />}
        <span>{primaryLabel}</span>
      </button>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`split-actions-container ${className}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        position: 'relative',
        borderRadius: 8,
        border: `1px solid ${primaryBorder}`,
        background: primaryBg,
        boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
        transition: 'all 180ms ease'
      }}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(false);
          if (onPrimaryClick) onPrimaryClick(e);
        }}
        className="split-action-primary-btn"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          padding: '5px 12px',
          fontSize: 12.5,
          fontWeight: 700,
          color: primaryText,
          background: 'transparent',
          border: 'none',
          borderTopLeftRadius: 7,
          borderBottomLeftRadius: 7,
          cursor: 'pointer',
          outline: 'none',
          transition: 'background-color 180ms ease'
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = primaryHover)}
        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
      >
        {PrimaryIcon && <PrimaryIcon size={14} />}
        <span>{primaryLabel}</span>
      </button>

      <div
        style={{
          width: 1,
          height: 18,
          background: isLight ? '#d7e2d3' : 'rgba(255, 255, 255, 0.15)',
          flexShrink: 0
        }}
      />

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (!open) updateMenuPosition();
          setOpen(prev => !prev);
        }}
        aria-label={ariaLabel}
        aria-expanded={open}
        className="split-action-trigger-btn"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '5px 8px',
          fontSize: 12,
          color: primaryText,
          background: open ? primaryHover : 'transparent',
          border: 'none',
          borderTopRightRadius: 7,
          borderBottomRightRadius: 7,
          cursor: 'pointer',
          outline: 'none',
          transition: 'background-color 180ms ease'
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = primaryHover)}
        onMouseLeave={(e) => (e.currentTarget.style.background = open ? primaryHover : 'transparent')}
      >
        <ChevronDown size={14} style={{ transform: open ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 200ms ease' }} />
      </button>

      {open && typeof document !== 'undefined' && createPortal(
        <div
          ref={menuRef}
          className="split-actions-dropdown"
          style={{
            position: 'fixed',
            top: menuPos.top,
            right: menuPos.right,
            minWidth: 175,
            background: menuBg,
            border: `1.5px solid ${menuBorder}`,
            borderRadius: 10,
            boxShadow: menuShadow,
            padding: '4px 0',
            zIndex: 99999,
            overflow: 'hidden'
          }}
        >
          {visibleActions.map((action, idx) => {
            const Icon = action.icon;
            const isDestructive = Boolean(action.destructive);

            return (
              <React.Fragment key={action.label || idx}>
                {isDestructive && idx > 0 && (
                  <div style={{ height: 1, background: isLight ? '#e5e7eb' : 'rgba(255, 255, 255, 0.08)', margin: '4px 0' }} />
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen(false);
                    if (action.onClick) action.onClick(e);
                  }}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '9px 14px',
                    fontSize: 12.5,
                    fontWeight: isDestructive ? 700 : 600,
                    color: isDestructive ? destructiveText : itemText,
                    background: 'transparent',
                    border: 'none',
                    textAlign: 'left',
                    cursor: 'pointer',
                    transition: 'background-color 150ms ease'
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = isDestructive ? destructiveHover : itemHover)}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  {Icon && <Icon size={14} style={{ color: isDestructive ? destructiveText : (isLight ? '#475569' : '#94a3b8') }} />}
                  <span>{action.label}</span>
                </button>
              </React.Fragment>
            );
          })}
        </div>,
        document.body
      )}
    </div>
  );
}

export default SplitActions;
