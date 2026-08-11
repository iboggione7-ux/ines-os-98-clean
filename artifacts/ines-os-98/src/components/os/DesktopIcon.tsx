import React, { useState, useRef, useEffect } from 'react';

export type IconType =
  | 'person' | 'hanger' | 'dress' | 'flask' | 'magazine'
  | 'sketchbook' | 'moodboard' | 'cv' | 'envelope' | 'trash'
  | 'palette' | 'gamepad' | 'globe' | 'scissors'
  | 'folder' | 'file' | 'phone' | 'music' | 'dolphin' | 'camera';

const DRAG_THRESHOLD = 5;
const MENU_H = 22;
const TASKBAR_H = 28;
const ICON_W = 72;
const ICON_H = 86;

export interface DesktopIconProps {
  icon: IconType;
  label: string;
  onClick: () => void;
  x: number;
  y: number;
  onPositionChange: (x: number, y: number) => void;
  /** Set during the dolphin easter-egg so the chaos loop can find this element. */
  chaosId?: string;
}

// Helper: draw a pixel at (px, py) with size s in a 32x32 grid
const P = (px: number, py: number, fill: string, s = 2, key?: number) => (
  <rect key={key ?? `${px}-${py}`} x={px * s} y={py * s} width={s} height={s} fill={fill} />
);

function PersonIcon() {
  return (
    <img src="/icons/about-icon.png" width="40" height="40" style={{ objectFit: 'contain', imageRendering: 'pixelated', display: 'block' }} />
  );
}

function HangerIcon() {
  return (
    <img src="/icons/collections-icon.png" width="40" height="40" style={{ objectFit: 'contain', imageRendering: 'pixelated', display: 'block' }} />
  );
}

function DressIcon() {
  return (
    <img src="/icons/garments-icon.png" width="50" height="50" style={{ objectFit: 'contain', imageRendering: 'pixelated', display: 'block' }} />
  );
}

function FlaskIcon() {
  return (
    <img src="/icons/materiallab-icon.png" width="50" height="50" style={{ objectFit: 'contain', imageRendering: 'pixelated', display: 'block' }} />
  );
}

function MagazineIcon() {
  return (
    <img src="/icons/editorial-camera.png" width="40" height="40" style={{ objectFit: 'contain', imageRendering: 'pixelated', display: 'block' }} />
  );
}

function SketchbookIcon() {
  return (
    <img src="/icons/sketchbook-icon.png" width="50" height="50" style={{ objectFit: 'contain', imageRendering: 'pixelated', display: 'block' }} />
  );
}

function MoodboardIcon() {
  return (
    <img src="/icons/moodboards-icon.png" width="40" height="40" style={{ objectFit: 'contain', imageRendering: 'pixelated', display: 'block' }} />
  );
}

function CvIcon() {
  return (
    <img src="/icons/cv-icon.png" width="50" height="50" style={{ objectFit: 'contain', imageRendering: 'pixelated', display: 'block' }} />
  );
}

function EnvelopeIcon() {
  return (
    <img src="/icons/contact-icon.png" width="50" height="50" style={{ objectFit: 'contain', imageRendering: 'pixelated', display: 'block' }} />
  );
}

function TrashIcon() {
  return (
    <img src="/icons/recyclebin-icon.png" width="40" height="40" style={{ objectFit: 'contain', imageRendering: 'pixelated', display: 'block' }} />
  );
}

function PaletteIcon() {
  return (
    <img src="/icons/paint-icon.png" width="40" height="40" style={{ objectFit: 'contain', imageRendering: 'pixelated', display: 'block' }} />
  );
}

function GamepadIcon() {
  return (
    <img src="/icons/minesweeper-icon.png" width="40" height="40" style={{ objectFit: 'contain', imageRendering: 'pixelated', display: 'block' }} />
  );
}

function GlobeIcon() {
  return (
    <img src="/icons/translationhub-icon.png" width="50" height="50" style={{ objectFit: 'contain', imageRendering: 'pixelated', display: 'block' }} />
  );
}

