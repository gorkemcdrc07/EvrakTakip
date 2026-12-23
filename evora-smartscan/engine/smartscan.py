"""Offline EVORA SmartScan V4. Read-only preview; no writes to EVORA."""
import argparse, ctypes as C, ctypes.util, io, json, os, re, shutil, subprocess, sys, unicodedata
from collections import defaultdict
from pathlib import Path
import pymupdf as fitz
import numpy as np
from PIL import Image, ImageOps

ROOT=Path(__file__).resolve().parents[1]
CONFIG=ROOT/'config'/'customers.json'
CUSTOMERS={
    '7280296953':{'name':'PEPSICO','rule':'transport','prefix':'PC5','layout':'sefer_no'},
    '7340632800':{'name':'REKA OIL','rule':'plate_date','prefix':'MML'},
    '5630626373':{'name':'KİPAŞ KAĞIT','rule':'plate_date','prefix':'BZ0'},
    '0910010625':{'name':'DİLEXA','rule':'transport','prefix':'DX0'}
}
if CONFIG.exists():
    CUSTOMERS.update(json.loads(CONFIG.read_text(encoding='utf-8-sig')))
TESS=None

def locate_ocr():
    candidates=[os.environ.get('EVORA_TESSERACT'), shutil.which('tesseract'),
                str(Path(os.environ.get('ProgramFiles',r'C:\Program Files'))/'Tesseract-OCR'/'tesseract.exe'),
                str(Path(os.environ.get('LOCALAPPDATA',''))/'Programs'/'Tesseract-OCR'/'tesseract.exe')]
    for c in candidates:
        if c and Path(c).is_file(): return c
    raise RuntimeError('Tesseract bulunamadı. README dosyasındaki kurulum adımını uygulayın.')

def norm(s):
    return ''.join(c for c in unicodedata.normalize('NFKD',s.replace('ı','i').replace('İ','I')) if not unicodedata.combining(c)).upper()
def ocr(im, mode=7, whitelist=None):
    global TESS
    if not TESS:TESS=locate_ocr()
    b=io.BytesIO(); im.save(b,format='PNG')
    cmd=[TESS,'stdin','stdout','-l','eng','--psm',str(mode)]
    if whitelist:cmd+=['-c','tessedit_char_whitelist='+whitelist]
    p=subprocess.run(cmd,input=b.getvalue(),capture_output=True,timeout=35,env={**os.environ,'OMP_THREAD_LIMIT':'1'})
    if p.returncode:raise RuntimeError(p.stderr.decode(errors='replace'))
    return p.stdout.decode('utf-8',errors='replace').strip()

def parse_qr_payload(raw):
    # Some real e-irsaliye QR strings are incorrectly serialized (e.g. an
    # extra quote between JSON fields). Recover *only* labelled, validated fields.
    try:
        obj=json.loads(raw)
        if isinstance(obj,dict):
            obj={str(k).lower():str(v or '').strip() for k,v in obj.items()}
            if obj.get('vkntckn') or obj.get('no') or obj.get('ettn'):return obj
    except (ValueError,TypeError):pass
    if not isinstance(raw,str) or len(raw)>12000:return {}
    if not raw.strip().startswith('{') or not raw.strip().endswith('}'):return {}
    rules={
        'vkntckn':r'\d{10}',
        'no':r'[A-Z0-9]{3}20\d{2}\d{9}',
        'ettn':r'[A-Fa-f0-9]{8}(?:-[A-Fa-f0-9]{4}){3}-[A-Fa-f0-9]{12}',
        'tarih':r'20\d{2}-\d{2}-\d{2}',
        'sevktarihi':r'20\d{2}-\d{2}-\d{2}',
        'sevkzamani':r'\d{2}:\d{2}:\d{2}',
        'plaka':r'\d{2}[A-Za-z]{1,3}\d{2,4}',
    }
    result={}
    for field,pattern in rules.items():
        matches=re.findall(r'"'+field+r'"\s*:\s*"('+pattern+r')"',raw,re.I)
        values=set(matches)
        if len(values)>1:return {}
        if values:result[field]=next(iter(values))
    if result.get('vkntckn') and result.get('no') and (result.get('ettn') or result.get('tarih')):
        result['_recovered']='1'
        return result
    return {}

