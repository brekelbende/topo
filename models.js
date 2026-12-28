/* Topo Chopper: 3D-modellen voor gfx.js (alleen met WebGL2; de klassieke renderer houdt de sprites uit index.html).
   Maat: kaarteenheden. x = oost, y = ZUID (kaart loopt naar beneden), z = omhoog, oorsprong = midden op de grond.
   Kleur: hex. Materialen: MAT.*. Normalen van losse vlakken rekent de bouwer uit; de shader draait ze naar de kijker. */
'use strict';
const MAT={mat:0,metal:1,lat:2,glow:3,win:4,glass:5,leaf:6}; // lat = vakwerk (gaten ertussen), win = muur met raampjes, glow = geeft zelf licht
function meshBuilder(){
  const f=[],u=[];let col=[255,255,255],mat=0,T=null; // 8 floats + 1 kleur per hoekpunt
  const hexc=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
  const v=(p,n,s,t)=>{if(T){p=T(p);const o=T([0,0,0]),q=T(n);n=[q[0]-o[0],q[1]-o[1],q[2]-o[2]]}f.push(p[0],p[1],p[2],n[0],n[1],n[2],s,t);u.push((mat<<24|col[2]<<16|col[1]<<8|col[0])>>>0)};
  const nrm=(a,b,c)=>{const p=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],q=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],n=[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]],l=Math.hypot(...n)||1;return n.map(x=>x/l)};
  const b={
    beacon:null,                                                   // [x,y,z]: knipperend rood licht
    pen(h,m=0){col=hexc(h);mat=m;return b},
    at(fn){T=fn;return b},                                         // punt-omzetting voor wat volgt (null = uit); alleen draaien/schuiven/gelijk schalen
    turn(a,x=0,y=0,z=0){const c=Math.cos(a),s=Math.sin(a);T=p=>[p[0]*c-p[1]*s+x,p[0]*s+p[1]*c+y,p[2]+z];return b},
    tri(a,c,d,n){n=n||nrm(a,c,d);v(a,n,0,0);v(c,n,1,0);v(d,n,1,1)},
    quad(p,q,r,s,U=1,V=1,n){n=n||nrm(p,q,Math.hypot(r[0]-q[0],r[1]-q[1],r[2]-q[2])<1e-6?s:r);v(p,n,0,0);v(q,n,U,0);v(r,n,U,V);v(p,n,0,0);v(r,n,U,V);v(s,n,0,V)}, // p,q onder; r,s boven; uv 0..U, 0..V
    box(x0,y0,z0,x1,y1,z1,top){                                    // uv in eenheden, zodat ramen overal even groot zijn; top = andere dakkleur
      const w=x1-x0,d=y1-y0,h=z1-z0;b.quad([x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1],w,h);b.quad([x1,y0,z0],[x0,y0,z0],[x0,y0,z1],[x1,y0,z1],w,h);
      b.quad([x1,y1,z0],[x1,y0,z0],[x1,y0,z1],[x1,y1,z1],d,h);b.quad([x0,y0,z0],[x0,y1,z0],[x0,y1,z1],[x0,y0,z1],d,h);
      const c=col,m=mat;if(top)col=hexc(top);if(m===4)mat=0;b.quad([x0,y1,z1],[x1,y1,z1],[x1,y0,z1],[x0,y0,z1],w,d);b.quad([x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],w,d);col=c;mat=m},
    cyl(x,y,z0,z1,r0,r1=r0,n=10,cap=true){                         // (kegel als r1 = 0), rond belicht
      const k=(r0-r1)/((z1-z0)||1),l=Math.hypot(1,k);for(let i=0;i<n;i++){const a=i/n*6.28319,c=(i+1)/n*6.28319,A=[Math.cos(a),Math.sin(a)],C=[Math.cos(c),Math.sin(c)],na=[A[0]/l,A[1]/l,k/l],nc=[C[0]/l,C[1]/l,k/l],s0=a*r0,s1=c*r0,h=z1-z0;
        const p=[x+A[0]*r0,y+A[1]*r0,z0],q=[x+C[0]*r0,y+C[1]*r0,z0],r=[x+C[0]*r1,y+C[1]*r1,z1],s=[x+A[0]*r1,y+A[1]*r1,z1];
        v(p,na,s0,0);v(q,nc,s1,0);v(r,nc,s1,h);v(p,na,s0,0);v(r,nc,s1,h);v(s,na,s0,h);
        if(cap&&r1>0){const m=mat;if(m===4)mat=0;b.tri([x,y,z1],s,r,[0,0,1]);mat=m}}},
    ball(x,y,z,r,n=10,m=6,sz=1,lo=-1){                             // bol of ui; sz = hoogte-factor, lo = -1 hele bol, 0 = koepel
      const P=(i,j)=>{const a=i/n*6.28319,e=(lo+(1-lo)*j/m)*1.5708;return[Math.cos(a)*Math.cos(e),Math.sin(a)*Math.cos(e),Math.sin(e)]},Q=p=>[x+p[0]*r,y+p[1]*r,z+p[2]*r*sz];
      for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=P(i,j),c=P(i+1,j),d=P(i+1,j+1),e=P(i,j+1);if(j>0||lo>-1){v(Q(a),a,i,j);v(Q(c),c,i+1,j);v(Q(d),d,i+1,j+1)}if(j<m-1){v(Q(a),a,i,j);v(Q(d),d,i+1,j+1);v(Q(e),e,i,j+1)}}},
    bar(p,q,r,n=4,r2=r){                                           // staaf van p naar q
      const d=[q[0]-p[0],q[1]-p[1],q[2]-p[2]],l=Math.hypot(...d)||1,w=d.map(x=>x/l),t=Math.abs(w[2])>.9?[1,0,0]:[0,0,1];
      let e=[w[1]*t[2]-w[2]*t[1],w[2]*t[0]-w[0]*t[2],w[0]*t[1]-w[1]*t[0]];const m=Math.hypot(...e);e=e.map(x=>x/m);const g=[w[1]*e[2]-w[2]*e[1],w[2]*e[0]-w[0]*e[2],w[0]*e[1]-w[1]*e[0]];
      for(let i=0;i<n;i++){const N=k=>{const a=(k+.5)/n*6.28319;return[0,1,2].map(j=>e[j]*Math.cos(a)+g[j]*Math.sin(a))},A=N(i),C=N(i+1);
        const P=(o,k,R)=>[o[0]+k[0]*R,o[1]+k[1]*R,o[2]+k[2]*R];b.quad(P(p,A,r),P(p,C,r),P(q,C,r2),P(q,A,r2),1,l)}},
    roof(x0,y0,x1,y1,z,h,o=0){                                     // zadeldak, nok langs de lange kant; gevels in dezelfde kleur
      x0-=o;y0-=o;x1+=o;y1+=o;if(x1-x0>=y1-y0){const m=(y0+y1)/2;b.quad([x0,y1,z],[x1,y1,z],[x1,m,z+h],[x0,m,z+h]);b.quad([x1,y0,z],[x0,y0,z],[x0,m,z+h],[x1,m,z+h]);b.tri([x0,y0,z],[x0,y1,z],[x0,m,z+h]);b.tri([x1,y1,z],[x1,y0,z],[x1,m,z+h])}
      else{const m=(x0+x1)/2;b.quad([x1,y1,z],[x1,y0,z],[m,y0,z+h],[m,y1,z+h]);b.quad([x0,y0,z],[x0,y1,z],[m,y1,z+h],[m,y0,z+h]);b.tri([x0,y1,z],[x1,y1,z],[m,y1,z+h]);b.tri([x1,y0,z],[x0,y0,z],[m,y0,z+h])}},
    face:(a,r,x=0,y=0)=>(u,e,z)=>[x+Math.cos(a)*(r-e)-Math.sin(a)*u,y+Math.sin(a)*(r-e)+Math.cos(a)*u,z], // gevelvlak: u langs de muur, e = diepte naar binnen, z omhoog
    wall(P,u0,u1,z0,z1,e=0){b.quad(P(u0,e,z0),P(u1,e,z0),P(u1,e,z1),P(u0,e,z1),u1-u0,z1-z0)},
    fbox(P,u0,u1,e0,e1,z0,z1){                                     // doos in gevelmaten, zonder onderkant
      b.wall(P,u0,u1,z0,z1,e0);b.wall(P,u0,u1,z0,z1,e1);for(const u of[u0,u1])b.quad(P(u,e0,z0),P(u,e1,z0),P(u,e1,z1),P(u,e0,z1),Math.abs(e1-e0),z1-z0);b.quad(P(u0,e0,z1),P(u1,e0,z1),P(u1,e1,z1),P(u0,e1,z1),u1-u0,Math.abs(e1-e0))},
    arch(P,u0,u1,z0,z1,c,w,zb,zs,d,{bk=null,bm=0,two=false,g=false,n=6}={}){ // muurvak met echte boog: c = midden, w = halve breedte, zb = onderkant, zs = begin van de boog, d = diepte; bk = kleur achterin (null = open), two = ook de achterkant, g = spitsboog
      const p=[];for(let i=0;i<=n;i++){const t=i/n;if(g){const s=t<.5?1:-1,a=3.14159-(t<.5?t:1-t)*2.0944;p.push([c+s*(w+Math.cos(a)*2*w),zs+Math.sin(a)*2*w])}else{const a=3.14159*(1-t);p.push([c+Math.cos(a)*w,zs+Math.sin(a)*w])}}
      for(const e of two?[0,d]:[0]){if(c-w>u0)b.wall(P,u0,c-w,z0,z1,e);if(c+w<u1)b.wall(P,c+w,u1,z0,z1,e);if(zb>z0)b.wall(P,c-w,c+w,z0,zb,e);
        for(let i=0;i<n;i++)b.quad(P(p[i][0],e,p[i][1]),P(p[i+1][0],e,p[i+1][1]),P(p[i+1][0],e,z1),P(p[i][0],e,z1))}
      const q=[[c-w,zb],...p,[c+w,zb]];if(zb>z0)q.push([c-w,zb]);for(let i=0;i<q.length-1;i++)b.quad(P(q[i][0],0,q[i][1]),P(q[i+1][0],0,q[i+1][1]),P(q[i+1][0],d,q[i+1][1]),P(q[i][0],d,q[i][1]));
      if(bk){const o=col,m=mat;b.pen(bk,bm);b.wall(P,c-w,c+w,zb,zs,d);for(let i=1;i<n;i++)b.tri(P(c-w,d,zs),P(p[i][0],d,p[i][1]),P(p[i+1][0],d,p[i+1][1]));col=o;mat=m}},
    slab(pts,z0,z1,k=1,top){                                       // bol grondvlak [[x,y],..] omhoog getrokken; k = schaal van de bovenkant, top = dakkleur
      let x=0,y=0;const n=pts.length;for(const p of pts){x+=p[0]/n;y+=p[1]/n}const U=p=>[x+(p[0]-x)*k,y+(p[1]-y)*k,z1];
      pts.forEach((p,i)=>{const q=pts[(i+1)%n];b.quad([...p,z0],[...q,z0],U(q),U(p),Math.hypot(q[0]-p[0],q[1]-p[1]),z1-z0)});
      const o=col;if(top)col=hexc(top);if(k>0)pts.forEach((p,i)=>b.tri([x,y,z1],U(p),U(pts[(i+1)%n]),[0,0,1]));col=o},
    taper(x,y,a0,b0,a1,b1,z0,z1,top){                              // afgeknotte piramide (halve maten onder en boven)
      const A=[[-1,-1],[1,-1],[1,1],[-1,1]],P=(i,h)=>[x+A[i%4][0]*(h?a1:a0),y+A[i%4][1]*(h?b1:b0),h?z1:z0];for(let i=0;i<4;i++)b.quad(P(i,0),P(i+1,0),P(i+1,1),P(i,1));
      if(a1>.02){const o=col;if(top)col=hexc(top);b.quad(P(0,1),P(1,1),P(2,1),P(3,1));col=o}},
    lathe(x,y,pr,n,kl,tw=0){                                       // draaivorm uit [[straal,z],..]; kl(i,j) = kleur per vlak, tw = draai per laag (gedraaide strepen)
      const m=pr.length,N=pr.map((p,j)=>{const a=pr[Math.max(0,j-1)],c=pr[Math.min(m-1,j+1)],l=Math.hypot(c[0]-a[0],c[1]-a[1])||1;return[(c[1]-a[1])/l,(a[0]-c[0])/l]});
      const Q=(i,j)=>{const a=(i+j*tw)/n*6.28319,c=Math.cos(a),s=Math.sin(a);return[[x+c*pr[j][0],y+s*pr[j][0],pr[j][1]],[c*N[j][0],s*N[j][0],N[j][1]]]},o=col;
      for(let j=0;j<m-1;j++)for(let i=0;i<n;i++){if(kl)col=hexc(kl(i,j));const a=Q(i,j),c=Q(i+1,j),d=Q(i+1,j+1),e=Q(i,j+1);if(pr[j][0]>.001){v(a[0],a[1],i,j);v(c[0],c[1],i+1,j);v(d[0],d[1],i+1,j+1)}if(pr[j+1][0]>.001){v(a[0],a[1],i,j);v(d[0],d[1],i+1,j+1);v(e[0],e[1],i,j+1)}}col=o},
    pin(x,y,z,r,h){b.box(x-r,y-r,z,x+r,y+r,z+h*.45);b.taper(x,y,r*1.25,r*1.25,0,0,z+h*.45,z+h)}, // pinakel
    rail(h,z,k,m){                                                 // balustrade rond een vierkante omloop: halve maat, hoogte, spijlen per kant
      for(let s=0;s<4;s++){const P=b.face(s*1.5708,h);b.fbox(P,-h,h,0,.09,z+k*.72,z+k);for(let i=0;i<m;i++){const u=-h+(i+.5)*2*h/m;b.fbox(P,u-.045,u+.045,.01,.08,z,z+k*.72)}}},
    done(){const n=u.length,a=new ArrayBuffer(n*36),F=new Float32Array(a),U=new Uint32Array(a);let R=0,H=0;
      for(let i=0;i<n;i++){for(let k=0;k<8;k++)F[i*9+k]=f[i*8+k];U[i*9+8]=u[i];R=Math.max(R,Math.hypot(f[i*8],f[i*8+1]));H=Math.max(H,f[i*8+2])}
      return{data:a,n,R,H,beacon:b.beacon}}
  };return b;
}

