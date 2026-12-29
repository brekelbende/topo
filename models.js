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
  Parijs(b){ // Eiffeltoren op schaal, in meters (1 m = 1/25 eenheid): voet 125 m, poten 25 m, verdiepingen op 57, 115 en 276 m, bogen 74 m breed en 39 m hoog, top 330 m; bronsbruin
    const M=.04,ca=Math.cos(.42)*M,sa=Math.sin(.42)*M,R=1.5708,ir='#63503f',dk='#4a3b31',li='#7d6852',st='#8f887e';b.at(p=>[p[0]*ca-p[1]*sa,p[0]*sa+p[1]*ca,p[2]*M]);
    const pr=[[0,62.5,25],[15,54.6,22.2],[30,47,19.4],[44,40.6,17.2],[57,35.3,15.3],[72,29.8,13.2],[86,25.4,11.6],[100,21.8,10.2],[115,18.7,9],[130,15.9,7.8],[146,13.5,6.8],[163,11.5,5.9],[181,9.8,5],[200,8.4,4],[220,7.2,3],[240,6.2,2],[258,5.5,1],[276,5,0]]; // hoogte, halve breedte, breedte van een poot
    const at=h=>{let i=0;while(i<pr.length-2&&pr[i+1][0]<h)i++;const t=(h-pr[i][0])/(pr[i+1][0]-pr[i][0]);return[1,2].map(k=>pr[i][k]+(pr[i+1][k]-pr[i][k])*t)};
    const zij=(s,x,h,o=0)=>{const w=at(h)[0]+o,c=[1,0,-1,0][s],d=[0,1,0,-1][s];return[x*c-w*d,x*d+w*c,h]};                          // punt op het schuine buitenvlak van kant s
    const H=[0,11,22,33,45,57,67,77,87,96,105.5,115,125,135,145,156,168,181];
    for(const sx of[-1,1])for(const sy of[-1,1]){                // vier poten: vier zware hoekstijlen met kruisverband ertussen, tot 181 m los van elkaar
      for(let i=0;i<H.length-1;i++){const h0=H[i],h1=H[i+1],[w0,l0]=at(h0),[w1,l1]=at(h1),P=(w,l,h,a,c)=>[sx*(w-a*l),sy*(w-c*l),h],K=[[0,0],[1,0],[1,1],[0,1]],r=h0<57?1.15:h0<115?.95:.8,U=h0<57?2:1;
        K.forEach((k,j)=>{const m=K[(j+1)%4];b.pen(ir);b.bar(P(w0,l0,h0,...k),P(w1,l1,h1,...k),r);b.pen(j%2?dk:ir,MAT.lat);b.quad(P(w0,l0,h0,...k),P(w0,l0,h0,...m),P(w1,l1,h1,...m),P(w1,l1,h1,...k),U,1);
          if(i&&i<11){b.pen(li);b.bar(P(w0,l0,h0,...k),P(w0,l0,h0,...m),.5)}})}
      for(const a of[0,1])for(const c of[0,1]){const x=sx*(61.8-a*23.6),y=sy*(61.8-c*23.6);b.pen(st);b.box(x-3.6,y-3.6,-37,x+3.6,y+3.6,1.2,'#a39c90');b.taper(x-sx*.6,y-sy*.6,3,3,1.9,1.9,1.2,3.6)}} // gemetselde voeten, vier per poot
    for(let s=0;s<4;s++){const n=22,cz=2.5,A=(a,r,o=.9)=>zij(s,-Math.cos(a)*r,cz+Math.sin(a)*r,o);                                 // sierbogen: open band van 4,5 m met dikke randen
      for(let i=0;i<n;i++){const a=.04+i/n*3.06,e=.04+(i+1)/n*3.06;b.pen(li,MAT.lat);b.quad(A(a,37),A(e,37),A(e,41.5),A(a,41.5),1,1);b.pen(ir);b.bar(A(a,36.8),A(e,36.8),.75);b.bar(A(a,41.6),A(e,41.6),.7);
        if(i>5&&i<16&&i%2){const x=-Math.cos(a)*41.5,h=cz+Math.sin(a)*41.5;b.pen(li);b.bar(zij(s,x,h,.6),zij(s,x,47.5,.6),.45)}}
      for(const[h0,h1,n]of[[47,55,12],[108.5,114,8]]){const w=at(h0)[0],q=at(h1)[0];b.pen(ir,MAT.lat);b.quad(zij(s,-w,h0,.7),zij(s,w,h0,.7),zij(s,q,h1,.7),zij(s,-q,h1,.7),n,1);b.pen(dk);b.bar(zij(s,-w,h0,.6),zij(s,w,h0,.6),1);b.bar(zij(s,-q,h1,.6),zij(s,q,h1,.6),1)} // hoge vakwerkligger onder elke verdieping
      for(let i=11;i<H.length-1;i+=1){const h=H[i],h1=H[i+1],[w,l]=at(h),[w1,l1]=at(h1);b.pen(li);b.bar(zij(s,-(w-l),h,-.3),zij(s,w-l,h,-.3),.45);if(i>12){b.pen(ir);b.bar(zij(s,-(w-l),h,-.3),zij(s,w1-l1,h1,-.3),.4);b.bar(zij(s,w-l,h,-.3),zij(s,-(w1-l1),h1,-.3),.4)}}
      const S=[181,191,201,212,223,234,245,256,266,276];for(let i=0;i<9;i++){const h=S[i],e=S[i+1],w=at(h)[0],q=at(e)[0];b.pen(s%2?dk:ir,MAT.lat);b.quad(zij(s,-w,h),zij(s,w,h),zij(s,q,e),zij(s,-q,e),h<212?2:1,1);b.pen(ir);b.bar(zij(s,w,h),zij(s,q,e),.8);b.pen(li);b.bar(zij(s,-w,h),zij(s,w,h),.45)}}
    const vloer=(h,w,g,t)=>{for(let s=0;s<4;s++){const P=b.face(s*R,w);b.pen(dk);b.fbox(P,-w,w,0,w-g,h-t,h);b.wall(P,-w,w,h-t,h-t,0);b.quad(P(-w,0,h-t),P(w,0,h-t),P(g,w-g,h-t),P(-g,w-g,h-t));   // ring met een gat in het midden, balustrade en consoles
        b.pen(li);b.fbox(P,-w-.4,w+.4,-.5,.3,h-t*.45,h+.35);b.fbox(P,-w,w,-.2,.3,h+1.6,h+2.3);const n=Math.round(w*.62);for(let i=0;i<=n;i++){const u=-w+i*2*w/n;b.wall(P,u-.35,u+.35,h,h+1.8,-.1);b.pen(ir);b.quad(P(u-.4,1.8,h-t-2.6),P(u+.4,1.8,h-t-2.6),P(u+.4,0,h-t),P(u-.4,0,h-t));b.pen(li)}}};
    vloer(57,37.2,14,1.8);vloer(115.7,21,5,1.6);
    for(let s=0;s<4;s++){const P=b.face(s*R,31);b.pen('#5d4a42');b.fbox(P,-17,17,0,8,57,61.4);b.pen('#4a4a50',MAT.glass);b.wall(P,-16,16,57.8,60.6,-.15);b.pen(li);for(let i=0;i<9;i++)b.wall(P,-16.3+i*4,-15.7+i*4,57.6,61,-.25);b.pen(dk);b.fbox(P,-18,18,-.9,8.6,61.4,62.1)} // paviljoens op de eerste verdieping
    b.pen('#5d4a42');b.box(-13,-13,115.7,13,13,119.6);b.pen(dk);b.box(-15,-15,119.6,15,15,120.5);b.pen('#e0a860',MAT.glow);for(let s=0;s<4;s++){const P=b.face(s*R,13.1);for(const u of[-9,-3,3,9])b.wall(P,u-1,u+1,117,118.6)}
    b.pen(dk);b.box(-1.5,-1.5,120,1.5,1.5,276);                  // liftschacht
    b.taper(0,0,5,5,8.4,8.4,270,275);b.box(-8.6,-8.6,275,8.6,8.6,276.2);b.pen(ir);b.box(-7.6,-7.6,276.2,7.6,7.6,280);b.pen(li);b.box(-8.4,-8.4,280,8.4,8.4,280.9);b.pen('#e0a860',MAT.glow);for(let s=0;s<4;s++)b.wall(b.face(s*R,7.7),-5.5,5.5,277.6,278.9); // derde verdieping
    b.pen(ir,MAT.lat);for(let s=0;s<4;s++)b.wall(b.face(s*R,6.4),-6.4,6.4,280.9,285);b.pen(ir);b.box(-4,-4,280.9,4,4,286);b.cyl(0,0,286,291,4.6,3.6,8);b.pen(li);b.ball(0,0,291,3.6,8,3,1,0);b.pen(dk);b.cyl(0,0,294,300,1.9,1.5,8);b.cyl(0,0,300,300.8,2.6,2.6,8);b.cyl(0,0,300.8,316,1.2,.9,6);b.pen('#8d8178');b.cyl(0,0,316,330,.8,.5,6); // campanile en antenne
    b.at(null);b.beacon=[0,0,331*M];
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
  Rome(b){ // Colosseum op schaal: 189 x 156 m, buitenmuur 48,5 m, arena 83 x 48 m; 1 m = .0582 eenheid, 56 vakken in plaats van 80. De buitenring staat alleen nog aan de noordkant, tussen de schuine steunberen van Valadier (west) en Stern (oost)
    const M=.0582,N=56,A=94.5*M,B=78*M,L=3.14159*(A+B)/N,g=.24,D=.17,Z=[0,12.9,24.7,36.4,48.5].map(h=>g+h*M),W0=31,W1=53; // Z = verdiepingen, W0..W1 = vakken met de volle hoogte
    const tr='#8f8a84',tl='#a5a099',ts='#77716a',br='#7b6b60',dk='#3f3737',aa='#6b645d';b.turn(.35);
    const rv=(i,j=0)=>{const x=Math.sin((i%N+N)%N*12.9898+j*78.233+.5)*43758.5453;return x-Math.floor(x)},kl=(h,i,j,a=.09)=>'#'+[1,3,5].map(k=>Math.min(255,Math.round(parseInt(h.slice(k,k+2),16)*(1+(rv(i,j)-.5)*2*a))).toString(16).padStart(2,'0')).join(''); // verweerde steen: elk vak net iets anders
    const el=o=>(u,e,z)=>{const t=u/(N*L)*6.28319;return[Math.cos(t)*(A-o-e),Math.sin(t)*(B-o-e),z]},P=el(0),Q=el(.46);
    const vl=(F,i,e0,z0,e1,z1,e2=e0,e3=e1)=>b.quad(F(i*L,e0,z0),F(i*L+L,e2,z0),F(i*L+L,e3,z1),F(i*L,e1,z1)),rad=(F,u,e0,e1,z0,z1)=>b.quad(F(u,e0,z0),F(u,e1,z0),F(u,e1,z1),F(u,e0,z1)); // schuin vlak over een vak; dwarsvlak
    const zl=(F,u,w,e,z,t)=>{b.wall(F,u-w,u+w,z,t,e);rad(F,u-w,e,0,z,t);rad(F,u+w,e,0,z,t)};           // halfzuil: drie vlakken
    const lijst=(F,i,z,h,d)=>{b.pen(kl(tl,i,z));vl(F,i,-.07,z,-.07,z+h);vl(F,i,-.07,z+h,d,z+h);vl(F,i,-.07,z,0,z)};
    for(let i=0;i<N;i++){const u=i*L,m=u+L/2,vol=i>=W0&&i<W1,noord=i>=W0-1&&i<W1+1;
      b.pen(kl(ts,i,1));vl(P,i,-.3,-1.5,-.3,g*.5);vl(P,i,-.3,g*.5,-.17,g*.5);vl(P,i,-.17,g*.5,-.17,g);b.pen(kl('#8a857d',i,2));vl(P,i,-.17,g,.9,g); // twee treden
      const h=vol?3:i>=W0-3&&i<W0?i-W0+4:0;                       // bogen van de buitenring; de westelijke steunbeer loopt per vak een verdieping af
      for(let k=0;k<h;k++){b.pen(kl(vol?tr:'#86766a',i,k+3));b.arch(P,u,u+L,Z[k],Z[k+1],m,.175,Z[k]+(k?.06:0),Z[k]+(k?.4:.43),D,{n:4});
        lijst(P,i,Z[k+1]-.09,.09,0);b.pen(kl(tl,i,k+8));zl(P,u,.05,-.05,Z[k],Z[k+1]-.09)}
      if(vol){const z=Z[3],t=Z[4]-(rv(i,20)>.75?.05:0);b.pen(kl(tr,i,9));b.wall(P,u,u+L,z,t);b.wall(P,u,u+L,z-.1,t,D);lijst(P,i,t-.09,.09,D);b.pen(kl(tl,i,12));zl(P,u,.04,-.04,z,t-.09); // attiek met om het andere vak een venster
        b.pen(dk);if(i%2)b.wall(P,m-.07,m+.07,z+.2,z+.36,-.006);b.pen(ts);for(const q of[.3,.7])b.wall(P,u+q*L-.03,u+q*L+.03,z+.44,z+.49,-.05)}
      if(i>=W0-3&&i<W0){const z=Z[h],t=Z[h+1];b.pen(kl(br,i,3));for(const e of[0,D])b.tri(P(u,e,z),P(u+L,e,z),P(u+L,e,t));b.pen(tl);b.quad(P(u,0,z),P(u+L,0,t),P(u+L,D,t),P(u,D,z));if(h===1)rad(P,u,0,D,g,z)}
      if(i>=W1&&i<W1+2){const s=q=>Z[4]-(q-W1)*(Z[4]-Z[0]-.45)/2,z=s(i),t=s(i+1);b.pen(kl(br,i,4,.05));for(const e of[-.04,D])b.quad(P(u,e,g),P(u+L,e,g),P(u+L,e,t),P(u,e,z));b.pen(tl);b.quad(P(u,-.04,z),P(u+L,-.04,t),P(u+L,D,t),P(u,D,z));if(i>W1)rad(P,u+L,-.04,D,g,t)}
      const top=j=>{j=(j+N)%N;return j>=W0-1&&j<W1+1?Z[3]-.08-(rv(j>>1,30)>.7?.12:0):Z[2]+[.0,.05,.2,.28][Math.floor(rv(j>>1,31)*4)]},zt=top(i),zn=top(i+1); // tweede ring: zuidkant twee verdiepingen met brokstukken erboven
      if(!vol)for(let k=0;k<2;k++){b.pen(kl(k?'#86796d':tr,i,k+13));b.arch(Q,u,u+L,Z[k],Z[k+1],m,.165,Z[k]+(k?.06:0),Z[k]+.42,.2,{bk:k?dk:'#4a403d',n:4});lijst(Q,i,Z[k+1]-.07,.07,0);b.pen(kl(tl,i,k+15));b.wall(Q,u-.045,u+.045,Z[k],Z[k+1]-.07,-.03)}
      else{b.pen('#4d433f');b.wall(Q,u,u+L,g,Z[3]-.08);b.pen(kl(ts,i,16));vl(P,i,D,Z[3]-.1,.46,Z[3]-.08)}
      b.pen(kl(noord?ts:br,i,17));if(!vol&&zt>Z[2])b.wall(Q,u,u+L,Z[2],zt);b.pen(kl('#8b857d',i,18));const zq=zt-(rv(i,33)>.5?.16:.07);vl(Q,i,0,zt,.2,zt);vl(Q,i,.2,zt,.2,zq);b.pen(kl(ts,i,34));vl(Q,i,.2,zq,.5,zq);if(zt!==zn){b.pen(kl(br,i,19));rad(Q,u+L,0,.5,Math.min(zt,zn),Math.max(zt,zn))}
      const s=noord?.64:.47,H=o=>g+.5+(3-o)*s,F=el(0),gaaf=rv(i>>1,40)>.62||i<3||i>53,lo=gaaf?0:.26;                       // tribunes: 37 graden; meestal zijn alleen de straalmuren van de gewelven over
      b.pen(kl(br,i,21));vl(F,i,.96,H(1)-lo,.96,zq);b.pen(dk);b.wall(F,m-.1,m+.1,H(1)-lo,Math.min(zq-.04,H(1)-lo+.24),.965);
      b.pen(kl(gaaf?'#96918a':'#574e49',i,22));if(gaaf)for(let k=0;k<3;k++){const o=.96+k*.38,q=H(o+.19);vl(F,i,o,q,o+.38,q);b.pen(kl(k%2?ts:'#96918a',i,k+23));vl(F,i,o+.38,q-.38*s,o+.38,q)}else vl(F,i,.96,H(.96)-lo,2.1,H(2.1)-lo);
      if(!gaaf){b.pen(kl('#82756b',i,26));for(const q of[0,.07])b.quad(F(u+q,.96,H(1)-.3),F(u+q,2.1,H(2.1)-.3),F(u+q,2.1,H(2.1)),F(u+q,.96,H(.96)));b.quad(F(u,.96,H(.96)),F(u+.07,.96,H(.96)),F(u+.07,2.1,H(2.1)),F(u,2.1,H(2.1)))}
      const wit=i<2||i>53;b.pen(kl(ts,i,27));vl(F,i,2.1,H(2.1)-.3,2.1,H(2.28));vl(F,i,2.1,H(2.28),2.28,H(2.28));                                  // omgang, daaronder het onderste vak met een stukje herstelde marmeren banken
      for(let k=0;k<3;k++){const o=2.28+k*.24,z=H(o+.12);b.pen(kl(wit?'#bdbab4':k%2?'#8d8073':'#96918a',i,k+28,.06));vl(F,i,o,z,o+.24,z);b.pen(kl(wit?'#a59e94':aa,i,k+32));vl(F,i,o+.24,k<2?z-.24*s:g,o+.24,z)}
      b.pen('#3b3434');b.tri([0,0,g+.03],F(u,3,g+.03),F(u+L,3,g+.03));if(i%2===0&&i>4&&i<52){b.pen(kl(aa,i,35));b.fbox(F,u,u+2*L,3.2,3.27,g,g+.32)}}
    for(const y of[-.98,-.74,-.5,-.12,.12,.5,.74,.98]){const x=2.25*Math.sqrt(1-y*y/1.7);for(const[q0,q1]of[[-x,-1.05],[-.93,.1],[.22,1.5]]){b.pen(kl('#8b837b',q0*9|0,y*9));b.box(q0,y-.03,g,q1,y+.03,g+(rv(q1*7|0,y*7)>.75?.13:.21))}} // gangen onder de arena
    b.pen('#a39a8b');b.slab([[1.5,-1.2],[2,-.86],[2.3,-.5],[2.42,0],[2.3,.5],[2,.86],[1.5,1.2]],g+.3,g+.36);  // stuk nieuwe arenavloer
  },
  Londen(b){ // Tower Bridge op schaal, in meters (1 m = .072 eenheid): torens 65 m boven het wegdek, 61 m vrije doorvaart, pijlers van 21 bij 56 m, loopbruggen 42 m boven het water; alleen de zijoverspanningen (echt 82 m) zijn ingekort
    const M=.072,ca=Math.cos(.785)*M,sa=Math.sin(.785)*M,R=1.5708,ST=['#87888a','#7d7e82','#8f9091'],gr='#7a7b7c',tr='#b9bab8',dk='#3d3a42',rf='#535a62',bl='#3d87ad',wi='#ccd8da',W=9.5;b.at(p=>[p[0]*ca-p[1]*sa,p[0]*sa+p[1]*ca,p[2]*M]);
    const no=i=>{const x=Math.sin(i*12.9898)*43758.5453;return x-Math.floor(x)},N=12,wa=['#4f86a0','#5a93ab','#47798f'],ki=['#6f6857','#66684a','#787060'];           // de Theems: slingerend stuk rivier onder de bogen door, met een kiezeloever; smaller naar de uiteinden
    const oe=(i,k,d=0)=>{const y=-51+i*8.5,q=Math.abs(y)/51,w=i&&i<N?(57-22*Math.pow(q,2.4))*(.94+no(i+k*9+30)*.13):20;return[13*Math.sin(y/30)*q+k*(w+d*(3.5+no(i+k*7)*4)),y*(1+d*.03),0]},op=(p,z)=>[p[0],p[1],z];
    for(let i=0;i<N;i++){for(let j=0;j<4;j++){const L=k=>{const a=oe(k,-1),c=oe(k,1),f=j/4,g=(j+1)/4;return[[a[0]+(c[0]-a[0])*f,a[1],.8],[a[0]+(c[0]-a[0])*g,a[1],.8]]},u=L(i),v=L(i+1);b.pen(wa[no(i*5+j*3)*3|0],MAT.glass);b.quad(u[0],u[1],v[1],v[0])}
      for(const k of[-1,1]){const p=oe(i,k),q=oe(i+1,k),P=oe(i,k,1),Q=oe(i+1,k,1);b.pen(ki[(i+k+3)%3]);b.quad(op(p,.7),op(q,.7),op(Q,1.7),op(P,1.7));b.pen('#50583a');b.quad(op(P,1.7),op(Q,1.7),op(oe(i+1,k,2.2),-21),op(oe(i,k,2.2),-21))}}
    for(const i of[0,N]){const p=oe(i,-1,1),q=oe(i,1,1);b.pen('#50583a');b.quad(op(p,1.7),op(q,1.7),op(oe(i,1,2.2),-21),op(oe(i,-1,2.2),-21))}
    const raam=(P,c,z,h,k,w=.62)=>{const B=k*(w+.33)+.35;b.pen(tr);b.fbox(P,c-B,c+B,-.35,.1,z-.5,z+h+.5);b.pen(dk);for(let i=0;i<k;i++){const u=c+(i-(k-1)/2)*2*(w+.33);b.wall(P,u-w,u+w,z,z+h,-.42)}b.pen(tr);if(h>3)b.fbox(P,c-B,c+B,-.55,0,z+h*.52,z+h*.52+.4)}; // venstergroep in lichte Portland-steen
    for(const s of[-1,1]){const X=s*41,hx=6.9,hy=8.1;
      const pij=(k,a)=>[[X-10.6*k,-17],[X-6.5*k,-24.5*a],[X,-28*a],[X+6.5*k,-24.5*a],[X+10.6*k,-17],[X+10.6*k,17],[X+6.5*k,24.5*a],[X,28*a],[X-6.5*k,24.5*a],[X-10.6*k,17]];
      b.pen('#56564a');b.slab(pij(1.06,1.03),-21,2.6,.985);['#75736f','#7e7c78','#706e6a'].forEach((c,i)=>{b.pen(c);b.slab(pij(1.02-i*.01,1.01-i*.005),2.6+i*2.1,4.7+i*2.1,.995)});b.pen('#929290');b.slab(pij(1.05,1.03),8.9,W+.5,1,'#8b8780');   // pijler: vloedlijn, lagen graniet, dekrand
      for(const y of[-1,1]){b.pen(ST[1]);b.box(X-3.5,y*15-2.5,W,X+3.5,y*15+2.5,W+4);b.pen(rf);b.taper(X,y*15,4,3,1.2,.6,W+4,W+6)}
      [[0,hx,hy],[R,hy,hx],[2*R,hx,hy],[3*R,hy,hx]].forEach(([a,r,w],i)=>{const P=b.face(a,r,X,0),weg=i%2===0,V=[[25,33.6],[33.6,42.4],[42.4,51.5]];
        b.pen(ST[0]);if(weg){b.arch(P,-w,w,W,25,0,4.7,W,W+5.5,r,{n:8});b.pen(tr);for(let k=0;k<8;k++){const q=(k,g)=>P(-Math.cos(k*.3927)*g,-.3,W+5.5+Math.sin(k*.3927)*g);b.quad(q(k,4.7),q(k+1,4.7),q(k+1,5.7),q(k,5.7))}raam(P,0,21.6,2.2,4,.5)} // poort over de rijweg
        else{b.wall(P,-w,w,W,25);raam(P,0,12.2,3.2,3);raam(P,0,18.6,4,3)}
        V.forEach(([z0,z1],j)=>{b.pen(ST[(j+i)%3]);b.wall(P,-w,w,z0,z1);b.pen(ST[(j+i+1)%3]);b.wall(P,-w,w,z0+.8,z0+2.4,-.08);
          if(weg){raam(P,0,z0+2.6,j===1?5:4.2,3,.7);if(j<2)for(const u of[-1,1])raam(P,u*4.6,z0+3,3,1,.55)}else raam(P,0,z0+2.6,4,j===2?2:3)});
        b.pen(tr);for(const z of[25,33.6,42.4,51.2])b.fbox(P,-w,w,-.6,.2,z-.45,z+.45);b.pen(ST[1]);b.wall(P,-w,w,51.5,55.5);b.pen(tr);for(let k=0;k<5;k++){const u=(k-2)*w*.32;b.fbox(P,u-.6,u+.6,-.2,.5,55.5,56.7)}
        const g=weg?3.7:3.2,zt=weg?63.5:62.5;b.pen(ST[2]);b.fbox(P,-g,g,-.7,3,50.5,57.5);b.tri(P(-g,-.7,57.5),P(g,-.7,57.5),P(0,-.7,zt));b.pen(rf);for(const u of[-1,1])b.quad(P(u*(g+.4),-1,57),P(0,-1,zt+.4),P(0,r*.8,zt+.4),P(u*(g+.4),r*.6,57));b.pen(tr);b.bar(P(-g,-.8,57.6),P(0,-.8,zt+.2),.4);b.bar(P(g,-.8,57.6),P(0,-.8,zt+.2),.4);raam(b.face(a,r+.7,X,0),0,52.8,4,weg?3:2)}); // topgevel
      b.pen(rf);b.taper(X,0,hx-.5,hy-.5,2.2,3.3,55.5,71);b.pen('#7b8288');b.box(X-2.5,-3.6,71,X+2.5,3.6,71.6);b.pen('#a88338',MAT.metal);for(const y of[-2.2,0,2.2])b.taper(X,y,.6,.6,.1,.1,71.6,y?73.6:76.5); // steil leien dak met vergulde kroon
      for(const x of[-1,1])for(const y of[-1,1]){const x0=X+x*hx,y0=y*hy;b.pen(ST[(x+y+2)/2%3]);b.cyl(x0,y0,W,58,2.05,1.95,8);b.pen(tr);for(const z of[25,33.6,42.4,51.2])b.cyl(x0,y0,z-.45,z+.45,2.45,2.45,8);b.cyl(x0,y0,58,59.2,2.2,2.6,8);b.pen('#85888c');b.cyl(x0,y0,59.2,68.6,2.1,.35,8);b.pen(tr);b.ball(x0,y0,69,.75,6,4);
        b.pen(dk);for(let k=0;k<8;k+=2){const P=b.face(k*.7854+.3927,1.93,x0,y0);b.wall(P,-.45,.45,53,56.6,-.06)}} // achtkante hoektorens
      const L=(x0,x1,...r)=>b.box(Math.min(s*x0,s*x1),r[0],r[1],Math.max(s*x0,s*x1),r[2],r[3],r[4]);
      b.pen('#6a6d72');L(30,86,-8.6,8,8.6,W,'#58585e');b.pen('#8d8a88');for(const y of[-1,1])L(34,80,y*6.6-1.6,W,y*6.6+1.6,W+.35);                                    // zijbrug met stoepen
      for(const y of[-1,1])for(const[x0,x1]of[[51.5,77]]){b.pen(bl);L(x0,x1,y*9-.35,7.2,y*9+.35,W+.2);b.pen(wi,MAT.lat);b.quad([s*x0,y*9.4,W+.2],[s*x1,y*9.4,W+.2],[s*x1,y*9.4,W+1.8],[s*x0,y*9.4,W+1.8],14,1);b.pen(bl);L(x0,x1,y*9-.45,W+1.7,y*9+.45,W+2.3)}
      const kl=t=>s*(48.5+t*25.5),kz=t=>12.5+27.5*Math.pow(1-t,1.75),kd=t=>.9+4.6*Math.sin(Math.pow(t,.8)*3.1416);                                                       // hangkettingen: sikkelvormig vakwerk, blauwe randen en witte kruisen
      const kett=(y,p,q,u,v,c)=>{b.pen(bl);b.bar(p,q,.62);b.bar(u,v,.62);b.pen(wi,MAT.lat);b.quad(p,q,v,u,c,1);b.pen(wi);b.bar(p,u,.3)};
      for(const y of[-8.9,8.9]){const n=10;for(let i=0;i<n;i++){const t=i/n,e=(i+1)/n;kett(y,[kl(t),y,kz(t)],[kl(e),y,kz(e)],[kl(t),y,kz(t)+kd(t)],[kl(e),y,kz(e)+kd(e)],1);if(i>1){b.pen(wi);b.bar([kl(t),y,W],[kl(t),y,kz(t)],.36)}}
        for(let i=0;i<3;i++){const f=k=>[s*(74+k*2.7),y,12.5+k*2.2],g=k=>[s*(74+k*2.7),y,13.4+k*2.2+(k%3?1.2:0)];kett(y,f(i),f(i+1),g(i),g(i+1),1)}b.pen(bl,MAT.metal);b.ball(s*74,y,12.9,1.3,8,4)}
      b.pen(gr);L(75,87,-12,-21,12,W,'#8b8780');b.pen(ST[1]);const Z=s*80.5;                                                                                           // landhoofd met poortgebouw
      for(const a of[0,2*R]){const P=b.face(a,3.4,Z,0);b.pen(ST[1]);b.arch(P,-8.6,8.6,W,23,0,4.6,W,W+5,3.4,{n:8});b.pen(tr);b.fbox(P,-8.8,8.8,-.4,.3,22.6,23.5);raam(P,0,19.4,2,4,.5);for(const u of[-1,1])raam(P,u*6.4,13,3,1)}
      for(const y of[-1,1]){const P=b.face(y*R,8.6,Z,0);b.pen(ST[0]);b.wall(P,-3.4,3.4,W,23);raam(P,0,13,4,2)}
      b.pen(rf);b.taper(Z,0,3.4,8.6,.5,5.5,23,28);for(const x of[-1,1])for(const y of[-1,1]){b.pen(ST[2]);b.cyl(Z+x*3.3,y*8.5,W,25,1.35,1.3,8);b.pen(tr);b.cyl(Z+x*3.3,y*8.5,24.4,25.2,1.7,1.7,8);b.pen('#85888c');b.cyl(Z+x*3.3,y*8.5,25.2,29.6,1.4,.1,8)}
      const on=t=>8-5*Math.pow(1-t,1.8),wg=t=>W+.7*Math.sin(t*1.5708),bx=t=>s*(31-t*31);                                                                              // dichte brugklappen: ligger loopt gebogen dunner naar het midden
      for(let i=0;i<6;i++){const t=i/6,e=(i+1)/6;b.pen('#58585e');b.quad([bx(t),-7.5,wg(t)],[bx(e),-7.5,wg(e)],[bx(e),7.5,wg(e)],[bx(t),7.5,wg(t)]);b.pen('#5c7686');b.quad([bx(t),-7,wg(t)-1.2],[bx(e),-7,wg(e)-1.2],[bx(e),7,wg(e)-1.2],[bx(t),7,wg(t)-1.2]);
        for(const y of[-7.5,7.5]){b.pen(bl);b.quad([bx(t),y,wg(t)-1],[bx(e),y,wg(e)-1],[bx(e),y,wg(e)+.4],[bx(t),y,wg(t)+.4]);b.bar([bx(t),y,on(t)],[bx(e),y,on(e)],.5);b.bar([bx(t),y,wg(t)+1.6],[bx(e),y,wg(e)+1.6],.4);b.pen(wi,MAT.lat);b.quad([bx(t),y,on(t)],[bx(e),y,on(e)],[bx(e),y,wg(e)-.9],[bx(t),y,wg(t)-.9],1,1);b.quad([bx(t),y,wg(t)+.4],[bx(e),y,wg(e)+.4],[bx(e),y,wg(e)+1.6],[bx(t),y,wg(t)+1.6],3,1)}}}
    for(const y of[-5.4,5.4]){b.pen('#6f8791');b.box(-34.2,y-1.5,42.6,34.2,y+1.5,47.2,'#8f999d');                                                                           // twee loopbruggen, wit vakwerk tussen blauwe randen
      for(const e of[-1.8,1.8]){b.pen(wi,MAT.lat);b.quad([-34.2,y+e,42.4],[34.2,y+e,42.4],[34.2,y+e,44.6],[-34.2,y+e,44.6],22,1);b.quad([-34.2,y+e,45.4],[34.2,y+e,45.4],[34.2,y+e,47.8],[-34.2,y+e,47.8],22,1);b.pen(bl);for(const[z,h]of[[42,.7],[44.6,.8],[47.6,.6]])b.box(-34.2,y+e-.35,z,34.2,y+e+.35,z+h)}
      b.pen(tr);b.box(-1.8,y-2.3,44.8,1.8,y+2.3,49.6);b.pen('#a88338',MAT.metal);b.taper(0,y,.8,.8,.1,.1,49.6,51.4)}
    b.at(null);
  },
  Brussel(b){ // Atomium op schaal: 102 m hoog, negen bollen van 18 m, twintig buizen van 3,3 m, 29 m van bol tot bol, paviljoen 26 m; 1 m = .086 eenheid
    const M=.086,zb=11.6*M,D=81.4*M,r=9*M,ho=D*Math.SQRT2/3,V=[[0,0,zb],[0,0,zb+D/2],[0,0,zb+D]];b.turn(.35);for(let i=0;i<6;i++){const a=i*1.0472;V.push([Math.cos(a)*ho,Math.sin(a)*ho,zb+D*(i%2?2:1)/3])} // 3,5,7 laag; 4,6,8 hoog
    const st=['#8ca1a7','#84999f','#95a9ae','#889da4'],on=['#66706c','#5d6765','#6f7974','#626c6a'],nd='#6d8087',bu='#959d9d',E=[];for(let i=0;i<6;i++){E.push([3+i,3+(i+1)%6]);E.push([i%2?2:0,3+i]);E.push([1,3+i])}E.push([0,1],[1,2]);
    for(const[p,q]of E){const A=V[p],C=V[q],l=Math.hypot(A[0]-C[0],A[1]-C[1],A[2]-C[2]),at=t=>A.map((x,i)=>x+(C[i]-x)*t);b.pen(bu);b.bar(A,C,1.65*M,8);b.pen('#7c8482');for(const t of[r/l,1-r/l]){const s=t<.5?1:-1;b.bar(at(t-s*.03),at(t+s*.02),1.65*M+.045,6)}} // kraag waar de buis de bol in gaat
    const S=Math.SQRT1_2,kr=[[[1,0,0],[0,1,0]],[[1,0,0],[0,0,1]],[[0,1,0],[0,0,1]],[[S,S,0],[0,0,1]],[[S,-S,0],[0,0,1]],[[1,0,0],[0,S,S]],[[1,0,0],[0,S,-S]],[[0,1,0],[S,0,S]],[[0,1,0],[S,0,-S]]]; // negen grootcirkels verdelen elke bol in 48 driehoekige velden
    const pr=[...Array(13)].map((_,j)=>[Math.cos((j/12-.5)*3.14159)*r,Math.sin((j/12-.5)*3.14159)*r]);
    V.forEach((p,w)=>{b.pen(st[0],MAT.metal);
      b.lathe(p[0],p[1],pr.map(([q,z])=>[Math.max(0,q),z+p[2]]),24,(i,j)=>{const a=(i+.5)*.2618,e=((j+.5)/12-.5)*3.14159,x=Math.abs(Math.cos(a)*Math.cos(e)),y=Math.abs(Math.sin(a)*Math.cos(e)),z=Math.abs(Math.sin(e));return(e<-.3?on:st)[((x>y)+(y>z)*2+(x>z)+(i/6|0)+(j>5?1:0)+w)%4]});
      b.pen(nd,MAT.metal);for(const[f,g]of kr){const n=[f[1]*g[2]-f[2]*g[1],f[2]*g[0]-f[0]*g[2],f[0]*g[1]-f[1]*g[0]],Q=(k,s)=>{const a=k*.3927;return[0,1,2].map(i=>p[i]+(f[i]*Math.cos(a)+g[i]*Math.sin(a))*r*1.02+n[i]*s)};
        for(let k=0;k<16;k++){const a=(k+.5)*.3927;b.quad(Q(k,-.013),Q(k+1,-.013),Q(k+1,.013),Q(k,.013),1,1,f.map((x,i)=>x*Math.cos(a)+g[i]*Math.sin(a)))}}
      const rij=(e,m,h,k)=>{for(let i=0;i<m;i++){if(w!==2&&(i+w*5)%12>4)continue;b.pen((i*5+w*3)%7<k?'#e8c98c':'#2c3a48',(i*5+w*3)%7<k?MAT.glow:MAT.glass);const a=(i+.5)/m*6.28319,P=(u,z)=>{const s=e+z;return[p[0]+Math.cos(a+u)*Math.cos(s)*r*1.035,p[1]+Math.sin(a+u)*Math.cos(s)*r*1.035,p[2]+Math.sin(s)*r*1.035]},d=2.55/m;b.quad(P(-d,-h),P(d,-h),P(d,h),P(-d,h))}}; // vensters
      if(w===2)rij(.2,28,.1,2);else rij(w%2?.06:.16,24,.085,1)});
    for(const i of[3,5,7]){const p=V[i],a=(i-3)*1.0472,c=Math.cos(a),s=Math.sin(a),F=(o,u,z)=>[c*(ho+o)-s*u,s*(ho+o)+c*u,z]; // tweebenige steunen onder de drie lage bollen, met de noodtrap ertussen
      b.pen(bu);for(const u of[-1,1]){b.bar(F(.08,u*.2,p[2]-r*.85),F(.95,u*.5,-1.4),.1,4,.15);b.pen('#99938c');const q=F(.72,u*.41,0);b.cyl(q[0],q[1],-1.5,.12,.24,.2,8);b.pen(bu)}
      b.pen('#4b5a62');b.bar(F(.1,0,p[2]-r*.85),F(.85,0,-1.4),.1,4)}
    const zt=V[2][2]+r;b.pen('#8d9594',MAT.metal);b.bar([0,0,zt-.05],[0,0,zt+.55],.025);['#2b2724','#d9b13c','#b03a34'].forEach((c,i)=>{b.pen(c);b.box(i*.13+.02,-.012,zt+.27,i*.13+.15,.012,zt+.53)}); // Belgische vlag
    b.pen('#8f8983');b.cyl(0,0,-1.5,.06,2.05,2.0,20);b.pen('#a39d96');b.cyl(0,0,.06,.1,1.5,1.5,20);       // plein
    b.pen('#3d5262',MAT.glass);b.cyl(0,0,.1,.5,1.0,1.0,20,false);b.pen('#9fb0b5',MAT.metal);for(let i=0;i<12;i++){const a=i*.5236;b.bar([Math.cos(a)*1.03,Math.sin(a)*1.03,.1],[Math.cos(a)*1.03,Math.sin(a)*1.03,.5],.025)} // rond paviljoen onder de onderste bol
    b.pen('#94a8ae',MAT.metal);b.cyl(0,0,.5,.58,1.18,1.2,20);b.cyl(0,0,.58,.66,1.12,.6,20);
    const bm=(q,o)=>{const a=1.05+q*.55;return[Math.cos(a)*(1.75+o),Math.sin(a)*(1.75+o)]};for(let k=0;k<6;k++){const q=k/3-1,t=q+1/3,h=x=>.42+.16*x*x,W=.24;                    // ontvangstgebouw met boemerangdak
      b.pen('#3d5262',MAT.glass);for(const o of[-W+.06,W-.06])b.quad([...bm(q,o),.05],[...bm(t,o),.05],[...bm(t,o),h(t)],[...bm(q,o),h(q)]);b.pen('#a5b3b6',MAT.metal);b.quad([...bm(q,-W),h(q)],[...bm(t,-W),h(t)],[...bm(t,W),h(t)+.05],[...bm(q,W),h(q)+.05]);for(const o of[-W,W])b.quad([...bm(q,o),h(q)-.05],[...bm(t,o),h(t)-.05],[...bm(t,o),h(t)+.05],[...bm(q,o),h(q)+.05])}
  },
  Berlijn(b){ // Brandenburger Tor op schaal, in meters (1 m = .18 eenheid): 62,5 m breed met de zijvleugels (poort zelf 35 m), 11 m diep, zuilen 13,5 m, doorgangen 3,80 en in het midden 5,65 m, poort 20,3 m, met Quadriga 26 m
    const M=.18,ca=Math.cos(-.785)*M,sa=Math.sin(-.785)*M,st='#918b80',sh='#79736a',li='#a49e92',dd='#5f574e',vo='#645e57',q='#5a9480',qd='#3d6f60',lei='#50545c';let D=[0,0,0,1];
    b.at(p=>{const x=D[0]+p[0]*D[3],y=D[1]+p[1]*D[3];return[x*ca-y*sa,x*sa+y*ca,(D[2]+p[2]*D[3])*M]});
    b.pen('#857b6d');b.box(-18.2,-7,-8.3,18.2,7,.25,'#8f8678');b.box(-17.2,-6,.25,17.2,6,.55,'#968c7d');
    const zuil=(x,y,z,h,r,n)=>{const k=r*1.3,c=h*.055;b.pen(sh);b.cyl(x,y,z,z+c*.7,k,k*.95,10);b.lathe(x,y,[[r,z+c*.7],[r*.97,z+h*.45],[r*.83,z+h-c*1.7]],n,i=>i%2?li:vo);b.pen(li);b.cyl(x,y,z+h-c*1.7,z+h-c*.8,r*.85,r*1.2,10);b.box(x-k,y-k,z+h-c*.8,x+k,y+k,z+h)}; // Dorische zuil met cannelures, iets taps
    for(const x of[-15.4,-9.6,-3.8,3.8,9.6,15.4]){for(const y of[-4.35,4.35])zuil(x,y,.55,12.95,1,16);b.pen(st);b.box(x-.85,-3.3,.55,x+.85,3.3,13.5); // tussenmuren met reliëfs
      for(const s of[-1,1]){const P=b.face(s>0?0:3.14159,.85,x,0);b.pen(sh);b.wall(P,-2.4,2.4,1.4,5.6,-.04);b.pen(vo);b.wall(P,-1.8,1.8,6.6,8.5,-.05);for(let i=0;i<8;i++){const a=j=>P(Math.cos(j*.7854)*1,-.05,10.7+Math.sin(j*.7854)*1.2);b.tri(P(0,-.05,10.7),a(i),a(i+1))}}}
    b.pen(li);b.box(-16.4,-5.4,13.5,16.4,5.4,14.2,sh);b.pen(st);b.box(-16.55,-5.55,14.2,16.55,5.55,14.8);b.pen(sh);b.box(-16.2,-5.2,14.8,16.2,5.2,16.2);b.pen(li);b.box(-16.8,-5.8,16.2,16.8,5.8,16.5);b.box(-17.6,-6.5,16.5,17.6,6.5,17.1,'#a0968a'); // architraaf, fries, kroonlijst
    for(let a=0;a<4;a++){const w=a%2?16.2:5.2,P=b.face(a*1.5708,a%2?5.2:16.2),n=a%2?17:6;for(let i=0;i<n;i++){const u=-w+.55+i*(2*w-1.1)/(n-1);b.pen(li);b.fbox(P,u-.5,u+.5,-.28,0,14.8,16.2);b.pen(sh);b.wall(P,u-.1,u+.1,14.9,16,-.3);if(i<n-1){const m=u+(w-.55)/(n-1);b.pen(i%2?st:'#87807a');b.wall(P,m-.42,m+.3,15,15.9,-.05)}}} // triglieven en metopen
    b.pen(st);b.box(-15.8,-2.7,17.1,15.8,2.7,18.9);b.pen(li);b.box(-16.2,-3.1,18.9,16.2,3.1,19.4,'#7b7a78');for(let i=0;i<4;i++){b.pen(i%2?li:st);b.box(-12.8+i*1.5,-5+i*.55,17.1,12.8-i*1.5,5-i*.55,17.5+i*.42,i%2?st:li)} // attiek, trapsgewijs naar het midden
    b.pen(st);b.box(-4.9,-4.6,17.1,4.9,4.6,19.7);b.pen(li);b.box(-5.3,-5,17.1,5.3,5,17.5);b.box(-5.4,-5.1,19.7,5.4,5.1,20.3,'#7b7a78');for(const s of[-1,1]){b.pen(vo);b.box(-4,s*4.62-.06,17.8,4,s*4.62+.06,19.4);for(let i=0;i<11;i++){const x=-3.5+i*.7,h=.75+(i*7%5)*.1;b.pen(i%3?st:li);b.box(x-.2,s*4.75-.1,17.85,x+.2,s*4.75+.1,17.85+h+.3)}} // middenblok met het reliëf van de Vrede
    for(const s of[-1,1]){                                       // zijvleugels: smalle verbinding en een poorthuis dat naar de Pariser Platz uitsteekt, zuilen van 6,6 m
      const B=(x0,x1,y0,y1,z0,z1,t)=>b.box(Math.min(s*x0,s*x1),y0,z0,Math.max(s*x0,s*x1),y1,z1,t);
      b.pen('#857b6d');B(17,31.7,-5,13.2,-8.3,.45,'#8f8678');b.pen(st);B(17,21.5,-3.6,.6,.45,7.1);B(22.8,29.4,-3.2,10.4,.45,7.1);b.pen(dd);for(const y of[-.6,3,6.6])B(22.7,29.5,y-.7,y+.7,.45,5);B(24.9,27.3,10.4,10.5,.45,5);
      const Y=[-3.8,-.4,3,6.4,9.1,11.8];for(const y of Y){if(y>2)zuil(s*21.6,y,.45,6.65,.55,10);zuil(s*30.6,y,.45,6.65,.55,10)}for(const x of[24.6,27.6])for(const y of[-3.8,11.8])zuil(s*x,y,.45,6.65,.55,10);for(const y of[-3.8,2])for(const x of[18.4,21.6])zuil(s*x,y,.45,6.65,.55,10);
      for(const[x0,x1,y0,y1]of[[17,21,-4.4,2.6],[21,31.2,-4.4,12.4]]){b.pen(li);B(x0,x1,y0,y1,7.1,7.8,sh);b.pen(sh);B(x0,x1-.15,y0+.15,y1-.15,7.8,8.7);b.pen(li);B(x0-.4,x1+.05,y0-.6,y1+.6,8.7,9.3,'#7b7a78')}
      b.pen(li);for(let i=0;i<11;i++){const y=-3.9+i*1.58;for(const x of[20.95,31.15])B(x-.1,x+.1,y-.33,y+.33,7.8,8.7)}for(let i=0;i<7;i++){const x=21.5+i*1.52;for(const y of[-4.4,12.4])B(x-.33,x+.33,y-.1,y+.1,7.8,8.7)}
      b.pen(lei);b.taper(s*26.1,4,4.9,8.1,.7,4,9.3,11.3,'#60646c');B(17.2,21.4,-3.6,1.8,9.3,9.8)}
    D=[0,-.7,20.3,3.25];                                          // Quadriga van patinakoper: 7,5 m breed, bijna 6 m hoog; vier paarden naast elkaar, kijkend naar +y
    b.pen(qd);b.box(-1.15,-.66,0,1.15,1.0,.06);
    for(let i=0;i<4;i++){const x=(i-1.5)*.6,k=i%2*.06,o=(i-1.5)*.05;b.pen(i%2?q:qd);b.bar([x,-.04,.58],[x+o*.6,.52+k,.66],.17,6,.18);b.ball(x,-.02,.56,.165,6,4);b.bar([x+o*.6,.5+k,.68],[x+o,.74+k,1.04],.15,6,.09);b.bar([x+o,.7+k,1.06],[x+o*1.4,.93+k,.92],.085,5,.055);
      for(const e of[-.09,.09]){b.bar([x+e,-.06,.5],[x+e,-.12,.05],.06,4,.045);b.bar([x+e+o*.6,.5+k,.55],[x+e+o,.56+k+(e>0?.17:0),e>0?.36:.05],.055,4,.045)}b.bar([x+.09+o,.73+k,.36],[x+.09+o,.68+k,.14],.045);b.bar([x,-.16,.62],[x,-.27,.25],.05,4,.03)}
    b.pen(qd);for(const x of[-.44,.44])for(let i=0;i<10;i++){const P=(i,e)=>[x+e,-.4+Math.cos(i*.62832)*.26,.3+Math.sin(i*.62832)*.26];b.quad(P(i,-.04),P(i+1,-.04),P(i+1,.04),P(i,.04));for(const e of[-.04,.04])b.tri([x+e,-.4,.3],P(i,e),P(i+1,e))}
    b.pen(q);b.box(-.36,-.64,.26,.36,-.16,.42);b.box(-.36,-.24,.42,.36,-.15,.78);b.cyl(0,-.42,.42,.85,.2,.12,8);b.cyl(0,-.42,.85,1.12,.12,.14,8);b.ball(0,-.42,1.24,.1,8,5); // wagen en Victoria
    for(const s of[-1,1]){b.tri([s*.06,-.5,.78],[s*.5,-.62,1.36],[s*.08,-.5,1.12]);b.tri([s*.06,-.5,.78],[s*.5,-.62,1.36],[s*.34,-.58,.78])}
    b.pen(qd);b.bar([.2,-.28,.6],[.2,-.28,1.5],.035);b.bar([.05,-.4,1],[.2,-.28,1.02],.045);b.ball(.2,-.28,1.42,.13,8,4);b.pen(q);b.ball(.2,-.28,1.6,.07,6,4);for(const s of[-1,1])b.tri([.2,-.28,1.56],[.2+s*.24,-.28,1.78],[.2+s*.04,-.28,1.68]); // staf met krans en adelaar
    D=[0,0,0,1];b.at(null);
  },
  Athene(b){ // Akropolis: plateau 270 x 156 m, ruim 60 m boven de stad; 1 m = .033 eenheid. De tempels staan er 1,7 keer groter op (Parthenon 69,5 x 30,9 m, zuilen 10,4 m), anders lees je ze van ver niet
    const M=.033,K=.056,ax=4.45,ay=2.4,n=105,TP=2.42,ma='#a5a098',ms='#918b82',mw='#857b6e',R=1.5708;b.turn(.12);
    const no=(i,j)=>{const x=Math.sin(((i%n+n)%n+1)*12.9898+j*78.233)*43758.5453;return x-Math.floor(x)},kl=(h,i,j,a=.1)=>'#'+[1,3,5].map(k=>Math.min(255,Math.round(parseInt(h.slice(k,k+2),16)*(1+(no(i,j)-.5)*2*a))).toString(16).padStart(2,'0')).join('');
    const vt=[[135,8],[125,45],[90,62],[40,74],[-20,67],[-70,50],[-118,40],[-136,8],[-128,-30],[-95,-46],[-55,-50],[-15,-62],[35,-56],[85,-42],[122,-28]].map(p=>p.map(x=>x*M)); // hoekige rand van het plateau (m), met de klok mee vanuit het oosten
    const om=(t,o)=>{let q=(t/6.28319%1+1)%1*15;const i=Math.floor(q+1e-6)%15,f=Math.max(0,q-Math.floor(q+1e-6)),x=vt[i][0]+(vt[(i+1)%15][0]-vt[i][0])*f,y=vt[i][1]+(vt[(i+1)%15][1]-vt[i][1])*f,l=Math.hypot(x/ax/ax,y/ay/ay);return[x+x/ax/ax/l*o,y+y/ay/ay/l*o]};
    const Lg=[[-1.5,1.5],[-.1,1.36],[.25,1.14],[.6,.9],[.95,.66],[1.25,.42],[1.55,.24],[1.85,.1],[2.05,0]],J=Lg.length-1; // rots in lagen: hoogte, uitstek buiten het plateau
    const G=(i,j)=>{const[z,o]=Lg[j],t=i/n*6.28319,gl=(a,s)=>{const q=i%n/a,f=Math.floor(q),h=q-f,m=n/a,e=h*h*(3-2*h);return no(f%m,s)*(1-e)+no((f+1)%m,s)*e-.5},k=(gl(5,3)*.42+gl(3,4+(j>>1))*.3)*(j>1&&j<J?1:.25),w=(no(i,j+20)-.5)*(j<J?.17:.04),p=om(t,o+k+w);const h=z+(j>0&&j<J?(no(i,j+40)-.5)*.17:0);return[p[0],p[1],Math.abs(p[0]+2.2)<1.2&&p[1]>2.05?Math.min(h,-.05):h]}; // k = kloven die door alle lagen lopen
    const rk=['#5f6340','#636743','#6f6d4d','#7f7767','#8f887e','#99938a','#8d877e','#96908a'];
    for(let j=0;j<J;j++)for(let i=0;i<n;i++){const a=G(i,j),c=G(i+1,j),d=G(i+1,j+1),e=G(i,j+1),gr=j<5&&no(i,j+60)>[0,.1,.3,.6,.88][j];b.pen(gr&&j?kl('#5d6440',i,j+70,.16):kl(rk[j],i,j+80,.07));if((i+j)&1){b.tri(a,c,d);b.pen(kl(rk[j],i,j+90,.07));b.tri(a,d,e)}else{b.tri(a,c,e);b.pen(kl(rk[j],i,j+90,.07));b.tri(c,d,e)}}
    for(let i=0;i<n;i++){const t=i/n*6.28319,u=(i+1)/n*6.28319,q=a=>[...om(a,-.02)],p=q(t),r=q(u),west=Math.abs(i-50)<3,top=west?2.2:TP+.07;  // vestingmuur rondom, aan de zuid- en oostkant met steunberen
      b.pen(kl(mw,i/4|0,100,.07));b.quad([...p,1.85],[...r,1.85],[...r,top],[...p,top]);const f=.965;b.pen('#a2937e');b.quad([...p,top],[...r,top],[r[0]*f,r[1]*f,top],[p[0]*f,p[1]*f,top]);b.quad([p[0]*f,p[1]*f,top],[r[0]*f,r[1]*f,top],[r[0]*f,r[1]*f,2.3],[p[0]*f,p[1]*f,2.3]);
      b.pen(kl('#928c82',i/7|0,101,.05));b.tri([0,0,TP],[...p,west?2.18:TP],[...r,west?2.18:TP]);
      if(i<42&&i%3===0){const o=om(t,.11),d=[p[1]-r[1],r[0]-p[0]],l=Math.hypot(...d),x=d[1]/l*.07,y=-d[0]/l*.07;b.pen(kl('#9a8a74',i,102));const Y=[[p[0]-x,p[1]-y],[p[0]+x,p[1]+y]],O=[[o[0]-x,o[1]-y],[o[0]+x,o[1]+y]];b.quad([...O[0],1.8],[...O[1],1.8],[...Y[1],TP-.02],[...Y[0],TP-.02]);for(const s of[0,1])b.tri([...O[s],1.8],[...Y[s],1.8],[...Y[s],TP-.02])}}
    const zuil=(x,y,z,h,r,m=7,kap=true)=>{b.cyl(x,y,z,z+h,r,r*.8,m,!kap);if(kap)b.box(x-r*1.15,y-r*1.15,z+h,x+r*1.15,y+r*1.15,z+h+.045)};
    const X=.95,Y=.62,hx=34.75*K,hy=15.45*K,z0=TP-.04,z1=z0+.13,H=10.4*K,z2=z1+H,cr=.066,px=hx-.09,py=hy-.09,SX=i=>X-px+i*px/8,SY=j=>Y-py+j*py/3.5; // Parthenon: 8 bij 17 zuilen op drie treden
    b.pen('#8d8275');for(let k=0;k<3;k++){b.pen(kl(ms,k,110));b.box(X-hx-.09+k*.045,Y-hy-.09+k*.045,z0+k*.043-(k?0:.15),X+hx+.09-k*.045,Y+hy+.09-k*.045,z0+(k+1)*.043+.002)}
    const zu=(x,y,i,h=1)=>{b.pen(kl(ma,i,111,.09));if(h===1)zuil(x,y,z1,H-.045,cr);else if(h)b.cyl(x,y,z1,z1+H*h,cr,cr*.92,7)};
    for(let i=0;i<17;i++){zu(SX(i),Y-py,i);zu(SX(i),Y+py,i+20,[1,1,1,1,1,1,.7,.35,0,.25,.55,1,1,1,1,1,1][i])}for(let j=1;j<7;j++)for(const s of[-1,1])zu(X+s*px,SY(j),j+40+s*3); // na de ontploffing van 1687 mist het midden van de zuidkant
    for(let j=0;j<6;j++)for(const s of[-1,1])if(s<0||j<4)zu(X+s*(px-.27),Y-py*.68+j*py*.272,j+50+s,s<0?1:[.8,.5,1,.6][j]); // binnenste zuilen van voor- en achterhal
    const bk=(x0,y0,x1,y1,lijst=true)=>{const lx=x1-x0>y1-y0,l=lx?x1-x0:y1-y0,m=Math.round(l/.125);b.pen(ma);b.box(x0,y0,z2,x1,y1,z2+.075);b.pen(ms);b.box(x0+.012,y0+.012,z2+.075,x1-.012,y1-.012,z2+.15); // architraaf, fries met trigliefen, kroonlijst
      b.pen('#b8afa2');for(let i=0;i<m;i+=1){const q=(i+.5)*l/m;if(lx){const y=(y0+y1)/2>Y?y1:y0,s=y===y1?1:-1;b.wall((u,e,z)=>[x0+u,y+s*(.006-e),z],q-.022,q+.022,z2+.08,z2+.15)}else{const x=(x0+x1)/2>X?x1:x0,s=x===x1?1:-1;b.wall((u,e,z)=>[x+s*(.006-e),y0+u,z],q-.022,q+.022,z2+.08,z2+.15)}}
      if(lijst){b.pen(ma);b.box(x0-.045,y0-.045,z2+.15,x1+.045,y1+.045,z2+.2)}},w=.075;
    bk(X-px-w,Y-py-w,X+px+w,Y-py+w);bk(X-px-w,Y+py-w,SX(5)+w,Y+py+w);bk(SX(11)-w,Y+py-w,X+px+w,Y+py+w);bk(X-px-w,Y-py+w,X-px+w,Y+py-w);bk(X+px-w,Y-py+w,X+px+w,Y+py-w);
    const tp=(s,y0,y1)=>{const x=X+s*(px-.03),e=x-s*.09,zt=y=>z2+.2+(py+.1-Math.abs(y-Y))*.25;b.pen(ms);for(const q of[x,e])b.quad([q,y0,z2+.2],[q,y1,z2+.2],[q,y1,zt(y1)],[q,y0,zt(y0)]);for(const y of[y0,y1])b.quad([x,y,z2+.2],[e,y,z2+.2],[e,y,zt(y)],[x,y,zt(y)]); // stuk timpaan met de schuine lijst erop
      b.pen(ma);const a=x+s*.07;b.quad([a,y0,zt(y0)+.05],[a,y1,zt(y1)+.05],[e,y1,zt(y1)+.05],[e,y0,zt(y0)+.05]);b.quad([a,y0,zt(y0)],[a,y1,zt(y1)],[a,y1,zt(y1)+.05],[a,y0,zt(y0)+.05]);b.quad([e,y0,zt(y0)],[e,y1,zt(y1)],[e,y1,zt(y1)+.05],[e,y0,zt(y0)+.05])};
    tp(-1,Y-py-.08,Y);tp(-1,Y,Y+py*.42);tp(-1,Y+py*.62,Y+py+.08);tp(1,Y-py-.08,Y-py*.52);tp(1,Y+py*.6,Y+py+.08);                   // timpanen: west bijna heel, oost alleen de hoeken
    b.pen('#93887a');const c0=X-14.9*K*1.55,c1=X+14.9*K*1.45,cy=9.6*K;for(const s of[-1,1]){const q=Y+s*cy;[[0,.32,1],[.32,.5,.78],[.5,.62,.4],[.62,.78,.22],[.78,1,.5]].forEach(([a,c,h],k)=>{if(s>0&&k===2)h=.16;b.pen(kl('#93887a',k,120+s));b.box(c0+(c1-c0)*a,q-.045,z1,c0+(c1-c0)*c,q+.045,z1+H*h)})} // muren van de cella
    b.box(c0,Y-cy,z1,c0+.09,Y-.16,z2-.02);b.box(c0,Y+.16,z1,c0+.09,Y+cy,z2-.02);b.box(c0,Y-.16,z2-.12,c0+.09,Y+.16,z2-.02);
    const PX=-3.5,PY=-.25,pz=2.28;b.pen(ms);b.box(PX-.62,PY-.72,1.7,PX+.75,PY+.72,pz+.06);                                      // Propyleeën aan de westkant: zes zuilen, muur met vijf poorten, zuilen aan de oostkant
    for(const[x,h]of[[-.5,.52],[.62,.52]]){for(let j=0;j<6;j++){b.pen(kl(ma,j,130+x));zuil(PX+x,PY-.6+j*.24+(j>2?.0:0),pz+.06,h-.045,.055)}b.pen(ma);b.box(PX+x-.08,PY-.7,pz+.06+h,PX+x+.08,PY+.7,pz+.06+h+.13)}
    b.pen(ms);for(const y of[-.7,.62])b.box(PX-.42,PY+y,pz,PX+.6,PY+y+.08,pz+.62);b.pen(ma);b.box(PX-.42,PY-.7,pz+.62,PX+.1,PY+.7,pz+.7);b.pen(ms);b.tri([PX-.58,PY-.72,pz+.71],[PX-.58,PY-.1,pz+.71],[PX-.58,PY-.1,pz+.85]);b.tri([PX-.42,PY-.72,pz+.71],[PX-.42,PY-.1,pz+.71],[PX-.42,PY-.1,pz+.85]);b.quad([PX-.58,PY-.72,pz+.71],[PX-.42,PY-.72,pz+.71],[PX-.42,PY-.1,pz+.85],[PX-.58,PY-.1,pz+.85]);
    b.pen(mw);b.box(PX-.78,PY-1.4,1.3,PX+.18,PY-.74,pz+.02);b.pen(ma);b.box(PX-.82,PY-1.44,pz-.03,PX+.2,PY-.74,pz+.04);b.pen(ms);b.box(PX-.68,PY-1.32,pz,PX+.15,PY-.74,pz+.44);for(let j=0;j<4;j++){b.pen(kl(mw,j,190));b.box(PX-.8,PY-1.42+j*.17,1.3,PX-.7,PY-1.3+j*.17,1.95+.09*(j%3))};b.pen(ma);b.box(PX-.72,PY-1.36,pz+.44,PX+.19,PY-.72,pz+.51);b.pen('#554a43');b.box(PX-.62,PY-.742,pz+.08,PX-.02,PY-.73,pz+.38); // noordvleugel (pinakotheek)
    b.pen(mw);b.box(PX-.85,PY+.95,1.2,PX-.15,PY+1.45,pz+.1);b.pen(ma);b.box(PX-.74,PY+1.08,pz+.1,PX-.3,PY+1.36,pz+.38);for(const x of[-.8,-.24])for(let j=0;j<4;j++)zuil(PX+x,PY+1.08+j*.093,pz+.1,.26,.028,5,false);b.box(PX-.84,PY+1.03,pz+.36,PX-.2,PY+1.41,pz+.45);b.roof(PX-.84,PY+1.03,PX-.2,PY+1.41,pz+.45,.07); // bastion met het tempeltje van Nike
    for(let k=0;k<14;k++){b.pen(kl('#8f887e',k,140));b.box(PX-.62-(k+1)*.09,PY-.42,.3,PX-.62-k*.09+.01,PY+.42,2.3-k*.085)}                        // trap omhoog
    const ex=-.35,ey=-1.62,ez=TP;b.pen(ms);b.box(ex-.62,ey-.33,ez-.1,ex+.62,ey+.33,ez+.05);b.pen('#978c7d');b.box(ex-.5,ey-.28,ez+.05,ex+.42,ey+.28,ez+.47);b.pen(ma);b.box(ex-.55,ey-.32,ez+.47,ex+.62,ey+.32,ez+.58);b.pen('#6f655b');b.box(ex-.42,ey-.2,ez+.5,ex+.5,ey+.2,ez+.585); // Erechtheion: open bovenkant, zes zuilen op het oosten, noordhal en de hal met de meisjes
    b.pen(ma);for(let j=0;j<6;j++)zuil(ex+.56,ey-.27+j*.108,ez+.05,.42,.032,5,false);for(let j=0;j<4;j++)zuil(ex-.55+j*.13,ey-.62,ez-.12,.42,.034,5,false);b.box(ex-.61,ey-.68,ez+.3,ex-.1,ey-.28,ez+.38);b.roof(ex-.61,ey-.68,ex-.1,ey-.28,ez+.38,.07);
    b.box(ex-.5,ey+.28,ez,ex-.12,ey+.5,ez+.13);for(let j=0;j<4;j++)b.cyl(ex-.46+j*.1,ey+.46,ez+.13,ez+.33,.026,.03,5);b.box(ex-.52,ey+.28,ez+.33,ex-.1,ey+.52,ez+.4);
    for(let k=0;k<26;k++){const t=no(k,150)*6.28,q=.3+.6*no(k,151),x=Math.cos(t)*ax*q*.9,y=Math.sin(t)*ay*q*.9;if(Math.abs(x-X)<hx+.2&&Math.abs(y-Y)<hy+.2||x<-2.9||Math.abs(x-ex)<.8&&Math.abs(y-ey)<.8)continue;b.pen(kl(ma,k,152));const r=.05+.06*no(k,153);b.box(x-r,y-r*.6,TP-.05,x+r,y+r*.6,TP+.03+.06*no(k,154))} // losse blokken
    const ox=-2.2,oy=3.35,F=b.face(R,oy,ox,0);b.pen('#8f8578');for(const[u0,u1,z,v]of[[-1.2,-.55,.82,2],[-.55,.55,.56,2],[.55,1.2,.98,3]]){const m=Math.round((u1-u0)/.18),d=(u1-u0)/m;for(let k=0;k<v;k++){const a=.02+k*.28,c=k===v-1?z:a+.28;for(let i=0;i<m;i++){b.pen(kl('#938979',i+k*9,160+u0));b.arch(F,u0+i*d,u0+i*d+d,a,c,u0+i*d+d/2,.05,a+.06,a+.16,.09,{bk:'#54483f',n:4})}}b.pen('#8f806f');b.fbox(F,u0,u1,.09,.16,-1.2,z);b.wall(F,u0,u1,-1.2,.02);b.pen('#a59885');b.quad(F(u0,0,z),F(u1,0,z),F(u1,.16,z),F(u0,.16,z))} // Odeion van Herodes Atticus aan de voet
    for(let k=0;k<6;k++)for(let i=0;i<12;i++){const S=(a,r,z)=>[ox+Math.cos(a)*r,oy-.17-Math.sin(a)*r,z],a=i/12*3.14159,c=(i+1)/12*3.14159,r=.3+k*.13,z=.1+k*.12;b.pen(kl(k===5?'#8d7e6d':'#aaa196',i,170+k,.05));b.quad(S(a,r,z),S(c,r,z),S(c,r+.13,z),S(a,r+.13,z));b.quad(S(a,r,z-.15),S(c,r,z-.15),S(c,r,z),S(a,r,z));if(k===5)b.quad(S(a,r+.13,-.5),S(c,r+.13,-.5),S(c,r+.13,z+.08),S(a,r+.13,z+.08))}
    for(let k=0;k<70;k++){const t=k/70*6.28319+no(k,180)*.1,o=.6+.7*no(k,181),p=om(t,o),z=1.02-(o-.62)*1.5;if(p[1]>1.7&&Math.abs(p[0]-ox)<1.4||p[0]<-4.6&&Math.abs(p[1]-PY)<.7)continue; // dennen en cipressen op de helling
      if(no(k,182)>.68){b.pen(kl('#3c4a30',k,183),MAT.leaf);b.cyl(p[0],p[1],z-.1,z+.55+.2*no(k,184),.1,0,6)}else{const r=.15+.12*no(k,185);b.pen(kl('#56653c',k,186,.18),MAT.leaf);b.ball(p[0],p[1],z+r*.6,r,6,4,.8)}}
    b.pen('#3c4a30',MAT.leaf);for(const[x,y]of[[3.9,-.3],[4.1,.3],[3.7,-1.1]])b.cyl(x,y,TP-.05,TP+.42,.09,0,6);
  },
  Moskou(b){ // Basiliuskathedraal op schaal: 65 m hoog tot en met het kruis (het gewelf van de middelste kerk op 47,5 m), 1 m = .16 eenheid. Vier grote kapellen op N, O, Z en W (21 tot 28 m), vier kleine ertussen (15 m), onderbouw van 6,5 m
    const br='#6d4640',b2='#7c564d',bd='#4c3232',wi='#aba59c',go='#b98c3a',dk='#33272c',gr='#486459',dg='#2f4943',st='#8b857d',Q=.7853982;b.turn(.2);
    const acht=(x,y,r)=>[...Array(8)].map((_,i)=>[x+Math.cos(i*Q+Q/2)*r*1.0824,y+Math.sin(i*Q+Q/2)*r*1.0824]); // achtkant, r = tot het midden van een vlak
    const pr=(k,x,y,r,z0,z1,q=r,dicht=z1-z0<.15)=>{const o=acht(x,y,r),p=acht(x,y,q);b.pen(k);for(let i=0;i<8;i++){const j=(i+1)%8;b.quad([...o[i],z0],[...o[j],z0],[...p[j],z1],[...p[i],z1]);if(dicht)b.tri([x,y,z1],[...p[i],z1],[...p[j],z1],[0,0,1])}}; // zonder deksel als er toch iets op staat
    const boog=(P,c,w,z,f,t=wi,d=.14,h=1.1)=>{const n=w>.25?5:4,A=(i,q,e=0)=>P(c-Math.cos(i/n*3.14159)*w*q,e,z+Math.sin(i/n*3.14159)*w*h*q); // kokosjnik: halfronde siergevel met witte rand en een dakje erachter
      b.pen(t);for(let i=0;i<n;i++)b.quad(A(i,.7),A(i+1,.7),A(i+1,1),A(i,1));b.pen(f);for(let i=1;i<n-1;i++)b.tri(A(0,.7),A(i,.7),A(i+1,.7));b.pen(gr);if(d)for(let i=0;i<n;i++)b.quad(A(i,1),A(i+1,1),A(i+1,1,d),A(i,1,d))};
    const U=[[.74,0],[.96,.24],[1,.58],[.89,.95],[.62,1.32],[.29,1.67],[.1,2.0]];
    const ui=(x,y,z,r,soort,kl,n,tw=0)=>{const m=U.length-1; // ui: 'r' = ribben, 'n' = noppen (ananas), 'z' = zigzagbanden
      const p=(i,j)=>{const a=(i+j*tw)/n*6.28319,o=((i%2)+2)%2,q=U[j][0]*r*(soort==='r'?(o?1.05:.9):1),h=soort==='z'&&j&&j<m?(o?.1:-.1):0;return[x+Math.cos(a)*q,y+Math.sin(a)*q,z+(U[j][1]+h)*r]};
      for(let j=0;j<m;j++)for(let i=0;i<n;i++){const A=p(i,j),B=p(i+1,j),C=p(i+1,j+1),D=p(i,j+1);b.pen(kl[soort==='r'?(i>>1)%kl.length:soort==='z'?j%kl.length:(i+j)%kl.length]);
        if(soort==='n'&&j<5){const M=[0,1,2].map(k=>(A[k]+B[k]+C[k]+D[k])/4),g=1.16;M[0]=x+(M[0]-x)*g;M[1]=y+(M[1]-y)*g;b.tri(A,B,M);b.tri(B,C,M);b.tri(C,D,M);b.tri(D,A,M)}else b.quad(A,B,C,D)}
      const t=z+2*r;b.pen(go,MAT.metal);b.ball(x,y,t+.03,.075,5,3);b.bar([x,y,t],[x,y,t+.46],.022);b.fbox(b.face(.9,0,x,y),-.1,.1,-.02,.02,t+.28,t+.33)};
    const buiten=(s,a)=>Math.cos(s*Q-a)>-.6; // de kanten naar de middelste kerk toe zie je nooit: daar geen versiering
    const trommel=(x,y,r,z0,z1,a)=>{pr(b2,x,y,r,z0,z1);for(let s=0;s<8;s++)if(buiten(s,a)){const P=b.face(s*Q,r+.012,x,y),w=r*.4142;b.pen(wi);b.wall(P,-w,-w+.045,z0,z1);if(s%2)b.wall(P,-.035,.035,z0+.12,z1-.2);else{b.wall(P,-.08,.08,z0+.12,z1-.16);b.pen(dk);b.wall(P,-.04,.04,z0+.17,z1-.22,-.01)}}
      pr(go,x,y,r+.07,z1-.05,z1+.03)}; // ronde hals met raampjes onder de ui
    const groot=(a,h,W,...d)=>{const R=2.18,x=Math.cos(a)*R,y=Math.sin(a)*R,r=.62,w=r*.4142; // grote kapel; W = bredere omloop met kantelen
      pr(br,x,y,r+.14,.1,2.12);pr(wi,x,y,r+.18,2.0,2.1);pr(gr,x,y,r+.17,2.12,2.36,r);const z=3.3+h;pr(br,x,y,r,2.3,z);
      for(let s=0;s<8;s++)if(buiten(s,a)){const P=b.face(s*Q,r+.015,x,y);b.pen(wi);for(const[u,v,o]of s%2||W?[[-w+.02,.0,2.42],[w-.02,0,2.42]]:[[-w+.02,-.11,2.42],[0,-.11,2.42],[0,.11,2.42],[w-.02,.11,2.42]])b.quad(P(u-.02,0,o),P(u+.02,0,o),P(v+.02,0,z-.22),P(v-.02,0,z-.22)); // witte punten op de muur
        b.wall(P,-.075,.075,2.5,2.9,-.006);b.pen(dk);b.wall(P,-.04,.04,2.54,2.85,-.012)}
      let q=r;if(W){q=r+.13;pr(bd,x,y,r,z-.3,z-.12,q);pr(br,x,y,q,z-.12,z+.1)}else pr(br,x,y,r+.05,z-.12,z+.1);q+=W?0:.05;pr(wi,x,y,q+.03,z+.06,z+.12);
      pr(gr,x,y,q-.03,z+.12,z+.52,.42);for(let s=0;s<8;s++)if(buiten(s,a))boog(b.face(s*Q,q+.005,x,y),0,q*.4,z+.12,s%2?b2:br,wi,.2);
      trommel(x,y,.42,z+.35,z+1.22,a);ui(x,y,z+1.24,...d)};
    const klein=(a,h,...d)=>{const R=2.0,x=Math.cos(a)*R,y=Math.sin(a)*R,z=2.42+h;pr(br,x,y,.52,1.6,z);pr(wi,x,y,.55,z-.08,z); // kleine kapel: rijen kokosjniks die naar binnen trappen
      pr(gr,x,y,.5,z,z+.56,.3);for(let s=0;s<8;s++)if(buiten(s,a)){boog(b.face(s*Q,.525,x,y),0,.215,z,br);boog(b.face((s+.5)*Q,.42,x,y),0,.17,z+.25,b2,wi,0)}
      trommel(x,y,.31,z+.45,z+1.12,a);ui(x,y,z+1.14,...d)};
    // onderbouw: open bogen, daarboven de dichte galerij met witte panelen, groen dak
    const G=2.86,H=G*.4142;pr(st,0,0,3.5,-1.5,.1,3.5,true);pr(dk,0,0,G-.24,.1,1);
    for(let s=0;s<8;s++){const P=b.face(s*Q,G);for(const c of[-.592,.592]){b.pen(br);b.arch(P,c-.592,c+.592,.1,.95,c,.3,.1,.5,.22,{n:4});}
      b.pen(wi);b.fbox(P,-H-.02,H+.02,-.05,.05,.95,1.04);b.pen(b2);b.wall(P,-H,H,1.04,1.6);for(let i=0;i<6;i++){const c=-H+(i+.5)*H/3;b.pen(wi);b.wall(P,c-.14,c+.14,1.12,1.5,-.012);b.pen(i%2?dk:'#8a6a5c');b.wall(P,c-.09,c+.09,1.2,1.46,-.02)}
      b.pen(wi);b.fbox(P,-H-.03,H+.03,-.07,.05,1.54,1.61)}
    pr(gr,0,0,G+.13,1.61,2.1,1.7);pr(b2,0,0,1.75,2.0,2.3);pr(gr,0,0,1.75,2.3,2.6,1.05);
    // trappen aan de westkant, elk met twee tentdakjes
    const tent=(P,u,w,e0,e1,z,h)=>{const p=[[u-w,e0],[u+w,e0],[u+w,e1],[u-w,e1]],m=(e0+e1)/2;p.forEach((q,i)=>{const r=p[(i+1)%4];b.pen(i%2?dg:'#3a574f');b.tri(P(q[0],q[1],z),P(r[0],r[1],z),P(u,m,z+h))});const t=P(u,m,z+h-.05);b.pen(go,MAT.metal);b.ball(...t,.05,5,3);b.bar(t,[t[0],t[1],t[2]+.2],.018)};
    for(const[a,m]of[[5*Q,1],[3*Q,-1]]){const F=b.face(a,G),P=(u,e,z)=>F(u*m,e,z);
      for(const[u,f,t]of[[.62,1.0,1.72],[-.72,.35,1.1]]){b.pen(br);b.fbox(P,u-.36,u+.36,-.66,0,-1.5,f);b.pen(wi);b.fbox(P,u-.38,u+.38,-.69,0,f-.05,f+.03);for(const x of[-.31,.31])for(const e of[-.61,-.05])b.fbox(P,u+x-.05,u+x+.05,e-.05,e+.05,f,t-.1);
        b.pen(br);b.arch(P,u-.36,u+.36,f+.2,t,u,.22,f+.2,f+.38,.08,{two:true,n:4});b.pen(wi);b.fbox(P,u-.4,u+.4,-.7,0,t-.06,t+.02);tent(P,u,.44,-.74,.06,t+.02,.78)}
      b.pen(br);for(const e of[-.6,-.08])b.quad(P(-.36,e,-1),P(.26,e,-1),P(.26,e,1.25),P(-.36,e,.6));b.pen(st);b.quad(P(-.36,-.6,.38),P(-.36,-.08,.38),P(.26,-.08,1.03),P(.26,-.6,1.03));
      b.pen(wi);b.quad(P(-.36,-.63,.6),P(.26,-.63,1.25),P(.26,-.05,1.25),P(-.36,-.05,.6))} // overdekte trap
    groot(4*Q,.1,1,.62,'n',['#683532','#3d5d4e'],14,.5);groot(6*Q,0,0,.7,'r',['#38588c','#aeb0b0'],20);groot(0,.05,0,.76,'r',['#3e5f45','#b3aa8c'],20,1.1);groot(2*Q,.45,0,.68,'z',['#703632','#a9a398','#38586c','#a9a398'],20);
    klein(5*Q,.12,.52,'n',['#8c783a','#40604a'],12,.5);klein(7*Q,.05,.5,'r',['#4d6f74','#6c403b'],16,-1);klein(Q,.1,.5,'z',['#3b685e','#a59d8e'],16);klein(3*Q,.02,.5,'r',['#703a34','#42614a','#8c783a'],18,1.1);
    // middelste kerk: hoge achtkant, drie rijen kokosjniks, tentdak, dunne hals en het gouden uitje
    pr(br,0,0,1.0,2.0,3.9);pr(wi,0,0,1.05,3.82,3.92);pr(gr,0,0,1.06,3.92,4.06,.9);pr(br,0,0,.9,4.0,5.1);
    for(let s=0;s<8;s++){let P=b.face(s*Q,1.012);b.pen(wi);for(const u of[-.41,.36])b.wall(P,u,u+.05,2.6,3.84);b.wall(P,-.1,.1,2.9,3.6);b.pen(dk);b.wall(P,-.055,.055,2.95,3.52,-.01);
      P=b.face(s*Q,.912);b.pen(wi);for(const u of[-.37,.31])for(let k=0;k<4;k++)b.wall(P,u,u+.06,4.12+k*.24,4.24+k*.24);b.wall(P,-.09,.09,4.25,4.78);b.pen(dk);b.wall(P,-.045,.045,4.3,4.7,-.01);
      boog(b.face(s*Q,.94),0,.36,5.1,s%2?b2:br);for(const c of[-.18,.18])boog(b.face(s*Q,.86),c,.17,5.52,b2);boog(b.face(s*Q,.82),0,.3,5.78,br,wi,.1,1);
      P=b.face(s*Q,.76);for(const c of[-.16,.16])boog(P,c,.15,6.4,b2,wi,0,1.5)}
    pr(wi,0,0,.95,5.04,5.11);pr(gr,0,0,.92,5.11,5.55,.78);pr(br,0,0,.8,5.5,6.2);pr(bd,0,0,.78,6.1,6.24,.86);pr(wi,0,0,.88,6.24,6.31);pr(br,0,0,.85,6.31,6.38);
    for(let i=0;i<5;i++){const f=t=>.6-.42*t;pr(i%2?'#6d4a3b':'#745241',0,0,f(i/5),6.38+i*.4,6.78+i*.4,f((i+1)/5))}
    for(const p of acht(0,0,.61)){b.pen(wi);b.bar([p[0],p[1],6.4],[p[0]*.3,p[1]*.3,8.38],.024,3)}for(let s=0;s<8;s++)for(const t of[.3,.55]){const r=.6-.42*t,P=b.face(s*Q,r+.02);b.pen('#b08a48');b.wall(P,-.035,.035,6.38+t*2,6.46+t*2)}
    pr(wi,0,0,.24,8.34,8.42);pr(br,0,0,.18,8.4,9.05);for(const z of[8.62,8.8])pr(wi,0,0,.215,z,z+.05);pr(go,0,0,.24,9.02,9.08);
    b.pen(go,MAT.metal);b.lathe(0,0,[[.2,9.06],[.29,9.18],[.32,9.34],[.28,9.5],[.17,9.66],[.07,9.8],[.03,9.95]],12);b.bar([0,0,9.85],[0,0,10.4],.028);b.fbox(b.face(.9,0),-.13,.13,-.024,.024,10.16,10.22);
    // klokkentoren (zuidoost) met donker tentdak, en de lage kapel van Basilius (noordoost)
    {const x=Math.cos(Q)*3.12,y=Math.sin(Q)*3.12;pr(br,x,y,.5,-1.5,1.7);pr(wi,x,y,.54,1.66,1.75);for(let s=0;s<8;s++){const P=b.face(s*Q,.42,x,y);b.pen(b2);b.arch(P,-.174,.174,1.75,2.6,0,.1,1.85,2.3,.08,{bk:dk,n:4});boog(b.face(s*Q,.43,x,y),0,.16,2.6,br,wi,.12,1.3)}
      pr(wi,x,y,.45,2.55,2.61);pr(dg,x,y,.4,2.61,4.05,.08);for(const p of acht(x,y,.41)){b.pen('#8f9a86');b.bar([...p,2.61],[x+(p[0]-x)*.2,y+(p[1]-y)*.2,4.05],.02,3)}pr(b2,x,y,.09,4.0,4.2);ui(x,y,4.2,.13,'r',['#4a6a50'],10)}
    {const x=Math.cos(7*Q)*3.1,y=Math.sin(7*Q)*3.1;pr(br,x,y,.46,-1.5,1.75);pr(wi,x,y,.5,1.68,1.76);pr(gr,x,y,.46,1.76,2.15,.24);for(let s=0;s<8;s++)boog(b.face(s*Q,.47,x,y),0,.19,1.76,b2);trommel(x,y,.23,2.05,2.5,7*Q);ui(x,y,2.52,.36,'n',['#41664a','#a5863a'],12,.5)}
  },
  Wenen(b){ // Riesenrad op schaal: 64,75 m hoog, cabines op een cirkel van 60,96 m, velg 55,78 m buiten en 49,68 m binnen, as 10,78 m lang; 1 m = .125 eenheid
    const C=4.2,ro=3.49,ri=3.105,rc=3.81,ir='#666e74',lg='#7a8184',dk='#4c5359',rd='#74302d',N=30,yo=.36,yi=.3;b.turn(.55);
    const p=(i,q,y)=>{const a=(i+.5)/N*6.28319+1.5708;return[Math.cos(a)*q,y,C+Math.sin(a)*q]};
    for(let i=0;i<N;i++){for(const s of[-1,1]){b.pen(lg);b.bar(p(i,ro,s*yo),p(i+1,ro,s*yo),.044);b.pen(ir);b.bar(p(i,ri,s*yi),p(i+1,ri,s*yi),.037);b.bar(p(i,ri,s*yi),p(i,rc-.02,s*yo),.026); // twee velgen, op elk van de dertig punten een arm naar buiten
        b.pen(dk);b.bar(p(i+(i%2),ri,s*yi),p(i+1-(i%2),ro,s*yo),.018,3);b.bar(p(i,ri,s*yi),p(i+(i%2?.45:-.45),.24,s*.56),.0145,3)} // schoren en kabels (spaken)
      b.pen(ir);b.bar(p(i,ro,-yo),p(i,ro,yo),.024,3);b.bar(p(i,ri,-yi),p(i,ri,yi),.022,3)}
    const as=(r,y0,y1,k,n=12)=>{const q=(i,y)=>{const a=i/n*6.28319;return[Math.cos(a)*r,y,C+Math.sin(a)*r]};b.pen(k);for(let i=0;i<n;i++){b.quad(q(i,y0),q(i+1,y0),q(i+1,y1),q(i,y1));for(const y of[y0,y1])b.tri([0,y,C],q(i,y),q(i+1,y))}};
    as(.075,-.95,.95,dk,8);for(const s of[-1,1])as(.27,s*.52,s*.6,ir); // as en naafschijven
    for(let i=0;i<15;i++){const c=p(i*2,rc,0),x=c[0],z=c[2];b.pen(dk);b.bar([x,-.42,z],[x,.42,z],.028);b.pen(rd);b.box(x-.17,-.33,z-.33,x+.17,.33,z-.02); // cabines hangen altijd recht aan hun as: zes ramen per lange kant
      for(const s of[-1,1]){b.pen('#c9c2b4');b.fbox(b.face(s>0?0:3.14159,.178,x,0),-.29,.29,0,.01,z-.19,z-.06);b.pen('#3b3f4a');for(let k=0;k<6;k++)b.wall(b.face(s>0?0:3.14159,.187,x,0),-.275+k*.0935,-.275+k*.0935+.066,z-.18,z-.07);
        const P=b.face(s*1.5708,.338,x,0);b.pen('#c9c2b4');b.wall(P,-.145,.145,z-.19,z-.06);b.pen('#3b3f4a');for(const u of[-.09,0,.09])b.wall(P,u-.032,u+.032,z-.18,z-.07,-.006)}
      b.pen('#b3aba0');b.taper(x,0,.19,.36,.1,.28,z-.02,z+.06)}
    for(const s of[-1,1]){ // aan elke kant een A van vakwerk, bovenin dichtgeplaat, met het lagerhuis erop
      const L=(t,k)=>{const h=k,w=.1+.09*h;return{x:t*(.13+1.62*h),y:s*(.76+.42*h),z:C-.12-(C+.0)*h,w}};
      for(const t of[-1,1]){const n=7,q=(k,e,f)=>{const m=L(t,k);return[m.x+e*m.w,m.y+f*m.w*.8,m.z]};
        for(let i=0;i<n;i++){const k0=i/n,k1=(i+1)/n;b.pen(i<1?lg:ir,i<1?0:MAT.lat);for(const[e,f,g,h]of[[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]])b.quad(q(k1,e,f),q(k1,g,h),q(k0,g,h),q(k0,e,f))}
        b.pen(lg);for(const[e,f]of[[-1,-1],[1,-1],[1,1],[-1,1]])b.bar(q(.13,e,f),q(1,e,f),.03);const v=L(t,1);b.pen('#76777a');b.box(v.x-.32,v.y-.28,-1.5,v.x+.32,v.y+.28,.16)}
      b.pen(lg);{const a=L(-1,0),c=L(1,0),d=L(1,.24),e=L(-1,.24);for(const f of[-.07,.07])b.quad([e.x,e.y+f,e.z],[d.x,d.y+f,d.z],[c.x,c.y+f,c.z],[a.x,a.y+f,a.z])}
      for(const k of[.42,.68]){const a=L(-1,k),c=L(1,k);b.pen(ir,MAT.lat);const h=.13,n=k<.5?5:8;for(const f of[-.08,.08])b.quad([a.x,a.y+f,a.z-h],[c.x,c.y+f,c.z-h],[c.x,c.y+f,c.z+h],[a.x,a.y+f,a.z+h],n,1);b.pen(lg);for(const g of[-h,h])for(const f of[-.08,.08])b.bar([a.x,a.y+f,a.z+g],[c.x,c.y+f,c.z+g],.022,3)}
      b.pen(lg);b.box(-.24,s*.76-.17,C-.16,.24,s*.76+.17,C+.12);b.pen(dk);b.box(-.3,s*.76-.22,C+.12,.3,s*.76+.22,C+.16);for(const x of[-.28,.28])for(const f of[-.2,.2])b.bar([x,s*.76+f,C+.16],[x,s*.76+f,C+.36],.018,3);for(const f of[-.2,.2])b.bar([-.28,s*.76+f,C+.35],[.28,s*.76+f,C+.35],.018,3);
      b.pen('#7d7f7c');b.box(-1.15,Math.min(s*.5,s*1.0),-1.5,1.15,Math.max(s*.5,s*1.0),.42);b.pen('#4a4d56');for(const q of[.488,1.012])for(let i=0;i<7;i++)b.wall(b.face(1.5708,0,0,s*q),-1.02+i*.3,-.8+i*.3,.12,.34);b.pen('#6d7371');b.roof(-1.15,Math.min(s*.5,s*1.0),1.15,Math.max(s*.5,s*1.0),.42,.2,.07)} // stationsgebouwen aan weerszijden
    b.pen('#74747a');b.box(-1.6,-.5,-1.5,1.6,.5,.0);
  },
  Bern(b){ // Zytglogge op schaal: 54,5 m hoog, plattegrond 11,2 x 10,75 m, onderbouw van twee lagen tot 12 m, dakrand op 24 m, houten lantaarn met koperen spits van zo'n 15 m; 1 m = .18 eenheid. De straat loopt van oost naar west onder de poort door
    const zs='#59645e',zl='#6d7771',pl='#858881',zd='#454d49',dk='#29262b',da='#65443b',d2='#55382f',ko='#6f9486',go='#c0933c',zw='#212127',X=1.0,Y=.97,E=4.32,M=2.16,R=1.5708;b.turn(.12);
    b.pen('#66645f');b.box(-2.7,-2.4,-1.5,2.7,2.4,.05);
    const schijf=(P,m,c,r,e,k,t=0,n=20)=>{b.pen(k,t);const q=i=>P(m+Math.cos(i/n*6.28319)*r,e,c+Math.sin(i/n*6.28319)*r);for(let i=0;i<n;i++)b.tri(P(m,e,c),q(i),q(i+1))};
    const merk=(P,m,c,n,r0,r1,w,e)=>{for(let i=0;i<n;i++){const a=i/n*6.28319,q=(r,v)=>P(m+Math.sin(a)*r+Math.cos(a)*v,e,c+Math.cos(a)*r-Math.sin(a)*v);b.quad(q(r0,-w),q(r0,w),q(r1,w*1.2),q(r1,-w*1.2))}}; // cijfers als streepjes
    const wijzer=(P,m,c,a,l,w,e)=>{const s=Math.sin(a),k=Math.cos(a),q=(u,v)=>P(m+s*v+k*u,e,c+k*v-s*u);b.quad(q(-w,-l*.3),q(w,-l*.3),q(w*.5,l),q(-w*.5,l))};
    for(let s=0;s<4;s++){const oost=s===0,poort=s%2===0,h=(poort?Y:X)+.1,S=F=>(u,e,z)=>F(-u,e,z),B=S(b.face(s*R,(poort?X:Y)+.1)),P=S(b.face(s*R,poort?X:Y)),g=h-.1; // u naar rechts gezien van buiten; B = onderbouw (iets breder), P = schacht
      b.pen(zs);if(poort){b.arch(B,-h,h,.05,1.5,0,.44,.05,.72,X+.1,{n:8});b.wall(B,-h,h,1.5,M);b.pen(zl);b.fbox(B,-.08,.08,-.05,0,1.08,1.42)}else{b.wall(B,-h,h,.05,M);for(const u of[-.5,.5]){b.pen(zd);b.wall(B,u-.3,u+.3,.2,1.25,-.012);b.wall(B,u-.3,u+.3,1.6,2.0,-.012)}}
      b.pen(zl);for(const t of[-1,1])b.fbox(B,t>0?h-.26:-h-.03,t>0?h+.03:-h+.26,-.035,0,.05,1.4); // pijlers op de hoeken
      for(const[z,o]of[[1.4,.06],[1.46,.1],[M-.06,.08],[M,.15]]){b.pen(o>.09?zl:zs);b.fbox(B,-h-o,h+o,-o,.02,z,z+.06)}
      b.pen(zd);b.quad(B(-h-.15,-.15,M+.06),B(h+.15,-.15,M+.06),B(g,.1,M+.24),B(-g,.1,M+.24)); // lijst met afdakje
      b.pen(poort&&!oost?'#7f7468':pl);b.wall(P,-g,g,M,E);
      for(const t of[-1,1])for(let i=0;i<8;i++){const w=i%2?.24:.19,z=M+.24+i*.2;b.pen(i%2?zs:'#4f5a54');b.fbox(P,t>0?g-w:-g-.025,t>0?g+.025:-g+w,-.028,.02,z,z+.17)} // hoekblokken
      b.pen(zl);b.fbox(P,-g-.07,g+.07,-.07,.02,3.98,4.06);b.pen(zs);b.fbox(P,-g-.05,g+.05,-.05,.02,4.06,4.3);for(const t of[-1,1]){b.pen(zl);b.fbox(P,t>0?g-.24:-g-.13,t>0?g+.13:-g+.24,-.13,.02,4.02,4.3)}b.pen(dk);for(const u of[-.5,0,.5])b.wall(P,u-.13,u+.13,4.12,4.24,-.06);
      if(poort){const c=3.2;                                       // grote klok: zwart met gouden cijfers, oost en west gelijk
        if(!oost){b.pen('#5d6a78');b.wall(P,-.7,.7,2.5,3.2,-.01);b.pen('#7b5348');for(const[u,z]of[[-.5,2.42],[.5,2.42],[-.55,3.55],[.45,3.6]])b.wall(P,u-.14,u+.14,z,z+.32,-.015)} // fresco van 1929
        else{b.pen(zl);for(const u of[-.6,.6])b.fbox(P,u-.04,u+.04,-.03,0,2.45,2.75);b.fbox(P,-.12,.12,-.05,0,2.36,2.56)}
        schijf(P,0,c,.65,-.03,go,MAT.metal,24);schijf(P,0,c,.615,-.04,zw,0,24);schijf(P,0,c,.4,-.05,go,MAT.metal);schijf(P,0,c,.365,-.06,'#1c1c22');b.pen(go,MAT.metal);merk(P,0,c,12,.44,.58,.032,-.055);merk(P,0,c,8,0,.13,.016,-.075);
        wijzer(P,0,c,5.5,.34,.028,-.075);wijzer(P,0,c,.9,.54,.02,-.08);const z=P(Math.sin(5.5)*.33,-.08,c+Math.cos(5.5)*.33);b.ball(...z,.075,6,4); // uurwijzer met gouden zon
        b.pen(dk);for(const u of[-.22,.22])b.wall(P,u-.05,u+.05,3.86,3.97,-.012);
        if(oost){const m=-.06,q=1.78;b.pen('#3f5a50');b.wall(B,m-.42,m+.38,1.54,2.02,-.012);b.pen('#5a5560');b.wall(B,m-.42,m+.38,1.98,2.1,-.014);schijf(B,m,q,.36,-.1,go,MAT.metal);schijf(B,m,q,.335,-.11,zw);b.pen('#b3a98f');merk(B,m,q,16,.265,.32,.018,-.12);schijf(B,m,q,.25,-.12,'#74322d');schijf(B,m,q,.15,-.13,'#54768a');schijf(B,m-.02,q-.02,.08,-.14,'#5f2f2c');b.pen(go,MAT.metal);wijzer(B,m,q,2.2,.3,.016,-.15); // sterrenuurwerk boven de poort
          b.pen('#54483a');b.fbox(B,.42,.7,-.12,0,1.56,2.1);b.taper(...B(.56,-.05,0).slice(0,2),.03,.03,.1,.12,1.3,1.56);b.pen('#8c3c30');b.fbox(B,.48,.56,-.16,-.12,1.66,1.84);b.pen(go,MAT.metal);b.fbox(B,.58,.65,-.16,-.12,1.66,1.86);b.fbox(B,.51,.61,-.16,-.12,1.94,2.08)} // figurenspel
        else{b.pen(zl);for(const u of[-.3,.3]){b.pen(zl);b.wall(B,u-.13,u+.13,1.6,2.02,-.012);b.pen(dk);b.wall(B,u-.09,u+.09,1.64,1.98,-.02)}}
      }else for(const u of[-.35,.35]){b.pen(zl);b.wall(P,u-.12,u+.12,2.9,3.4,-.012);b.pen(dk);b.wall(P,u-.08,u+.08,2.95,3.35,-.02)}}
    {const p=[...Array(8)].map((_,i)=>[1.12+Math.cos((i+.5)*.7854)*.27,.92+Math.sin((i+.5)*.7854)*.27]);b.pen(zs);b.slab(p,-1,2.0);b.pen(zl);b.slab(p,1.96,2.02,1.12);b.pen(d2);b.slab(p.map(q=>[1.12+(q[0]-1.12)*1.15,.92+(q[1]-.92)*1.15]),2.02,2.55,.04);b.pen(dk);b.wall(b.face(0,.255,1.12,.92),-.03,.03,1.66,1.86)} // traptorentje op de hoek
    const D=[[1.4,1.37,E],[1.1,1.07,4.58],[.92,.89,4.95],[.76,.74,5.45],[.61,.59,6.0],[.47,.46,6.55],[.36,.36,7.02]]; // schilddak dat onderaan wijd uitwaaiert
    b.pen('#8b897f');b.box(-1.4,-1.37,E-.04,1.4,1.37,E);for(let i=0;i<D.length-1;i++){const[a,c,z]=D[i],[e,f,y]=D[i+1];b.pen(['#5c3f37','#65453b','#5e4038'][i%3]);b.taper(0,0,a,c,e,f,z,y)}
    for(const s of[0,2]){const P=b.face(s*R,1.12);b.pen('#a5a196');b.arch(P,-.27,.27,4.5,5.12,0,.15,4.62,4.86,.05,{bk:dk,n:4});for(const u of[-.27,.27])b.quad(P(u,0,4.5),P(u,.5,4.5),P(u,.5,5.12),P(u,0,5.12));b.fbox(P,-.32,.32,-.05,.45,5.08,5.14);
      const n=6,q=(i,e)=>P(-Math.cos(i/n*3.14159)*.27,e,5.14+Math.sin(i/n*3.14159)*.2);for(let i=0;i<n;i++){b.pen('#a5a196');b.tri(P(0,0,5.14),q(i,0),q(i+1,0));b.pen(zd);b.quad(q(i,0),q(i+1,0),q(i+1,.6),q(i,.6))}const c=P(0,.05,0);b.pen(zd);b.pin(c[0],c[1],5.32,.045,.3)} // witte stenen dakkapel, oost en west
    b.pen(ko);b.taper(0,0,.4,.4,.33,.33,7.0,7.12);b.pen('#5a3a31');b.box(-.31,-.31,7.1,.31,.31,7.22);for(const x of[-1,1])for(const y of[-1,1])b.box(x*.27-.045,y*.27-.045,7.2,x*.27+.045,y*.27+.045,7.72);b.box(-.31,-.31,7.68,.31,.31,7.76); // open lantaarn met de vergulde klokkenslager
    b.pen(go,MAT.metal);b.cyl(0,0,7.22,7.5,.1,.06,6);b.ball(0,0,7.56,.065,6,4);b.bar([0,0,7.45],[.17,.1,7.58],.025);b.pen('#4a3029');b.taper(0,0,.42,.42,.24,.24,7.76,7.9);b.pen(ko);b.taper(0,0,.25,.25,.15,.15,7.9,8.35);b.pen('#789c8e');b.taper(0,0,.15,.15,.03,.03,8.35,9.4);
    b.pen(go,MAT.metal);b.ball(0,0,9.42,.075,8,5);b.bar([0,0,9.4],[0,0,9.81],.022);b.fbox(b.face(.5,0),0,.24,-.015,.015,9.58,9.74);
    // huizen van dezelfde zandsteen met arcades (Lauben), brede dakrand en roodbruine daken
    const hz=[['#5b655f',1.8,.74],['#656d66',1.98,.8],['#545f59',1.72,.72],['#606962',1.9,.78]];
    for(const t of[-1,1])for(let i=0;i<4;i++){const[k,h,d]=hz[(i+(t>0?2:0))%4],x0=-2.6+i*1.3,x1=x0+1.3,m=(x0+x1)/2,y0=1.2,y1=2.3;
      for(const v of[0,1]){const P=(u,e,z)=>[m+u,t*(v?y1-e:y0+e),z];b.pen(k);for(const c of[-.325,.325])b.arch(P,c-.325,c+.325,.05,.6,c,.23,.05,.28,.2,{bk:dk,n:4});b.wall(P,-.65,.65,.6,h);b.pen(zl);b.fbox(P,-.65,.65,-.03,0,.6,.65);
        for(let f=0;f<3;f++){const z=.74+f*(h-.72)/3;for(const c of[-.42,0,.42]){b.pen('#79807a');b.wall(P,c-.115,c+.115,z-.02,z+.27,-.01);b.pen((i*7+f*3+c*5|0)%5===2?'#8f6a45':dk);b.wall(P,c-.08,c+.08,z+.01,z+.24,-.018)}}}
      const ya=t*(y0-.13),yb=t*(y1+.13),ym=(ya+yb)/2;
      for(const x of[x0,x1]){b.pen(k);b.quad([x,t*y0,-1],[x,t*y1,-1],[x,t*y1,h],[x,t*y0,h]);b.tri([x,ya,h-.06],[x,yb,h-.06],[x,ym,h+d-.02])}
      if(i%3===0){const P=b.face(i?0:Math.PI,2.612,0,ym);for(let f=0;f<4;f++)for(const c of f<3?[-.3,.3]:[0]){const z=.74+f*(h-.72)/3;b.pen('#79807a');b.wall(P,c-.115,c+.115,z-.02,z+.27);b.pen(dk);b.wall(P,c-.08,c+.08,z+.01,z+.24,-.01)}} // ramen in de eindgevels
      b.pen(i%2?da:d2);b.quad([x0-.02,ya,h-.06],[x1+.02,ya,h-.06],[x1+.02,ym,h+d],[x0-.02,ym,h+d]);b.quad([x1+.02,yb,h-.06],[x0-.02,yb,h-.06],[x0-.02,ym,h+d],[x1+.02,ym,h+d]);
      b.pen(zd);b.box(x0+.25,ym-.3*t-.08,h+.2,x0+.42,ym-.3*t+.08,h+d+.1,dk);
      for(const v of[-1,1]){const w=ym+v*t*.42;for(const g of[-.28,.28]){b.pen('#79807a');b.box(m+g-.11,w-.12,h+.05,m+g+.11,w+.12,h+.38);b.pen('#5e342c');b.taper(m+g,w,.16,.17,0,.08,h+.38,h+.56);b.pen(dk);b.wall((u,e,z)=>[m+g+u,w+v*t*(.125-e),z],-.065,.065,h+.18,h+.34)}}}
  },
  Praag(b){ // Karelsbrug met de Oude Stadsbrugtoren: 47 m boven het wegdek, 1 m = .15 eenheid. De brug is 516 x 9,5 m met 16 bogen en 30 beelden; hier 5 bogen, op halve schaal
    const st='#67605c',dk='#524b4a',li='#8f887f',ni='#352f39',le='#41444f',go='#d9ac4a',R=1.5708;b.turn(.2);
    const D=x=>1.02-.3*Math.pow(Math.min(1,Math.abs(x)/3.75),2),no=i=>{const q=Math.sin(i*12.9898)*43758.5453;return q-Math.floor(q)}; // wegdek loopt licht bol
    { // de Moldau: smalle, kronkelende strook met oevers; de buitenste bogen staan op het droge, zoals bij Kampa
      const n=24,Y=i=>-5.1+i*10.2/n,m=y=>.55*Math.sin(y*.75)+.035*y*Math.abs(y),w=y=>.02+1.53*Math.pow(Math.max(0,1-Math.pow(Math.abs(y)/5.15,2)),.6)+.1*Math.sin(y*2.7)*Math.max(0,1-Math.abs(y)/5.15),J=(i,s,o,z)=>{const y=Y(i);return[m(y)+s*(w(y)+o*(1+.35*(no(i+s*9)-.5))),y+(z<-1?Math.sign(y)*(Math.abs(y)>5?.6:0):0),z]};
      for(let i=0;i<n;i++){b.pen(i%3?'#4a8dbb':'#4486b3',MAT.glass);b.quad(J(i,-1,0,.09),J(i,1,0,.09),J(i+1,1,0,.09),J(i+1,-1,0,.09));
        for(const s of[-1,1]){b.pen(no(i*3+s)>.5?'#8b8069':'#7f765f');b.quad(J(i,s,0,.05),J(i+1,s,0,.05),J(i+1,s,.16,.2),J(i,s,.16,.2));b.pen(no(i*5+s)>.5?'#6d7748':'#65703f');b.quad(J(i,s,.16,.2),J(i+1,s,.16,.2),J(i+1,s,.6,.12),J(i,s,.6,.12));b.quad(J(i,s,.6,.12),J(i+1,s,.6,.12),J(i+1,s,1.15,-1.5),J(i,s,1.15,-1.5))}}
      for(const i of[0,n]){b.pen('#65703f');b.quad(J(i,-1,.16,.2),J(i,1,.16,.2),J(i,1,1.15,-1.5),J(i,-1,1.15,-1.5))}}
    for(let i=0;i<5;i++){const x=-3+i*1.5,w=.55,zs=.24,zt=zs+w+.05,P=b.face(R,.72);                                                    // bogen, met de zijmuur erboven tot het bolle wegdek
      b.pen(i%2?st:'#746d67');b.arch(P,-x-.75,-x+.75,-.3,zt,-x,w,-.3,zs,1.44,{two:true,n:8});b.pen(li);
      for(const e of[-.025,1.465])for(let k=0;k<8;k++){const Q=(j,r)=>P(-x-Math.cos(j/8*3.1416)*r,e,zs+Math.sin(j/8*3.1416)*r);b.quad(Q(k,w),Q(k+1,w),Q(k+1,w+.08),Q(k,w+.08))} // boogstenen
      for(let k=0;k<3;k++){const x0=x-.75+k*.5,x1=x0+.5,d0=D(x0),d1=D(x1);for(const s of[-1,1]){const y=s*.72,q=s*.79,r=s*.63;
          b.pen((k+i)%2?st:'#77706a');b.quad([x0,y,zt],[x1,y,zt],[x1,y,d1],[x0,y,d0]);
          b.pen(li);b.quad([x0,q,d0-.05],[x1,q,d1-.05],[x1,q,d1+.17],[x0,q,d0+.17]);b.quad([x0,q,d0+.17],[x1,q,d1+.17],[x1,r,d1+.17],[x0,r,d0+.17]);b.quad([x0,r,d0],[x1,r,d1],[x1,r,d1+.17],[x0,r,d0+.17]);b.quad([x0,y,d0-.05],[x1,y,d1-.05],[x1,q,d1-.05],[x0,q,d0-.05])}
        b.pen('#8d8478');b.quad([x0,-.63,d0],[x1,-.63,d1],[x1,.63,d1],[x0,.63,d0])}}
    for(let i=0;i<6;i++){const x=-3.75+i*1.5;for(const s of[-1,1]){const y=s*.72,t=s*1.2,h=.62,w=.24;                                 // pijlers met driehoekige golfbrekers
        b.pen(dk);b.quad([x-w,y,-1.5],[x,t,-1.5],[x,t,h],[x-w,y,h]);b.quad([x+w,y,-1.5],[x,t,-1.5],[x,t,h],[x+w,y,h]);b.pen(li);b.tri([x-w-.02,y,h],[x,t+s*.03,h],[x,y,h+.3]);b.tri([x+w+.02,y,h],[x,t+s*.03,h],[x,y,h+.3])}}
    const beeld=(x,s,t)=>{const z=D(x)+.17,y=s*.71,c=t%3?'#4a4444':'#5d554f';b.pen(li);b.box(x-.1,y-.09,z-.02,x+.1,y+.09,z+.16);b.pen(c);
      if(t%3===2){for(const o of[-.09,.09])b.cyl(x+o,y,z+.16,z+.42,.06,.035,5),b.ball(x+o,y,z+.45,.045,5,3);b.cyl(x,y,z+.16,z+.56,.07,.04,5);b.ball(x,y,z+.6,.05,5,3)}  // groep van drie
      else{b.cyl(x,y,z+.16,z+.5,.085,.045,6);b.ball(x,y,z+.55,.055,6,4);b.bar([x-.1,y,z+.32],[x+.1,y,z+.44],.026);if(t%3===0){b.bar([x+.1,y,z+.2],[x+.1,y,z+.72],.02);b.bar([x+.03,y,z+.62],[x+.17,y,z+.62],.02)}}}; // heilige, soms met kruis
    for(let i=0;i<10;i++)for(const s of[-1,1])beeld(-3.4+i*.755,s,i*2+(s>0?1:0));
    const raam=(P,u,w,z0,z1)=>{b.pen(ni);b.wall(P,u-w,u+w,z0,z1-w*1.5,-.012);b.tri(P(u-w,-.012,z1-w*1.5),P(u+w,-.012,z1-w*1.5),P(u,-.012,z1))};
    const toren=(X,Y,hx,hy,z0,zg,zr,poort,k)=>{                    // z0 = wegdek, zg = weergang, zr = nok; k = maat van de hoektorentjes
      const H=zg-z0,za=z0+H*.4,zb=z0+H*.72;b.pen(dk);b.box(X-hx-.05,Y-hy-.05,-1.5,X+hx+.05,Y+hy+.05,z0);
      for(let s=0;s<4;s++){const gx=s%2===0,r=gx?hx:hy,w=gx?hy:hx,P=b.face(s*R,r,X,Y);
        b.pen(st);const W=poort?.54:.4,zs=z0+.42;if(gx&&poort){b.arch(P,-w,w,z0,za,0,W,z0,zs,hx,{g:true});for(const[q,e,c]of[[.13,-.035,li],[.06,-.05,dk]])for(const t of[-1,1]){b.pen(c);b.wall(P,t*(W+q)-.035,t*(W+q)+.035,z0,zs,e);for(let i=0;i<4;i++){const f=(j,o)=>{const a=j/4*1.0472;return P(t*(-W+Math.cos(a)*(2*W+o)),e,zs+Math.sin(a)*(2*W+o))};b.quad(f(i,q-.04),f(i+1,q-.04),f(i+1,q+.04),f(i,q+.04))}}} // brede spitse poort met geprofileerde lijst
        else b.arch(P,-w,w,z0,za,0,w*.17,z0+.75,z0+H*.24,.1,{g:true,bk:ni,n:4});
        b.pen(st);b.wall(P,-w,w,za,zb);if(s===0||!gx)for(const t of[-1,1])raam(P,t*w*.42,w*.16,za+.2,zb-.2);else{b.pen(dk);b.fbox(P,-w*.32,w*.32,-.03,.02,za+.14,zb-.12);b.pen('#756849');b.wall(P,-w*.2,w*.2,za+.24,za+.56,-.045);b.pen(li);b.wall(P,-w*.2,w*.2,za+.66,zb-.24,-.045)} // kale muur; aan de brugkant de gedenkplaat van 1648
        for(let i=0;i<13;i++){const u=(no(i+s*17+hx)-.5)*1.62*w,z=i<8?za+.1+no(i*3+s)*(zb-za-.35):za-.12-no(i*7+s)*.3,q=.07+no(i*5+s)*.07;if(i<8&&Math.abs(u)<w*.36&&gx&&s)continue;b.pen(i%3?(i%2?'#7f776e':'#5e5753'):'#8d8070');b.wall(P,u-q,u+q,z,z+.09,-.008)} // losse lichte en donkere blokken
        b.pen(st);const m=poort?6:4;for(let i=0;i<m;i++){const c=2*w/m;b.arch(P,-w+i*c,-w+(i+1)*c,zb,zg,-w+(i+.5)*c,c*.33,zb+.26,zg-c*.6-.3,.07,{g:true,bk:i%m===1||i%m===m-2?'#8f8a86':dk,n:4})}b.pen(li);b.fbox(P,-w,w,-.04,.02,zb+.13,zb+.2);b.fbox(P,-w,w,-.04,.02,zg-.27,zg-.21); // bovenste verdieping: blind maaswerk met vensters
        if(s===0){b.pen(li);for(const u of[-.62,0,.62]){const p=P(u*w/.92,-.05,0);b.cyl(p[0],p[1],za+.3+(u?0:.12),za+.68+(u?0:.12),.075,.05,5);b.ball(p[0],p[1],za+.74+(u?0:.12),.055,5,3)}}  // Karel IV, Wenceslaus en Sint-Vitus
        b.pen(li);for(const z of[za,zb])b.fbox(P,-w-.05,w+.05,-.055,.02,z-.045,z+.045);
        b.pen(dk);for(const t of[-1,1])b.fbox(P,t*w-.09,t*w+.09,-.07,.03,z0,zg-.1)}
      const gx=hx+.13,gy=hy+.13;b.pen(li);b.taper(X,Y,hx,hy,gx,gy,zg-.16,zg);b.pen(st);b.box(X-gx,Y-gy,zg,X+gx,Y+gy,zg+.14);
      for(let s=0;s<4;s++){const r=s%2?gy:gx,w=s%2?gx:gy,P=b.face(s*R,r,X,Y),n=Math.round(w*4.4);for(let i=0;i<n;i++){const u=-w+(i+.5)*2*w/n;b.pen(i%2?st:li);b.fbox(P,u-w/n*.62,u+w/n*.62,0,.09,zg+.14,zg+.32)}}          // kantelen
      for(const x of[-1,1])for(const y of[-1,1]){const a=X+x*(gx-.07),c=Y+y*(gy-.07),q=.17*k,h=(zr-zg);b.pen(st);b.cyl(a,c,zg-.85,zg-.65,.05,q,8,false);b.cyl(a,c,zg-.65,zg+h*.14,q,q,8,false);b.pen(ni);for(let i=0;i<4;i++)b.wall(b.face(i*R+.3927,q*.95+.012,a,c),-.03,.03,zg-.5,zg-.12);
        b.pen(li);b.cyl(a,c,zg+h*.13,zg+h*.17,q+.035,q+.035,8);b.pen(le);b.cyl(a,c,zg+h*.17,zg+h*.56,q+.02,0,8,false);b.pen(go,MAT.metal);b.bar([a,c,zg+h*.54],[a,c,zg+h*.66],.025);b.ball(a,c,zg+h*.6,.05,5,3)}
      const h=zr-zg;b.pen(le);b.taper(X,Y,hx-.06,hy-.06,.04,hy*.42,zg+.14,zr);b.pen('#353845');b.box(X-.06,Y-hy*.44,zr-.04,X+.06,Y+hy*.44,zr+.04);                                             // wigvormig leien dak, nok dwars op de brug
      for(const s of[-1,1]){b.pen(go,MAT.metal);b.bar([X,Y+s*hy*.4,zr],[X,Y+s*hy*.4,zr+.5*k],.03,4,.015);b.ball(X,Y+s*hy*.4,zr+.17,.055,6,4)
        for(const[f,m]of[[.2,2],[.48,1]])for(let i=0;i<m;i++){const x=X+s*(hx-.06)*(1-f),y=Y+(i-(m-1)/2)*hy*.7,z=zg+.14+h*f;b.pen(dk);b.box(x-.12,y-.08,z-.08,x+.12,y+.08,z+.15);b.pen(le);b.roof(x-.13,y-.1,x+.13,y+.1,z+.15,.13)}}}; // dakkapellen
    toren(4.55,0,.78,.92,.72,4.78,7.4,true,1);b.pen(dk);b.box(4.75,.9,-1.5,5.3,1.22,4.1);b.pen(le);b.taper(5.03,1.06,.3,.18,.05,.03,4.1,4.55);b.pen(ni);for(let i=0;i<5;i++)b.box(5.0,1.2,1.1+i*.6,5.07,1.232,1.4+i*.6); // met traptorentje aan de zuidkant
    toren(-4.6,-1.2,.55,.6,.5,3.95,6.05,false,.8);                 // Kleine Zijde: hoge toren (43,5 m) en de lage Judithtoren met de poort ertussen, iets verkleind
    {const X=-4.6,Y=1.08,x=.45,y=.44;b.pen('#857a6e');b.box(X-x,Y-y,-1.5,X+x,Y+y,2.6);b.pen(dk);for(const p of[-1,1])for(const q of[-1,1])b.box(X+p*x-.07,Y+q*y-.07,-1.5,X+p*x+.07,Y+q*y+.07,2.55);b.pen(li);for(const z of[1.05,1.85,2.55])b.box(X-x-.05,Y-y-.05,z,X+x+.05,Y+y+.05,z+.08);b.pen(ni);for(let s=0;s<4;s++)for(const z of[.6,1.3,2.05])for(const u of[-.2,.2])b.wall(b.face(s*R,(s%2?y:x)+.012,X,Y),u-.065,u+.065,z,z+.3);
      b.pen('#6e4238');b.taper(X,Y,x+.06,y+.06,.05,.16,2.63,3.6);b.pen(go,MAT.metal);b.bar([X,Y,3.55],[X,Y,3.95],.03);
      const P=b.face(0,.3,X,0),Q=b.face(0,.3,X,0);b.pen(st);b.arch(Q,-.66,.66,.4,1.95,0,.42,.4,1.02,.6,{g:true,two:true});b.pen(li);b.fbox(P,-.66,.66,-.05,.65,1.95,2.03);for(let i=0;i<4;i++)b.fbox(P,-.57+i*.33,-.41+i*.33,0,.6,2.03,2.2)}
    for(const s of[-1,1]){const a=s*3.75,c=s*(s>0?5.4:5.2),e=s*6.05,z=D(a);b.pen(dk);b.box(Math.min(a,c),-.8,-1.5,Math.max(a,c),.8,z-.02,'#8d8478');b.pen('#8d8478');b.quad([c,-.7,z-.02],[c,.7,z-.02],[e,.7,-.05],[e,-.7,-.05]);b.pen(st);for(const y of[-.7,.7]){b.tri([c,y,z-.02],[c,y,-1.5],[e,y,-1.5]);b.tri([c,y,z-.02],[e,y,-1.5],[e,y,-.05])}b.quad([e,-.7,-1.5],[e,.7,-1.5],[e,.7,-.05],[e,-.7,-.05])} // opritten
    for(const[x,y,r]of[[-3.2,1.75,.3],[-3.6,2.35,.36],[-3.1,2.9,.28],[-3.35,-2.3,.32],[-2.9,-3.1,.28],[3.3,2.1,.3],[3.0,2.9,.26]]){b.pen('#5b4636');b.cyl(x,y,-.8,.45,.06,.05,5,false);b.pen('#4f6238',MAT.leaf);b.ball(x,y,.68,r,7,4,1.15)} // bomen van Kampa
    b.beacon=null;
  },
  Bratislava(b){ // Burcht: witte vierkante burcht (80 x 95 m) rond een binnenplaats, Kroontoren zuidwest 47 m; 1 m = .07 eenheid. De 85 m hoge heuvel is ingekort tot 25 m
    const M=.07,wa='#c6c1b9',wb='#bdb8b1',li='#d3cec5',rf='#96503d',rd='#854536',ra='#4a4552',R=1.5708,Z=25,X=40,Y=46,G=17,E=Z+25,c0=Math.cos(.1),s0=Math.sin(.1);b.at(p=>[(p[0]*c0-p[1]*s0)*M,(p[0]*s0+p[1]*c0)*M,p[2]*M]);
    const n=30,no=(i,j)=>{const x=Math.sin(((i%n)+1)*12.9898+j*78.233)*43758.5453;return x-Math.floor(x)},A=[[-21.4,85,85],[1,81,82],[8,74,75],[14,68,69],[20,64,65],[Z,59,62]],K=['#6b7446','#66703f','#5f6a3c','#77735a','#6c7346'];
    const Q=(i,j)=>{const[z,a,c]=A[j],t=i/n*6.28319,f=1+(j<5?(no(i,j)-.5)*.1:0);return[Math.cos(t)*a*f,Math.sin(t)*c*f,z+(j>0&&j<5?(no(i,j+7)-.5)*4:0)]};
    for(let j=0;j<5;j++)for(let i=0;i<n;i++){const rots=j>0&&j<4&&no(i,j+20)>(i>3&&i<13?.35:.8);b.pen(rots?(i%2?'#8b8375':'#7b7468'):K[(j+(no(i,j+3)>.6?1:0))%5]);const a=Q(i,j),c=Q(i+1,j),d=Q(i+1,j+1),e=Q(i,j+1);b.tri(a,c,d);b.tri(a,d,e)} // heuvel: gras met kale rots aan de Donaukant
    b.pen('#77794f');for(let i=0;i<n;i++)b.tri([0,0,Z],Q(i,5),Q(i+1,5));
    const muur=(r,s,z0,z1,g)=>{for(let i=0;i<n;i++){if(g(i))continue;const p=(i,k)=>{const t=i/n*6.28319;k*=1+(no(i,1)-.5)*.09;return[Math.cos(t)*r*k,Math.sin(t)*s*k]},a=p(i,1),c=p(i+1,1),d=p(i+1,.965),e=p(i,.965);b.pen(i%3?'#8d877d':'#827b71');b.quad([...a,z0],[...c,z0],[...c,z1],[...a,z1]);b.quad([...d,z0],[...e,z0],[...e,z1],[...d,z1]);b.pen('#a59e93');b.quad([...a,z1],[...c,z1],[...d,z1],[...e,z1])}}; // vestingmuren
    muur(61,64,Z-7,Z+3.5,i=>i===6);muur(74.5,76,2,13.5,i=>i<2||i>15);
    const huis=(P,u0,u1,m,z0,z1,rij,e0)=>{const w=(u1-u0)/m;b.pen(wa);b.wall(P,u0,u1,z0,z1);b.pen(li);b.fbox(P,u0,u1,-.9,.1,z1-1.4,z1);b.fbox(P,u0,u1,-.5,.1,z0+6.4,z0+7.1);
      for(let i=0;i<m;i++){const u=u0+(i+.5)*w;rij.forEach(([z,h],j)=>{b.pen(li);b.fbox(P,u-1.7,u+1.7,-.45,.1,z0+z+h,z0+z+h+.7);b.pen((i*7+j*5+m+(e0||0))%11===0?'#d9943c':ra,(i*7+j*5+m+(e0||0))%11===0?MAT.glow:0);b.wall(P,u-1,u+1,z0+z,z0+z+h,-.15)})}}; // gevel met rijen ramen
    const rij=[[2.2,2.4],[8.6,3.6],[14.6,3.4],[20.3,2.2]];
    for(let s=0;s<4;s++){const r=s%2?Y:X,w=s%2?X:Y;huis(b.face(s*R,r),-w,w,s%2?11:13,Z-1,E,rij,s);huis(b.face(s*R,-(r-G)),-(w-G),w-G,s%2?8:10,Z,E,rij,s+3)}
    for(let s=0;s<4;s++){const r=s%2?Y:X,w=s%2?X:Y,P=b.face(s*R,r),m=8,g=G-8;b.pen(s%2?rf:rd);b.quad(P(-w-1,-1,E),P(w+1,-1,E),P(w-m,m,E+10.5),P(-w+m,m,E+10.5));b.pen(s%2?rd:rf);b.quad(P(-w+m,m,E+10.5),P(w-m,m,E+10.5),P(w-G,G,E),P(-w+G,G,E)); // schilddaken rond de binnenplaats
      const q=5;for(let i=0;i<q;i++){const u=(i-(q-1)/2)*w*.3,z=E+2.2;b.pen(wa);b.fbox(P,u-1.1,u+1.1,.6,4.5,z-1.2,z+1.4);b.pen(rd);b.quad(P(u-1.5,.3,z+1.2),P(u,.3,z+2.7),P(u,6,z+2.7),P(u-1.5,6,z+1.2));b.quad(P(u+1.5,.3,z+1.2),P(u,.3,z+2.7),P(u,6,z+2.7),P(u+1.5,6,z+1.2))}
      b.pen('#a59c90');for(const u of[-.55,.5])b.fbox(P,u*w-1,u*w+1,m-1,m+1,E+6,E+11.5)} // schoorstenen
    b.pen('#a39b8c');b.wall((u,e,z)=>[u,z-0,Z+.15],-(X-G),X-G,-(Y-G),Y-G);b.pen('#7d8288');b.cyl(0,4,Z,Z+1.4,2.6,2.6,10); // binnenplaats met put
    const tor=(x,y,h,t,o,tip)=>{const a8=h*.74,P8=s=>b.face(s*.7854,a8*.9239,x,y);                // toren: vierkant met vier frontons, achtkant, steile spits
      for(let s=0;s<4;s++){const P=b.face(s*R,h,x,y);b.pen(s%2?wa:wb);b.wall(P,-h,h,Z-3,t);b.pen(li);b.fbox(P,-h-.7,h+.7,-1,.1,t-1.2,t+.2);b.fbox(P,-h,h,-.45,.1,E-1.4,E-.4);for(const q of[-1,1])b.fbox(P,q*(h-.8)-.8,q*(h-.8)+.8,-.4,.1,Z-1,t-1.2);
        const g=h*.5;b.pen(wa);b.tri(P(-h,-.3,t),P(h,-.3,t),P(0,-.3,t+g));b.pen(li);for(const q of[-1,1]){b.quad(P(q*(h+.9),-1,t),P(0,-1,t+g+.9),P(0,h*.5,t+g+.9),P(q*(h+.9),h*.5,t));b.quad(P(q*(h+.9),-1,t),P(0,-1,t+g+.9),P(0,-1,t+g-.3),P(q*(h-1),-1,t))}
        b.pen(ra);for(const z of[4,11,18])b.wall(P,(z===11?-.4:.35)*h-.8,(z===11?-.4:.35)*h+.8,Z+z,Z+z+2.2,-.15);b.wall(P,-1.1,1.1,E+1.6,E+4.6,-.15)}
      const a8k=k=>[...Array(8)].map((_,i)=>[x+Math.cos(i*.7854)*(a8+k),y+Math.sin(i*.7854)*(a8+k)]);b.pen(wa);b.slab(a8k(0),t,o);b.pen(li);b.slab(a8k(.7),o-1,o);b.pen(ra);for(let s=0;s<8;s++)b.wall((u,e,z)=>{const p=b.face((s+.5)*.7854,a8*.9239,x,y)(u,e,z);return p},-.8,.8,o-3.4,o-1.6,-.15);
      b.pen(rf);b.slab(a8k(1.1),o,tip,.02);b.pen('#d2a94e',MAT.metal);b.bar([x,y,tip-.5],[x,y,tip+3],.45)};
    tor(-X+6.5,Y-6.5,8.8,E+5,E+11.5,Z+48);for(const[x,y]of[[1,1],[1,-1],[-1,-1]])tor(x*(X-4.4),y*(Y-4.4),6.4,E+4,E+9,Z+43);
    {const P=b.face(R,Y);b.pen(li);b.fbox(P,-5.5,5.5,-1.6,.1,Z-1,Z+9.5);b.pen('#4d4038');b.wall(P,-2.2,2.2,Z,Z+5.5,-1.75);b.pen(li);b.tri(P(-6,-1.2,Z+9.5),P(6,-1.2,Z+9.5),P(0,-1.2,Z+12.5));b.pen('#a79d8d');b.quad([-3,Y+1.5,Z+.2],[3,Y+1.5,Z+.2],[3,60,Z+.2],[-3,60,Z+.2])}
    for(const[x,y,h,z]of[[-8,60,3,Z+4],[8,60,3,Z+4],[47,55,7,Z-2]]){b.pen('#8d877d');b.box(x-h,y-h,z-26,x+h,y+h,z);b.pen('#a59e93');b.box(x-h-.4,y-h-.4,z-1.2,x+h+.4,y+h+.4,z);b.pen(ra);b.wall(b.face(R,h+.1,x,y),-.8,.8,z-6,z-3.6);b.pen(rf);b.taper(x,y,h+.9,h+.9,.2,.2,z,z+h*1.15)} // poortpijlers en de vierkante stenen toren op de zuidoosthoek
    for(const[t,r]of[[2.55,60],[-.6,60],[-2.3,60]]){const x=Math.cos(t)*r,y=Math.sin(t)*r*1.05;b.pen('#8d877d');b.cyl(x,y,Z-10,Z+5.5,5,4.6,10);b.pen(rd);b.cyl(x,y,Z+5.5,Z+10.5,5.4,0,10)} // ronde kanontorens
    for(let i=0;i<54;i++){const t=no(i%n,41+(i/n|0))*6.28,r=65+no(i%n,42+(i/n|0))*15,z=r<69?16:r<74?9:3;const x=Math.cos(t)*r,y=Math.sin(t)*r*1.02;b.pen(['#46592f','#51653a','#5d6a38'][i%3],MAT.leaf);b.ball(x,y,z+3,4+no(i%n,43)*1.6,6,4,1.1)}
  },
  Budapest(b){ // Parlement: 268 x 123 m, koepel 96 m; 1 m = .054 eenheid, vleugels ingekort tot 214 m. Maten van de gevel geteld op de foto vanaf de Donau (westkant)
    const M=.054,st='#aaa49b',sb='#9e988f',li='#bfb9af',ni='#47414c',rf='#75403a',rd='#653a38',go='#d2a94e',R=1.5708,c0=Math.cos(1.45),s0=Math.sin(1.45);b.at(p=>[(p[0]*c0-p[1]*s0)*M,(p[0]*s0+p[1]*c0)*M,(p[2]+8)*M]); // 8 m terras: aan de westkant loopt de kaart op
    const F=(s,r,x=0,y=0)=>b.face(s*R,r,x,y),punt=(x,y,z,r,h)=>{b.pen(li);b.cyl(x,y,z,z+h,r,0,4,false)};                    // pinakel
    const raam=(P,u,w,z0,z1,m)=>{b.pen(m?'#d9943c':ni,m?MAT.glow:0);const h=w*1.25;b.wall(P,u-w,u+w,z0,z1-h,-.12);b.wall((q,e,z)=>P(z>z1-h+.01?u+(q-u)*.66:q,e,z),u-w,u+w,z1-h,z1-h*.38,-.12);b.tri(P(u-w*.66,-.12,z1-h*.38),P(u+w*.66,-.12,z1-h*.38),P(u,-.12,z1))};
    let t=0;const gevel=(P,u0,u1,m,z0,z1,rij,pin=1)=>{const w=(u1-u0)/m;b.pen(st);b.wall(P,u0,u1,z0,z1);b.pen(li);b.fbox(P,u0,u1,-1,.6,z1-1.2,z1+1);if(pin&&z0<9)b.fbox(P,u0,u1,-.8,.1,12.2,13.3); // travee: galerijboog, hoge ramen, steunbeer met pinakel, topgeveltje
      for(let i=0;i<m;i++){const u=u0+(i+.5)*w;t++;rij.forEach(([a,c,q],j)=>raam(P,u,w*q,a,c,j===1&&t%7===3));if(pin){b.pen(li);b.tri(P(u-w*.45,-.4,z1+.8),P(u+w*.45,-.4,z1+.8),P(u,-.4,z1+4.6))}}
      if(pin)for(let i=0;i<=m;i++){const u=u0+i*w,p=P(u,-.7,0);b.pen(sb);b.wall(P,u-.8,u+.8,z0,z1,-1.5);for(const q of[-.8,.8])b.quad(P(u+q,-1.5,z0),P(u+q,.1,z0),P(u+q,.1,z1),P(u+q,-1.5,z1));punt(p[0],p[1],z1,1.3,7.5)}};
    const W=[[4,11.6,.37],[15,22.8,.27]],W3=[[4,11,.27],[14.6,20.6,.25],[22.4,27.4,.22]];
    const kap=(X,Y,a,c,z,h,k,col=rf)=>{b.pen(col);b.taper(X,Y,a,c,a-k,c-k,z,z+h,rd);b.pen(li);for(const[p,q,d,e]of[[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]])b.bar([X+p*(a-k),Y+q*(c-k),z+h+.4],[X+d*(a-k),Y+e*(c-k),z+h+.4],.6,3)}; // steil schilddak met kam
    const spits=(x,y,r,z0,z1,top,col=rf,vol=1)=>{b.pen(st);for(let s=0;s<4;s++){const P=F(s,r,x,y);b.pen(st);b.wall(P,-r,r,z0,z1);raam(P,0,r*.42,z1-(vol?8:6),z1-1.2,0);if(r>3.9)for(const[c,d]of[[4,11],[14.6,20.6],[24,31]])raam(P,0,r*.3,c,d,0);b.pen(li);b.wall(P,-r-.5,r+.5,z1-.9,z1+.1,-.5);if(vol){b.wall(P,-r-.4,r+.4,z1-10.4,z1-9.4,-.4);b.tri(P(-r,-.3,z1),P(r,-.3,z1),P(0,-.3,z1+r*1.9));punt(x+(s&1?1:-1)*r,y+(s&2?1:-1)*r,z1-1,1,Math.max(6,(top-z1)*.5))}}
      b.pen(col);b.cyl(x,y,z1,top-1,r*1.15,.3,8,false);b.pen(go,MAT.metal);b.cyl(x,y,top-1.5,top+2,.45,0,4,false)}; // torentje met spits
    b.pen('#7d776f');b.box(-111,-40,-37,111,44,-3.5,'#948d82');b.box(-34,-60,-37,34,56,-3.5,'#948d82');b.pen('#8a847b');b.box(-109,-38,-37,109,42,1.6,'#9c958a');b.box(-32,-60,-37,32,54,1.6,'#9c958a');
    for(const s of[-1,1]){const X=s*53,m=(a,c)=>s<0?[-c,-a]:[a,c],[k0,k1]=m(80,107),[w0,w1]=m(28,80),K=(k0+k1)/2;
      for(const[q,y]of[[1,33],[3,-31]]){const P=F(q,Math.abs(y),0,0),u0=q===1?-w1:w0,u1=q===1?-w0:w1;gevel(P,u0,u1,11,0,25,W);gevel(F(q+2,15-Math.abs(y)),-u1,-u0,6,0,25,W,0);                             // lange vleugels met galerij
        b.pen(rf);b.roof(w0,Math.min(y,y-Math.sign(y)*15),w1,Math.max(y,y-Math.sign(y)*15),25,7)}
      b.pen('#5b4c4a');b.box(w0,-17,0,w1,19,20);                                                                                    // daken rond de lichthoven
      for(let q=0;q<4;q++){gevel(F(q,q%2?36.5:13.5,K,1),q%2?-13.5:-36.5,q%2?13.5:36.5,q%2?4:7,0,28.5,W3,q%2||(q===0)===(s>0)?1:0)}kap(K,1,13,36,28.5,7.5,5);     // eindpaviljoen
      for(const y of[-35.5,37.5])for(const x of[-12.5,12.5])spits(K+x,y,2,27,33,45,rd,0);
      for(let q=0;q<4;q++)gevel(F(q,q%2?22:15.5,X,1),q%2?-15.5:-22,q%2?15.5:22,q%2?5:7,20,40.5,[[30,38,.27]]);kap(X,1,15,21.5,40.5,8,6);                           // zaal van Hogerhuis en Lagerhuis
      for(const y of[-21,23])for(const x of[-14.5,14.5])spits(X+x,y,2.6,20,45,60,rd)}
    gevel(F(1,46),-28,28,9,0,30,W3);gevel(F(3,46),-28,28,7,0,30,W3);for(const q of[0,2]){gevel(F(q,28),32,46,2,0,30,W3);gevel(F(q,28),-46,-31,2,0,30,W3);b.pen(st);b.wall(F(q,28),-32,32,20,30.5)}kap(0,0,27.6,45.6,30,6,13); // middenbouw
    for(const q of[0,2,3])gevel(F(q,q===3?55:11),q===3?-11:(q?44:-55),q===3?11:(q?55:-44),q===3?3:2,0,24,W);b.pen(rf);b.roof(-11,-55,11,-40,24,9);b.pen('#a8a196');for(let i=0;i<5;i++)b.box(-13-i*1.3,-57-i*1.5,-37,13+i*1.3,-54,6-i*1.1); // hoofdingang op het Kossuthplein met trappen
    for(const s of[-1,1]){spits(s*23,46.5,4,0,45,46,li);spits(s*23,46.5,2.7,45,55,72,li);spits(s*23,-46,3.4,0,43,58,li)}
    const kr=(s,r)=>[Math.cos(s*.3927)*r,Math.sin(s*.3927)*r];b.pen(sb);b.cyl(0,0,28,44,16.5,16.5,16);b.pen(st);b.cyl(0,0,44,54,12.4,12.4,16,false);  // koepel: zestienhoek, onderste ring 33 m, bovenste 25 m
    for(let s=0;s<16;s++){const P=b.face((s+.5)*.3927,16.5*.981),Q=b.face((s+.5)*.3927,12.4*.981);raam(P,0,1.5,35,43,s%4===1);b.pen(li);b.wall(P,-3.3,3.3,43.2,44.4,-.4);b.tri(P(-3.2,-.4,44.4),P(3.2,-.4,44.4),P(0,-.4,50));raam(Q,0,1.05,46.5,52,0);b.pen(li);b.wall(Q,-2.6,2.6,52.6,54,-.5);b.tri(Q(-2.3,-.5,54),Q(2.3,-.5,54),Q(0,-.5,57.4));
      const[x,y]=kr(s,17.6);b.pen(sb);b.bar([x,y,30],[x,y,45],1.1,4);b.bar([x,y,44],[...kr(s,12.6),50.5],.7,3);punt(x,y,44.5,1.5,11)}                      // luchtbogen en pinakels
    const pr=[[12.4,53.5],[12.5,56],[12,60],[10.6,64],[8.2,67.5],[4.6,70.2],[2.6,71]];b.lathe(0,0,pr,16,(i,j)=>i&1?'#7d443c':'#6e3a36');
    b.pen('#a08d7c');for(let s=0;s<16;s++)for(let j=0;j<pr.length-1;j++){const c=(q,k)=>{const a=s*.3927+q/pr[k][0],r=pr[k][0]+.35;return[Math.cos(a)*r,Math.sin(a)*r,pr[k][1]]};b.quad(c(-.45,j),c(.45,j),c(.45,j+1),c(-.45,j+1))} // zestien ribben
    b.pen('#8a7a70');b.cyl(0,0,70.4,71.6,4,4,8);b.pen(rd);b.cyl(0,0,71.6,78,2.5,2,8,false);b.pen('#a08d7c');b.cyl(0,0,77.6,78.5,3,3,8);for(let s=0;s<8;s++){const[x,y]=kr(s*2,3.3);punt(x,y,71.6,.7,8.5)}
    b.pen(rd);b.cyl(0,0,78.5,93.5,2.2,.35,8,false);b.pen(go,MAT.metal);b.ball(0,0,87,1.1,6,4);b.cyl(0,0,92.5,96,.6,0,4,false);b.beacon=[0,0,105*M];
  }
};
/* Straal rond het midden die vrij blijft van huisjes en bomen */
const VRIJ={Dom:2.9,Parijs:4,Rome:6,Londen:6.3,Brussel:4.6,Berlijn:6.1,Athene:6.2,Moskou:4.1,Wenen:4.3,Bern:3.9,Praag:6.3,Bratislava:6.4,Budapest:6.5};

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
