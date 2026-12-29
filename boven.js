/* Topo Chopper: bovenaanzicht. Eén knop (B) laat de camera omhoog klimmen en kantelen tot hij recht naar beneden kijkt, met het noorden boven, en weer terug.
   De echte camera uit flyHeli blijft doorlopen; bovenCam() zet er elk beeld een andere voor in de plaats en bovenUit() zet hem terug.
   gfx.js tekent met cam.pit (kijkhoek omlaag) en cam.bo (0 = gewoon, 1 = recht van boven). Het klassieke beeld kan niet kantelen: dat gaat onderweg over op een platte kaart.
   Tijdens een spel staan er geen namen bij: alleen grenzen en stippen, net als op de radarkaart. In de rondvlucht wel. */
'use strict';
const BOVEN_H=190,BOVEN_SEC=1.3,BOVEN_HELI=5; // hoogte (beeldbreedte = 2x), duur van de overgang, hoeveel groter de heli wordt
const BV={aan:false,t:0,g:null,k:0,c:null,lijn:null,oud:{}};
function bovenWissel(){if(state!=='play')return;BV.aan=!BV.aan;sfx('blip');bovenSync()}
function bovenSync(){const t=BV.aan?'TERUG':'VAN BOVEN';$('tBoven').textContent=$('rBoven').textContent=t;$('tBoven').setAttribute('aria-pressed',BV.aan);$('rBoven').setAttribute('aria-pressed',BV.aan)}
function bovenCam(dt){ // vóór het tekenen
  if(game!==BV.g){BV.g=game;BV.aan=false;BV.t=0;bovenSync()}
  if(BV.t===0||BV.t===1)BV.k=Math.round(cam.phi/(2*Math.PI)); // heli.phi loopt door na een rondje: draai altijd de korte kant op naar het noorden
  BV.t=clamp(BV.t+(BV.aan?dt:-dt)/BOVEN_SEC,0,1);if(!BV.t){cam.bo=cam.pit=0;return}
  const o=BV.oud;for(const k of['x','y','h','phi','hz','roll'])o[k]=cam[k];
  const e=BV.t*BV.t*(3-2*BV.t),a=e*Math.PI/2,cp=Math.cos(a),sp=Math.sin(a),phi=(cam.phi-BV.k*2*Math.PI)*(1-e),fx=Math.sin(phi),fy=-Math.cos(phi);
  const d=CAMD*Math.pow(BOVEN_H/CAMD,e),up=(cam.h-heli.alt)*(1-e),r=sp*up-cp*d; // camera op een boog om de heli
  cam.x=heli.x+fx*r;cam.y=heli.y+fy*r;cam.h=Math.max(heli.alt+sp*d+cp*up,groundAt(cam.x,cam.y)+1.6);cam.phi=phi;cam.hz=o.hz+(RH/2-o.hz)*e;cam.roll=o.roll*(1-e);cam.pit=a;cam.bo=e;
}
function bovenUit(){if(cam.bo)Object.assign(cam,BV.oud)}
function bovenP(x,y,z){ // kaartpunt -> schermpunt [x, y, diepte], zelfde projectie als gfx.js
  const fx=Math.sin(cam.phi),fy=-Math.cos(cam.phi),cp=Math.cos(cam.pit),sp=Math.sin(cam.pit),dx=x-cam.x,dy=y-cam.y,v=dx*fx+dy*fy,h=cam.h-z,q=v*cp+h*sp;
  return[RW/2+(dy*fx-dx*fy)/q*K,cam.hz+(h*cp-v*sp)/q*K,q];
}
const bovenGr=(x,y)=>GFX.on?groundAt(x,y):0; // het klassieke bovenaanzicht is plat
function renderBoven(time){ // klassiek beeld: eerst het gewone landschap, vanaf een derde van de weg een platte kaart onder dezelfde camera
  if(cam.bo<.3){const hz=cam.hz;cam.hz=Math.round(hz-Math.tan(cam.pit)*K);renderWorld(time);cam.hz=hz;return}
  const fx=Math.sin(cam.phi),fy=-Math.cos(cam.phi),cp=Math.cos(cam.pit),sp=Math.sin(cam.pit),nev=1-cam.bo;
  for(let y=0,i=0;y<RH;y++){
    const v=(cam.hz-y-.5)/K,dz=sp-cp*v;if(dz<.02){for(let x=0;x<RW;x++)fb[i++]=FOGC;continue}
    const z=cam.h/dz,g=(cp+sp*v)*z,s=z/K,fi=(Math.pow(clamp((z-FOG0)/(FAR-FOG0),0,1),.8)*256*nev)|0,ver=s>.6;
    let px=cam.x+fx*g+fy*s*(RW/2-.5)+MG,py=cam.y+fy*g-fx*s*(RW/2-.5)+MG;
    for(let x=0;x<RW;x++,px-=fy*s,py+=fx*s){let c=0xff7c3016;if(px>=0&&py>=0&&px<FW-1&&py<FH-1)c=ver?cmap2[(py|0)*FW+(px|0)]:cmap[(py*S|0)*MW+(px*S|0)];fb[i++]=fi>0?fogMix(c,fi):c}
  }
  sctx.putImageData(img,0,0);
}
function bovenHeli(time){ // de heli als het 3D-model uit staat
  if(GFX.heli3)return;const[x,y]=bovenP(heli.x,heli.y,GFX.on?heli.alt:0),c=sctx;
  if(cam.bo<.3){const s=1-cam.bo*1.8;c.drawImage(heliSpr,Math.round(x-32*s),Math.round(y-30*s),64*s,48*s);return}
  c.save();c.translate(Math.round(x),Math.round(y));c.rotate(heli.phi-cam.phi);const v=(a,b,w,h,k)=>{c.fillStyle=k;c.fillRect(a,b,w,h)};
  v(-2,2,4,15,'#24153f');v(-1,2,2,14,heliCol);v(-5,14,10,3,'#24153f');v(-4,15,8,1,heliCol);
  c.fillStyle='#24153f';c.beginPath();c.ellipse(0,-2,6.5,9.5,0,0,7);c.fill();c.fillStyle=heliCol;c.beginPath();c.ellipse(0,-2,5,8,0,0,7);c.fill();c.fillStyle='#8fe9ff';c.beginPath();c.ellipse(0,-6,3,3,0,0,7);c.fill();
  c.fillStyle='rgba(230,235,255,.25)';c.beginPath();c.arc(0,-1,16,0,7);c.fill();c.strokeStyle='#fff';c.lineWidth=1.5;c.beginPath();for(let b=0;b<2;b++){const a=heli.rotor+b*Math.PI/2;c.moveTo(-Math.cos(a)*16,-1-Math.sin(a)*16);c.lineTo(Math.cos(a)*16,-1+Math.sin(a)*16)}c.stroke();c.restore();
}
function bovenLijnen(){ // grenzen en kusten als losse stukken met hun omtrek, één keer per kaart
  if(BV.c===ctyP)return BV.lijn;BV.c=ctyP;const l=BV.lijn=[];
  const erbij=(d,w)=>parsePts(d).forEach(p=>{if(p.length<2)return;if(w)p.push(p[0]);for(let i=0;i<p.length-1;i+=60){const q=p.slice(i,i+61),X=q.map(a=>a[0]),Y=q.map(a=>a[1]);l.push({p:q,a:Math.min(...X),b:Math.max(...X),c:Math.min(...Y),d:Math.max(...Y)})}});
  for(const k in GEO.quiz)erbij(GEO.quiz[k],1);GEO.other.forEach(o=>erbij(o[1],1));return l;
}
const BVK={land:'#ffffff',stad:'#ffd23e',river:'#8fe9ff',sea:'#8fe9ff',berg:'#ffb27a',gebied:'#7dff8a'};
function bovenLaag(time){ // over het beeld heen: grenzen, stippen, richting van de heli en (alleen in de rondvlucht) namen
  const al=clamp((cam.bo-.55)/.4,0,1);if(!al)return;const c=sctx,rond=isRond(),k=K/cam.h,rx=RW/2/k+12,ry=RH/2/k+12,x0=cam.x-rx,x1=cam.x+rx,y0=cam.y-ry,y1=cam.y+ry;
  c.save();c.globalAlpha=al;c.lineJoin='round';
  c.beginPath();for(const l of bovenLijnen()){if(l.b<x0||l.a>x1||l.d<y0||l.c>y1)continue;l.p.forEach((p,i)=>{const[x,y]=bovenP(p[0],p[1],bovenGr(p[0],p[1]));i?c.lineTo(x,y):c.moveTo(x,y)})}
  c.strokeStyle='rgba(36,21,63,.45)';c.lineWidth=2.4;c.stroke();c.strokeStyle='rgba(255,244,214,.75)';c.lineWidth=1;c.stroke();
  if(game&&game.hint&&(rond||(time*3|0)%2===0)){c.save();c.globalAlpha=al*(rond?.45+.2*Math.sin(time*4):.8);c.translate(RW/2-cam.x*k,RH/2-cam.y*k);c.scale(k,k);drawHint(c,game.target,1/k,{px:true,f:'rgba(255,46,136,.5)',s:'#ff2e88'});c.restore()} // plat getekend: in de bergen een paar pixels ernaast
  for(const q in GEO.cities){const[a,b]=GEO.cities[q];if(a<x0||a>x1||b<y0||b>y1)continue;const p=bovenP(a,b,bovenGr(a,b)),x=Math.round(p[0]),y=Math.round(p[1]),it=ITEMS.find(i=>i.kind==='stad'&&i.code===q);
    if(!it||it.cat==='stad'){c.fillStyle='#24153f';c.fillRect(x-4,y-4,8,8);c.fillStyle='#fff';c.fillRect(x-3,y-3,6,6);c.fillStyle='#c4261d';c.fillRect(x-2,y-2,4,4)} // hoofdstad: vierkant, zoals op de kaart
    else{c.fillStyle='#24153f';c.fillRect(x-3,y-3,6,6);c.fillStyle='#ff8a8a';c.fillRect(x-2,y-2,4,4)}}
  if(rond)bovenNamen(c,x0,x1,y0,y1);
  {const[x,y]=bovenP(heli.x,heli.y,GFX.on?heli.alt:0);c.translate(x,y);c.rotate(heli.phi-cam.phi);c.beginPath();c.moveTo(0,-24);c.lineTo(5.5,-16);c.lineTo(0,-18);c.lineTo(-5.5,-16);c.closePath();c.lineWidth=2.5;c.strokeStyle='#24153f';c.stroke();c.fillStyle='#ffd23e';c.fill()} // pijlpunt vóór de neus
  c.restore();
}
function bovenNamen(c,x0,x1,y0,y1){ // het doel eerst; andere namen alleen waar plaats is
  const vol=[];c.font='8px "Press Start 2P",monospace';c.textAlign='left';c.textBaseline='alphabetic';
  for(const it of [game.target,...ITEMS]){if(it===game.target&&vol.length)continue;const p=centerOf(it);if(p[0]<x0||p[0]>x1||p[1]<y0||p[1]>y1)continue;
    const q=bovenP(p[0],p[1],bovenGr(p[0],p[1])),t=it.name.toUpperCase(),w=c.measureText(t).width,x=Math.round(clamp(q[0]-w/2,4,RW-w-4)),y=Math.round(q[1]+(it===game.target&&p[1]>heli.y?15:it.kind==='stad'?-7:4)),r=[x-2,y-10,x+w+2,y+3];
    if(it!==game.target&&(r[1]<2||r[1]<58&&r[0]<165||r[1]<52&&r[2]>165&&r[0]<220||r[3]>98&&r[2]>262||r[3]>186||vol.some(v=>r[0]<v[2]&&r[2]>v[0]&&r[1]<v[3]&&r[3]>v[1])))continue; // niet onder het naamvak, het kompas, de kaart of de knoppen
    vol.push(r);c.lineWidth=3;c.strokeStyle='#24153f';c.strokeText(t,x,y);c.fillStyle=it===game.target?'#ff9ad0':BVK[it.kind];c.fillText(t,x,y)}
}
