import { useState, useEffect } from "react";
import { useWindows } from "@/context/WindowContext";
import { useMusic } from "@/context/MusicContext";
import { useLanguage } from "@/context/LanguageContext";
import { useSounds } from "@/context/SoundContext";

interface TaskbarProps {
  onStartClick: () => void;
  onMusicClick: () => void;
  onMessengerClick: () => void;
}

const F = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";

import { TinyWindowIcon } from "@/components/os/DesktopIcon";

function MsnTrayIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      style={{ imageRendering: "pixelated", display: "block" }}
    >
      <ellipse cx="10" cy="5" rx="3" ry="3" fill="#C8A0E0" />
      <path d="M5,15 Q6,10 10,10 Q14,10 15,15 Z" fill="#B090CC" />
      <ellipse cx="7" cy="6" rx="3" ry="3" fill="#F0A0C0" />
      <path d="M2,16 Q3,11 7,11 Q11,11 12,16 Z" fill="#E090B4" />
    </svg>
  );
}

function VolumeIcon({ muted }: { muted: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      style={{ imageRendering: "pixelated", display: "block" }}
    >
      <rect
        x="1"
        y="4"
        width="4"
        height="6"
        fill={muted ? "#C0A0C8" : "#8060A8"}
      />
      <polygon
        points="5,4 10,1 10,13 5,10"
        fill={muted ? "#C0A0C8" : "#8060A8"}
      />
      {muted ? (
        <>
          <line
            x1="11"
            y1="4"
            x2="13"
            y2="6"
            stroke="#C02020"
            strokeWidth="1.5"
          />
          <line
            x1="13"
            y1="4"
            x2="11"
            y2="6"
            stroke="#C02020"
            strokeWidth="1.5"
          />
        </>
      ) : (
        <path
          d="M11,4 Q13,7 11,10"
          stroke="#8060A8"
          strokeWidth="1.5"
          fill="none"
        />
      )}
    </svg>
  );
}

function MusicNoteIcon({ active }: { active: boolean }) {
  const c = active ? "#C060A0" : "#9060A8";
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      style={{ imageRendering: "pixelated", display: "block" }}
    >
      <rect x="4" y="1" width="6" height="1" fill={c} />
      <rect x="4" y="2" width="1" height="5" fill={c} />
      <rect x="9" y="2" width="1" height="3" fill={c} />
      <ellipse cx="3.5" cy="8.5" rx="2" ry="1.5" fill={c} />
      <ellipse cx="8.5" cy="6.5" rx="2" ry="1.5" fill={c} />
    </svg>
  );
}

function LangFlag({ lang }: { lang: string }) {
  if (lang === "en")
    return (
      <svg
        width="16"
        height="11"
        viewBox="0 0 16 11"
        style={{ imageRendering: "pixelated", display: "block" }}
      >
        <rect width="16" height="11" fill="#012169" />
        <line x1="0" y1="0" x2="16" y2="11" stroke="white" strokeWidth="2.5" />
        <line x1="16" y1="0" x2="0" y2="11" stroke="white" strokeWidth="2.5" />
        <line
          x1="0"
          y1="0"
          x2="16"
          y2="11"
          stroke="#C8102E"
          strokeWidth="1.5"
        />
        <line
          x1="16"
          y1="0"
          x2="0"
          y2="11"
          stroke="#C8102E"
          strokeWidth="1.5"
        />
        <rect x="6" y="0" width="4" height="11" fill="white" />
        <rect x="0" y="3.5" width="16" height="4" fill="white" />
        <rect x="7" y="0" width="2" height="11" fill="#C8102E" />
        <rect x="0" y="4.5" width="16" height="2" fill="#C8102E" />
      </svg>
    );
  return (
    <svg
      width="16"
      height="11"
      viewBox="0 0 16 11"
      style={{ imageRendering: "pixelated", display: "block" }}
    >
      <rect width="16" height="3.67" fill="#AA151B" />
      <rect y="3.67" width="16" height="3.66" fill="#F1BF00" />
      <rect y="7.33" width="16" height="3.67" fill="#AA151B" />
    </svg>
  );
}

// Maps window IDs to their custom desktop icon PNGs (used at 16px in taskbar)
const WINDOW_ICON_PATHS: Record<string, string> = {
  about:             '/icons/about-icon.png',
  collections:       '/icons/collections-icon.png',
  garments:          '/icons/garments-icon.png',
  materiallab:       '/icons/materiallab-icon.png',
  editorial:         '/icons/editorial-camera.png',
  sketchbook:        '/icons/sketchbook-icon.png',
  moodboards:        '/icons/moodboards-icon.png',
  cv:                '/icons/cv-icon.png',
  contact:           '/icons/contact-icon.png',
  recyclebin:        '/icons/recyclebin-icon.png',
  paint:             '/icons/paint-icon.png',
  games:             '/icons/minesweeper-icon.png',
  translationhub:    '/icons/translationhub-icon.png',
  fashionproduction: '/icons/fashionproduction-icon.png',
  music:             '/icons/mediaplayer-icon.png',
};

