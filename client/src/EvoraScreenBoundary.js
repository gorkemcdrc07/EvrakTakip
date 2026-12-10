import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { evoraToast } from './EvoraFeedback';

// An error in a single tab must not unmount other tabs or destroy their drafts.
export default class EvoraScreenBoundary extends React.Component {
    state = { failed: false };
    static getDerivedStateFromError() { return { failed: true }; }
    componentDidCatch() { evoraToast('error', 'Bu ekran yüklenemedi. Diğer açık ekranlarınız korunuyor.', 'Ekran yükleme hatası'); }
    render() {
        if (!this.state.failed) return this.props.children;
        return <div className="grid h-full min-h-[220px] place-items-center p-6"><div className="evora-section max-w-md p-6 text-center" role="alert"><AlertTriangle className="mx-auto mb-3" size={30}/><h2 className="text-lg font-bold">Ekran yüklenemedi</h2><p className="mt-2 text-sm">Sekmeyi kapatıp yeniden açmayı deneyin. Sorun devam ederse diğer ekranlardaki taslaklarınızı kaydedip tarayıcıyı yenileyin.</p><button className="evora-btn mt-4" type="button" onClick={()=>this.setState({failed:false})}>Tekrar dene</button></div></div>;
    }
}
