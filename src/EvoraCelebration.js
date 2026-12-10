import React from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2 } from 'lucide-react';
import EvoraBrand from './EvoraBrand';
import './evora-celebration.css';

const colors = ['#15c9e8','#367bea','#18b89a','#81d8f5','#e5b95c','#8275e9'];
const particles = Array.from({ length: 66 }, (_, i) => {
    const angle = i * 2.39996323;
    const reach = 0.55 + (i % 13) / 28;
    return {
        '--burst-x': `${Math.cos(angle) * reach * 47}vw`,
        '--burst-y': `${Math.sin(angle) * reach * 41 - 8}vh`,
        '--spin': `${(i % 2 ? -1 : 1) * (200 + (i % 11) * 58)}deg`,
        '--delay': `${(i % 11) * 21}ms`,
        '--piece-color': colors[i % colors.length],
        '--piece-width': `${5 + i % 5}px`,
        '--piece-height': `${9 + i % 7}px`,
    };
});

export default function EvoraCelebration({ seferCount, projectCount }) {
    return createPortal(
        <div className="evora-celebration" aria-hidden="true">
            <div className="evora-celebration-burst">{particles.map((style, i) => <i key={i} style={style} className={i % 5 === 0 ? 'evora-celebration-dot' : ''}/>)}</div>
            <div className="evora-celebration-center">
                <EvoraBrand variant="loading"/>
                <div className="evora-celebration-status"><CheckCircle2 size={20} strokeWidth={2.2}/> İŞLEM BAŞARILI</div>
                <h2>Evrak başarıyla kaydedildi!</h2>
                <p>Güzel iş çıkardınız. Yeni kayda hazırsınız.</p>
                <div className="evora-celebration-counts">
                    <div><strong>{Number(seferCount).toLocaleString('tr-TR')}</strong><span>Toplam sefer</span></div>
                    <div><strong>{Number(projectCount).toLocaleString('tr-TR')}</strong><span>Proje satırı</span></div>
                </div>
                <div className="evora-celebration-time"><i/></div>
            </div>
        </div>, document.body
    );
}
