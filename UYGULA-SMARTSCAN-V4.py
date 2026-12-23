from pathlib import Path
import datetime, shutil, sys
root=Path(__file__).resolve().parent
src=root/'client'/'src'/'EvrakEkle.js'
if not src.is_file():sys.exit('EvrakEkle.js bulunamadi. ZIP my-fullstack-app ana klasorune cikarilmali.')
raw=src.read_bytes()
bom=raw.startswith(b'\xef\xbb\xbf')
s=raw.decode('utf-8-sig')
if 'SMARTSCAN_V4_APPLY' in s:
    print('SmartScan V4 zaten entegre edilmis.');sys.exit(0)
nl='\r\n' if '\r\n' in s else '\n'
def replace(old,new):
    global s
    if s.count(old)!=1:sys.exit('Beklenen kod bulunamadi, dosya degistirilmedi: '+old)
    s=s.replace(old,new,1)
start='    // SMARTSCAN_V2_APPLY:'
end='    const statusText = partial?'
if s.count(start)!=1 or s.count(end)!=1 or s.index(start)>=s.index(end):
    sys.exit('V2/V3 entegrasyonu bulunamadi. EvrakEkle.js degistirilmedi.')
patch="""    // SMARTSCAN_V4_APPLY: populate the existing form only; no database writes.
    const applyScanProjects = (rows,meta={}) => {
        if(savingRef.current || partial || loading || loadError || pendingCoinRequest.current) return false;
        if(!Array.isArray(rows) || rows.some(r=>!r || (r.projeid===''&&r.sefersayisi===''?false:!projeler.some(p=>String(p.id)===String(r.projeid)) || !String(r.sefersayisi).trim() || !Number.isSafeInteger(Number(r.sefersayisi)) || Number(r.sefersayisi)<=0))) return false;
        const next=rows.length?rows.map(r=>({projeid:String(r.projeid),sefersayisi:String(r.sefersayisi)})):[{projeid:'',sefersayisi:''}];
        const signature=JSON.stringify(form.projeler);
        const safe=!form.projeler.some(p=>p.projeid||String(p.sefersayisi).trim())||signature===smartscanSnapshot.current;
        const apply=()=>{
            smartscanSnapshot.current=JSON.stringify(next);
            setForm(f=>({...f,projeler:next}));
            if(meta.onApplied)meta.onApplied();
        };
        if(!safe){
            if(meta.automatic)return false;
            ask('Tarama sonuçları aktarılsın mı?','Mevcut proje satırları değiştirilecek. Tarih, lokasyon ve sefer detayları korunur.','Projeleri aktar',apply);
            return 'confirm';
        }
        apply();return true;
    };
"""
s=s[:s.index(start)]+patch.replace('\n',nl)+s[s.index(end):]
replace('    const [draftReady,setDraftReady] = useState(false);','    const [draftReady,setDraftReady] = useState(false);'+nl+'    const smartscanSnapshot=useRef(null);'+nl+'    const [smartscanGeneration,setSmartscanGeneration]=useState(0);')
replace('const clearDraft = () => { setForm(emptyForm());','const clearDraft = () => { smartscanSnapshot.current=null; setSmartscanGeneration(n=>n+1); setForm(emptyForm());')
replace('<EvoraSmartScan projects={projeler} onApply={applyScanProjects}', '<EvoraSmartScan key={smartscanGeneration} projects={projeler} onApply={applyScanProjects}')
backup=src.with_name('EvrakEkle.js.smartscan-v4-'+datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f')+'.bak')
shutil.copy2(src,backup)
src.write_bytes((b'\xef\xbb\xbf' if bom else b'')+s.encode('utf-8'))
print('SmartScan V4 otomatik proje aktarimi kuruldu. Yedek:',backup.name)
print('Mevcut kaydetme, lokasyon, sefer detaylari ve odul fonksiyonlari korunmustur.')
