import { createContext, useContext, useState, useCallback, useRef, ReactNode } from 'react';

export interface WindowConfig {
  id: string;
  title: string;
  component: ReactNode;
  defaultWidth?: number;
  defaultHeight?: number;
  defaultX?: number;
  defaultY?: number;
  icon?: string;
}

export interface WindowState extends WindowConfig {
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  isMinimized: boolean;
  isMaximized: boolean;
  isFlashing: boolean;
}

interface WindowContextType {
  windows: WindowState[];
  openWindow: (config: WindowConfig) => void;
  closeWindow: (id: string) => void;
  minimizeWindow: (id: string) => void;
  maximizeWindow: (id: string) => void;
  focusWindow: (id: string) => void;
  updateWindowPosition: (id: string, x: number, y: number) => void;
  updateWindowSize: (id: string, width: number, height: number) => void;
}

const WindowContext = createContext<WindowContextType | undefined>(undefined);

export function WindowProvider({ children }: { children: ReactNode }) {
  const [windows, setWindows] = useState<WindowState[]>([]);

  // useRef for the z-index counter: always synchronous, never stale across
  // re-renders, and never triggers its own re-render cycle.  Calling setState
  // inside another setState's updater (the old pattern) is an anti-pattern
  // that React 18 concurrent mode can process in unexpected order.
  const maxZRef = useRef(100);

  // ── focusWindow ──────────────────────────────────────────────────────────
  const focusWindow = useCallback((id: string) => {
    const newZ = ++maxZRef.current;
    setWindows(ws => {
      if (!ws.some(w => w.id === id)) return ws;
      return ws.map(w =>
        w.id === id ? { ...w, zIndex: newZ, isMinimized: false } : w
      );
    });
  }, []);

  // ── openWindow ───────────────────────────────────────────────────────────
  // When the window already exists: bring to front + brief Win98 title-bar flash.
  // When new: create it at the top of the stack immediately.
  const openWindow = useCallback((config: WindowConfig) => {
    const newZ = ++maxZRef.current;

    setWindows(ws => {
      const exists = ws.some(w => w.id === config.id);

      if (exists) {
        return ws.map(w =>
          w.id === config.id
            ? { ...w, zIndex: newZ, isMinimized: false, isFlashing: true }
            : w
        );
      }

      // Compute position / size
      const MENU_H    = 22;
      const TASKBAR_H = 28;
      const usableW   = window.innerWidth;
      const usableH   = window.innerHeight - MENU_H - TASKBAR_H;

      const width  = Math.min(config.defaultWidth  ?? 680, Math.max(usableW - 8, 200));
      const height = Math.min(config.defaultHeight ?? 500, Math.max(usableH - 8, 120));

      const x = config.defaultX !== undefined
        ? Math.max(0, Math.min(config.defaultX, usableW - width))
        : Math.max(0, Math.round((usableW - width) / 2));
      const y = config.defaultY !== undefined
        ? Math.max(MENU_H, Math.min(config.defaultY, MENU_H + usableH - height))
        : Math.max(MENU_H, Math.round(MENU_H + (usableH - height) / 2));

      return [...ws, {
        ...config,
        x, y, width, height,
        zIndex: newZ,
        isMinimized: false,
        isMaximized: false,
        isFlashing:  false,
      }];
    });

    // Clear flash after animation completes (~500 ms) — outside the updater
    // so it is never a side-effect inside a pure state computation.
    setTimeout(() => {
      setWindows(ws =>
        ws.map(w => w.id === config.id ? { ...w, isFlashing: false } : w)
      );
    }, 520);
  }, []);

  const closeWindow = useCallback((id: string) => {
    setWindows(prev => prev.filter(w => w.id !== id));
  }, []);

  const minimizeWindow = useCallback((id: string) => {
    setWindows(prev => prev.map(w =>
      w.id === id ? { ...w, isMinimized: true } : w
    ));
  }, []);

  const maximizeWindow = useCallback((id: string) => {
    setWindows(prev => prev.map(w =>
      w.id === id ? { ...w, isMaximized: !w.isMaximized } : w
    ));
  }, []);

  const updateWindowPosition = useCallback((id: string, x: number, y: number) => {
    setWindows(prev => prev.map(w =>
      w.id === id ? { ...w, x, y } : w
    ));
  }, []);

  const updateWindowSize = useCallback((id: string, width: number, height: number) => {
    setWindows(prev => prev.map(w =>
      w.id === id ? { ...w, width, height } : w
    ));
  }, []);

  return (
    <WindowContext.Provider value={{
      windows,
      openWindow,
      closeWindow,
      minimizeWindow,
      maximizeWindow,
      focusWindow,
      updateWindowPosition,
      updateWindowSize,
    }}>
      {children}
    </WindowContext.Provider>
  );
}

export function useWindows() {
  const ctx = useContext(WindowContext);
  if (!ctx) throw new Error('useWindows must be used within a WindowProvider');
  return ctx;
}
