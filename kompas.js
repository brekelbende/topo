/* Topo Chopper: kompas boven in beeld met een pijl (waypoint) naar het doel. Wordt vóór het script in index.html geladen en gebruikt daaruit heli, game, $, enz.
   Keuzes per piloot (profiel in beloning.js): P.komp = 'hulp' (pijl verschijnt na een paar seconden) | 'altijd' | 'uit'; P.kdraai = kompas draait mee met de heli, anders noord boven.
   game.wp = pijl zichtbaar, game.wpHulp = de pijl heeft echt geholpen (telt dan niet als 'zelf geweten' bij slim herhalen). */
'use strict';
const KOMP_SEC=8; // wachttijd bij NORMAAL; schaalt met de moeilijkheid, net als de hint
const KOMPM={hulp:'NA '+KOMP_SEC+' SEC',altijd:'ALTIJD',uit:'UIT'};
const KS={hoek:0,t:0,cel:0,hier:false,sz:0};
const kHoek=a=>Math.atan2(Math.sin(a),Math.cos(a)); // naar -180..180 graden
function kompDoel(it){ // punt om naartoe te wijzen: bij rivier, gebergte en zee het dichtstbijzijnde stuk
  const l=it.kind==='river'?rivPts[it.code]:it.kind==='berg'?mtPts[it.code]:it.kind==='sea'?GEO.seas[it.code]:null;if(!l)return centerOf(it);
  let b=l[0],bd=1e9;for(const p of l){const d=Math.hypot(p[0]-heli.x,p[1]-heli.y);if(d<bd){bd=d;b=p}}return b;
}
const kompRicht=()=>{const p=kompDoel(game.target);return Math.atan2(p[0]-heli.x,heli.y-p[1])}; // 0 = noord, met de klok mee
function kompNieuw(){game.wp=game.wpHulp=false;KS.hier=false;KS.cel=0}
function kompTick(dt){
  if(P.komp==='uit'){game.wp=false;return}
  if(!game.wp&&(P.komp==='altijd'||game.qT>=KOMP_SEC*game.diff.hint)){
    game.wp=true;KS.t=0;KS.hoek=kompRicht();KS.hier=isHit(game.target,heli.x,heli.y);
    if(P.komp==='altijd')game.wpHulp=true;
    else{if(!KS.hier&&Math.abs(kHoek(KS.hoek-heli.phi))>.8)game.wpHulp=true;sfx('blip2')} // vloog je al de goede kant op, dan wist je het zelf
  }
  if(!game.wp)return;
  KS.t+=dt;KS.hoek+=kHoek(kompRicht()-KS.hoek)*Math.min(1,dt*8);
  if((KS.cel-=dt)<=0){KS.cel=.15;KS.hier=isHit(game.target,heli.x,heli.y)}
}
function kompTeken(time){
  const cv=$('komp'),aan=P.komp!=='uit';if(cv.hidden===aan)kompSync();if(!aan)return;
  const n=Math.round(cv.clientWidth*Math.min(2,window.devicePixelRatio||1));if(!n)return;if(n!==KS.sz){KS.sz=n;cv.width=cv.height=n}
  const c=cv.getContext('2d'),u=n/48,R=22*u,draai=P.kdraai?-kHoek(heli.phi)*(1-cam.bo):0,tau=Math.PI*2; // 48 eenheden breed, gelijk aan --u; van boven (cam.bo) staat noord altijd boven
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,n,n);c.translate(n/2,n/2);
  for(const[r,k]of[[23.6,'#24153f'],[22.9,'#ff2e88'],[22.1,'#ffd23e'],[21.3,'#24153f']]){c.fillStyle=k;c.beginPath();c.arc(0,0,r*u,0,tau);c.fill()}
  c.fillStyle='#04140e';c.beginPath();c.arc(0,0,20.2*u,0,tau);c.fill();
  c.save();c.rotate(draai); // roos
  c.strokeStyle='rgba(120,255,175,.75)';c.lineWidth=.6*u;c.beginPath();
  for(let k=0;k<24;k++){if(k%6===0)continue;const a=k*tau/24,r=(k%3?18.6:17)*u;c.moveTo(Math.sin(a)*r,-Math.cos(a)*r);c.lineTo(Math.sin(a)*20*u,-Math.cos(a)*20*u)}c.stroke();
  c.textAlign='center';c.textBaseline='middle';c.font=5.4*u+'px "Press Start 2P",monospace';
  ['N','O','Z','W'].forEach((t,k)=>{const a=k*tau/4;c.save();c.translate(Math.sin(a)*16.2*u,-Math.cos(a)*16.2*u);c.rotate(-draai);c.fillStyle=k?'#8fe9ff':'#ff5d6d';c.fillText(t,0,.4*u);c.restore()}); // letters blijven rechtop
  c.restore();
  const op=game.wp&&Math.abs(kHoek(KS.hoek-heli.phi))<.21; // op koers (binnen 12 graden)
  if(game.wp&&KS.hier){ // boven het doel: geen pijl maar een knipperende ring
    c.globalAlpha=(time*4|0)%2?1:.45;c.strokeStyle='#7dff8a';c.lineWidth=2.2*u;c.beginPath();c.arc(0,0,11.4*u,0,tau);c.stroke();c.globalAlpha=1;
  }
  const h=k=>{c.beginPath();c.moveTo(0,-5.2*k);c.lineTo(3.2*k,4*k);c.lineTo(0,2*k);c.lineTo(-3.2*k,4*k);c.closePath()};
  c.save();c.rotate(heli.phi+draai);h(u);c.fillStyle=heliCol;c.fill();c.lineWidth=.9*u;c.strokeStyle='#fff';c.stroke();c.restore();
  if(game.wp&&!KS.hier){
    const s=u*(KS.t<.4?1.9-KS.t*2.25:op?1:1+.09*Math.sin(time*7)); // springt in beeld, daarna rustig pulseren
    c.save();c.rotate(KS.hoek+draai);c.translate(0,-13*u);c.scale(s,s);c.beginPath();c.moveTo(0,-8);c.lineTo(6.4,.6);c.lineTo(2.5,.6);c.lineTo(2.5,5.4);c.lineTo(-2.5,5.4);c.lineTo(-2.5,.6);c.lineTo(-6.4,.6);c.closePath();
    c.lineJoin='round';c.lineWidth=2.6;c.strokeStyle='#24153f';c.stroke();c.fillStyle=op?'#7dff8a':'#ffd23e';c.fill();c.restore();
  }
}
function kompSync(){ // knoppen in INSTELLINGEN, en ruimte maken boven in beeld
  $('komp').hidden=P.komp==='uit';$('stage').classList.toggle('komp',P.komp!=='uit');
  $('kKomp').textContent='KOMPASPIJL: '+KOMPM[P.komp];$('kDraai').textContent='KOMPAS DRAAIT MEE: '+(P.kdraai?'AAN':'UIT');
  $('kKomp').setAttribute('aria-pressed',P.komp!=='uit');$('kDraai').setAttribute('aria-pressed',P.kdraai);
}
function kompInfo(i){$('fxD').textContent=i?(P.kdraai?'De vliegrichting is boven. Wijst de pijl omhoog, dan vlieg je goed.':'Noord blijft boven, net als op de kaart. De heli in het midden draait.')
  :{hulp:'Weet je het na '+KOMP_SEC+' seconden nog niet? Dan wijst een pijl naar het doel. Bij makkelijk eerder, bij moeilijk later.',altijd:'De pijl wijst altijd meteen naar het doel.',uit:'Geen kompas. Alleen de kaart helpt je.'}[P.komp]+' Geldt voor '+(pilot||'deze piloot')+'.'}
function kompUI(){
  $('kKomp').onclick=()=>{const k=Object.keys(KOMPM);P.komp=k[(k.indexOf(P.komp)+1)%k.length];if(game)game.wp=false;bewaar();sfx('blip');kompSync();kompInfo(0)};
  $('kDraai').onclick=()=>{P.kdraai=!P.kdraai;bewaar();sfx('blip');kompSync();kompInfo(1)};
  [$('kKomp'),$('kDraai')].forEach((b,i)=>b.onfocus=b.onpointerenter=()=>kompInfo(i));
}
