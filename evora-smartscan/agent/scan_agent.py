"""Local, paired EVORA scan bridge. No internet API or database access."""
import argparse, json, os, re, secrets, subprocess, sys, threading, time, uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'engine'))
import smartscan
HOST='127.0.0.1'; PORT=8765
MAX_PDF=65*1024*1024;MAX_PAGES=500
KEY=secrets.token_urlsafe(18)
ORIGINS={'http://localhost:3000','http://127.0.0.1:3000','http://localhost:5173','http://127.0.0.1:5173'}
JOBS={}; LOCK=threading.Lock()
ACTIVE={'queued','scanning','reading'}

def naps_path():
    custom=os.environ.get('EVORA_NAPS2')
    candidates=[Path(custom)] if custom else []
    candidates += [Path(os.environ.get('ProgramFiles',r'C:\Program Files'))/'NAPS2'/'NAPS2.Console.exe']
    for p in candidates:
        if p.is_file():return p
    folder=Path(os.environ.get('ProgramFiles',r'C:\Program Files'))/'NAPS2'
    if folder.is_dir():
        found=next(folder.rglob('NAPS2.Console.exe'),None)
        if found:return found
    raise RuntimeError('NAPS2 Console bulunamadı.')

def list_devices():
    p=subprocess.run([str(naps_path()),'--listdevices','--driver','twain'],capture_output=True,text=True,errors='replace',timeout=25)
    if p.returncode:raise RuntimeError('TWAIN cihaz listesi alınamadı.')
    return [line.strip() for line in p.stdout.splitlines() if line.strip()]

def update(jid,**data):
    with LOCK:JOBS[jid].update(data)

def reserve():
    with LOCK:
        if any(j['status'] in ACTIVE for j in JOBS.values()):return None
        # Keep latest result briefly in RAM. PDFs and result files remain local.
        for old in list(JOBS):del JOBS[old]
        jid=uuid.uuid4().hex
        JOBS[jid]={'id':jid,'status':'queued','current':0,'total':0,'message':'İşlem hazırlanıyor.'}
        return jid

def run_job(jid,pdf,device=None):
    try:
        if device:
            update(jid,status='scanning',message='Tarayıcı evrakları çekiyor.')
            p=subprocess.run([str(naps_path()),'-o',str(pdf),'--noprofile','--driver','twain','--device',device,'--source','feeder','--dpi','300','--pagesize','a4','--bitdepth','gray','--verbose'],capture_output=True,timeout=600)
            if p.returncode or not pdf.is_file():raise RuntimeError('Fiziksel tarama tamamlanamadı. Kağıtları ve tarayıcıyı kontrol edin.')
        qr=smartscan.QR();smartscan.TESS=smartscan.locate_ocr()
        pages=[]
        with smartscan.fitz.open(pdf) as doc:
            if doc.needs_pass:raise RuntimeError('Şifreli PDF desteklenmiyor.')
            total=len(doc)
            if not 1<=total<=MAX_PAGES:raise RuntimeError(f'PDF 1–{MAX_PAGES} sayfa olmalı.')
            update(jid,status='reading',total=total,message='QR ve OCR ile belge tanıma.')
            for i,page in enumerate(doc,1):
                pages.append(smartscan.process_page(smartscan.page_image(page,doc),i,qr))
                update(jid,current=i,message=f'{i}/{total} sayfa okundu.')
        report=smartscan.summarize(pages);report['qr_backend']=qr.backend
        out=ROOT/'output'/f'{pdf.stem}-sonuc.json';out.parent.mkdir(exist_ok=True)
        out.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
        update(jid,status='done',report=report,message='Sayım tamamlandı. Sonucu kontrol edin.')
    except Exception as exc:
        update(jid,status='error',message=str(exc)[:400])

