import React, {useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ChevronDown,Check} from 'lucide-react';
import './evora-edit-search-v119.css';

const fold = value => String(value ?? '').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i').trim();
export default function EvoraEditSearchChoice({items,value,onChange,label,placeholder='Seçin',disabled=false}) {
    const id=useId(), input=useRef(null), menu=useRef(null);
    const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[index,setIndex]=useState(0),[position,setPosition]=useState(null);
    const selected=items.find(x=>String(x.value)===String(value??''));
    const options=[...(query.trim()?[]:[{value:'',label:'Seçimi temizle'}]),...items.filter(x=>fold(x.label).includes(fold(query)))];
    const host=input.current?.closest('.ev41-dialog');
    const close=()=>{setOpen(false);setQuery('');setPosition(null);};
    const show=()=>{if(disabled)return;setQuery('');setIndex(Math.max(0,items.findIndex(x=>String(x.value)===String(value??''))+1));setOpen(true);};
    const choose=item=>{if(disabled||!item)return;onChange(String(item.value));close();};
    useLayoutEffect(()=>{
        if(!open||disabled)return;
        const node=input.current, dialog=node?.closest('.ev41-dialog');
        if(!node||!dialog)return;
        function place(){
            const r=node.getBoundingClientRect(),d=dialog.getBoundingClientRect();
            const width=Math.min(Math.max(r.width,280),dialog.clientWidth-16);
            const left=Math.max(8,Math.min(r.left-d.left-dialog.clientLeft,dialog.clientWidth-width-8));
            const below=d.bottom-r.bottom-10,above=r.top-d.top-10;
            const upward=below<180&&above>below;
            const maxHeight=Math.max(36,Math.min(260,upward?above:below));
            setPosition({left,width,maxHeight,...(upward?{bottom:d.bottom-r.top+3}:{top:r.bottom-d.top+3})});
        }
        place();
        const scroll=e=>{if(menu.current?.contains(e.target))return;setOpen(false);setQuery('');setPosition(null);};
        window.addEventListener('resize',place);window.addEventListener('scroll',scroll,true);
        return()=>{window.removeEventListener('resize',place);window.removeEventListener('scroll',scroll,true);};
    },[open,disabled]);
    useEffect(()=>{if(disabled){setOpen(false);setQuery('');setPosition(null);}},[disabled]);
    useEffect(()=>{const m=menu.current,el=m?.querySelector('[data-highlight="true"]');if(open&&m&&el){if(el.offsetTop<m.scrollTop)m.scrollTop=el.offsetTop;else if(el.offsetTop+el.offsetHeight>m.scrollTop+m.clientHeight)m.scrollTop=el.offsetTop+el.offsetHeight-m.clientHeight;}},[index,open,position]);
    function keyDown(e){
        if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();close();return;}
        if(e.key==='ArrowDown'||e.key==='ArrowUp'){
            e.preventDefault();e.stopPropagation();
            if(!open){show();return;}
            setIndex(i=>Math.max(0,Math.min(Math.max(0,options.length-1),i+(e.key==='ArrowDown'?1:-1))));return;
        }
        if(e.key==='Enter'&&open&&!e.ctrlKey&&!e.metaKey){e.preventDefault();e.stopPropagation();choose(options[index]);}
    }
    return <div className="ev119-choice"><input ref={input} className="evora-field ev119-input" role="combobox" aria-label={label} aria-autocomplete="list" aria-expanded={open&&!disabled} aria-controls={open&&position&&!disabled?id:undefined} aria-activedescendant={open&&position&&!disabled&&options.length?`${id}-${index}`:undefined} autoComplete="off" disabled={disabled} value={open?query:(selected?.label??String(value??''))} placeholder={open?(selected?.label||placeholder):placeholder} onFocus={show} onClick={()=>{if(!open)show();}} onBlur={close} onChange={e=>{setQuery(e.target.value);setIndex(0);if(!open)setOpen(true);}} onKeyDown={keyDown}/><ChevronDown size={15} aria-hidden="true" className="ev119-chevron"/>
      {open&&position&&host&&!disabled&&createPortal(<div ref={menu} id={id} role="listbox" aria-label={label} className="ev119-options" style={position}>{options.map((item,i)=><div key={String(item.value)} id={`${id}-${i}`} role="option" aria-selected={String(value??'')===String(item.value)} data-highlight={i===index} className="ev119-option" onMouseDown={e=>e.preventDefault()} onClick={()=>choose(item)}><span>{item.label}</span>{String(value??'')===String(item.value)&&<Check size={15}/>}</div>)}{options.length===0&&<div className="ev119-empty">Eşleşen seçenek yok.</div>}</div>,host)}
    </div>;
}