/* Landmarks: naam zoals in LANDMARKS (index.html) */
const MODELS={
  Parijs(b){ // Eiffeltoren: 330 m = 11 eenheden, iets breder dan echt zodat hij van ver leest
    const M=1/30,ir='#8a6f58',li='#b79a78',dk='#5d4a3e';b.turn(.42);
    const pr=[[0,62.5,25],[14,54,22.5],[28,47,20],[42,41,17.5],[57,35.5,15.5],[72,30.5,13.5],[86,26.5,12],[100,23,10.8],[115,20,9.6]],G=1.22; // hoogte, halve breedte, pootbreedte (m)
    for(const sx of[-1,1])for(const sy of[-1,1]){
      for(let i=0;i<pr.length-1;i++){const[h0,w0,l0]=pr[i],[h1,w1,l1]=pr[i+1],P=(w,l,h,a,c)=>[sx*(w-a*l)*M*G,sy*(w-c*l)*M*G,h*M],F=[[0,0,1,0],[1,0,1,1],[1,1,0,1],[0,1,0,0]];
        b.pen(ir,MAT.lat);for(const[a,c,d,e]of F)b.quad(P(w0,l0,h0,a,c),P(w0,l0,h0,d,e),P(w1,l1,h1,d,e),P(w1,l1,h1,a,c),1,1)}
      b.pen('#cbbba0');const o=62.5*M*G,k=29*M*G;const X=[sx*(o+.05),sx*(o-k)].sort((a,c)=>a-c),Y=[sy*(o+.05),sy*(o-k)].sort((a,c)=>a-c);b.box(X[0],Y[0],-1.5,X[1],Y[1],.12); // sokkels
    }
    const at=h=>{let i=0;while(i<pr.length-2&&pr[i+1][0]<h)i++;const t=(h-pr[i][0])/(pr[i+1][0]-pr[i][0]);return pr[i][1]+(pr[i+1][1]-pr[i][1])*t};
    b.pen(li,MAT.lat);for(let s=0;s<4;s++){const n=12,R0=38,R1=43.5,c=Math.cos(s*1.5708),d=Math.sin(s*1.5708); // bogen tussen de poten
      const P=(a,r)=>{const h=8+Math.sin(a)*r,x=-Math.cos(a)*r,y=at(h)-.8;return[(x*c-y*d)*M*G,(x*d+y*c)*M*G,h*M]};
      for(let i=0;i<n;i++){const a=.12+i/n*2.9,e=.12+(i+1)/n*2.9;b.quad(P(a,R0),P(e,R0),P(e,R1),P(a,R1),1,1)}}
    const plat=(h,w,t)=>{w*=M*G;h*=M;b.pen(dk);b.box(-w,-w,h-t,w,w,h);b.pen(li);b.box(-w-.05,-w-.05,h,w+.05,w+.05,h+.06);b.pen('#ffc66a',MAT.glow);const n=Math.round(w*5),q=w+.055;
      for(let i=0;i<n;i++){const x=-w+(i+.5)*2*w/n;for(const s of[-1,1]){b.box(x-.03,s*q-.02,h-t*.6,x+.03,s*q+.02,h-t*.6+.07);b.box(s*q-.02,x-.03,h-t*.6,s*q+.02,x+.03,h-t*.6+.07)}}};
    plat(57,36.5,.2);plat(115,21,.15);
    const tw=[[115,20],[128,16.6],[142,14],[158,11.9],[175,10.1],[193,8.7],[212,7.5],[232,6.5],[253,5.7],[276,5]]; // boven de tweede verdieping: een schacht
    b.pen(ir,MAT.lat);for(let i=0;i<tw.length-1;i++){const[h0,w0]=tw[i],[h1,w1]=tw[i+1];for(let s=0;s<4;s++){const c=Math.cos(s*1.5708),d=Math.sin(s*1.5708),P=(x,y,h)=>[(x*c-y*d)*M*G,(x*d+y*c)*M*G,h*M];b.quad(P(-w0,w0,h0),P(w0,w0,h0),P(w1,w1,h1),P(-w1,w1,h1),1,1)}}
    b.pen(dk);b.box(-.07,-.07,115*M,.07,.07,276*M);             // liftschacht
    plat(277,8,.1);b.pen(li);b.cyl(0,0,277*M,290*M,.2,.16,8);b.pen(dk);b.cyl(0,0,290*M,297*M,.16,.05,8);b.pen(li,MAT.metal);b.bar([0,0,297*M],[0,0,330*M],.045,4,.025);
    b.beacon=[0,0,331*M];
  },
  Dom(b){ // Domtoren van Utrecht op schaal: vierkanten van 38,6 en 29,5 m, lantaarn 26 m, top 112,3 m; 1 m = .132 eenheid. De twee vierkanten zijn bruingrijs, de lantaarn is iets lichter grijs
    const mu='#877e78',ni='#52474a',bd='#bdb6aa',la='#a09a91',ls='#8b857e',dk='#332a35',R=1.5708,A=1.3,B=1.11,C=.92,Z1=5.1,Z2=8.99,Z3=12.4,W3=.866*2;b.turn(.38);
    b.pen('#a89a86');b.box(-1.95,-1.95,-1.5,1.95,1.95,.06,'#b9ab94');
    const nis=(P,u0,u1,z0,z1,w,zb,top,d,bk)=>b.arch(P,u0,u1,z0,z1,(u0+u1)/2,w,zb,top-w*W3,d,{bk,g:true}); // muurvak met spitsboognis; top = punt van de boog
    const tracering=(P,w,zb,top,e,k,trans)=>{const zs=top-w*W3,r=w*.5,c=zs+w*.52,Q=(i,q,f)=>P(Math.cos(i*.7854)*q,f,c+Math.sin(i*.7854)*q); // stijlen, dwarsregels en een open rozet in de punt
      for(const u of[-w/3,w/3])b.fbox(P,u-k,u+k,e,e+.06,zb,zs+.02);for(const z of trans)b.fbox(P,-w,w,e,e+.06,z-k,z+k);b.fbox(P,-w,w,e,e+.06,zs-k,zs+k*1.4);
      for(let i=0;i<8;i++){b.quad(Q(i,r*.62,e),Q(i+1,r*.62,e),Q(i+1,r*1.12,e),Q(i,r*1.12,e));b.quad(Q(i,r*.62,e),Q(i+1,r*.62,e),Q(i+1,r*.62,e+.06),Q(i,r*.62,e+.06))}};
    const omloop=(h,z,k,m)=>{b.pen(bd);b.taper(0,0,h-.08,h-.08,h,h,z-.14,z-.04);b.box(-h,-h,z-.04,h,h,z+.02);b.rail(h-.02,z+.02,k,m);
      for(const x of[-1,1])for(const y of[-1,1])b.pin(x*(h-.06),y*(h-.06),z,.075,k*2);
      for(let s=0;s<4;s++){const P=b.face(s*R,h-.06);for(const u of[-.5,0,.5]){const p=P(u*h,0,z);b.pin(p[0],p[1],z+k*.7,.04,k*.75)}}};
    const N=[[-1.3,-1,.085],[-1,-.5,.165],[-.5,0,.165],[0,.5,.165],[.5,1,.165],[1,1.3,.085]],O=[[-1.3,-1,.085],[-1,-.4,.2],[-.4,.4,.29],[.4,1,.2],[1,1.3,.085]]; // vakken: dichte kant en poortkant
    for(let s=0;s<4;s++){const P=b.face(s*R,A),poort=s%2===0;    // eerste vierkant: gladde voet, daarboven twee rijen hoge nissen; de doorgang loopt van oost naar west
      for(const[u0,u1,w]of poort?O:N){const mid=poort&&u0===-.4;b.pen(mu);
        if(mid){b.arch(P,u0,u1,.06,3.16,0,w,.06,3.02-w*W3,.16,{g:true});b.pen(ni);b.arch(b.face(s*R,A-.16),-w,w,.06,3.16,0,.21,.06,.86,A-.16,{g:true})}
        else{b.wall(P,u0,u1,.06,1.4,0);nis(P,u0,u1,1.4,3.16,w,1.52,3.02,.15,ni)}
        b.pen(mu);nis(P,u0,u1,3.16,4.98,w,3.32,4.84,.15,ni)}
      b.pen(bd);b.fbox(P,-A-.03,A+.03,-.035,.02,3.12,3.2);for(const[x,y]of poort?[[-A-.06,-.3],[.3,A+.06]]:[[-A-.06,A+.06]]){b.pen(ls);b.fbox(P,x,y,-.06,.02,.06,.5)}}
    omloop(1.38,Z1,.34,13);
    for(let s=0;s<4;s++){const P=b.face(s*R,B);                    // tweede vierkant: drie nissen over bijna de volle hoogte, in de middelste galmgaten met de kleine klok (gouden ring en wijzers, open hart)
      b.pen(mu);nis(P,-B,-.33,Z1,8.86,.21,5.36,8.56,.2,ni);nis(P,.33,B,Z1,8.86,.21,5.36,8.56,.2,ni);nis(P,-.33,.33,Z1,8.86,.225,5.36,8.56,.32,dk);
      b.pen(bd);tracering(P,.225,5.36,8.56,.1,.022,[5.62,5.88,6.14,6.4]);
      const c=6.8,schijf=(r,e,h,m)=>{b.pen(h,m);for(let i=0;i<12;i++){const q=j=>P(Math.cos(j*.5236)*r,e,c+Math.sin(j*.5236)*r);b.tri(P(0,e,c),q(i),q(i+1))}};
      schijf(.235,.035,'#ffc93c',MAT.glow);schijf(.175,.03,dk,0);b.pen('#ffc93c',MAT.glow);b.fbox(P,-.018,.018,.015,.025,c-.02,c+.14);b.fbox(P,-.02,.1,.015,.025,c-.018,c+.018)}
    omloop(1.18,Z2,.32,11);
    const hk=C/Math.cos(.3927),h8=C*Math.tan(.3927),acht=r=>[...Array(8)].map((_,i)=>[Math.cos((i+.5)*.7854)*r,Math.sin((i+.5)*.7854)*r]);
    for(let s=0;s<8;s++){const P=b.face(s*.7854,C),p=acht(hk)[s];  // lantaarn: acht hoge open ramen waar je doorheen kijkt, elk met een puntgevel
      b.pen(la);b.arch(P,-h8,h8,Z2,Z3,0,.285,9.3,12.25-.285*W3,.13,{two:true,g:true});tracering(P,.285,9.3,12.25,.03,.018,[10.1,10.85]);
      b.tri(P(-h8,-.01,Z3),P(h8,-.01,Z3),P(0,-.01,Z3+.55));b.pen(ls);for(const u of[-h8,h8])b.quad(P(u,-.01,Z3),P(0,-.01,Z3+.55),P(0,.5,Z3+.55),P(u,.2,Z3));
      b.pen(la);b.cyl(p[0],p[1],Z2,Z3+.02,.065,.055,6);b.cyl(p[0],p[1],Z3+.02,Z3+.8,.075,0,6)}
    b.pen('#6a5a3e',MAT.metal);b.cyl(0,0,Z2,11.9,.05,.05,6);for(const[z,r]of[[10.3,.2],[11.05,.17],[11.6,.13]])b.cyl(0,0,z,z+r*1.5,r,r*.5,8); // klokken van het carillon
    b.pen('#d9822b',MAT.glow);b.cyl(0,0,Z2,Z2+.22,.2,.12,8);
    b.pen('#8d9298');b.slab(acht(hk-.04),Z3,Z3+.95,.22);b.pen(la);b.cyl(0,0,Z3+.93,Z3+1.1,.2,.16,8);b.pen('#8d9298');b.cyl(0,0,Z3+1.1,Z3+1.5,.13,.03,8); // laag dak tussen de puntgevels
    b.pen('#ffce4a',MAT.metal);b.ball(0,0,Z3+1.55,.08,8,5);b.bar([0,0,Z3+1.5],[0,0,14.8],.025);b.fbox(b.face(.6,0),-.2,.18,-.02,.02,14.42,14.62); // windvaan met Sint-Maarten
  },
  Rome(b){ // Colosseum: ellips van 36 vakken; de buitenring is aan een kant afgebrokkeld
    const st='#c7af85',sh='#a58c66',dk='#402e2b',in_='#b39a73',N=36,A=5,B=4.15;b.turn(2.0);
    const el=o=>(u,e,z)=>{const t=u/N*6.28319;return[Math.cos(t)*(A-o-e),Math.sin(t)*(B-o-e),z]},P=el(0),Q=el(.72);
    b.pen(sh);for(let i=0;i<N;i++){b.wall(el(-.18),i,i+1,-1.5,.16);b.quad(P(i,-.18,.16),P(i+1,-.18,.16),P(i+1,5,.16),P(i,5,.16))}
    const T=[.16,1.5,2.84,4.16],hi=i=>{const k=Math.min(i-7,29-i);return k<0?0:k===0?1:k===1?2:k===2?3:4}; // verdiepingen per vak
    const lijst=(P,i,z,h,d)=>{b.pen('#d8c49c');b.quad(P(i,-.1,z),P(i+1,-.1,z),P(i+1,-.1,z+h),P(i,-.1,z+h));b.quad(P(i,-.1,z+h),P(i+1,-.1,z+h),P(i+1,d,z+h),P(i,d,z+h));b.quad(P(i,-.1,z),P(i+1,-.1,z),P(i+1,0,z),P(i,0,z))};
    for(let i=0;i<N;i++){const h=hi(i);
      for(let k=0;k<Math.min(h,3);k++){b.pen(k%2?'#bfa67c':st);b.arch(P,i,i+1,T[k],T[k+1],i+.5,.29,T[k]+(k?.2:0),T[k]+.72,.38,{two:true,n:5});lijst(P,i,T[k+1]-.1,.12,.38);b.pen(st);b.fbox(P,i-.07,i+.07,-.08,.02,T[k],T[k+1]-.1)}
      if(h===4){const z=4.16,t=5.3-((i*7)%5===0?.12:0);b.pen(st);b.wall(P,i,i+.36,z,t);b.wall(P,i+.64,i+1,z,t);b.wall(P,i+.36,i+.64,z,z+.38);b.wall(P,i+.36,i+.64,z+.72,t);b.wall(P,i,i+1,z,t,.34);b.pen(dk);b.wall(P,i+.36,i+.64,z+.38,z+.72,.12);lijst(P,i,t-.12,.12,.34);b.pen(st);b.fbox(P,i-.06,i+.06,-.07,.02,z,t-.12)}
      for(const s of[0,1])if(h&&hi(i+(s?1:-1))<h){b.pen(sh);const l=hi(i+(s?1:-1));b.quad(P(i+s,0,T[l]||.16),P(i+s,.38,T[l]||.16),P(i+s,.38,h>3?5.3:T[h]),P(i+s,0,h>3?5.3:T[h]))} // breukvlak
      const TP=i=>hi((i+N)%N)>2?3.55:[3.4,3.4,3.4,3.1,3.1,3.1,3.25,3.25,3.25][((i+N)%N)%9],tp=TP(i),tq=TP(i+1);         // binnenring: zichtbaar waar de buitenring weg is
      if(h<3)for(let k=0;k<2;k++){b.pen(k?'#b89e76':in_);b.arch(Q,i,i+1,T[k],k?tp:T[1],i+.5,.27,T[k]+(k?.2:0),T[k]+.68,.3,{bk:dk,n:5});if(!k)lijst(Q,i,T[1]-.1,.12,0)}
      else{b.pen('#8d6d55');b.wall(Q,i,i+1,.16,3.55);if(h>3){b.pen(in_);b.quad(P(i,.34,3.5),P(i+1,.34,3.5),Q(i+1,0,3.5),Q(i,0,3.5))}}
      if(tp!==tq){b.pen(sh);b.quad(Q(i+1,0,tp),Q(i+1,.34,tp),Q(i+1,.34,tq),Q(i+1,0,tq))}
      const V=[[0,tp],[.34,tp],[.34,3.0-(i%6===3?.12:0)],[.95,2.55],[.95,2.2],[1.6,1.6],[1.6,1.3],[2.15,.85],[2.15,.5]]; // tribunes, trapsgewijs naar de arena
      V.forEach((q,j)=>{if(!j)return;const p=V[j-1];b.pen(i%6===0&&j>2?'#8a6a52':j%2?'#d9c196':'#a78a68');b.quad(Q(i,p[0],p[1]),Q(i+1,p[0],p[1]),Q(i+1,q[0],q[1]),Q(i,q[0],q[1]))})}
    b.pen('#d6b27a');b.slab([...Array(N)].map((_,i)=>Q(i,2.15,0).slice(0,2)),.3,.5);
    b.pen(sh);for(const y of[-.5,-.17,.17,.5]){const x=Math.sqrt(1-y*y/1.7)*1.75;b.box(-x,y-.06,.5,x,y+.06,.68)}  // gangen onder de arena
  },
  Londen(b){ // Tower Bridge: twee torens met hoektorentjes, loopbruggen, half open wegdek, blauwe kettingen
    const st='#bfa884',sh='#9c8667',bl='#3f97d6',li='#a8dcf5',dk='#42343e',rf='#566a7e',R=1.5708;b.turn(.785);
    b.pen('#5aaee2',MAT.glass);b.box(-4.5,-2.3,-1.5,4.5,2.3,.1);b.pen('#a3937f');for(const s of[-1,1]){b.box(s>0?4.5:-5.5,-2.3,-1.5,s>0?5.5:-4.5,2.3,.42,'#c2b196')}
    for(const s of[-1,1]){const X=s*1.95,hx=.62,hy=.8;
      b.pen(sh);b.slab([[X-.92,-1.3],[X,-1.95],[X+.92,-1.3],[X+.92,1.3],[X,1.95],[X-.92,1.3]],-1.5,1.0,1,'#cbb795');
      const F=[[0,hx,hy],[R,hy,hx],[2*R,hx,hy],[3*R,hy,hx]];
      F.forEach(([a,r,w],i)=>{const P=b.face(a,r,X,0);b.pen(st);
        if(i%2)b.arch(P,-w,w,1,2.75,0,.24,1.3,2.0,.12,{bk:dk,g:true});else b.arch(P,-w,w,1,2.75,0,.46,1.15,1.95,hx,{g:true}); // het wegdek loopt onder de poort door
        for(const[z0,z1]of[[2.87,3.95],[4.07,5.05]])for(const k of[-1,1])b.pen(st),b.arch(P,k<0?-w:0,k<0?0:w,z0,z1,k*w*.36,.13,z0+.2,z0+.58,.12,{bk:(k*s+i+(z0>4?1:0))%2?'#d9822b':dk,bm:(k*s+i+(z0>4?1:0))%2?3:0,g:true,n:4});
        b.pen('#d6c5a2');for(const z of[2.75,3.95,5.05])b.fbox(P,-w,w,-.06,.05,z,z+.12);
        b.pen(st);const g=.34;b.tri(P(-g,.02,5.17),P(g,.02,5.17),P(0,.02,5.8));b.pen(rf);b.quad(P(-g-.05,-.02,5.17),P(0,-.02,5.87),P(0,.5,5.87),P(-g-.05,.5,5.17));b.quad(P(g+.05,-.02,5.17),P(0,-.02,5.87),P(0,.5,5.87),P(g+.05,.5,5.17))}); // dakkapel
      b.pen(rf);b.taper(X,0,hx-.06,hy-.06,.12,.2,5.17,6.45);b.pen('#ffd24d',MAT.metal);b.bar([X,0,6.4],[X,0,7.0],.04,4,.02);b.box(X-.16,-.24,6.45,X+.16,.24,6.52);
      for(const x of[-1,1])for(const y of[-1,1]){const x0=X+x*hx,y0=y*hy;b.pen(st);b.cyl(x0,y0,1,5.45,.19,.19,8);b.pen('#d6c5a2');for(const z of[2.75,3.95,5.05])b.cyl(x0,y0,z,z+.12,.23,.23,8);b.cyl(x0,y0,5.45,5.55,.24,.24,8);b.pen(rf);b.cyl(x0,y0,5.55,6.35,.21,0,8)}
      b.pen('#5b5564');b.box(Math.min(X-s*.6,s*5.5),-.5,1.18,Math.max(X-s*.6,s*5.5),.5,1.32,'#6d6472');b.pen(bl);for(const y of[-1,1])b.box(Math.min(s*2.6,s*5.5),y*.56-.05,1.12,Math.max(s*2.6,s*5.5),y*.56+.05,1.46); // zijbrug
      const kt=.42,Bp=(l,y,h)=>[s*(1.33-l*Math.cos(kt)),y,1.2+l*Math.sin(kt)+h];                    // opengeklapt wegdek
      b.pen('#6d6472');b.quad(Bp(0,-.5,.12),Bp(1.3,-.5,.12),Bp(1.3,.5,.12),Bp(0,.5,.12));b.pen('#7d8ea0');b.quad(Bp(0,-.5,-.1),Bp(1.3,-.5,.03),Bp(1.3,.5,.03),Bp(0,.5,-.1));
      for(const y of[-.55,.55]){b.pen(bl);b.quad(Bp(0,y,-.2),Bp(1.32,y,.0),Bp(1.32,y,.24),Bp(0,y,.3))}b.pen('#e8503c');b.quad(Bp(1.32,-.55,0),Bp(1.32,.55,0),Bp(1.32,.55,.24),Bp(1.32,-.55,.24));
      const kz=t=>1.75+2.55*Math.pow(1-t,2.1),kx=t=>s*(2.6+t*2.3);                                  // kettingen: vakwerkband met dikke randen
      for(const y of[-.6,.6]){const n=8;for(let i=0;i<n;i++){const t=i/n,u=(i+1)/n,h=q=>.14+.42*Math.sin(Math.min(1,q*1.05)*3.0)*.8,p0=[kx(t),y,kz(t)],p1=[kx(u),y,kz(u)],q0=[kx(t),y,kz(t)+h(t)],q1=[kx(u),y,kz(u)+h(u)];
        b.pen(bl);b.bar(p0,p1,.055);b.bar(q0,q1,.055);b.pen(li,MAT.lat);b.quad(p0,p1,q1,q0);if(i){b.pen(li);b.bar([kx(t),y,1.4],p0,.035)}}}
      const Z=s*5.1;b.pen(st);for(const a of[0,2*R])b.arch(b.face(a,.26,Z,0),-.72,.72,.42,2.35,0,.46,.42,1.75,.26,{g:true});for(const y of[-1,1])b.wall(b.face(y*R,.72,Z,0),-.26,.26,.42,2.35);b.pen('#d6c5a2');b.box(Z-.32,-.8,2.35,Z+.32,.8,2.46); // landhoofd
      for(const y of[-1,1]){b.pen(st);b.cyl(Z,y*.76,.42,2.6,.2,.2,8);b.pen(rf);b.cyl(Z,y*.76,2.6,3.15,.23,0,8)}}
    for(const y of[-.42,.42]){b.pen('#eef4f4');b.box(-1.34,y-.12,4.16,1.34,y+.12,4.44,bl);b.pen(bl);for(const z of[4.1,4.5])b.box(-1.34,y-.18,z-.05,1.34,y+.18,z+.05);for(let i=0;i<9;i++){const x=-1.2+i*.3;b.box(x-.035,y-.16,4.15,x+.035,y+.16,4.45)}}
  },
  Brussel(b){ // Atomium: kubus op zijn punt, negen glimmende bollen, twintig buizen
    const zb=1.0,D=7.0,r=.8,ho=D*Math.SQRT2/3,V=[[0,0,zb],[0,0,zb+D/2],[0,0,zb+D]];b.turn(.35);for(let i=0;i<6;i++){const a=i*1.0472;V.push([Math.cos(a)*ho,Math.sin(a)*ho,zb+D*(i%2?2:1)/3])} // 3,5,7 laag; 4,6,8 hoog
    b.pen('#8e98ab',MAT.metal);const E=[];for(let i=0;i<6;i++){E.push([3+i,3+(i+1)%6]);E.push([i%2?2:0,3+i]);E.push([1,3+i])}E.push([0,1],[1,2]);for(const[p,q]of E)b.bar(V[p],V[q],E.indexOf(p)<0&&(p===1||q===1)?.15:.17,8);
    for(const p of V){b.pen('#b3bccd',MAT.metal);b.ball(...p,r,16,10);b.pen('#6d768a',MAT.metal);b.cyl(p[0],p[1],p[2]-.05,p[2]+.05,r+.02,r+.02,16,false);
      b.pen('#f0b050',MAT.glow);for(let k=0;k<8;k++)for(const e of[.42]){const P=b.face(k*.7854+.2,Math.cos(e)*r+.03,p[0],p[1]);b.fbox(P,-.055,.055,0,.12,p[2]+Math.sin(e)*r-.055,p[2]+Math.sin(e)*r+.055)}}
    for(const i of[3,5,7]){const p=V[i],a=(i-3)*1.0472;b.pen('#8f98aa',MAT.metal);for(const s of[-.16,.16])b.bar(p,[Math.cos(a+s)*(ho+.5),Math.sin(a+s)*(ho+.5),-1.4],.1,6);b.pen('#b9b3b0');b.cyl(Math.cos(a)*(ho+.35),Math.sin(a)*(ho+.35),-1.5,.14,.85,.75,8)}
    b.pen('#c9c4c4');b.cyl(0,0,-1.5,.16,2.0,1.9,16);b.pen('#5c6a80',MAT.glass);b.cyl(0,0,.16,.62,1.2,1.2,16);b.pen('#c0c8d6',MAT.metal);b.cyl(0,0,.62,.74,1.45,1.3,16);
  },
  Berlijn(b){ // Brandenburger Tor met de Quadriga
    const st='#bfa97d',sh='#9f885f',li='#cfbb91',q='#58b092',qd='#2f7560';b.turn(-.785);
    b.pen(sh);b.box(-4.5,-1.5,-1.5,4.5,1.5,.14);b.box(-4.35,-1.32,.14,4.35,1.32,.28);
    const xs=[-3.3,-2.05,-.85,.85,2.05,3.3];
    for(const x of xs){b.pen(st);b.box(x-.2,-.72,.28,x+.2,.72,3.35);for(const y of[-1,1]){b.pen(sh);b.box(x-.36,y*.98-.33,.28,x+.36,y*.98+.33,.42);b.pen(li);b.cyl(x,y*.98,.42,3.1,.29,.24,10,false);b.pen(st);b.cyl(x,y*.98,3.1,3.2,.31,.35,10);b.box(x-.36,y*.98-.34,3.2,x+.36,y*.98+.34,3.36)}}
    b.pen(st);b.box(-3.72,-1.34,3.36,3.72,1.34,3.72);b.pen(sh);b.box(-3.66,-1.27,3.72,3.66,1.27,4.0);b.pen(li);b.box(-3.9,-1.5,4.0,3.9,1.5,4.16); // hoofdgestel met triglieven
    b.pen(li);for(const y of[-1,1])for(let i=0;i<18;i++){const x=-3.5+i*7/17;b.box(x-.07,y*1.3-.05,3.72,x+.07,y*1.3+.05,4.0)}
    b.pen(st);b.box(-2.3,-1.02,4.16,2.3,1.02,4.62);b.pen(li);b.box(-2.42,-1.14,4.62,2.42,1.14,4.74);b.pen(st);b.box(-1.2,-.72,4.74,1.2,.72,4.92);b.pen(sh);for(const y of[-1,1])b.box(-1.5,y*1.02-.04,4.26,1.5,y*1.02+.04,4.52);
    for(const s of[-1,1]){b.pen(st);b.box(s*4.12-.3,-.95,.28,s*4.12+.3,.95,1.75);b.pen(li);b.box(s*4.12-.38,-1.25,1.75,s*4.12+.38,1.25,1.9);for(const y of[-1.1,1.1])b.cyl(s*4.12-.17,y,.28,1.75,.11,.1,6,false),b.cyl(s*4.12+.17,y,.28,1.75,.11,.1,6,false);b.pen('#a8674a');b.roof(s*4.12-.38,-1.25,s*4.12+.38,1.25,1.9,.32)} // poortgebouwtjes
    const z=4.92;for(let i=0;i<4;i++){const x=(i-1.5)*.54,k=i%2*.05;b.pen(i%2?q:qd); // vier paarden, kijkend naar +y
      b.box(x-.12,-.02,z+.42,x+.12,.62+k,z+.74);b.taper(x,.62+k,.11,.17,.08,.1,z+.6,z+1.08);b.box(x-.08,.62+k,z+.95,x+.08,.95+k,z+1.13);
      for(const y of[.06,.52+k])for(const e of[-.08,.08])b.box(x+e-.04,y-.04,z,x+e+.04,y+.04,z+.45);b.bar([x,.5+k,z+.45],[x,.82+k,z+.3],.05);b.bar([x,-.02,z+.7],[x,-.14,z+.35],.05)}
    b.pen(qd);for(const x of[-.42,.42]){const n=10;for(let i=0;i<n;i++){const P=(i,e)=>[x+e,-.4+Math.cos(i/n*6.28319)*.27,z+.27+Math.sin(i/n*6.28319)*.27];b.quad(P(i,-.04),P(i+1,-.04),P(i+1,.04),P(i,.04));for(const e of[-.04,.04])b.tri([x+e,-.4,z+.27],P(i,e),P(i+1,e))}}
    b.pen(q);b.box(-.34,-.62,z+.24,.34,-.16,z+.42);b.box(-.34,-.22,z+.42,.34,-.14,z+.75);b.cyl(0,-.4,z+.42,z+1.12,.2,.1,8);b.ball(0,-.4,z+1.24,.11,8,5);
    for(const s of[-1,1]){b.tri([s*.08,-.5,z+.75],[s*.62,-.62,z+1.45],[s*.1,-.5,z+1.12]);b.tri([s*.08,-.5,z+.75],[s*.62,-.62,z+1.45],[s*.42,-.6,z+.85])}  // vleugels
    b.pen('#7cc4a4');b.bar([.22,-.3,z+.75],[.22,-.3,z+1.62],.035);b.ball(.22,-.3,z+1.6,.13,8,4,.5);b.bar([.06,-.38,z+1],[.22,-.3,z+1.05],.045);
  },
  Athene(b){ // Akropolis: kalkrots met het Parthenon, Propyleeën en Erechtheion
    const m='#dccfb4',ms='#b9a886',ws='#a08a69';b.turn(-.6);
    const n=28,no=(i,j)=>{const x=Math.sin(((i%n)+1)*12.9898+j*78.233)*43758.5453;return x-Math.floor(x)};
    const L=[[-1.5,5.15,4.4],[.0,4.95,4.15],[.7,4.75,3.85],[.95,4.5,3.65],[1.95,4.35,3.45],[2.15,4.15,3.3],[2.9,4.1,3.2]],K=['#6f7a42','#7d7c4c','#98805f','#a98e6b','#8f7556','#b2966f']; // rots in lagen: helling, wand, richel
    const G=(i,j)=>{const[z,a,c]=L[j],t=(i+(j%2)*.0)/n*6.28319,f=1+(no(i,0)-.5)*.13+(j<6?(no(i,j)-.5)*.09:0);return[Math.cos(t)*a*f,Math.sin(t)*c*f,z+(j>0&&j<6?(no(i,j+9)-.5)*.35:0)]};
    for(let j=0;j<6;j++)for(let i=0;i<n;i++){b.pen(K[j]);const a=G(i,j),c=G(i+1,j),d=G(i+1,j+1),e=G(i,j+1);b.tri(a,c,d);b.tri(a,d,e)}
    b.pen('#b89d72');for(let i=0;i<n;i++)b.tri([0,0,2.9],G(i,6),G(i+1,6));
    b.pen(ws);for(let i=0;i<n;i++)if(i<9||i>12){const a=G(i,6),c=G(i+1,6),k=.985,h=3.12;b.quad([a[0],a[1],2.8],[c[0],c[1],2.8],[c[0],c[1],h],[a[0],a[1],h]);b.quad([a[0]*.95,a[1]*.95,2.8],[c[0]*.95,c[1]*.95,2.8],[c[0]*.95,c[1]*.95,h],[a[0]*.95,a[1]*.95,h]);b.quad([a[0],a[1],h],[c[0],c[1],h],[c[0]*.95,c[1]*.95,h],[a[0]*.95,a[1]*.95,h])} // vestingmuur
    b.pen('#33502f');for(const[x,y]of[[-2.6,1.7],[-2.2,2.0],[-1.6,2.25],[2.4,-2.1],[3.3,-1.3],[1.6,-2.4],[3.5,.9]])b.cyl(x,y,2.85,2.98,.05,.05,5),b.cyl(x,y,2.95,3.85,.2,0,6); // cipressen
    const X=.55,Y=.3,hx=2.55,hy=1.32;                              // Parthenon
    b.pen(ms);b.box(X-hx-.28,Y-hy-.28,2.85,X+hx+.28,Y+hy+.28,3.02);b.pen(m);b.box(X-hx-.16,Y-hy-.16,3.02,X+hx+.16,Y+hy+.16,3.16);
    const zu=(x,y)=>{b.pen(m);b.cyl(x,y,3.16,4.88,.155,.12,8,false);b.box(x-.18,y-.18,4.88,x+.18,y+.18,5)},nx=12,ny=6;
    for(let i=0;i<nx;i++)for(const s of[-1,1])zu(X-hx+i*2*hx/(nx-1),Y+s*hy);for(let i=1;i<ny-1;i++)for(const s of[-1,1])zu(X+s*hx,Y-hy+i*2*hy/(ny-1));
    b.pen(ws);b.box(X-1.75,Y-.68,3.16,X-.5,Y+.68,4.7);b.box(X+.35,Y-.68,3.16,X+1.75,Y+.68,4.35);                                   // restanten van de cella
    const bk=(x0,y0,x1,y1)=>{b.pen(m);b.box(x0,y0,5,x1,y1,5.22);b.pen(ms);b.box(x0+.03,y0+.03,5.22,x1-.03,y1-.03,5.4);b.pen(m);b.box(x0-.07,y0-.07,5.4,x1+.07,y1+.07,5.52)};
    bk(X-hx-.17,Y-hy-.17,X+hx+.17,Y-hy+.17);bk(X-hx-.17,Y+hy-.17,X+hx+.17,Y+hy+.17);bk(X-hx-.17,Y-hy+.25,X-hx+.17,Y+hy-.25);bk(X+hx-.17,Y-hy+.25,X+hx+.17,Y+hy-.25);
    for(const s of[-1,1]){const x0=X+s*(hx+.24),x1=X+s*(hx-.2),w=hy+.3,z=5.52,h=.95;b.pen(ms);b.tri([x0-s*.1,Y-w+.2,z],[x0-s*.1,Y+w-.2,z],[x0-s*.1,Y,z+h-.1]);b.tri([x1,Y-w,z],[x1,Y+w,z],[x1,Y,z+h]);  // timpanen met rand
      b.pen(m);for(const t of[-1,1]){b.quad([x0,Y+t*w,z],[x1,Y+t*w,z],[x1,Y,z+h+.06],[x0,Y,z+h+.06]);b.quad([x0,Y+t*w,z],[x0,Y,z+h+.06],[x0,Y,z+h-.12],[x0,Y+t*(w-.28),z])}
      for(const t of[-1,1])b.box(X+s*hx-.1,Y+t*w-.1,z,X+s*hx+.1,Y+t*w+.1,z+.24)}
    b.pen(m);b.box(-3.3,-1.2,2.9,-2.75,.9,3.02);for(let i=0;i<5;i++)b.cyl(-3.15,-1.0+i*.42,3.02,3.85,.085,.07,6,false);b.box(-3.32,-1.15,3.85,-2.75,.85,4.02);b.pen(ms);b.box(-2.98,-1.1,3.02,-2.8,.8,3.85);b.pen(m);b.roof(-3.32,-1.15,-2.75,.85,4.02,.28); // Propyleeën
    b.pen(ms);b.box(-1.1,-2.15,2.9,.5,-1.55,3.7);b.pen(m);b.box(-1.18,-2.22,3.7,.58,-1.48,3.82);b.roof(-1.18,-2.22,.58,-1.48,3.82,.24);for(let i=0;i<4;i++)b.cyl(-1.35,-2.1+i*.17,2.9,3.7,.06,.05,6,false); // Erechtheion
  },
  Moskou(b){ // Basiliuskathedraal: acht kapellen met elk een eigen ui rond een tentdak
    const br='#9f4334',bd='#6f2a28',wi='#d9c9ae',go='#ffd050',dk='#3c2232',gr='#3c8f5c';b.turn(.2);
    const oct=(r,k=0)=>[...Array(8)].map((_,i)=>[Math.cos(i*.7854+.3927)*r/.9239+k,Math.sin(i*.7854+.3927)*r/.9239]);
    b.pen('#b7a690');b.slab(oct(3.62),-1.5,.16);
    for(let s=0;s<8;s++){const P=b.face(s*.7854,3.2),w=1.325;for(let i=0;i<3;i++){b.pen(br);b.arch(P,-w+i*w*2/3,-w+(i+1)*w*2/3,.16,1.35,-w+(i+.5)*w*2/3,.27,.16,.72,.3,{bk:(s+i)%3?dk:'#d9822b',bm:(s+i)%3?0:3,n:5})} // galerij met bogen
      b.pen(wi);b.fbox(P,-w-.02,w+.02,-.07,.1,1.35,1.5)}
    b.pen(gr);b.slab(oct(3.2),1.45,1.95,.72,br);
    const ui=(x,y,z,r,f,tw,n=16)=>{b.lathe(x,y,[[.6,0],[.84,.16],[1,.42],[1.0,.66],[.86,.95],[.6,1.22],[.32,1.45],[.13,1.72],[0,2.0]].map(p=>[p[0]*r,z+p[1]*r]),n,f,tw);b.pen(go,MAT.metal);b.ball(x,y,z+2.02*r,.075,6,4);const t=z+2*r;b.bar([x,y,t],[x,y,t+.48],.032);b.fbox(b.face(.8,0,x,y),-.13,.13,-.03,.03,t+.27,t+.34)}; // ui met kruis
    const kap=(x,y,r,z,d,f,tw)=>{const n=8;b.pen(br);b.cyl(x,y,1.4,z,r,r,n,false);b.pen(wi);for(const q of[1.9,z-.62])b.cyl(x,y,q,q+.1,r+.06,r+.06,n);
      for(let s=0;s<8;s++){const P=b.face(s*.7854+.3927,r*.9239,x,y),w=r*.383;b.pen(s%2?wi:bd);if(z-2.6>.2)b.fbox(P,-.08,.08,-.035,.02,2.2,z-.8);
        b.pen(wi);const e=.03,m=5,A=(i,q)=>P(-Math.cos(i/m*3.14159)*w*q,-e-.03,z-.5+Math.sin(i/m*3.14159)*w*1.25*q);for(let i=0;i<m;i++)b.quad(A(i,.62),A(i+1,.62),A(i+1,1),A(i,1));b.pen(s%2?gr:br);for(let i=1;i<m-1;i++)b.tri(A(0,.62),A(i,.62),A(i+1,.62))} // kokosjniks
      b.pen(gr);b.cyl(x,y,z-.02,z+.2,r+.02,d*.62,n);b.pen(wi);b.cyl(x,y,z+.1,z+.62,d*.6,d*.6,n,false);b.pen(dk);for(let s=0;s<8;s+=2){const P=b.face(s*.7854+.3927,d*.6*.9239+.03,x,y);b.wall(P,-.05,.05,z+.24,z+.54)}b.pen(go,MAT.metal);b.cyl(x,y,z+.58,z+.68,d*.68,d*.68,n);ui(x,y,z+.66,d,f,tw)};
    const sw=(a,c)=>(i,j)=>(i>>1)&1?a:c,rg=(a,c)=>(i,j)=>j&1?a:c,rt=(a,c)=>(i,j)=>(i+j)&1?a:c;
    const R=2.3,g=[[0,.66,4.0,.8,sw('#2f74e0','#ddd6cc'),1],[1,.52,2.95,.62,rt('#e03c3c','#f2c838'),0],[2,.66,4.1,.8,sw('#35a04e','#ffd23c'),-1],[3,.52,2.95,.62,rg('#2fa3b8','#ddd6cc'),0],
      [4,.66,4.0,.8,sw('#e23a3a','#ddd6cc'),1],[5,.52,2.95,.62,sw('#f08a24','#2f8f5a'),1.5],[6,.66,4.1,.8,rt('#2f8f5a','#e23a3a'),0],[7,.52,2.95,.62,sw('#3b62d8','#ffd23c'),-1]];
    for(const[k,r,z,d,f,tw]of g)kap(Math.cos(k*.7854)*R*(k%2?1.02:1),Math.sin(k*.7854)*R*(k%2?1.02:1),r,z,d,f,tw);
    b.pen(br);b.cyl(0,0,1.5,5.0,.98,.98,8,false);b.pen(wi);for(const q of[3.9,4.95])b.cyl(0,0,q,q+.13,1.06,1.06,8);for(let s=0;s<8;s++){b.pen(br);b.arch(b.face(s*.7854+.3927,.98*.9239),-.37,.37,4.05,4.95,0,.17,4.12,4.5,.1,{bk:s%2?'#d9822b':dk,bm:s%2?3:0,n:4});b.pen(wi);const a=s*.7854;b.pin(Math.cos(a)*.98,Math.sin(a)*.98,5.05,.1,.5)}
    b.lathe(0,0,[[.92,5.08],[.78,5.52],[.78,5.62],[.6,6.06],[.6,6.16],[.42,6.6],[.42,6.7],[.24,7.2]],8,(i,j)=>j&1?wi:i&1?'#a84a37':'#8a382b');
    b.pen(wi);b.cyl(0,0,7.18,7.5,.26,.26,8);b.pen(go,MAT.metal);b.lathe(0,0,[[.24,7.5],[.4,7.68],[.42,7.86],[.3,8.1],[.12,8.32],[0,8.55]],12);b.bar([0,0,8.5],[0,0,9.2],.04);b.fbox(b.face(.8,0),-.19,.19,-.035,.035,8.88,8.97);
  },
  Wenen(b){ // Riesenrad: twee velgen, spaken, vijftien rode cabines, vakwerkpoten
    const C=4.75,r=3.25,ir='#bdb4cf',dk='#7f7695',rd='#c02a22',N=30,y0=.36;b.turn(.55);
    const p=(i,q,y)=>{const a=i/N*6.28319+.1;return[Math.cos(a)*q,y,C+Math.sin(a)*q]};
    for(const y of[-y0,y0])for(let i=0;i<N;i++){b.pen(ir);b.bar(p(i,r,y),p(i+1,r,y),.055);b.bar(p(i,r-.42,y),p(i+1,r-.42,y),.04);b.pen(ir,MAT.lat);b.quad(p(i,r-.42,y),p(i+1,r-.42,y),p(i+1,r,y),p(i,r,y))}
    for(let i=0;i<N;i+=2){b.pen(ir);b.bar(p(i,r,-y0),p(i,r,y0),.045);for(const s of[-1,1])b.bar(p(i,r-.4,s*y0),p(i+(i%4?1:-1)*.9,.26,s*.5),.036)} // spaken lopen kruiselings naar de naaf
    b.pen(dk,MAT.metal);{const n=12,q=(i,R,y)=>{const a=i/n*6.28319;return[Math.cos(a)*R,y,C+Math.sin(a)*R]};for(let i=0;i<n;i++){b.quad(q(i,.3,-.95),q(i+1,.3,-.95),q(i+1,.3,.95),q(i,.3,.95));for(const y of[-.95,.95])b.tri([0,y,C],q(i,.3,y),q(i+1,.3,y));for(const y of[-.55,.55])b.quad(q(i,.28,y),q(i+1,.28,y),q(i+1,.48,y),q(i,.48,y))}}
    for(let i=0;i<15;i++){const c=p(i*2+1,r+.1,0),x=c[0],z=c[2]-.12;b.pen(rd);b.box(x-.27,-.3,z-.25,x+.27,.3,z+.17);b.pen('#e8a548',MAT.glow);for(const s of[-1,1]){b.box(x-.2,s*.3-.02,z-.07,x-.03,s*.3+.02,z+.1);b.box(x+.03,s*.3-.02,z-.07,x+.2,s*.3+.02,z+.1)}b.pen('#8e1f22');b.taper(x,0,.31,.34,.18,.2,z+.17,z+.3,'#f4e6d0')} // cabines hangen altijd recht
    for(const s of[-1,1])for(const t of[-1,1]){const A=[t*.12,s*.8,C],B=[t*2.15,s*1.15,-.1],w=.17,q=(P,e,f)=>[P[0]+e*w,P[1]+f*w,P[2]],n=9,M=k=>[0,1,2].map(j=>A[j]+(B[j]-A[j])*k/n); // vakwerkpoten
      for(let i=0;i<n;i++){const a=M(i),c=M(i+1);b.pen(dk,MAT.lat);for(const[e,f,g,h]of[[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]])b.quad(q(c,e,f),q(c,g,h),q(a,g,h),q(a,e,f))}
      b.pen(dk);for(const[e,f]of[[-1,-1],[1,-1],[1,1],[-1,1]])b.bar(q(A,e,f),q(B,e,f),.04);b.pen('#b9ab98');b.box(B[0]-.4,B[1]-.35,-1.5,B[0]+.4,B[1]+.35,.18);if(t>0){b.pen(dk);b.bar(M(5.2),[-M(5.2)[0],M(5.2)[1],M(5.2)[2]],.06)}}
    b.pen('#b9ab98');b.box(-1.5,-.95,-1.5,1.5,.95,.12);b.pen('#c9b68e');b.box(-1.15,-.62,.12,1.15,.62,.62);b.pen('#d9822b',MAT.glow);for(const s of[-1,1])for(let i=0;i<5;i++)b.box(-.95+i*.42,s*.62-.02,.25,-.72+i*.42,s*.62+.02,.5);b.pen('#4f8f7a');b.roof(-1.25,-.72,1.25,.72,.62,.3); // opstapgebouw
  }
};

