import { useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';

const F = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";
const SERIF = "'Times New Roman', Georgia, serif";

type DialogState = 'none' | 'success' | 'error';

// ── Win98-style modal dialog ──────────────────────────────────────────────────
function Win98Dialog({
  kind,
  isEs,
  onClose,
  onRetry,
}: {
  kind: 'success' | 'error';
  isEs: boolean;
  onClose: () => void;
  onRetry?: () => void;
}) {
  const titleBar = kind === 'success'
    ? (isEs ? 'Mensaje enviado' : 'Message sent')
    : (isEs ? 'Error al enviar' : 'Send error');

  const body = kind === 'success'
    ? (isEs ? '¡Mensaje enviado correctamente!' : 'Message sent successfully!')
    : (isEs ? 'No se pudo enviar el mensaje. Por favor, intentá de nuevo.' : 'The message could not be sent. Please try again.');

  const icon = kind === 'success' ? '✅' : '❌';

  return (
    <div style={{
      position: 'fixed', inset: 0,
      background: 'rgba(0,0,0,0.35)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 9999,
    }}>
      <div style={{
        background: '#D4C0D4',
        border: '2px solid',
        borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
        minWidth: '280px',
        maxWidth: '340px',
        boxShadow: '2px 2px 0 #000',
        fontFamily: F,
      }}>
        {/* Title bar */}
        <div style={{
          background: 'linear-gradient(to right, #806080, #C090C0)',
          padding: '3px 6px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <span style={{ color: '#fff', fontSize: '11px', fontWeight: 'bold', fontFamily: F }}>
            {titleBar}
          </span>
          <button
            onClick={onClose}
            style={{
              background: '#D4C0D4', border: '2px solid',
              borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
              width: '16px', height: '14px', fontSize: '9px',
              cursor: 'pointer', fontFamily: F, lineHeight: 1,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              padding: 0,
            }}
          >✕</button>
        </div>

        {/* Body */}
        <div style={{ padding: '18px 16px 12px', display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
          <span style={{ fontSize: '28px', lineHeight: 1 }}>{icon}</span>
          <p style={{ fontFamily: F, fontSize: '12px', color: '#000', margin: 0, lineHeight: 1.5 }}>
            {body}
          </p>
        </div>

        {/* Buttons */}
        <div style={{ padding: '0 16px 14px', display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
          {kind === 'error' && onRetry && (
            <button
              onClick={onRetry}
              style={{
                padding: '3px 16px', fontFamily: F, fontSize: '11px',
                background: '#D4C0D4', border: '2px solid',
                borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
                cursor: 'pointer',
              }}
            >
              {isEs ? 'Reintentar' : 'Retry'}
            </button>
          )}
          <button
            onClick={onClose}
            style={{
              padding: '3px 16px', fontFamily: F, fontSize: '11px',
              background: '#D4C0D4', border: '2px solid',
              borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
              cursor: 'pointer',
            }}
          >
            {isEs ? 'Cerrar' : 'OK'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Contact page ──────────────────────────────────────────────────────────────
export function Contact() {
  const { lang } = useLanguage();
  const isEs = lang === 'es';

  const empty = { name: '', email: '', message: '' };
  const [formData, setFormData] = useState(empty);
  const [sending, setSending]   = useState(false);
  const [dialog, setDialog]     = useState<DialogState>('none');

  const sendMessage = async () => {
    setSending(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      if (!res.ok) throw new Error('non-ok');
      setFormData(empty);
      setDialog('success');
    } catch {
      setDialog('error');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage();
  };

  const c = {
    title:       isEs ? 'Contacto' : 'Contact',
    subtitle:    isEs ? 'Creemos algo juntos' : "Let's create something together",
    emailLabel:  'Email',
    locLabel:    isEs ? 'Ubicación' : 'Location',
    location:    'Córdoba, Argentina',
    avail:       isEs
      ? 'Disponible para encargos, colaboraciones y proyectos de consultoría.'
      : 'Available for commissions, collaborations and consulting projects.',
    reply:       isEs
      ? 'Suelo responder en 2–3 días hábiles.'
      : 'I usually reply within 2–3 business days.',
    nameLabel:   isEs ? 'Nombre' : 'Name',
    emailF:      'Email',
    msgLabel:    isEs ? 'Mensaje' : 'Message',
    sendBtn:     sending
      ? (isEs ? 'Enviando…' : 'Sending…')
      : (isEs ? 'Enviar mensaje' : 'Send Message'),
    otherTitle:  isEs ? 'Otras formas de contacto' : 'Other ways to reach me',
  };

  const label: React.CSSProperties = {
    fontFamily: F,
    fontSize: '10px',
    textTransform: 'uppercase',
    letterSpacing: '0.1em',
    color: '#806080',
    display: 'block',
    marginBottom: '3px',
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '4px 6px',
    border: '2px solid',
    borderColor: '#808080 #FFFFFF #FFFFFF #808080',
    fontFamily: SERIF,
    fontSize: '13px',
    background: 'white',
    boxSizing: 'border-box',
  };

  const sectionDivider: React.CSSProperties = {
    fontFamily: SERIF,
    fontSize: '15px',
    fontWeight: 'bold',
    color: '#400030',
    borderBottom: '2px solid #C8A0C0',
    paddingBottom: '6px',
    marginBottom: '14px',
  };

  const linkRow: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '8px',
  };

  const bigLink: React.CSSProperties = {
    fontFamily: SERIF,
    fontSize: '13px',
    color: '#9B5B8A',
    textDecoration: 'none',
    cursor: 'pointer',
  };

  const groupLabel: React.CSSProperties = {
    fontFamily: F,
    fontSize: '10px',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    color: '#806080',
    marginBottom: '4px',
    marginTop: '12px',
  };

  return (
    <>
      {/* Win98 dialogs */}
      {dialog === 'success' && (
        <Win98Dialog kind="success" isEs={isEs} onClose={() => setDialog('none')} />
      )}
      {dialog === 'error' && (
        <Win98Dialog
          kind="error"
          isEs={isEs}
          onClose={() => setDialog('none')}
          onRetry={() => { setDialog('none'); sendMessage(); }}
        />
      )}

      <div style={{ padding: '20px 24px', maxWidth: '520px', margin: '0 auto' }}>

        {/* Header */}
        <div style={{ marginBottom: '16px', paddingBottom: '10px', borderBottom: '2px solid #C8A0C0' }}>
          <h1 style={{ fontFamily: SERIF, fontSize: '26px', color: '#400030', margin: '0 0 2px' }}>{c.title}</h1>
          <p style={{ fontFamily: SERIF, fontSize: '14px', fontStyle: 'italic', color: '#806080', margin: 0 }}>{c.subtitle}</p>
        </div>

        {/* Two-column: info + form */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>

          {/* Info column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <span style={label}>{c.emailLabel}</span>
              <a href="mailto:iboggione7@gmail.com" style={{ fontFamily: SERIF, fontSize: '13px', color: '#0000CC', textDecoration: 'underline' }}>
                iboggione7@gmail.com
              </a>
            </div>
            <div>
              <span style={label}>{c.locLabel}</span>
              <p style={{ fontFamily: SERIF, fontSize: '13px', margin: 0, color: '#300020' }}>{c.location}</p>
            </div>
            <p style={{ fontFamily: SERIF, fontSize: '12px', fontStyle: 'italic', color: '#806080', margin: 0, lineHeight: '1.55' }}>
              {c.avail}
            </p>
            <p style={{ fontFamily: SERIF, fontSize: '12px', fontStyle: 'italic', color: '#806080', margin: 0, lineHeight: '1.55' }}>
              {c.reply}
            </p>
          </div>

          {/* Form column */}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div>
              <label style={label}>{c.nameLabel}</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                style={inputStyle}
                disabled={sending}
                data-testid="input-contact-name"
              />
            </div>
            <div>
              <label style={label}>{c.emailF}</label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                style={inputStyle}
                disabled={sending}
                data-testid="input-contact-email"
              />
            </div>
            <div>
              <label style={label}>{c.msgLabel}</label>
              <textarea
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                rows={5}
                style={{ ...inputStyle, resize: 'none' }}
                disabled={sending}
                data-testid="input-contact-message"
              />
            </div>
            <button
              type="submit"
              disabled={sending || !formData.name || !formData.email || !formData.message}
              style={{
                padding: '4px 14px',
                fontFamily: F,
                fontSize: '11px',
                background: '#D4C0D4',
                border: '2px solid',
                borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
                cursor: sending ? 'not-allowed' : 'pointer',
                alignSelf: 'flex-start',
                opacity: (!formData.name || !formData.email || !formData.message) ? 0.6 : 1,
              }}
              data-testid="button-contact-send"
            >
              {c.sendBtn}
            </button>
          </form>
        </div>

        {/* ── Other ways to reach me ── */}
        <div style={{ marginTop: '22px', paddingTop: '14px', borderTop: '1px solid #C8A8C8' }}>
          <p style={sectionDivider}>{c.otherTitle}</p>

          <p style={groupLabel}>📧 Email</p>
          <div style={linkRow}>
            <a href="mailto:iboggione7@gmail.com" style={bigLink}>iboggione7@gmail.com</a>
          </div>
          <div style={linkRow}>
            <a href="mailto:boggioneines@gmail.com" style={bigLink}>boggioneines@gmail.com</a>
          </div>

          <p style={groupLabel}>💬 WhatsApp</p>
          <div style={linkRow}>
            <a href="https://wa.me/qr/VDXKRNGZYV6BE1" target="_blank" rel="noreferrer" style={bigLink}>
              {isEs ? 'Enviar mensaje por WhatsApp' : 'Send a WhatsApp message'}
            </a>
          </div>

          <p style={groupLabel}>📷 Instagram</p>
          <div style={linkRow}>
            <a href="https://www.instagram.com/inesboggione" target="_blank" rel="noreferrer" style={bigLink}>
              @inesboggione
            </a>
          </div>

          <p style={groupLabel}>💼 LinkedIn</p>
          <div style={linkRow}>
            <a href="https://www.linkedin.com/in/inesmariaboggione" target="_blank" rel="noreferrer" style={bigLink}>
              Inés María Boggione
            </a>
          </div>
        </div>

      </div>
    </>
  );
}
