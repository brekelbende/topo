/* Topo Chopper: alles wat per piloot wordt onthouden. Profiel, slim herhalen, verdienen (heli's, kleuren, stickers, stempels),
   weetjes, vrachtmissies en het scherm HANGAR. Wordt vóór het script in index.html geladen; gebruikt daaruit store, SETS, $, sfx, enz. */
'use strict';
/* ---------- profiel: localStorage 'chopper-pil-<NAAM>' ----------
   leer = sterren vliegschool per kaart · srs = herhalen {kaart|item:[bakje, dag dat hij terugkomt, aantal fout]} · st = stempels {land:datum}
   hl, kl, sk = verdiende heli's, kleuren en stickers · mis = bezorgde pakketten · dg = [laatste speeldag, aantal speeldagen] · wt = hoe vaak een weetje is gezien
   komp, kdraai = kompaspijl en meedraaien (kompas.js) */
let P=null;
const leegP=()=>({v:1,leer:{},srs:{},st:{},hl:['wolf'],kl:[],sk:[],heli:'wolf',stk:'',kleur:'',mis:0,dg:[0,0],wt:{},lees:false,kroon:0,reeks:0,huis:0,zee:0,komp:'hulp',kdraai:true});
const pKey=n=>'pil-'+(n||'PILOOT'),bewaar=()=>store.set(pKey(pilot),P);
const kleurOk=c=>COLS.some(k=>k[1]===c)||KLEURX.some(k=>k[1]===c&&P.kl.includes(c));
function migreer(){ // eenmalig: sterren waren van iedereen samen. Alle bekende piloten krijgen een kopie, zodat niemand iets kwijtraakt; de oude sleutels blijven staan
  if(store.get('piloten',null))return;
  const namen=new Set([cleanName(store.get('naam',''))]);for(const k in scores)if(Array.isArray(scores[k]))scores[k].forEach(s=>{const n=cleanName(s&&s.naam);namen.add(n==='PILOOT'?'':n)});
  const leer={};for(const k in SETS)leer[k]=store.get('leer-'+k,{});
  for(const n of namen)if(!store.get(pKey(n),null))store.set(pKey(n),{...leegP(),leer,kleur:n===cleanName(store.get('naam',''))?store.get('kleur',''):''});
  store.set('piloten',[...namen].filter(Boolean));
}
function laadPiloot(n){
  const l=store.get('piloten',[]);let d=store.get(pKey(n),null);
  if(!d&&n&&!l.length)d=store.get(pKey(''),null); // speelde eerst zonder naam: neem die voortgang mee
  pilot=n;P=Object.assign(leegP(),d||{});if(!P.hl.includes(P.heli))P.heli='wolf';if(!P.sk.includes(P.stk))P.stk='';
  heliCol=kleurOk(P.kleur)?P.kleur:COLS[0][1];
  if(n&&!l.includes(n)){l.push(n);store.set('piloten',l)}
  store.set('naam',n);bewaar();
}
const heliBouw=()=>heliMesh(heliCol,P.heli,P.stk); // gfx.js heeft zelf ook een P
const heliSleutel=()=>heliCol+P.heli+P.stk; // verandert dit, dan bouwt gfx.js het model opnieuw

/* ---------- slim herhalen (Leitner-bakjes): goed = een bakje verder en later terug, fout = terug naar bakje 0 en vandaag nog een keer ---------- */
const SRS_D=[0,1,3,7,14,30],dag=()=>{const d=new Date();return Math.floor((d-d.getTimezoneOffset()*6e4)/864e5)};
const srsVan=it=>P.srs[SETK+'|'+it.id],aanBeurt=it=>{const r=srsVan(it);return!!r&&r[1]<=dag()};
function srsZet(it,goed){
  const t=dag(),r=srsVan(it)||[0,t,0];
  if(!goed){r[0]=0;r[1]=t;r[2]++}else if(r[1]<=t){r[0]=Math.min(5,r[0]+1);r[1]=t+SRS_D[r[0]]} // twee keer goed op één dag telt één keer
  P.srs[SETK+'|'+it.id]=r;bewaar();
}
function srsVolgorde(pool){ // eerst wat terug moet komen (moeilijkste voorop), met om de twee een nieuwe ertussen; daarna wat nog goed zit
  const s=shuffle(pool),a=s.filter(aanBeurt).sort((x,y)=>srsVan(x)[0]-srsVan(y)[0]),b=s.filter(i=>!srsVan(i)),c=s.filter(i=>srsVan(i)&&!aanBeurt(i)).sort((x,y)=>srsVan(x)[1]-srsVan(y)[1]),o=[];
  while(a.length||b.length){o.push(...a.splice(0,2));if(b.length)o.push(b.shift())}
  return o.concat(c);
}
const teHerhalen=()=>srsVolgorde(ITEMS.filter(aanBeurt));
const speeldag=()=>{if(P.dg[0]!==dag()){P.dg=[dag(),P.dg[1]+1];bewaar()}verdien()};

