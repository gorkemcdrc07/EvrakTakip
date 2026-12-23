import React,{useEffect,useRef,useState} from 'react';
import {Icon} from '@iconify/react';
import {motion,useReducedMotion} from 'framer-motion';
import CountUp from 'react-countup';
import {LayoutDashboard as LLayoutDashboard,FilePlus2 as LFilePlus2,Files as LFiles,MapPinned as LMapPinned,FolderKanban as LFolderKanban,ChartNoAxesCombined as LChartNoAxesCombined,Truck as LTruck,ClipboardCheck as LClipboardCheck,FileSpreadsheet as LFileSpreadsheet,ImageDown as LImageDown,FileArchive as LFileArchive,ReceiptText as LReceiptText,ChevronDown as LChevronDown,Sparkles as LSparkles,ShieldCheck as LShieldCheck,UserCog as LUserCog,History as LHistory,CalendarCheck2 as LCalendarCheck2,Menu as LMenu,X as LX,Moon as LMoon,Sun as LSun,LogOut as LLogOut,LifeBuoy as LLifeBuoy,Command as LCommand,Search as LSearch,ChevronLeft as LChevronLeft,ChevronRight as LChevronRight,Layers3 as LLayers3,BellRing as LBellRing,Bell as LBell,CheckCircle2 as LCheckCircle2,Zap as LZap,Trophy as LTrophy,Award as LAward,Star as LStar,Flame as LFlame,Diamond as LDiamond,Crown as LCrown} from 'lucide-react';
import solar from './EvoraV91Solar.json';
import './evora-v91.css';
import {V10Coin,V10Rank} from './EvoraV10Art';
const L={LayoutDashboard:LLayoutDashboard,FilePlus2:LFilePlus2,Files:LFiles,MapPinned:LMapPinned,FolderKanban:LFolderKanban,ChartNoAxesCombined:LChartNoAxesCombined,Truck:LTruck,ClipboardCheck:LClipboardCheck,FileSpreadsheet:LFileSpreadsheet,ImageDown:LImageDown,FileArchive:LFileArchive,ReceiptText:LReceiptText,ChevronDown:LChevronDown,Sparkles:LSparkles,ShieldCheck:LShieldCheck,UserCog:LUserCog,History:LHistory,CalendarCheck2:LCalendarCheck2,Menu:LMenu,X:LX,Moon:LMoon,Sun:LSun,LogOut:LLogOut,LifeBuoy:LLifeBuoy,Command:LCommand,Search:LSearch,ChevronLeft:LChevronLeft,ChevronRight:LChevronRight,Layers3:LLayers3,BellRing:LBellRing,Bell:LBell,CheckCircle2:LCheckCircle2,Zap:LZap,Trophy:LTrophy,Award:LAward,Star:LStar,Flame:LFlame,Diamond:LDiamond,Crown:LCrown,Dragon:LFlame};