function ScissorsIcon() {
  return (
    <img src="/icons/fashionproduction-icon.png" width="40" height="40" style={{ objectFit: 'contain', imageRendering: 'pixelated', display: 'block' }} />
  );
}

// Tiny icons for taskbar (12x12) - one per window type
export function TinyWindowIcon({ id }: { id: string }) {
  const p = { width: 12, height: 12, viewBox: '0 0 12 12', style: { imageRendering: 'pixelated' as const, flexShrink: 0 } };
  if (id === 'about') return <svg {...p}><ellipse cx="6" cy="4" rx="2.5" ry="2.5" fill="#FAC0D8"/><rect x="3" y="8" width="6" height="4" fill="#E8B0D0" rx="1"/></svg>;
  if (id === 'collections' || id === 'garments') return <svg {...p}><polygon points="3,0 9,0 10,12 2,12" fill="#F4A8CC"/><rect x="3" y="5" width="6" height="1" fill="#E890B8"/></svg>;
  if (id === 'materiallab') return <svg {...p}><rect x="4" y="0" width="4" height="5" fill="#E0D0F8"/><polygon points="4,5 8,5 11,12 1,12" fill="#D4B8F0"/></svg>;
  if (id === 'editorial') return <svg {...p}><rect x="1" y="1" width="10" height="10" fill="#FAE0ED"/><rect x="2" y="3" width="8" height="1" fill="#E890B8"/><rect x="2" y="5" width="6" height="1" fill="#D4A8E0"/></svg>;
  if (id === 'sketchbook') return <svg {...p}><rect x="1" y="1" width="9" height="10" fill="#FFF8E0"/><rect x="3" y="4" width="5" height="1" fill="#E8C8D8"/><rect x="3" y="6" width="5" height="1" fill="#E8C8D8"/></svg>;
  if (id === 'moodboards') return <svg {...p}><rect x="1" y="1" width="10" height="10" fill="#F8F0FF"/><rect x="1" y="1" width="4" height="4" fill="#D4B8F0"/><rect x="7" y="1" width="4" height="4" fill="#F4B8D4"/><rect x="1" y="7" width="4" height="4" fill="#B8D8F0"/><rect x="7" y="7" width="4" height="4" fill="#F0E0A0"/></svg>;
  if (id === 'cv') return <svg {...p}><rect x="2" y="0" width="8" height="12" fill="#FAE8F4"/><rect x="3" y="2" width="6" height="1" fill="#C890C8"/><rect x="3" y="4" width="5" height="1" fill="#D4A8E0"/></svg>;
  if (id === 'contact') return <svg {...p}><rect x="1" y="2" width="10" height="8" fill="#FAE0EA"/><line x1="1" y1="2" x2="6" y2="7" stroke="#E890B8" strokeWidth="1.5"/><line x1="11" y1="2" x2="6" y2="7" stroke="#E890B8" strokeWidth="1.5"/></svg>;
  if (id === 'recyclebin') return <svg {...p}><rect x="2" y="4" width="8" height="8" fill="#FFCCE0"/><rect x="1" y="2" width="10" height="3" fill="#FFB8D0"/></svg>;
  if (id === 'music') return <svg {...p}><circle cx="6" cy="6" r="5" fill="#D4B8F0"/><circle cx="6" cy="6" r="2" fill="#F0E0FF"/><circle cx="6" cy="6" r="0.8" fill="#9060B8"/></svg>;
  if (id === 'messenger') return <svg {...p}><ellipse cx="8" cy="4" rx="2.5" ry="2.5" fill="#C8A0E0"/><ellipse cx="5" cy="5" rx="3" ry="3" fill="#F0A0C0"/></svg>;
  if (id === 'paint') return <svg {...p}><ellipse cx="5" cy="7" rx="4" ry="3.5" fill="#F8E8FF"/><ellipse cx="3" cy="5" rx="1.5" ry="1" fill="#F4A0C4"/><ellipse cx="7" cy="4" rx="1.5" ry="1" fill="#C8A0E0"/><ellipse cx="9" cy="7" rx="1.5" ry="1" fill="#A8C8E8"/></svg>;
  if (id === 'games') return <svg {...p}><rect x="1" y="3" width="10" height="7" fill="#E8D0F8" rx="2"/><rect x="3" y="5" width="1" height="3" fill="#C090C8"/><rect x="2" y="6" width="3" height="1" fill="#C090C8"/><circle cx="9" cy="6" r="1" fill="#E890B8"/><circle cx="10" cy="8" r="1" fill="#90C8E8"/></svg>;
  if (id === 'translationhub') return <svg {...p}><circle cx="6" cy="6" r="5" fill="#A8C8E8"/><line x1="6" y1="1" x2="6" y2="11" stroke="#88A8C8" strokeWidth="1"/><line x1="1" y1="6" x2="11" y2="6" stroke="#88A8C8" strokeWidth="1"/><ellipse cx="6" cy="6" rx="2" ry="5" fill="none" stroke="#88A8C8" strokeWidth="1"/></svg>;
  if (id === 'fashionproduction') return <svg {...p}><circle cx="3" cy="3" r="2" fill="#F4A0C4"/><circle cx="3" cy="9" r="2" fill="#C8A0E0"/><rect x="4" y="4" width="7" height="1" fill="#E880A8" transform="rotate(-35 4 4)"/><rect x="4" y="9" width="7" height="1" fill="#A890D0" transform="rotate(35 4 9)"/></svg>;
  if (id === 'streamingproduction') return <svg {...p}><rect x="1" y="3" width="7" height="7" rx="1" fill="#CEB8E8"/><circle cx="4.5" cy="6.5" r="2" fill="#A880D0"/><polygon points="8,4 11,6.5 8,9" fill="#B090D4"/><circle cx="10.5" cy="2.5" r="1.5" fill="#FF8898"/></svg>;
  return <svg {...p}><rect x="0" y="3" width="12" height="9" fill="#FAE0ED"/><rect x="0" y="1" width="5" height="2" fill="#F090B0"/></svg>;
}

