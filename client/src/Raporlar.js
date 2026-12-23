import {awardCompletedOperation,operationOwner} from './EvoraOperationRewardsV130';
import {startBackgroundTask} from './EvoraBackgroundTasks';
import React, { useMemo, useState, useRef } from 'react';
import api from './apiClient';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import { useNavigate } from 'react-router-dom';
import { FiArrowLeft, FiActivity, FiRefreshCw, FiSearch, FiX, FiLayers, FiTruck, FiBox, FiAlertTriangle, FiFileText, FiDownload } from 'react-icons/fi';
import { EvoraLoading, evoraToast } from './EvoraFeedback';
import { usePermissions } from './permissions/PermissionContext';
import { ReportMetric, ReportChart, ReportBars, useReportPage, ReportPager, numberTR } from './EvoraReportUI';

const STATUS_LABELS = {
  1: 'BEKLİYOR', 2: 'ONAYLANDI', 3: 'SPOT ARAÇ PLANLAMADA', 4: 'ARAÇ ATANDI', 5: 'ARAÇ YÜKLENDİ',
  6: 'ARAÇ YOLDA', 7: 'TESLİM EDİLDİ', 8: 'TAMAMLANDI', 10: 'EKSİK EVRAK', 20: 'HASARSIZ GÖRÜNTÜ',
  30: 'HASARLI GÖRÜNTÜ İŞLENDİ', 31: 'HASARLI-ORJİNAL EVRAK', 40: 'ORJİNAL EVRAK GELDİ',
  50: 'EVRAK ARŞİVLENDİ', 80: 'ARAÇ BOŞALTMADA', 90: 'FİLO ARAÇ PLANLAMADA', 200: 'İPTAL',
};
const FOCUS_STATUSES = ['BEKLİYOR', 'EKSİK EVRAK', 'HASARLI GÖRÜNTÜ İŞLENDİ', 'HASARLI-ORJİNAL EVRAK', 'ORJİNAL EVRAK GELDİ'];
const U = (v) => (v ?? '').toString().trim().toLocaleUpperCase('tr-TR');
const PROJE_ENGEL = ['HASAR İADE', 'AKTÜL', 'KARGO HİZMETLERİ', 'HGS-YAKIT FATURA İŞLEME'].map(U);
const FIRMA_ENGEL = [
  'İZ KENT LOJİSTİK HİZMETLERİ LİMİTED ŞİRKETİ', 'ARKAS LOJİSTİK ANONİM ŞİRKETİ',
  'HEDEF TÜKETİM ÜRÜNLERİ SANAYİ VE DIŞ TİCARET ANONİM ŞİRKETİ',
  'MOKS MOBİLYA KURULUM SERVİS LOJİSTİK PETROL İTHALAT İHRACAT SANAYİ VE TİCARET LİMİTED ŞİRKETİ',
  'ODAK TEDARİK ZİNCİRİ VE LOJİSTİK ANONİM ŞİRKETİ', 'KONFRUT AG TARIM ANONİM ŞİRKETİ',
].map(U);

const fmtDate = (d) => d ? new Date(d).toLocaleDateString('tr-TR') : '-';
const rangeLabel = (start, end) => start && end ? `${fmtDate(start)} – ${fmtDate(end)}` : start ? `${fmtDate(start)} sonrası` : end ? `${fmtDate(end)} öncesi` : 'Tüm Tarihler';
const inputDate = (d) => {
  if (!d) return 'tum-tarihler';
  const x = new Date(d); const y = x.getFullYear(); const m = String(x.getMonth() + 1).padStart(2, '0'); const day = String(x.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};
const parseFlexibleDateInput = (value) => {
  const raw = String(value || '').trim();
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  let day, month, year;
  if (digits.length === 8) {
    day = Number(digits.slice(0, 2));
    month = Number(digits.slice(2, 4));
    year = Number(digits.slice(4, 8));
  } else {
    const parts = raw.split(/[./-]/).filter(Boolean);
    if (parts.length !== 3) return undefined;
    day = Number(parts[0]); month = Number(parts[1]); year = Number(parts[2]);
    if (year < 100) year += 2000;
  }
  if (!day || !month || !year || year < 1900 || year > 2100) return undefined;
  const d = new Date(year, month - 1, day);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return undefined;
  d.setHours(0, 0, 0, 0);
  return d;
};
const formatDateInput = (date) => {
  if (!date) return '';
  const d = new Date(date);
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
};
const uniqBy = (arr, keyFn) => { const seen = new Set(); return arr.filter(x => { const k = keyFn(x); if (k == null) return true; if (seen.has(k)) return false; seen.add(k); return true; }); };
const normalize = (v) => U(v).replace(/[^A-Z0-9ÇĞİÖŞÜ]+/g, ' ').trim();

const isBaseAllowed = (item) => {
  if (U(item.VehicleWorkingTypeName) !== 'SPOT') return false;
  if (U(item.SpecialGroupName) !== 'SPOT') return false;
  if (!item.DocumentNo?.startsWith('SFR')) return false;
  if (!item.TMSDespatchInvoiceDocumentNo) return false;
  if (U(item.PlateNumber) === '34SEZ34') return false;
  if (PROJE_ENGEL.some(k => U(item.ProjectName).includes(k))) return false;
  if (FIRMA_ENGEL.includes(U(item.SupplierCurrentAccountFullTitle))) return false;
  return true;
};

const chunkDateRanges = (start, end, step = 2) => {
  const ranges = []; let cursor = new Date(start); const last = new Date(end);
  while (cursor <= last) {
    const s = new Date(cursor); const e = new Date(cursor); e.setDate(e.getDate() + step - 1); if (e > last) e.setTime(last.getTime());
    ranges.push({ start: s, end: e }); cursor.setDate(cursor.getDate() + step);
  }
  return ranges;
};

const excelBorder = {
  top: { style: 'thin', color: { argb: 'FFE2E8F0' } }, left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } }, right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
};
const fill = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });

