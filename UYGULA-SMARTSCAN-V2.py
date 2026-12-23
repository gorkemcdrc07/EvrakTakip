from pathlib import Path
import datetime, shutil, sys
root=Path(__file__).resolve().parent
src=root/'client'/'src'/'EvrakEkle.js'
if not src.is_file():sys.exit('EvrakEkle.js bulunamadi. Bu dosya my-fullstack-app ana klasorunde olmali.')
raw=src.read_bytes()
bom=raw.startswith(b'\xef\xbb\xbf')
s=raw.decode('utf-8-sig')
if 'SMARTSCAN_V2_APPLY' in s:
    print('SmartScan V2 zaten entegre edilmis.');sys.exit(0)
imports="import EvoraBulkTripsV128 from './EvoraBulkTripsV128.js';"
status="    const statusText = partial?"
grid='                <div className="ev31-grid">'
for anchor in (imports,status,grid):
    if s.count(anchor)!=1:sys.exit('EvrakEkle.js beklenen yapida degil. Degisiklik yapilmadi: '+anchor)
nl='\r\n' if '\r\n' in s else '\n'
patch='''    // SMARTSCAN_V2_APPLY: reuse the existing save path; only fill project rows.
    const applyScanProjects = rows => {
        if(savingRef.current || partial || loading || loadError) return;
        if(pendingCoinRequest.current){notify('warning','Önce bekleyen güvenli kaydı tamamlayın.');return;}
        if(!Array.isArray(rows) || !rows.length || rows.some(r=>!projeler.some(p=>String(p.id)===String(r.projeid)) || !String(r.sefersayisi).trim() || !Number.isSafeInteger(Number(r.sefersayisi)) || Number(r.sefersayisi)<=0)){
            notify('warning','Tarama sonucu için geçerli projeleri ve adetleri seçin.');return;
        }
        const apply=()=>{setForm(f=>({...f,projeler:rows.map(r=>({projeid:String(r.projeid),sefersayisi:String(r.sefersayisi)}))}));notify('success','Akıllı tarama sonuçları projelere aktarıldı. Tarih ve lokasyonu kontrol edip kaydedin.');};
        if(form.projeler.some(p=>p.projeid||String(p.sefersayisi).trim())) ask('Tarama sonuçları aktarılsın mı?','Mevcut proje satırları tarama sonuçlarıyla değiştirilecek. Tarih, lokasyon ve sefer detayları korunur.','Projeleri aktar',apply);
        else apply();
    };
'''
s=s.replace(imports,imports+nl+"import EvoraSmartScan from './EvoraSmartScan.jsx';",1)
s=s.replace(status,patch.replace('\n',nl)+status,1)
s=s.replace(grid,'                <EvoraSmartScan projects={projeler} onApply={applyScanProjects} disabled={loading||saving||!!loadError||!!partial}/>'+nl+grid,1)
backup=src.with_name('EvrakEkle.js.smartscan-'+datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f')+'.bak')
shutil.copy2(src,backup)
src.write_bytes((b'\xef\xbb\xbf' if bom else b'')+s.encode('utf-8'))
print('SmartScan paneli eklendi. Yedek:',backup.name)
print('Mevcut kaydetme ve odul fonksiyonlari korunmustur.')
