import { useState, useRef, useEffect } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { useSounds } from '@/context/SoundContext';

const F = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";
interface DialogState { title: string; body: string }

interface DesktopMenuBarProps {
  onScreensaverSettings: () => void;
}

export function DesktopMenuBar({ onScreensaverSettings }: DesktopMenuBarProps) {
  const { t } = useLanguage();
  const { playSound } = useSounds();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    const close = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) setOpenMenu(null);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [openMenu]);

  const menus = [
    {
      key: 'file', label: t('file'),
      items: [
        { label: t('newFolder'),   action: () => setDialog({ title: t('newFolder'),   body: t('newFolderMsg') }) },
        { label: t('openFile'),    action: () => setDialog({ title: t('openFile'),    body: t('openFileMsg') }) },
        { sep: true },
        { label: t('properties'),  action: () => setDialog({ title: t('properties'),  body: t('propertiesMsg') }) },
        { sep: true },
        { label: t('closeSession'), action: () => {
          setOpenMenu(null);
          playSound('shutdown');
          setTimeout(() => { if (confirm(t('shutdownQuestion'))) window.location.reload(); }, 600);
        }},
      ],
    },
    {
      key: 'edit', label: t('edit'),
      items: [
        { label: t('selectAll'),   action: () => setDialog({ title: t('edit'),        body: t('selectAllMsg') }) },
        { label: t('copy'),        action: () => setDialog({ title: t('edit'),        body: t('copyMsg') }) },
        { label: t('paste'),       action: () => setDialog({ title: t('edit'),        body: t('pasteMsg') }) },
        { sep: true },
        { label: t('preferences'), action: () => setDialog({ title: t('preferences'), body: t('preferencesMsg') }) },
      ],
    },
    {
      key: 'view', label: t('view'),
      items: [
        { label: t('arrangeIcons'), action: () => setDialog({ title: t('view'), body: t('arrangeMsg') }) },
        { label: t('byName'),       action: () => setDialog({ title: t('view'), body: t('arrangeMsg') }) },
        { sep: true },
        { label: t('largeIcons'),   action: () => setDialog({ title: t('view'), body: t('largeIconsMsg') }) },
        { label: t('smallIcons'),   action: () => setDialog({ title: t('view'), body: t('smallIconsMsg') }) },
        { sep: true },
        { label: t('screensaverSettings'), action: () => { setOpenMenu(null); onScreensaverSettings(); } },
        { sep: true },
        { label: t('viewRefresh'),  action: () => { setOpenMenu(null); window.scrollTo(0,0); setDialog({ title: t('view'), body: t('refreshMsg') }); } },
      ],
    },
    {
      key: 'help', label: t('helpMenu'),
      items: [
        { label: t('helpTopics'), action: () => setDialog({ title: t('helpDialogTitle'), body: t('helpDialogBody') }) },
        { sep: true },
        { label: t('aboutInesOS'), action: () => setDialog({ title: t('aboutDialogTitle'), body: t('aboutDialogBody') }) },
      ],
    },
  ];

  return (
    <>
      <div
        ref={barRef}
        style={{
          position: 'fixed', top: 0, left: 0, right: 0, height: '20px',
          backgroundColor: 'var(--os-taskbar-bg)',
          borderBottom: '1px solid rgba(120,80,160,0.3)',
          display: 'flex', alignItems: 'center', padding: '0 4px',
          zIndex: 9990, fontFamily: F, fontSize: '11px', userSelect: 'none',
        }}
      >
        <span style={{ fontWeight: 'bold', fontSize: '11px', color: 'var(--os-text-brand)', marginRight: '8px', letterSpacing: '0.04em' }}>
          INÉS OS 98
        </span>
        <div style={{ width: '1px', height: '14px', background: 'var(--os-separator)', marginRight: '4px' }} />

        {menus.map(menu => (
          <div key={menu.key} style={{ position: 'relative' }}>
            <span
              style={{
                padding: '2px 8px', cursor: 'default',
                color: openMenu === menu.key ? 'var(--os-text-title)' : 'var(--os-text)',
                backgroundColor: openMenu === menu.key ? 'var(--os-accent)' : 'transparent',
                display: 'block', lineHeight: '16px',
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
                  backgroundColor: 'var(--os-menu-bg)', minWidth: '200px', padding: '2px 0',
                  borderTop: '2px solid var(--os-bevel-light)', borderLeft: '2px solid var(--os-bevel-light)',
                  borderRight: '2px solid var(--os-bevel-dark)', borderBottom: '2px solid var(--os-bevel-dark)',
                  boxShadow: '2px 2px 4px rgba(0,0,0,0.2)',
                }}
                onMouseDown={e => e.stopPropagation()}
              >
                {menu.items.map((item: any, i: number) =>
                  item.sep ? (
                    <div key={i} style={{ height: '1px', background: 'var(--os-separator-alt)', margin: '2px 4px' }} />
                  ) : (
                    <div
                      key={i}
                      style={{ padding: '3px 20px 3px 24px', cursor: 'default', fontFamily: F, fontSize: '11px', color: 'var(--os-text)' }}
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

      {dialog && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.2)', zIndex: 10001, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onMouseDown={() => setDialog(null)}
        >
          <div
            style={{ minWidth: '260px', maxWidth: '360px', borderTop: '2px solid var(--os-bevel-light)', borderLeft: '2px solid var(--os-bevel-light)', borderRight: '2px solid var(--os-bevel-dark)', borderBottom: '2px solid var(--os-bevel-dark)', backgroundColor: 'var(--os-popup-bg)', boxShadow: '3px 3px 8px rgba(0,0,0,0.25)' }}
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