function styleReportSheet(sheet, { title, subtitle, columns, headerRow, endRow }) {
  sheet.mergeCells(`A1:${columns}1`); sheet.getCell('A1').value = title;
  sheet.getCell('A1').font = { name: 'Aptos Display', bold: true, size: 20, color: { argb: 'FFFFFFFF' } };
  sheet.getCell('A1').fill = fill('FF0F172A'); sheet.getCell('A1').alignment = { vertical: 'middle', horizontal: 'left' }; sheet.getRow(1).height = 34;
  sheet.mergeCells(`A2:${columns}2`); sheet.getCell('A2').value = subtitle;
  sheet.getCell('A2').font = { name: 'Aptos', size: 10, color: { argb: 'FF475569' } }; sheet.getCell('A2').fill = fill('FFF0F9FF'); sheet.getRow(2).height = 24;
  const row = sheet.getRow(headerRow); row.height = 28;
  row.eachCell(cell => { cell.font = { name: 'Aptos', bold: true, size: 10, color: { argb: 'FFFFFFFF' } }; cell.fill = fill('FF0284C7'); cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }; cell.border = excelBorder; });
  for (let r = headerRow + 1; r <= endRow; r++) {
    const rr = sheet.getRow(r); rr.height = 22;
    rr.eachCell(cell => { cell.font = { name: 'Aptos', size: 10, color: { argb: 'FF334155' } }; cell.fill = fill(r % 2 === 0 ? 'FFF8FAFC' : 'FFFFFFFF'); cell.border = excelBorder; cell.alignment = { vertical: 'middle', wrapText: true }; });
  }
  sheet.views = [{ state: 'frozen', ySplit: headerRow, activeCell: `A${headerRow + 1}` }];
  sheet.autoFilter = { from: `A${headerRow}`, to: `${columns}${endRow}` };
  sheet.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.25, right: 0.25, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } };
  sheet.headerFooter.oddFooter = '&L&9ODAK LOJİSTİK  |  Reel Raporları&C&9Kurumsal Rapor&R&9Sayfa &P / &N';
}

