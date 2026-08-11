import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AnimatePresence } from 'framer-motion';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { WindowProvider, useWindows } from '@/context/WindowContext';
import { MusicProvider } from '@/context/MusicContext';
import { LanguageProvider, useLanguage } from '@/context/LanguageContext';
import { SoundProvider, useSounds } from '@/context/SoundContext';
import { LoadingScreen } from '@/components/os/LoadingScreen';
import { Desktop } from '@/components/os/Desktop';
import { DesktopIcon } from '@/components/os/DesktopIcon';
import { Window } from '@/components/os/Window';
import { Taskbar } from '@/components/os/Taskbar';
import { StartMenu } from '@/components/os/StartMenu';
import { DesktopMenuBar } from '@/components/os/DesktopMenuBar';
import { Screensaver, ScreensaverSettings, ScreensaverType } from '@/components/os/Screensaver';
import { MyPictures } from '@/components/widgets/MyPictures';
import { CDPlayer } from '@/components/widgets/CDPlayer';
import { MusicPage } from '@/components/windows/loves/Music';
import { AboutMe } from '@/components/windows/AboutMe';
import { Collections } from '@/components/windows/Collections';
import { Garments } from '@/components/windows/Garments';
import { MaterialLab } from '@/components/windows/MaterialLab';
import { Editorial } from '@/components/windows/Editorial';
import { Moodboards } from '@/components/windows/Moodboards';
import { CV } from '@/components/windows/CV';
import { Contact } from '@/components/windows/Contact';
import { RecycleBin } from '@/components/windows/RecycleBin';
import { Messenger } from '@/components/windows/Messenger';
import { Games } from '@/components/windows/Games';
import { TranslationHub } from '@/components/windows/TranslationHub';
import { FashionProduction } from '@/components/windows/FashionProduction';
import { TechnicalSheets } from '@/components/windows/TechnicalSheets';
import { Paint } from '@/components/windows/Paint';
import { DolphinEasterEgg } from '@/components/windows/DolphinEasterEgg';
import { CatEasterEgg } from '@/components/os/CatEasterEgg';
import { StreamingProduction } from '@/components/windows/StreamingProduction';

const queryClient = new QueryClient();

const SCREENSAVER_DELAY = 2.5 * 60 * 1000;

// ── Icon definitions & initial grid positions ─────────────────────────────
const CELL_W  = 82;  // px per column (icon 72px + 10px gap)
const CELL_H  = 86;  // px per row    (icon 40px + label ~32px + gap ~14px)
const START_X = 8;
const DESKTOP_TOP    = 22; // menu bar height
const DESKTOP_BOTTOM = 28; // taskbar height

const ICON_DEFS: { id: string; icon: Parameters<typeof DesktopIcon>[0]['icon']; labelKey: string; windowId?: string }[] = [
  { id: 'icon-about',   icon: 'person',    labelKey: 'aboutMe',           windowId: 'about' },
  { id: 'icon-coll',    icon: 'hanger',    labelKey: 'collections',       windowId: 'collections' },
  { id: 'icon-garm',    icon: 'dress',     labelKey: 'garments',          windowId: 'garments' },
  { id: 'icon-mat',     icon: 'flask',     labelKey: 'materialLab',       windowId: 'materiallab' },
  { id: 'icon-ed',      icon: 'magazine',  labelKey: 'editorial',         windowId: 'editorial' },
  { id: 'icon-mood',    icon: 'moodboard', labelKey: 'moodboards',        windowId: 'moodboards' },
  { id: 'icon-cv',      icon: 'cv',        labelKey: 'cv',                windowId: 'cv' },
  { id: 'icon-contact', icon: 'envelope',  labelKey: 'contact',           windowId: 'contact' },
  { id: 'icon-trash',   icon: 'trash',     labelKey: 'recycleBin',        windowId: 'recyclebin' },

  { id: 'icon-games',   icon: 'gamepad',   labelKey: 'minesweeper',       windowId: 'games' },
  { id: 'icon-trans',   icon: 'globe',     labelKey: 'translationHub',    windowId: 'translationhub' },
  { id: 'icon-fp',      icon: 'scissors',  labelKey: 'fashionProduction', windowId: 'fashionproduction' },
  { id: 'icon-music',   icon: 'music',     labelKey: 'music',             windowId: 'music' },
  { id: 'icon-ts',     icon: 'folder',    labelKey: 'technicalSheets',   windowId: 'technicalsheets' },
  { id: 'icon-paint',  icon: 'palette',   labelKey: 'paint',             windowId: 'paint' },
  { id: 'icon-dolphin',    icon: 'dolphin', labelKey: 'dolphin',              windowId: 'dolphin' },
  { id: 'icon-streaming', icon: 'camera',  labelKey: 'streamingProduction',  windowId: 'streamingproduction' },
];

