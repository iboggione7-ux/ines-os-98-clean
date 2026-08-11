import { useRef, useState, useEffect, useCallback } from 'react';
import { useLanguage } from '@/context/LanguageContext';

const F = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";

const PALETTE = [
  '#000000','#2A1A3A','#8B3A5A','#C06080',
  '#F4A0C4','#FFD0E8','#FFCCE0','#FAE0EA',
  '#C8A0E0','#9060B8','#6040A0','#D4B8F0',
  '#A8C8E8','#4080C0','#6090D0','#B8D8F8',
  '#A0E0C0','#60B870','#F0E080','#F4C040',
  '#F08040','#FFFFFF','#C0C0C0','#808080',
];

const SIZES = [2, 4, 8, 16];
type Tool = 'pencil' | 'brush' | 'eraser' | 'line' | 'fill';

export function Paint() {
  const { t } = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<Tool>('pencil');
  const [color, setColor] = useState('#F4A0C4');
  const [brushSize, setBrushSize] = useState(4);
  const isDrawing = useRef(false);
  const lastPos = useRef({ x: 0, y: 0 });
  const lineStart = useRef({ x: 0, y: 0 });
  const snapshotRef = useRef<ImageData | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const [canUndo, setCanUndo] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, []);

  const saveHistory = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    historyRef.current = [...historyRef.current.slice(-19), ctx.getImageData(0, 0, canvas.width, canvas.height)];
    setCanUndo(historyRef.current.length > 0);
  }, []);

  const undo = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || historyRef.current.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const prev = historyRef.current.pop()!;
    historyRef.current = [...historyRef.current];
    ctx.putImageData(prev, 0, 0);
    setCanUndo(historyRef.current.length > 0);
  }, []);

  const getPos = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  const floodFill = useCallback((sx: number, sy: number) => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    const id = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = id.data;
    const idx = (y: number, x: number) => (y * canvas.width + x) * 4;
    const ox = Math.floor(sx), oy = Math.floor(sy);
    const target = [d[idx(oy,ox)], d[idx(oy,ox)+1], d[idx(oy,ox)+2], d[idx(oy,ox)+3]];
    const fr = parseInt(color.slice(1,3),16), fg = parseInt(color.slice(3,5),16), fb = parseInt(color.slice(5,7),16);
    if (target[0]===fr && target[1]===fg && target[2]===fb) return;
    const matches = (x: number, y: number) => { const i=idx(y,x); return d[i]===target[0]&&d[i+1]===target[1]&&d[i+2]===target[2]&&d[i+3]===target[3]; };
    const stack = [[ox,oy]];
    while (stack.length) {
      const [cx,cy] = stack.pop()!;
      if (cx<0||cx>=canvas.width||cy<0||cy>=canvas.height) continue;
      if (!matches(cx,cy)) continue;
      const i=idx(cy,cx); d[i]=fr; d[i+1]=fg; d[i+2]=fb; d[i+3]=255;
      stack.push([cx+1,cy],[cx-1,cy],[cx,cy+1],[cx,cy-1]);
    }
    ctx.putImageData(id,0,0);
  }, [color]);

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pos = getPos(e);
    saveHistory();
    isDrawing.current = true;
    lastPos.current = pos;
    lineStart.current = pos;
    const canvas = canvasRef.current; const ctx = canvas?.getContext('2d');
    if (!ctx || !canvas) return;
    if (tool === 'fill') { floodFill(pos.x, pos.y); isDrawing.current = false; return; }
    if (tool === 'line') { snapshotRef.current = ctx.getImageData(0,0,canvas.width,canvas.height); return; }
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, (tool==='eraser'?brushSize*2:brushSize)/2, 0, Math.PI*2);
    ctx.fillStyle = tool==='eraser'?'#FFFFFF':color;
    ctx.fill();
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing.current) return;
    const pos = getPos(e);
    const ctx = canvasRef.current?.getContext('2d'); const canvas = canvasRef.current;
    if (!ctx || !canvas) return;
    if (tool === 'line') {
      if (snapshotRef.current) ctx.putImageData(snapshotRef.current,0,0);
      ctx.beginPath(); ctx.moveTo(lineStart.current.x,lineStart.current.y); ctx.lineTo(pos.x,pos.y);
      ctx.strokeStyle=color; ctx.lineWidth=brushSize; ctx.lineCap='round'; ctx.stroke(); return;
    }
    ctx.beginPath(); ctx.moveTo(lastPos.current.x,lastPos.current.y); ctx.lineTo(pos.x,pos.y);
    ctx.strokeStyle=tool==='eraser'?'#FFFFFF':color;
    ctx.lineWidth=tool==='eraser'?brushSize*2.5:brushSize;
    ctx.lineCap='round'; ctx.lineJoin='round'; ctx.stroke();
    lastPos.current = pos;
  };

  const handleMouseUp = () => { isDrawing.current=false; snapshotRef.current=null; };

  const clearCanvas = () => {
    const canvas = canvasRef.current; const ctx = canvas?.getContext('2d');
    if (!ctx||!canvas) return;
    saveHistory();
    ctx.fillStyle='#FFFFFF'; ctx.fillRect(0,0,canvas.width,canvas.height);
  };

  const newCanvas = () => {
    historyRef.current=[];
    setCanUndo(false);
    const canvas = canvasRef.current; const ctx = canvas?.getContext('2d');
    if (!ctx||!canvas) return;
    ctx.fillStyle='#FFFFFF'; ctx.fillRect(0,0,canvas.width,canvas.height);
  };

  const downloadCanvas = () => {
    const canvas = canvasRef.current; if (!canvas) return;
    const link = document.createElement('a');
    link.download='ines-os-98-drawing.png'; link.href=canvas.toDataURL('image/png'); link.click();
  };

  const btn = (active: boolean, small = false): React.CSSProperties => ({
    fontFamily: F, fontSize: '11px',
    padding: small ? '2px 5px' : '2px 7px',
    backgroundColor: active?'#C090C8':'#E8D0F8',
    color: active?'#FFF':'#1A1A1A',
    borderTop: active?'2px solid #7A5A9A':'2px solid #FFF',
    borderLeft: active?'2px solid #7A5A9A':'2px solid #FFF',
    borderRight: active?'2px solid #FFF':'2px solid #7A5A9A',
    borderBottom: active?'2px solid #FFF':'2px solid #7A5A9A',
    cursor:'default', marginBottom:'2px', whiteSpace:'nowrap',
  });

  return (
    <div style={{ display:'flex', flexDirection:'column', height:'100%', backgroundColor:'#C8B4D8', fontFamily:F, userSelect:'none' }}>
      {/* Toolbar */}
      <div style={{ display:'flex', alignItems:'center', gap:'4px', padding:'3px 6px', backgroundColor:'#D8C0E8', borderBottom:'1px solid #A880C8', flexShrink:0, flexWrap:'wrap' }}>
        <button onClick={newCanvas} style={btn(false)}>{t('paintNew')}</button>
        <button onClick={clearCanvas} style={btn(false)}>{t('paintClear')}</button>
        <button onClick={undo} disabled={!canUndo} style={{ ...btn(false), opacity:canUndo?1:0.4 }}>{t('paintUndo')}</button>
        <button onClick={downloadCanvas} style={btn(false)}>{t('paintSave')}</button>
        <div style={{width:'1px',height:'18px',background:'#A880C8',margin:'0 3px'}}/>
        <span style={{fontSize:'10px',color:'#5040A0'}}>{t('paintSize')}:</span>
        {SIZES.map(s=>(
          <button key={s} onClick={()=>setBrushSize(s)} style={{...btn(brushSize===s,true),width:'22px',display:'flex',alignItems:'center',justifyContent:'center',padding:'2px'}}>
            <div style={{width:Math.min(s,14),height:Math.min(s,14),borderRadius:'50%',backgroundColor:'#6040A0'}}/>
          </button>
        ))}
      </div>

      <div style={{ display:'flex', flex:1, overflow:'hidden' }}>
        {/* Tool panel */}
        <div style={{ width:'34px',flexShrink:0,backgroundColor:'#D8C0E8',borderRight:'1px solid #A880C8',padding:'4px 2px',display:'flex',flexDirection:'column',gap:'2px',alignItems:'center' }}>
          {[
            { id:'pencil' as Tool, title: t('paintPencil'), svg: <svg width="16" height="16" viewBox="0 0 16 16" style={{imageRendering:'pixelated'}}><rect x="7" y="0" width="2" height="2" fill="#E0B870"/><rect x="7" y="2" width="2" height="8" fill="#F0C880"/><polygon points="6,10 10,10 8,14" fill={color}/><rect x="7" y="14" width="2" height="2" fill="#888"/></svg> },
            { id:'brush' as Tool, title: t('paintBrush'), svg: <svg width="16" height="16" viewBox="0 0 16 16" style={{imageRendering:'pixelated'}}><rect x="7" y="0" width="2" height="10" fill="#E0B870"/><rect x="6" y="10" width="4" height="4" fill={color}/><rect x="7" y="14" width="2" height="2" fill={color}/></svg> },
            { id:'eraser' as Tool, title: t('paintEraser'), svg: <svg width="16" height="16" viewBox="0 0 16 16" style={{imageRendering:'pixelated'}}><rect x="2" y="8" width="12" height="6" fill="#F4A0C4"/><rect x="2" y="8" width="6" height="6" fill="#FFD0E8"/><rect x="2" y="8" width="12" height="1" fill="#C06080"/></svg> },
            { id:'line' as Tool, title: t('paintLine'), svg: <svg width="16" height="16" viewBox="0 0 16 16" style={{imageRendering:'pixelated'}}><line x1="2" y1="14" x2="14" y2="2" stroke="#9060B8" strokeWidth="2"/></svg> },
            { id:'fill' as Tool, title: t('paintFill'), svg: <svg width="16" height="16" viewBox="0 0 16 16" style={{imageRendering:'pixelated'}}><polygon points="2,14 8,2 14,14" fill={color}/><rect x="12" y="12" width="3" height="4" fill="#E8A0C0" rx={1}/></svg> },
          ].map(t2 => (
            <button key={t2.id} onClick={()=>setTool(t2.id)} title={t2.title} style={{...btn(tool===t2.id,true),padding:'4px',width:'28px',display:'flex',alignItems:'center',justifyContent:'center'}}>
              {t2.svg}
            </button>
          ))}
          <div style={{marginTop:'4px',width:'24px',height:'24px',backgroundColor:color,border:'2px solid #7A5A9A'}}/>
        </div>

        {/* Canvas */}
        <div style={{ flex:1, overflow:'auto', backgroundColor:'#808080', display:'flex', alignItems:'flex-start', justifyContent:'flex-start' }}>
          <canvas
            ref={canvasRef} width={800} height={600}
            style={{ display:'block', maxWidth:'100%', imageRendering:'pixelated',
              cursor: tool==='eraser' ? 'cell' : `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='20' height='28' viewBox='0 0 20 28'%3E%3Cpath d='M2 1L2 21L6 17L10 26L13 24L9 15L16 15Z' fill='%231A1A1A'/%3E%3Cpath d='M3 3L3 19L6 16L10 24L12 23L8 14L14 14Z' fill='%23F4A0C4'/%3E%3C/svg%3E") 2 1, crosshair`,
            }}
            onMouseDown={handleMouseDown} onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp} onMouseLeave={handleMouseUp}
          />
        </div>
      </div>

      {/* Palette */}
      <div style={{ display:'flex', flexWrap:'wrap', gap:'2px', padding:'4px 6px', backgroundColor:'#D8C0E8', borderTop:'1px solid #A880C8', flexShrink:0 }}>
        {PALETTE.map(c=>(
          <button key={c} onClick={()=>{setColor(c);if(tool==='eraser')setTool('pencil');}}
            style={{ width:'16px',height:'16px',backgroundColor:c,border:color===c?'2px solid #2A1A3A':'1px solid rgba(0,0,0,0.3)',cursor:'default',padding:0,flexShrink:0 }}
          />
        ))}
      </div>
    </div>
  );
}
