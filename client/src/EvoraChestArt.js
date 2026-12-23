import React from 'react';
import {CHARMS} from './EvoraChestModel.mjs';
import {V10Chest,V10Asset} from './EvoraV10Art';
export function ChestArt(props){return <V10Chest {...props}/>;}
export function CharmArt({id,size=48}){const index=CHARMS.findIndex(c=>c.id===id);if(index<0)return null;const item=CHARMS[index];return <span className="ev67-charm-art" role="img" aria-label={item.name} style={{display:'inline-block',width:size,height:size,flexShrink:0,'--charm':item.color}}><V10Asset id={'medal-'+(index+4)%10}/></span>;}
