// Preserve complete JSON frames across USB packet and newline boundaries.
export function takeFrames(input, idle=false) {
 let rest=input, frames=[];
 while(rest.trim()) {
  rest=rest.trimStart();
  if(rest.startsWith('{')) {
   let depth=0, quoted=false, escaped=false, end=-1;
   for(let i=0;i<rest.length;i++) {
    const c=rest[i];
    if(quoted){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')quoted=false;continue;}
    if(c==='"')quoted=true;else if(c==='{')depth++;else if(c==='}'&&--depth===0){end=i;break;}
   }
   if(end<0)break;
   frames.push(rest.slice(0,end+1));rest=rest.slice(end+1);continue;
  }
  // Plain barcode lines; other structured formats wait for the idle boundary.
  const line=rest.match(/^([A-Za-z0-9]+)[ \t]*[\r\n]+/);
  if(line){frames.push(line[1]);rest=rest.slice(line[0].length);continue;}
  if(idle){frames.push(rest.trim());rest='';}break;
 }
 return {frames,rest:rest.trim()?rest:''};
}
