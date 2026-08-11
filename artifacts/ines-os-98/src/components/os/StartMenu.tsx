import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';

interface StartMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onItemClick: (item: string) => void;
}

const F = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";

// Desktop PNG icons reused verbatim — same assets as the desktop icons
const MENU_ICON_PATHS: Record<string, string> = {
  about:             '/icons/about-icon.png',
  collections:       '/icons/collections-icon.png',
  garments:          '/icons/garments-icon.png',
  materiallab:       '/icons/materiallab-icon.png',
  editorial:         '/icons/editorial-camera.png',
  sketchbook:        '/icons/sketchbook-icon.png',
  moodboards:        '/icons/moodboards-icon.png',
  cv:                '/icons/cv-icon.png',
  contact:           '/icons/contact-icon.png',
  translationhub:    '/icons/translationhub-icon.png',
  fashionproduction: '/icons/fashionproduction-icon.png',
  music:             '/icons/mediaplayer-icon.png',
  paint:             '/icons/paint-icon.png',
  games:             '/icons/minesweeper-icon.png',
  trash:             '/icons/recyclebin-icon.png',
};

function MenuIcon({ type }: { type: string }) {
  const src = MENU_ICON_PATHS[type];
  if (src) {
    return (
      <img
        src={src}
        width="16"
        height="16"
        style={{ objectFit: 'contain', imageRendering: 'pixelated', flexShrink: 0, display: 'block' }}
      />
    );
  }
  // Fallback SVG for items with no desktop icon (messenger, shutdown)
  const color = '#8050B0';
  const light = '#C090E0';
  switch (type) {
    case 'messenger': return <svg width="16" height="16" viewBox="0 0 16 16" style={{ imageRendering: 'pixelated', flexShrink: 0 }}><ellipse cx="10" cy="5" rx="3" ry="3" fill="#C8A0E0"/><path d="M5,14 Q6,10 10,10 Q14,10 15,14 Z" fill="#B090CC"/><ellipse cx="7" cy="6" rx="3.5" ry="3.5" fill={light}/><path d="M2,15 Q3,11 7,11 Q11,11 12,15 Z" fill={color}/></svg>;
    case 'shutdown': return <svg width="16" height="16" viewBox="0 0 16 16" style={{ imageRendering: 'pixelated', flexShrink: 0 }}><rect x="7" y="1" width="2" height="6" fill="#C05070"/><path d="M4,5 Q1,7 1,10 Q1,14 8,14 Q15,14 15,10 Q15,7 12,5" stroke="#C05070" strokeWidth="2" fill="none"/></svg>;
    default: return <svg width="16" height="16" viewBox="0 0 16 16" style={{ imageRendering: 'pixelated', flexShrink: 0 }}><rect x="1" y="5" width="11" height="9" fill={light}/><rect x="1" y="3" width="5" height="2" fill={color}/></svg>;
  }
}

