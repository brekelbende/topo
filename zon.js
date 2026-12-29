/* Topo Chopper: echte zonnestand. Rekent uit hoe hoog de zon nu staat op de plek waar de heli vliegt (alleen rekenwerk, geen internet).
   gfx.js zet dat om in dag, schemering of nacht. Alleen de hoogte is echt: in het spel hangt de zon altijd in het westen,
   omdat de schaduwen van het landschap daarop zijn uitgerekend, en overdag blijft het gouden uur. Keuze per apparaat: localStorage 'chopper-zon'. */
'use strict';
let zonEcht=false;
const ZON={nu:null,t:-1e9,n:0,h:0}; // nu: vaste tijd in ms, voor tests
function zonHoogte(ms,lon,lat){ // graden boven de horizon; formule uit de Astronomical Almanac, ongeveer 0,05 graad nauwkeurig (zonder luchtbreking)
  const r=Math.PI/180,d=ms/864e5-10957.5,g=(357.529+.98560028*d)*r,L=(280.459+.98564736*d+1.915*Math.sin(g)+.02*Math.sin(2*g))*r,e=(23.439-36e-8*d)*r;
  const ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)),dec=Math.asin(Math.sin(e)*Math.sin(L)),u=(280.46062+360.98564737*d+lon)*r-ra;
  return Math.asin(Math.sin(lat*r)*Math.sin(dec)+Math.cos(lat*r)*Math.cos(dec)*Math.cos(u))/r;
}
const ZONN=[[-18,1],[-12,.86],[-6,.52],[-1,.24],[0,.217],[3,.144],[6,.071],[8.9,0]]; // zonshoogte -> nacht 0-1; boven de horizon staat de getekende zon zo precies op zijn echte hoogte, tot 9 graden
function zonNaarNacht(h){
  if(h<=ZONN[0][0])return 1;for(let i=1;i<ZONN.length;i++){const[a,p]=ZONN[i-1],[b,q]=ZONN[i];if(h<b)return p+(q-p)*(h-a)/(b-a)}return 0;
}
function zonNacht(){ // voor gfx.js: één keer per seconde opnieuw rekenen is genoeg
  const t=performance.now();if(t-ZON.t<1000)return ZON.n;ZON.t=t;
  const[lo,la]=lonLat([heli.x,heli.y]);ZON.h=zonHoogte(ZON.nu==null?Date.now():ZON.nu,lo,la);return ZON.n=zonNaarNacht(ZON.h);
}
const zonAan=()=>zonEcht&&GFX.fx.dag;
function zonSync(){const b=$('kZon');b.textContent='ECHTE ZONNESTAND: '+(zonAan()?'AAN':'UIT');b.setAttribute('aria-pressed',zonAan())}
function zonInfo(){
  if(!GFX.ok)return $('fxD').textContent='Dit apparaat kan geen dag en nacht tonen. Daarvoor is WebGL2 nodig (grafische chip).';
  if(!zonAan())return $('fxD').textContent='Zet dag en nacht gelijk met de echte klok. Vlieg je \'s avonds, dan is het in het spel ook donker. Zet ook DAG EN NACHT aan.';
  ZON.t=-1e9;zonNacht();const h=Math.round(ZON.h);
  $('fxD').textContent='Nu bij de heli: de zon staat '+(h>=0?h+' graden hoog.':-h+' graden onder de horizon.')+' Alleen de hoogte is echt: de zon hangt hier altijd in het westen, en overdag blijft het licht goudkleurig.';
}
function zonUI(){
  zonEcht=store.get('zon',false)===true;const b=$('kZon');
  b.onclick=()=>{const v=!zonAan();zonEcht=v;store.set('zon',v);ZON.t=-1e9;if(v&&!GFX.fx.dag)GFX.set('dag',true);sfx('blip');fxSync();zonInfo()};
  b.onfocus=b.onpointerenter=zonInfo;
}