function DolphinIcon() {
  return (
    <img src="/icons/dolphin-icon.png" width="40" height="40" style={{ objectFit: 'contain', imageRendering: 'pixelated', display: 'block' }} />
  );
}

function CameraIcon() {
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" style={{ imageRendering: 'pixelated' as const, display: 'block' }}>
      {/* Camera body */}
      <rect x="4" y="15" width="36" height="22" rx="2" fill="#CEB8E8"/>
      <rect x="4" y="15" width="36" height="22" rx="2" fill="none" stroke="#A888C8" strokeWidth="1.5"/>
      {/* Lens ring */}
      <circle cx="20" cy="26" r="9" fill="#A880D0"/>
      <circle cx="20" cy="26" r="6" fill="#DDD0F0"/>
      <circle cx="20" cy="26" r="3" fill="#C8B0E0"/>
      <circle cx="18" cy="24" r="1.5" fill="rgba(255,255,255,0.55)"/>
      {/* Viewfinder */}
      <rect x="28" y="18" width="8" height="6" rx="1" fill="#B8A0D8"/>
      {/* Top bump for lens mount */}
      <rect x="13" y="11" width="13" height="6" rx="1" fill="#C0A8E0"/>
      {/* Record button */}
      <circle cx="37" cy="19" r="2.5" fill="#FF8898"/>
    </svg>
  );
}

