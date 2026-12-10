import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import EvoraBrand from './EvoraBrand';
import './evora-workspace.css';

const EVENT = 'evora:toast';
let sequence = 0;
export function evoraToast(type, message, title) {
    window.dispatchEvent(new CustomEvent(EVENT, { detail: { id: ++sequence, type, message, title } }));
}
const types = { success: [CheckCircle2, 'İşlem başarılı'], error: [AlertCircle, 'İşlem tamamlanamadı'], warning: [AlertTriangle, 'Dikkat'], info: [Info, 'Bilgilendirme'] };
export function EvoraToastHost() {
    const [items, setItems] = useState([]);
    const timers = useRef(new Map());
    const remove = id => { clearTimeout(timers.current.get(id)); timers.current.delete(id); setItems(rows => rows.filter(r => r.id !== id)); };
    useEffect(() => {
        const map = timers.current;
        const receive = ({ detail }) => {
            if (!detail?.message) return;
            const item = { ...detail, type: types[detail.type] ? detail.type : 'info' };
            setItems(rows => [...rows.slice(-3), item]);
            map.set(item.id, setTimeout(() => { map.delete(item.id); setItems(rows => rows.filter(r => r.id !== item.id)); }, item.type === 'error' ? 8500 : 4500));
        };
        window.addEventListener(EVENT, receive);
        return () => { window.removeEventListener(EVENT, receive); map.forEach(clearTimeout); map.clear(); };
    }, []);
    return createPortal(<div className="evora-toast-stack" aria-label="İşlem bildirimleri">{items.map(item => {
        const [Icon, label] = types[item.type];
        return <div key={item.id} className={`evora-toast evora-toast--${item.type}`} role={item.type === 'error' ? 'alert' : 'status'}><Icon className="evora-toast-icon" size={22}/><div className="evora-toast-copy"><strong>{item.title || label}</strong><p>{item.message}</p></div><button type="button" aria-label="Bildirimi kapat" onClick={() => remove(item.id)}><X size={17}/></button><div className="evora-toast-time" style={{animationDuration: item.type === 'error' ? '8.5s' : '4.5s'}}/></div>;
    })}</div>, document.body);
}
export function EvoraLoading({ message = 'Ekran hazırlanıyor…', detail = 'Lütfen bekleyin.', blocking = true }) {
    return <div className={`evora-loading ${blocking ? 'evora-loading--overlay' : 'evora-loading--inline'}`} role="status" aria-live="polite"><div className="evora-loading-content"><EvoraBrand variant="loading"/><strong>{message}</strong><span>{detail}</span><div className="evora-loading-track" aria-hidden="true"><i/></div></div></div>;
}