class QR:
    def __init__(self):
        try:
            import zxingcpp
            self.zxing=zxingcpp; self.backend='ZXing-C++'; return
        except ImportError:
            self.zxing=None
        lib=ctypes.util.find_library('zbar')
        if not lib: raise RuntimeError('QR okuyucu bulunamadı. KUR.cmd dosyasını çalıştırın.')
        self.z=C.CDLL(lib); self.backend='ZBar'
        p=C.c_void_p;u=C.c_uint
        def bind(n,rt,*args):
            f=getattr(self.z,n);f.restype=rt;f.argtypes=list(args);return f
        self.new=bind('zbar_image_scanner_create',p);self.scanner=self.new()
        self.create=bind('zbar_image_create',p);self.format=bind('zbar_image_set_format',None,p,C.c_ulong)
        self.size=bind('zbar_image_set_size',None,p,u,u);self.data=bind('zbar_image_set_data',None,p,p,C.c_ulong,p)
        self.scan=bind('zbar_scan_image',C.c_int,p,p);self.first=bind('zbar_image_first_symbol',p,p)
        self.next=bind('zbar_symbol_next',p,p);self.get=bind('zbar_symbol_get_data',C.c_char_p,p)
        self.destroy=bind('zbar_image_destroy',None,p)
    def read(self,im):
        if self.zxing:
            return [r.text for r in self.zxing.read_barcodes(np.asarray(im),formats=self.zxing.BarcodeFormat.QRCode)]
        i=self.create();self.format(i,int.from_bytes(b'Y800','little'));self.size(i,*im.size)
        raw=im.tobytes();buf=C.create_string_buffer(raw);self.data(i,buf,len(raw),None)
        try:
            if self.scan(self.scanner,i)<=0:return []
            out=[];s=self.first(i)
            while s:
                v=self.get(s)
                if v:out.append(v.decode(errors='replace'))
                s=self.next(s)
            return out
        finally:self.destroy(i)
    def document(self,im):
        w,h=im.size
        crop=im.crop((int(w*.65),0,w,int(h*.35)))
        tight=im.crop((int(w*.63),0,w,int(h*.24)))
        for img in (tight,ImageOps.autocontrast(tight),tight.resize((tight.width*2,tight.height*2),Image.Resampling.BICUBIC),tight.point(lambda v:255 if v>160 else 0),crop,ImageOps.autocontrast(crop),im):
            for raw in self.read(img):
                obj=parse_qr_payload(raw)
                if obj:return obj
        return {}

def bands(a,th,gap=5):
    v=np.flatnonzero(a>th)
    return [(int(g[0]),int(g[-1])) for g in np.split(v,np.where(np.diff(v)>gap)[0]+1) if len(g)]

def table(im):
    # Read validated grid cells, not arbitrary digit sequences. Deskew crop first.
    w,h=im.size;r0=im.crop((int(w*.65),int(h*.19),int(w*.99),int(h*.40)))
    best=None
    for angle in np.arange(-2,2.01,.25):
        r=r0.rotate(float(angle),resample=Image.Resampling.BILINEAR,fillcolor=255)
        p=(np.asarray(r)<150).sum(axis=1)
        score=sum(sorted(p,reverse=True)[:35])
        if best is None or score>best[0]:best=(score,r)
    r=best[1]; m=np.asarray(r)<150
    ys=bands(m.sum(1),m.shape[1]*.38)
    xs=bands(m.sum(0),m.shape[0]*.25,6)
    # Select the strongest plausible central border; remove borders from OCR cells.
    mid=[x for x in xs if .32*m.shape[1]<sum(x)/2<.56*m.shape[1]]
    if not mid:return {}
    mid=max(mid,key=lambda x:int(m.sum(0)[x[0]:x[1]+1].max()))
    left=[x for x in xs if .03*m.shape[1]<sum(x)/2<.24*m.shape[1]]
    right=[x for x in xs if .75*m.shape[1]<sum(x)/2<.98*m.shape[1]]
    x0=int(m.shape[1]*.09)
    x2=mid[1]+8;x1=x2-12
    x3=min(m.shape[1]-5,int(m.shape[1]*.87))
    if x1<=x0 or x3<=x2:return {}
    rows=[(a[1]+4,b[0]-4) for a,b in zip(ys,ys[1:]) if 20<b[0]-a[1]-8<140]
    if len(rows)<4:return {}
    res={}
    # Tested DILEXA layout: invoice row and transport number near bottom;
    # inspect labels before reading values, including variable-length order rows.
    for j in dict.fromkeys([3]+list(range(max(4,len(rows)-4),len(rows)))):
        y0,y1=rows[j]
        label=norm(ocr(r.crop((x0,y0,x1,y1))))
        value=r.crop((x2,y0,x3,y1))
        if ('IRSAL' in label or 'RSAL' in label) and 'NO' in label:
            for vi in (ImageOps.expand(value,border=12,fill=255).resize((value.width*2+48,value.height*2+48),Image.Resampling.BICUBIC),value):
                v=re.sub(r'[^A-Z0-9]','',ocr(vi,7,'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789').upper())
                if re.fullmatch(r'DX020\d{2}\d{9}',v):res['invoice']=v;break
        if re.search(r'NAK[L1I][IYL]?[YV]?E',label) and 'NO' in label:
            vals=[]
            for vimg in (value, ImageOps.expand(value,border=12,fill=255).resize((value.width*2+48,value.height*2+48),Image.Resampling.BICUBIC), ImageOps.autocontrast(value)):
                v=ocr(vimg,7,'0123456789')
                if re.fullmatch(r'\d{10}',v):vals.append(v)
            for v in vals:
                if vals.count(v)>=2:res['transport']=v;break
    return res

