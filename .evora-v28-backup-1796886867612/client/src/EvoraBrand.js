import React from "react";
import "./evora-brand.css";
export default function EvoraBrand({variant="nav"}) {
    return <span className={`evora-lockup evora-lockup--${variant}`} role="img" aria-label="EVORA" style={{"--evora-word-image":`url("${process.env.PUBLIC_URL}/evora-wordmark.png")`,"--evora-mark-image":`url("${process.env.PUBLIC_URL}/evora-mark.png")`}}>
        <span className="evora-symbol"><img src={process.env.PUBLIC_URL + "/evora-mark.png"} alt="" draggable={false}/></span>
        <span className="evora-word" aria-hidden="true"/>
    </span>;
}