export function StartMenu({ isOpen, onClose, onItemClick }: StartMenuProps) {
  const [showShutdownDialog, setShowShutdownDialog] = useState(false);
  const { t } = useLanguage();

  const menuItems = [
    { id: 'about',            labelKey: 'aboutMe' as const },
    { id: 'collections',      labelKey: 'collections' as const },
    { id: 'garments',         labelKey: 'garments' as const },
    { id: 'materiallab',      labelKey: 'materialLab' as const },
    { id: 'editorial',        labelKey: 'editorial' as const },
    { id: 'moodboards',       labelKey: 'moodboards' as const },
    { id: 'cv',               labelKey: 'cv' as const },
    { id: 'contact',          labelKey: 'contact' as const },
    { id: 'translationhub',   labelKey: 'translationHub' as const },
    { id: 'fashionproduction',labelKey: 'fashionProduction' as const },
    { id: 'music',            labelKey: 'music' as const },
    { id: 'messenger',        labelKey: 'messenger' as const },
    { id: 'paint',            labelKey: 'paint' as const },
    { id: 'games',            labelKey: 'games' as const },
  ];

  const handleItemClick = (id: string) => {
    if (id === 'shutdown') { setShowShutdownDialog(true); }
    else { onItemClick(id); onClose(); }
  };

  const hover = (e: React.MouseEvent<HTMLButtonElement>, enter: boolean) => {
    e.currentTarget.style.backgroundColor = enter ? 'var(--os-accent)' : 'transparent';
    e.currentTarget.style.color = enter ? 'var(--os-text-title)' : 'var(--os-text)';
  };

  const itemBtn: React.CSSProperties = { width:'100%', padding:'4px 12px', display:'flex', alignItems:'center', gap:'8px', fontFamily:F, fontSize:'11px', color:'var(--os-text)', background:'transparent', border:'none', textAlign:'left', cursor:'default' };

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="fixed inset-0 z-[9998]" onClick={onClose} />
            <motion.div
              initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 12, opacity: 0 }}
              transition={{ duration: 0.12 }}
              style={{
                position:'fixed', bottom:'28px', left:'2px', zIndex:9999, width:'220px',
                borderTop:'2px solid var(--os-bevel-light)', borderLeft:'2px solid var(--os-bevel-light)',
                borderRight:'2px solid var(--os-bevel-dark)', borderBottom:'2px solid var(--os-bevel-dark)',
                backgroundColor:'var(--os-popup-bg)', boxShadow:'3px 3px 6px rgba(0,0,0,0.25)',
              }}
              data-testid="start-menu"
            >
              <div style={{ display:'flex', height:'100%' }}>
                {/* Sidebar */}
                <div style={{ width:'30px', background:'linear-gradient(180deg, var(--os-titlebar-start) 0%, var(--os-titlebar-mid1) 50%, var(--os-accent) 100%)', flexShrink:0, display:'flex', alignItems:'flex-end', padding:'8px 6px' }}>
                  <span style={{ fontFamily:F, fontSize:'11px', fontWeight:'bold', color:'rgba(255,255,255,0.85)', writingMode:'vertical-rl', transform:'rotate(180deg)', letterSpacing:'0.08em', whiteSpace:'nowrap', userSelect:'none' }}>
                    INÉS OS 98
                  </span>
                </div>
                {/* Items */}
                <div style={{ flex:1, padding:'3px 0', overflowY:'auto', maxHeight:'80vh' }}>
                  {menuItems.map(item => (
                    <button key={item.id} onClick={()=>handleItemClick(item.id)} onMouseEnter={e=>hover(e,true)} onMouseLeave={e=>hover(e,false)} data-testid={`start-menu-item-${item.id}`} style={itemBtn}>
                      <MenuIcon type={item.id} />
                      {t(item.labelKey)}
                    </button>
                  ))}
                  <div style={{ height:'1px', backgroundColor:'var(--os-separator-alt)', margin:'3px 8px' }} />
                  <button onClick={()=>handleItemClick('recyclebin')} onMouseEnter={e=>hover(e,true)} onMouseLeave={e=>hover(e,false)} style={itemBtn}>
                    <MenuIcon type="trash" />{t('recycleBin')}
                  </button>
                  <div style={{ height:'1px', backgroundColor:'var(--os-separator-alt)', margin:'3px 8px' }} />
                  <button onClick={()=>handleItemClick('shutdown')} onMouseEnter={e=>hover(e,true)} onMouseLeave={e=>hover(e,false)} data-testid="start-menu-item-shutdown" style={itemBtn}>
                    <MenuIcon type="shutdown" />{t('shutdown')}
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Shutdown Dialog */}
      <AnimatePresence>
        {showShutdownDialog && (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.35)', zIndex:10000, display:'flex', alignItems:'center', justifyContent:'center' }}>
            <motion.div initial={{scale:0.88}} animate={{scale:1}} exit={{scale:0.88}} style={{ width:'300px', borderTop:'2px solid var(--os-bevel-light)', borderLeft:'2px solid var(--os-bevel-light)', borderRight:'2px solid var(--os-bevel-dark)', borderBottom:'2px solid var(--os-bevel-dark)', backgroundColor:'var(--os-popup-bg)', boxShadow:'4px 4px 8px rgba(0,0,0,0.3)' }}>
              <div style={{ height:'20px', background:'linear-gradient(90deg, var(--os-titlebar-start) 0%, var(--os-titlebar-mid1) 50%, var(--os-titlebar-end) 100%)', display:'flex', alignItems:'center', padding:'0 8px' }}>
                <span style={{ fontFamily:F, fontSize:'11px', fontWeight:'bold', color:'var(--os-text-title)' }}>{t('shutdown')}</span>
              </div>
              <div style={{ padding:'20px', fontFamily:F, fontSize:'11px', color:'var(--os-text)', lineHeight:1.5 }}>
                <div style={{ display:'flex', gap:'14px', alignItems:'flex-start' }}>
                  <MenuIcon type="shutdown" />
                  <p>{t('shutdownQuestion')}</p>
                </div>
                <div style={{ display:'flex', gap:'8px', justifyContent:'flex-end', marginTop:'16px' }}>
                  {[
                    { label: t('shutdownYes'), action: () => window.location.reload() },
                    { label: t('shutdownNo'),  action: () => { setShowShutdownDialog(false); onClose(); } },
                  ].map(btn => (
                    <button key={btn.label} onClick={btn.action} style={{ fontFamily:F, fontSize:'11px', padding:'3px 18px', borderTop:'2px solid var(--os-bevel-light)', borderLeft:'2px solid var(--os-bevel-light)', borderRight:'2px solid var(--os-bevel-dark)', borderBottom:'2px solid var(--os-bevel-dark)', backgroundColor:'var(--os-ctrl-btn-bg)', cursor:'default' }}>
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
