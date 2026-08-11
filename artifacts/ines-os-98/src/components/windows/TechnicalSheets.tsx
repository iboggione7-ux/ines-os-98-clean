import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@workspace/replit-auth-web';
import { useUpload } from '@workspace/object-storage-web';

const F     = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";
const SERIF = "'Times New Roman', Georgia, serif";

// ── Data types ────────────────────────────────────────────────────────────────
interface SheetFile {
  src:     string;
  labelEs: string;
  labelEn: string;
}

/** A single document (set of pages) within a folder */
interface SheetGroup {
  sheets: SheetFile[];
}

// ── Dynamic file from API ────────────────────────────────────────────────────
interface DynamicFile {
  id:        number;
  folderId:  string;
  name:      string;
  mimeType:  string;
  src:       string;
  sortOrder: number;
  createdAt: string;
}

// ── Sheet data — grouped by document within each folder ───────────────────────
const FOLDER_GROUPS: Record<string, SheetGroup[]> = {
  tango: [
    {
      sheets: Array.from({ length: 22 }, (_, i) => ({
        src:     `/fichas/tango/sheet-${String(i + 1).padStart(2, '0')}.png`,
        labelEs: `Página ${i + 1}`,
        labelEn: `Page ${i + 1}`,
      })),
    },
  ],

  casimiro: [
    // Document 1 — Bermuda (sheets 01–17)
    {
      sheets: Array.from({ length: 17 }, (_, i) => ({
        src:     `/fichas/casimiro/sheet-${String(i + 1).padStart(2, '0')}.jpg`,
        labelEs: `Página ${i + 1}`,
        labelEn: `Page ${i + 1}`,
      })),
    },
    // Document 2 — Conjunto (sheets 18–34)
    {
      sheets: Array.from({ length: 17 }, (_, i) => ({
        src:     `/fichas/casimiro/sheet-${String(i + 18).padStart(2, '0')}.jpg`,
        labelEs: `Página ${i + 1}`,
        labelEn: `Page ${i + 1}`,
      })),
    },
    // Document 3 — Corset (sheets 35–45)
    {
      sheets: Array.from({ length: 11 }, (_, i) => ({
        src:     `/fichas/casimiro/sheet-${String(i + 35).padStart(2, '0')}.jpg`,
        labelEs: `Página ${i + 1}`,
        labelEn: `Page ${i + 1}`,
      })),
    },
  ],

  future: [{ sheets: [] }],
};

// ── Folder definitions ────────────────────────────────────────────────────────
interface Folder {
  id:      string;
  labelEs: string;
  labelEn: string;
}

const FOLDERS: Folder[] = [
  { id: 'tango',    labelEs: 'Trabajo Tango',                       labelEn: 'Trabajo Tango' },
  { id: 'casimiro', labelEs: 'Trabajo inspiración "Jesus Casimiro"', labelEn: 'Trabajo inspiración "Jesus Casimiro"' },
  { id: 'future',   labelEs: 'Future Projects',                      labelEn: 'Future Projects' },
];

// ── Folder icon ───────────────────────────────────────────────────────────────
function FolderIcon({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 26" fill="none">
      <rect x="0" y="6" width="32" height="20" rx="1" fill="#F0C040" stroke="#A08000" strokeWidth="1" />
      <path d="M0 6 L0 4 Q0 3 1 3 L10 3 L13 6 Z" fill="#F0C040" stroke="#A08000" strokeWidth="1" />
      <line x1="1" y1="7" x2="31" y2="7" stroke="#FFDF80" strokeWidth="1" />
    </svg>
  );
}