/* ---------- verdienen ---------- */
const HELIS=[['wolf','WOLF','',()=>true],['tandem','REUS','HAAL HET BREVET EUROPA IN DE VLIEGSCHOOL',()=>brevetOf('eu')],['libel','LIBEL','HAAL HET BREVET WEST-EUROPA IN DE VLIEGSCHOOL',()=>brevetOf('we')],['ijs','IJSVOGEL','HAAL HET BREVET NOORD-EUROPA IN DE VLIEGSCHOOL',()=>brevetOf('ne')]];
const KLEURX=[['TURKOOIS','#19b8b0',4],['LIMOEN','#a8e02a',8],['ZILVER','#c3ccd8',14],['GOUD','#d9a520',23]]; // aantal stempels
const STPAL={y:'#ffd23e',r:'#e2473a',w:'#ffffff',k:'#24153f',b:'#2f7fe0',g:'#3fae4a',o:'#f08a24',p:'#ff5fb0',n:'#8a5a32',c:'#8fe9ff'};
const STICKERS=[ // sleutel, naam, hoe verdien je hem, wanneer, plaatje van 10x10
 ['pakket','PAKKET','BEZORG JE EERSTE PAKKET',()=>P.mis>=1,'..........|.kkkkkkkk.|.knnyynnk.|.knnyynnk.|.kyyyyyyk.|.kyyyyyyk.|.knnyynnk.|.knnyynnk.|.kkkkkkkk.|..........'],
 ['ster','STER','BEZORG 25 PAKKETTEN',()=>P.mis>=25,'....yy....|....yy....|...yyyy...|yyyyyyyyyy|.yyyyyyyy.|..yyyyyy..|..yyyyyy..|.yyyyyyyy.|.yyy..yyy.|.y......y.'],
 ['bliksem','BLIKSEM','VIND 5 PLEKKEN ACHTER ELKAAR',()=>P.reeks>=5,'....yyyy..|...yyyy...|..yyyy....|.yyyyyyy..|yyyyyyy...|....yyy...|...yyy....|..yyy.....|..yy......|..y.......'],
 ['kroon','KROON','SPEEL RUSTIG OF MISSIES ZONDER FOUT',()=>P.kroon>=1,'..........|y...yy...y|yy..yy..yy|yyy.yy.yyy|yyyyyyyyyy|yryybbyyry|yryybbyyry|yyyyyyyyyy|yyyyyyyyyy|..........'],
 ['hart','HART','LAND THUIS BIJ DE DOMTOREN',()=>P.huis>=1,'..........|.rr....rr.|rrrr..rrrr|rwrrrrrrrr|rwrrrrrrrr|rrrrrrrrrr|.rrrrrrrr.|..rrrrrr..|...rrrr...|....rr....'],
 ['anker','ANKER','LAND OP HET WATER',()=>P.zee>=1,'...cccc...|...c..c...|...cccc...|.cccccccc.|....cc....|....cc....|c...cc...c|cc..cc..cc|.cccccccc.|...cccc...'],
 ['zon','ZON','SPEEL OP 5 VERSCHILLENDE DAGEN',()=>P.dg[1]>=5,'o...oo...o|.o......o.|...yyyy...|..yyyyyy..|o.yyyyyy.o|o.yyyyyy.o|..yyyyyy..|...yyyy...|.o......o.|o...oo...o'],
 ['uil','UIL','ONTHOUD 20 PLEKKEN (3 DAGEN GOED)',()=>Object.values(P.srs).filter(r=>r[0]>=3).length>=20,'nn......nn|nnnnnnnnnn|nwwwnnwwwn|nwkwnnwkwn|nwwwoowwwn|nnnnoonnnn|nnynnnnynn|nnnynnynnn|.nnnnnnnn.|..oo..oo..']];
