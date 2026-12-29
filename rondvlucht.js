/* Topo Chopper: rondvlucht. De heli vliegt vanzelf langs alle plekken van de gekozen kaart en noemt de namen. Een rustige kennismaking:
   geen klok, geen punten, en er wordt niets bewaard (geen herhaling, sterren, stempels of topscores).
   Draait als game.mode 'rond' in de gewone speelstand, zodat kaart, kompas, geluid, pauze en bovenaanzicht vanzelf werken. */
'use strict';
const isRond=()=>!!game&&game.mode==='rond';
const ROND_SEC=2.6,ROND_MAX=9; // blijven hangen bij een plek; met voorlezen tot de stem klaar is, hooguit ROND_MAX
function rondRoute(l){ // kortste volgorde: vanaf elke plek steeds naar de dichtstbijzijnde, daarna kruisingen eruit halen (2-opt)
  const p=l.map(rondPlek),n=l.length,D=p.map(a=>p.map(b=>Math.hypot(a[0]-b[0],a[1]-b[1])));let best=null,bl=1e9;
  for(let s=0;s<n;s++){
    const r=[s],vrij=new Set(p.keys());vrij.delete(s);while(vrij.size){const a=r[r.length-1];let b=-1;for(const k of vrij)if(b<0||D[a][k]<D[a][b])b=k;r.push(b);vrij.delete(b)}
    for(let beter=true;beter;){beter=false;for(let i=0;i<n-1;i++)for(let j=i+1;j<n;j++){ // open route: ook de uiteinden mogen omdraaien
      const a=i?D[r[i-1]][r[j]]-D[r[i-1]][r[i]]:0,b=j<n-1?D[r[i]][r[j+1]]-D[r[j]][r[j+1]]:0;if(a+b<-1e-6){for(let x=i,y=j;x<y;x++,y--)[r[x],r[y]]=[r[y],r[x]];beter=true}}}
    let L=0;for(let i=1;i<n;i++)L+=D[r[i-1]][r[i]];if(L<bl){bl=L;best=r}
  }
  return best.map(i=>l[i]);
}
const HOOFDPLUS=['Reykjavik','Tallinn','Riga','Vilnius']; // hoofdsteden die op het werkblad bij Plus TOPO staan
function rondLand(it){ // in welk land ligt deze stad? Havensteden vallen soms net naast de vereenvoudigde kust: dan het dichtstbijzijnde land
  const c=centerOf(it);let k=inCountry(c[0],c[1]);for(let r=2;!k&&r<=8;r+=2)for(let a=0;!k&&a<12;a++)k=inCountry(c[0]+Math.cos(a*.5236)*r,c[1]+Math.sin(a*.5236)*r);
  return k&&BY['land'+k]?deNaam(BY['land'+k]):'';
}
const rondPlek=it=>{const c=centerOf(it);return[clamp(c[0],10,W-10),clamp(c[1],10,H-10)]}; // sommige zeeën hebben hun punt op de rand van de kaart
function rondSoort(it){ // "HOOFDSTAD VAN DUITSLAND"
  if(it.kind==='stad'){const l=rondLand(it);return ernst(it)?'HERDENKINGSPLEK'+(l?' IN '+l:''):it.cat==='stad'||HOOFDPLUS.includes(it.name)?'HOOFDSTAD'+(l?' VAN '+l:''):'STAD'+(l?' IN '+l:'')}
  return it.kind==='sea'?(/oceaan/i.test(it.name)?'OCEAAN':/zee/i.test(it.name)?'ZEE':'WATER'):{land:'LAND',river:'RIVIER',berg:'GEBERGTE',gebied:'GEBIED'}[it.kind];
}
function startRond(){
  audioInit();$('banner').hidden=true;$('weet').hidden=true;const l=rondRoute(ITEMS),c=rondPlek(l[0]);
  game={mode:'rond',niveau:{id:'rond',namen:true,cats:[]},diff:DIFFS.normaal,l,i:0,t:0,hier:false,halt:false,gez:new Set(),target:l[0],hint:true,land:null,bannerT:0,trailT:0,wp:false};
  const q=rondPlek(l[1]||l[0]);heli.phi=Math.atan2(q[0]-c[0],c[1]-q[1]);heli.x=clamp(c[0]-Math.sin(heli.phi)*45,4,W-4);heli.y=clamp(c[1]+Math.cos(heli.phi)*45,4,H-4);
  heli.spd=20;heli.yaw=0;heli.agl=heli.aglT=6;heli.alt=groundAt(heli.x,heli.y)+6;heli.trail=[[heli.x,heli.y]];heli.fl=0;heli.rings.length=0;cam.h=heli.alt+CAMUP;
  mapBig=false;state='play';show(null);layoutMap();rondNaar(0);
}
function rondNaar(i){ // op weg naar plek i
  if(i>=game.l.length)return rondKlaar();
  game.i=Math.max(0,i);game.target=game.l[game.i];game.hier=false;game.t=0;leesStop();rondHud();
}
function rondHud(){
  const it=game.target,h=game.hier;$('mWord').textContent=game.i+1+'/'+game.l.length+' · '+(h?ernst(it)?'OM NOOIT TE VERGETEN':'DIT IS':'OP WEG NAAR');
  $('mName').innerHTML=codeH(it)+it.name.toUpperCase();$('mNa').hidden=false;$('mNa').textContent=rondSoort(it);
  $('rVorige').disabled=!game.i;$('rHalt').textContent=game.halt?'VERDER':'PAUZE';$('rHalt').setAttribute('aria-pressed',game.halt);
}
function rondHier(){ // aangekomen: naam noemen
  const it=game.target;game.hier=true;game.t=0;game.gez.add(it.id);rondHud();if(!ernst(it))sfx('blip2');
  if(P.lees&&!muted)lees(it.name+'. '+(s=>s[0]+s.slice(1).toLowerCase())(rondSoort(it)).replace(/ (van|in) (de |het )?(.)/,(m,a,b,c)=>' '+a+' '+(b||'')+c.toUpperCase())+'.');
}
function rondStap(dt){
  const c=rondPlek(game.target),dx=c[0]-heli.x,dy=c[1]-heli.y,af=Math.hypot(dx,dy),stop=BV.aan?28:game.target.kind==='stad'?8:4; // vlak voor een stad stoppen: dan staat hij in beeld. Van boven nog eerder: daar is de heli groter getekend
  if(game.halt||game.hier)flyHeli(dt,{turn:0,thr:0,up:0,brake:true});
  else{
    const d=kHoek(Math.atan2(dx,-dy)-heli.phi),v=Math.abs(d)>.6?Math.min(12,af*.6):Math.min(TURBO,8+Math.max(0,af-stop)*1.5);
    heli.aglT=6;flyHeli(dt,{turn:clamp(d*2.2,-1,1),thr:heli.spd<v?1:heli.spd>v+3?-1:0,up:0,turbo:true}); // dicht bij het doel langzaam draaien, anders blijft hij er rondjes om vliegen
    if(af<=stop+1)rondHier();
  }
  if(!game.halt&&game.hier){game.t+=dt;if(game.t>ROND_SEC&&(!stem||game.t>ROND_MAX))return rondNaar(game.i+1)}
  game.wp=P.komp!=='uit';KS.t+=dt;KS.hoek+=kHoek(kHoek(Math.atan2(dx,-dy))-KS.hoek)*Math.min(1,dt*8);KS.hier=game.hier;
  game.trailT+=dt;if(game.trailT>.35){game.trailT=0;heli.trail.push([heli.x,heli.y]);if(heli.trail.length>500)heli.trail.shift()}
}
const rondVolgende=()=>{sfx('blip');rondNaar(game.i+1)},rondVorige=()=>{sfx('blip');rondNaar(game.i-1)},rondHalt=()=>{game.halt=!game.halt;sfx('blip');rondHud()};
function rondKlaar(){
  const n=game.gez.size,a=game.l.length;leesStop();state='over';if(rotG)rotG.gain.value=0;sfx('good');
  $('over').innerHTML='<div class="h sh">RONDVLUCHT KLAAR</div><div class="big sh">'+n+' VAN '+a+'</div><div class="tag" style="line-height:1.8">PLEKKEN GEZIEN OP DE KAART '+CFG.titel+(n<a?'<br>JE HEBT ER '+(a-n)+' OVERGESLAGEN':'')+'</div><div class="row" style="margin-top:calc(var(--u)*4)"><button class="b go" id="rMenu">MENU</button><button class="b school" id="rSchool">OEFEN IN DE VLIEGSCHOOL</button><button class="b" id="rNog">NOG EEN KEER</button></div>';
  $('rMenu').onclick=openMenu;$('rSchool').onclick=()=>{sfx('blip');openSchool()};$('rNog').onclick=startRond;show('over');$('rMenu').focus();
}
function rondKey(e){
  const k=e.code;if(k==='ArrowRight')rondVolgende();else if(k==='ArrowLeft')rondVorige();else if(k==='Space')rondHalt();
  else if(k==='KeyM')toggleMap();else if(k==='KeyB')bovenWissel();else if(k==='KeyP')pause(true);else if(e.key==='Escape')openMenu();
}
function rondPad(hit,go){ // A = pauze/verder, stick links/rechts = vorige/volgende
  if(hit&1)rondHalt();else if(hit&2048)bovenWissel();else if(hit&8||hit&2&&mapBig)toggleMap();else if(hit&(2|512))pause(true);else if(go===4)rondVolgende();else if(go===3)rondVorige();
}
function rondUI(){
  $('mRond').onclick=startRond;
  const k=(id,f)=>{const b=$(id);b.tabIndex=-1;b.onclick=()=>{b.blur();if(state==='play')f()}};
  k('rVorige',rondVorige);k('rHalt',rondHalt);k('rVolg',rondVolgende);k('rBoven',bovenWissel);k('rStop',openMenu);k('tBoven',bovenWissel);
}