function addSummarySheet(workbook, data, startDate, endDate) {
  const sheet = workbook.addWorksheet('Yönetici Özeti', { views: [{ showGridLines: false }] });
  const uniqueSupplier = new Set(data.map(x => normalize(x.SupplierCurrentAccountFullTitle)).filter(Boolean)).size;
  const uniqueProject = new Set(data.map(x => normalize(x.ProjectName)).filter(Boolean)).size;
  const pending = data.filter(x => STATUS_LABELS[x.TMSDespatchDocumentStatu] === 'BEKLİYOR').length;
  const issue = data.filter(x => ['EKSİK EVRAK', 'HASARLI GÖRÜNTÜ İŞLENDİ', 'HASARLI-ORJİNAL EVRAK'].includes(STATUS_LABELS[x.TMSDespatchDocumentStatu])).length;
  const complete = data.filter(x => ['TESLİM EDİLDİ', 'TAMAMLANDI', 'EVRAK ARŞİVLENDİ'].includes(STATUS_LABELS[x.TMSDespatchDocumentStatu])).length;
  sheet.mergeCells('A1:H1'); sheet.getCell('A1').value = 'ODAK LOJİSTİK • REEL RAPORLARI';
  sheet.getCell('A1').font = { name: 'Aptos Display', bold: true, size: 22, color: { argb: 'FFFFFFFF' } }; sheet.getCell('A1').fill = fill('FF0F172A'); sheet.getCell('A1').alignment = { vertical: 'middle' }; sheet.getRow(1).height = 38;
  sheet.mergeCells('A2:H2'); sheet.getCell('A2').value = `${rangeLabel(startDate,endDate)}  •  Oluşturulma: ${new Date().toLocaleString('tr-TR')}`; sheet.getCell('A2').font = { color: { argb: 'FF475569' }, size: 10 }; sheet.getCell('A2').fill = fill('FFF0F9FF');
  const cards = [
    ['A4:B4', 'A5:B6', 'Toplam Sefer', data.length, 'FF0284C7'], ['C4:D4', 'C5:D6', 'Tedarikçi', uniqueSupplier, 'FF0891B2'],
    ['E4:F4', 'E5:F6', 'Proje', uniqueProject, 'FF0F766E'], ['G4:H4', 'G5:H6', 'Bekleyen', pending, 'FFF59E0B'],
    ['A8:B8', 'A9:B10', 'Sorunlu Evrak', issue, 'FFEF4444'], ['C8:D8', 'C9:D10', 'Tamamlanan', complete, 'FF10B981'],
    ['E8:F8', 'E9:F10', 'Tamamlanma Oranı', data.length ? `${Math.round((complete / data.length) * 100)}%` : '0%', 'FF2563EB'],
    ['G8:H8', 'G9:H10', 'Aktif Filtre Sonucu', data.length, 'FF334155'],
  ];
  cards.forEach(([labelRange, valueRange, label, value, color]) => { sheet.mergeCells(labelRange); sheet.mergeCells(valueRange); const l = sheet.getCell(labelRange.split(':')[0]); const v = sheet.getCell(valueRange.split(':')[0]); l.value = label; v.value = value; l.fill = fill(color); v.fill = fill('FFF8FAFC'); l.font = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } }; v.font = { bold: true, size: 20, color: { argb: color } }; l.alignment = v.alignment = { horizontal: 'center', vertical: 'middle' }; });
  const top = (key) => Object.entries(data.reduce((m, x) => { const k = x[key] || 'Bilinmiyor'; m[k] = (m[k] || 0) + 1; return m; }, {})).sort((a,b)=>b[1]-a[1]).slice(0,8);
  sheet.getCell('A13').value = 'En Yoğun Tedarikçiler'; sheet.getCell('E13').value = 'En Yoğun Projeler';
  ['A13','E13'].forEach(c => { sheet.getCell(c).font = { bold: true, color: { argb: 'FF0F172A' }, size: 12 }; });
  top('SupplierCurrentAccountFullTitle').forEach(([name,count],i)=>{ sheet.mergeCells(`A${14+i}:C${14+i}`); sheet.getCell(`A${14+i}`).value = name; sheet.getCell(`D${14+i}`).value=count; });
  top('ProjectName').forEach(([name,count],i)=>{ sheet.mergeCells(`E${14+i}:G${14+i}`); sheet.getCell(`E${14+i}`).value = name; sheet.getCell(`H${14+i}`).value=count; });
  for(let r=14;r<=21;r++){ ['A','E'].forEach(c=>{ sheet.getCell(`${c}${r}`).font={size:10,color:{argb:'FF475569'}}; }); ['D','H'].forEach(c=>{ sheet.getCell(`${c}${r}`).font={bold:true,color:{argb:'FF0284C7'}}; sheet.getCell(`${c}${r}`).alignment={horizontal:'center'}; }); }
  sheet.columns = [{width:23},{width:14},{width:14},{width:11},{width:23},{width:14},{width:14},{width:11}];
  sheet.pageSetup = { orientation:'landscape', fitToPage:true, fitToWidth:1, fitToHeight:1 };
  return sheet;
}