// Per-window taskbar button: custom PNG icon + title, Win98 active/pressed state
function TaskbarWindowBtn({
  win,
  isActive,
  onClick,
}: {
  win: { id: string; title: string; isMinimized: boolean };
  isActive: boolean;
  onClick: () => void;
}) {
  const depressed = isActive;
  const iconSrc = WINDOW_ICON_PATHS[win.id];
  return (
    <button
      onClick={onClick}
      data-testid={`taskbar-window-${win.id}`}
      title={win.title}
      style={{
        height: "22px",
        minWidth: "70px",
        maxWidth: "120px",
        padding: "0 5px",
        overflow: "hidden",
        fontFamily: F,
        fontSize: "11px",
        color: "var(--os-text)",
        cursor: "default",
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        gap: "4px",
        backgroundColor: depressed ? "var(--os-win-btn-active)" : "var(--os-win-btn-bg)",
        borderTop: depressed ? "2px solid var(--os-win-btn-border-dark)" : "2px solid var(--os-bevel-light)",
        borderLeft: depressed ? "2px solid var(--os-win-btn-border-dark)" : "2px solid var(--os-bevel-light)",
        borderRight: depressed ? "2px solid var(--os-bevel-light)" : "2px solid var(--os-bevel-dark)",
        borderBottom: depressed ? "2px solid var(--os-bevel-light)" : "2px solid var(--os-bevel-dark)",
      }}
    >
      {iconSrc ? (
        <img
          src={iconSrc}
          width="16"
          height="16"
          style={{ objectFit: "contain", imageRendering: "pixelated", flexShrink: 0, display: "block" }}
        />
      ) : (
        <TinyWindowIcon id={win.id} />
      )}
      <span style={{
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        flex: 1,
        textAlign: "left",
        fontWeight: depressed ? "bold" : "normal",
      }}>
        {win.title}
      </span>
    </button>
  );
}

const trayBtn: React.CSSProperties = {
  background: "transparent",
  border: "none",
  padding: "0 4px",
  cursor: "default",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  height: "100%",
};