def page_image(page,doc):
    # Use original page pixels for scans, preserving QR resolution.
    # NAPS2 images are normally full-page and unrotated; direct extraction avoids resampling.
    images=page.get_images(full=True)
    if len(images)==1 and page.rotation==0:
        x=images[0];rects=page.get_image_rects(x[0])
        if len(rects)==1 and rects[0].get_area()>=page.rect.get_area()*.95:
            try:
                im=Image.open(io.BytesIO(doc.extract_image(x[0])['image'])).convert('L')
                if im.width>=1600 and abs(im.width/im.height-page.rect.width/page.rect.height)<.03:return im
            except Exception:pass
    pix=page.get_pixmap(dpi=300,colorspace=fitz.csGRAY,alpha=False)
    return Image.frombytes('L',(pix.width,pix.height),pix.samples)

def region(im,box):
    w,h=im.size
    return im.crop(tuple(int(n*d) for n,d in zip(box,(w,h,w,h))))

def enlarge(im):
    if im.width<1200:return im.resize((im.width*2,im.height*2),Image.Resampling.BICUBIC)
    return im

def clean_grid(im):
    # Remove long table borders only; preserve text and short strokes.
    a=np.array(im.convert('L'));m=a<155;h,w=m.shape
    for lo,hi in bands(m.sum(1),w*.58,2):
        if hi-lo<12:a[max(0,lo-1):min(h,hi+2),:]=255
    for lo,hi in bands(m.sum(0),h*.43,2):
        if hi-lo<12:a[:,max(0,lo-1):min(w,hi+2)]=255
    return Image.fromarray(a)

def printed_sender(im):
    header=ocr(enlarge(region(im,(0,0,.47,.31))),11)
    sender=re.split(r'(?im)^\s*SAYIN\b',header,maxsplit=1)[0]
    normalized=norm(sender)
    ids=re.findall(r'(?<![A-Z])V[KN]{2}\s*[:.]?\s*(\d{10})(?!\d)',normalized)
    # First explicitly labelled sender VKN, not arbitrary recipient/carrier IDs.
    vkn=ids[0] if ids else ''
    hint=''
    for line in sender.splitlines():
        n=norm(line).strip()
        if len(n)>=8 and re.search(r'\b(?:LTD|LIMITED|SANAYI|TICARET|SIRKETI|A\.?S\.?)\b',n) and not re.search(r'VERGI|DOKUMAN|WEB SITESI|TEL:',n):
            hint=line.strip()[:150];break
    return vkn,hint

INVOICE_RE=r'[A-Z0-9]{3}20\d{2}\d{9}'
PLATE_RE=r'\d{2}\s*[A-Z]{1,3}\s*\d{2,4}'
def parse_date(value):
    from datetime import datetime
    for fmt in ('%Y-%m-%d','%d-%m-%Y','%d.%m.%Y','%d/%m/%Y'):
        try:return datetime.strptime(value,fmt).date().isoformat()
        except ValueError:pass
    return ''

