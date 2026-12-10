import { useEffect, useRef, useState } from "react";
export default function useEvoraFitRows(rowHeight=48, fallback=10){
 const ref=useRef(null);const [count,setCount]=useState(fallback);
 useEffect(()=>{const el=ref.current;if(!el)return;const measure=()=>{if(window.innerWidth<=900){setCount(fallback);return;}if(el.clientHeight>0){const head=el.querySelector("thead")?.offsetHeight||34;setCount(Math.max(1,Math.min(100,Math.floor((el.clientHeight-head-2)/rowHeight))));}};measure();const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(measure):null;observer?.observe(el);window.addEventListener("resize",measure);return()=>{observer?.disconnect();window.removeEventListener("resize",measure);};},[rowHeight,fallback]);
 return [ref,count];
}
