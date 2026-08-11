import { useState, useEffect, useRef } from 'react';
import { useLanguage } from '@/context/LanguageContext';

const F = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";

// ─── MINESWEEPER ────────────────────────────────────────────────────────────
const ROWS = 9, COLS = 9, MINES = 10;
type Cell = { isMine: boolean; isRevealed: boolean; isFlagged: boolean; count: number };
type Grid = Cell[][];
type Status = 'idle' | 'playing' | 'won' | 'lost';

function createGrid(): Grid {
  const g: Grid = Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, () => ({ isMine: false, isRevealed: false, isFlagged: false, count: 0 }))
  );
  let placed = 0;
  while (placed < MINES) {
    const r = Math.floor(Math.random() * ROWS);
    const c = Math.floor(Math.random() * COLS);
    if (!g[r][c].isMine) { g[r][c].isMine = true; placed++; }
  }
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      if (g[r][c].isMine) continue;
      let n = 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && g[nr][nc].isMine) n++;
      }
      g[r][c].count = n;
    }
  return g;
}

// Iterative BFS flood-fill — fixes the recursive bug in the old version
function revealFrom(grid: Grid, startR: number, startC: number): Grid {
  const ng: Grid = grid.map(row => row.map(cell => ({ ...cell })));
  const queue: [number, number][] = [[startR, startC]];
  const visited = new Set<string>();
  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    const key = `${r},${c}`;
    if (visited.has(key)) continue;
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) continue;
    if (ng[r][c].isRevealed || ng[r][c].isFlagged || ng[r][c].isMine) continue;
    visited.add(key);
    ng[r][c].isRevealed = true;
    if (ng[r][c].count === 0) {
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++)
          if (dr !== 0 || dc !== 0) queue.push([r + dr, c + dc]);
    }
  }
  return ng;
}

const NUM_COLORS: Record<number, string> = {
  1: '#1A6CD8', 2: '#1A8040', 3: '#D82020', 4: '#18185C',
  5: '#7C1A1A', 6: '#1A8080', 7: '#2A1A3A', 8: '#808080',
};

// Classic LCD-style 7-segment-ish display
function LcdDisplay({ value, digits = 3 }: { value: number; digits?: number }) {
  const s = String(Math.max(0, Math.min(value, 10 ** digits - 1))).padStart(digits, '0');
  return (
    <div style={{
      background: '#200008', border: '2px inset #7A5A9A',
      padding: '1px 4px', minWidth: `${digits * 13 + 8}px`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      borderTop: '2px solid #7A5A9A', borderLeft: '2px solid #7A5A9A',
      borderRight: '2px solid #FFF', borderBottom: '2px solid #FFF',
    }}>
      <span style={{
        fontFamily: "'Courier New', monospace", fontSize: '18px', fontWeight: 'bold',
        color: '#FF3060', letterSpacing: '2px', lineHeight: 1, padding: '1px 0',
      }}>
        {s}
      </span>
    </div>
  );
}

function FaceButton({ status, isMouseDown, onClick }: {
  status: Status; isMouseDown: boolean; onClick: () => void;
}) {
  const face = status === 'won' ? '😎' : status === 'lost' ? '😵' : isMouseDown ? '😮' : '🙂';
  return (
    <button
      onClick={onClick}
      style={{
        width: '28px', height: '26px', fontSize: '16px',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: 'default', padding: 0,
        borderTop: '2px solid #FFFFFF', borderLeft: '2px solid #FFFFFF',
        borderRight: '2px solid #7A5A9A', borderBottom: '2px solid #7A5A9A',
        backgroundColor: '#E8D0F8',
        boxShadow: 'inset -1px -1px 0 #5A3A7A, inset 1px 1px 0 #F4E4FC',
      }}
    >
      {face}
    </button>
  );
}