def parse_printed_meta(text):
    text=norm(text);result={}
    # Strict complete e-irsaliye number, associated with the printed label.
    m=re.search(r'(?:E[- ]*)?IRSALIYE\s*NO\s*[:|_ ]*('+INVOICE_RE+r')(?![A-Z0-9])',text)
    if m:result['invoice']=m.group(1)
    for label in (r'SEVK\s*TARIHI',r'IRSALIYE\s*TARIHI'):
        m=re.search(label+r'\s*[:|_ ]*(\d{2}[-./]\d{2}[-./]20\d{2})',text)
        if m:
            v=parse_date(m.group(1))
            if v:result['date']=v;result['date_from']='sevk' if label.startswith('SEVK') else 'irsaliye';break
    m=re.search(r'(?:SEVK\s*ZAMAN[II]?|SEVK\s*SAATI)\s*[:|_ ]*(\d{2}:\d{2}:\d{2})',text)
    if m:result['time']=m.group(1)
    m=re.search(r'PLAKA\s*BILGISI\s*[:|_ ]*('+PLATE_RE+r')(?![A-Z0-9])',text)
    if m:result['plate']=re.sub(r'\s+','',m.group(1))
    return result

def printed_meta(im):
    # Table near the QR, not product rows with long numeric codes.
    a=region(im,(.61,.155,.92,.38))
    result=parse_printed_meta(ocr(enlarge(clean_grid(a)),6))
    if not result.get('invoice') or not result.get('date'):
        b=parse_printed_meta(ocr(enlarge(a),11))
        for k,v in b.items():
            if not result.get(k):result[k]=v
    return result

def printed_plate(im):
    # Read only vehicle plate labels, never trailer plate or driver ID.
    a=region(im,(.40,.48,.94,.73))
    t=norm(ocr(enlarge(a),11))
    m=re.search(r'ARA[CSGQ]\s+PLAKA\s+NUMARASI\s*[:| ]*('+PLATE_RE+r')(?![A-Z0-9])',t)
    return re.sub(r'\s+','',m.group(1)) if m else ''

def trip_candidates(text):
    values=set()
    for line in norm(text).splitlines():
        # Explicit numeric transport/sefer label; excludes Plaka/Sefer, ERP transfer, and siparis.
        m=re.search(r'^\s*[^A-Z0-9]{0,4}(?:SEFER|NAKLIYE|TASIMA)\s*(?:NO|NUMARASI)\s*[:|_ ]*(\d{6,14})(?![A-Z0-9])',line)
        if m:values.add(m.group(1))
    return values

def generic_trip(im):
    # Try the visible explanations/driver section, then upper-right metadata table.
    # Two independently preprocessed OCR readings must agree.
    for box in ((.045,.48,.48,.69),(.045,.40,.48,.74),(.58,.14,.97,.48)):
        a=region(im,box)
        cleaned=clean_grid(a)
        first=trip_candidates(ocr(enlarge(cleaned),6))
        second=trip_candidates(ocr(enlarge(a),11))
        agree=first&second
        if len(agree)==1 and len(first)==1 and len(second)==1:return next(iter(agree))
        if first or second:
            third=trip_candidates(ocr(enlarge(cleaned),11))
            all_values=first|second|third
            if len(all_values)==1 and sum(bool(v) for v in (first,second,third))>=2:return next(iter(all_values))
    return ''

