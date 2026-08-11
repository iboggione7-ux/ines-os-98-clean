import { motion } from 'framer-motion';
import { useWindows } from '@/context/WindowContext';
import { useLanguage } from '@/context/LanguageContext';
import { useSounds } from '@/context/SoundContext';
import { useRef, useState, useEffect } from 'react';

interface WindowProps {
  id: string;
  title: string;
  children: React.ReactNode;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  isMaximized: boolean;
  isFlashing?: boolean;
}

// Inject the title-bar flash keyframe once
if (typeof document !== 'undefined' && !document.getElementById('win98-flash-kf')) {
  const s = document.createElement('style');
  s.id = 'win98-flash-kf';
  s.textContent = `
    @keyframes win98-title-flash {
      0%   { filter: brightness(1); }
      18%  { filter: brightness(2.2) saturate(0.1) grayscale(0.7); }
      36%  { filter: brightness(1); }
      54%  { filter: brightness(2.2) saturate(0.1) grayscale(0.7); }
      72%  { filter: brightness(1); }
      100% { filter: brightness(1); }
    }
  `;
  document.head.appendChild(s);
}

const F = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";

function MinimizeGlyph() {
  return (
    <svg width="8" height="8" viewBox="0 0 8 8" style={{ display: 'block', imageRendering: 'pixelated' }}>
      <rect x="0" y="6" width="8" height="2" fill="#2A1A3A" />
    </svg>
  );
}
function MaximizeGlyph({ isMaximized }: { isMaximized: boolean }) {
  return isMaximized ? (
    <svg width="9" height="9" viewBox="0 0 9 9" style={{ display: 'block', imageRendering: 'pixelated' }}>
      <rect x="2" y="0" width="7" height="7" fill="none" stroke="#2A1A3A" strokeWidth="1" />
      <rect x="2" y="0" width="7" height="2" fill="#2A1A3A" />
      <rect x="0" y="2" width="7" height="7" fill="#E8D0F0" stroke="#2A1A3A" strokeWidth="1" />
      <rect x="0" y="2" width="7" height="2" fill="#2A1A3A" />
    </svg>
  ) : (
    <svg width="9" height="9" viewBox="0 0 9 9" style={{ display: 'block', imageRendering: 'pixelated' }}>
      <rect x="0" y="0" width="9" height="9" fill="none" stroke="#2A1A3A" strokeWidth="1" />
      <rect x="0" y="0" width="9" height="2" fill="#2A1A3A" />
    </svg>
  );
}
function CloseGlyph() {
  return (
    <svg width="9" height="9" viewBox="0 0 9 9" style={{ display: 'block', imageRendering: 'pixelated' }}>
      <line x1="1" y1="1" x2="8" y2="8" stroke="#2A1A3A" strokeWidth="1.5" strokeLinecap="square" />
      <line x1="8" y1="1" x2="1" y2="8" stroke="#2A1A3A" strokeWidth="1.5" strokeLinecap="square" />
    </svg>
  );
}
function TitleBarIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" style={{ display: 'block', flexShrink: 0, imageRendering: 'pixelated' }}>
      <rect x="1" y="3" width="12" height="9" fill="#F0D8F0" stroke="#A080C0" strokeWidth="1" />
      <rect x="1" y="3" width="12" height="3" fill="#D4A8E4" />
      <rect x="3" y="7" width="8" height="1" fill="#A080C0" />
      <rect x="3" y="9" width="6" height="1" fill="#A080C0" />
    </svg>
  );
}

const ctrlBtnBase: React.CSSProperties = {
  width: '16px', height: '14px',
  backgroundColor: 'var(--os-ctrl-btn-bg)', cursor: 'default', flexShrink: 0,
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  borderTop: '2px solid var(--os-bevel-light)', borderLeft: '2px solid var(--os-bevel-light)',
  borderRight: '2px solid var(--os-bevel-dark)', borderBottom: '2px solid var(--os-bevel-dark)',
  boxShadow: 'inset -1px -1px 0 var(--os-bevel-shadow), inset 1px 1px 0 var(--os-ctrl-btn-highlight)',
};

interface DialogState { title: string; body: string }

