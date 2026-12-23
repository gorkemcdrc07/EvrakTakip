import './evora-confirm-fix.css';
import React, { useEffect, useRef, useId } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X } from 'lucide-react';

// Native dialog provides modal focus isolation, without browser confirm UI.
export default function EvoraConfirm({ title, message, confirmLabel = 'Onayla', danger = false, onCancel, onConfirm }) {
    const ref = useRef(null);
    const titleId = useId();
    const messageId = useId();
    useEffect(() => {
        const dialog = ref.current;
        const previous = document.activeElement;
        dialog.showModal();
        return () => { if (dialog.open) dialog.close(); if (previous?.isConnected) previous.focus(); };
    }, []);
    return createPortal(<dialog ref={ref} className="evora-confirm" aria-labelledby={titleId} aria-describedby={messageId} onCancel={e => { e.preventDefault(); onCancel(); }} onClick={e => { if(e.target === ref.current) { const r = ref.current.getBoundingClientRect(); if(e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onCancel(); } }}>
        <div className="evora-confirm-body"><div className={`evora-confirm-icon ${danger?'is-danger':''}`}><AlertTriangle size={23}/></div><button type="button" className="evora-confirm-close" onClick={onCancel} aria-label="Kapat"><X size={20}/></button><h2 id={titleId}>{title}</h2><p id={messageId}>{message}</p></div>
        <div className="evora-confirm-actions"><button type="button" autoFocus className="evora-btn" onClick={onCancel}>Vazgeç</button><button type="button" className={`evora-btn evora-btn--primary ${danger?'evora-confirm-danger':''}`} onClick={onConfirm}>{confirmLabel}</button></div>
    </dialog>, document.body);
}