export function Games() {
  const { t } = useLanguage();
  const [grid, setGrid] = useState<Grid>(createGrid);
  const [status, setStatus] = useState<Status>('idle');
  const [flagCount, setFlagCount] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [isMouseDown, setIsMouseDown] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Timer
  useEffect(() => {
    if (status === 'playing') {
      timerRef.current = setInterval(() => setSeconds(s => Math.min(s + 1, 999)), 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [status]);

  const reset = () => {
    setGrid(createGrid());
    setStatus('idle');
    setFlagCount(0);
    setSeconds(0);
  };

  const handleCellClick = (r: number, c: number) => {
    if (status === 'won' || status === 'lost') return;
    const cell = grid[r][c];
    if (cell.isRevealed || cell.isFlagged) return;

    if (status === 'idle') setStatus('playing');

    if (cell.isMine) {
      // Reveal all mines
      const ng = grid.map(row => row.map(c2 => ({ ...c2, isRevealed: c2.isMine ? true : c2.isRevealed })));
      setGrid(ng);
      setStatus('lost');
      return;
    }

    const ng = revealFrom(grid, r, c);
    setGrid(ng);
    const remaining = ng.flat().filter(c2 => !c2.isRevealed && !c2.isMine).length;
    if (remaining === 0) setStatus('won');
  };

  const handleRightClick = (e: React.MouseEvent, r: number, c: number) => {
    e.preventDefault();
    if (status === 'won' || status === 'lost') return;
    const cell = grid[r][c];
    if (cell.isRevealed) return;
    if (status === 'idle') setStatus('playing');
    const ng = grid.map(row => row.map(c2 => ({ ...c2 })));
    ng[r][c].isFlagged = !ng[r][c].isFlagged;
    setGrid(ng);
    setFlagCount(prev => ng[r][c].isFlagged ? prev + 1 : prev - 1);
  };

  const minesLeft = MINES - flagCount;

  return (
    <div
      style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        gap: '0', padding: '10px', fontFamily: F, userSelect: 'none',
        background: '#D8C0E8',
      }}
      onMouseDown={() => setIsMouseDown(true)}
      onMouseUp={() => setIsMouseDown(false)}
    >
      {/* Win98 info panel */}
      <div style={{
        width: '100%', maxWidth: '260px',
        background: '#D8C0E8',
        borderTop: '3px solid #7A5A9A', borderLeft: '3px solid #7A5A9A',
        borderRight: '3px solid #FFFFFF', borderBottom: '3px solid #FFFFFF',
        padding: '6px 8px',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        marginBottom: '6px',
      }}>
        <LcdDisplay value={minesLeft} digits={3} />
        <FaceButton status={status} isMouseDown={isMouseDown && status === 'playing'} onClick={reset} />
        <LcdDisplay value={seconds} digits={3} />
      </div>

      {/* Grid */}
      <div style={{
        borderTop: '3px solid #7A5A9A', borderLeft: '3px solid #7A5A9A',
        borderRight: '3px solid #FFFFFF', borderBottom: '3px solid #FFFFFF',
        display: 'inline-block',
        background: '#C8B0D8',
      }}>
        {grid.map((row, r) => (
          <div key={r} style={{ display: 'flex' }}>
            {row.map((cell, c) => {
              const isRevealed = cell.isRevealed;
              const isBadMine = isRevealed && cell.isMine && status === 'lost';
              return (
                <div
                  key={c}
                  onClick={() => handleCellClick(r, c)}
                  onContextMenu={e => handleRightClick(e, r, c)}
                  style={{
                    width: '26px', height: '26px',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    backgroundColor: isBadMine ? '#D82020' : isRevealed ? '#C8B0D8' : '#E8D0F8',
                    fontSize: '13px', fontWeight: 'bold', cursor: 'default',
                    fontFamily: "'Courier New', monospace",
                    borderTop: isRevealed ? '1px solid #9070A8' : '2px solid #FFFFFF',
                    borderLeft: isRevealed ? '1px solid #9070A8' : '2px solid #FFFFFF',
                    borderRight: isRevealed ? '1px solid #9070A8' : '2px solid #7A5A9A',
                    borderBottom: isRevealed ? '1px solid #9070A8' : '2px solid #7A5A9A',
                    color: cell.isMine && isRevealed ? '#2A1A3A' : NUM_COLORS[cell.count] ?? 'transparent',
                  }}
                >
                  {cell.isFlagged && !isRevealed ? '🚩'
                    : isRevealed && cell.isMine ? '💣'
                    : isRevealed && cell.count > 0 ? cell.count
                    : ''}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* Status + New Game */}
      <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
        {(status === 'won' || status === 'lost') && (
          <div style={{
            fontSize: '12px', fontWeight: 'bold',
            color: status === 'won' ? '#1A8040' : '#C02020',
            fontFamily: F,
          }}>
            {status === 'won' ? t('youWin') : t('gameOver')}
          </div>
        )}
        <button
          onClick={reset}
          style={{
            fontFamily: F, fontSize: '11px', padding: '3px 20px',
            backgroundColor: '#E8D0F8',
            borderTop: '2px solid #FFF', borderLeft: '2px solid #FFF',
            borderRight: '2px solid #7A5A9A', borderBottom: '2px solid #7A5A9A',
            cursor: 'default',
          }}
        >
          {t('newGame')}
        </button>
        <div style={{ fontSize: '10px', color: '#5A3A7A', fontFamily: F }}>
          {t('mines')}: {MINES} · {t('flags')}: {flagCount}
        </div>
      </div>
    </div>
  );
}
