/* Topo Chopper: de heli als 3D-model voor gfx.js (alleen met WebGL2 en 3D-MODELLEN aan; anders blijft de sprite uit index.html).
   Maat: kaarteenheden. x = rechts, y = VOORUIT, z = omhoog, oorsprong = heli.alt (de ski's staan op -.5: zo laag komt hij boven land).
   Alles is een 'loft': ovale doorsneden achter elkaar. Hoekpunt = 36 bytes zoals in models.js: plek, normaal, uv, kleur + materiaal. */
'use strict';
const HMAT={lak:0,mat:1,metaal:2,gloed:3,glas:4,schijf:5,lamp:6,flits:7}; // gloed = uitlaat (snelheid), lamp = altijd aan, flits = zwaailicht
function heliMesh(kleur){
  const f=[],u=[],parts={};let col=[0,0,0],mat=0;
  const hexc=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),mx=(h,t,k)=>{const a=hexc(h),b=hexc(t);return'#'+a.map((v,i)=>Math.round(v+(b[i]-v)*k).toString(16).padStart(2,'0')).join('')};
  const pen=(h,m=0)=>{col=hexc(h);mat=m},v=(p,n,s=0,t=0)=>{f.push(p[0],p[1],p[2],n[0],n[1],n[2],s,t);u.push((mat<<24|col[2]<<16|col[1]<<8|col[0])>>>0)};
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nor=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)},dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  // ringen: lijst van [midden, halve maat langs e, halve maat langs g]; tussen de ringen vlakken met een vloeiende normaal, uiteinden dicht
  function loft(R,e,g,n,{ex=2,paint=null,cap0=null,cap1=null,hard=false}={}){
    const P=R.map(([c,a,b])=>Array.from({length:n},(_,j)=>{const h=(j+.5)/n*6.28319,C=Math.cos(h),D=Math.sin(h),l=(Math.abs(C)**ex+Math.abs(D)**ex)**(1/ex),x=C/l*a,y=D/l*b; // ex 2 = ovaal, hoger = hoekiger
      return[0,1,2].map(i=>c[i]+e[i]*x+g[i]*y)}));
    const m=R.length,fn=(i,j)=>{const q=crs(sub(P[i+1][(j+1)%n],P[i][j]),sub(P[i+1][j],P[i][(j+1)%n])),mid=[0,1,2].map(k=>(P[i][j][k]+P[i+1][(j+1)%n][k])/2-(R[i][0][k]+R[i+1][0][k])/2);return dot(q,mid)<0?q.map(x=>-x):q};
    const F=[];for(let i=0;i<m-1;i++)F.push(Array.from({length:n},(_,j)=>fn(i,j)));
    const vn=(i,j)=>{const s=[0,0,0];for(const a of[i-1,i])if(a>=0&&a<m-1)for(const b of[j-1,j]){const q=F[a][(b+n)%n];s[0]+=q[0];s[1]+=q[1];s[2]+=q[2]}return nor(s)};
    for(let i=0;i<m-1;i++)for(let j=0;j<n;j++){if(paint){const c=paint(i,j,(j+1)/n*360);pen(c[0],c[1]||0)}const k=(j+1)%n,h=nor(F[i][j]),N=hard?()=>h:vn;
      const a=P[i][j],b=P[i][k],c=P[i+1][k],d=P[i+1][j],na=N(i,j),nb=N(i,k),nc=N(i+1,k),nd=N(i+1,j);v(a,na,0,0);v(b,nb,1,0);v(c,nc,1,1);v(a,na,0,0);v(c,nc,1,1);v(d,nd,0,1)}
    const dop=(i,o,w)=>{if(w)pen(w[0],w[1]||0);const N=nor(sub(R[i][0],R[o][0]));for(let j=1;j<n-1;j++){v(P[i][0],N);v(P[i][j],N);v(P[i][j+1],N)}};
    dop(0,1,cap0);dop(m-1,m-2,cap1);
  }
  const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
  const buis=(p,q,r,r2=r,n=6)=>{const w=nor(sub(q,p)),e=nor(crs(w,Math.abs(w[2])>.9?X:Z)),g=crs(w,e);loft([[p,r,r],[q,r2,r2]],e,g,n)};
  const blok=(p,a,b,c)=>loft([[[p[0],p[1],p[2]-c],a,b],[[p[0],p[1],p[2]+c],a,b]],X,Y,4,{ex:40,hard:true}); // klein rechthoekig doosje
  const part=(k,fn)=>{const s=u.length;fn();parts[k]=[s,u.length-s]};

  const geel=kleur==='#f2c230',zwart=kleur==='#3a3f4a',K1=zwart?'#4a5162':kleur,li=mx(K1,'#ffffff',.22),dk=mx(K1,'#1c1230',.42),DON='#2b2438',GR='#5a5272',ST=geel?'#3a2360':'#ffd23e',BUIK=mx('#3a3352',K1,.12),GL='#2f8fc8',GL2='#8fdcff';

  part('romp',()=>{
    // romp: [y, halve breedte, onderkant, bovenkant]; de cabine is een glazen bult, achter de mast loopt hij schuin af naar de staartboom
    const B=[[2.1,.05,.02,.12],[1.95,.24,-.1,.26],[1.6,.42,-.22,.46],[1.15,.56,-.28,.80],[.75,.63,-.30,.98],[.2,.66,-.31,1.04],[.02,.66,-.31,1.04],[-.52,.60,-.29,.72],[-.62,.57,-.27,.69],[-.98,.42,-.14,.62],[-1.3,.25,.12,.58],[-1.85,.18,.24,.55],[-2.6,.13,.35,.57],[-2.78,.06,.42,.52]];
    loft(B.map(([y,w,a,b])=>[[0,y,(a+b)/2],w,(b-a)/2]),X,Z,20,{ex:2.5,paint:(i,j,a)=>{const r=a>90&&a<=270?180-a:a>270?a-360:a; // r: 0 = opzij, 90 = boven, -90 = onder
      if(i<=2&&i>=1&&r>10||i===3&&r>8&&r<95)return[Math.abs(r-90)<10?dk:i===1?GL2:GL,Math.abs(r-90)<10?0:4];       // voorruit met middenstijl
      if(i===4&&r>12&&r<70)return[GL,4];                                                                             // zijruit
      if(i===6&&r>12&&r<80)return[r>50?GL2:GL,4];                                                                    // schuine achterruiten naast de rug
      if(i===9&&r>-22||r>-22&&r<8&&i<7&&i>0)return[ST];                                   // streep opzij, achter als band om de staart heen
      if(r<-40&&i<10)return[BUIK,1];
      return[r>60&&i<8?li:r<-20?dk:K1]},cap0:[K1],cap1:[dk]});
    // rug met mast
    loft([[[0,.55,1.03],.05,.03],[[0,.35,1.07],.2,.1],[[0,-.1,1.08],.24,.14],[[0,-.6,.86],.2,.16],[[0,-1.15,.64],.09,.08]],X,Z,10,{ex:3,paint:(i,j,a)=>[i===0?DON:a>40&&a<140?K1:dk]});
    pen(GR,2);buis([0,0,1.1],[0,0,1.30],.075,.06,8);pen(DON,1);loft([[[0,0,1.13],.15,.15],[[0,0,1.19],.13,.13]],X,Y,10);
    for(const s of[-1,1]){ // motorgondels: donkere inlaat voor, gloeiende uitlaat achter
      const x=.67*s;loft([[[x,.72,.40],.13,.13],[[x,.66,.40],.19,.19],[[x,.3,.42],.235,.235],[[x,-.35,.44],.235,.235],[[x,-.72,.45],.2,.2]],X,Z,12,{paint:(i,j,a)=>[i===0?DON:i===2&&(s>0?a<20||a>340:Math.abs(a-180)<20)?ST:a>45&&a<135?li:a>200&&a<340?dk:K1],cap0:[DON,1]});
      loft([[[x,-.70,.45],.205,.205],[[x,-.86,.455],.185,.185]],X,Z,12,{paint:()=>['#8b8498',2],cap1:['#1a1020',1]});pen('#ff8a30',3);loft([[[x,-.80,.455],.13,.13],[[x,-.875,.456],.125,.125]],X,Z,12);
      pen(DON,1);buis([.5*s,.62,-.22],[.68*s,.66,-.46],.045);buis([.5*s,-.5,-.2],[.68*s,-.54,-.46],.045);                       // poten en ski's
      pen('#4a4066',2);buis([.7*s,-.95,-.455],[.7*s,.95,-.455],.05);buis([.7*s,.95,-.455],[.7*s,1.25,-.3],.05,.04);
      // stabilo met schuine eindplaten
      loft([[[.1*s,-2.12,.47],.2,.045],[[.72*s,-2.2,.47],.16,.045]],Y,Z,8,{ex:3,paint:(i,j,a)=>[a>180?dk:K1],cap1:[ST]});
      loft([[[.69*s,-2.2,.30],.14,.045],[[.80*s,-2.3,.76],.11,.045]],Y,X,8,{ex:3,paint:()=>[ST],cap1:[ST]});
      pen(s<0?'#ff2a20':'#28ff60',6);blok([.815*s,-2.34,.80],.05,.05,.045);                                                  // navigatielicht: rood links, groen rechts
    }
    // staartvin, naar achteren hellend, gele kop
    const V=[[-2.3,.45,.27],[-2.52,.92,.2],[-2.60,1.08,.175],[-2.66,1.22,.14]];loft(V.map(([y,z,c])=>[[0,y,z],c,.075]),Y,X,10,{ex:2.6,paint:i=>[i===1?ST:K1],cap1:[li]});
    loft([[[0,-2.35,.42],.17,.04],[[0,-2.6,.16],.09,.035]],Y,X,8,{paint:()=>[dk],cap1:[DON]});                              // kielvin
    pen(DON,1);buis([.02,-2.6,.78],[.17,-2.6,.80],.05);
    pen('#ff3a2a',7);blok([0,-2.66,1.26],.04,.04,.04);pen('#ffffff',6);blok([0,-2.79,.47],.03,.02,.03);
  });
  // hoofdrotor (draait om z): vier bladen met gele punten; de schijf draait mee, zodat achter elk blad een veeg hangt
  part('rotor',()=>{pen(GR,2);loft([[[0,0,-.05],.17,.17],[[0,0,.05],.12,.12]],X,Y,10);
    for(let k=0;k<4;k++){const a=k*1.5708,e=[Math.cos(a),Math.sin(a),0],g=[-e[1],e[0],0],p=(r,z)=>[e[0]*r,e[1]*r,z];loft([[p(.12,0),.045,.03],[p(.35,.005),.085,.026],[p(1.62,.05),.085,.024],[p(1.64,.05),.085,.024],[p(1.95,.065),.08,.022]],g,Z,6,{ex:4,paint:i=>i===3?['#ffd23e',1]:[i?'#1e1830':GR,1]})}});
  const schijf=(R,z,n,b)=>{pen('#e6ebff',5);for(let j=0;j<n;j++){const a=j/n*6.28319,c=(j+1)/n*6.28319,N=[0,0,1],s=j/n*b,t=(j+1)/n*b;v([0,0,0],N,(s+t)/2,0);v([Math.cos(a)*R,Math.sin(a)*R,z],N,s,1);v([Math.cos(c)*R,Math.sin(c)*R,z],N,t,1)}};
  part('schijf',()=>schijf(1.96,.065,32,4));
  part('staart',()=>{pen(GR,2);loft([[[0,0,-.04],.05,.05],[[0,0,.05],.04,.04]],X,Y,8);for(let k=0;k<2;k++){const a=k*3.14159,e=[Math.cos(a),Math.sin(a),0];loft([[[0,0,0],.04,.022],[[e[0]*.32,e[1]*.32,0],.05,.022],[[e[0]*.44,e[1]*.44,0],.05,.02]],[-e[1],e[0],0],Z,4,{ex:4,paint:i=>[i?'#ffd23e':'#1e1830',1]})}});
  part('stschijf',()=>schijf(.45,0,20,2));
  // één drijver rond de oorsprong; gfx.js zet hem twee keer neer en laat hem uitklappen
  part('drijver',()=>loft([[[0,-1.12,.04],.07,.07],[[0,-1.0,0],.17,.17],[[0,-.35,0],.215,.215],[[0,-.2,0],.215,.215],[[0,.2,0],.215,.215],[[0,.35,0],.215,.215],[[0,1.0,0],.18,.18],[[0,1.2,.05],.07,.07]],X,Z,10,{paint:(i,j,a)=>i===2||i===4?[DON,1]:[a>50&&a<130?'#ffe070':a>200&&a<340?'#c08a1c':'#f6c42c']}));

  const n=u.length,data=new ArrayBuffer(n*36),A=new Float32Array(data),U=new Uint32Array(data);
  for(let i=0;i<n;i++){for(let k=0;k<8;k++)A[i*9+k]=f[i*8+k];U[i*9+8]=u[i]}
  return{data,n,parts,R:2.8,H:1.5};
}