const iconMap: Record<IconType, () => React.ReactElement> = {
  person:   PersonIcon,
  hanger:   HangerIcon,
  dress:    DressIcon,
  flask:    FlaskIcon,
  magazine: MagazineIcon,
  sketchbook: SketchbookIcon,
  moodboard: MoodboardIcon,
  cv:       CvIcon,
  envelope: EnvelopeIcon,
  trash:    TrashIcon,
  palette:  PaletteIcon,
  gamepad:  GamepadIcon,
  globe:    GlobeIcon,
  scissors: ScissorsIcon,
  folder: () => (
    <img src="/icons/technicalsheets-icon.png" width="40" height="40" style={{ objectFit: 'contain', imageRendering: 'pixelated', display: 'block' }} />
  ),
  file: CvIcon,
  phone: EnvelopeIcon,
  music: () => (
    <img src="/icons/mediaplayer-icon.png" width="40" height="40" style={{ objectFit: 'contain', imageRendering: 'pixelated', display: 'block' }} />
  ),
  dolphin: DolphinIcon,
  camera: CameraIcon,
};

export function DesktopIcon({ icon, label, onClick, x, y, onPositionChange, chaosId }: DesktopIconProps) {
  const IconComponent = iconMap[icon];

  const [pos, setPos]       = useState({ x, y });
  const posRef              = useRef({ x, y });
  const startRef            = useRef({ mx: 0, my: 0, ix: 0, iy: 0 });
  const capturedRef         = useRef(false);
  const isDraggingRef       = useRef(false);
  const wasDraggingRef      = useRef(false);
  const [dragging, setDragging] = useState(false);

  // Sync with external prop (initial layout only — don't fight live drag)
  useEffect(() => {
    if (!isDraggingRef.current) {
      setPos({ x, y });
      posRef.current = { x, y };
    }
  }, [x, y]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    capturedRef.current   = true;
    isDraggingRef.current = false;
    startRef.current = { mx: e.clientX, my: e.clientY, ix: posRef.current.x, iy: posRef.current.y };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!capturedRef.current) return;
    const dx = e.clientX - startRef.current.mx;
    const dy = e.clientY - startRef.current.my;
    if (!isDraggingRef.current && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    if (!isDraggingRef.current) { isDraggingRef.current = true; setDragging(true); }

    const maxX = Math.max(0, window.innerWidth  - ICON_W);
    const maxY = Math.max(MENU_H, window.innerHeight - TASKBAR_H - ICON_H);
    const newX = Math.max(0,      Math.min(maxX, startRef.current.ix + dx));
    const newY = Math.max(MENU_H, Math.min(maxY, startRef.current.iy + dy));
    posRef.current = { x: newX, y: newY };
    setPos({ x: newX, y: newY });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.releasePointerCapture(e.pointerId);
    capturedRef.current = false;
    if (isDraggingRef.current) {
      onPositionChange(posRef.current.x, posRef.current.y);
      wasDraggingRef.current = true;
      isDraggingRef.current  = false;
      setDragging(false);
    }
  };

  const handleDoubleClick = () => {
    if (wasDraggingRef.current) { wasDraggingRef.current = false; return; }
    onClick();
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onDoubleClick={handleDoubleClick}
      data-chaos-id={chaosId}
      style={{
        position: 'absolute',
        left: pos.x,
        top:  pos.y,
        width: `${ICON_W}px`,
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', gap: '3px',
        padding: '4px',
        cursor: dragging ? 'grabbing' : 'default',
        userSelect: 'none',
        zIndex: dragging ? 9500 : 10,
        touchAction: 'none',
      }}
    >
      <div style={{ width: '40px', height: '40px', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {IconComponent ? <IconComponent /> : <GamepadIcon />}
      </div>
      <span style={{
        fontFamily: "'Tahoma', 'MS Sans Serif', Arial, sans-serif",
        fontSize: '11px', textAlign: 'left', lineHeight: 1.2,
        color: '#1A1A1A',
        textShadow: '1px 1px 0 rgba(255,255,255,0.8)',
        width: '100%', overflowWrap: 'break-word', wordBreak: 'break-word',
        whiteSpace: 'normal',
        padding: '1px 3px',
        pointerEvents: 'none',
      }}>
        {label}
      </span>
    </div>
  );
}
