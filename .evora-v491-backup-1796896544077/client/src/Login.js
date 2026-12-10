import { EvoraLoading, evoraToast } from "./EvoraFeedback";
import EvoraBrand from "./EvoraBrand";
import "./evora-login.css";
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, AlertCircle, Eye, EyeOff, LockKeyhole, Moon, Sun, UserRound } from "lucide-react";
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
            const { data, error } = await supabase
                .from("login")
                .select("*")
                .eq("kullaniciAdi", kullaniciAdi.trim())
                .eq("sifre", sifre);
            if (error) throw error;
            if (!data || data.length === 0) {
                setMesaj("Hatalı kullanıcı adı veya şifre.");
                setShake(true);
                window.setTimeout(() => setShake(false), 520);
                return;
            }

            let accessRow = null;
            try {
                const { data: accessData } = await supabase
                    .from("app_user_access")
                    .select("active,role")
                    .eq("username", kullaniciAdi.trim().toLocaleLowerCase("tr-TR"))
                    .maybeSingle();
                accessRow = accessData;
            } catch (accessError) {
                console.warn("Yetki profili okunamadı, eski login akışı devam ediyor.", accessError);
            }

            if (accessRow?.active === false) {
                setMesaj("Kullanıcı hesabınız pasif durumda. Yöneticinizle iletişime geçin.");
                setShake(true);
                window.setTimeout(() => setShake(false), 520);
                return;
            }

            if (remember) localStorage.setItem("remember_username", kullaniciAdi.trim());
            else localStorage.removeItem("remember_username");

            localStorage.setItem("auth", "true");
            localStorage.setItem("username", kullaniciAdi.trim().toLocaleLowerCase("tr-TR"));
            localStorage.setItem("ad", data[0].kullanici ?? kullaniciAdi);
            localStorage.setItem("role", accessRow?.role || (kullaniciAdi.trim().toLocaleLowerCase("tr-TR") === "admin" ? "admin" : "user"));
            await touchActivity("login", true);
            await logAudit("Sisteme giriş yaptı", "session", kullaniciAdi.trim(), null, null, "/login");
            evoraToast("success", "Çalışma alanınız hazır.", "EVORA’ya hoş geldiniz");
            navigate("/anasayfa");
        } catch (err) {
            console.error(err);
            setMesaj(/restricted|exceed|payment required|402/i.test(String(err?.message || "")) ? "Veritabanı kullanım kotası nedeniyle geçici olarak erişime kapalı. Yöneticinizle iletişime geçin." : "Bağlantı sırasında bir sorun oluştu. Lütfen tekrar deneyin.");
            setShake(true);
            window.setTimeout(() => setShake(false), 520);
        } finally {
            setLoading(false);
        }
    };


    return (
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
                        <div className="evora28-group"><label htmlFor="username">Kullanıcı adı</label><div className="evora28-field"><UserRound size={20} aria-hidden="true"/><input id="username" type="text" autoComplete="username" value={kullaniciAdi} onChange={e=>setKullaniciAdi(e.target.value)} placeholder="Kullanıcı adınız" required disabled={loading}/></div></div>
                        <div className="evora28-group"><label htmlFor="password">Şifre</label><div className="evora28-field"><LockKeyhole size={20} aria-hidden="true"/><input id="password" type={type} autoComplete="current-password" value={sifre} onChange={e=>setSifre(e.target.value)} onKeyDown={onPasswordKey} onKeyUp={onPasswordKey} onBlur={()=>setCapsLockOn(false)} placeholder="Şifreniz" required disabled={loading}/><button type="button" className="evora28-reveal" onClick={()=>setType(t=>t==="password"?"text":"password")} aria-label={type==="password"?"Şifreyi göster":"Şifreyi gizle"} aria-pressed={type!=="password"}>{type==="password"?<Eye size={19}/>:<EyeOff size={19}/>}</button></div></div>
                        {capsLockOn && <div className="evora28-caps" role="status"><AlertCircle size={16}/> Caps Lock açık</div>}
                        <label className="evora28-remember"><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)} disabled={loading}/> Kullanıcı adımı hatırla</label>
                        {mesaj && <div className="evora28-error" role="alert"><AlertCircle size={18}/><span>{mesaj}</span></div>}
                        <button className="evora28-submit" type="submit" disabled={!canSubmit}>{loading ? <><span className="evora28-spinner"/> Giriş yapılıyor...</> : <>Giriş yap <ArrowRight size={19}/></>}</button>
                    </form>
                    <p className="evora28-help">Erişim sorunu mu yaşıyorsunuz? <strong>Sistem yöneticinizle iletişime geçin.</strong></p>
                </section>
            </main>
            {loading && <EvoraLoading message="Oturum açılıyor…" detail="Hesap ve yetki bilgileri kontrol ediliyor." />}
            <footer className="evora28-footer"><span>© {new Date().getFullYear()} Odak Lojistik</span><span>EVORA · Kurumsal kullanım</span></footer>
        </div>
    );
}
