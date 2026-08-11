import { useLanguage } from '@/context/LanguageContext';
import { useState, useRef, useEffect, KeyboardEvent } from 'react';
import { useGetAboutBio } from '@workspace/api-client-react';

// ── MSN-style people icon ──────────────────────────────────────────────────
function MsnIcon({ size = 48 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" style={{ imageRendering: 'pixelated' }}>
      <ellipse cx="29" cy="14" rx="7" ry="7" fill="#C8A8E0" />
      <path d="M16,42 Q17,28 29,28 Q41,28 42,42 Z" fill="#B090CC" />
      <ellipse cx="20" cy="16" rx="8" ry="8" fill="#F0A8C8" />
      <path d="M6,44 Q8,30 20,30 Q32,30 34,44 Z" fill="#E090B8" />
      <ellipse cx="17" cy="13" rx="3" ry="2" fill="rgba(255,255,255,0.45)" />
    </svg>
  );
}

const F = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";

// ── Win98-style bevel button ───────────────────────────────────────────────
function BevelBtn({
  children, onClick, style, disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  style?: React.CSSProperties;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        fontFamily: F, fontSize: '11px', cursor: 'default',
        padding: '3px 14px',
        borderTop:    '2px solid var(--os-bevel-light)',
        borderLeft:   '2px solid var(--os-bevel-light)',
        borderRight:  '2px solid var(--os-bevel-dark)',
        borderBottom: '2px solid var(--os-bevel-dark)',
        backgroundColor: 'var(--os-ctrl-btn-bg)',
        flexShrink: 0,
        opacity: disabled ? 0.5 : 1,
        ...style,
      }}
    >
      {children}
    </button>
  );
}