export default function Raporlar({tabId}={}) {
  const navigate = useNavigate();
  const {canUseAction}=usePermissions();
  const [exporting,setExporting]=useState(false),[loadedRange,setLoadedRange]=useState(null);
  const exportLock=useRef(false),fetchLock=useRef(false);
  const [veriler,setVeriler]=useState([]); const [loading,setLoading]=useState(false); const [hata,setHata]=useState(null);
  const [progress,setProgress]=useState(0); const [found,setFound]=useState(0);
  const [,setStartDate]=useState(null); const [,setEndDate]=useState(null);
  const [startDateText,setStartDateText]=useState(''); const [endDateText,setEndDateText]=useState('');
  const [filters,setFilters]=useState({firma:'',proje:'',durum:'',kullanici:''}); const [query,setQuery]=useState('');

  const getUniqueValues=(key)=>[...new Set(veriler.map(x=>x[key]).filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),'tr'));
  const baseData=useMemo(()=>uniqBy(veriler.filter(isBaseAllowed),x=>x.DocumentNo),[veriler]);
  const filtered=useMemo(()=>baseData.filter(item=>{
    const q=normalize(query); const hay=normalize([item.SupplierCurrentAccountFullTitle,item.ProjectName,item.DocumentNo,item.PlateNumber,item.TMSDespatchCreatedBy,item.TMSDespatchInvoiceDocumentNo].join(' '));
    return (!filters.firma||item.SupplierCurrentAccountFullTitle===filters.firma)&&(!filters.proje||item.ProjectName===filters.proje)&&(!filters.durum||String(item.TMSDespatchDocumentStatu)===String(filters.durum))&&(!filters.kullanici||item.TMSDespatchCreatedBy===filters.kullanici)&&(!q||hay.includes(q));
  }),[baseData,filters,query]);
  const uniqueSuppliers=new Set(filtered.map(x=>normalize(x.SupplierCurrentAccountFullTitle)).filter(Boolean)).size; const uniqueProjects=new Set(filtered.map(x=>normalize(x.ProjectName)).filter(Boolean)).size;
  const pending=filtered.filter(x=>STATUS_LABELS[x.TMSDespatchDocumentStatu]==='BEKLİYOR').length; const issue=filtered.filter(x=>['EKSİK EVRAK','HASARLI GÖRÜNTÜ İŞLENDİ','HASARLI-ORJİNAL EVRAK'].includes(STATUS_LABELS[x.TMSDespatchDocumentStatu])).length;
  const activeCount=Object.values(filters).filter(Boolean).length+(query.trim()?1:0);

  const updateDateText=(value,setText,setDate)=>{
    const cleaned=String(value||'').replace(/[^0-9./-]/g,'').slice(0,10);
    setText(cleaned);
    if(!cleaned){setDate(null);return;}
    const parsed=parseFlexibleDateInput(cleaned);
    if(parsed){setDate(parsed);}
  };
  const normalizeDateText=(text,setText,setDate)=>{
    if(!String(text||'').trim()){setText('');setDate(null);return;}
    const parsed=parseFlexibleDateInput(text);
    if(parsed){setDate(parsed);setText(formatDateInput(parsed));}
  };

  const fetchData=async()=>{
    const rewardOwner=operationOwner();
    if(fetchLock.current||exportLock.current)return;fetchLock.current=true;
    const bgTask=startBackgroundTask(tabId,'/raporlar','Reel Raporları');
        setLoading(true);setHata(null);setProgress(5);setFound(0);
    try{
      const parsedStart=parseFlexibleDateInput(startDateText);
      const parsedEnd=parseFlexibleDateInput(endDateText);
      if(startDateText.trim() && !parsedStart) throw new Error('Başlangıç tarihi geçersiz. GG.AA.YYYY veya GGAAYYYY formatını kullanın.');
      if(endDateText.trim() && !parsedEnd) throw new Error('Bitiş tarihi geçersiz. GG.AA.YYYY veya GGAAYYYY formatını kullanın.');
      const effectiveStart=parsedStart||null;
      const effectiveEnd=parsedEnd||null;
      setStartDate(effectiveStart); setEndDate(effectiveEnd);
      if(effectiveStart)setStartDateText(formatDateInput(effectiveStart));
      if(effectiveEnd)setEndDateText(formatDateInput(effectiveEnd));
      if(effectiveStart&&effectiveEnd&&effectiveStart>effectiveEnd) throw new Error('Başlangıç tarihi bitiş tarihinden büyük olamaz.');
      const all=[];
      if(effectiveStart&&effectiveEnd){
        const ranges=chunkDateRanges(effectiveStart,effectiveEnd,2);
        for(let i=0;i<ranges.length;i++){
          const {start,end}=ranges[i]; const body={startDate:start.toISOString(),endDate:end.toISOString(),userId:1,CustomerId:0,SupplierId:0,DriverId:0,TMSDespatchId:0,VehicleId:0,DocumentPrint:'',WorkingTypesId:[]};
          const resp=await api.post('/tmsdespatches/getall',body); if(!Array.isArray(resp?.data?.Data))throw Error('Reel rapor yanıtı geçersiz.'); all.push(...resp.data.Data); setFound(all.length); setProgress(Math.min(94,Math.round(((i+1)/ranges.length)*92)));
        }
      }else{
        const body={startDate:effectiveStart?effectiveStart.toISOString():null,endDate:effectiveEnd?effectiveEnd.toISOString():null,userId:1,CustomerId:0,SupplierId:0,DriverId:0,TMSDespatchId:0,VehicleId:0,DocumentPrint:'',WorkingTypesId:[]};
        const resp=await api.post('/tmsdespatches/getall',body); if(!Array.isArray(resp?.data?.Data))throw Error('Reel rapor yanıtı geçersiz.'); all.push(...resp.data.Data); setFound(all.length); setProgress(94);
      }
      setVeriler(all);setLoadedRange([effectiveStart,effectiveEnd]);setProgress(100);if(all.length)void awardCompletedOperation('reel_report',[[effectiveStart?.toISOString()||null,effectiveEnd?.toISOString()||null]],all.length,rewardOwner);if(!bgTask.finish("success",`${numberTR(all.length)} ham kayıt yüklendi.`))evoraToast("success",`${numberTR(all.length)} ham kayıt yüklendi.`);
    }catch(e){console.error(e);setHata(e?.message||'Veri alınamadı. Lütfen tarih aralığını kontrol edip tekrar deneyin.');if(!bgTask.finish('error',e?.message||'Veri alınamadı.'))evoraToast('error',e?.message||'Veri alınamadı.');}
    finally{fetchLock.current=false;setLoading(false);}
  };

  const resetFilters=()=>{setFilters({firma:'',proje:'',durum:'',kullanici:''});setQuery('');};
  const quickRange=(days)=>{const e=new Date();const s=new Date();s.setDate(e.getDate()-(days-1));setStartDate(s);setEndDate(e);setStartDateText(formatDateInput(s));setEndDateText(formatDateInput(e));};

  const saveWorkbook=async(workbook,name)=>{workbook.creator='Odak Lojistik';workbook.company='Odak Lojistik';workbook.created=new Date();const buffer=await workbook.xlsx.writeBuffer();saveAs(new Blob([buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),name);};

  const [startDate,endDate]=loadedRange||[null,null];
  const excelExportEt=async()=>{
    if(!filtered.length)return evoraToast('warning','Aktarılacak veri bulunamadı.');
    const wb=new ExcelJS.Workbook(); addSummarySheet(wb,filtered,startDate,endDate); const sh=wb.addWorksheet('Reel Kayıtlar',{views:[{showGridLines:false}]});
    const headers=['Tedarikçi Firma','Proje Adı','Sefer Tarihi','Sefer No','Durum','Plaka','Kullanıcı','Araç Alt Grubu','Çalışma Tipi','Alış Fatura No'];
    sh.addRow([]);sh.addRow([]);sh.addRow([]);sh.addRow(headers);
    filtered.forEach(x=>sh.addRow([x.SupplierCurrentAccountFullTitle,x.ProjectName,x.DespatchDate?new Date(x.DespatchDate):'',x.DocumentNo,STATUS_LABELS[x.TMSDespatchDocumentStatu]??x.TMSDespatchDocumentStatu,x.PlateNumber,x.TMSDespatchCreatedBy,x.SpecialGroupName,x.VehicleWorkingTypeName,x.TMSDespatchInvoiceDocumentNo]));
    styleReportSheet(sh,{title:'ODAK LOJİSTİK • REEL DETAY RAPORU',subtitle:`${rangeLabel(startDate,endDate)}  •  ${filtered.length.toLocaleString('tr-TR')} filtrelenmiş kayıt`,columns:'J',headerRow:4,endRow:4+filtered.length});
    sh.columns=[{width:42},{width:32},{width:15},{width:18},{width:28},{width:15},{width:24},{width:20},{width:18},{width:22}]; sh.getColumn(3).numFmt='dd.mm.yyyy';
    for(let r=5;r<=4+filtered.length;r++){const c=sh.getCell(`E${r}`);const v=String(c.value||'');if(['TESLİM EDİLDİ','TAMAMLANDI','EVRAK ARŞİVLENDİ'].includes(v)){c.fill=fill('FFDCFCE7');c.font={bold:true,color:{argb:'FF15803D'}};}else if(v==='BEKLİYOR'){c.fill=fill('FFFEF3C7');c.font={bold:true,color:{argb:'FFB45309'}};}else if(v.includes('EKSİK')||v.includes('HASAR')){c.fill=fill('FFFEE2E2');c.font={bold:true,color:{argb:'FFB91C1C'}};}}
    await saveWorkbook(wb,`reel_raporu_${inputDate(startDate)}_${inputDate(endDate)}.xlsx`);
  };

  const projeBazliRaporOlustur=async()=>{
    if(!filtered.length)return evoraToast('warning','Raporlanacak veri bulunamadı.'); const grouped={};
    filtered.forEach(x=>{const p=x.ProjectName||'Bilinmeyen Proje';const d=STATUS_LABELS[x.TMSDespatchDocumentStatu];if(!FOCUS_STATUSES.includes(d))return;if(!grouped[p]){grouped[p]={};FOCUS_STATUSES.forEach(s=>grouped[p][s]=0);}grouped[p][d]++;});
    const wb=new ExcelJS.Workbook();addSummarySheet(wb,filtered,startDate,endDate);const sh=wb.addWorksheet('Proje Durum',{views:[{showGridLines:false}]});const headers=['Proje',...FOCUS_STATUSES,'Genel Toplam',...FOCUS_STATUSES.map(x=>`${x} %`)];sh.addRow([]);sh.addRow([]);sh.addRow([]);sh.addRow(headers);
    Object.entries(grouped).sort((a,b)=>Object.values(b[1]).reduce((s,n)=>s+n,0)-Object.values(a[1]).reduce((s,n)=>s+n,0)).forEach(([p,o])=>{const t=FOCUS_STATUSES.reduce((s,k)=>s+(o[k]||0),0);sh.addRow([p,...FOCUS_STATUSES.map(k=>o[k]||0),t,...FOCUS_STATUSES.map(k=>t?o[k]/t:0)]);});
    styleReportSheet(sh,{title:'ODAK LOJİSTİK • PROJE DURUM ANALİZİ',subtitle:`${rangeLabel(startDate,endDate)}  •  Proje bazlı evrak durum dağılımı`,columns:'L',headerRow:4,endRow:3+Object.keys(grouped).length+1});sh.columns=[{width:38},...Array(11).fill({width:20})];for(let c=8;c<=12;c++)sh.getColumn(c).numFmt='0.00%';
    await saveWorkbook(wb,`proje_durum_${inputDate(startDate)}_${inputDate(endDate)}.xlsx`);
  };

  const tedarikciPivotGrupRaporOlustur=async()=>{
    if(!filtered.length)return evoraToast('warning','Raporlanacak veri bulunamadı.');const grouped={};
    filtered.forEach(x=>{const t=x.SupplierCurrentAccountFullTitle||'Bilinmeyen Tedarikçi';const p=x.ProjectName||'Bilinmeyen Proje';const d=STATUS_LABELS[x.TMSDespatchDocumentStatu];if(!FOCUS_STATUSES.includes(d))return;if(!grouped[t])grouped[t]={};if(!grouped[t][p]){grouped[t][p]={docs:new Set()};FOCUS_STATUSES.forEach(s=>grouped[t][p][s]=0);}grouped[t][p][d]++;if(x.DocumentNo)grouped[t][p].docs.add(x.DocumentNo);});
    const wb=new ExcelJS.Workbook();addSummarySheet(wb,filtered,startDate,endDate);const sh=wb.addWorksheet('Tedarikçi Projeler',{views:[{showGridLines:false}]});sh.mergeCells('A1:G1');sh.getCell('A1').value='ODAK LOJİSTİK • TEDARİKÇİ / PROJE ANALİZİ';sh.getCell('A1').font={bold:true,size:20,color:{argb:'FFFFFFFF'}};sh.getCell('A1').fill=fill('FF0F172A');sh.getRow(1).height=34;sh.mergeCells('A2:G2');sh.getCell('A2').value=`${rangeLabel(startDate,endDate)} • ${filtered.length} sefer`;sh.getCell('A2').fill=fill('FFF0F9FF');let rowNo=4;
    Object.entries(grouped).sort((a,b)=>Object.keys(b[1]).length-Object.keys(a[1]).length).forEach(([t,projects])=>{sh.mergeCells(`A${rowNo}:G${rowNo}`);const tc=sh.getCell(`A${rowNo}`);tc.value=t;tc.fill=fill('FF0369A1');tc.font={bold:true,color:{argb:'FFFFFFFF'},size:11};tc.alignment={vertical:'middle'};rowNo++;const hr=sh.addRow(['Proje',...FOCUS_STATUSES,'Toplam Sefer']);hr.eachCell(c=>{c.fill=fill('FFE0F2FE');c.font={bold:true,color:{argb:'FF075985'}};c.border=excelBorder;c.alignment={horizontal:'center',wrapText:true};});rowNo++;Object.entries(projects).forEach(([p,o],idx)=>{const rr=sh.addRow([p,...FOCUS_STATUSES.map(k=>o[k]||0),o.docs.size]);rr.eachCell(c=>{c.fill=fill(idx%2?'FFFFFFFF':'FFF8FAFC');c.border=excelBorder;c.alignment={vertical:'middle',wrapText:true};});rowNo++;});sh.addRow([]);rowNo++;});
    sh.columns=[{width:42},...Array(6).fill({width:22})];sh.views=[{state:'frozen',ySplit:2}];sh.pageSetup={orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0};sh.headerFooter.oddFooter='&LODAK LOJİSTİK&CReel Raporları&R&P / &N';
    await saveWorkbook(wb,`tedarikci_proje_${inputDate(startDate)}_${inputDate(endDate)}.xlsx`);
  };

  const kullaniciBazliRaporOlustur=async()=>{
    if(!filtered.length)return evoraToast('warning','Raporlanacak veri bulunamadı.');const grouped={};
    filtered.forEach(x=>{const u=x.TMSDespatchCreatedBy||'Bilinmeyen Kullanıcı';const p=x.ProjectName||'Bilinmeyen Proje';const d=STATUS_LABELS[x.TMSDespatchDocumentStatu];if(!FOCUS_STATUSES.includes(d))return;if(!grouped[u])grouped[u]={};if(!grouped[u][p]){grouped[u][p]={};FOCUS_STATUSES.forEach(s=>grouped[u][p][s]=0);}grouped[u][p][d]++;});
    const wb=new ExcelJS.Workbook();addSummarySheet(wb,filtered,startDate,endDate);const sh=wb.addWorksheet('Kullanıcı Analizi',{views:[{showGridLines:false}]});const headers=['Kullanıcı / Proje',...FOCUS_STATUSES,'Genel Toplam'];sh.addRow([]);sh.addRow([]);sh.addRow([]);sh.addRow(headers);let r=5;
    Object.entries(grouped).forEach(([u,projects])=>{sh.mergeCells(`A${r}:G${r}`);const c=sh.getCell(`A${r}`);c.value=u;c.fill=fill('FF0369A1');c.font={bold:true,color:{argb:'FFFFFFFF'}};r++;Object.entries(projects).forEach(([p,o])=>{const t=FOCUS_STATUSES.reduce((s,k)=>s+(o[k]||0),0);sh.addRow([p,...FOCUS_STATUSES.map(k=>o[k]||0),t]);r++;});});
    styleReportSheet(sh,{title:'ODAK LOJİSTİK • KULLANICI ANALİZİ',subtitle:`${rangeLabel(startDate,endDate)}  •  Kullanıcı ve proje bazlı iş yükü`,columns:'G',headerRow:4,endRow:r-1});sh.columns=[{width:38},...Array(6).fill({width:21})];
    await saveWorkbook(wb,`kullanici_analizi_${inputDate(startDate)}_${inputDate(endDate)}.xlsx`);
  };

  const pager=useReportPage(filtered.length);
  const visible=filtered.slice(pager.start,pager.end);
  const statusSeries=useMemo(()=>Object.entries(filtered.reduce((m,r)=>{const k=String(r.TMSDespatchDocumentStatu??'');m[k]=(m[k]||0)+1;return m;},Object.create(null))).map(([key,value])=>({key,name:STATUS_LABELS[key]||key||'Bilinmiyor',value})).sort((a,b)=>b.value-a.value),[filtered]);
  const projectSeries=useMemo(()=>Object.entries(filtered.reduce((m,r)=>{const k=r.ProjectName||'Bilinmiyor';m[k]=(m[k]||0)+1;return m;},Object.create(null))).map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value),[filtered]);
  const setFilter=(key,value)=>{setFilters(v=>({...v,[key]:value}));pager.setPage(1);};
  const runExport=async(fn)=>{if(loading||exporting||exportLock.current)return;if(!canUseAction('/raporlar','export')){evoraToast('warning','Excel dışa aktarma yetkiniz yok.');return;}if(!filtered.length){evoraToast('warning','Aktarılacak veri bulunamadı.');return;}exportLock.current=true;setExporting(true);try{await fn();evoraToast('success','Excel dosyası oluşturuldu.');}catch(e){evoraToast('error',e?.message||'Excel oluşturulamadı.');}finally{exportLock.current=false;setExporting(false);}};
  const busy=loading||exporting;
  return <div className="ev44 ev44-reel">
    <header className="ev44-head"><div className="ev44-title"><div className="ev44-title-icon"><FiActivity size={23}/></div><div><div className="evora-eyebrow">EVORA / RAPORLAMA</div><h1>Reel Raporları</h1><p>SPOT seferleri, proje ve tedarikçi performansı</p></div></div><div className="ev44-actions"><button className="evora-btn" onClick={()=>navigate('/anasayfa')}><FiArrowLeft/> Genel bakış</button><button className="evora-btn evora-btn--primary" disabled={busy} onClick={()=>{pager.setPage(1);fetchData();}}><FiRefreshCw/> Veriyi getir</button></div></header>
    <section className="ev44-filters"><div className="ev44-filter-grid">
      {[["Başlangıç",startDateText,setStartDateText,setStartDate],["Bitiş",endDateText,setEndDateText,setEndDate]].map(([label,text,setText,setDate])=><label key={label}>{label}<input inputMode="numeric" autoComplete="off" placeholder="GG.AA.YYYY" value={text} onChange={e=>updateDateText(e.target.value,setText,setDate)} onBlur={()=>normalizeDateText(text,setText,setDate)} onKeyDown={e=>{if(e.key==='Enter'&&!busy){pager.setPage(1);fetchData();}}}/></label>)}
      {[{key:'firma',label:'Tedarikçi',field:'SupplierCurrentAccountFullTitle'},{key:'proje',label:'Proje',field:'ProjectName'},{key:'durum',label:'Durum',field:'TMSDespatchDocumentStatu'},{key:'kullanici',label:'Kullanıcı',field:'TMSDespatchCreatedBy'}].map(f=><label key={f.key}>{f.label}<select value={filters[f.key]} onChange={e=>setFilter(f.key,e.target.value)}><option value="">Tümü</option>{getUniqueValues(f.field).map(v=><option key={v} value={v}>{f.key==='durum'?STATUS_LABELS[v]||v:v}</option>)}</select></label>)}
    </div><div className="ev44-quick"><button className="evora-btn" onClick={()=>{setStartDate(null);setEndDate(null);setStartDateText('');setEndDateText('');}}>Tüm tarihler</button>{[7,30].map(n=><button className="evora-btn" key={n} onClick={()=>quickRange(n)}>Son {n} gün</button>)}<div className="ev44-search"><FiSearch/><input aria-label="Sefer ara" value={query} onChange={e=>{setQuery(e.target.value);pager.setPage(1);}} placeholder="Sefer, plaka, tedarikçi, proje veya fatura ara…"/></div><button className="evora-btn" onClick={()=>{resetFilters();pager.setPage(1);}} disabled={!activeCount}><FiX/> Temizle</button></div></section>
    <div className="ev44-info"><span>Yüklenen dönem: <strong>{loadedRange?rangeLabel(...loadedRange):'Henüz veri yüklenmedi'}</strong></span><span>• {activeCount} aktif filtre</span>{loadedRange&&(formatDateInput(loadedRange[0])!==startDateText||formatDateInput(loadedRange[1])!==endDateText)&&<span>• Yeni tarih aralığı için “Veriyi getir”e basın.</span>}</div>
    <div className="ev44-metrics"><ReportMetric icon={FiLayers} label="Filtrelenmiş sefer" value={filtered.length} detail={`${numberTR(baseData.length)} uygun kayıt`}/><ReportMetric icon={FiTruck} label="Tedarikçi" value={uniqueSuppliers} tone="cyan"/><ReportMetric icon={FiBox} label="Proje" value={uniqueProjects} tone="green"/><ReportMetric icon={FiAlertTriangle} label="Bekleyen" value={pending} tone="amber"/><ReportMetric icon={FiFileText} label="Sorunlu evrak" value={issue} tone="red"/></div>
    <div className="ev44-chart-grid"><ReportChart title="Evrak durum dağılımı" sub="Duruma tıklayarak filtreleyin"><ReportBars rows={statusSeries} activeKey={filters.durum} onPick={r=>setFilter('durum',filters.durum===r.key?'':r.key)}/></ReportChart><ReportChart title="Proje bazlı sefer" sub="En yoğun projeler"><ReportBars rows={projectSeries} activeKey={filters.proje} onPick={r=>setFilter('proje',filters.proje===r.name?'':r.name)}/></ReportChart></div>
    <div className="ev44-export-grid"><span>Excel raporları</span>{[["Genel Excel",excelExportEt],["Proje durum",projeBazliRaporOlustur],["Tedarikçi / proje",tedarikciPivotGrupRaporOlustur],["Kullanıcı analizi",kullaniciBazliRaporOlustur]].map(([label,fn])=><button key={label} className="evora-btn" data-permission-action="export" disabled={!filtered.length||busy} onClick={()=>runExport(fn)}><FiDownload/> {label}</button>)}</div>
    {hata&&<div className="ev44-error" role="alert">{hata}</div>}
    <section className="ev44-table-panel"><div className="ev44-table-title"><strong>Reel sefer kayıtları</strong><span>{numberTR(filtered.length)} sonuç</span></div><div className="ev44-table-scroll" ref={pager.ref}><table><colgroup>{[240,180,105,120,180,100,140,100,100,140].map((w,i)=><col key={i} style={{width:w}}/>)}</colgroup><thead><tr>{['Tedarikçi Firma','Proje','Sefer Tarihi','Sefer No','Durum','Plaka','Kullanıcı','Araç Alt Grubu','Çalışma Tipi','Alış Fatura No'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{visible.map((r,i)=><tr key={r.DocumentNo||i}>{[r.SupplierCurrentAccountFullTitle,r.ProjectName,fmtDate(r.DespatchDate),r.DocumentNo,STATUS_LABELS[r.TMSDespatchDocumentStatu]??r.TMSDespatchDocumentStatu,r.PlateNumber,r.TMSDespatchCreatedBy,r.SpecialGroupName,r.VehicleWorkingTypeName,r.TMSDespatchInvoiceDocumentNo].map((v,j)=><td key={j} title={String(v??'')}>{j===4?<span className={'ev44-status '+(['BEKLİYOR'].includes(v)?'amber':String(v).includes('EKSİK')||String(v).includes('HASARLI')?'red':['TESLİM EDİLDİ','TAMAMLANDI','EVRAK ARŞİVLENDİ','ORJİNAL EVRAK GELDİ'].includes(v)?'green':'')}>{v??'-'}</span>:v??'-'}</td>)}</tr>)}</tbody></table>{!visible.length&&<div className="ev44-empty"><FiFileText size={22}/>{loadedRange?'Filtreye uygun kayıt yok.':'Tarih aralığını seçip verileri getirin.'}</div>}</div><ReportPager p={pager} count={filtered.length}/></section>
    {busy&&<div className="ev44-loading-scope"><EvoraLoading blocking={false} message={exporting?'Excel hazırlanıyor…':'Reel kayıtlar yükleniyor…'} detail={exporting?'Rapor dosyası oluşturuluyor.':`%${progress} · ${numberTR(found)} kayıt bulundu`}/></div>}
  </div>;
}