const LANDEN=()=>[...new Set(Object.values(SETS).flatMap(s=>s.raw.filter(r=>r[1]==='land').map(r=>r[2])))].sort((a,b)=>a.localeCompare(b,'nl'));
function verdien(){ // kijkt wat er net is gehaald; wat je hebt blijft van jou
  if(!P)return;const n=Object.keys(P.st).length,nw=[];
  for(const h of HELIS)if(!P.hl.includes(h[0])&&h[3]()){P.hl.push(h[0]);nw.push('NIEUWE HELI: '+h[1])}
  for(const k of KLEURX)if(!P.kl.includes(k[1])&&n>=k[2]){P.kl.push(k[1]);nw.push('NIEUWE KLEUR: '+k[0])}
  for(const s of STICKERS)if(!P.sk.includes(s[0])&&s[3]()){P.sk.push(s[0]);nw.push('NIEUWE STICKER: '+s[1])}
  if(nw.length){bewaar();nw.forEach(melding)}
}
function stempel(naam){if(!naam||P.st[naam])return;const d=new Date();P.st[naam]=d.getDate()+'-'+(d.getMonth()+1)+'-'+d.getFullYear();bewaar();melding('NIEUW STEMPEL: '+naam.toUpperCase());verdien()}
const mldQ=[];let mldT=0;
function melding(t){if(game&&game.win)game.win.push(t);mldQ.push(t);if(!mldT)mldVolgende()}
function mldVolgende(){const e=$('toast'),t=mldQ.shift();mldT=0;if(!t){e.hidden=true;return}e.hidden=true;void e.offsetWidth;e.textContent=t;e.hidden=false;sfx('win');mldT=setTimeout(mldVolgende,2300)}

/* ---------- weetjes + voorlezen ---------- */
const weetVan=it=>WEETJES[it.name]||WEETJES[it.name+'|'+(it.kind==='land'?'land':'stad')]||'';
const kanLezen=typeof speechSynthesis!=='undefined'&&typeof SpeechSynthesisUtterance!=='undefined';
let stem=null; // vasthouden: anders ruimt Chrome hem soms op voor hij klaar is
function lees(t){if(!kanLezen)return;try{speechSynthesis.cancel();const u=stem=new SpeechSynthesisUtterance(t);u.lang='nl-NL';u.rate=.95;const v=speechSynthesis.getVoices().find(v=>/^nl[-_]NL/i.test(v.lang))||speechSynthesis.getVoices().find(v=>/^nl/i.test(v.lang));if(v)u.voice=v;u.onend=u.onerror=()=>{if(stem===u)stem=null};speechSynthesis.speak(u)}catch(e){stem=null}}
function leesStop(){stem=null;if(kanLezen)try{speechSynthesis.cancel()}catch(e){}}
function toonWeet(sleutel,tekst,extra){ // geeft terug hoe lang de heli blijft staan (seconden); LANDEN = meteen verder
  if(!tekst)return 1.2;const n=P.wt[sleutel]=(P.wt[sleutel]||0)+1;bewaar();
  const e=$('weet');e.innerHTML='<small>'+(/^Auschwitz/.test(sleutel)?'OM NOOIT TE VERGETEN':'WEETJE')+'</small>'+(extra?'<em>'+extra+'</em>':'')+'<p>'+tekst+'</p><i>'+(pad.use?pad.L[0]:isTouch?'TIK':'SPATIE')+' = VERDER</i>';e.hidden=false;
  if(P.lees&&!muted)lees((extra?extra.toLowerCase()+' ':'')+tekst);
  return n>2&&!extra?2.4:Math.min(8,1.8+(tekst.length+(extra?extra.length:0))/15); // al vaker gezien: korter
}
const weetWeg=()=>{$('weet').hidden=true;leesStop()};

/* ---------- vrachtmissies: ophalen in A, bezorgen in B ---------- */
const VRACHT=['HET PAKKET','DE KOFFER','DE VOETBAL','DE TAART','DE KNUFFELBEER','DE GITAAR','DE POSTZAK','DE PLANT','HET BOEK','DE FIETS'];
const ernst=it=>it.name==='Auschwitz'; // herdenkingsplek: geen confetti, geen pakketjes
const deNaam=it=>{const n=it.name.toUpperCase();if(/^HET /.test(n))return n;if(['Verenigd Koninkrijk','Oeralgebergte','Ruhrgebied'].includes(it.name))return'HET '+n;return it.cat==='water'||it.kind==='river'||it.kind==='berg'||it.name==='Noordkaap'?'DE '+n:n};
function lonLat([x,y]){const[PX,PY,PA,PB,PN,PL]=PROJ[SETK],dx=x-PX,dy=y-PY;return[PL+Math.atan2(dx,dy)/PN*57.2958,(Math.hypot(dx,dy)-PA)/PB]} // omgekeerde kaartprojectie
function ligging(a,b){ // "RIGA LIGT TEN OOSTEN VAN OSLO": windstreek van b, gezien vanuit a (niet bij zeeën en rivieren, die liggen overal)
  if([a,b].some(i=>i.cat==='water'||i.kind==='river'))return'';const p=lonLat(centerOf(a)),q=lonLat(centerOf(b)),dx=(q[0]-p[0])*Math.cos((p[1]+q[1])/114.59),dy=q[1]-p[1];
  const w=['NOORDEN','NOORDOOSTEN','OOSTEN','ZUIDOOSTEN','ZUIDEN','ZUIDWESTEN','WESTEN','NOORDWESTEN'][(Math.round(Math.atan2(dx,dy)/(Math.PI/4))+8)%8];
  return deNaam(b)+(/^(Alpen|Pyreneeën|Ardennen)$/.test(b.name)?' LIGGEN':' LIGT')+' TEN '+w+' VAN '+deNaam(a)+'.';
}
const losVanElkaar=(a,b)=>{const p=centerOf(a),q=centerOf(b);return a.name!==b.name&&!isHit(b,p[0],p[1])&&!isHit(a,q[0],q[1])}; // niet van Zweden naar Stockholm