// ── Win98 dialog overlay ───────────────────────────────────────────────────
function Win98Dialog({
  icon, title, body, onClose, closeLabel,
}: {
  icon: string;
  title: string;
  body: React.ReactNode;
  onClose: () => void;
  closeLabel: string;
}) {
  return (
    <div style={{
      position: 'absolute', inset: 0,
      background: 'rgba(0,0,0,0.38)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 20,
    }}>
      <div style={{
        background: '#D4D0C8',
        border: '2px solid', borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
        width: '230px',
        boxShadow: '2px 2px 8px rgba(0,0,0,0.4)',
      }}>
        {/* Title bar */}
        <div style={{
          background: 'linear-gradient(90deg, #000080 0%, #1084D0 100%)',
          padding: '3px 8px',
          display: 'flex', alignItems: 'center', gap: '6px',
        }}>
          <span style={{ fontSize: '12px' }}>{icon}</span>
          <span style={{ fontFamily: F, fontSize: '11px', fontWeight: 'bold', color: '#FFF' }}>
            {title}
          </span>
        </div>
        {/* Body */}
        <div style={{ padding: '16px 16px 10px', fontFamily: F, fontSize: '11px', textAlign: 'center', lineHeight: 1.5 }}>
          {body}
        </div>
        {/* Footer */}
        <div style={{ padding: '0 12px 10px', textAlign: 'right' }}>
          <button
            onClick={onClose}
            style={{
              padding: '2px 20px', fontFamily: F, fontSize: '11px',
              background: '#D4D0C8',
              border: '2px solid', borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
              cursor: 'default',
            }}
            onMouseDown={e => { e.currentTarget.style.borderColor = '#808080 #FFFFFF #FFFFFF #808080'; e.currentTarget.style.transform = 'translate(1px,1px)'; }}
            onMouseUp={e => { e.currentTarget.style.borderColor = '#FFFFFF #808080 #808080 #FFFFFF'; e.currentTarget.style.transform = ''; }}
          >
            {closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Types ──────────────────────────────────────────────────────────────────
type MsgFrom = 'system' | 'ines' | 'user';
interface ChatMsg { from: MsgFrom; text: string; }
type SendStatus = 'idle' | 'sending' | 'sent' | 'error';

// ── Main component ─────────────────────────────────────────────────────────
export function Messenger() {
  const { t, lang } = useLanguage();
  const { data: aboutData } = useGetAboutBio();

  // View state
  const [chatOpen, setChatOpen]       = useState(false);
  const [messages, setMessages]       = useState<ChatMsg[]>([]);

  // Sender info (persists across the session so user doesn't re-type)
  const [senderName, setSenderName]   = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [inputValue, setInputValue]   = useState('');

  // Send status
  const [status, setStatus] = useState<SendStatus>('idle');

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  function openChat() {
    const liveReply =
      lang === 'es'
        ? (aboutData?.messengerReplyEs?.trim() || t('messengerAutoReply'))
        : (aboutData?.messengerReplyEn?.trim() || t('messengerAutoReply'));
    setMessages([
      { from: 'system', text: t('messengerSystemMsg') },
      { from: 'ines',   text: liveReply },
    ]);
    setChatOpen(true);
    setStatus('idle');
  }

  function closeChat() {
    setChatOpen(false);
    setInputValue('');
    setMessages([]);
    setStatus('idle');
  }

  const canSend =
    status !== 'sending' &&
    inputValue.trim().length > 0 &&
    senderName.trim().length > 0 &&
    senderEmail.trim().length > 0;

  async function handleSend() {
    if (!canSend) return;

    const text  = inputValue.trim();
    const name  = senderName.trim();
    const email = senderEmail.trim();

    // Optimistically add message to chat
    setMessages(prev => [...prev, { from: 'user', text }]);
    setStatus('sending');

    try {
      const res = await fetch('/api/messenger', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ name, email, message: text }),
      });

      if (res.ok) {
        setInputValue('');
        setStatus('sent');
      } else {
        // Roll back the optimistic message and restore input
        setMessages(prev => prev.slice(0, -1));
        setInputValue(text);
        setStatus('error');
      }
    } catch {
      setMessages(prev => prev.slice(0, -1));
      setInputValue(text);
      setStatus('error');
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  // ── Chat view ──────────────────────────────────────────────────────────────
  if (chatOpen) {
    return (
      <div style={{
        fontFamily: F, fontSize: '11px',
        height: '100%', display: 'flex', flexDirection: 'column',
        backgroundColor: '#F8EEF4', position: 'relative',
      }}>
        {/* Success dialog */}
        {status === 'sent' && (
          <Win98Dialog
            icon="💌"
            title={t('messengerSuccessTitle')}
            body={<><div style={{ fontSize: '24px', marginBottom: '8px' }}>💌</div>{t('messengerSuccessMsg')}</>}
            onClose={closeChat}
            closeLabel="OK"
          />
        )}

        {/* Error dialog */}
        {status === 'error' && (
          <Win98Dialog
            icon="⚠️"
            title={t('messengerErrorTitle')}
            body={<><div style={{ fontSize: '24px', marginBottom: '8px' }}>⚠️</div>{t('messengerErrorMsg')}</>}
            onClose={() => setStatus('idle')}
            closeLabel="OK"
          />
        )}

        {/* Chat header */}
        <div style={{
          background: 'linear-gradient(135deg, #D4A8E0 0%, #F0B8D0 50%, #C8A0D8 100%)',
          padding: '8px 12px',
          display: 'flex', alignItems: 'center', gap: '10px',
          borderBottom: '2px solid #B090C0',
        }}>
          <button
            onClick={closeChat}
            style={{
              fontFamily: F, fontSize: '10px', cursor: 'default',
              padding: '2px 8px',
              borderTop:    '2px solid var(--os-bevel-light)',
              borderLeft:   '2px solid var(--os-bevel-light)',
              borderRight:  '2px solid var(--os-bevel-dark)',
              borderBottom: '2px solid var(--os-bevel-dark)',
              backgroundColor: 'var(--os-ctrl-btn-bg)',
              flexShrink: 0,
            }}
          >
            {t('messengerBack')}
          </button>
          <MsnIcon size={28} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 'bold', fontSize: '12px', color: '#3A1A4A' }}>
              {t('messengerContact')}
            </div>
            <div style={{ fontSize: '10px', color: '#6A3A7A' }}>
              {t('messengerSubtitle')}
            </div>
          </div>
          <div style={{
            width: '8px', height: '8px', borderRadius: '50%',
            background: '#60C060', border: '1px solid #40A040', flexShrink: 0,
          }} />
        </div>

        {/* Conversation area */}
        <div
          ref={scrollRef}
          style={{
            flex: 1, overflowY: 'auto', padding: '10px 12px',
            display: 'flex', flexDirection: 'column', gap: '8px',
            background: '#FFF8FD',
          }}
        >
          {messages.map((msg, i) => {
            if (msg.from === 'system') {
              return (
                <div key={i} style={{
                  textAlign: 'center', fontSize: '10px',
                  color: '#9070A0', fontStyle: 'italic', padding: '2px 0',
                }}>
                  {msg.text}
                </div>
              );
            }
            if (msg.from === 'ines') {
              return (
                <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '2px' }}>
                  <span style={{ fontSize: '10px', color: '#8060A0', fontWeight: 'bold' }}>
                    {t('messengerContact')}:
                  </span>
                  <div style={{
                    background: '#F4E0F4', border: '1px solid #D4B0D8',
                    padding: '6px 10px', maxWidth: '80%',
                    fontSize: '11px', color: '#2A1A3A', lineHeight: 1.5,
                  }}>
                    {msg.text}
                  </div>
                </div>
              );
            }
            return (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
                <span style={{ fontSize: '10px', color: '#6050A0', fontWeight: 'bold' }}>
                  {t('messengerYou')}:
                </span>
                <div style={{
                  background: '#E8D8F8', border: '1px solid #C0A8E0',
                  padding: '6px 10px', maxWidth: '80%',
                  fontSize: '11px', color: '#2A1A3A', lineHeight: 1.5,
                }}>
                  {msg.text}
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ height: '2px', background: '#C8A8D8' }} />

        {/* Input area */}
        <div style={{
          padding: '7px 10px 8px',
          background: 'linear-gradient(180deg, #F8EEF8 0%, #F0E0F0 100%)',
          display: 'flex', flexDirection: 'column', gap: '5px',
        }}>
          {/* Name + Email side-by-side */}
          <div style={{ display: 'flex', gap: '6px' }}>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <label style={{ fontFamily: F, fontSize: '9px', color: '#604060' }}>
                {t('messengerName')}
              </label>
              <input
                value={senderName}
                onChange={e => setSenderName(e.target.value)}
                placeholder={t('messengerNamePlaceholder')}
                style={{
                  fontFamily: F, fontSize: '10px', height: '18px',
                  width: '100%', boxSizing: 'border-box',
                  border: '2px inset #C0A8CC', padding: '0 4px',
                  background: '#FFFFFF', outline: 'none',
                }}
              />
            </div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <label style={{ fontFamily: F, fontSize: '9px', color: '#604060' }}>
                {t('messengerEmailLabel')}
              </label>
              <input
                type="email"
                value={senderEmail}
                onChange={e => setSenderEmail(e.target.value)}
                placeholder={t('messengerEmailPlaceholder')}
                style={{
                  fontFamily: F, fontSize: '10px', height: '18px',
                  width: '100%', boxSizing: 'border-box',
                  border: '2px inset #C0A8CC', padding: '0 4px',
                  background: '#FFFFFF', outline: 'none',
                }}
              />
            </div>
          </div>

          {/* Message textarea */}
          <textarea
            value={inputValue}
            onChange={e => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t('messengerInputPlaceholder')}
            rows={3}
            style={{
              fontFamily: F, fontSize: '11px', resize: 'none',
              width: '100%', boxSizing: 'border-box',
              border: '2px inset #C0A8CC',
              padding: '4px 6px', lineHeight: 1.5,
              color: '#1A1A1A', background: '#FFFFFF', outline: 'none',
            }}
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <BevelBtn onClick={handleSend} disabled={!canSend}>
              {status === 'sending' ? t('messengerSending') : t('messengerSend')}
            </BevelBtn>
          </div>
        </div>
      </div>
    );
  }

  // ── Contact list view (default) ────────────────────────────────────────────
  return (
    <div style={{
      fontFamily: F, fontSize: '11px',
      height: '100%', display: 'flex', flexDirection: 'column',
      backgroundColor: '#F8EEF4',
    }}>
      {/* Header bar */}
      <div style={{
        background: 'linear-gradient(135deg, #D4A8E0 0%, #F0B8D0 50%, #C8A0D8 100%)',
        padding: '12px 16px',
        display: 'flex', alignItems: 'center', gap: '12px',
        borderBottom: '2px solid #B090C0',
      }}>
        <MsnIcon size={40} />
        <div>
          <div style={{ fontWeight: 'bold', fontSize: '13px', color: '#3A1A4A' }}>
            {t('messengerTitle')}
          </div>
          <div style={{ fontSize: '11px', color: '#6A3A7A', opacity: 0.9 }}>
            {t('messengerAppSubtitle')}
          </div>
        </div>
      </div>

      {/* Contact list */}
      <div style={{ flex: 1, padding: '8px 0' }}>
        <div style={{
          padding: '4px 12px', fontSize: '10px', fontWeight: 'bold',
          color: '#8060A0', letterSpacing: '0.05em',
          borderBottom: '1px solid #D8C0E0', marginBottom: '4px',
        }}>
          {t('messengerOnline')}
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={openChat}
          onDoubleClick={openChat}
          onKeyDown={e => e.key === 'Enter' && openChat()}
          style={{
            display: 'flex', alignItems: 'center', gap: '10px',
            padding: '8px 14px', cursor: 'default',
            transition: 'background 0.1s',
            borderBottom: '1px solid #ECD8F0',
          }}
          onMouseEnter={e => (e.currentTarget.style.background = '#EAD0F4')}
          onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
        >
          <MsnIcon size={32} />
          <div>
            <div style={{ fontWeight: 'bold', color: '#2A1A3A', fontSize: '12px' }}>
              {t('messengerContact')}
            </div>
            <div style={{ color: '#7A5A8A', fontSize: '10px' }}>
              {t('messengerSubtitle')}
            </div>
          </div>
          <div style={{
            width: '8px', height: '8px', borderRadius: '50%',
            background: '#60C060', marginLeft: 'auto', border: '1px solid #40A040',
          }} />
        </div>
      </div>

      {/* Contact card at bottom */}
      <div style={{
        borderTop: '2px solid #C8A8D8', padding: '14px 16px',
        background: 'linear-gradient(180deg, #F8EEF8 0%, #F0E0F0 100%)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '10px' }}>
          <MsnIcon size={36} />
          <div>
            <div style={{ fontWeight: 'bold', fontSize: '13px', color: '#2A1A3A' }}>
              {t('messengerContact')}
            </div>
            <div style={{ color: '#8060A0', fontSize: '10px' }}>
              ● {t('messengerStatus')}
            </div>
          </div>
        </div>
        <div style={{
          background: 'white', border: '1px solid #D0B8E0',
          padding: '10px 12px', fontSize: '11px', lineHeight: 1.7,
        }}>
          <div style={{ color: '#6A4A7A', fontWeight: 'bold', marginBottom: '4px' }}>
            {t('messengerEmailLabel')}:
          </div>
          <a
            href="mailto:iboggione7@gmail.com?subject=Message%20from%20IN%C3%89S%20OS%2098"
            style={{ color: '#8040C0', textDecoration: 'underline', cursor: 'pointer' }}
          >
            iboggione7@gmail.com
          </a>
        </div>
      </div>
    </div>
  );
}
