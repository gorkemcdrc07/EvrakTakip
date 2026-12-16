// Canvas scene adapted from supplied login-v4.html. No authentication or network calls.
export function runLoginScene(cv, onDone) {
const c = cv.getContext('2d');
if (!c) { onDone(); return () => {}; }
var W=0,H=0,dpr=1,S=1,ox=0,oy=0,parts=[],D={sc:-1},NP=6,PER=5;
var nums=[];for(var q=0;q<NP*PER;q++)nums.push({s:'SFR-'+(40000+Math.floor(Math.random()*59999)),c:['#22c55e','#22c55e','#22c55e','#f59e0b','#ef4444'][Math.floor(Math.random()*5)]});
function cl(u){return Math.max(0,Math.min(1,u))}
function seg(t,a,b){return cl((t-a)/(b-a))}
function eo(u){return 1-Math.pow(1-u,3)}
function ease(u){return u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2}
function sm(u){return u*u*(3-2*u)}
function size(){
 dpr=Math.min(1.5,window.devicePixelRatio||1);W=Math.max(1,cv.clientWidth);H=Math.max(1,cv.clientHeight);
 cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);
 S=Math.max(.2,Math.min(W/800,H/580));ox=W/2-249*S;oy=H/2-170*S;
 if(!parts.length)for(var i=0;i<70;i++)parts.push({x:Math.random(),y:Math.random(),r:.6+Math.random()*1.6,s:.0002+Math.random()*.0006,a:.15+Math.random()*.4});
}
function P(x,y,z){return [ox+(x-z)*.866*S,oy+(x+z)*.5*S-y*S]}
function poly(pts,fill,stroke,lw){
 c.beginPath();
 for(var i=0;i<pts.length;i++){var q=P(pts[i][0],pts[i][1],pts[i][2]);if(i)c.lineTo(q[0],q[1]);else c.moveTo(q[0],q[1])}
 c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw||1;c.stroke()}
}
function cub(x0,y0,z0,x1,y1,z1,t,l,r,s){
 poly([[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]],t,s);
 poly([[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],l,s);
 poly([[x1,y0,z0],[x1,y0,z1],[x1,y1,z1],[x1,y1,z0]],r,s);
}
function glow(col,b){c.shadowColor=col;c.shadowBlur=b*S}
function noglow(){c.shadowBlur=0}
function rr(x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function plane(x,y,ang,sc,roll,al){
 c.save();c.translate(x,y);c.rotate(ang);c.scale(sc,sc*roll);c.globalAlpha=al;
 c.shadowColor='#7dd3fc';c.shadowBlur=14;c.fillStyle='#fff';
 c.beginPath();c.moveTo(16,0);c.lineTo(-11,-8);c.lineTo(-7,0);c.closePath();c.fill();c.shadowBlur=0;
 c.fillStyle='#c9d6f5';c.beginPath();c.moveTo(16,0);c.lineTo(-11,8);c.lineTo(-7,0);c.closePath();c.fill();
 c.fillStyle='#9fb3e6';c.beginPath();c.moveTo(16,0);c.lineTo(-7,0);c.lineTo(-11,3);c.closePath();c.fill();
 c.restore();
}
function sticky(x,y,sc,rot,al){
 c.save();c.translate(x,y);c.rotate(rot);c.globalAlpha=al;c.shadowColor='#7dd3fc';c.shadowBlur=18;
 c.fillStyle='#fff';rr(-11*sc,-14*sc,22*sc,28*sc,3*sc);c.fill();c.shadowBlur=0;
 c.fillStyle='#8fa3d6';for(var k=0;k<4;k++)c.fillRect(-7*sc,(-9+k*5.5)*sc,(k?14:9)*sc,2*sc);c.restore();
}
function screen(mx,my,mw,mh,t,now,pl){
 var u=mw/220;c.save();c.translate(mx,my);c.scale(u,u);
 c.shadowColor='#38bdf8';c.shadowBlur=18+26*pl;
 var sg=c.createLinearGradient(0,0,0,136);sg.addColorStop(0,'#0f2347');sg.addColorStop(1,'#08142c');
 c.fillStyle=sg;rr(0,0,220,136,9);c.fill();c.strokeStyle='rgba(120,200,255,'+(.55+.4*pl)+')';c.lineWidth=2;c.stroke();c.shadowBlur=0;
 c.save();rr(0,0,220,136,9);c.clip();
 for(var d=0;d<3;d++){c.fillStyle=['#ef4444','#f59e0b','#22c55e'][d];c.beginPath();c.arc(12+d*10,9,2.6,0,6.3);c.fill()}
 c.fillStyle='rgba(125,200,255,.25)';rr(46,6,60,6,3);c.fill();
 c.font='7.4px ui-monospace,Menlo,Consolas,monospace';c.textBaseline='middle';
 var last=-1;
 for(var i=0;i<nums.length;i++){
  var k=Math.floor(i/PER),j=i%PER,b=3300+k*420+1700+j*130,age=t-b;if(age<0)continue;last=i;
  var col=i%3,row=Math.floor(i/3),x=10+col*70,y=27+row*10.6,n=Math.min(9,Math.floor(age/38));
  c.fillStyle=nums[i].c;c.beginPath();c.arc(x+2,y,2.1,0,6.3);c.fill();
  c.fillStyle='#bfe3ff';c.fillText(nums[i].s.slice(0,n),x+8,y+.4);
 }
 if(last<nums.length&&Math.floor(now/350)%2==0&&last>=0&&last<nums.length-1){var ni=last+1,cx=10+(ni%3)*70+8,cy=27+Math.floor(ni/3)*10.6;c.fillStyle='#7dd3fc';c.fillRect(cx,cy-3.5,3,7)}
 if(last==nums.length-1){var sy=(now/18)%150-14;var sgr=c.createLinearGradient(0,sy,0,sy+16);sgr.addColorStop(0,'rgba(120,200,255,0)');sgr.addColorStop(1,'rgba(120,200,255,.18)');c.fillStyle=sgr;c.fillRect(0,sy,220,16)}
 c.restore();c.restore();
}
function world(t,now,bx,al,op){
 var g0=P(320,0,60),g=c.createRadialGradient(g0[0],g0[1],0,g0[0],g0[1],430*S);
 g.addColorStop(0,'rgba(59,130,246,.26)');g.addColorStop(1,'rgba(59,130,246,0)');c.fillStyle=g;c.fillRect(-W,-H,3*W,3*H);
 c.strokeStyle='rgba(110,150,255,.1)';c.lineWidth=1;
 for(var i=-2;i<=12;i++){var a=P(i*70,0,-200),b=P(i*70,0,340);c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke()}
 for(var j=-3;j<=7;j++){var a2=P(-140,0,j*70),b2=P(840,0,j*70);c.beginPath();c.moveTo(a2[0],a2[1]);c.lineTo(b2[0],b2[1]);c.stroke()}
 var legs=[40,200,360,520,610];
 for(var l=0;l<legs.length;l++)cub(legs[l]-4,0,36,legs[l]+4,24,44,'#2a3558','#1a2240','#141b33');
 cub(0,24,-45,640,40,45,'#243157','#18213f','#111830');
 var off=(now*.05)%26;c.strokeStyle='rgba(130,170,255,.16)';c.lineWidth=1.2;
 for(var x=off;x<640;x+=26){var u1=P(x,40,-45),u2=P(x,40,45);c.beginPath();c.moveTo(u1[0],u1[1]);c.lineTo(u2[0],u2[1]);c.stroke()}
 glow('#38bdf8',10);c.strokeStyle='rgba(56,189,248,.8)';c.lineWidth=1.6;
 var e1=P(0,40,45),e2=P(640,40,45),e4=P(640,40,-45);c.beginPath();c.moveTo(e1[0],e1[1]);c.lineTo(e2[0],e2[1]);c.lineTo(e4[0],e4[1]);c.stroke();noglow();
 glow('#3b82f6',14);cub(184,40,-58,196,166,-52,'#3a76f0','#2457c4','#1b45a0');noglow();
 cub(476,0,224,484,64,232,'#2b3a63','#1d2848','#141c36');cub(640,0,224,648,64,232,'#2b3a63','#1d2848','#141c36');
 cub(470,64,130,650,70,230,'#34456f','#222f55','#18213f','rgba(120,160,255,.35)');
 poly([[595,70.6,205],[635,70.6,205],[635,70.6,225],[595,70.6,225]],'#6577a8');
 if(al>0){
  c.globalAlpha=al;
  var x0=bx-35,x1=bx+35,y1=88,ang=op*1.95,fy=28*Math.sin(ang),fz=28*Math.cos(ang);
  poly([[x0,y1,-28],[x1,y1,-28],[x1,y1+fy,fz-28],[x0,y1+fy,fz-28]],'#dba466','#8b5a28',1);
  poly([[x0,y1,-28],[x1,y1,-28],[x1,y1,28],[x0,y1,28]],'#dba466');
  if(op>0){poly([[x0,y1,-28],[x1,y1,-28],[x1,y1,28],[x0,y1,28]],'rgba(38,22,8,'+op+')');
   poly([[x0+6,y1,-20],[x1-6,y1,-20],[x1-6,y1,20],[x0+6,y1,20]],'rgba(255,226,140,'+(op*.85)+')')}
  poly([[bx-5,y1+.3,-28],[bx+5,y1+.3,-28],[bx+5,y1+.3,28],[bx-5,y1+.3,28]],'rgba(244,222,170,'+(1-op)+')');
  poly([[x0,40,28],[x1,40,28],[x1,y1,28],[x0,y1,28]],'#c58a4e');
  poly([[x1,40,-28],[x1,40,28],[x1,y1,28],[x1,y1,-28]],'#a06a35');
  var lit=D.sc>=0&&t-D.sc<1200;if(lit)glow('#4ade80',18);
  poly([[bx-26,50,28.2],[bx+8,50,28.2],[bx+8,74,28.2],[bx-26,74,28.2]],'#fff');noglow();
  for(var s=0;s<9;s++){var bxx=bx-23+s*3.4;poly([[bxx,53,28.3],[bxx+1.5,53,28.3],[bxx+1.5,71,28.3],[bxx,71,28.3]],lit?'#15803d':'#111')}
  poly([[x0,y1,28],[x1,y1,28],[x1,y1+fy,28-fz],[x0,y1+fy,28-fz]],'#e8b97c','#8b5a28',1);
  if(op>.02){var B=P(bx,88,0),gg=c.createLinearGradient(0,B[1],0,B[1]-150*S);
   gg.addColorStop(0,'rgba(255,230,150,'+(.6*op)+')');gg.addColorStop(1,'rgba(255,230,150,0)');
   c.fillStyle=gg;c.beginPath();c.moveTo(B[0]-30*S,B[1]);c.lineTo(B[0]+30*S,B[1]);c.lineTo(B[0]+70*S,B[1]-150*S);c.lineTo(B[0]-70*S,B[1]-150*S);c.closePath();c.fill()}
  c.globalAlpha=1;
 }
 var near=cl(1-Math.abs(bx-190)/50),good=D.sc>=0&&t-D.sc<900,col=good?'60,255,150':'255,70,100';
 poly([[190,40,-52],[190,40,52],[190,154,52],[190,154,-52]],'rgba('+col+','+(.1+.35*near+(good?.25:0))+')');
 var ly=40+(Math.sin(now/260)*.5+.5)*114;glow('rgb('+col+')',14);
 var m1=P(190,ly,-52),m2=P(190,ly,52);c.strokeStyle='rgba('+col+',.95)';c.lineWidth=2*S+.5;c.beginPath();c.moveTo(m1[0],m1[1]);c.lineTo(m2[0],m2[1]);c.stroke();noglow();
 glow('#3b82f6',16);cub(184,40,52,196,166,58,'#3a76f0','#2457c4','#1b45a0');cub(184,154,-58,196,166,58,'#4a86ff','#2b62d6','#1f4db0');noglow();
}
function clerk(t,now){
 var C=P(660,70,190),typ=t>3800&&t<8200,sw=typ?Math.sin(now/65)*3*S:0;
 c.fillStyle='#1d2848';rr(C[0]-16*S,C[1]-8*S,32*S,56*S,8*S);c.fill();
 var tg=c.createLinearGradient(0,C[1]-66*S,0,C[1]);tg.addColorStop(0,'#4f8ff7');tg.addColorStop(1,'#2557c4');
 c.fillStyle=tg;rr(C[0]-20*S,C[1]-66*S,40*S,62*S,16*S);c.fill();
 c.fillStyle='#f2c6a0';c.beginPath();c.arc(C[0]-4*S,C[1]-80*S,13*S,0,6.3);c.fill();
 c.fillStyle='#2b2118';c.beginPath();c.arc(C[0]-2*S,C[1]-84*S,13*S,Math.PI*1.05,Math.PI*2.05);c.fill();
 c.fillStyle='#222';c.beginPath();c.arc(C[0]-10*S,C[1]-79*S,1.7*S,0,6.3);c.fill();
 c.strokeStyle='#2f6fe0';c.lineWidth=9*S;c.lineCap='round';c.beginPath();c.moveTo(C[0]-12*S,C[1]-52*S);c.lineTo(C[0]-52*S,C[1]-24*S+sw);c.stroke();
 c.fillStyle='#f2c6a0';c.beginPath();c.arc(C[0]-53*S,C[1]-24*S+sw,4.6*S,0,6.3);c.fill();
}
function draw(t,now){
 c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);
 var M=P(505,70,190),mw=220*S,mh=136*S,mx=M[0]-mw/2-10*S,my=M[1]-mh-28*S,fx=mx+mw/2,fy=my+mh/2;
 var zf=Math.max(W/mw,H/mh)*1.05,k=ease(seg(t,8600,11400)),z=Math.exp(Math.log(zf)*k);
 if(z<1.6)for(var p=0;p<parts.length;p++){var q=parts[p];q.y-=q.s*16;if(q.y<0){q.y=1;q.x=Math.random()}c.fillStyle='rgba(150,190,255,'+q.a+')';c.beginPath();c.arc(q.x*W,q.y*H,q.r*S+.3,0,6.3);c.fill()}
 var lx=fx+(W/2-fx)*k,ly=fy+(H/2-fy)*k;
 c.setTransform(dpr*z,0,0,dpr*z,dpr*(lx-fx*z),dpr*(ly-fy*z));
 var bx,al,op=eo(seg(t,2500,3300))-eo(seg(t,6900,7500));
 if(t<2300)bx=-90+380*eo(seg(t,0,2300));else if(t<7600)bx=290;else bx=290+300*ease(seg(t,7600,9300));
 al=Math.min(seg(t,0,350),1-seg(t,8800,9500));
 if(D.sc<0&&bx>=190)D.sc=t;
 var pl=0;
 for(var a=0;a<NP;a++){var ld=3300+a*420+1700;if(t>=ld)pl=Math.max(pl,cl(1-(t-ld)/500))}
 if(z<2.6){world(t,now,bx,al,op);
  c.fillStyle='#2a3558';c.fillRect(M[0]-18*S,M[1]-30*S,16*S,30*S);
 }
 screen(mx,my,mw,mh,t,now,pl);
 if(z<2.6)clerk(t,now);
 /* kağıt uçaklar */
 if(t<9200&&z<2.6){
  var A0=P(290,96,0);
  for(var i=0;i<NP;i++){
   var ts=3300+i*420,u=seg(t,ts,ts+1700),ex=mx+mw*(.2+.6*((i*.37)%1)),ey=my+mh*(.25+.5*((i*.53+.1)%1));
   var ctl=[(A0[0]+ex)/2+(i-2.5)*48*S,Math.min(A0[1],ey)-(130+(i%3)*40)*S];
   var f=function(e){var a1=(1-e)*(1-e),b1=2*(1-e)*e,d1=e*e;return [a1*A0[0]+b1*ctl[0]+d1*ex,a1*A0[1]+b1*ctl[1]+d1*ey]};
   if(u>0&&u<1){
    var e=sm(u),pos=f(e),pn=f(Math.min(1,e+.02)),wob=Math.sin(u*14+i)*6*S*(1-u),ang=Math.atan2(pn[1]-pos[1],pn[0]-pos[0]);
    for(var tr=7;tr>=1;tr--){var pe=f(sm(cl(u-tr*.03)));c.fillStyle='rgba(125,211,252,'+(.3-tr*.04)+')';c.beginPath();c.arc(pe[0],pe[1],(5-tr*.5)*S+1,0,6.3);c.fill()}
    plane(pos[0],pos[1]+wob,ang,S*(1.15-.35*e),Math.abs(Math.cos(u*9+i))*.7+.3,cl(u*8)*(1-cl((u-.93)*14)));
   }
   var st=t-(ts+1700);
   if(st>=0&&st<450)sticky(ex,ey,S*.5,(i-2.5)*.15,1-st/450);
  }
 }
}

 let raf=0, ended=false, disposed=false, t0=performance.now();
 function finish(){
  if(ended||disposed)return;
  ended=true;cancelAnimationFrame(raf);
  try { draw(11400,performance.now()); } catch(err){console.warn("EVORA intro final:",err);} finally { onDone(); }
 }
 function resize(){ if(disposed)return;size();if(ended)draw(11400,performance.now()); }
 function frame(now){
  if(disposed||ended)return;
  try {const t=now-t0; if(t>=11400){finish();return;} draw(t,now);raf=requestAnimationFrame(frame);}
  catch(err){console.warn('EVORA intro:',err);finish();}
 }
 function skip(){finish();}
 size();window.addEventListener('resize',resize);cv.addEventListener('evora-intro-skip',skip);
 const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 if(reduced)finish();else raf=requestAnimationFrame(frame);
 return ()=>{disposed=true;cancelAnimationFrame(raf);window.removeEventListener('resize',resize);cv.removeEventListener('evora-intro-skip',skip);};
}
