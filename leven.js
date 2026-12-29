/* Topo Chopper: LEVEN. Bootjes, auto's, vogels en windmolens voor gfx.js (alleen WebGL2). Puur decor: geen botsingen, geen invloed op het spel.
   Alles volgt uit hash(plek) en de klok: zelfde plek en tijd = zelfde beeld. Maat en assen als in models.js; vooruit = +x.
   Tekenen: per soort één instanced aanroep. Alle plekken staan in één buffer (IB) die elk beeld één keer vers gevuld wordt; vogels zijn losse driehoeken (VB). */
'use strict';
const LEVEN=(()=>{
  const TAU=6.28319,cos=Math.cos,sin=Math.sin,zacht=(a,b,v)=>{v=Math.max(0,Math.min(1,(v-a)/(b-a)));return v*v*(3-2*v)};
  /* ---------- modellen ---------- */
  const romp=(b,L,B,z,k,col,rand)=>{const p=[[-L,-B*.75],[-L*.3,-B],[L*.35,-B*.85],[L,0],[L*.35,B*.85],[-L*.3,B],[-L,B*.75]];b.pen(col);b.slab(p,-.22,z*.7,k);b.pen(rand);b.slab(p.map(q=>[q[0]*k,q[1]*k]),z*.7,z,1.02,'#b98f62')};
  const M={
    zeil(b){romp(b,.68,.2,.2,1.1,'#f4ede2','#2f6fb0');b.pen('#e9dfd0');b.box(-.3,-.1,.2,.2,.1,.31,'#c9bca8');b.pen('#ffc66a',MAT.glow);b.box(-.2,-.105,.23,.05,.105,.28);
      b.pen('#8a6a4a');b.bar([.12,0,.18],[.12,0,1.95],.024,4,.014);b.bar([.12,0,.42],[-.62,.1,.42],.02);
      b.pen('#fff6e6');b.quad([.1,0,.47],[-.3,.12,.47],[-.13,.1,1.15],[.1,0,1.15]);b.tri([-.3,.12,.47],[-.6,.1,.47],[-.13,.1,1.15]);b.pen('#ff8a5c');b.tri([.1,0,1.15],[-.13,.1,1.15],[.1,0,1.88]); // grootzeil met gekleurde top
      b.pen('#ffe9c4');b.tri([.16,0,1.6],[.36,-.09,.36],[.66,0,.3]);b.pen('#ffe0a0',MAT.glow);b.box(.095,-.025,1.95,.145,.025,2.0)},
    vis(b){romp(b,.74,.27,.3,1.14,'#c2473c','#f0e4cc');b.pen('#f4ecdc',MAT.win);b.box(.02,-.17,.3,.4,.17,.66,'#3f7f8c');b.pen('#ffc66a',MAT.glow);b.box(.395,-.13,.48,.415,.13,.58);
      b.pen('#7a5a40');b.bar([-.12,0,.3],[-.12,0,1.2],.03,4,.02);for(const s of[-1,1])b.bar([-.12,0,.42],[-.62,s*.4,.98],.018);b.pen('#4f8f7a');b.box(-.62,-.13,.3,-.3,.13,.42);b.pen('#ffe0a0',MAT.glow);b.box(-.155,-.035,1.18,-.085,.035,1.25)},
    vracht(b){romp(b,2.4,.44,.5,1.04,'#8c3240','#41314a');const K=['#d8643c','#3f8fb0','#e0b040','#5a9a62','#b8b0c4','#b04a6a'];
      for(let i=0;i<6;i++)for(let j=0;j<2;j++){const x=-1.05+i*.48,h=.5+.22*(1+((i*5+j*3)%7>1?1:0)+((i*3+j)%5>2?1:0));for(let z=.5,k=0;z<h-.01;z+=.22,k++){b.pen(K[(i*7+j*3+k*5)%6]);b.box(x,j?.01:-.38,z,x+.44,j?.38:-.01,z+.21)}}
      b.pen('#f0e8dc',MAT.win);b.box(-1.95,-.34,.5,-1.4,.34,1.35);b.pen('#f0e8dc');b.box(-1.9,-.44,1.35,-1.42,.44,1.52,'#c8bcb4');b.pen('#ffc66a',MAT.glow);b.box(-1.43,-.4,1.38,-1.4,.4,1.48);
      b.pen('#e06a3c');b.cyl(-1.75,0,1.5,1.85,.1,.09,7);b.pen('#8a8296');b.bar([1.9,0,.5],[1.9,0,1.15],.03);b.pen('#ffe0a0',MAT.glow);b.box(1.86,-.04,1.15,1.94,.04,1.23);b.box(-1.54,-.04,1.52,-1.46,.04,1.62)},
    veer(b){romp(b,1.75,.42,.4,1.05,'#f6f0e8','#2f62b0');b.pen('#f6f0e8',MAT.win);b.box(-1.45,-.38,.4,1.0,.38,.72,'#d8d0cc');b.pen('#f6f0e8',MAT.win);b.box(-1.2,-.33,.72,.75,.33,.98,'#d8d0cc');
      b.pen('#f6f0e8');b.box(.3,-.36,.98,.66,.36,1.16,'#c8bcb4');b.pen('#ffc66a',MAT.glow);b.box(.65,-.32,1.02,.68,.32,1.12);b.pen('#e04a5c');b.box(-.6,-.13,.98,-.25,.13,1.36,'#41314a');b.pen('#ffe0a0',MAT.glow);b.box(.44,-.03,1.16,.5,.03,1.26);b.box(-1.5,-.03,.72,-1.44,.03,.8)},
    zog(b){b.pen('#fff4ee',7);for(const s of[-1,1]){b.quad([.48,s*.0,0],[.42,s*.12,0],[-1.7,s*.95,0],[-1.7,s*.62,0],1,1)}b.quad([-.35,-.13,0],[-.35,.13,0],[-2.1,.24,0],[-2.1,-.24,0],1,1)}, // V van schuim en een spoor erachter (maat: scheepslengte 1)
    auto(b){b.pen('#ffffff');b.box(-.21,-.09,-.06,.21,.09,.085);b.pen('#5c6488',MAT.glass);b.taper(-.03,0,.13,.08,.09,.065,.085,.16,'#ffffff')},
    lamp(b){for(const s of[-1,1]){b.pen('#ffeccb',MAT.glow);b.box(.2,s*.06-.028,.0,.226,s*.06+.028,.06);b.pen('#b81408',MAT.glow);b.box(-.226,s*.06-.028,.015,-.2,s*.06+.028,.065)}},
    molen(b){b.pen('#8e4f3c');b.cyl(0,0,-1,.42,.56,.47,8);b.pen('#5e4a3c');b.cyl(0,0,.42,.47,.68,.68,8);for(let i=0;i<8;i++){const a=(i+.5)*TAU/8,c=(i+1.5)*TAU/8,P=(a,z)=>[cos(a)*.66,sin(a)*.66,z];b.bar(P(a,.47),P(a,.6),.016);b.bar(P(a,.6),P(c,.6),.014)} // stelling
      b.pen('#8f7650');b.cyl(0,0,.47,1.2,.42,.27,8,false);b.pen('#efe6d2');b.cyl(0,0,1.2,1.25,.3,.3,8);b.pen('#4c3b34');b.ball(0,0,1.25,.27,8,3,1.15,0);b.pen('#efe6d2');b.box(.2,-.1,1.26,.29,.1,1.44);b.pen('#5e4a3c');b.bar([.1,0,1.4],[.42,0,1.4],.045);
      for(const s of[-1,1])b.bar([-.2,s*.12,1.35],[-.68,0,.5],.018);b.pen('#ffc66a',MAT.glow);for(const a of[.39,2.75,4.32]){const P=b.face(a,.39);b.fbox(P,-.045,.045,-.015,.1,.72,.84)}b.pen('#3a5a48');for(const a of[.39,3.53]){b.fbox(b.face(a,.515),-.09,.09,-.02,.1,0,.26)}},
    wiek(b){for(let i=0;i<4;i++){b.turn(i*TAU/4);b.pen('#5a3f30');b.bar([0,0,.02],[0,1.02,.02],.026,4,.016);b.pen('#caa57c',MAT.lat);b.quad([.0,.16,.03],[.19,.16,.03],[.19,1,.03],[0,1,.03],1,4);b.pen('#fff1dc');b.quad([.02,.2,.012],[.15,.2,.012],[.15,.96,.012],[.02,.96,.012])}b.at(null);b.pen('#c0392f');b.cyl(0,0,-.02,.06,.07,.05,6)},
    turbine(b){b.pen('#efeaf0');b.cyl(0,0,-1.2,2.85,.115,.065,8);b.box(-.3,-.09,2.8,.16,.09,2.98);b.pen('#d8503c');b.cyl(0,0,-.35,.12,.17,.17,8)},
    blad(b){for(let i=0;i<3;i++){b.turn(i*TAU/3);b.pen('#f6f2f4');b.bar([0,.05,0],[0,1.12,0],.07,4,.038);b.pen('#e0563f');b.bar([0,1.12,0],[0,1.28,0],.038,4,.032);b.pen('#f6f2f4');b.bar([0,1.28,0],[0,1.45,0],.032,4,.018)}b.at(null);b.pen('#dcd6e0');b.ball(0,0,0,.11,7,4)},
    rood(b){b.pen('#c81609',MAT.glow);b.box(-.05,-.05,0,.05,.05,.1)}
  };
  // soort: [grootste aantal tegelijk, model]. lamp deelt de plekken van auto, maar zonder tint
  const MAXN={zeil:28,vis:28,vracht:14,veer:14,zog:84,auto:280,molen:20,wiek:20,turbine:40,blad:40,rood:40},SRT=Object.keys(MAXN),OFF={};let TOT=0;for(const k of SRT){OFF[k]=TOT;TOT+=MAXN[k]}
  const LEN={zeil:1.35,vis:1.5,vracht:4.8,veer:3.5};
  /* ---------- wereld: vaste plekken, gemaakt zodra je in de buurt komt ---------- */
  let W0=null,set='',mol=[],bt=new Map(),vg=new Map(),st=new Map(),ground=null;
  const alb=(x,y)=>{const X=(x+MG)*2|0,Y=(y+MG)*2|0;return X<1||Y<1||X>=MW-1||Y>=MH-1?0xff000000:W0.alb[Y*MW+X]},nat=(x,y)=>(alb(x,y)>>>24)<200;
  const cel=(a,x,y)=>{const X=x+MG|0,Y=y+MG|0;return X<0||Y<0||X>=FW||Y>=FH?1:a[Y*FW+X]};
  const lus=(o,a)=>{const r=o.r*(1+.2*cos(2*a+o.p)+.07*cos(3*a+o.q));return[o.x+cos(a)*r,o.y+sin(a)*r]}; // gesloten, vloeiende rondvaart
  const koers=(o,a)=>{const r=o.r*(1+.2*cos(2*a+o.p)+.07*cos(3*a+o.q)),d=o.r*(-.4*sin(2*a+o.p)-.21*sin(3*a+o.q));return Math.atan2((d*sin(a)+r*cos(a))*o.d,(d*cos(a)-r*sin(a))*o.d)};
  function vrij(o,m){ // de hele route over water, met marge m rondom, vlak en niet langs een windmolen
    if(!nat(o.x,o.y))return false;const n=Math.ceil(o.r*TAU*1.3);let g0=99,g1=-99;
    for(let i=0;i<n;i++){const[x,y]=lus(o,i/n*TAU);if(!nat(x,y))return false;for(let k=0;k<8;k++)if(!nat(x+cos(k*.7854)*m,y+sin(k*.7854)*m))return false;const g=ground(x,y);if(g<g0)g0=g;if(g>g1)g1=g;for(const w of mol)if(w.s&&Math.hypot(w.x-x,w.y-y)<m+1.2)return false}
    return g1<.9&&g1-g0<.25}
  const BC=46; // hooguit een grote en twee kleine boten per vak; de routes blijven binnen het vak en uit elkaars water
  function boten(I,J){const o=[],h=(k,q)=>hash(I*97+k*13+q*7,J*89+k*29+q*3+5000);
    for(let k=0;k<3;k++){const kans=[.5,.42,.2][k];if(h(k,1)>kans)continue;
      for(let t=0;t<(k?16:5);t++){const f=q=>h(k*20+t+3,q+10),x0=f(0),y0=f(1),meer=t>7,r=meer?2.6+f(2)*2.4:k?5+f(2)*5:12+f(2)*8,m=r*1.27+1.2,x=I*BC-MG+m+x0*(BC-2*m),y=J*BC-MG+m+y0*(BC-2*m);if(!nat(x,y))continue;
        const kust=cel(W0.inl,x,y)>.02,s=k===0?(f(4)<.62?'vracht':'veer'):f(4)<(kust?.68:.4)?'zeil':'vis';
        const e={s,x,y,r,p:f(5)*TAU,q:f(6)*TAU,a:f(7)*TAU,d:f(8)<.5?-1:1,v:s==='zeil'?.75:s==='vis'?.95:1.1,c:s==='zeil'?[[255,255,255],[255,222,206],[255,240,190],[214,240,255]][f(9)*4|0]:s==='vis'?[[255,255,255],[190,235,255],[255,240,180]][f(9)*3|0]:[255,255,255]};
        if(o.some(b=>Math.hypot(b.x-x,b.y-y)<(b.r+r)*1.27+2)||!vrij(e,k?1.5:3.2))continue;o.push(e);break}}
    return o}
  const VC=74;
  function vlucht(I,J){const h=q=>hash(I*61+q*17+300,J*67+q*5+9000);if(h(0)>.78)return[];const r=11+h(1)*13,m=r*1.27+4,x=I*VC-MG+m+h(2)*(VC-2*m),y=J*VC-MG+m+h(3)*(VC-2*m),o={x,y,r,p:h(4)*TAU,q:h(5)*TAU,a:h(6)*TAU,d:h(7)<.5?-1:1};
    let g0=99,g1=0,zee=0;for(let i=0;i<20;i++){const[u,v]=lus(o,i/20*TAU),g=ground(u,v);g0=Math.min(g0,g);g1=Math.max(g1,g);if(nat(u,v))zee++}
    if(g1-g0>7||x<-20||y<-20||x>FW-2*MG+20||y>FH-2*MG+20)return[];return[Object.assign(o,{z:g1+5.5+h(8)*5,n:5+(h(9)*4.99|0),wit:zee>6,f:h(10)*TAU})]}
  function wegen(c){ // zelfde stralen als stap 7 van buildWorld: alleen waar echt wegdek in de kaart staat, vanaf de rand van de bebouwing
    const o=[],w=rgb(...PAL.stad[0]),vrij=typeof VRIJ==='undefined'?0:VRIJ[Object.keys(lmSpr).find(k=>lmSpr[k]===c.spr)]||0;for(let k=0;k<5;k++){const a=k*1.2566+hash(c.seed,k)*.9,x=cos(a),y=sin(a);let r=Math.max(c.rs*.6,vrij),r0=0,g=0;
      for(;r<c.rs*1.25-.3;r+=.25){const X=c.x+x*r,Y=c.y+y*r,ok=alb(X,Y)===w&&!cities.some(d=>d!==c&&Math.hypot(d.x-X,d.y-Y)<d.rs*.6),h=ground(X,Y);if(!r0){if(ok){r0=r;g=h}}else if(!ok||Math.abs(h-g)>.45)break;g=h}
      if(r0&&r-r0>1.8)o.push({x:c.x,y:c.y,dx:x,dy:y,r0,l:r-.25-r0,n:Math.max(2,Math.round((r-r0)*.85)),v:1.15+hash(c.seed+9,k)*.5,s:c.seed*5+k})}
    return o}
  const NLP=[[3.5,51.4],[4.4,51.5],[5.9,51.55],[6.1,51.9],[6.8,52.05],[7.0,52.4],[7.05,53.2],[6.2,53.5],[4.7,53.2],[3.4,51.7]]; // Nederland, grof
  function molens(){ // hooguit 40 per kaart: 12 Hollandse, 28 witte
    mol=[];const[PX,PY,PA,PB,PN,PL]=PROJ[set],w=rgb(...PAL.stad[0]),plek=(lo,la)=>{const r=PA+PB*la,a=PN*(lo-PL)/57.2958;return[PX+r*sin(a),PY+r*cos(a)]};
    const vlak=(x,y,s)=>!cities.some(c=>Math.hypot(c.x-x,c.y-y)<8.6)&&(s===2?cel(W0.coast,x,y)<.03&&[0,1,2,3].every(k=>nat(x+cos(k*1.57)*2.5,y+sin(k*1.57)*2.5)):!nat(x,y)&&[0,1,2,3].every(k=>!nat(x+cos(k*1.57)*.7,y+sin(k*1.57)*.7))&&alb(x,y)!==w&&ground(x,y)<2.2);
    const veld=(s,[l0,l1,b0,b1],max,gr,test)=>{const c=[];for(let j=0;j<22;j++)for(let i=0;i<22;i++){const h=hash(i*31+s*700,j*17+(l0*9|0)),lo=l0+(l1-l0)*(i+hash(i,j+77))/22,la=b0+(b1-b0)*(j+hash(i+77,j))/22;c.push([h,lo,la])}c.sort((a,b)=>a[0]-b[0]);
      let n=0;for(const[h,lo,la]of c){if(n>=max)break;const[x,y]=plek(lo,la);if(mol.some(m=>Math.hypot(m.x-x,m.y-y)<(s===1?8:9))||!test(x,y,lo,la)||!vlak(x,y,s))continue;
        const a=h*97%TAU,g=[];for(let i=0;i<gr&&g.length<max-n;i++){const q=s===1?2.3:3.1,X=x+(s===2&&i>2?-sin(a)*q:0)+cos(a)*q*(i%3)+(hash(i,h*999|0)-.5)*(s===1?.8:0),Y=y+(s===2&&i>2?cos(a)*q:0)+sin(a)*q*(i%3)+(hash(i+5,h*999|0)-.5)*(s===1?.8:0);if(vlak(X,Y,s)&&test(X,Y,lo,la))g.push({x:X,y:Y,s:s===1?0:1,f:hash(i+3,h*9999|0)*TAU,v:s===1?.75+hash(i,h*777|0)*.3:.95+hash(i,h*777|0)*.25})}
        if(g.length>1){mol.push(...g);n+=g.length}}};
    const inNL=(lo,la)=>{let q=false;for(let i=0,j=NLP.length-1;i<NLP.length;j=i++){const[a,b]=NLP[i],[c,d]=NLP[j];if((b>la)!==(d>la)&&lo<(c-a)*(la-b)/(d-b)+a)q=!q}return q},groen=(x,y)=>{const k=cel(W0.lc,x,y);return k===POLD||k===WEI},open=(x,y)=>{const k=cel(W0.lc,x,y);return k!==LOOF&&k!==NAALD&&k!==STAD&&k!==VOOR},kust=(x,y)=>open(x,y)&&cel(W0.inl,x,y)<.42;
    veld(1,[3.4,7.05,51.4,53.5],12,3,(x,y,lo,la)=>groen(x,y)&&inNL(lo,la));
    veld(3,[8.1,10.8,54.9,57.5],7,3,open);veld(4,[7.2,11.4,53.2,54.8],7,3,open);veld(5,[2.6,6.9,51.0,53.45],5,3,kust);
    veld(2,[2.2,8.2,51.5,56],9,6,(x,y)=>cel(W0.inl,x,y)<.2)}
  /* ---------- GL ---------- */
  let G=null; // {ctx,m:{soort:{va,bf,n}},ib,vb,va}
  const D=new ArrayBuffer(TOT*24),DF=new Float32Array(D),DU=new Uint32Array(D),N={},VMAX=7*9*36,V=new ArrayBuffer(VMAX*36),VF=new Float32Array(V),VU=new Uint32Array(V);let vn=0,WIT=0xffffffff;
  function maak(e){const gl=e.gl,m={};G={ctx:e.vao,m,ib:gl.createBuffer(),vb:gl.createBuffer(),va:gl.createVertexArray()};
    gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);gl.bufferData(gl.ARRAY_BUFFER,D.byteLength,gl.DYNAMIC_DRAW);
    for(const k of[...SRT,'lamp']){const b=meshBuilder();M[k](b);const u=m[k]=e.upload(b.done()),of=OFF[k==='lamp'?'auto':k]*24;gl.bindVertexArray(u.va);gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);
      for(const[l,n,t,nm,o]of[[4,4,gl.FLOAT,false,0],[5,1,gl.FLOAT,false,16],[6,4,gl.UNSIGNED_BYTE,true,20]]){if(k==='lamp'&&l===6)continue;gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,nm,24,of+o);gl.vertexAttribDivisor(l,1)}}
    gl.bindVertexArray(G.va);gl.bindBuffer(gl.ARRAY_BUFFER,G.vb);gl.bufferData(gl.ARRAY_BUFFER,V.byteLength,gl.DYNAMIC_DRAW);e.attrs();gl.bindVertexArray(e.vao)}
  function weg(gl,vao){if(!G)return;if(G.ctx===vao){for(const k in G.m){gl.deleteVertexArray(G.m[k].va);gl.deleteBuffer(G.m[k].bf)}gl.deleteBuffer(G.ib);gl.deleteBuffer(G.vb);gl.deleteVertexArray(G.va)}G=null} // na contextverlies zijn de oude objecten al weg
  const zet=(k,x,y,z,s,r,c)=>{const n=N[k];if(n>=MAXN[k])return;N[k]=n+1;const i=(OFF[k]+n)*6;DF[i]=x;DF[i+1]=y;DF[i+2]=z;DF[i+3]=s;DF[i+4]=r;DU[i+5]=c};
  /* ---------- vogels: romp als spoel, vleugels met een knik ---------- */
  const P=new Float32Array(36);let bx=0,by=0,bz=0,bf=0,bg=0,bs=1;
  const pt=(i,u,v,w)=>{P[i]=bx+(bf*u-bg*v)*bs;P[i+1]=by+(bg*u+bf*v)*bs;P[i+2]=bz+w*bs}; // u = vooruit, v = rechts, w = omhoog
  const vlk=(a,b,c,k)=>{if(vn+3>VMAX)return;a*=3;b*=3;c*=3;const ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2];let x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;const l=Math.hypot(x,y,z)||1;x/=l;y/=l;z/=l;
    for(let q=0;q<3;q++){const s=q?q>1?c:b:a,i=vn++*9;VF[i]=P[s];VF[i+1]=P[s+1];VF[i+2]=P[s+2];VF[i+3]=x;VF[i+4]=y;VF[i+5]=z;VF[i+6]=VF[i+7]=0;VU[i+8]=k}};
  const KL=[[0x4c3e48,0x5e4c58,0x382c36],[0xf4f6ff,0xe0d6d8,0x5a4c50]]; // BGR: donker of meeuw: romp, vleugel, punt
  function vogel(x,y,z,k,s,sl,wit){bx=x;by=y;bz=z;bf=cos(k);bg=sin(k);bs=s;const c=KL[wit?1:0];
    pt(0,.34,0,.02);pt(3,-.32,0,.03);pt(6,.05,-.075,0);pt(9,.05,.075,0);pt(12,.05,0,.075);pt(15,-.36,0,.03);
    vlk(0,2,4,c[0]);vlk(0,4,3,c[0]);vlk(0,3,2,c[0]);vlk(1,4,2,c[0]);vlk(1,3,4,c[0]);vlk(1,2,3,c[0]);
    const a=.12+sl*.62,e=a*.35+Math.min(0,sl)*.5-.12,ca=cos(a)*.34,sa=sin(a)*.34,ce=cos(e)*.42,se=sin(e)*.42;
    for(const q of[-1,1]){pt(18,.14,q*.05,.04);pt(21,-.1,q*.05,.04);pt(24,.17,q*(.05+ca),.04+sa);pt(27,-.05,q*(.05+ca),.04+sa);pt(30,-.06,q*(.05+ca+ce),.04+sa+se);pt(33,.09,q*(.05+ca+ce*.6),.04+sa+se*.6);
      vlk(6,7,8,c[1]);vlk(7,9,8,c[1]);vlk(8,9,11,c[1]);vlk(9,10,11,c[2])}}
  /* ---------- per beeld: wat is in zicht ---------- */
  let nieuw=0;const haal=(m,k,f)=>{let c=m.get(k);if(!c&&nieuw-->0)m.set(k,c=f());return c};
  const WA=3.75,wx=cos(WA),wy=sin(WA),WM=new Float32Array([-wy,wx,0,0,0,1,wx,wy,0]); // de wind: alle molens kijken dezelfde kant op. WM zet de as van de wieken op de wind
  function vul(e){const {x:cx,y:cy,fx:f,fy:g}=e.cur,t=e.t,eco=e.eco;for(const k of SRT)N[k]=0;vn=0;
    if(W0!==e.w||set!==SETK){W0=e.w;set=SETK;ground=e.ground;bt.clear();vg.clear();st.clear();molens()}
    nieuw=bt.size?5:999;
    const zicht=(x,y,R,ver)=>{const dx=x-cx,dy=y-cy,z=dx*f+dy*g;return z>-R&&dx*dx+dy*dy<(ver+R)*(ver+R)&&Math.abs(dy*f-dx*g)<Math.max(z,0)*1.06+R*1.5};
    const vakken=(m,C,ver,fn,doe)=>{for(let J=Math.floor((cy+MG-ver)/C);J<=(cy+MG+ver)/C;J++)for(let I=Math.floor((cx+MG-ver)/C);I<=(cx+MG+ver)/C;I++){if(I<0||J<0||!zicht((I+.5)*C-MG,(J+.5)*C-MG,C*.71,ver))continue;const c=haal(m,J*1000+I,()=>fn(I,J));if(c)for(const o of c)doe(o)}};
    // boten
    const vb=eco?85:135;vakken(bt,BC,vb,boten,o=>{const a=o.a+o.d*t*o.v/o.r,[x,y]=lus(o,a);if(!zicht(x,y,6,vb))return;const L=LEN[o.s],gr=L>2?.012:.03,k=koers(o,a),z=ground(x,y);
      zet(o.s,x,y,z+.02+sin(t*1.6+o.p)*gr,1,k+sin(t*.9+o.q)*(L>2?.008:.05),(0xff000000|o.c[2]<<16|o.c[1]<<8|o.c[0])>>>0);if(Math.hypot(x-cx,y-cy)<vb*.75)zet('zog',x,y,z+.035,L,k,WIT)});
    // auto's: over de rechterbaan de stad uit, keren, en over de andere baan terug
    const va=eco?38:58,B=.15,LK=[0xfff4f0ff,0xff6a5ae8,0xffd8a860,0xff68c8f4,0xff7a7088,0xff9adcb0];
    for(const c of cities){if(!zicht(c.x,c.y,c.rs*1.3,va))continue;const w=haal(st,c.seed,()=>wegen(c));if(!w)continue;
      for(const o of w){const om=2*o.l+TAU*B;for(let i=0;i<o.n;i++){let s=(t*o.v+(i+hash(o.s,i)*.45)/o.n*om)%om,r,b,k=Math.atan2(o.dy,o.dx); // r = langs de weg, b = rechts ervan
          if(s<o.l){r=s;b=B}else if(s<o.l+Math.PI*B){const q=(s-o.l)/B;r=o.l+sin(q)*B;b=cos(q)*B;k-=q}else if(s<2*o.l+Math.PI*B){r=2*o.l+Math.PI*B-s;b=-B;k+=Math.PI}else{const q=(s-2*o.l-Math.PI*B)/B;r=-sin(q)*B;b=-cos(q)*B;k+=Math.PI-q}
          r+=o.r0;const x=o.x+o.dx*r-o.dy*b,y=o.y+o.dy*r+o.dx*b;if(!zicht(x,y,1,va))continue;const u=cos(k)*.2,v=sin(k)*.2;
          zet('auto',x,y,Math.max(ground(x,y),ground(x+u,y+v),ground(x-u,y-v))+.07,1,k,LK[hash(o.s+3,i)*6|0])}}}
    // windmolens
    const vm=eco?130:210,blink=t%1.7<.45;for(const m of mol){if(!zicht(m.x,m.y,4,vm))continue;const z=ground(m.x,m.y);
      if(m.s){zet('turbine',m.x,m.y,z,1,WA,WIT);zet('blad',m.x+wx*.24,m.y+wy*.24,z+2.89,1,m.f+t*m.v,WIT);if(blink){const d=Math.hypot(m.x-cx,m.y-cy);zet('rood',m.x-wx*.2,m.y-wy*.2,z+2.98,Math.max(1,Math.min(3,d/45)),0,WIT)}}
      else{zet('molen',m.x,m.y,z,1,WA,WIT);zet('wiek',m.x+wx*.43,m.y+wy*.43,z+1.4,1,m.f+t*m.v,WIT)}}
    nieuw=Math.max(nieuw,vg.size?3:999);
    // vogels: V-vorm; ze wijken omhoog uit voor de heli en krimpen weg vlak voor de camera
    const vv=eco?60:92;vakken(vg,VC,vv,vlucht,o=>{const a=o.a+o.d*t*2.6/o.r,[x,y]=lus(o,a);if(!zicht(x,y,6,vv))return;const k=koers(o,a),c=cos(k),s=sin(k),uit=(1-zacht(8,42,Math.hypot(x-heli.x,y-heli.y)))*Math.max(0,heli.alt+4.5-o.z)*1.0;
      for(let i=0;i<o.n;i++){const q=i&1?1:-1,j=(i+1)>>1,u=-j*.95+sin(t*.6+i*2.1)*.12,v=j*.85*q+sin(t*.5+i*1.3)*.1,X=x+c*u-s*v,Y=y+s*u+c*v,Z=o.z+uit+sin(t*.8+i*1.7)*.14,dx=X-cx,dy=Y-cy,d=Math.hypot(dx,dy),z=dx*f+dy*g,sc=(1-zacht(vv*.7,vv,d))*zacht(2.5,6,z);if(sc<.05)continue;
        const zweef=o.wit?.12+.88*zacht(-.25,.45,sin(t*.45+o.f+i*.35)):.85+.15*sin(t+o.f);vogel(X,Y,Z,k,sc*(o.wit?1.05:.9),sin(t*(o.wit?6.2:7.6)+i*.8+o.f)*zweef,o.wit)}})}
  let voor=false;
  function teken(e){ // e = {gl,vao,w,cur,eco,t,ground,upload,attrs,q,mir}
    const gl=e.gl;if(G&&G.ctx!==e.vao)G=null;if(!G)maak(e);
    if(e.mir||!voor){vul(e);gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);gl.bufferData(gl.ARRAY_BUFFER,D,gl.DYNAMIC_DRAW);if(vn){gl.bindBuffer(gl.ARRAY_BUFFER,G.vb);gl.bufferData(gl.ARRAY_BUFFER,V.byteLength,gl.DYNAMIC_DRAW);gl.bufferSubData(gl.ARRAY_BUFFER,0,VF,0,vn*9)}}
    voor=e.mir;L.n=L.tri=0;
    const doe=(k,ver,n=N[k])=>{if(!n)return;const m=G.m[k];e.q.s('uFar','uniform1f',ver);gl.bindVertexArray(m.va);gl.drawArraysInstanced(gl.TRIANGLES,0,m.n,n);L.n++;L.tri+=m.n/3*n};
    const vb=e.eco?85:135,vm=e.eco?130:210,va=e.eco?38:58;
    doe('zeil',vb);doe('vis',vb);doe('vracht',vb);doe('veer',vb);doe('molen',vm);doe('turbine',vm);if(!e.mir){doe('auto',va);gl.vertexAttrib4f(6,1,1,1,1);doe('lamp',va,N.auto);doe('rood',vm);doe('zog',vb*.75)}
    gl.uniformMatrix3fv(e.q.u.uM,false,WM);doe('wiek',vm);doe('blad',vm);gl.uniformMatrix3fv(e.q.u.uM,false,[1,0,0,0,1,0,0,0,1]);
    if(vn&&!e.mir){e.q.s('uFar','uniform1f',0);gl.vertexAttrib4f(4,0,0,0,1);gl.vertexAttrib1f(5,0);gl.vertexAttrib4f(6,1,1,1,1);gl.bindVertexArray(G.va);gl.drawArrays(gl.TRIANGLES,0,vn);L.n++;L.tri+=vn/3}
    e.q.s('uFar','uniform1f',0);gl.bindVertexArray(e.vao)}
  const L={teken,weg,n:0,tri:0,get aantal(){return{...N,vogel:vn/36}},get molens(){return mol},get boten(){return bt},get wegen(){return st},get vluchten(){return vg},lus,koers,nat,get plekken(){return[DF,OFF,N]}}; // het laatste deel is voor tests
  return L;
})();
