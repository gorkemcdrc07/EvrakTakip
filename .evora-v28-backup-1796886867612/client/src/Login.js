import EvoraBrand from "./EvoraBrand";
import "./evora-login.css";
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, AlertCircle, Eye, EyeOff, LockKeyhole, Moon, Sun, UserRound } from "lucide-react";
import { supabase } from "./supabaseClient";
import DemoModeBanner from "./components/DemoModeBanner";
import useDarkMode from "./hooks/useDarkMode";
import { touchActivity, logAudit } from "./services/operationsHub";
import "./ets-login-v26.css";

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
        <div className="ets26-login evora-login" data-theme={darkMode ? "dark" : "light"}>
            <DemoModeBanner />
            <header className="ets26-header">
                <div className="ets26-company"><strong>EVORA</strong><span>Kurumsal operasyon platformu</span></div>
                <button type="button" className="ets26-theme" onClick={toggleDarkMode} aria-label={darkMode ? "Açık temaya geç" : "Koyu temaya geç"} title={darkMode ? "Açık temaya geç" : "Koyu temaya geç"}>{darkMode ? <Sun size={18}/> : <Moon size={18}/>}</button>
            </header>
            <main className="ets26-main">
                <section className="evora-brand-panel" aria-label="EVORA"><EvoraBrand variant="hero"/><div className="evora-brand-description"><span>EVRAK · TAHAKKUK · KARGO</span><h2>Operasyonun tek merkezi.</h2><p>Evrak ve finansal süreçler, birbiriyle bağlantılı.</p></div></section>
                <section className="ets26-card" aria-labelledby="ets26-heading">
                    <div className="ets26-content">
                        <h1 id="ets26-heading">Oturum aç</h1>
                        <p className="ets26-subtitle">EVORA hesabınızla çalışma alanınıza erişin.</p>
                        <form className={`ets26-form ${shake ? "ets26-shake" : ""}`} onSubmit={handleSubmit} aria-busy={loading}>
                            <div className="ets26-group"><label htmlFor="username">Kullanıcı adı</label><div className="ets26-field"><UserRound size={18} aria-hidden="true"/><input id="username" type="text" autoComplete="username" value={kullaniciAdi} onChange={e=>setKullaniciAdi(e.target.value)} placeholder="Kullanıcı adınız" required disabled={loading}/></div></div>
                            <div className="ets26-group"><label htmlFor="password">Şifre</label><div className="ets26-field"><LockKeyhole size={18} aria-hidden="true"/><input id="password" type={type} autoComplete="current-password" value={sifre} onChange={e=>setSifre(e.target.value)} onKeyDown={onPasswordKey} onKeyUp={onPasswordKey} onBlur={()=>setCapsLockOn(false)} placeholder="Şifreniz" required disabled={loading}/><button type="button" className="ets26-reveal" onClick={()=>setType(t=>t==="password"?"text":"password")} aria-label={type==="password"?"Şifreyi göster":"Şifreyi gizle"} aria-pressed={type!=="password"}>{type==="password"?<Eye size={18}/>:<EyeOff size={18}/>}</button></div></div>
                            {capsLockOn && <div className="ets26-caps" role="status"><AlertCircle size={16}/> Caps Lock açık</div>}
                            <label className="ets26-remember"><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)} disabled={loading}/> Kullanıcı adımı hatırla</label>
                            {mesaj && <div className="ets26-error" role="alert"><AlertCircle size={18}/><span>{mesaj}</span></div>}
                            <button className="ets26-submit" type="submit" disabled={!canSubmit}>{loading ? <><span className="ets26-spinner"/> Giriş yapılıyor...</> : <>Giriş yap <ArrowRight size={18}/></>}</button>
                        </form>
                        <div className="ets26-help">Giriş sorunu mu yaşıyorsunuz?<br/><span>Sistem yöneticinizle iletişime geçin.</span></div>
                    </div>
                </section>
            </main>
            <footer className="ets26-footer">© {new Date().getFullYear()} Odak Lojistik <span>·</span> Kurumsal kullanım</footer>
        </div>
    );
}
