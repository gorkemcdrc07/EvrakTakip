EVORA SmartScan V2 - Evrak Ekle entegrasyonu
V1.1 motorunun ve sanal Python ortaminin mevcut oldugu varsayilir.
ZIP my-fullstack-app ana klasorune cikartilir; scans/output/config degismez.
1. PowerShell: cd "$HOME\my-fullstack-app"
2. & ".\evora-smartscan\.venv\Scripts\python.exe" ".\UYGULA-SMARTSCAN-V2.py"
3. Ayrı PowerShell: cd "$HOME\my-fullstack-app\evora-smartscan"; .\BASLAT.cmd
   Yerel servis tarayici erisimini sadece 127.0.0.1:8765 TCP ile saglar.
   Eslesme kodu acik olan servis penceresinde yazilir.
   Varsayilan izinli origin: http://localhost:3000 ve 5173 (127.0.0.1 dahil).
4. EVORA client localde ac:
   cd "$HOME\my-fullstack-app\client"; npm start
5. Evrak Ekle > Akilli Tarama. Kodu gir, Baglan, tarayici sec, Taramayi baslat.
   Alternatif: mevcut PDF'yi yukle veya baglanti olmadan Sonuc JSON'u ac.
6. Projeleri ve adetleri kontrol et; her musteri satirini onayla.
   Projeler alanina aktar; tarih ve lokasyonu sec; mevcut Evraki kaydet butonunu kullan.
   Tarih, lokasyon ve sefer detaylari otomatik degistirilmez.
   Mevcut proje satirlari varsa degistirmeden once onay sorulur.
7. Kayit, coin/XP ve audit mantigi EvrakEkle.js icinde degismez.
   VKN->EVORA proje hafizasi mevcut tarayicida kullanici bazli saklanir.
   Yeni VKN'ler ilk defa elle eslestirilebilir; ozel sefer tanima kurali
   V1.1'de bulunmuyorsa adet kullanici kontrolune kalir.
   Supabase'de ortak hafiza ve cihazlara dagitim V2'de yoktur.
Canli ortami henuz test etme. Gerekirse onayli HTTPS origin'i --origin
https://GERCEK-DOMAIN ile BASLAT.cmd'ye ver. Tarayici yerel ag erisim izni
isteyebilir; sadece kendi EVORA adresi icin izin ver. Servis penceresi acik kalir.
Cihaz ve kullanici fiziksel tarama testi gerekir; gelistirme ortami ile
mevcut kodun tam npm build'i burada dogrulanmamistir.

Geri almak icin UYGULA-SMARTSCAN-V2.py tarafindan olusturulan 
EvrakEkle.js.smartscan-*.bak dosyasini EvrakEkle.js uzerine kopyala.