/* ---------- scherm HANGAR: heli's, kleuren, stickers en paspoort ---------- */
const stkPlaat=(s,c)=>{const x=c.getContext('2d');x.clearRect(0,0,10,10);s[4].split('|').forEach((r,j)=>[...r].forEach((k,i)=>{if(STPAL[k]){x.fillStyle=STPAL[k];x.fillRect(i,j,1,1)}}))};
let hTab='heli';
function openHangar(tab){if(tab)hTab=tab;state='hangar';sfx('blip');hTeken();show('hangar');$(hTab==='heli'?'hT0':'hT1').focus()}
function hTeken(){
  const n=Object.keys(P.st).length,L=LANDEN();$('hNaam').textContent=(hTab==='heli'?'HANGAR':'PASPOORT')+(pilot?' VAN '+pilot:'');
  $('hT0').setAttribute('aria-pressed',hTab==='heli');$('hT1').setAttribute('aria-pressed',hTab!=='heli');$('hHeli').hidden=hTab!=='heli';$('hPas').hidden=hTab==='heli';
  $('hInfo').textContent=hTab==='heli'?'KIES JE HELI, KLEUR EN STICKER':n+' VAN '+L.length+' LANDEN BEZOCHT · '+P.mis+' PAKKETTEN BEZORGD';
  const rij=(id,l,mk)=>{const r=$(id);r.innerHTML='';l.forEach(d=>r.appendChild(mk(d)))};
  const knop=(cls,heb,aan,naam,hoe,doe)=>{const b=document.createElement('button');b.className=cls+(heb?'':' slot');b.setAttribute('aria-pressed',aan);b.setAttribute('aria-label',heb?naam:naam+', '+hoe);
    b.onfocus=b.onpointerenter=()=>$('hInfo').textContent=heb?naam:'NOG OP SLOT: '+hoe;
    b.onclick=()=>{if(!heb){sfx('bad');$('hInfo').textContent='NOG OP SLOT: '+hoe;return}doe();bewaar();paintHeli();sfx('blip2');b.parentNode.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b))};return b};
  if(hTab==='heli'){
    rij('hHelis',HELIS,h=>{const b=knop('b',P.hl.includes(h[0]),P.heli===h[0],h[1],h[2],()=>P.heli=h[0]);b.textContent=P.hl.includes(h[0])?h[1]:'?';return b});
    rij('hCols',COLS.concat(KLEURX),k=>{const heb=kleurOk(k[1]),b=knop('sw',heb,heliCol===k[1],k[0],'VERZAMEL '+k[2]+' STEMPELS (JE HEBT ER '+n+')',()=>{heliCol=P.kleur=k[1]});b.style.background=heb?k[1]:'';if(!heb)b.textContent='?';return b});
    rij('hStk',[['','GEEN STICKER']].concat(STICKERS),s=>{const heb=!s[0]||P.sk.includes(s[0]),b=knop('stk',heb,P.stk===s[0],s[1],s[2],()=>P.stk=s[0]);if(s[4]){const c=document.createElement('canvas');c.width=c.height=10;stkPlaat(s,c);b.appendChild(c)}else b.textContent='X';return b});
  }else rij('hLand',L,naam=>{const d=P.st[naam],b=document.createElement('button');b.className='stp'+(d?' heb':'');b.style.setProperty('--k',['#ff7ad9','#7dff8a','#8fe9ff','#ffd23e','#ff9d5c'][naam.length%5]);b.style.setProperty('--r',(naam.charCodeAt(1)%7-3)+'deg');
    b.innerHTML='<span>'+(naam==='Verenigd Koninkrijk'?'VERENIGD<br>KONINKRIJK':naam.toUpperCase())+'</span><small>'+(d||'NOG NIET')+'</small>';
    b.onclick=b.onfocus=()=>$('hInfo').textContent=d?(WEETJES[naam]||WEETJES[naam+'|land']||naam):'LAND IN '+(naam==='Verenigd Koninkrijk'?'HET ':'')+naam.toUpperCase()+' VOOR DIT STEMPEL';return b});
}
