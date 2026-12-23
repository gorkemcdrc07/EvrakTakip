EVORA SMARTSCAN V1.1 PATCH
my-fullstack-app klasorune cikart. Sadece motor, TEST baslaticisi ve testler guncellenir.
Mevcut scans, output, musteri kurallari ve sanal Python ortamina dokunulmaz.
Yeniden taramadan mevcut JSON sonucunu duzeltmek icin:
.\.venv\Scripts\python.exe .\engine\smartscan.py --report .\output\TEST-20261216-151437-sonuc.json
Veya yeniden PDF analizi icin .\TEST.cmd.
Mukerrer taramalardaki tek haneli uyumsuzluk ancak ayni belgenin baska
kopyasi ve ayni musteri/sevk tarih/saatine ait en az iki bagimsiz belge
ile desteklenirse duzeltilir. Kanit yetersizse kontrol listesine gider.
Orijinal OCR degeri JSON icinde saklanir. Veri tabani kaydi yoktur.
Alti birim testi ve bildirilen Windows hatasinin reproduksiyonu basarili.
Windows fiziksel tarama ve yeni paket henuz kullanici bilgisayarinda test edilmedi.
