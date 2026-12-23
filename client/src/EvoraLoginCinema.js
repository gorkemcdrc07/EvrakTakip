import React, { useEffect, useRef, useState } from 'react';
import { runLoginScene } from './EvoraLoginScene.mjs';
import './evora-login-cinema-v118.css';

export default function EvoraLoginCinema({children}) {
    const canvas = useRef(null);
    const [ready, setReady] = useState(() => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    useEffect(() => {
        let alive = true;
        const reveal = () => { if (alive) setReady(true); };
        // Fail open even if Canvas or requestAnimationFrame is unavailable.
        const timer = window.setTimeout(reveal, 12500);
        let dispose = () => {};
        try { dispose = runLoginScene(canvas.current, reveal); }
        catch (error) { console.warn('EVORA login intro:', error); reveal(); }
        return () => { alive = false; window.clearTimeout(timer); dispose(); };
    }, []);
    const skip = () => {
        canvas.current?.dispatchEvent(new Event('evora-intro-skip'));
        setReady(true);
    };
    return <div className={'ev118-shell'+(ready?' ev118-ready':' ev118-playing')}>
        <canvas className="ev118-canvas" ref={canvas} aria-hidden="true"/>
        {!ready && <button className="ev118-skip" type="button" onClick={skip}>Animasyonu geç <span aria-hidden="true">→</span></button>}
        <div className="ev118-content" aria-hidden={ready ? undefined : true}>{children}</div>
    </div>;
}
