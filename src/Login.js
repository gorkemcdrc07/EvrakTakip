import EvoraLoginCinema from './EvoraLoginCinema';
import { fetchUserAccess, firstAllowedScreen } from "./services/permissionService";
import useTabStore from "./stores/tabStore";
import { EvoraLoading, evoraToast } from "./EvoraFeedback";
import EvoraBrand from "./EvoraBrand";
import "./evora-login.css";
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, AlertCircle, Eye, EyeOff, LockKeyhole, Moon, Sun, UserRound } from "lucide-react";
import { signInUnified, isLegacyTahakkuk, endUnifiedSession } from "./EvoraUnifiedAuth";
import { supabase } from "./supabaseClient";
import DemoModeBanner from "./components/DemoModeBanner";
import useDarkMode from "./hooks/useDarkMode";
import { touchActivity, logAudit } from "./services/operationsHub";

export default function Login() {
    const [kullaniciAdi, setKullaniciAdi] = useState("");
    const [sifre, setSifre] = useState("");
    const [mesaj, setMesaj] = useState("");
    const [type, setType] = useState("password");
    const [loading, setLoading] = useState(false);
    const [remember, setRemember] = useState(true);
    const [capsLockOn, setCapsLockOn] = useState(false);
    const [shake, setShake] = useState(false);
    const [darkMode, toggleDarkMode] = useDarkMode();
    const navigate = useNavigate();


    useEffect(() => {
        const savedUser = localStorage.getItem("remember_username");
        if (savedUser) setKullaniciAdi(savedUser);
    }, []);

    useEffect(() => { if (mesaj) evoraToast("error", mesaj, "Giriş yapılamadı"); }, [mesaj]);

    const onPasswordKey = (e) => {
        if (typeof e.getModifierState === "function") setCapsLockOn(e.getModifierState("CapsLock"));
    };


    const canSubmit = kullaniciAdi.trim().length >= 3 && sifre.length >= 4 && !loading;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setMesaj("");
        setLoading(true);
        try {
            const input=kullaniciAdi.trim();
            await endUnifiedSession();
            let username,displayName;
            if(input.includes('@')){
                const identity=await signInUnified(input,sifre);username=identity.username;
                const names={admin:'Görkem Çadırcı',yaren:'Yaren Çirci',ozge:'Özge Bastırmacı',rabia:'Rabia Özdemir',refika:'Refika Özbey'};
                displayName=names[username]||username;
            }else{
                if(!isLegacyTahakkuk(input))throw Error('Evrak, Kargo ve admin hesapları için eşleştirilmiş e-posta adresinizle giriş yapın.');
                const {data,error}=await supabase.from('login').select('kullaniciAdi,kullanici').eq('kullaniciAdi',input).eq('sifre',sifre).maybeSingle();
                if(error||!data)throw Error('Hatalı kullanıcı adı veya şifre.');
                username=data.kullaniciAdi;displayName=data.kullanici||username;
            }
            const accessRow = await fetchUserAccess(username);
            if(accessRow.unavailable){await endUnifiedSession();setMesaj("Yetki profili doğrulanamadı. Lütfen tekrar deneyin.");return;}

            if (accessRow?.active === false) {
                await endUnifiedSession();
                setMesaj("Kullanıcı hesabınız pasif durumda. Yöneticinizle iletişime geçin.");
                setShake(true);
                window.setTimeout(() => setShake(false), 520);
                return;
            }

            const landing = firstAllowedScreen(accessRow);
            if(!landing){await endUnifiedSession();setMesaj("Hesabınız için ekran yetkisi tanımlanmamış. Yöneticinizle iletişime geçin.");return;}
            useTabStore.setState({tabs:[],activeTabId:null});
            if (remember) localStorage.setItem("remember_username", kullaniciAdi.trim());
            else localStorage.removeItem("remember_username");

            localStorage.setItem("auth", "true");
            localStorage.setItem("username", username.toLocaleLowerCase("tr-TR"));
            localStorage.setItem("ad", displayName);
            localStorage.setItem("role", accessRow.role);
            await touchActivity("login", true);
            await logAudit("Sisteme giriş yaptı", "session", username, null, null, "/login");
            evoraToast("success", "Çalışma alanınız hazır.", "EVORA’ya hoş geldiniz");
            navigate(`/app${landing}`, {replace:true});
        } catch (err) {
            await endUnifiedSession();
            setMesaj(/restricted|exceed|payment required|402/i.test(String(err?.message || "")) ? "Veritabanı kullanım kotası nedeniyle geçici olarak erişime kapalı. Yöneticinizle iletişime geçin." : (err?.message || "Bağlantı sırasında bir sorun oluştu. Lütfen tekrar deneyin."));
            setShake(true);
            window.setTimeout(() => setShake(false), 520);
        } finally {
            setLoading(false);
        }
    };


    return (
        <EvoraLoginCinema>
        <div className="evora28-login" data-theme={darkMode ? "dark" : "light"}>
            <div className="evora28-ambient" aria-hidden="true"><svg className="evora28-routes" viewBox="0 0 1200 650" fill="none"><g stroke="currentColor" strokeWidth="1.1">{Array.from({length:7},(_,i)=><path key={i} d={`M-70 ${480+i*24} C300 ${80+i*28} 550 ${710+i*9} 1280 ${40+i*32}`}/>)}</g></svg></div>
            <DemoModeBanner />
            <header className="evora28-header">
                <span className="evora28-header-label">Odak Lojistik <span aria-hidden="true">/</span> Kurumsal uygulamalar</span>
                <button type="button" className="evora28-theme" onClick={toggleDarkMode} aria-label={darkMode ? "Açık temaya geç" : "Koyu temaya geç"}>{darkMode ? <Sun size={19}/> : <Moon size={19}/>} {darkMode ? "Açık tema" : "Koyu tema"}</button>
            </header>
            <main className="evora28-main">
                <section className="evora28-story" aria-label="EVORA">
                    <EvoraBrand variant="hero"/>
                    <div className="evora28-story-copy"><span className="evora28-eyebrow">Evrak · Tahakkuk · Kargo</span><h2>Her süreç, tek akış.</h2><p>Evrak ve finansal operasyonlarınızı tek çalışma alanından yönetin.</p></div>
                </section>
                <section className="evora28-auth" aria-labelledby="evora28-heading">
                    <h1 id="evora28-heading">Hoş geldiniz.</h1>
                    <p className="evora28-subtitle">Çalışma alanınıza erişmek için giriş yapın.</p>
                    <form className={`evora28-form ${shake ? "evora28-shake" : ""}`} onSubmit={handleSubmit} aria-busy={loading}>
                        <div className="evora28-group"><label htmlFor="username">E-posta / Tahakkuk kullanıcı adı</label><div className="evora28-field"><UserRound size={20} aria-hidden="true"/><input id="username" type="text" autoComplete="username" value={kullaniciAdi} onChange={e=>setKullaniciAdi(e.target.value)} placeholder="Kurumsal e-posta adresiniz" required disabled={loading}/></div></div>
                        <div className="evora28-group"><label htmlFor="password">Şifre</label><div className="evora28-field"><LockKeyhole size={20} aria-hidden="true"/><input id="password" type={type} autoComplete="current-password" value={sifre} onChange={e=>setSifre(e.target.value)} onKeyDown={onPasswordKey} onKeyUp={onPasswordKey} onBlur={()=>setCapsLockOn(false)} placeholder="Şifreniz" required disabled={loading}/><button type="button" className="evora28-reveal" onClick={()=>setType(t=>t==="password"?"text":"password")} aria-label={type==="password"?"Şifreyi göster":"Şifreyi gizle"} aria-pressed={type!=="password"}>{type==="password"?<Eye size={19}/>:<EyeOff size={19}/>}</button></div></div>
                        {capsLockOn && <div className="evora28-caps" role="status"><AlertCircle size={16}/> Caps Lock açık</div>}
                        <label className="evora28-remember"><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)} disabled={loading}/> Giriş bilgilerimi hatırla (yalnızca ad / e-posta)</label>
                        {mesaj && <div className="evora28-error" role="alert"><AlertCircle size={18}/><span>{mesaj}</span></div>}
                        <button className="evora28-submit" type="submit" disabled={!canSubmit}>{loading ? <><span className="evora28-spinner"/> Giriş yapılıyor...</> : <>Giriş yap <ArrowRight size={19}/></>}</button>
                    </form>
                    <p className="evora28-help">Erişim sorunu mu yaşıyorsunuz? <strong>Sistem yöneticinizle iletişime geçin.</strong></p>
                </section>
            </main>
            {loading && <EvoraLoading message="Oturum açılıyor…" detail="Hesap ve yetki bilgileri kontrol ediliyor." />}
            <footer className="evora28-footer"><span>© {new Date().getFullYear()} Odak Lojistik</span><span>EVORA · Kurumsal kullanım</span></footer>
        </div>
        </EvoraLoginCinema>
    );
}