/* Steden: huizen, flats, kerk en (hoofdstad) hoge torens op een gedraaid stratenplan. ok(x,y) = land; hoog(x,y) = grondhoogte; blok(x,y,h) meldt schaduwhoogte */
function cityMesh(b,c,vrij,ok,hoog,blok){ // vrij = straal rond het midden die een landmark nodig heeft
  let s=c.seed*7919+31;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<4;i++)rnd();
  const k=c.rs/(c.cap?8.5:5.5),cel=.98*Math.max(1,k*.72),R=c.rs*(c.cap?.62:.66),ang=rnd()*1.57,ca=Math.cos(ang),sa=Math.sin(ang),N=Math.ceil(R/cel);
  const muur=['#8e86a8','#a59ab8','#6f6890','#b7a6a6','#7d86a6','#c4ab98'],huis=['#d9c8b4','#c9a78e','#b98d78','#e0d6c8','#a8a0b0'],dak=['#a8503c','#8c4436','#6a4450','#4e4660','#b8683e'];
  const pick=a=>a[rnd()*a.length|0];b.beacon=null;
  const zet=(x,y,r)=>{const X=c.x+x*ca-y*sa,Y=c.y+x*sa+y*ca;for(const[u,v]of[[-1,-1],[1,-1],[1,1],[-1,1]])if(!ok(X+u*r,Y+v*r))return null;const z=hoog(X,Y);if(r<.5&&Math.abs(hoog(X+.6,Y)-hoog(X-.6,Y))+Math.abs(hoog(X,Y+.6)-hoog(X,Y-.6))>1.3)return null;b.turn(ang,X,Y,z);return[X,Y,z]};
  let kerk=false;
  if(!vrij){const p=zet(0,0,.5);if(p){
    if(c.cap){const h=4.4+rnd()*.8;b.pen('#a79fc4',MAT.win);b.box(-.52,-.52,-1,.52,.52,h*.62,'#5a5278');b.pen('#b9b0d4',MAT.win);b.box(-.36,-.36,h*.62,.36,.36,h,'#5a5278');b.pen(c.seed&1?'#ff5fa8':'#5fe6ff',MAT.glow);b.box(-.39,-.39,h-.1,.39,.39,h-.03);b.pen('#d8d0ea',MAT.metal);b.bar([0,0,h],[0,0,h+1.1],.05,4,.03);b.beacon=[p[0]-c.x,p[1]-c.y,h+1.15];blok(p[0],p[1],h)}
    else kerk=true}}
  for(let j=-N;j<=N;j++)for(let i=-N;i<=N;i++){
    const x=i*cel+(rnd()-.5)*.18,y=j*cel+(rnd()-.5)*.18,d=Math.hypot(x,y),e=d/R,l=rnd(),m=rnd();if(e>1||d<vrij||(!vrij&&d<.8)||l>1.12-e*.62)continue;
    const p=zet(x,y,.4);if(!p)continue;const w=.27+rnd()*.13,q=.27+rnd()*.13;let h;
    if(c.cap&&e<.5&&m>.3){h=.9+Math.pow(1-e/.5,1.3)*2.1*(.35+rnd()*.65);b.pen(pick(muur),MAT.win);b.box(-w,-q,-1,w,q,h,'#4c4568');
      if(h>2&&rnd()>.45){b.pen(rnd()>.5?'#ff5fa8':'#5fe6ff',MAT.glow);b.box(-w-.02,-q-.02,h-.09,w+.02,q+.02,h-.03)}else if(rnd()>.5){b.pen('#6a6284');b.box(-w*.5,-q*.5,h,w*.1,q*.4,h+.16)}}
    else if(m>.78&&e<.75){h=.65+rnd()*.5;b.pen(pick(muur),MAT.win);b.box(-w*1.15,-q*.8,-1,w*1.15,q*.8,h,'#5a5070')} // flat
    else{h=.30+rnd()*.16;b.pen(pick(huis),MAT.win);b.box(-w*.95,-q*.75,-1,w*.95,q*.75,h);b.pen(pick(dak));b.roof(-w*.95,-q*.75,w*.95,q*.75,h,.2+rnd()*.1,.04);h+=.15} // huis met zadeldak
    blok(p[0],p[1],h);
  }
  if(kerk){const p=zet(0,0,.5);b.pen('#c9b8a0',MAT.win);b.box(-.25,-.24,-1,.62,.24,.62);b.pen('#6a5468');b.roof(-.25,-.24,.62,.24,.62,.34,.04);b.pen('#b8a68e',MAT.win);b.box(-.66,-.21,-1,-.24,.21,1.45);b.pen('#4a5a68');b.cyl(-.45,0,1.45,2.5,.31,0,4);blok(p[0],p[1],1.6)}
  b.at(null);
}
/* Bomen: drie soorten, hoogte ongeveer 1; de kleur komt per boom uit de kaart (wit = 100%) */
const TREES=[
  b=>{b.pen('#6b4a34');b.cyl(0,0,-.3,.4,.07,.05,5,false);b.pen('#ffffff',MAT.leaf);b.ball(0,0,.62,.36,7,4,1.05);b.pen('#dfe6cf',MAT.leaf);b.ball(.2,.1,.46,.24,6,3)}, // loofboom
  b=>{b.pen('#5d4030');b.cyl(0,0,-.3,.25,.06,.05,4,false);b.pen('#d2dccb',MAT.leaf);b.cyl(0,0,.12,.72,.34,.1,7,false);b.pen('#ffffff',MAT.leaf);b.cyl(0,0,.42,1.2,.25,0,7,false)}, // naaldboom
  b=>{b.pen('#ffffff',MAT.leaf);b.ball(0,0,.16,.26,6,3,.85)}                                                                                                    // struik
];
