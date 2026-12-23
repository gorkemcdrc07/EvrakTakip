EVORA SMARTSCAN V4 - OTOMATIK PROJE VE SEFER AKTARIMI
Mevcut V2/V3 kurulumu olan my-fullstack-app icin guncelleme.

1. Acik BASLAT.cmd penceresini Ctrl+C ile kapatin.
2. ZIP'i my-fullstack-app ana klasorune cikartin (Expand-Archive -Force).
3. Proje ana klasorunde:
   & ".\evora-smartscan\.venv\Scripts\python.exe" ".\UYGULA-SMARTSCAN-V4.py"
4. evora-smartscan klasorunde BASLAT.cmd calistirin. Konsolda 4.0 gorunmeli.
5. React gelistirme sunucusunu yenileyip Evrak Ekle > Akilli Tarama panelini acin.
   Yeni eslesme koduyla baglanin.
6. Ilk testte mevcut proje taslagi bos olsun. En son PDF'yi yeniden yukleyin
   (eski JSON'u kullanmayin: okunamayan QR/Sefer No bilgisini JSON tek basina kurtaramaz).

Isim eslesmesi: once kullanicinin daha once sectigi VKN/proje, sonra marka
takma adlari, Turkce karakter/uzun unvan normalizasyonu ve guvenli benzerlik.
KIPAS KAGIT -> KIPAS, REKA OIL -> REKA, PEPSICO -> PEPSI.
Birden fazla yakin proje varsa yanlis secim yerine kontrol bekler.
Sonuc gelince Projeler alanina secilen proje ID ve sefer adedi otomatik yazilir.
Ayni proje icin sayilar birlestirilir. Mükerrer irsaliye sayilmaz.
Belirsiz musteri/sefer adetleri panelde elle duzeltilir. Bekleyen satir varsa
formda bos proje satiri birakilir; boylece eksik toplamin kaydi engellenir.
0 adedi, ancak kullanici acikca girerse ilgili satiri haric tutar.
Mevcut elle girilmis proje taslagi otomatik ezilmez; aktarim butonu ile onay istenir.
Bir sonraki tarama, onceki otomatik taslagi (degistirilmediyse) yeniler, ustune eklemez.
Kullanici proje secimini VKN bazinda tarayicida hatirlar. PDF yerel bilgisayarda kalir.
Tarih, lokasyon, sefer detaylari, Supabase kaydetme ve XP/coin mantigi korunur.
Proje sayilari on doldurulur; veritabanina ancak normal Evrak Kaydet ile yazilir.
KUR.cmd, venv, scans, output, mevcut config/customers.json dosyalari degistirilmez.
Kontrol: 10 Python testi, isim eslesmesi ve 14 sayfalik gercek rapor testi basarili.
4 proje 7 sefer: REKA 1, KIPAS 2, DILEXA 1, PEPSI 3; ornek proje adlariyla.
Windows'ta React ve fiziksel tarayici testi kullanici tarafinda yapilmalidir.