export function Taskbar({
  onStartClick,
  onMusicClick,
  onMessengerClick,
}: TaskbarProps) {
  const { windows, focusWindow } = useWindows();
  const { isPlaying, currentTrack, play, pause, next, prev } = useMusic();
  const { lang, toggleLang, t } = useLanguage();
  const { isMuted, toggleMute, playSound } = useSounds();
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const iv = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(iv);
  }, []);

  return (
    <div
      style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        height: "28px",
        backgroundColor: "var(--os-taskbar-bg)",
        borderTop: "2px solid var(--os-bevel-light)",
        boxShadow: "inset 0 1px 0 var(--os-win-btn-active)",
        display: "flex",
        alignItems: "center",
        gap: "2px",
        padding: "0 2px",
        zIndex: 9999,
        fontFamily: F,
        fontSize: "11px",
      }}
    >
      {/* Start */}
      <button
        onClick={() => {
          playSound("click");
          onStartClick();
        }}
        data-testid="button-start"
        style={{
          height: "22px",
          padding: "0 8px",
          background: "linear-gradient(90deg, var(--os-titlebar-start) 0%, var(--os-titlebar-mid1) 30%, var(--os-titlebar-mid2) 65%, var(--os-titlebar-end) 100%)",
          color: "var(--os-text-title)",
          fontWeight: "bold",
          borderTop: "2px solid var(--os-bevel-light)",
          borderLeft: "2px solid var(--os-bevel-light)",
          borderRight: "2px solid var(--os-start-btn-border-dark)",
          borderBottom: "2px solid var(--os-start-btn-border-dark)",
          boxShadow: "inset -1px -1px 0 var(--os-start-btn-inner-dark), inset 1px 1px 0 var(--os-start-btn-inner-light)",
          cursor: "default",
          display: "flex",
          alignItems: "center",
          gap: "4px",
          fontFamily: F,
          fontSize: "11px",
          flexShrink: 0,
          textShadow: "1px 1px 0 rgba(0,0,0,0.4)",
        }}
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 14 14"
          style={{ imageRendering: "pixelated", flexShrink: 0 }}
        >
          <rect x="1" y="1" width="5" height="5" fill="#D48020" />
          <rect x="8" y="1" width="5" height="5" fill="#388030" />
          <rect x="1" y="8" width="5" height="5" fill="#7060D0" />
          <rect x="8" y="8" width="5" height="5" fill="#C0A020" />
          <rect x="6" y="0" width="2" height="14" fill="#1A1A1A" />
          <rect x="0" y="6" width="14" height="2" fill="#1A1A1A" />
        </svg>
        {t("start")}
      </button>

      <div
        style={{
          width: "1px",
          height: "18px",
          background: "var(--os-separator)",
          flexShrink: 0,
        }}
      />

      {/* Open window buttons — icon + title, Win98 active state */}
      <div
        style={{
          flex: 1,
          display: "flex",
          gap: "2px",
          overflow: "hidden",
          minWidth: 0,
        }}
      >
        {(() => {
          const activeId = windows
            .filter(w => !w.isMinimized)
            .sort((a, b) => b.zIndex - a.zIndex)[0]?.id;
          return windows.map((win) => (
            <TaskbarWindowBtn
              key={win.id}
              win={win}
              isActive={win.isMinimized || win.id === activeId}
              onClick={() => focusWindow(win.id)}
            />
          ));
        })()}
      </div>

      {/* Music controls */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "1px",
          padding: "0 3px",
          height: "22px",
          borderLeft: "1px solid var(--os-separator)",
          borderRight: "1px solid var(--os-separator)",
          flexShrink: 0,
        }}
      >
        <button onClick={prev} style={trayBtn} title={lang === 'es' ? 'Anterior' : 'Previous'}>
          <svg width="9" height="9" viewBox="0 0 9 9">
            <polygon points="8,0 8,9 4,4.5" fill="#7050A8" />
            <rect x="0" y="0" width="2" height="9" fill="#7050A8" />
          </svg>
        </button>
        <button onClick={isPlaying ? pause : play} style={trayBtn}>
          {isPlaying ? (
            <svg width="9" height="9" viewBox="0 0 9 9">
              <rect x="0" y="0" width="3" height="9" fill="#C060A0" />
              <rect x="6" y="0" width="3" height="9" fill="#C060A0" />
            </svg>
          ) : (
            <svg width="9" height="9" viewBox="0 0 9 9">
              <polygon points="0,0 9,4.5 0,9" fill="#7050A8" />
            </svg>
          )}
        </button>
        <button onClick={next} style={trayBtn} title={lang === 'es' ? 'Siguiente' : 'Next'}>
          <svg width="9" height="9" viewBox="0 0 9 9">
            <polygon points="1,0 1,9 5,4.5" fill="#7050A8" />
            <rect x="7" y="0" width="2" height="9" fill="#7050A8" />
          </svg>
        </button>
        <button
          onClick={onMusicClick}
          style={{
            ...trayBtn,
            gap: "3px",
            maxWidth: "100px",
            overflow: "hidden",
            padding: "0 3px",
          }}
        >
          <MusicNoteIcon active={isPlaying} />
          <span
            style={{
              fontSize: "10px",
              color: isPlaying ? "#A040C0" : "#7060A0",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              maxWidth: "78px",
            }}
          >
            {currentTrack?.title ?? t("music")}
          </span>
        </button>
      </div>

      {/* System tray */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          padding: "0 3px",
          height: "22px",
          flexShrink: 0,
          backgroundColor: "var(--os-tray-bg)",
          borderTop: "2px solid var(--os-win-btn-border-dark)",
          borderLeft: "2px solid var(--os-win-btn-border-dark)",
          borderRight: "2px solid var(--os-bevel-light)",
          borderBottom: "2px solid var(--os-bevel-light)",
          boxShadow: "inset 1px 1px 0 var(--os-bevel-shadow), inset -1px -1px 0 var(--os-win-btn-active)",
          gap: "0",
        }}
      >
        {/* Language */}
        <button
          onClick={toggleLang}
          style={{ ...trayBtn, gap: "3px", padding: "0 5px" }}
          title={lang === "en" ? "Switch to Español" : "Switch to English"}
        >
          <LangFlag lang={lang} />
          <span
            style={{ fontSize: "10px", color: "#5040A0", fontWeight: "bold" }}
          >
            {lang.toUpperCase()}
          </span>
        </button>
        <div style={{ width: "1px", height: "14px", background: "var(--os-separator)" }} />
        {/* Messenger */}
        <button
          onClick={onMessengerClick}
          style={trayBtn}
          title={t("messenger")}
        >
          <MsnTrayIcon />
        </button>
        <div style={{ width: "1px", height: "14px", background: "var(--os-separator)" }} />
        {/* Volume / Mute */}
        <button
          onClick={toggleMute}
          style={trayBtn}
          title={isMuted ? t("unmute") : t("mute")}
        >
          <VolumeIcon muted={isMuted} />
        </button>
        <div
          style={{
            width: "1px",
            height: "14px",
            background: "var(--os-separator)",
            margin: "0 2px",
          }}
        />
        {/* Clock */}
        <span
          style={{
            fontSize: "11px",
            fontFamily: F,
            color: "#2A1A3A",
            letterSpacing: "0.02em",
            whiteSpace: "nowrap",
            paddingLeft: "2px",
          }}
        >
          {time.toLocaleTimeString("en-US", {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </span>
      </div>
    </div>
  );
}