class API(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def setup(self):
        super().setup(); self.connection.settimeout(45)
    def origin(self):return self.headers.get('Origin','')
    def allowed(self):
        return self.origin() in ORIGINS and self.headers.get('Host','')==f'{HOST}:{PORT}'
    def reply(self,status,data=None):
        b=b'' if status==204 else json.dumps(data if data is not None else {},ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        if self.allowed():
            self.send_header('Access-Control-Allow-Origin',self.origin())
            self.send_header('Vary','Origin')
            self.send_header('Access-Control-Allow-Methods','GET, POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers','Content-Type, X-Evora-Scan-Key')
            if self.headers.get('Access-Control-Request-Private-Network')=='true':
                self.send_header('Access-Control-Allow-Private-Network','true')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Type','application/json; charset=utf-8')
        self.send_header('Content-Length',str(len(b)));self.end_headers()
        if self.command!='OPTIONS':self.wfile.write(b)
    def authorize(self):
        if not self.allowed():self.reply(403,{'error':'Bu EVORA adresi izinli değil.'});return False
        if not secrets.compare_digest(self.headers.get('X-Evora-Scan-Key','').encode('utf-8'),KEY.encode('utf-8')):
            self.reply(401,{'error':'Eşleştirme kodu geçersiz.'});return False
        return True
    def do_OPTIONS(self):
        if not self.allowed():self.reply(403);return
        self.reply(204)
    def do_GET(self):
        if not self.authorize():return
        if self.path=='/v1/health':self.reply(200,{'ok':True,'version':'4.0'});return
        if self.path=='/v1/devices':
            try:self.reply(200,{'devices':list_devices()})
            except Exception as e:self.reply(503,{'error':str(e)})
            return
        m=re.fullmatch(r'/v1/jobs/([a-f0-9]{32})',self.path)
        if m:
            with LOCK:job=dict(JOBS.get(m.group(1),{}))
            self.reply(200 if job else 404,job or {'error':'İşlem bulunamadı.'});return
        self.reply(404,{'error':'İşlem bulunamadı.'})
    def do_POST(self):
        if not self.authorize():return
        if self.path not in ('/v1/scan','/v1/pdf'):self.reply(404);return
        try:n=int(self.headers.get('Content-Length','0'))
        except ValueError:self.reply(400,{'error':'Geçersiz veri.'});return
        maxsize=MAX_PDF if self.path=='/v1/pdf' else 4096
        if n<=0 or n>maxsize:self.reply(413,{'error':'Dosya boyutu sınırı aşıldı veya boş.'});return
        try:
            body=self.rfile.read(n)
            if len(body)!=n:raise ValueError('Eksik veri.')
            device=None
            if self.path=='/v1/scan':
                device=json.loads(body).get('device')
                if not isinstance(device,str) or device not in list_devices():raise ValueError('Bağlı TWAIN cihazı seçin.')
            elif not body.startswith(b'%PDF-'):raise ValueError('Geçerli PDF seçin.')
            jid=reserve()
            if not jid:self.reply(409,{'error':'Başka bir tarama devam ediyor.'});return
            folder=ROOT/'scans';folder.mkdir(exist_ok=True)
            pdf=folder/(time.strftime('SCAN-%Y%m%d-%H%M%S-')+jid[:8]+'.pdf')
            try:
                if not device:pdf.write_bytes(body)
                threading.Thread(target=run_job,args=(jid,pdf,device),daemon=True).start()
            except Exception as e:
                update(jid,status='error',message=str(e));raise
            self.reply(202,{'id':jid})
        except Exception as e:self.reply(400,{'error':str(e)[:400]})

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--origin',action='append',default=[])
    args=parser.parse_args()
    for origin in args.origin:
        u=urlsplit(origin)
        if u.scheme not in ('https','http') or not u.netloc or u.path or u.query or u.fragment or u.username or u.password:
            parser.error('Origin yalnizca http(s)://alanadi[:port] olmali.')
        if u.scheme=='http' and u.hostname not in ('localhost','127.0.0.1'):parser.error('Uzak origin HTTPS olmali.')
        ORIGINS.add(origin)
    smartscan.locate_ocr();smartscan.QR()
    server=ThreadingHTTPServer((HOST,PORT),API)
    print('EVORA SMARTSCAN 4.0 | Yerel servis hazir.',flush=True)
    print('Eslesme kodu: '+KEY,flush=True)
    print('Izinli adresler: '+', '.join(sorted(ORIGINS)),flush=True)
    print('Bu pencere acik kalsin. Kapatmak icin Ctrl+C.',flush=True)
    try:server.serve_forever()
    except KeyboardInterrupt:server.server_close()