def process_page(im,i,qr):
    q=qr.document(im);vkn=q.get('vkntckn','');source='QR' if q else 'OCR'
    if not re.fullmatch(r'\d{10}',vkn):vkn=''
    hint='';notes=[]
    if q.get('_recovered'):notes.append('QR veri biçimindeki yazım hatası doğrulanmış alanlarla kurtarıldı.')
    if not vkn or vkn not in CUSTOMERS:
        printed_vkn,hint=printed_sender(im)
        if not vkn:vkn=printed_vkn
    customer=CUSTOMERS.get(vkn)
    invoice=q.get('no','').upper()
    if not re.fullmatch(r'[A-Z0-9-]{6,32}',invoice):invoice=''
    ettn=q.get('ettn','').upper()
    plate=re.sub(r'[^A-Z0-9]','',q.get('plaka','').upper())
    date=q.get('sevktarihi') or q.get('tarih','')
    time=q.get('sevkzamani','')
    rule=customer['rule'] if customer else 'unknown'
    transport=''
    if not (invoice and date):
        fields=printed_meta(im)
        invoice=invoice or fields.get('invoice','')
        date=date or fields.get('date','')
        time=time or fields.get('time','')
        plate=plate or fields.get('plate','')
        if not q and fields.get('date_from')=='irsaliye':notes.append('Sevk tarihi yerine basılı irsaliye tarihi öneri için kullanıldı.')
    if customer and rule=='transport' and customer.get('prefix')=='DX0':
        fields=table(im);transport=fields.get('transport','')
        invoice=invoice or fields.get('invoice','')
    elif (customer and rule=='transport') or (not customer and vkn):
        transport=generic_trip(im)
        if transport:rule='transport'
    if not plate and (rule=='plate_date' or rule=='unknown'):
        plate=printed_plate(im)
    if not customer and vkn and rule=='unknown' and invoice and plate and date:
        rule='plate_date'
    if rule=='transport' and not transport:notes.append('Sefer / nakliye numarası doğrulanamadı')
    if not customer:notes.append('Müşteri VKN eşleştirmesi gerekiyor')
    if not invoice:notes.append('İrsaliye numarası okunamadı')
    return {'page':i,'vkn':vkn,'customer':customer['name'] if customer else 'TANIMSIZ','detected_name':hint,
            'rule':rule,'source':source,'invoice':invoice,'ettn':ettn,'transport':transport,'plate':plate,
            'date':date,'time':time,'notes':notes}

def document_clusters(pages):
    # Same ETTN or sender VKN + invoice number; resolve duplicates before counting.
    parent=list(range(len(pages)))
    def root(i):
        while parent[i]!=i:
            parent[i]=parent[parent[i]]
            i=parent[i]
        return i
    seen={}
    for i,p in enumerate(pages):
        keys=[]
        if p['ettn']:keys.append(('ettn',p['ettn']))
        if p['vkn'] and p['invoice']:keys.append(('invoice',p['vkn'],p['invoice']))
        for k in keys:
            if k in seen:
                a,b=root(i),root(seen[k])
                parent[max(a,b)]=min(a,b)
            else:seen[k]=i
    result=defaultdict(list)
    for i,p in enumerate(pages):result[root(i)].append(p)
    return list(result.values())

def reconcile_transports(clusters):
    # A repeated scan is ONE document. Never blindly trust its first OCR result.
    # Independent documents may corroborate one of the duplicate's candidates.
    support=defaultdict(set)
    for idx,docs in enumerate(clusters):
        vals={p['transport'] for p in docs if p['transport']}
        vk={p['vkn'] for p in docs if p['vkn']}
        # Conflicting duplicate scans cannot serve as independent evidence.
        if len(vals)==1 and len(vk)==1 and all(p['rule']=='transport' for p in docs):
            v=next(iter(vals));vkn=next(iter(vk))
            for p in docs:
                if p['date'] and p['time'] and p['time']!='00:00:00':
                    support[(vkn,p['date'],p['time'],v)].add(idx)
    corrections=[]
    for idx,docs in enumerate(clusters):
        if len(docs)<2 or any(p['rule']!='transport' for p in docs):continue
        vals={p['transport'] for p in docs if p['transport']}
        vk={p['vkn'] for p in docs if p['vkn']}
        if not vals:continue
        chosen=None
        if len(vals)==1 and len(vk)==1:chosen=next(iter(vals))
        elif len(vals)==2 and len(vk)==1:
            a,b=sorted(vals)
            # Require a single-character OCR discrepancy in the same document.
            if len(a)==len(b) and sum(x!=y for x,y in zip(a,b))==1:
                contexts={(p['vkn'],p['date'],p['time']) for p in docs if p['vkn'] and p['date'] and p['time'] and p['time']!='00:00:00'}
                if len(contexts)==1:
                    context=next(iter(contexts))
                    scores={v:len(support[(*context,v)]-{idx}) for v in vals}
                    winners=[v for v,n in scores.items() if n>=2 and all(scores[w]==0 for w in vals if w!=v)]
                    if len(winners)==1:chosen=winners[0]
        if chosen is None:
            for p in docs:
                p.setdefault('transport_raw',p['transport'])
                p['transport']=''
                p['notes'].append('Ayni irsaliyenin nakliye numaralari celisiyor; kontrol gerekli.')
            continue
        for p in docs:
            if p['transport']!=chosen:
                original=p['transport']
                p.setdefault('transport_raw',original)
                p['transport']=chosen
                p['notes'].append('Mukerrer belge ve bagimsiz belge kanitlariyla nakliye eslestirildi.')
                corrections.append({'page':p['page'],'invoice':p['invoice'],'before':original,'after':chosen})
    return corrections

