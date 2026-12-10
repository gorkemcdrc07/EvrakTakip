import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, AlertCircle, Eye, EyeOff, LockKeyhole, Moon, Sun, UserRound } from "lucide-react";
import { supabase } from "./supabaseClient";
import DemoModeBanner from "./components/DemoModeBanner";
import useDarkMode from "./hooks/useDarkMode";
import { touchActivity, logAudit } from "./services/operationsHub";
import "./ets-login-v25.css";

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
        <div className="ets25-login" data-theme={darkMode ? "dark" : "light"}>
            <DemoModeBanner />
            <div className="ets25-shell">
                <aside className="ets25-brand-panel" aria-label="ETS Evrak Takip Sistemi">
                    <div className="ets25-brand-top"><span className="ets25-brand-dot"/> ODAK LOJİSTİK <span className="ets25-brand-divider"/> DİJİTAL OPERASYON</div>
                    <div className="ets25-brand-center">
                        <picture className="ets25-logo">
                            <source media="(prefers-reduced-motion: reduce)" srcSet="/ets-v24-login.png" />
                            <img src="/ets-v24-login.gif" alt="ETS – Evrak Takip Sistemi" draggable={false} />
                        </picture>
                        <p>Evrakların her adımı, tek merkezde.</p>
                    </div>
                    <div className="ets25-brand-bottom"><span><i/> Evrak · Kargo · Tahakkuk</span><span>ETS / 2026</span></div>
                </aside>
                <main className="ets25-main">
                    <div className="ets25-top"><span>ÇALIŞMA ALANI</span><button type="button" className="ets25-theme" onClick={toggleDarkMode} aria-label={darkMode ? "Açık temaya geç" : "Koyu temaya geç"} title={darkMode ? "Açık temaya geç" : "Koyu temaya geç"}>{darkMode ? <Sun size={19}/> : <Moon size={19}/>}</button></div>
                    <div className="ets25-form-wrap">
                        <div className="ets25-intro"><div className="ets25-kicker">KURUMSAL GİRİŞ</div><h1>Hoş geldiniz.</h1><p>Hesabınızla giriş yaparak operasyonlarınıza devam edin.</p></div>
                        <form className={`ets25-form ${shake ? "ets25-shake" : ""}`} onSubmit={handleSubmit} aria-busy={loading}>
                            <div className="ets25-field-group"><label htmlFor="username">Kullanıcı adı</label><div className="ets25-field"><UserRound size={19} aria-hidden="true"/><input id="username" type="text" autoComplete="username" value={kullaniciAdi} onChange={e=>setKullaniciAdi(e.target.value)} placeholder="Kullanıcı adınız" required disabled={loading}/></div></div>
                            <div className="ets25-field-group"><label htmlFor="password">Şifre</label><div className="ets25-field"><LockKeyhole size={19} aria-hidden="true"/><input id="password" type={type} autoComplete="current-password" value={sifre} onChange={e=>setSifre(e.target.value)} onKeyDown={onPasswordKey} onKeyUp={onPasswordKey} onBlur={()=>setCapsLockOn(false)} placeholder="Şifreniz" required disabled={loading}/><button type="button" className="ets25-reveal" onClick={()=>setType(t=>t==="password"?"text":"password")} aria-label={type==="password"?"Şifreyi göster":"Şifreyi gizle"} aria-pressed={type!=="password"}>{type==="password"?<Eye size={19}/>:<EyeOff size={19}/>}</button></div></div>
                            {capsLockOn && <div className="ets25-caps" role="status"><AlertCircle size={16}/> Caps Lock açık</div>}
                            <label className="ets25-remember"><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)} disabled={loading}/> Kullanıcı adımı hatırla</label>
                            {mesaj && <div className="ets25-error" role="alert"><AlertCircle size={19}/><span>{mesaj}</span></div>}
                            <button className="ets25-submit" type="submit" disabled={!canSubmit}>{loading ? <><span className="ets25-spinner"/> Giriş yapılıyor...</> : <>Giriş yap <ArrowRight size={19}/></>}</button>
                        </form>
                        <div className="ets25-help"><span>Hesabınıza erişemiyor musunuz?</span><p>Sistem yöneticinizle iletişime geçin.</p></div>
                    </div>
                    <footer className="ets25-footer"><span>© {new Date().getFullYear()} Odak Lojistik</span><span><LockKeyhole size={13}/> Kurumsal erişim</span></footer>
                </main>
            </div>
        </div>
    );
}