// ── File type icon ────────────────────────────────────────────────────────────
function FileTypeIcon({ mimeType, size = 20 }: { mimeType: string; size?: number }) {
  const isPdf   = mimeType === 'application/pdf';
  const isImage = mimeType.startsWith('image/');
  const isDoc   = mimeType.includes('word') || mimeType.includes('document');

  if (isPdf) {
    return (
      <svg width={size} height={size} viewBox="0 0 20 20" fill="none">
        <rect x="2" y="1" width="13" height="17" rx="1" fill="#E53E3E" stroke="#9B2C2C" strokeWidth="1"/>
        <rect x="4" y="3" width="9" height="2" rx="0.5" fill="#FC8181"/>
        <rect x="4" y="7" width="9" height="1" rx="0.5" fill="#FC8181"/>
        <rect x="4" y="10" width="7" height="1" rx="0.5" fill="#FC8181"/>
        <rect x="4" y="13" width="8" height="1" rx="0.5" fill="#FC8181"/>
        <text x="10" y="19" fontFamily="Arial" fontSize="5" fill="#fff" textAnchor="middle" fontWeight="bold">PDF</text>
      </svg>
    );
  }
  if (isImage) {
    return (
      <svg width={size} height={size} viewBox="0 0 20 20" fill="none">
        <rect x="2" y="2" width="16" height="16" rx="1" fill="#4299E1" stroke="#2B6CB0" strokeWidth="1"/>
        <circle cx="7" cy="7" r="2" fill="#BEE3F8"/>
        <path d="M2 13 L7 8 L11 12 L14 9 L18 14 L18 18 L2 18 Z" fill="#90CDF4"/>
      </svg>
    );
  }
  if (isDoc) {
    return (
      <svg width={size} height={size} viewBox="0 0 20 20" fill="none">
        <rect x="2" y="1" width="13" height="17" rx="1" fill="#3182CE" stroke="#2C5282" strokeWidth="1"/>
        <rect x="4" y="4" width="9" height="1" rx="0.5" fill="#BEE3F8"/>
        <rect x="4" y="7" width="9" height="1" rx="0.5" fill="#BEE3F8"/>
        <rect x="4" y="10" width="7" height="1" rx="0.5" fill="#BEE3F8"/>
        <rect x="4" y="13" width="8" height="1" rx="0.5" fill="#BEE3F8"/>
      </svg>
    );
  }
  // Generic file
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <rect x="2" y="1" width="13" height="17" rx="1" fill="#718096" stroke="#4A5568" strokeWidth="1"/>
      <rect x="4" y="4" width="9" height="1" rx="0.5" fill="#CBD5E0"/>
      <rect x="4" y="7" width="9" height="1" rx="0.5" fill="#CBD5E0"/>
      <rect x="4" y="10" width="7" height="1" rx="0.5" fill="#CBD5E0"/>
    </svg>
  );
}

// ── Win98-style button ────────────────────────────────────────────────────────
function Win98Button({
  onClick,
  disabled,
  children,
  style,
}: {
  onClick?: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  style?: React.CSSProperties;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        fontFamily: F, fontSize: '11px',
        background: '#D4D0C8',
        border: '2px solid',
        borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
        padding: '2px 8px',
        cursor: disabled ? 'default' : 'pointer',
        opacity: disabled ? 0.5 : 1,
        ...style,
      }}
    >
      {children}
    </button>
  );
}