export function Window({ id, title, children, x, y, width, height, zIndex, isMaximized, isFlashing }: WindowProps) {
  const { closeWindow, minimizeWindow, maximizeWindow, focusWindow, updateWindowPosition } = useWindows();
  const { t } = useLanguage();
  const { playSound } = useSounds();

  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, windowX: 0, windowY: 0 });
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const menuBarRef = useRef<HTMLDivElement>(null);
  const hasMountedRef = useRef(false);

  // Play open sound once on mount
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      playSound('open');
    }
  }, [playSound]);

  const handleClose = (e: React.MouseEvent) => {
    e.stopPropagation();
    playSound('close');
    closeWindow(id);
  };
  const handleMinimize = (e: React.MouseEvent) => {
    e.stopPropagation();
    playSound('minimize');
    minimizeWindow(id);
  };
  const handleMaximize = (e: React.MouseEvent) => {
    e.stopPropagation();
    playSound('maximize');
    maximizeWindow(id);
  };

  // Window menu — only items with real actions
  const menus = [
    {
      key: 'file', label: t('file'),
      items: [
        { label: t('closeWindow'), action: () => { playSound('close'); closeWindow(id); } },
      ],
    },
    {
      key: 'help', label: t('helpMenu'),
      items: [
        {
          label: t('helpTopics'),
          action: () => setDialog({ title: t('helpDialogTitle'), body: t('helpDialogBody') }),
        },
        { sep: true, label: '' },
        {
          label: t('aboutInesOS'),
          action: () => setDialog({ title: t('aboutDialogTitle'), body: t('aboutDialogBody') }),
        },
      ],
    },
  ];

  useEffect(() => {
    if (!openMenu) return;
    const close = (e: MouseEvent) => {
      if (menuBarRef.current && !menuBarRef.current.contains(e.target as Node)) setOpenMenu(null);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [openMenu]);

  const handleTitleMouseDown = (e: React.MouseEvent) => {
    if (isMaximized) return;
    e.preventDefault();
    focusWindow(id);
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, windowX: x, windowY: y };
  };

  useEffect(() => {
    if (!isDragging) return;
    const onMove = (e: MouseEvent) => {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      const nx = Math.max(0, Math.min(window.innerWidth - Math.max(width, 200), dragStartRef.current.windowX + dx));
      const ny = Math.max(20, Math.min(window.innerHeight - 28 - 30, dragStartRef.current.windowY + dy));
      updateWindowPosition(id, nx, ny);
    };
    const onUp = () => setIsDragging(false);
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    return () => { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); };
  }, [isDragging, id, updateWindowPosition, width]);

  const windowStyle = isMaximized
    ? { top: 20, left: 0, width: '100%', height: 'calc(100vh - 48px)' }
    : { top: y, left: x, width, height };

  return (
    <>
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.92, opacity: 0 }}
        transition={{ duration: 0.13, ease: 'easeOut' }}
        className="fixed flex flex-col"
        style={{
          ...windowStyle,
          zIndex,
          borderTop: '2px solid var(--os-bevel-light)',
          borderLeft: '2px solid var(--os-bevel-light)',
          borderRight: '2px solid var(--os-bevel-dark)',
          borderBottom: '2px solid var(--os-bevel-dark)',
          boxShadow: 'inset -1px -1px 0 var(--os-bevel-shadow), inset 1px 1px 0 var(--os-bevel-inner-light)',
          backgroundColor: 'var(--os-window-frame)',
          minWidth: '200px',
          minHeight: '100px',
        }}
        onClick={() => focusWindow(id)}
      >
        {/* Title Bar */}
        <div
          onMouseDown={handleTitleMouseDown}
          style={{
            height: '20px', flexShrink: 0,
            background: 'linear-gradient(90deg, var(--os-titlebar-start) 0%, var(--os-titlebar-mid1) 30%, var(--os-titlebar-mid2) 65%, var(--os-titlebar-end) 100%)',
            display: 'flex', alignItems: 'center', padding: '0 3px', gap: '3px',
            cursor: isDragging ? 'grabbing' : 'default',
            userSelect: 'none',
            animation: isFlashing ? 'win98-title-flash 0.5s ease' : 'none',
          }}
        >
          <TitleBarIcon />
          <span style={{
            fontFamily: F, fontSize: '11px', fontWeight: 'bold', color: 'var(--os-text-title)',
            flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            textShadow: '1px 1px 1px rgba(0,0,0,0.5)',
          }}>
            {title}
          </span>
          <div style={{ display: 'flex', gap: '2px', flexShrink: 0 }}>
            <button onClick={handleMinimize} style={ctrlBtnBase}><MinimizeGlyph /></button>
            <button onClick={handleMaximize} style={ctrlBtnBase}><MaximizeGlyph isMaximized={isMaximized} /></button>
            <button onClick={handleClose} style={{ ...ctrlBtnBase, width: '17px', marginLeft: '2px' }}><CloseGlyph /></button>
          </div>
        </div>

        {/* Menu Bar */}
        <div
          ref={menuBarRef}
          style={{
            display: 'flex', alignItems: 'center',
            backgroundColor: 'var(--os-window-frame)',
            borderBottom: '1px solid rgba(120,80,160,0.2)',
            padding: '1px 2px', flexShrink: 0, position: 'relative',
          }}
        >
          {menus.map(menu => (
            <div key={menu.key} style={{ position: 'relative' }}>
              <span
                style={{
                  fontFamily: F, fontSize: '11px', padding: '2px 6px', cursor: 'default',
                  userSelect: 'none',
                  color: openMenu === menu.key ? 'var(--os-text-title)' : 'var(--os-text)',
                  backgroundColor: openMenu === menu.key ? 'var(--os-accent)' : 'transparent',
                  display: 'block',
                }}
                onMouseDown={e => { e.stopPropagation(); setOpenMenu(openMenu === menu.key ? null : menu.key); }}
                onMouseEnter={e => {
                  if (openMenu && openMenu !== menu.key) setOpenMenu(menu.key);
                  if (!openMenu) (e.target as HTMLElement).style.backgroundColor = 'rgba(144,96,184,0.15)';
                }}
                onMouseLeave={e => {
                  if (openMenu !== menu.key) (e.target as HTMLElement).style.backgroundColor = 'transparent';
                }}
              >
                {menu.label}
              </span>
              {openMenu === menu.key && (
                <div
                  style={{
                    position: 'absolute', top: '100%', left: 0, zIndex: 10000,
                    backgroundColor: 'var(--os-menu-bg)',
                    borderTop: '2px solid var(--os-bevel-light)', borderLeft: '2px solid var(--os-bevel-light)',
                    borderRight: '2px solid var(--os-bevel-dark)', borderBottom: '2px solid var(--os-bevel-dark)',
                    boxShadow: '2px 2px 4px rgba(0,0,0,0.2)',
                    minWidth: '140px', padding: '2px 0',
                  }}
                  onMouseDown={e => e.stopPropagation()}
                >
                  {menu.items.map((item, i) =>
                    (item as any).sep ? (
                      <div key={i} style={{ height: '1px', backgroundColor: 'var(--os-separator-alt)', margin: '2px 4px' }} />
                    ) : (
                      <div
                        key={i}
                        style={{ fontFamily: F, fontSize: '11px', padding: '3px 20px 3px 24px', cursor: 'default', color: 'var(--os-text)', userSelect: 'none' }}
                        onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--os-accent)'; (e.currentTarget as HTMLElement).style.color = 'var(--os-text-title)'; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = 'var(--os-text)'; }}
                        onMouseDown={() => { setOpenMenu(null); item.action?.(); }}
                      >
                        {item.label}
                      </div>
                    )
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto" style={{ backgroundColor: 'hsl(var(--background))', display: 'flex', flexDirection: 'column' }}>
          {children}
        </div>
      </motion.div>

      {/* Dialog */}
      {dialog && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.25)', zIndex: zIndex + 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onMouseDown={() => setDialog(null)}
        >
          <div
            style={{ minWidth: '280px', maxWidth: '360px', borderTop: '2px solid var(--os-bevel-light)', borderLeft: '2px solid var(--os-bevel-light)', borderRight: '2px solid var(--os-bevel-dark)', borderBottom: '2px solid var(--os-bevel-dark)', backgroundColor: 'var(--os-popup-bg)', boxShadow: '3px 3px 6px rgba(0,0,0,0.25)' }}
            onMouseDown={e => e.stopPropagation()}
          >
            <div style={{ height: '20px', background: 'linear-gradient(90deg, var(--os-titlebar-start) 0%, var(--os-titlebar-mid1) 50%, var(--os-titlebar-end) 100%)', display: 'flex', alignItems: 'center', padding: '0 8px' }}>
              <span style={{ fontFamily: F, fontSize: '11px', fontWeight: 'bold', color: 'var(--os-text-title)' }}>{dialog.title}</span>
            </div>
            <div style={{ padding: '16px 20px', fontFamily: F, fontSize: '11px', color: 'var(--os-text)', lineHeight: '1.6', whiteSpace: 'pre-line' }}>
              {dialog.body}
              {dialog.title === t('helpDialogTitle') && (
                <div style={{ marginTop: '8px' }}>
                  <a href="mailto:iboggione7@gmail.com" style={{ color: '#7040A8', textDecoration: 'underline' }}>iboggione7@gmail.com</a>
                </div>
              )}
            </div>
            <div style={{ padding: '0 20px 12px', display: 'flex', justifyContent: 'center' }}>
              <button onClick={() => setDialog(null)} style={{ fontFamily: F, fontSize: '11px', padding: '3px 24px', borderTop: '2px solid var(--os-bevel-light)', borderLeft: '2px solid var(--os-bevel-light)', borderRight: '2px solid var(--os-bevel-dark)', borderBottom: '2px solid var(--os-bevel-dark)', backgroundColor: 'var(--os-ctrl-btn-bg)', cursor: 'default' }}>
                {t('ok')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
