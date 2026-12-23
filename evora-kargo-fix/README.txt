EVORA KARGO V131 - KALICI JSON VE KAYIT DOGRULAMA DUZELTMESI
Incelenen revizyon: KargoBilgisiEkle.js (11.12.2026), EvoraRewards.js (16.12.2026).

KURULUM:
1. ZIP'i my-fullstack-app ana klasorune cikartin.
2. Ana klasorde py .\UYGULA-KARGO-FIX.py
3. cd .\client; npm run build
4. Gelistirme sunucusunu gerekirse yeniden baslatin, sayfayi yenileyin.

Duzeltilen kesin sorun: onceki barkod girisi ilk kapanan } karakterinde
ic ice JSON verisini kesiyordu; EVORA_CARGO_V1 tam kargo kopyalari tek irsaliye
barkodu olarak yorumlaniyordu. Yeni parser dis nesnenin kapanisini bulur,
tam kargo kopyasini tum alanlara aktarir, eksik JSON'u form verisine yazmaz.
Mevcut taslak varsa kullanici onayi ister. Evrak sayisini ve numaralari korur.
Panoya erisim engellenirse ham JSON'u acan prompt yerine guvenli kopyalama
denenir; okunamiyorsa barkod alaninda Ctrl+V yolu bildirilir.
Guvenli RPC isteginin kimligi, orijinal form ve ekstra adet oturum taslaginda
saklanir. Belirsiz sonucta ayni id ile tekrar dogrulanir; yeni kayit baslatilmaz.
Odul animasyonu/cuzdan yenileme ya da audit hatasi, onaylanmis kargo kaydini
basarisiz olarak gostermemelidir. Yetki ve mevcut coin tutarlari korunur.
Dogrulanmis kayit yolunda sunucu tarafindaki mevcut RPC'nin idempotent
davranisina dayanilir; dogrudan insert yapan diger roller icin veritabani
seviyesinde yeni benzersizlik kurali EKLENMEDI.

Test:
node .\evora-kargo-fix\tests\test-cargo.mjs
node .\evora-kargo-fix\tests\test-receipt.mjs
Orijinal kullanici ornegi ile model ve mock component testleri gecildi;
dagitilan testler anonimlestirilmis ornek kullanir.
Tam React derleme, gercek cihaz ve canli Supabase RPC testi yerel ortamda
yapilmalidir. Bagli projelerden EVORA veritabanina erisilemediginden DB'de
degisiklik veya yeni test kaydi yapilmadi. Eger hata devam ederse toast'taki
gercek hata ve (varsa) kodu gonderin. Verilen JSON hata mesaji degildir.
Yedekler .evora-kargo-fix-v131-backup-... altindadir.
