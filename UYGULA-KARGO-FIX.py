"""Apply only the EVORA cargo input and acknowledgement repair to the reviewed source revision."""
from pathlib import Path
from datetime import datetime
import hashlib
import shutil
import sys
import os

root=Path(__file__).resolve().parent
src=root/'client'/'src'
pkg=root/'evora-kargo-fix'/'files'
expected={
    'KargoBilgisiEkle.js':'bd53f0b48982132b9c362c0590dcb3e029528cc3d90a602725b51539c56dcfe1',
    'EvoraRewards.js':'546a680c001fe1c25183ce1ef401a0ef31673b0982cf02320bbb986424fd29e7',
    'EvoraCargoInputV131.mjs':None,
}
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
if not src.is_dir() or not pkg.is_dir():
    sys.exit('ZIP dosyasini my-fullstack-app ana klasorune cikartin.')
if any(not (pkg/name).is_file() for name in expected):
    sys.exit('Paket eksik. Degisiklik yapilmadi.')
if all((src/name).is_file() and sha(src/name)==sha(pkg/name) for name in expected):
    print('Kargo V131 kalici duzeltme zaten kurulu.');sys.exit(0)
for name,old in expected.items():
    t=src/name
    if old and (not t.is_file() or sha(t)!=old) and (not t.is_file() or sha(t)!=sha(pkg/name)):
        sys.exit(f'{name}: incelenen surumden farkli. Mevcut kodunuzu korumak icin hicbir dosya degistirilmedi.')
    if old is None and t.exists() and sha(t)!=sha(pkg/name):
        sys.exit(f'{name}: farkli dosya mevcut. Degisiklik yapilmadi.')
backup=root/('.evora-kargo-fix-v131-backup-'+datetime.now().strftime('%Y%m%d-%H%M%S-%f'))
backup.mkdir()
for name in expected:
    t=src/name
    if t.is_file():shutil.copy2(t,backup/name)
changed=[]
try:
    for name in expected:
        temp=src/(name+'.evora-v131.tmp')
        shutil.copy2(pkg/name,temp)
        os.replace(temp,src/name);changed.append(name)
        if sha(src/name)!=sha(pkg/name):raise RuntimeError('Dosya dogrulanamadi: '+name)
except Exception:
    for name in changed:
        if (backup/name).exists():shutil.copy2(backup/name,src/name)
        else:(src/name).unlink(missing_ok=True)
    raise
print('Kargo V131 duzeltmesi kuruldu.')
print('Yedek:',backup)
print('Supabase semasi, kargo listesi ve diger sayfalar degistirilmedi.')
print('Simdi client klasorunde npm run build calistirin.')
