'use client';

import {useRef, useState} from 'react';
import {Copy, MessageCircle} from 'lucide-react';
import {appUpdateMessageLimit, normalizePhone, whatsappUrl} from '../../lib/staff/model';

export function AppUpdateMessageSettings({message, busy, onSave}: {message: string; busy: boolean; onSave: (message: string) => Promise<boolean>}) {
  const [draft, setDraft] = useState(message);
  const [error, setError] = useState('');
  return <section className="panel payment-settings" aria-labelledby="app-update-settings-title">
    <div className="panel-head"><div>
      <h2 id="app-update-settings-title"><MessageCircle size={20}/>Student app WhatsApp message</h2>
      <p>Save one message to use for every student. You can write in Telugu, English, or both, and paste any link you want to share.</p>
    </div></div>
    <form onSubmit={async e => {
      e.preventDefault();
      setError('');
      const text = draft.trim();
      if (!text || busy) return;
      if (!(await onSave(text))) setError('Could not save the message. Copy your draft before refreshing, then try again.');
    }}>
      <fieldset disabled={busy}>
        <div className="settings-body">
          <label className="message-label">Shared WhatsApp message
            <textarea name="appUpdateMessage" rows={10} required maxLength={appUpdateMessageLimit} value={draft} onChange={e => {setDraft(e.target.value);setError('');}}/>
          </label>
          {error && <p className="helper-note" role="alert">{error}</p>}
          <div className="form-footer"><button className="primary" disabled={!draft.trim() || draft.trim() === message} type="submit">{busy ? 'Saving…' : 'Save shared message'}</button></div>
        </div>
      </fieldset>
    </form>
  </section>;
}

export default function StudentAppUpdateMessage({name, phone, message, onBack, onEdit}: {name: string; phone: string; message: string; onBack: () => void; onEdit: () => void}) {
  const canOpenChat = /^\+?[1-9]\d{6,14}$/.test(normalizePhone(phone));
  const [feedback, setFeedback] = useState('');
  const messageField = useRef<HTMLTextAreaElement>(null);
  const phoneField = useRef<HTMLInputElement>(null);

  async function copy(value: string, kind: 'message' | 'number') {
    try {
      await navigator.clipboard.writeText(value);
      setFeedback(kind === 'message' ? 'Message copied. Paste it into WhatsApp.' : 'Phone number copied.');
    } catch {
      const field = kind === 'message' ? messageField.current : phoneField.current;
      field?.focus();
      field?.select();
      setFeedback(kind === 'message' ? 'Select and copy the message manually.' : 'Select and copy the phone number manually.');
    }
  }

  return <>
    <h2 id="modal-title">App update message</h2>
    <p className="modal-description">For {name}. Review the saved message, then open the student’s WhatsApp chat.</p>
    {phone && <div className="form-footer" style={{justifyContent: 'flex-start', flexWrap: 'wrap', marginBottom: '1rem'}}>
      <input ref={phoneField} aria-label="Student phone number" type="tel" readOnly value={phone} style={{width: '10rem'}}/>
      <button type="button" className="secondary" onClick={() => void copy(phone, 'number')}><Copy size={16}/>Copy number</button>
    </div>}
    <label className="message-label">Message preview
      <textarea ref={messageField} rows={11} readOnly value={message}/>
    </label>
    <div className="message-actions">
      {canOpenChat && <a className="primary whatsapp-button" href={whatsappUrl(phone, message)} target="_blank" rel="noopener noreferrer"><MessageCircle size={18}/>Open WhatsApp</a>}
      <button type="button" className="secondary" onClick={() => void copy(message, 'message')}><Copy size={16}/>Copy message</button>
    </div>
    <p className="helper-note">{canOpenChat ? 'Review the message and press Send in WhatsApp.' : 'Add a valid phone number to open WhatsApp, or copy the message to send it manually.'}</p>
    {feedback && <p className="helper-note" role="status">{feedback}</p>}
    <div className="form-footer">
      <button type="button" className="secondary" onClick={onBack}>Back to student</button>
      <button type="button" className="secondary" onClick={onEdit}>Edit shared message</button>
    </div>
  </>;
}
