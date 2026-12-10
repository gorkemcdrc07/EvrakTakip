import React, { useId } from "react";
import "./evora-brand.css";

export default function EvoraBrand({ variant = "nav" }) {
    const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
    const top = `${id}-top`, mid = `${id}-mid`, fold = `${id}-fold`, shine = `${id}-shine`, mask = `${id}-mask`;
    return (
        <span className={`evora-lockup evora-lockup--${variant}`} role="img" aria-label="EVORA">
            <svg className="evora-symbol" viewBox="0 0 180 180" fill="none" aria-hidden="true">
                <defs>
                    <linearGradient id={top} x1="17" y1="90" x2="155" y2="15" gradientUnits="userSpaceOnUse"><stop stopColor="#0878d6"/><stop offset=".55" stopColor="#00b9ed"/><stop offset="1" stopColor="#16dfeb"/></linearGradient>
                    <linearGradient id={mid} x1="15" y1="140" x2="146" y2="65" gradientUnits="userSpaceOnUse"><stop stopColor="#7edaff"/><stop offset=".5" stopColor="#07a7eb"/><stop offset="1" stopColor="#0088dc"/></linearGradient>
                    <linearGradient id={fold} x1="20" y1="144" x2="163" y2="108" gradientUnits="userSpaceOnUse"><stop stopColor="#124b9c"/><stop offset=".48" stopColor="#176fbd"/><stop offset=".8" stopColor="#00c5e9"/><stop offset="1" stopColor="#19e3e9"/></linearGradient>
                    <linearGradient id={shine}><stop stopColor="white" stopOpacity="0"/><stop offset=".5" stopColor="white" stopOpacity=".32"/><stop offset="1" stopColor="white" stopOpacity="0"/></linearGradient>
                    <clipPath id={mask}><path d="M18 94V60Q18 51 28 46L122 8Q128 5 133 8L158 23L33 78Q18 84 18 94Z M18 148V114Q18 105 28 100L111 63Q116 60 122 64L148 80L34 130Q18 137 18 148Z M18 145C49 176 174 137 166 94C185 128 155 150 96 166C61 176 33 173 18 145Z"/></clipPath>
                </defs>
                <path className="evora-ribbon evora-ribbon-top" d="M18 94V60Q18 51 28 46L122 8Q128 5 133 8L158 23L33 78Q18 84 18 94Z" fill={`url(#${top})`}/>
                <path className="evora-ribbon evora-ribbon-fold" d="M18 145C49 176 174 137 166 94C185 128 155 150 96 166C61 176 33 173 18 145Z" fill={`url(#${fold})`}/>
                <path className="evora-ribbon evora-ribbon-mid" d="M18 148V114Q18 105 28 100L111 63Q116 60 122 64L148 80L34 130Q18 137 18 148Z" fill={`url(#${mid})`}/>
                <g clipPath={`url(#${mask})`}><rect className="evora-glint" x="-95" y="-20" width="74" height="250" transform="rotate(24)" fill={`url(#${shine})`}/></g>
            </svg>
            <span className="evora-word" aria-hidden="true">EVORA</span>
        </span>
    );
}