// The installer extracts only the selected icons from the installed Solar set.
export const iconMap={LayoutDashboard:'home-2-bold-duotone',FilePlus2:'document-add-bold-duotone',Files:'documents-bold-duotone',MapPinned:'map-point-bold-duotone',FolderKanban:'folder-with-files-bold-duotone',ChartNoAxesCombined:'chart-2-bold-duotone',Truck:'delivery-bold-duotone',ClipboardCheck:'checklist-bold-duotone',FileSpreadsheet:'document-bold-duotone',ImageDown:'gallery-download-bold-duotone',FileArchive:'archive-bold-duotone',ReceiptText:'bill-list-bold-duotone',ChevronDown:'alt-arrow-down-bold-duotone',Sparkles:'stars-bold-duotone',ShieldCheck:'shield-check-bold-duotone',UserCog:'user-id-bold-duotone',History:'history-bold-duotone',CalendarCheck2:'calendar-mark-bold-duotone',Menu:'hamburger-menu-bold-duotone',X:'close-circle-bold-duotone',Moon:'moon-stars-bold-duotone',Sun:'sun-2-bold-duotone',LogOut:'logout-2-bold-duotone',LifeBuoy:'help-bold-duotone',Command:'command-bold-duotone',Search:'magnifer-bold-duotone',ChevronLeft:'alt-arrow-left-bold-duotone',ChevronRight:'alt-arrow-right-bold-duotone',Layers3:'layers-bold-duotone',BellRing:'bell-bing-bold-duotone',Bell:'bell-bold-duotone',CheckCircle2:'check-circle-bold-duotone',Zap:'bolt-bold-duotone',Trophy:'cup-star-bold-duotone',Award:'medal-ribbons-star-bold-duotone',Star:'star-bold-duotone',Flame:'fire-bold-duotone',Diamond:'diamond-bold-duotone',Crown:'crown-bold-duotone',Dragon:'flame-bold-duotone'};
const hues={LayoutDashboard:'#45b9fa',FilePlus2:'#51cecf',Files:'#69aaff',Truck:'#eab36b',ClipboardCheck:'#62d6af',ChartNoAxesCombined:'#a995fd',ShieldCheck:'#7acfe8',UserCog:'#b2a2fa',BellRing:'#edbd65',Bell:'#6ad3fa',LifeBuoy:'#5bd1e6',Sun:'#ffd27c',Moon:'#bcb0ff',LogOut:'#f38e8e',Search:'#8bc8f6',Layers3:'#9daeff',Zap:'#65d9ff',Award:'#e6b868',Trophy:'#f3c461'};
export function SolarGlyph({name,size=18,className='',tone,style,...rest}){const data=solar[iconMap[name]],Fallback=L[name]||L.Star;return <span className={'ev91-icon '+className} style={{'--ev91-icon-color':tone||hues[name]||'currentColor',...style}} aria-hidden="true" {...rest}>{data?<Icon icon={data} width={size} height={size}/>:<Fallback size={size}/>}</span>;}
// Component wrappers keep existing click handlers, labels, permissions and routing intact.
export const LayoutDashboard=props=><SolarGlyph name="LayoutDashboard" {...props}/>;
export const FilePlus2=props=><SolarGlyph name="FilePlus2" {...props}/>;
export const Files=props=><SolarGlyph name="Files" {...props}/>;
export const MapPinned=props=><SolarGlyph name="MapPinned" {...props}/>;
export const FolderKanban=props=><SolarGlyph name="FolderKanban" {...props}/>;
export const ChartNoAxesCombined=props=><SolarGlyph name="ChartNoAxesCombined" {...props}/>;
export const Truck=props=><SolarGlyph name="Truck" {...props}/>;
export const ClipboardCheck=props=><SolarGlyph name="ClipboardCheck" {...props}/>;
export const FileSpreadsheet=props=><SolarGlyph name="FileSpreadsheet" {...props}/>;
export const ImageDown=props=><SolarGlyph name="ImageDown" {...props}/>;
export const FileArchive=props=><SolarGlyph name="FileArchive" {...props}/>;
export const ReceiptText=props=><SolarGlyph name="ReceiptText" {...props}/>;
export const ChevronDown=props=><SolarGlyph name="ChevronDown" {...props}/>;
export const Sparkles=props=><SolarGlyph name="Sparkles" {...props}/>;
export const ShieldCheck=props=><SolarGlyph name="ShieldCheck" {...props}/>;
export const UserCog=props=><SolarGlyph name="UserCog" {...props}/>;
export const History=props=><SolarGlyph name="History" {...props}/>;
export const CalendarCheck2=props=><SolarGlyph name="CalendarCheck2" {...props}/>;
export const Menu=props=><SolarGlyph name="Menu" {...props}/>;
export const X=props=><SolarGlyph name="X" {...props}/>;
export const Moon=props=><SolarGlyph name="Moon" {...props}/>;
export const Sun=props=><SolarGlyph name="Sun" {...props}/>;
export const LogOut=props=><SolarGlyph name="LogOut" {...props}/>;
export const LifeBuoy=props=><SolarGlyph name="LifeBuoy" {...props}/>;
export const Command=props=><SolarGlyph name="Command" {...props}/>;
export const Search=props=><SolarGlyph name="Search" {...props}/>;
export const ChevronLeft=props=><SolarGlyph name="ChevronLeft" {...props}/>;
export const ChevronRight=props=><SolarGlyph name="ChevronRight" {...props}/>;
export const Layers3=props=><SolarGlyph name="Layers3" {...props}/>;
export const BellRing=props=><SolarGlyph name="BellRing" {...props}/>;
export const Bell=props=><SolarGlyph name="Bell" {...props}/>;
export const CheckCircle2=props=><SolarGlyph name="CheckCircle2" {...props}/>;
export const Zap=props=><SolarGlyph name="Zap" {...props}/>;
export const Trophy=props=><SolarGlyph name="Trophy" {...props}/>;
export const Award=props=><SolarGlyph name="Award" {...props}/>;
export const Star=props=><SolarGlyph name="Star" {...props}/>;
export const Flame=props=><SolarGlyph name="Flame" {...props}/>;
export const Diamond=props=><SolarGlyph name="Diamond" {...props}/>;
export const Crown=props=><SolarGlyph name="Crown" {...props}/>;
export const Dragon=props=><SolarGlyph name="Dragon" {...props}/>;
export function CoinArt(props){return <V10Coin {...props}/>;}
export function WalletNumber({value}){const previous=useRef(value),[delta,setDelta]=useState(0),reduced=useReducedMotion();useEffect(()=>{const old=previous.current;previous.current=value;const gain=Number.isFinite(old)&&Number.isFinite(value)?value-old:0;if(gain>0){setDelta(gain);const t=setTimeout(()=>setDelta(0),2000);return()=>clearTimeout(t);}setDelta(0);},[value]);return <span className="ev91-wallet-value">{Number.isFinite(value)?reduced?value.toLocaleString('tr-TR'):<CountUp end={value} duration={.6} separator="." preserveValue/>:'—'}{delta>0&&<motion.span className="ev91-gain" initial={reduced?false:{opacity:0,y:6}} animate={{opacity:1,y:0}}>+{delta.toLocaleString('tr-TR')} EC</motion.span>}</span>;}
const frameIcons={fire:'Flame',inferno:'Flame',bolt:'Zap',neon:'Zap',gem:'Diamond',diamond:'Diamond',crown:'Crown',royal:'Crown',dragon:'Dragon'};
export function EffectMark({id,size=20}){return <SolarGlyph name={frameIcons[id]||'Star'} size={size} tone="currentColor"/>;}
export function RankMetal(props){return <V10Rank {...props}/>;}