// ── Upload modal ──────────────────────────────────────────────────────────────
function AdminUploadModal({
  isEs,
  folderId,
  folderLabel,
  onClose,
  onSuccess,
}: {
  isEs:        boolean;
  folderId:    string;
  folderLabel: string;
  onClose:     () => void;
  onSuccess:   (file: DynamicFile) => void;
}) {
  const [file,     setFile]     = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [status,   setStatus]   = useState<'idle' | 'uploading' | 'saving' | 'done' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { uploadFile } = useUpload({
    onError: (err: Error) => {
      setErrorMsg(err.message);
      setStatus('error');
    },
  });

  function handleFileSelect(f: File) {
    setFile(f);
    setStatus('idle');
    setErrorMsg('');
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFileSelect(f);
  }

  async function handleSubmit() {
    if (!file) return;
    setStatus('uploading');
    setErrorMsg('');

    try {
      // Verify admin is configured
      const checkRes = await fetch('/api/storage/uploads/request-url', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '_check', size: 1, contentType: 'text/plain' }),
      });
      if (checkRes.status === 503) {
        const data = await checkRes.json().catch(() => ({})) as { error?: string };
        setErrorMsg(data.error ?? 'Admin not configured — set ADMIN_USER_ID or ADMIN_EMAIL in Replit Secrets.');
        setStatus('error');
        return;
      }

      const uploadResult = await uploadFile(file);
      if (!uploadResult) {
        setStatus('error');
        setErrorMsg(isEs ? 'Falló la subida — intentá de nuevo.' : 'Upload failed — please try again.');
        return;
      }

      setStatus('saving');
      const res = await fetch('/api/technical-sheets/files', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          folderId,
          name:     file.name,
          mimeType: file.type || 'application/octet-stream',
          src:      uploadResult.objectPath,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `HTTP ${res.status}`);
      }

      const saved = await res.json() as DynamicFile;
      setStatus('done');
      onSuccess(saved);
      setTimeout(onClose, 700);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unknown error');
      setStatus('error');
    }
  }

  const busy = status === 'uploading' || status === 'saving';

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0,
        background: 'rgba(0,0,0,0.5)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 10000,
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: '#C0C0C0',
          border: '2px outset #DFDFDF',
          boxShadow: '4px 4px 0 #000',
          width: '340px',
          maxHeight: '90vh',
          overflowY: 'auto',
        }}
      >
        {/* Title bar */}
        <div style={{
          background: 'linear-gradient(90deg, #000080, #1084D0)',
          color: '#FFF', fontFamily: F, fontSize: '11px', fontWeight: 'bold',
          padding: '3px 6px', display: 'flex', justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <span>📎 {isEs ? `Agregar archivo — ${folderLabel}` : `Add file — ${folderLabel}`}</span>
          <button
            onClick={onClose}
            style={{
              background: '#C0C0C0', border: '2px outset #DFDFDF',
              fontFamily: F, fontSize: '10px', padding: '0 4px',
              cursor: 'pointer', lineHeight: '14px',
            }}
          >✕</button>
        </div>

        {/* Body */}
        <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>

          {/* Drop zone */}
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={e => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            style={{
              border: `2px ${dragOver ? 'solid' : 'dashed'} ${dragOver ? '#000080' : '#808080'}`,
              background: dragOver ? '#E8E8FF' : '#F0F0F0',
              padding: '16px',
              textAlign: 'center',
              cursor: 'pointer',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px',
            }}
          >
            <span style={{ fontSize: '24px' }}>📎</span>
            {file ? (
              <>
                <span style={{ fontFamily: F, fontSize: '11px', fontWeight: 'bold', wordBreak: 'break-all' }}>{file.name}</span>
                <span style={{ fontFamily: F, fontSize: '10px', color: '#606060' }}>
                  {(file.size / 1024).toFixed(1)} KB
                </span>
              </>
            ) : (
              <span style={{ fontFamily: F, fontSize: '11px', color: '#404040' }}>
                {isEs ? 'Hacé clic o arrastrá un archivo aquí' : 'Click or drag a file here'}
              </span>
            )}
            <input
              ref={fileInputRef}
              type="file"
              style={{ display: 'none' }}
              onChange={e => { const f = e.target.files?.[0]; if (f) handleFileSelect(f); }}
            />
          </div>

          {/* Status / error */}
          {status === 'uploading' && (
            <div style={{ fontFamily: F, fontSize: '11px', color: '#000080', textAlign: 'center' }}>
              {isEs ? 'Subiendo archivo…' : 'Uploading file…'}
            </div>
          )}
          {status === 'saving' && (
            <div style={{ fontFamily: F, fontSize: '11px', color: '#000080', textAlign: 'center' }}>
              {isEs ? 'Guardando…' : 'Saving…'}
            </div>
          )}
          {status === 'done' && (
            <div style={{ fontFamily: F, fontSize: '11px', color: '#008000', textAlign: 'center' }}>
              ✓ {isEs ? '¡Archivo guardado!' : 'File saved!'}
            </div>
          )}
          {status === 'error' && errorMsg && (
            <div style={{
              fontFamily: F, fontSize: '10px', color: '#C00',
              background: '#FFF0F0', border: '1px solid #C00',
              padding: '4px 6px',
            }}>
              ⚠ {errorMsg}
            </div>
          )}

          {/* Actions */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
            <Win98Button onClick={onClose} disabled={busy}>
              {isEs ? 'Cancelar' : 'Cancel'}
            </Win98Button>
            <Win98Button onClick={handleSubmit} disabled={busy || !file}>
              {isEs ? 'Subir' : 'Upload'}
            </Win98Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Delete confirm dialog ─────────────────────────────────────────────────────
function DeleteConfirmDialog({
  isEs,
  fileName,
  onConfirm,
  onCancel,
}: {
  isEs:      boolean;
  fileName:  string;
  onConfirm: () => void;
  onCancel:  () => void;
}) {
  return (
    <div
      onClick={onCancel}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 11000,
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: '#C0C0C0',
          border: '2px outset #DFDFDF',
          boxShadow: '4px 4px 0 #000',
          width: '300px',
        }}
      >
        <div style={{
          background: 'linear-gradient(90deg, #000080, #1084D0)',
          color: '#FFF', fontFamily: F, fontSize: '11px', fontWeight: 'bold',
          padding: '3px 6px',
        }}>
          {isEs ? 'Confirmar eliminación' : 'Confirm deletion'}
        </div>
        <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <p style={{ fontFamily: F, fontSize: '12px', margin: 0 }}>
            {isEs
              ? `¿Eliminás "${fileName}"?`
              : `Delete "${fileName}"?`}
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
            <Win98Button onClick={onCancel}>{isEs ? 'Cancelar' : 'Cancel'}</Win98Button>
            <Win98Button onClick={onConfirm} style={{ color: '#C00' }}>
              {isEs ? 'Eliminar' : 'Delete'}
            </Win98Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Dynamic file row ──────────────────────────────────────────────────────────
function DynamicFileRow({
  file,
  isEs,
  isAdmin,
  onDelete,
}: {
  file:     DynamicFile;
  isEs:     boolean;
  isAdmin:  boolean;
  onDelete: (file: DynamicFile) => void;
}) {
  const isImage = file.mimeType.startsWith('image/');

  return (
    <div
      style={{
        display: 'flex', alignItems: 'center', gap: '8px',
        padding: '5px 8px',
        background: '#fff',
        border: '1px solid #D0D0D0',
        borderBottom: 'none',
      }}
      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = '#EEF4FF'; }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = '#fff'; }}
    >
      <FileTypeIcon mimeType={file.mimeType} size={18} />

      <span style={{
        fontFamily: F, fontSize: '11px', flex: 1,
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
      }}>
        {file.name}
      </span>

      <span style={{ fontFamily: F, fontSize: '9px', color: '#808080', flexShrink: 0 }}>
        {file.mimeType.split('/')[1]?.toUpperCase() ?? 'FILE'}
      </span>

      {/* View / download link */}
      <a
        href={file.src}
        target="_blank"
        rel="noopener noreferrer"
        download={!isImage}
        onClick={e => e.stopPropagation()}
        title={isEs ? (isImage ? 'Ver' : 'Descargar') : (isImage ? 'View' : 'Download')}
        style={{
          fontFamily: F, fontSize: '10px',
          color: '#000080', textDecoration: 'underline',
          cursor: 'pointer', flexShrink: 0,
        }}
      >
        {isImage ? (isEs ? '👁 Ver' : '👁 View') : (isEs ? '⬇ Descargar' : '⬇ Download')}
      </a>

      {/* Admin delete button */}
      {isAdmin && (
        <button
          onClick={e => { e.stopPropagation(); onDelete(file); }}
          title={isEs ? 'Eliminar' : 'Delete'}
          style={{
            fontFamily: F, fontSize: '10px',
            background: 'transparent', border: 'none',
            color: '#C00', cursor: 'pointer', padding: '0 2px',
            flexShrink: 0,
          }}
        >
          ✕
        </button>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export function TechnicalSheets() {
  const { lang }  = useLanguage();
  const { isAuthenticated } = useAuth();
  const isEs      = lang === 'es';
  const isAdmin   = isAuthenticated;

  const [selected,    setSelected]    = useState<string | null>(null);
  const [lightbox,    setLightbox]    = useState<number | null>(null); // flat index
  const [zoom,        setZoom]        = useState(false);
  const [dynamicFiles, setDynamicFiles] = useState<DynamicFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [showUpload,  setShowUpload]  = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DynamicFile | null>(null);

  // Groups for the selected folder (static/hardcoded)
  const groups = selected ? (FOLDER_GROUPS[selected] ?? []) : [];

  // Flat sheet list for lightbox navigation
  const flatSheets = useMemo(
    () => groups.flatMap(g => g.sheets),
    [groups],
  );

  const totalSheets = flatSheets.length;
  const hasStaticContent = groups.some(g => g.sheets.length > 0);

  // Dynamic files for selected folder
  const folderDynamicFiles = useMemo(
    () => dynamicFiles.filter(f => f.folderId === selected),
    [dynamicFiles, selected],
  );

  // Keep a running offset to compute flat lightbox index per group
  const groupOffsets = useMemo(() => {
    const offsets: number[] = [];
    let off = 0;
    for (const g of groups) { offsets.push(off); off += g.sheets.length; }
    return offsets;
  }, [groups]);

  // ── Fetch dynamic files ────────────────────────────────────────────────────
  const fetchFiles = useCallback(async () => {
    setLoadingFiles(true);
    try {
      const res = await fetch('/api/technical-sheets/files');
      if (res.ok) {
        const data = await res.json() as DynamicFile[];
        setDynamicFiles(data);
      }
    } catch {
      // silently fail — static content still works
    } finally {
      setLoadingFiles(false);
    }
  }, []);

  useEffect(() => { fetchFiles(); }, [fetchFiles]);

  // ── Keyboard nav (lightbox) ────────────────────────────────────────────────
  const handleKey = useCallback((e: KeyboardEvent) => {
    if (lightbox === null) return;
    if (e.key === 'Escape')     { setLightbox(null); setZoom(false); }
    if (e.key === 'ArrowRight') setLightbox(i => i !== null ? Math.min(i + 1, totalSheets - 1) : null);
    if (e.key === 'ArrowLeft')  setLightbox(i => i !== null ? Math.max(i - 1, 0) : null);
  }, [lightbox, totalSheets]);

  useEffect(() => {
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [handleKey]);

  // ── Delete handler ─────────────────────────────────────────────────────────
  async function handleDelete(file: DynamicFile) {
    try {
      const res = await fetch(`/api/technical-sheets/files/${file.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (res.ok) {
        setDynamicFiles(prev => prev.filter(f => f.id !== file.id));
      }
    } catch {
      // ignore
    }
    setDeleteTarget(null);
  }

  // ── Sidebar folder counts ──────────────────────────────────────────────────
  function folderStaticCount(fid: string) {
    return (FOLDER_GROUPS[fid] ?? []).reduce((n, g) => n + g.sheets.length, 0);
  }
  function folderDynamicCount(fid: string) {
    return dynamicFiles.filter(f => f.folderId === fid).length;
  }

  const title      = isEs ? 'Fichas Técnicas' : 'Technical Sheets';
  const emptyLabel = isEs ? 'Seleccioná una carpeta para ver su contenido.' : 'Select a folder to view its contents.';
  const emptyNote  = isEs ? '(Próximamente — el contenido se irá agregando.)' : '(Coming soon — content will be added over time.)';
  const addressBar = (() => {
    const folder = selected ? FOLDERS.find(f => f.id === selected) : null;
    const name   = folder ? (isEs ? folder.labelEs : folder.labelEn) : '';
    return isEs
      ? `Mi PC\\Fichas Técnicas${folder ? `\\${name}` : ''}`
      : `My Computer\\Technical Sheets${folder ? `\\${name}` : ''}`;
  })();

  const selectedFolder = selected ? FOLDERS.find(f => f.id === selected) : null;
  const selectedFolderLabel = selectedFolder ? (isEs ? selectedFolder.labelEs : selectedFolder.labelEn) : '';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', fontFamily: F, fontSize: '12px', background: '#fff', position: 'relative' }}>

      {/* Address bar */}
      <div style={{
        background: '#D4C8E8', borderBottom: '2px solid',
        borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
        padding: '3px 6px', display: 'flex', alignItems: 'center', gap: '6px',
      }}>
        <span style={{ fontFamily: F, fontSize: '11px', color: '#333' }}>{isEs ? 'Dirección' : 'Address'}:</span>
        <div style={{
          background: '#fff', border: '1px solid #808080',
          padding: '1px 6px', flex: 1, fontFamily: F, fontSize: '11px', color: '#000080',
        }}>
          {addressBar}
        </div>
        {/* Admin upload button — visible when a folder is selected */}
        {isAdmin && selected && (
          <Win98Button onClick={() => setShowUpload(true)}>
            📎 {isEs ? 'Subir archivo' : 'Upload file'}
          </Win98Button>
        )}
      </div>

      {/* Body */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

        {/* Sidebar */}
        <div style={{
          width: '200px', flexShrink: 0,
          borderRight: '2px solid', borderColor: '#808080 #FFFFFF #FFFFFF #808080',
          background: '#F8F0FF', padding: '8px 0', overflowY: 'auto',
        }}>
          <div style={{
            fontFamily: F, fontSize: '10px', fontWeight: 'bold',
            color: '#606060', padding: '0 8px 6px',
            textTransform: 'uppercase', letterSpacing: '0.05em',
          }}>
            {title}
          </div>

          {FOLDERS.map(f => {
            const label   = isEs ? f.labelEs : f.labelEn;
            const isSel   = selected === f.id;
            const count   = folderStaticCount(f.id) + folderDynamicCount(f.id);
            return (
              <div
                key={f.id}
                onClick={() => { setSelected(f.id); setLightbox(null); setZoom(false); }}
                style={{
                  display: 'flex', alignItems: 'center', gap: '6px',
                  padding: '4px 8px',
                  background: isSel ? '#000080' : 'transparent',
                  color: isSel ? '#fff' : '#000',
                  cursor: 'default', userSelect: 'none',
                }}
                onMouseEnter={e => { if (!isSel) e.currentTarget.style.background = '#D0D8F8'; }}
                onMouseLeave={e => { if (!isSel) e.currentTarget.style.background = 'transparent'; }}
              >
                <FolderIcon size={20} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontFamily: F, fontSize: '11px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</div>
                  {count > 0 && (
                    <div style={{ fontFamily: F, fontSize: '9px', opacity: 0.7 }}>
                      {count} {isEs ? (count === 1 ? 'archivo' : 'archivos') : (count === 1 ? 'file' : 'files')}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Content pane */}
        <div style={{ flex: 1, overflowY: 'auto', background: '#F4F4F4', padding: '12px' }}>
          {selected === null ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '8px' }}>
              <FolderIcon size={48} />
              <p style={{ fontFamily: SERIF, fontSize: '13px', color: '#404040', textAlign: 'center', margin: 0 }}>{emptyLabel}</p>
              <p style={{ fontFamily: F, fontSize: '11px', color: '#808080', textAlign: 'center', margin: 0 }}>{emptyNote}</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

              {/* ── Static image sheets (existing gallery) ─────────────────── */}
              {hasStaticContent && (
                <div>
                  <div style={{
                    fontFamily: F, fontSize: '10px', fontWeight: 'bold',
                    color: '#606060', marginBottom: '8px',
                    textTransform: 'uppercase', letterSpacing: '0.05em',
                  }}>
                    {isEs ? 'Páginas' : 'Pages'}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
                    {groups.map((group, gi) => (
                      <div key={gi}>
                        {gi > 0 && (
                          <div style={{
                            height: '2px',
                            margin: '20px 0',
                            background: 'repeating-linear-gradient(90deg, #B0B0B0 0px, #B0B0B0 6px, transparent 6px, transparent 12px)',
                          }} />
                        )}
                        <div style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
                          gap: '12px',
                        }}>
                          {group.sheets.map((sheet, si) => {
                            const flatIdx = groupOffsets[gi] + si;
                            const label   = isEs ? sheet.labelEs : sheet.labelEn;
                            return (
                              <div
                                key={si}
                                onClick={() => { setLightbox(flatIdx); setZoom(false); }}
                                style={{
                                  background: '#fff',
                                  border: '1px solid #C0C0C0',
                                  boxShadow: '2px 2px 4px rgba(0,0,0,0.18)',
                                  cursor: 'pointer',
                                  overflow: 'hidden',
                                  display: 'flex',
                                  flexDirection: 'column',
                                }}
                                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.boxShadow = '3px 3px 7px rgba(0,0,0,0.28)'; }}
                                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.boxShadow = '2px 2px 4px rgba(0,0,0,0.18)'; }}
                              >
                                <img
                                  src={sheet.src}
                                  alt={label}
                                  loading="lazy"
                                  style={{ width: '100%', display: 'block', objectFit: 'contain', background: '#fff' }}
                                />
                                <div style={{
                                  fontFamily: F, fontSize: '9px', color: '#606060',
                                  textAlign: 'center', padding: '3px 4px',
                                  borderTop: '1px solid #E0E0E0', background: '#F8F8F8',
                                }}>
                                  {label}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ── Dynamic uploaded files ─────────────────────────────────── */}
              {(folderDynamicFiles.length > 0 || (isAdmin && !hasStaticContent)) && (
                <div>
                  {/* Section header only if there are also static sheets above */}
                  {hasStaticContent && (
                    <div style={{
                      fontFamily: F, fontSize: '10px', fontWeight: 'bold',
                      color: '#606060', marginBottom: '8px',
                      textTransform: 'uppercase', letterSpacing: '0.05em',
                    }}>
                      {isEs ? 'Archivos subidos' : 'Uploaded files'}
                    </div>
                  )}

                  {folderDynamicFiles.length === 0 && isAdmin && !hasStaticContent && (
                    <div style={{
                      display: 'flex', flexDirection: 'column', alignItems: 'center',
                      justifyContent: 'center', gap: '8px', padding: '32px 0',
                    }}>
                      <FolderIcon size={48} />
                      <p style={{ fontFamily: SERIF, fontSize: '13px', color: '#404040', textAlign: 'center', margin: 0 }}>
                        {isEs ? 'Esta carpeta está vacía.' : 'This folder is empty.'}
                      </p>
                      <p style={{ fontFamily: F, fontSize: '11px', color: '#808080', textAlign: 'center', margin: 0 }}>
                        {isEs ? 'Usá el botón "Subir archivo" para agregar un archivo.' : 'Use "Upload file" to add files.'}
                      </p>
                    </div>
                  )}

                  {folderDynamicFiles.length === 0 && !isAdmin && !hasStaticContent && (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '8px', padding: '32px 0' }}>
                      <FolderIcon size={48} />
                      <p style={{ fontFamily: SERIF, fontSize: '13px', color: '#404040', textAlign: 'center', margin: 0 }}>
                        {isEs ? 'Esta carpeta está vacía por ahora.' : 'This folder is empty for now.'}
                      </p>
                      <p style={{ fontFamily: F, fontSize: '11px', color: '#808080', textAlign: 'center', margin: 0 }}>{emptyNote}</p>
                    </div>
                  )}

                  {folderDynamicFiles.length > 0 && (
                    <div style={{ border: '1px solid #D0D0D0', background: '#fff' }}>
                      {/* File list header */}
                      <div style={{
                        display: 'flex', alignItems: 'center', gap: '8px',
                        padding: '3px 8px',
                        background: '#D4C8E8',
                        borderBottom: '1px solid #C0C0C0',
                        fontFamily: F, fontSize: '10px', fontWeight: 'bold', color: '#333',
                      }}>
                        <span style={{ width: 18 }} />
                        <span style={{ flex: 1 }}>{isEs ? 'Nombre' : 'Name'}</span>
                        <span style={{ width: 40 }}>{isEs ? 'Tipo' : 'Type'}</span>
                        <span style={{ width: 80 }} />
                        {isAdmin && <span style={{ width: 16 }} />}
                      </div>
                      {folderDynamicFiles.map(f => (
                        <DynamicFileRow
                          key={f.id}
                          file={f}
                          isEs={isEs}
                          isAdmin={isAdmin}
                          onDelete={setDeleteTarget}
                        />
                      ))}
                      {/* bottom border close */}
                      <div style={{ height: '1px', background: '#D0D0D0' }} />
                    </div>
                  )}
                </div>
              )}

              {/* Loading indicator */}
              {loadingFiles && (
                <div style={{ fontFamily: F, fontSize: '10px', color: '#808080', textAlign: 'center' }}>
                  {isEs ? 'Cargando…' : 'Loading…'}
                </div>
              )}

            </div>
          )}
        </div>
      </div>

      {/* Status bar */}
      <div style={{
        borderTop: '2px solid', borderColor: '#808080 #FFFFFF #FFFFFF #808080',
        padding: '2px 8px', background: '#D4C8E8',
        fontFamily: F, fontSize: '10px', color: '#333',
        display: 'flex', gap: '16px',
      }}>
        <span>{FOLDERS.length} {isEs ? 'carpetas' : 'folders'}</span>
        {selected && totalSheets > 0 && (
          <span>{totalSheets} {isEs ? 'páginas' : 'pages'}</span>
        )}
        {selected && folderDynamicFiles.length > 0 && (
          <span>
            {folderDynamicFiles.length} {isEs
              ? (folderDynamicFiles.length === 1 ? 'archivo subido' : 'archivos subidos')
              : (folderDynamicFiles.length === 1 ? 'uploaded file' : 'uploaded files')}
          </span>
        )}
      </div>

      {/* ── Lightbox (static sheets) ──────────────────────────────────────── */}
      {lightbox !== null && (
        <div
          onClick={() => { setLightbox(null); setZoom(false); }}
          style={{
            position: 'absolute', inset: 0, zIndex: 9000,
            background: 'rgba(0,0,0,0.82)',
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            gap: '10px',
          }}
        >
          {/* Toolbar */}
          <div
            onClick={e => e.stopPropagation()}
            style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              background: '#D4D0C8',
              border: '2px solid', borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
              padding: '3px 8px',
              fontFamily: F, fontSize: '11px', userSelect: 'none',
            }}
          >
            <button
              onClick={() => { setLightbox(i => i !== null ? Math.max(i - 1, 0) : null); setZoom(false); }}
              disabled={lightbox === 0}
              style={{
                fontFamily: F, fontSize: '11px', cursor: lightbox === 0 ? 'default' : 'pointer',
                background: '#D4D0C8', border: '2px solid',
                borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
                padding: '1px 8px', opacity: lightbox === 0 ? 0.4 : 1,
              }}
            >
              ‹ {isEs ? 'Ant.' : 'Prev'}
            </button>

            <span style={{ color: '#000', minWidth: '70px', textAlign: 'center' }}>
              {lightbox + 1} / {totalSheets}
            </span>

            <button
              onClick={() => { setLightbox(i => i !== null ? Math.min(i + 1, totalSheets - 1) : null); setZoom(false); }}
              disabled={lightbox === totalSheets - 1}
              style={{
                fontFamily: F, fontSize: '11px', cursor: lightbox === totalSheets - 1 ? 'default' : 'pointer',
                background: '#D4D0C8', border: '2px solid',
                borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
                padding: '1px 8px', opacity: lightbox === totalSheets - 1 ? 0.4 : 1,
              }}
            >
              {isEs ? 'Sig.' : 'Next'} ›
            </button>

            <button
              onClick={e => { e.stopPropagation(); setZoom(z => !z); }}
              style={{
                fontFamily: F, fontSize: '11px', cursor: 'pointer',
                background: '#D4D0C8', border: '2px solid',
                borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
                padding: '1px 8px', marginLeft: '4px',
              }}
            >
              {zoom ? '🔍 −' : '🔍 +'}
            </button>

            <button
              onClick={() => { setLightbox(null); setZoom(false); }}
              style={{
                fontFamily: F, fontSize: '11px', cursor: 'pointer',
                background: '#D4D0C8', border: '2px solid',
                borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
                padding: '1px 8px', marginLeft: '4px', fontWeight: 'bold',
              }}
            >
              ✕
            </button>
          </div>

          {/* Image */}
          <div
            onClick={e => { e.stopPropagation(); setZoom(z => !z); }}
            style={{
              overflow: zoom ? 'auto' : 'hidden',
              maxWidth: '85%', maxHeight: '78%',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: '#fff',
              border: '2px solid', borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
              boxShadow: '4px 4px 12px rgba(0,0,0,0.5)',
              cursor: zoom ? 'zoom-out' : 'zoom-in',
            }}
          >
            <img
              src={flatSheets[lightbox].src}
              alt={isEs ? flatSheets[lightbox].labelEs : flatSheets[lightbox].labelEn}
              style={{
                display: 'block',
                maxWidth: zoom ? 'none' : '100%',
                maxHeight: zoom ? 'none' : '100%',
                transform: zoom ? 'scale(1.85)' : 'scale(1)',
                transformOrigin: 'top left',
                transition: 'transform 0.2s ease',
              }}
            />
          </div>

          {/* Label */}
          <div style={{ fontFamily: SERIF, fontSize: '12px', color: '#E0E0E0', userSelect: 'none' }}>
            {isEs ? flatSheets[lightbox].labelEs : flatSheets[lightbox].labelEn}
            {!zoom && (isEs ? ' — clic para ampliar' : ' — click to zoom')}
          </div>
        </div>
      )}

      {/* ── Upload modal ──────────────────────────────────────────────────── */}
      {showUpload && selected && (
        <AdminUploadModal
          isEs={isEs}
          folderId={selected}
          folderLabel={selectedFolderLabel}
          onClose={() => setShowUpload(false)}
          onSuccess={file => setDynamicFiles(prev => [...prev, file])}
        />
      )}

      {/* ── Delete confirmation ───────────────────────────────────────────── */}
      {deleteTarget && (
        <DeleteConfirmDialog
          isEs={isEs}
          fileName={deleteTarget.name}
          onConfirm={() => handleDelete(deleteTarget)}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
