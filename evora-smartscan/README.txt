EVORA SmartScan V1 - Yerel tanima ve sayim testi

Bu paket mevcut EVORA (React / Supabase) dosyalarini degistirmez.
BAPSIS baglantisi, dis AI API veya veri tabani yazma yoktur.
Pdf ve ciktilar kullanicinin bilgisayarinda kalir. Kurulum asamasinda
Python paketlerini internetten indirir.

KURULUM
1) ZIP icindeki evora-smartscan klasorunu my-fullstack-app altina cikart.
   Var olan scans klasorunu ve PDF'lerini silme.
2) Windows icin Tesseract OCR 5 x64 kurulu degilse:
   https://github.com/UB-Mannheim/tesseract/wiki
   Tesseract belgelerinde onerilen UCUNCU TARAF Windows kurulumudur.
   English (eng) dil verisini kur; varsayilan klasor yeterlidir.
   Farkli konumda ise EVORA_TESSERACT ortam degiskenine EXE yolunu ver.
3) PowerShell:
   cd "$HOME\my-fullstack-app\evora-smartscan"
   .\KUR.cmd
4) Once mevcut PDF'de dene:
   .\TEST.cmd
   veya .\TEST.cmd "C:\tam\dosya.pdf"
5) Yeni fiziksel test icin .\TARA.cmd. NAPS2 ve TWAIN surucusu gerekir.
   Cihaz listesinden secerek ADF, 300 DPI, gri ton, tek tarafli tarar.

SONUC
output klasorunde JSON raporu: sayfa bazli VKN, irsaliye, ETTN,
nakliye no, plaka, tarih, kaynak, mukerrer eslesmesi, sefer gruplari.
QR okumasi basarisizsa tanimli VKN icin belge basligi OCR ile okunur.
DILEXA nakliye no: etiketli tablo hucresi, birden fazla OCR okumasiyla.
REKA/KIPAS: plaka + tarih sadece ONERI; ayni arac ayni gun tekrar
sefer yapabilir. Mukkerrerler ayni ETTN veya VKN + irsaliye no.
Taninmayan VKN veya okunamayan alan KONTROL olarak listelenir.
Kimlik okunamayan sayfalarda benzersiz belge adedi ust sinir olabilir.
Bu V1 otomatik veritabani kaydi yapmaz. EVORA ekrani sonraki adimdir.
Musteri adlari config/customers.json icinde ilk uc musteriyle tanimli.
Yeni musteri ve farkli belge formatlari icin kural test edilmelidir.

Not: PDF tarama testi bu bilgisayarda yapilmalidir.

DOGRULANAN V1 TESTI
Gercek 10 sayfalik NAPS2 PDF: 9 benzersiz belge, 1 mukerrer.
REKA OIL 1 oneri, KIPAS KAGIT 2 oneri, DILEXA 1 kesin sefer.
Linux test ortami: ZBar ve Tesseract; Windows ZXing ve fiziksel
tarayici bu paketle henuz test edilmedi. Uc birim testi basarili.
Uretim veya dagitimdan once kutuphane lisanslari ve uyumluluk incelenmeli.