def summarize(pages):
    clusters=document_clusters(pages)
    corrections=reconcile_transports(clusters)
    groups={};review=[]
    for docs in clusters:
        p=docs[0]
        p['duplicate_of']=None
        for d in docs[1:]:
            d['duplicate_of']=p['page'];d['status']='duplicate'
        invoice=p['invoice'];vkn=p['vkn']
        # Only explicit transport ID is confirmed. Plate/date is *suggestion*.
        key=None
        if p['rule']=='transport' and p['transport'] and invoice:
            key=(vkn,'transport',p['transport']);status='confirmed'
        elif p['rule']=='plate_date' and p['plate'] and p['date'] and invoice:
            key=(vkn,'plate_date',p['plate'],p['date']);status='suggested'
        else:
            status='review';review.append(p['page'])
        p['status']=status
        if key:
            if key not in groups:groups[key]={'customer':p['customer'],'vkn':vkn,'status':status,'key':' / '.join(key[1:]),'pages':[],'invoices':[]}
            groups[key]['pages'].append(p['page']);groups[key]['invoices'].append(invoice)
    totals=defaultdict(lambda:{'pages':0,'unique_documents':0,'confirmed_trips':0,'suggested_trips':0,'review_pages':0})
    for p in pages:
        t=totals[p['customer']];t['pages']+=1;t['unique_documents']+=int(not p['duplicate_of']);t['review_pages']+=int(p['status']=='review')
    for g in groups.values():totals[g['customer']][g['status']+'_trips']+=1
    return {'pages':len(pages),'duplicates':sum(bool(p['duplicate_of']) for p in pages),
            'corrections':corrections,'unique_documents':sum(not p['duplicate_of'] for p in pages),'confirmed_trips':sum(g['status']=='confirmed' for g in groups.values()),
            'suggested_trips':sum(g['status']=='suggested' for g in groups.values()),'review_pages':review,'customers':dict(totals),'groups':list(groups.values()),'documents':pages}

def main():
    global TESS
    parser=argparse.ArgumentParser()
    parser.add_argument('pdf',type=Path,nargs='?')
    parser.add_argument('--report',type=Path,help='Mevcut JSON raporunu yeniden gruplandir')
    parser.add_argument('--output',type=Path)
    args=parser.parse_args()
    if bool(args.pdf)==bool(args.report):parser.error('PDF veya --report secin.')
    if args.report:
        old=json.loads(args.report.read_text(encoding='utf-8-sig'))
        pages=old['documents']
        for p in pages:
            if 'transport_raw' in p:p['transport']=p['transport_raw']
        report=summarize(pages);report['qr_backend']=old.get('qr_backend','unknown')
        out=args.output or args.report.with_name(args.report.stem+'-V11.json')
    else:
        TESS=locate_ocr();qr=QR();pages=[]
        with fitz.open(args.pdf) as pdf:
            for i,page in enumerate(pdf,1):
                p=process_page(page_image(page,pdf),i,qr);pages.append(p)
                print(f'[{i}/{len(pdf)}] {p["customer"]} | {p["invoice"] or "?"} | nakliye: {p["transport"] or "-"} | {p["source"]}',flush=True)
        report=summarize(pages);report['qr_backend']=qr.backend
        out=args.output or ROOT/'output'/(args.pdf.stem+'-sonuc.json')
    out.parent.mkdir(parents=True,exist_ok=True)
    for fix in report['corrections']:
        print(f'DUZELTME | Sayfa {fix["page"]} | {fix["before"] or "-"} -> {fix["after"]}')
    out.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print('\nMUSTERI | SAYFA | BELGE | KESIN SEFER | ONERI | KONTROL')
    for name,c in report['customers'].items():
        print(f'{name} | {c["pages"]} | {c["unique_documents"]} | {c["confirmed_trips"]} | {c["suggested_trips"]} | {c["review_pages"]}')
    print(f'Mukerrer: {report["duplicates"]} | Kesin: {report["confirmed_trips"]} | Oneri: {report["suggested_trips"]}')
    print(f'JSON: {out}\nOnay verilmeden EVORA kaydi yapilmaz.')
if __name__=='__main__':main()