/** Compute a tightly-packed grid that fits every icon inside the usable desktop
 *  area for the current viewport.  Icons fill column-first, wrapping into a new
 *  column once the column would exceed the bottom of the desktop.
 *  The Recycle Bin (icon-trash) is always pinned to the bottom-right corner. */
function computeIconPositions(): Record<string, { x: number; y: number }> {
  const usableH   = window.innerHeight - DESKTOP_TOP - DESKTOP_BOTTOM;
  const perCol    = Math.max(1, Math.floor(usableH / CELL_H));
  const positions: Record<string, { x: number; y: number }> = {};

  // Grid icons — exclude the Recycle Bin
  const gridIcons = ICON_DEFS.filter(d => d.id !== 'icon-trash');
  gridIcons.forEach((def, i) => {
    const col = Math.floor(i / perCol);
    const row = i % perCol;
    positions[def.id] = {
      x: START_X + col * CELL_W,
      y: DESKTOP_TOP + row * CELL_H,
    };
  });

  // Recycle Bin pinned to bottom-right corner
  const ICON_W = 72;
  positions['icon-trash'] = {
    x: window.innerWidth - ICON_W - 10,
    y: window.innerHeight - DESKTOP_BOTTOM - CELL_H + 4,
  };

  return positions;
}

// ── Main OS content ───────────────────────────────────────────────────────
function OSContent() {
  const [isLoading, setIsLoading] = useState(true);
  const [isStartMenuOpen, setIsStartMenuOpen] = useState(false);
  const [iconPositions, setIconPositions] = useState<Record<string, { x: number; y: number }>>(computeIconPositions);
  const [screensaverType, setScreensaverType] = useState<ScreensaverType>('bubbles');
  const [screensaverActive, setScreensaverActive] = useState(false);
  const [showScreensaverSettings, setShowScreensaverSettings] = useState(false);
  const [eggActive, setEggActive] = useState(false);
  const { windows, openWindow } = useWindows();
  const { t } = useLanguage();
  const { playSound } = useSounds();

  const hasPlayedStartup = useRef(false);
  const myPicturesOpened = useRef(false);
  const cdPlayerOpened   = useRef(false);

  const handleLoadComplete = useCallback(() => {
    setIsLoading(false);
    if (!hasPlayedStartup.current) {
      hasPlayedStartup.current = true;
      setTimeout(() => playSound('startup'), 300);
    }
  }, [playSound]);

  // Reflow desktop icons whenever the viewport is resized
  useEffect(() => {
    const onResize = () => setIconPositions(computeIconPositions());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Reset all icon positions to the computed grid whenever the icon count
  // changes (e.g. a new icon is added via hot-reload mid-session).
  useEffect(() => {
    setIconPositions(computeIconPositions());
  }, [ICON_DEFS.length]);

  // Open My Pictures once after desktop loads
  useEffect(() => {
    if (isLoading || myPicturesOpened.current) return;
    myPicturesOpened.current = true;

    const MENU_H = 22;
    const TASKBAR_H = 28;
    const usableH = window.innerHeight - MENU_H - TASKBAR_H;

    // Compute how many icon columns are on the desktop so windows don't overlap them
    const perCol = Math.max(1, Math.floor(usableH / CELL_H));
    const gridIconCount = ICON_DEFS.filter(d => d.id !== 'icon-trash').length;
    const numCols = Math.ceil(gridIconCount / perCol);
    const iconsRightEdge = START_X + numCols * CELL_W + 16; // 16px gap after last column

    const mpW = 320;
    const mpX = iconsRightEdge;
    const mpY = MENU_H + 20;

    openWindow({
      id: 'mypictures',
      title: t('myPictures'),
      component: <MyPictures />,
      defaultWidth: mpW,
      defaultHeight: 280,
      defaultX: mpX,
      defaultY: mpY,
    });

    // Open CD Player below My Pictures
    if (!cdPlayerOpened.current) {
      cdPlayerOpened.current = true;
      const cdY = mpY + 280 + 12;
      openWindow({
        id: 'cdplayer',
        title: 'CD Player',
        component: <CDPlayer onOpen={() => handleOpenWindow('music')} />,
        defaultWidth: mpW,
        defaultHeight: 175,
        defaultX: mpX,
        defaultY: cdY,
      });
    }
  }, [isLoading, openWindow, t]);

  // Screensaver inactivity timer
  const lastActivityRef = useRef(Date.now());
  const screensaverTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const resetActivity = useCallback(() => {
    lastActivityRef.current = Date.now();
    if (screensaverActive) setScreensaverActive(false);
  }, [screensaverActive]);

  useEffect(() => {
    if (isLoading || screensaverType === 'off') return;
    screensaverTimerRef.current = setInterval(() => {
      if (Date.now() - lastActivityRef.current >= SCREENSAVER_DELAY) {
        setScreensaverActive(true);
      }
    }, 5000);
    return () => { if (screensaverTimerRef.current) clearInterval(screensaverTimerRef.current); };
  }, [isLoading, screensaverType]);

  const handleOpenWindow = (windowId: string) => {
    const windowConfigs: Record<string, { titleKey: string; component: React.ReactElement; width?: number; height?: number }> = {
      'about':             { titleKey: 'aboutMe',           component: <AboutMe onOpenWindow={handleOpenWindow} />,           width: 900,  height: 650 },
      'collections':       { titleKey: 'collections',       component: <Collections />,       width: 900,  height: 650 },
      'garments':          { titleKey: 'garments',          component: <Garments />,          width: 900,  height: 650 },
      'materiallab':       { titleKey: 'materialLab',       component: <MaterialLab />,       width: 900,  height: 650 },
      'editorial':         { titleKey: 'editorial',         component: <Editorial />,         width: 900,  height: 650 },
      'moodboards':        { titleKey: 'moodboards',        component: <Moodboards />,        width: 900,  height: 650 },
      'cv':                { titleKey: 'cv',                component: <CV />,                width: 900,  height: 650 },
      'contact':           { titleKey: 'contact',           component: <Contact />,           width: 900,  height: 650 },
      'recyclebin':        { titleKey: 'unfinishedIdeas',   component: <RecycleBin />,        width: 600,  height: 450 },
      'music':             { titleKey: 'music',             component: <MusicPage />,         width: 560,  height: 560 },
      'technicalsheets':   { titleKey: 'technicalSheets',  component: <TechnicalSheets />,   width: 900,  height: 650 },
      'messenger':         { titleKey: 'messenger',         component: <Messenger />,         width: 380,  height: 480 },

      'games':             { titleKey: 'minesweeper',       component: <Games />,             width: 340,  height: 420 },
      'translationhub':    { titleKey: 'translationHub',    component: <TranslationHub />,    width: 900,  height: 650 },
      'fashionproduction':    { titleKey: 'fashionProduction',    component: <FashionProduction />,    width: 900, height: 650 },
      'streamingproduction':  { titleKey: 'streamingProduction',  component: <StreamingProduction />,  width: 900, height: 650 },
      'paint':             { titleKey: 'paint',             component: <Paint />,             width: 640,  height: 520 },
    };

    // Dolphin easter egg — never opens a normal window; activates the sequence instead.
    if (windowId === 'dolphin') {
      if (!eggActive) setEggActive(true);
      return;
    }

    const config = windowConfigs[windowId];
    if (config) {
      openWindow({
        id: windowId,
        title: t(config.titleKey as any),
        component: config.component,
        defaultWidth: config.width,
        defaultHeight: config.height,
      });
    }
  };

  const handleIconPositionChange = (iconId: string, x: number, y: number) => {
    setIconPositions(prev => ({ ...prev, [iconId]: { x, y } }));
  };

  if (isLoading) {
    return (
      <AnimatePresence>
        <LoadingScreen onComplete={handleLoadComplete} />
      </AnimatePresence>
    );
  }

  return (
    <div
      onMouseMove={resetActivity}
      onMouseDown={resetActivity}
      onKeyDown={resetActivity}
      onTouchStart={resetActivity}
      style={{ position: 'fixed', inset: 0 }}
    >
      <DesktopMenuBar onScreensaverSettings={() => setShowScreensaverSettings(true)} />

      <Desktop>
        {/* Draggable desktop icons */}
        {ICON_DEFS.map(def => {
          const pos = iconPositions[def.id] ?? { x: 8, y: 28 };
          return (
            <DesktopIcon
              key={def.id}
              icon={def.icon}
              label={t(def.labelKey as any)}
              x={pos.x}
              y={pos.y}
              chaosId={def.id}
              onPositionChange={(nx, ny) => handleIconPositionChange(def.id, nx, ny)}
              onClick={() => def.windowId && handleOpenWindow(def.windowId)}
            />
          );
        })}

        {/* Windows — sorted by zIndex so DOM order always agrees with CSS
             stacking order; the highest-zIndex window is both last in the
             DOM and has the largest z-index value. */}
        <AnimatePresence>
          {[...windows]
            .sort((a, b) => a.zIndex - b.zIndex)
            .map((win) =>
              !win.isMinimized && (
                <Window
                  key={win.id}
                  id={win.id}
                  title={win.title}
                  x={win.x}
                  y={win.y}
                  width={win.width}
                  height={win.height}
                  zIndex={win.zIndex}
                  isMaximized={win.isMaximized}
                  isFlashing={win.isFlashing}
                >
                  {win.component}
                </Window>
              )
            )}
        </AnimatePresence>
      </Desktop>

      <Taskbar
        onStartClick={() => setIsStartMenuOpen(o => !o)}
        onMusicClick={() => handleOpenWindow('music')}
        onMessengerClick={() => handleOpenWindow('messenger')}
      />

      <StartMenu
        isOpen={isStartMenuOpen}
        onClose={() => setIsStartMenuOpen(false)}
        onItemClick={(item) => handleOpenWindow(item)}
      />

      {screensaverActive && screensaverType !== 'off' && (
        <Screensaver type={screensaverType} onDismiss={() => { setScreensaverActive(false); resetActivity(); }} />
      )}

      {showScreensaverSettings && (
        <ScreensaverSettings
          current={screensaverType}
          onChange={setScreensaverType}
          onClose={() => setShowScreensaverSettings(false)}
        />
      )}

      {/* Nyan cat startup Easter egg */}
      <CatEasterEgg show={!isLoading} />

      {/* Dolphin easter egg — full sequence: warning → chaos → final */}
      {eggActive && (
        <DolphinEasterEgg
          iconIds={ICON_DEFS.map(d => d.id)}
          onDone={() => setEggActive(false)}
        />
      )}
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <LanguageProvider>
          <SoundProvider>
            <MusicProvider>
              <WindowProvider>
                <OSContent />
              </WindowProvider>
            </MusicProvider>
          </SoundProvider>
        </LanguageProvider>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
