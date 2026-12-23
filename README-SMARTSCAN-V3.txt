EVORA SmartScan V3
Guncelleme: QR verisi gecersiz JSON olsa da dogrulanmis etiketli alanlari kurtarma;
basili gonderici VKN ve irsaliye bilgisi, arac plaka OCR; genel Sefer/Nakliye/Tasima
No aramasi (iki OCR okumasi ayni olmali); PEPSICO ilk tanimi; bilinmeyen musteride
belgedeki unvan ipucu; daha once onaylanan VKN/proje eslesmesini hatirlama.
Mevcut customer config, scans, output, Python ortam ve veritabani korunur.
Panelin V2 entegrasyonu kurulu olmalidir. Bu paket EvrakEkle.js degistirmez.
BASLAT.cmd acik ise Ctrl+C ile kapat, ZIP'i my-fullstack-app ana klasorune
cikart, yeniden baslat. Yeni eslesme koduyla EVORA'da baglan.
Yeni tarama gerektirmeden en son PDF icin:
cd "$HOME\my-fullstack-app\evora-smartscan"
.\TEST.cmd
Veya EVORA panelinden ayni PDF'yi yerel servise yukle.
Onay verilmeden kayit/XP veya coin islemi yapilmaz.
Test: gercek 5 gorsel otomatik okundu, PEPSICO 3 kesin + REKA 1 oneri.
Onceki 10 sayfa PDF testi 1 kesin + 3 oneri, 1 mukerrer, 0 kontrol.
Bu iki gercek ornek birlikte 14 sayfa, 13 belge, 4 kesin + 3 oneri.
10 Python birim testi ve proje hafizasi testi basarili.
Windows'taki ZXing/Tesseract tekrar taramasi kullanici tarafinda dogrulanmali.
Tum musteri belge bicimlerinin taninmasi garanti degildir. Bilinmeyen ve
celiskili durumlar icin mevcut kontrol akisi korunmustur.
