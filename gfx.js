/* Topo Chopper: WebGL2-renderer ("mooi beeld"). Draait bovenop de wereld uit index.html (hoogte, kleur, landbedekking).
   Alles uit, geen WebGL2 of context kwijt: dan tekent de klassieke voxel-renderer in index.html.
   Zelfde projectie als de klassieke renderer (y-shear, K=192, 384x216), zodat heli, HUD en landen kloppen.
   Passes: spiegeling -> landschap (raymarch door de hoogtekaart, eigen diepte) -> stad-sprites -> wolken en lichtstralen
   -> samenvoegen + bewegingsonscherpte -> eindbeeld (heli, gloed, kleur, dithering). HDR in RGB10_A2 met wortelcodering. */
'use strict';
const FXLIST=[ // sleutel, naam, uitleg
  ['erosion','EROSIE','Regen en ijs slijten dalen en ribbels in de bergen (erosion noise).'],
  ['pbr','MATERIALEN','Rots, sneeuw en versleten metaal gedragen zich als echt materiaal (PBR materials).'],
  ['wave','GOLVEN','De zee golft, schittert en schuimt langs de kust (wave shader).'],
  ['atmos','AVONDNEVEL','De lucht kleurt de verte: oranje bij de zon, paars ervandaan (atmospheric scattering).'],
  ['cloud','WOLKEN','Echte wolken waar je doorheen kunt vliegen (volumetric clouds).'],
  ['blur','BEWEGING','Snelle bochten vegen het beeld een beetje uit, zoals in een film (motion blur).'],
  ['grade','FILMKLEUR','Warme lichten, koele schaduwen en donkere hoeken (color grading).'],
  ['noise','GRONDDETAIL','Berekende ruis geeft akkers, bos en rots fijne vlekjes (procedural noise).'],
  ['normal','RELIËF','Kleine bobbels vangen licht zonder dat de grond echt bobbelt (normal maps).'],
  ['rough','GLANS','Gladde dingen glimmen, ruwe dingen niet (roughness).'],
  ['ao','HOEKSCHADUW','Dalen en hoekjes krijgen minder licht en worden donkerder (ambient occlusion).'],
  ['hdri','HEMELLICHT','Een extra felle lucht verlicht ook het landschap (HDRI sky).'],
  ['shadow','SCHADUW','Bergen, steden en wolken werpen zachte schaduwen (soft shadows).'],
  ['refl','SPIEGELING','Bergen en steden spiegelen in het water (planar reflection).'],
  ['sss','DOORSCHIJNEN','Zonlicht schijnt door bladeren, sneeuw en ondiep water (subsurface scattering).'],
  ['part','DEELTJES','Stof, spetters, sneeuwvlokken en rook rond de heli (particles).'],
  ['vol','LICHTSTRALEN','Zonnestralen vallen zichtbaar langs bergen en wolken (volumetric light).']
];
const GFX=(()=>{
  const fx={};FXLIST.forEach(f=>fx[f[0]]=true);
  let gl=null,cv=null,lost=false,ok=false,W0=null,dirty=false,H=null,HW=0,HH=0,hTop=26,nz3=null;
  let P={},T={},F={},scale=2,vao=null,envOK=false,hel=null,heliKey='',fps=0;
  const SL=.35,N3=64,CB=11,CT=20; // zonhelling; wolkenlaag van CB tot CT eenheden hoog
  const sprT=new Map();
  const wantGL=()=>FXLIST.some(f=>f[0]!=='part'&&fx[f[0]]);
  const isOn=()=>ok&&!lost&&wantGL()&&!!W0;

  /* ---------- GLSL ---------- */
  const VS=`#version 300 es
  void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
  const HEAD=`#version 300 es
  precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;
  uniform vec3 uCam;uniform vec2 uF,uRes,uMap;uniform float uHz,uRoll,uT,uTop,uKp;uniform vec3 uHp;uniform vec2 uHf;
  uniform sampler2D uH,uAlb,uC1,uC2,uSh,uMx,uNz,uEnv,uSky;uniform sampler3D uN3;
  uniform bool ${FXLIST.map(f=>'fx_'+f[0]).join(',')};
  const float FAR=440.,MG=60.,DMAX=460.,SL=${SL},CB=${CB}.,CT=${CT}.;const vec3 SUN=normalize(vec3(-1.,0.,SL));
  vec3 enc(vec3 c){return sqrt(clamp(c,0.,8.)/8.);} vec3 dec(vec3 c){return c*c*8.;}
  vec3 lin(vec3 c){return pow(c,vec3(2.2));}
  vec2 Rv(){return vec2(-uF.y,uF.x);}
  vec2 pix(){vec2 q=gl_FragCoord.xy/uRes*vec2(384.,216.);return vec2(q.x,216.-q.y);}
  vec3 ray(vec2 q){float dx=q.x-192.;return vec3(uF+Rv()*dx/192.,(uHz+dx*uRoll-q.y)/192.);}
  float bayer(vec2 p){ivec2 i=ivec2(p)&3;int v=((i.x^i.y)&1)<<3|(i.y&1)<<2|((i.x^i.y)>>1&1)<<1|(i.y>>1&1);return (float(v)+.5)/16.;}
  float hsh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float stap(float x,float n){return floor(x*n+.5)/n;} // licht in stappen, zoals de klassieke renderer
  vec2 snap(vec2 p){return (floor(p*4.)+.5)/4.;}
  float hgt(vec2 p){return textureLod(uH,((p+MG)*2.+.5)/(uMap*2.),0.).r;}
  vec2 cuv(vec2 p){return(p+MG+.5)/uMap;}
  bool inMap(vec2 p){vec2 q=p+MG;return all(greaterThan(q,vec2(1.)))&&all(lessThan(q,uMap-2.));}
  const vec3 FOGC=vec3(.845,.311,.212);
  float sunAz(vec2 d){return dot(normalize(d),vec2(-1.,0.));}
  vec3 haze(vec2 d){if(!fx_atmos)return FOGC;float a=sunAz(d)*.5+.5;
    return mix(vec3(.25,.15,.38),mix(vec3(.62,.24,.33),vec3(.98,.40,.17),smoothstep(.72,1.,a)),smoothstep(.05,.85,a));}
  float fogAmt(float z,float h){
    if(!fx_atmos)return pow(clamp((z-90.)/350.,0.,1.),.8);
    float f=1.-exp(-pow(z*.0052,1.7)*exp(-max(h,0.)*.022));return max(f,smoothstep(300.,436.,z));}
  vec3 fog(vec3 c,vec2 d,float z,float h){float f=fogAmt(z,h);
    if(fx_atmos)c*=mix(vec3(1.),vec3(.96,.86,.9),f);   // blauw/groen dooft het eerst uit
    return mix(c,haze(d),f);}
  vec2 envUV(vec3 d){return vec2(atan(d.x,-d.y)/6.2831853,clamp(atan(d.z,length(d.xy))/1.5707963,.004,.996));}
  vec3 env(vec3 d,float l){
    if(fx_hdri)return dec(textureLod(uEnv,envUV(d),l).rgb);
    float s=clamp(d.z/length(d.xy)*192.,0.,218.);return lin(textureLod(uSky,vec2(atan(d.x,-d.y)/6.2831853,(220.-s)/330.),0.).rgb);}
  vec3 ambient(vec3 n){
    if(!fx_hdri)return vec3(.40,.36,.47);
    vec3 e=dec(textureLod(uEnv,envUV(vec3(n.xy,max(n.z*.8,.15))),6.).rgb);return e*.72+vec3(.12,.13,.22)*(.6+.4*n.z)+vec3(.05);}
  float cov(vec2 p){return textureLod(uNz,p*.0021+vec2(uT*.0004,.3),0.).r;}
  float cden(vec3 p,bool fine){
    float h=(p.z-CB)/(CT-CB);if(h<0.||h>1.)return 0.;
    float c=cov(p.xy);if(c<.44)return 0.;
    vec3 q=vec3(p.xy*.0135+vec2(uT*.0025,0.),p.z*.034);
    vec2 a=textureLod(uN3,q,0.).rg;float n=a.r;
    if(fine)n-=(1.-textureLod(uN3,q*3.7+vec3(uT*.004),0.).g)*.17;
    float pr=smoothstep(0.,.18,h)*(1.-smoothstep(.35,1.,h));
    return clamp((n*pr-(.80-smoothstep(.44,.66,c)*.46))*4.,0.,1.);}
  float cshade(vec3 p){ // schaduw van de wolkenlaag op punt p
    if(!fx_cloud||p.z>CT)return 1.;float t=(mix(CB,CT,.4)-p.z);if(t<0.)return 1.;
    return 1.-.55*cden(vec3(p.x-t/SL,p.y,mix(CB,CT,.4)),false);}
  float shade0(vec2 p,float h){
    if(!inMap(p))return 1.;vec2 s=textureLod(uSh,cuv(p),0.).rg;return 1.-smoothstep(.1,1.7+s.g*.03,s.r-h);} // diepte onder de schaduwgrens: lage heuvels geven een zweem, bergen een volle schaduw
  float sunSh(vec3 p){return mix(.30,1.,shade0(p.xy,p.z))*mix(.55,1.,cshade(p));} // hemellicht vult schaduw op: nooit zwart
  float heliSh(vec2 p){ // schaduw van de heli: romp, staart en rotorschijf; schuift met de hoogte van de zon af
    vec2 q=p-uHp.xy;q.x-=min(uHp.z*.42,5.);if(dot(q,q)>16.)return 0.;
    q.x/=1.+min(uHp.z*.05,.45);float w=.16+uHp.z*.05;vec2 r=vec2(dot(q,vec2(-uHf.y,uHf.x)),dot(q,uHf));
    float b=1.-smoothstep(1.-w*1.4,1.+w*1.4,length((r-vec2(0.,.2))/vec2(.78,1.05)));
    b=max(b,(1.-smoothstep(.04,.06+w*.6,abs(r.x)))*smoothstep(-1.9-w,-1.7+w,r.y)*(1.-smoothstep(-.2,.2,r.y))*.6);
    b=max(b,(1.-smoothstep(1.9-w,1.9+w,length(r)))*.5);
    return b*mix(.68,.36,clamp(uHp.z/14.,0.,1.));}
  `;
  const MARCH=`
  // snijpunt van straal o+d*z met het landschap; z = diepte langs de kijkrichting. -1 = lucht. Water (hoogte 0) wordt exact berekend.
  float march(vec3 o,vec3 d,float z,int N){
    float L=length(d.xy),zs=d.z<0.?-o.z/d.z:1e9,ze=min(FAR,zs),pz=z;
    for(int i=0;i<N;i++){
      if(z>=ze){ // zeeniveau bereikt: is daar land, dan is de helling onderweg al geraakt
        if(zs>FAR)return -1.;vec2 e=o.xy+d.xy*zs;if(!inMap(e)||hgt(e)<.02)return zs;
        float a=pz,b=zs;for(int k=0;k<8;k++){float c=(a+b)*.5;vec3 q=o+d*c;if(q.z<hgt(q.xy))b=c;else a=c;}return b;}
      vec3 p=o+d*z;
      if(p.z>uTop){if(d.z>=0.)return -1.;pz=z;z=max(z+.05,(uTop-o.z)/d.z);continue;}
      vec2 m=vec2(0.);if(inMap(p.xy))m=texelFetch(uMx,ivec2((p.xy+MG)/8.),0).rg;
      // Overslaan mag tot de straal zakt tot de hoogste top in de buurt, niet verder: anders springt hij dwars door een helling
      float dn=d.z<0.?-1./d.z:1e9;
      if(p.z>m.g+.02){pz=z;z+=min(30./L,(p.z-m.g)*dn+.001);continue;}
      if(p.z>m.r+.02){pz=z;z+=min(7.5/L,(p.z-m.r)*dn+.001);continue;}
      float h=inMap(p.xy)?hgt(p.xy):0.;
      if(p.z<h){float a=pz,b=z;for(int k=0;k<6;k++){float c=(a+b)*.5;vec3 q=o+d*c;if(q.z<hgt(q.xy))b=c;else a=c;}return b;}
      pz=z;z+=max(.1+z*STEP,(p.z-h)*.28);
    }
    return d.z<0.?min(z,zs):-1.;} // stappen op: omlaag is dit vlak boven de grond, omhoog is het lucht
  `;
  const SHADE=`
  uniform sampler2D uRef;
  float glint(float x,float r){float a=r*r;a*=a;float d=x*x*(a-1.)+1.;return a/(3.14*d*d);}
  vec3 water(vec3 p,vec3 d,float z,vec4 al,bool refl){
    vec3 v=normalize(d);vec2 q=p.xy;
    bool in_=inMap(p.xy);vec4 c1=in_?textureLod(uC1,cuv(p.xy),0.):vec4(0.),c2=in_?textureLod(uC2,cuv(p.xy),0.):vec4(0.);
    vec3 n=vec3(0.,0.,1.);float crest=0.;
    if(fx_wave){
      float lz=log2(max(1.,z*.045));
      vec4 a=textureLod(uNz,q*.031+vec2(uT*.011,uT*.004),lz),b=textureLod(uNz,q.yx*.083+vec2(-uT*.017,uT*.02),lz+1.4),e=textureLod(uNz,q*.011-vec2(uT*.003,0.),lz-1.);
      vec2 g=(a.ba-.5)*1.+(b.ab-.5)*.75+(e.ba-.5)*.5;
      float amp=mix(.42,.16,smoothstep(20.,240.,z));n=normalize(vec3(g*amp,1.));crest=clamp((a.r*.55+b.r*.45-.5)*3.2,-1.,1.);
    }
    float gust=.5;if(fx_rough)gust=smoothstep(.42,.58,textureLod(uNz,p.xy*.0062+vec2(uT*.002),0.).g);
    float cosv=clamp(dot(-v,n),0.02,1.),fr=.03+.97*pow(1.-cosv,5.);fr=min(fr,mix(.38,.24,gust));
    vec3 col=lin(al.rgb)*vec3(.7,1.12,1.18);
    float sh=fx_shadow?mix(.45,1.,sunSh(vec3(p.xy,0.))):1.;
    col*=(ambient(vec3(0,0,1))*.9+vec3(.62,.50,.42)*sh);
    if(fx_wave)col*=1.+crest*.22;
    if(fx_sss){float s=pow(clamp(dot(v,vec3(-1.,0.,0.))*.5+.5,0.,1.),2.);
      col+=vec3(.02,.30,.27)*(.12+.45*s)*(max(crest,0.)*.8+smoothstep(.45,1.,c1.r)*.75)*sh;}
    vec3 r=reflect(v,n);r.z=abs(r.z)+.02;
    vec3 rc=env(r,fx_hdri?fx_rough?mix(1.5,4.5,gust):2.2:0.);
    if(fx_atmos)rc=mix(rc,haze(r.xy),.35*exp(-r.z*9.));
    if(refl&&fx_refl){
      vec2 uv=gl_FragCoord.xy/uRes+vec2(n.x*Rv().x+n.y*Rv().y,-abs(dot(n.xy,uF))*1.)*mix(.08,.022,smoothstep(8.,120.,z));
      float o=fx_rough?gust*.006+.001:.002;vec4 t=vec4(0.);
      for(int i=0;i<4;i++){vec4 s=textureLod(uRef,uv+vec2(float(i&1)-.5,float(i>>1)*2.-1.)*o,0.);t+=vec4(dec(s.rgb)*s.a,s.a);}
      if(t.a>.1){rc=mix(rc,t.rgb/t.a,t.a*.25);fr=mix(fr,max(fr,.60),t.a*.25);}
    }
    col=mix(col,rc,fr);
    vec3 hv=normalize(SUN-v);float gl=glint(max(dot(n,hv),0.),fx_rough?mix(.22,.42,gust):.3);
    col+=vec3(1.5,.72,.30)*min(gl*.06,1.3)*sh*(fx_hdri?1.:.6);
    if(fx_wave){
      float sp=hsh(floor(p.xy*4.)+floor(uT*5.));if(z<90.&&sp>.9965&&crest>0.)col+=vec3(.9,.8,.7)*(1.-z/90.);
      float cs=c2.b,k=smoothstep(.02,.42,cs);
      float fo=smoothstep(.60,.95,sin(cs*26.-uT*1.3+textureLod(uNz,q*.05,0.).r*7.)*.5+.5)*k+smoothstep(.36,.5,cs)*.55;fo*=1.-smoothstep(.5,.62,cs);
      if(al.a<.3)col=mix(col,vec3(.95,.9,.92)*(.5+.5*sh),clamp(fo*(.45+.7*textureLod(uNz,q*.21,0.).r)*(1.-smoothstep(60.,200.,z)),0.,.85));
    }
    return col;}
  vec3 ground(vec3 p,vec3 d,float z,bool refl){
    // Kleur, licht, schaduw en ruis op hetzelfde raster (land: een halve eenheid, precies één kleurblok; water: een kwart). Anders liggen er vloeiende overgangen over
    // harde kleurblokken en lijkt het landschap dichtbij dubbel getekend: scherp en onscherp door elkaar.
    p.xy=snap(p.xy);bool in_=inMap(p.xy);vec4 al=vec4(.086,.188,.486,0.);
    float lod=max(0.,log2(z*2./uKp)+.35);
    if(in_)al=textureLod(uAlb,(p.xy+MG)/uMap,lod);
    if(al.a<.62)return water(p,d,z,vec4(al.rgb,al.a),refl);
    p.xy=(floor(p.xy*2.)+.5)/2.;p.z=hgt(p.xy);vec4 c1=textureLod(uC1,cuv(p.xy),0.),c2=textureLod(uC2,cuv(p.xy),0.);
    vec3 v=normalize(d),a=lin(al.rgb);
    float e=max(.5,z*.0055);vec3 n=normalize(vec3(hgt(p.xy-vec2(e,0))-hgt(p.xy+vec2(e,0)),hgt(p.xy-vec2(0,e))-hgt(p.xy+vec2(0,e)),2.*e));
    float hb=c1.g*2.,mt=c2.a,forest=c1.b,city=c2.r,steep=1.-n.z;
    vec2 q=p.xy;float lz=max(0.,log2(z*.02));
    vec4 t1=textureLod(uNz,q*.13,lz+1.),t2=textureLod(uNz,q*.037+.4,max(0.,lz-1.));
    float snowy=smoothstep(.93,1.06,hb),rocky=smoothstep(.62,.80,hb)*(1.-snowy);
    if(fx_pbr&&mt>.05){ // rots op steile wanden, sneeuw blijft op vlakke stukken en in geulen liggen
      float nn=(t2.r-.5)*.5+(t1.g-.5)*.25,st=clamp(length(n.xy)/n.z,0.,3.);
      float r=smoothstep(.42,.72,hb+nn*.5+(st-.7)*.45)*step(.3,hb);
      float s=smoothstep(.70,.90,hb+nn*.6-(st-1.05)*.26);
      float band=textureLod(uNz,vec2(p.z*.11+t2.g*.12,.37),0.).r;
      vec3 rk=mix(vec3(.17,.115,.105),vec3(.44,.33,.27),smoothstep(.3,.7,band*.65+t1.r*.35));
      vec3 sn=mix(vec3(.74,.78,.92),vec3(.95,.94,.97),smoothstep(.3,.7,t2.g));
      a=mix(a,rk,r);a=mix(a,sn,s);snowy=s;rocky=r*(1.-s);forest*=1.-max(r,s);
    }
    if(fx_noise){float k=(t1.r-.5)*1.1+(t2.g-.5)*.8;a*=clamp(1.+k*mix(1.,.45,snowy)*(1.+forest*.5),.45,1.7);a*=mix(vec3(1.),vec3(1.10,1.0,.80),smoothstep(.45,.65,t2.r)*(1.-snowy));}
    if(fx_normal){float k=.30+rocky*1.5+forest*.8+snowy*.45;k*=1.-smoothstep(60.,260.,z)*.6;
      n=normalize(n+vec3(((t1.ba-.5)*1.5+(t2.ab-.5)*.9)*k,0.));}
    float ndl=dot(n,SUN),sh=1.;if(fx_shadow)sh=sunSh(p);
    float ao=1.;if(fx_ao)ao=pow(c1.a,2.6);
    float dif=max(ndl,0.);
    vec3 sun=vec3(2.35,1.62,1.02);
    if(fx_sss)dif=mix(dif,max((ndl+.45)/1.45,0.)*.95,snowy*.8);
    ao=stap(ao,8.);
    vec3 col=a*(sun*stap(dif*sh*mix(1.,ao,.45),14.)+ambient(n)*ao*1.15);
    float tw=clamp(dot(v,vec3(-1.,0.,0.)),0.,1.);
    if(fx_sss){col+=a*vec3(1.5,2.1,.45)*forest*(.12+pow(tw,2.)*1.0)*sh;col+=vec3(.10,.17,.34)*snowy*(1.-sh*max(ndl,0.))*.55;}
    if(fx_rough){float r=mix(.62,.30,snowy);r=mix(r,.42,rocky);r=mix(r,.30,city);r=mix(r,.24,(1.-smoothstep(.56,.72,c2.b)));r=clamp(r+(t1.g-.5)*.25,.16,.9);
      vec3 hv=normalize(SUN-v);float f=.04+.5*pow(1.-max(dot(hv,-v),0.),5.);
      col+=sun*glint(max(dot(n,hv),0.),r)*f*(.35+snowy*1.1+rocky*.7+city*.6)*sh*step(0.,ndl)*1.7;}
    return col;}
  `;
  const SKYF=`
  vec3 skyCol(vec3 d){
    float s=d.z/length(d.xy);vec3 c=env(d,0.);vec4 sn=vec4(0.);
    vec3 w=vec3(-d.y,0.,d.z)/max(-d.x,1e-4);vec2 k=vec2(w.x,w.z-.156)*192.;float r=length(k); // gestreepte Outrun-zon, pal west
    if(d.x<0.&&r<40.&&s>0.){float y=-k.y;bool b=y>-6.&&mod(y+6.,9.)<1.5+(y+6.)*.09;
      if(!b){float f=(y+40.)/80.;sn=vec4(lin(vec3(1.,.94-f*.66,.42-f*.05))*(fx_hdri?1.7:1.),1.);}}
    else if(fx_hdri&&s>.45){vec2 g=vec2(atan(d.x,-d.y)*244.,s*192.);if(hsh(floor(g))>.9982)c+=vec3(.9,.85,1.)*smoothstep(.45,.8,s);}
    if(fx_atmos)c=mix(c,haze(d.xy),.92*exp(-max(s,0.)*13.));
    c=mix(c,sn.rgb,sn.a*(fx_atmos?1.-.6*exp(-max(s,0.)*22.):1.));
    if(s<0.)c=haze(d.xy);
    return c;}
  `;
  const FS={
  env:HEAD+`out vec4 o;
  void main(){vec2 u=gl_FragCoord.xy/uRes;float az=u.x*6.2831853,el=u.y*1.5707963;float s=tan(min(el,1.5));
    float t=clamp(1.-s/1.146,0.,1.),a=dot(vec2(sin(az),-cos(az)),vec2(-1.,0.))*.5+.5;
    vec3 c=vec3(.07,.04,.23);c=mix(c,vec3(.27,.086,.43),smoothstep(0.,.38,t));c=mix(c,vec3(.69,.17,.49),smoothstep(.38,.62,t));
    c=mix(c,vec3(.98,.41,.33),smoothstep(.62,.8,t));c=mix(c,vec3(1.,.70,.38),smoothstep(.8,.93,t));c=mix(c,vec3(1.,.86,.60),smoothstep(.93,1.,t));
    c=pow(c,vec3(2.2));
    vec3 cool=pow(mix(vec3(.10,.08,.32),vec3(.66,.36,.62),smoothstep(.35,1.,t)),vec3(2.2));
    c=mix(cool,c,smoothstep(.0,.8,a));
    float ds=length(vec2(acos(clamp(a*2.-1.,-1.,1.)),el-.155));
    c+=vec3(.85,.26,.05)*exp(-ds*3.6)+vec3(.22,.04,.08)*exp(-ds*1.5);
    vec2 q=vec2(u.x*6.,el*7.);float n=textureLod(uNz,vec2(u.x*3.,el*1.9),0.).r*.6+textureLod(uNz,vec2(u.x*9.+.3,el*6.3),0.).g*.4;
    float w=smoothstep(.50,.72,n)*smoothstep(.06,.22,el)*(1.-smoothstep(.5,1.2,el));           // hoge sluierwolken, van onderen aangelicht
    c=mix(c,mix(vec3(.36,.12,.34),vec3(1.5,.52,.36),pow(a,2.)),w*.55);
    o=vec4(enc(c),1.);}`,
  scene:HEAD+'\n#define STEP .0035\n'+MARCH+SHADE+SKYF+`out vec4 o;
  void main(){vec3 d=ray(pix());float z=march(uCam,d,1.2,240);
    if(z<0.){gl_FragDepth=1.;o=vec4(enc(skyCol(d)),1.);return;}
    vec3 p=uCam+d*z;gl_FragDepth=clamp(z/DMAX,0.,1.);
    vec3 c=ground(p,d,z,true);if(fx_shadow&&z<40.)c*=1.-heliSh(snap(p.xy));
    o=vec4(enc(fog(c,d.xy,z,p.z)),1.);}`,
  refl:HEAD+'\n#define STEP .010\n'+MARCH+SHADE+`out vec4 o;
  void main(){vec3 d=ray(pix());o=vec4(0.);gl_FragDepth=1.;if(d.z>-.004)return;
    float z0=-uCam.z/d.z;if(z0>FAR)return;vec2 w=(uCam+d*z0).xy;
    if(!inMap(w)||textureLod(uAlb,(w+MG)/uMap,3.).a>.97)return;
    vec3 ro=vec3(uCam.xy,-uCam.z),rd=vec3(d.xy,-d.z);float z=march(ro,rd,z0+.3,90);
    if(z<0.)return;vec3 p=ro+rd*z;if(p.z<.12)return;
    gl_FragDepth=clamp(z/DMAX,0.,1.);o=vec4(enc(fog(ground(p,rd,z,false),d.xy,z,p.z)),1.);}`,
  vol:HEAD+`uniform sampler2D uDep;out vec4 o;
  float hg(float c,float g){return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5);}
  void main(){vec3 d=ray(pix());float dz=texelFetch(uDep,ivec2(gl_FragCoord.xy/uRes*vec2(textureSize(uDep,0))),0).r;float zS=dz>=1.?1e4:dz*DMAX;
    float jit=bayer(gl_FragCoord.xy);vec3 v=normalize(d);float c=dot(v,normalize(vec3(-1.,0.,.156)));vec3 acc=vec3(0.);float tr=1.;
    if(fx_vol){float ze=min(zS,240.),dl=ze/24.;float ph=min(hg(c,.55),2.4)*.55+.10;vec3 s=vec3(0.);
      for(int i=0;i<24;i++){float z=(float(i)+jit)*dl;vec3 p=uCam+d*z;if(p.z>34.)break;
        float l=shade0(p.xy,p.z);if(l>0.)l*=cshade(p);s+=l*exp(-p.z*.055)*exp(-z*.004);}
      acc+=vec3(1.,.50,.22)*s*dl*ph*.0036*(dz>=1.?.5:1.);}
    if(fx_cloud){float a=(CB-uCam.z)/d.z,b=(CT-uCam.z)/d.z;if(abs(d.z)<1e-4){a=uCam.z>CB&&uCam.z<CT?0.:1e5;b=1e5;}
      float z0=max(min(a,b),.5),z1=min(max(a,b),min(zS,330.));
      if(z1>z0){float n=min(34.,8.+(z1-z0)*.8),L=z1-z0;
        vec3 lit=vec3(1.75,.92,.60)*(.5+.32*min(hg(c,.5),2.2)),amb=fx_hdri?vec3(.50,.33,.52):vec3(.52,.34,.46);
        for(int i=0;i<34;i++){if(float(i)>=n||tr<.03)break;float t=(float(i)+jit)/n,z=z0+L*t*t,dl=2.*L*t/n;vec3 p=uCam+d*z; // stapjes worden groter met de afstand
          float e=cden(p,z<130.);if(e<.01)continue;
          float od=cden(p+SUN*2.2,false)+cden(p+SUN*5.,false)*1.3;float l=exp(-od*1.5)*(1.-exp(-e*4.)*.35);
          float ss=e*dl*.42*smoothstep(1.,16.,z);float al=(1.-exp(-ss))*(1.-smoothstep(110.,290.,z));
          vec3 cc=lit*l+amb*(.55+.6*(p.z-CB)/(CT-CB));cc=mix(cc,haze(d.xy),fogAmt(z,p.z)*.8);
          acc+=tr*al*cc;tr*=1.-al;}}}
    o=vec4(sqrt(clamp(acc/4.,0.,1.))+(jit-.5)/255.,tr);}`,
  comb:HEAD+`uniform sampler2D uCol,uDep,uVol;uniform float uSpd;out vec4 o;
  vec3 at(vec2 u){vec3 c=dec(textureLod(uCol,u,0.).rgb);if(fx_vol||fx_cloud){vec4 v=textureLod(uVol,u,0.);c=c*v.a+v.rgb*v.rgb*4.;}return c;}
  vec3 at4(vec2 u){vec3 c=dec(textureLod(uCol,u,0.).rgb);if(fx_vol||fx_cloud){vec2 e=1./vec2(textureSize(uVol,0));vec4 v=vec4(0.); // 4x4 gemiddeld: het rasterpatroon verdwijnt
    for(int i=0;i<4;i++)v+=textureLod(uVol,u+(vec2(float(i&1),float(i>>1))*2.-1.)*e,0.);v*=.25;c=c*v.a+v.rgb*v.rgb*4.;}return c;}
  void main(){vec2 u=gl_FragCoord.xy/uRes;vec3 c=at4(u);
    // Alleen de vliegsnelheid vooruit veegt, vanuit het verdwijnpunt. Draaien telt niet mee: de camera draait om de heli,
    // dus daar zou de grond stilstaan en een scherpe cirkel in een wazig beeld geven.
    if(fx_blur&&uSpd!=0.){vec2 q=pix();float z=max(textureLod(uDep,u,0.).r*DMAX,1.),x=q.x-192.,hy=uHz+x*uRoll;
      vec2 m=vec2(x,q.y-hy)*uSpd/z;m*=6./(6.+length(m));vec2 s=vec2(m.x/384.,-(m.y+m.x*uRoll)/216.);
      if(length(m)>.05){float j=bayer(gl_FragCoord.xy)-.5;c=vec3(0.);for(int i=0;i<8;i++){vec2 k=u-s*((float(i)+.5+j)/8.-.5);c+=(i&1)==0?at4(k):at(k);}c/=8.;}}
    o=vec4(enc(c),1.);}`,
  fin:HEAD+`uniform sampler2D uCol,uOv,uHn;uniform vec4 uHt;uniform vec3 uHl;uniform float uHs,uHc,uDt;out vec4 o;
  void main(){vec2 u=gl_FragCoord.xy/uRes,q=pix();vec3 c=dec(textureLod(uCol,u,0.).rgb);
    vec3 b=vec3(0.);for(int i=2;i<7;i++){vec3 m=dec(textureLod(uCol,u,float(i)).rgb);b+=max(m-.55,0.)*(.5+.1*float(i));}
    c+=b*(fx_hdri?.13:.07);
    vec4 ov=texelFetch(uOv,ivec2(q),0);
    if(ov.a>0.){vec3 s=lin(ov.rgb/ov.a);
      if(uHt.w>0.){ // heli: normaal- en slijtagekaart uit de sprite, belicht met dezelfde zon en lucht
        vec2 r=floor(q)+.5-uHt.xy;float cs=cos(uHt.z),sn=sin(uHt.z);r=vec2(r.x*cs+r.y*sn,-r.x*sn+r.y*cs);ivec2 t=ivec2(floor(r+vec2(32.,30.-uHt.w+100.)));
        if(t.x>=0&&t.y>=0&&t.x<64&&t.y<48){vec4 m=texelFetch(uHn,t,0);if(m.a>.5){
          vec3 n=vec3(m.rg*2.-1.,0.);n.z=sqrt(max(0.,1.-dot(n.xy,n.xy)));float wr=m.b;
          float l=max(dot(n,uHl),0.),rim=pow(1.-n.z,2.)*max(-uHl.z,0.);
          if(fx_pbr){
            s=mix(s,vec3(.36,.33,.32)*(.6+.6*dot(s,vec3(.33))),wr*.85);                      // afgebladderde lak, kaal metaal
            vec2 e=n.xy;vec3 rd=vec3(uF*-(1.-2.*n.z*n.z)+Rv()*2.*n.z*n.x,2.*n.z*n.y);rd.z=abs(rd.z);
            vec3 ev=env(normalize(rd+vec3(0.,0.,.05)),3.);float ms=mix(.13,.55,wr);
            vec3 h=normalize(uHl+vec3(0.,0.,1.));float sp=pow(max(dot(n,h),0.),fx_rough?mix(60.,14.,wr):26.);
            s=s*(.42+.35*max(n.y,0.)+vec3(1.25,.92,.66)*l*uHs)+ev*ms*.45+vec3(1.4,.9,.5)*(sp*.55+rim*1.5)*uHs;
          }
        }}}
      s=mix(s,vec3(.95,.62,.55),uHc);
      c=c*(1.-ov.a)+s*ov.a;}
    if(fx_grade){
      float l=dot(c,vec3(.3,.55,.15));c=mix(vec3(l),c,1.18);c*=mix(vec3(.80,.94,1.22),vec3(1.10,1.0,.88),smoothstep(.03,.55,l));
      c=max(c,0.);c=c*mix(vec3(.72),vec3(1.10),smoothstep(0.,.32,l));
      vec2 w=u-.5;c*=1.-dot(w,w)*.85;}
    c=max(c,0.);float mc=max(c.r,max(c.g,c.b));                       // zachte schouder op het felste kanaal: oranje blijft oranje
    if(mc>.6){float k=.6+(1.-exp(-(mc-.6)/.55))*.4;c*=k/mc;c=mix(c,vec3(k),smoothstep(1.4,5.,mc)*.45);}
    c=pow(c,vec3(1./2.2));
    float n=36.;c=floor(c*n+bayer(gl_FragCoord.xy))/n;               // geordende dithering: weinig kleurstappen, zoals toen
    o=vec4(c,1.);}`,
  spr:HEAD+`uniform sampler2D uTx;uniform vec4 uCt;uniform vec3 uBc;uniform bool uMir;in vec2 vU;out vec4 o;
  void main(){float z=uCt.w;gl_FragDepth=clamp((z-1.5)/DMAX,0.,1.);
    if(uBc.x>0.){o=vec4(enc(vec3(5.,.35,.3)),1.);return;}
    vec4 t=texture(uTx,vU);if(t.a<.5)discard;vec3 a=lin(t.rgb);
    vec2 d=uCt.xy-uCam.xy;float sh=fx_shadow?mix(.35,1.,shade0(uCt.xy-vec2(4.,0.),uCt.z+2.5*(1.-vU.y)+.5)*cshade(vec3(uCt.xy,uCt.z+1.))):1.;
    float side=uF.x*.5+.5,x=(vU.x-.5)*Rv().x;                                      // zon west: kant van de zon lichter
    vec3 c=a*(vec3(1.35,.95,.66)*sh*clamp(.55+side*.45-x*.9,.15,1.3)+ambient(vec3(-uF*.6,.6))*1.1);
    if(fx_ao)c*=mix(.5,1.,smoothstep(0.,.35,1.-vU.y));
    if(t.r>.97&&t.g>.85&&t.b<.6)c=vec3(2.2,1.35,.45);                              // verlichte ramen
    o=vec4(enc(fog(c,d,z,uCt.z+2.)),1.);}`
  };
  const VSS=`#version 300 es
  uniform vec4 uQ;out vec2 vU;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1);vU=p;vec2 s=mix(uQ.xy,uQ.zw,p)/vec2(384.,216.);gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,0,1);}`;

  /* ---------- GL-hulpjes ---------- */
  function prog(vs,fs,n){
    const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o};
    const a=sh(gl.VERTEX_SHADER,vs),b=sh(gl.FRAGMENT_SHADER,fs),p=gl.createProgram();gl.attachShader(p,a);gl.attachShader(p,b);gl.linkProgram(p);
    return{p,a,b,n,u:null};
  }
  function check(q){
    if(!gl.getProgramParameter(q.p,gl.LINK_STATUS)&&!gl.isContextLost())throw new Error('shader '+q.n+': '+(gl.getShaderInfoLog(q.b)||gl.getShaderInfoLog(q.a)||gl.getProgramInfoLog(q.p)));
    q.u={};const k=gl.getProgramParameter(q.p,gl.ACTIVE_UNIFORMS)||0;let tu=0;gl.useProgram(q.p);
    for(let i=0;i<k;i++){const a=gl.getActiveUniform(q.p,i),l=gl.getUniformLocation(q.p,a.name);
      if(a.type===gl.SAMPLER_2D||a.type===gl.SAMPLER_3D){q.u[a.name]=tu;gl.uniform1i(l,tu++)}else q.u[a.name]=l}
  }
  function tex(ifmt,w,h,fmt,type,data,o={}){
    const t=o.t||gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    gl.texImage2D(gl.TEXTURE_2D,0,ifmt,w,h,0,fmt,type,data);
    const L=o.near?gl.NEAREST:gl.LINEAR;
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,o.mag||L);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,o.mip?gl.LINEAR_MIPMAP_LINEAR:L);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,o.repS?gl.REPEAT:gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,o.repT?gl.REPEAT:gl.CLAMP_TO_EDGE);
    if(o.mip&&data)gl.generateMipmap(gl.TEXTURE_2D);return t;
  }
  function target(w,h,fmt,depth,mip){
    const rg=fmt==='hdr',c=tex(rg?gl.RGB10_A2:gl.RGBA8,w,h,gl.RGBA,rg?gl.UNSIGNED_INT_2_10_10_10_REV:gl.UNSIGNED_BYTE,null,{mip});
    const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,c,0);let z=null;
    if(depth){z=tex(gl.DEPTH_COMPONENT24,w,h,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null,{near:true});gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,z,0)}
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE&&!gl.isContextLost())throw new Error('framebuffer');
    return{f,c,z,w,h};
  }
  function targets(){
    for(const k of['sc','rf','vo','co'])if(F[k]){gl.deleteFramebuffer(F[k].f);gl.deleteTexture(F[k].c);if(F[k].z)gl.deleteTexture(F[k].z)}
    const w=Math.round(RW*scale),h=Math.round(RH*scale);cv.width=w;cv.height=h;
    F.sc=target(w,h,'hdr',true);F.rf=target(w>>1,h>>1,'hdr',true);F.vo=target(w>>1,h>>1,'rgba',false);F.co=target(w,h,'hdr',false,true);
  }

  /* ---------- ruis ---------- */
  function noise2(){ // 256x256, naadloos: R en G = fbm, B/A = helling van R (normaalkaart)
    const n=256,a=new Float32Array(n*n),b=new Float32Array(n*n),o=new Uint8Array(n*n*4);
    const vn=(x,y,p,s)=>{const xi=Math.floor(x),yi=Math.floor(y),f=x-xi,g=y-yi,u=f*f*(3-2*f),v=g*g*(3-2*g),h=(i,j)=>hash((i%p+p)%p+s*131,(j%p+p)%p+s*57);
      const A=h(xi,yi),B=h(xi+1,yi),C=h(xi,yi+1),D=h(xi+1,yi+1);return A+(B-A)*u+(C-A)*v+(A-B-C+D)*u*v};
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){let s=0,t=0,w=.5,p=8;for(let k=0;k<5;k++){s+=w*vn(x*p/n,y*p/n,p,k+1);t+=w*vn(x*p/n,y*p/n,p,k+11);w*=.55;p*=2}a[y*n+x]=s/1.055;b[y*n+x]=t/1.055}
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x,X=(x+1)&255,X0=(x+255)&255,Y=(y+1)&255,Y0=(y+255)&255;
      o[i*4]=clamp((a[i]-.5)*1.5+.5,0,1)*255;o[i*4+1]=clamp((b[i]-.5)*1.5+.5,0,1)*255;o[i*4+2]=clamp(.5-(a[y*n+X]-a[y*n+X0])*4,0,1)*255;o[i*4+3]=clamp(.5-(a[Y*n+x]-a[Y0*n+x])*4,0,1)*255}
    return o;
  }
  function noise3(){ // 64^3, naadloos: R = bolle wolkvorm (omgekeerde worley + ruis), G = fijne worley
    const n=N3,o=new Uint8Array(n*n*n*2),h=(i,j,k,p,s)=>hash(((i+p)%p)+((k+p)%p)*61+s*977,((j+p)%p)+s*31);
    const pts=(p,s)=>{const a=new Float32Array(p*p*p*3);for(let k=0,q=0;k<p;k++)for(let j=0;j<p;j++)for(let i=0;i<p;i++){a[q++]=h(i,j,k,p,s);a[q++]=h(i,j,k,p,s+1);a[q++]=h(i,j,k,p,s+2)}return a};
    const wor=(x,y,z,p,a)=>{const I=x|0,J=y|0,K_=z|0;let m=9;for(let c=-1;c<2;c++)for(let b=-1;b<2;b++)for(let d=-1;d<2;d++){const i=(I+d+p)%p,j=(J+b+p)%p,k=(K_+c+p)%p,q=(k*p*p+j*p+i)*3,
      X=I+d+a[q]-x,Y=J+b+a[q+1]-y,Z=K_+c+a[q+2]-z,e=X*X+Y*Y+Z*Z;if(e<m)m=e}return 1-Math.min(1,Math.sqrt(m))};
    const vn=(x,y,z,p,s)=>{const i=x|0,j=y|0,k=z|0,f=x-i,g=y-j,e=z-k,u=f*f*(3-2*f),v=g*g*(3-2*g),w=e*e*(3-2*e),L=(a,b,t)=>a+(b-a)*t,q=(a,b,c)=>h(i+a,j+b,k+c,p,s);
      return L(L(L(q(0,0,0),q(1,0,0),u),L(q(0,1,0),q(1,1,0),u),v),L(L(q(0,0,1),q(1,0,1),u),L(q(0,1,1),q(1,1,1),u),v),w)};
    // op 32^3 gerekend en vergroot: vier keer minder werk dan nodig lijkt, wolken zijn toch zacht
    const m=32,A=pts(4,3),B=pts(8,7),C=pts(16,13),R=new Float32Array(m*m*m),G=new Float32Array(m*m*m);
    for(let z=0,q=0;z<m;z++)for(let y=0;y<m;y++)for(let x=0;x<m;x++,q++){const a=x/m,b=y/m,c=z/m;
      const w1=wor(a*4,b*4,c*4,4,A),w2=wor(a*8,b*8,c*8,8,B),v=vn(a*4,b*4,c*4,4,21)*.6+vn(a*8,b*8,c*8,8,23)*.4;
      R[q]=clamp((w1*.55+w2*.2+v*.45-.28)*1.45,0,1);G[q]=clamp(w2*.55+wor(a*16,b*16,c*16,16,C)*.6,0,1)}
    for(let z=0,q=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){const X=x>>1,Y=y>>1,Z=z>>1,X1=(X+(x&1))%m,Y1=(Y+(y&1))%m,Z1=(Z+(z&1))%m,
      f=(D)=>(D[Z*m*m+Y*m+X]+D[Z*m*m+Y*m+X1]+D[Z*m*m+Y1*m+X]+D[Z*m*m+Y1*m+X1]+D[Z1*m*m+Y*m+X]+D[Z1*m*m+Y*m+X1]+D[Z1*m*m+Y1*m+X]+D[Z1*m*m+Y1*m+X1])/8;o[q++]=f(R)*255;o[q++]=f(G)*255}
    return o;
  }

  /* ---------- wereld voor de GPU ---------- */
  function erode(m){ // geulen langs de helling; alleen uitslijpen, dus toppen (vlak) houden hun hoogte en rangorde
    const n=FW*FH,b=new Float32Array(W0.mtH);blur(b,FW,FH,2,1);const TAU=6.2831853;
    for(let y=2;y<FH-2;y++)for(let x=2;x<FW-2;x++){const i=y*FW+x;if(m[i]<.5||W0.coast[i]<.55)continue;
      const sx=(b[i+1]-b[i-1])*.5,sy=(b[i+FW]-b[i-FW])*.5,sl=Math.hypot(sx,sy);if(sl<.03)continue;
      const A=Math.min(m[i]*.62,6.5)*Math.min(1,sl*1.5)*clamp((W0.coast[i]-.55)*4,0,1),dx0=-sy/sl,dy0=sx/sl; // dwars op de helling
      for(let q=0;q<4;q++){const px=x+(q&1)*.5,py=y+(q>>1)*.5;let s=0,ex=0,ey=0,amp=.55,f=.17,tot=0;
        for(let o=0;o<4;o++){
          let dx=dx0+ey*.9,dy=dy0-ex*.9;const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;
          const X=px*f,Y=py*f,xi=Math.floor(X),yi=Math.floor(Y),fx_=X-xi,fy=Y-yi;let c=0,d=0,wt=0;
          for(let v=-1;v<=1;v++)for(let u=-1;u<=1;u++){const jx=u+hash(xi+u+o*71,yi+v)*.8+.1-fx_,jy=v+hash(xi+u,yi+v+o*53+999)*.8+.1-fy,w=Math.exp(-(jx*jx+jy*jy)*2.4),t=(jx*dx+jy*dy)*TAU;
            c+=Math.cos(t)*w;d+=Math.sin(t)*w;wt+=w}
          c/=wt;d/=wt;s+=amp*(.5-.5*c);tot+=amp;ex+=d*dx*amp;ey+=d*dy*amp;amp*=.52;f*=2}
        const j=(y*2+(q>>1))*HW+x*2+(q&1);H[j]=Math.max(.3,H[j]-A*(s/tot)*1.25);}
    }
  }
  function build(){
    const t0=performance.now();dirty=false;
    const w=W0,n=FW*FH,h=w.hF;HW=FW*2;HH=FH*2;H=new Float32Array(HW*HH);
    for(let y=0;y<FH;y++){const Y1=Math.min(FH-1,y+1);for(let x=0;x<FW;x++){const X1=x<FW-1?x+1:x,a=h[y*FW+x],b=h[y*FW+X1],c=h[Y1*FW+x],d=h[Y1*FW+X1],j=y*2*HW+x*2;
      H[j]=a;H[j+1]=(a+b)*.5;H[j+HW]=(a+c)*.5;H[j+HW+1]=(a+b+c+d)*.25}}
    { // bergen: hoekjes van het grove raster gladstrijken
      const S0=H.slice();for(let y=2;y<FH-2;y++)for(let x=2;x<FW-2;x++)if(w.mtH[y*FW+x]>.5)for(let q=0;q<4;q++){const j=(y*2+(q>>1))*HW+x*2+(q&1);
        H[j]=(S0[j]*4+(S0[j-1]+S0[j+1]+S0[j-HW]+S0[j+HW])*2+S0[j-HW-1]+S0[j-HW+1]+S0[j+HW-1]+S0[j+HW+1])/16}}
    if(fx.erosion)erode(w.mtH);
    const h1=new Float32Array(n);hTop=1;for(let y=0,i=0;y<FH;y++)for(let x=0;x<FW;x++,i++){const j=y*2*HW+x*2,v=Math.max(H[j],H[j+1],H[j+HW],H[j+HW+1]);h1[i]=v;if(v>hTop)hTop=v}
    // omgevingsschaduw: hoe diep lig je onder het gemiddelde van je omgeving (drie schalen)
    const ao=new Float32Array(n).fill(1);for(const[r,k]of[[1,.55],[4,.22],[10,.07]]){const b=h1.slice();blur(b,FW,FH,r,2);for(let i=0;i<n;i++)ao[i]*=clamp(1-(b[i]-h1[i])*k,.35,1)}
    // zonschaduw: veeg van west naar oost; Hs = hoogte tot waar de schaduw reikt, g = afstand tot wat hem werpt
    const oc=h1.slice();for(const c of cities){const R=c.cap?2:1;for(let y=-R;y<=R;y++)for(let x=-R;x<=R;x++){const i=(c.y+MG+y|0)*FW+(c.x+MG+x|0);oc[i]+=c.cap?4:2.6}}
    const sh=new Float32Array(n*2);for(let y=0;y<FH;y++){let c=-9,d=0;for(let x=1;x<FW;x++){const i=y*FW+x,p=oc[i-1];if(p>=c){c=p;d=0}c-=SL;d++;sh[i*2]=Math.max(c,-9);sh[i*2+1]=Math.min(d,60)}}
    // maxima per blok van 8 (R) en 32 (G) eenheden incl. buren: daarboven mag een straal in één keer doorspringen
    const mw=Math.ceil(FW/8),mh=Math.ceil(FH/8),m1=new Float32Array(mw*mh),mx=new Float32Array(mw*mh*2);
    for(let y=0,i=0;y<FH;y++)for(let x=0;x<FW;x++,i++){const k=(y>>3)*mw+(x>>3);if(h1[i]>m1[k])m1[k]=h1[i]}
    for(let y=0;y<mh;y++)for(let x=0;x<mw;x++)for(const[r,c]of[[1,0],[4,1]]){let m=0;for(let v=Math.max(0,y-r);v<=Math.min(mh-1,y+r);v++)for(let u=Math.max(0,x-r);u<=Math.min(mw-1,x+r);u++){const q=m1[v*mw+u];if(q>m)m=q}mx[(y*mw+x)*2+c]=m}
    {const b=new Float32Array(n);for(let i=0;i<n;i++)b[i]=sh[i*2];blur(b,FW,FH,1,1);for(let i=0;i<n;i++)sh[i*2]=b[i]} // rafels tussen de rijen wegpoetsen
    const c1=new Uint8Array(n*4),c2=new Uint8Array(n*4);
    for(let i=0;i<n;i++){const k=w.lc[i],j=i*4;c1[j]=clamp(w.inl[i]*2,0,1)*255;c1[j+1]=clamp(w.hb[i]*.5,0,1)*255;c1[j+2]=(k===LOOF||k===NAALD)&&w.hb[i]<.55?255:0;c1[j+3]=ao[i]*255;
      c2[j]=k===STAD?255:k===VOOR?110:0;c2[j+2]=w.coast[i]*255;c2[j+3]=clamp(w.mtH[i]/16,0,1)*255}
    const al=(k,...a)=>{if(T[k])gl.deleteTexture(T[k]);T[k]=tex(...a)};
    al('uH',gl.R16F,HW,HH,gl.RED,gl.FLOAT,H);
    al('uAlb',gl.RGBA8,MW,MH,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(w.alb.buffer),{mip:true,mag:gl.NEAREST});
    al('uC1',gl.RGBA8,FW,FH,gl.RGBA,gl.UNSIGNED_BYTE,c1);al('uC2',gl.RGBA8,FW,FH,gl.RGBA,gl.UNSIGNED_BYTE,c2);
    al('uSh',gl.RG16F,FW,FH,gl.RG,gl.FLOAT,sh);al('uMx',gl.RG16F,mw,mh,gl.RG,gl.FLOAT,mx,{near:true});
    api.buildMs=performance.now()-t0;
  }

  /* ---------- opstarten ---------- */
  let NZ2=null,skyPx=null;
  function setup(){
    P={};T={};F={};sprT.clear();heliKey='';envOK=false;
    for(const k in FS)P[k]=prog(k==='spr'?VSS:VS,FS[k],k); // eerst alles starten, dan pas opvragen: zo kan de driver parallel compileren
    for(const k in P)check(P[k]);
    vao=gl.createVertexArray();gl.bindVertexArray(vao);
    NZ2=NZ2||noise2();nz3=nz3||noise3();
    T.uNz=tex(gl.RGBA8,256,256,gl.RGBA,gl.UNSIGNED_BYTE,NZ2,{mip:true,repS:1,repT:1});
    T.uN3=gl.createTexture();gl.bindTexture(gl.TEXTURE_3D,T.uN3);gl.texImage3D(gl.TEXTURE_3D,0,gl.RG8,N3,N3,N3,0,gl.RG,gl.UNSIGNED_BYTE,nz3);
    for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.REPEAT],[gl.TEXTURE_WRAP_R,gl.REPEAT]])gl.texParameteri(gl.TEXTURE_3D,k,v);
    // klassieke lucht (voor als HEMELLICHT uit staat), zonder de zon: die tekent de shader
    skyPx=skyPx||(()=>{const a=new Uint32Array(PW*PH);for(let y=0;y<PH;y++){const c=sky[y*PW+PW/4|0];for(let x=0;x<PW;x++){const s=sky[y*PW+x],in_=Math.hypot(x-PW*.75,y-(PHZ-30))<41;a[y*PW+x]=in_?sky[y*PW+(PW*.75-60|0)]:s}}return new Uint8Array(a.buffer)})();
    T.uSky=tex(gl.RGBA8,PW,PH,gl.RGBA,gl.UNSIGNED_BYTE,skyPx,{near:true,repS:1});
    F.env=target(1024,256,'hdr',false,true);gl.bindTexture(gl.TEXTURE_2D,F.env.c);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
    T.uOv=tex(gl.RGBA8,RW,RH,gl.RGBA,gl.UNSIGNED_BYTE,null,{near:true});
    T.uHn=tex(gl.RGBA8,64,48,gl.RGBA,gl.UNSIGNED_BYTE,null,{near:true});
    targets();if(W0)dirty=true;
  }
  function init(){
    const o=store.get('fx',null);if(o)for(const k in fx)if(typeof o[k]==='boolean')fx[k]=o[k];
    cv=$('glc');
    try{gl=cv.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'high-performance'})}catch(e){}
    if(!gl)return;
    cv.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;sync()});
    cv.addEventListener('webglcontextrestored',()=>{try{setup();lost=false}catch(e){console.warn(e);ok=false}sync()});
    try{setup();ok=true}catch(e){console.warn('Mooi beeld werkt hier niet, klassiek beeld blijft aan.',e);ok=false}
  }
  function heliMaps(){ // normaal + slijtage uit de sprite: afstand tot de rand geeft de bolling
    const c=heliSpr.getContext('2d').getImageData(0,0,64,48).data,w=64,h=48,a=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&c[(y*w+x)*4+3]>128,d=new Float32Array(w*h),o=new Uint8Array(w*h*4);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(!a(x,y))continue;let r=0;for(;r<9;r++){let t=true;for(let k=0;k<12&&t;k++)t=a(Math.round(x+Math.cos(k*.5236)*(r+1)),Math.round(y+Math.sin(k*.5236)*(r+1)));if(!t)break}d[y*w+x]=Math.sqrt((r+.6)*9)}
    const g=(x,y)=>x<0||y<0||x>=w||y>=h?0:d[y*w+x];
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;if(!a(x,y))continue;const nx=g(x-1,y)-g(x+1,y),ny=g(x,y+1)-g(x,y-1),l=Math.hypot(nx,ny,2.6);
      const body=c[i]+c[i+1]+c[i+2],gl_=c[i+2]>200&&c[i+1]>180,e=d[y*w+x]<3.2?.22:0,v=vnoise(x*.42+3,y*.5+8)*.6+hash(x,y)*.4;
      o[i]=nx/l*127+128;o[i+1]=ny/l*127+128;o[i+2]=!gl_&&body>200&&v+e>.74?255:!gl_&&v+e>.66?110:0;o[i+3]=255}
    tex(gl.RGBA8,64,48,gl.RGBA,gl.UNSIGNED_BYTE,o,{t:T.uHn,near:true});
  }

  /* ---------- tekenen ---------- */
  let cur=null;
  function use(k,w,h){const q=P[k],u=q.u;gl.useProgram(q.p);
    if(typeof u.uRes!=='undefined')gl.uniform2f(u.uRes,w,h);
    const s=(n,f,...v)=>{if(u[n]!=null)gl[f](u[n],...v)};
    s('uCam','uniform3f',cur.x,cur.y,cur.h);s('uF','uniform2f',cur.fx,cur.fy);s('uMap','uniform2f',FW,FH);s('uHz','uniform1f',cur.hz);s('uRoll','uniform1f',cur.roll);
    s('uT','uniform1f',cur.t);s('uHp','uniform3f',heli.x,heli.y,Math.max(0,heli.alt-ground(heli.x,heli.y)));s('uHf','uniform2f',Math.sin(heli.phi),-Math.cos(heli.phi));s('uTop','uniform1f',hTop+.01);s('uKp','uniform1f',192*scale);
    for(const f of FXLIST)s('fx_'+f[0],'uniform1i',fx[f[0]]?1:0);
    for(const n in T)if(typeof u[n]==='number')bind(u[n],T[n],n==='uN3');
    if(typeof u.uEnv==='number')bind(u.uEnv,F.env.c);if(typeof u.uRef==='number')bind(u.uRef,T.uNz); // standaard onschadelijk; anders zou de spiegelpass uit zichzelf lezen
    return{u,s};
  }
  function bind(i,t,d3){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(d3?gl.TEXTURE_3D:gl.TEXTURE_2D,t)}
  function pass(k,f,extra){gl.bindFramebuffer(gl.FRAMEBUFFER,f?f.f:null);const w=f?f.w:cv.width,h=f?f.h:cv.height;gl.viewport(0,0,w,h);const q=use(k,w,h);if(extra)extra(q);gl.drawArrays(gl.TRIANGLES,0,3)}
  function sprites(mir){
    const {x:cx,y:cy,h:ch,fx:f,fy:g}=cur,rx=-g,ry=f,vis=[];
    for(const c of cities){const dx=c.x-cx,dy=c.y-cy,z=dx*f+dy*g;if(z<3||z>FAR*.93)continue;const t=dx*rx+dy*ry;if(Math.abs(t)>z+8)continue;vis.push([z,t,c])}
    if(!vis.length)return;const tg=mir?F.rf:F.sc,q=use('spr',tg.w,tg.h),blink=(cur.t*2|0)&1;gl.uniform1i(q.u.uMir,mir?1:0);
    for(const[z,t,c]of vis){
      const sp=c.spr||(c.cap?sprCap:sprTown)[c.seed%3];let tx=sprT.get(sp);
      if(!tx){tx=tex(gl.RGBA8,sp.w,sp.h,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(sp.px.buffer),{near:true});sprT.set(sp,tx)}
      const k=sp.uw/sp.w*K/z,sx=RW/2+t/z*K,hz=cur.hz+(sx-RW/2)*cur.roll,gr=ground(c.x,c.y),w=sp.w*k,hh=sp.h*k,b=mir?hz+(ch+gr)*K/z:hz+(ch-gr)*K/z;
      q.s('uCt','uniform4f',c.x,c.y,gr,z);bind(q.u.uTx,tx);q.s('uBc','uniform3f',0,0,0);
      const X=sx-w/2,Y=mir?b+hh:b-hh;q.s('uQ','uniform4f',X,Y,X+w,b);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      if(sp.beacon&&blink){const bx=X+(sp.beacon[0]+.5)*k,by=mir?Y-(sp.beacon[1]+.5)*k:Y+(sp.beacon[1]+.5)*k,r=.9;q.s('uBc','uniform3f',1,0,0);q.s('uQ','uniform4f',bx-r,by-r,bx+r,by+r);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
    }
  }
  function scene(time){
    if(dirty)build();
    const phi=cam.phi;cur={x:cam.x,y:cam.y,h:Math.max(cam.h,ground(cam.x,cam.y)+.8),fx:Math.sin(phi),fy:-Math.cos(phi),hz:cam.hz,roll:cam.roll,t:time%3600};
    for(let i=0;i<RW;i++)hzc[i]=cam.hz+Math.round((i-RW/2)*cam.roll);
    hel=null;gl.bindVertexArray(vao);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
    if(!envOK){pass('env',F.env);bind(0,F.env.c);gl.generateMipmap(gl.TEXTURE_2D);envOK=true}
    const deep=f=>{gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.ALWAYS);gl.depthMask(true);f();gl.depthFunc(gl.LEQUAL)};
    if(fx.refl){deep(()=>pass('refl',F.rf));sprites(true)}
    deep(()=>pass('scene',F.sc,q=>{if(typeof q.u.uRef==='number')bind(q.u.uRef,F.rf.c)}));sprites(false);
    gl.disable(gl.DEPTH_TEST);
    if(fx.vol||fx.cloud)pass('vol',F.vo,q=>bind(q.u.uDep,F.sc.z));
    pass('comb',F.co,q=>{bind(q.u.uCol,F.sc.c);bind(q.u.uDep,F.sc.z);bind(q.u.uVol,F.vo.c);q.s('uSpd','uniform1f',heli.spd/60*.3)});
    bind(0,F.co.c);gl.generateMipmap(gl.TEXTURE_2D);
    sctx.clearRect(0,0,RW,RH);
  }
  function cloudAt(x,y,z){ // zelfde wolk als in de shader, grof, voor de waas over de heli
    const h=(z-CB)/(CT-CB);if(h<0||h>1||!NZ2)return 0;const t=cur.t,fr=v=>v-Math.floor(v);
    const c=NZ2[((fr(y*.0021+.3)*256|0)*256+(fr(x*.0021+t*.0004)*256|0))*4]/255;if(c<.44)return 0;
    const n=nz3[((fr(z*.034)*N3|0)*N3*N3+(fr(y*.0135)*N3|0)*N3+(fr(x*.0135+t*.0025)*N3|0))*2]/255,ss=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
    return clamp((n*ss(0,.18,h)*(1-ss(.35,1,h))-(.8-ss(.44,.66,c)*.46))*4,0,1);
  }
  let hc=0;
  function present(){
    if(heliKey!==heliCol){heliMaps();heliKey=heliCol}
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,T.uOv);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,scr);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    const l=Math.hypot(1,SL),lx=-cur.fy*-1/l,lz=cur.fx/l; // zon in heli-beeld: rechts, omhoog, naar de kijker
    let s=1;if(fx.shadow){const i=((heli.y+MG|0)*FW+(heli.x+MG|0));s=1-.6*clamp((shAt(i)-heli.alt)/1.7,0,1)}
    if(fx.cloud){const d=cloudAt(heli.x,heli.y,heli.alt);hc+=(d*.5-hc)*.15}else hc=0;
    pass('fin',null,q=>{bind(q.u.uCol,F.co.c);q.s('uHt','uniform4f',RW/2,hel?hel[0]:0,hel?hel[1]:0,hel?100+hel[2]:0);q.s('uHl','uniform3f',lx,SL/l,lz);q.s('uHs','uniform1f',s);q.s('uHc','uniform1f',hc)});
  }
  function shAt(i){ // schaduwhoogte op de heli-plek: naar het westen kijken
    let m=-9;for(let d=1;d<70&&(i-d)%FW>0;d++){const v=H[(((i-d)/FW|0)*2)*HW+((i-d)%FW)*2]-d*SL;if(v>m)m=v}return m}
  function ground(x,y){
    if(!H)return 0;const X=(x+MG)*2,Y=(y+MG)*2,i=Math.floor(X),j=Math.floor(Y);if(i<2||j<2||i>=HW-4||j>=HH-4)return 0;
    const u=X-i,v=Y-j,q=j*HW+i,a=H[q],b=H[q+1],c=H[q+HW],d=H[q+HW+1];return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v}
  function sync(){const on=isOn();cv.hidden=!on;scr.style.visibility=on?'hidden':'';if(on&&dirty)build();tq.length=0}

  /* ---------- tempo: te traag? dan minder beeldpunten ---------- */
  const tq=[];
  function tick(ms){
    if(ms<=0||ms>400){tq.length=0;return}tq.push(ms);if(tq.length<90)return;
    const s=tq.slice().sort((a,b)=>a-b)[45];fps=Math.round(1000/s);tq.length=0;
    if(isOn()&&s>23&&scale>1){scale=scale>1.5?1.5:1;targets()}
  }

  /* ---------- deeltjes (2D, ook over het klassieke beeld) ---------- */
  const ps=[];let pt=0;
  function particlesDraw(dt,time){
    if(!fx.part){ps.length=0;return}
    const f=Math.sin(cam.phi),g=-Math.cos(cam.phi),rx=-g,ry=f,gr=groundAt(heli.x,heli.y),low=heli.alt-gr,wet=onWater(heli.x,heli.y),R=Math.random,cold=snowAt(heli.x,heli.y);
    const add=(x,y,z,vx,vy,vz,c,t,s,gv)=>{if(ps.length<220)ps.push({x,y,z,vx,vy,vz,c,t,t0:t,s,g:gv||0})};
    pt+=dt;while(pt>.016){pt-=.016;
      if(R()<.85){const d=6+R()*34,l=(R()-.5)*d*1.8;add(cam.x+f*d+rx*l,cam.y+g*d+ry*l,cam.h-3+R()*7,(R()-.5)*2,(R()-.5)*2,cold>.75?-3-R()*2:.4,cold>.75?'#ffffff':wet?'#ffe9c8':'#ffd27a',1.6+R()*1.4,cold>.75?.07:.05)}
      if(low<4.2)for(let k=0;k<(low<2?3:1);k++){const a=R()*6.283,r=.8+R()*1.4,v=6+R()*7;add(heli.x+Math.cos(a)*r,heli.y+Math.sin(a)*r,gr+.1,Math.cos(a)*v,Math.sin(a)*v,wet?2+R()*4:.8+R()*1.6,wet?(R()<.5?'#ffffff':'#bfe6ff'):cold>.85?'#f2f5ff':R()<.5?'#c9a878':'#8f7450',.5+R()*.6,wet?.07:.13,wet?-9:-.5)}
      if(heli.spd>50&&R()<.8)add(heli.x-f*.9+rx*(R()-.5)*.8,heli.y-g*.9+ry*(R()-.5)*.8,heli.alt+.5,f*heli.spd*.6,g*heli.spd*.6,.6,R()<.35?'#ffb050':'#5a4a68',.22+R()*.2,.10);
    }
    for(let i=ps.length-1;i>=0;i--){const p=ps[i];p.t-=dt;if(p.t<=0){ps.splice(i,1);continue}p.vz+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z=Math.max(gr*0,p.z+p.vz*dt);
      const dx=p.x-cam.x,dy=p.y-cam.y,z=dx*f+dy*g;if(z<1.5||z>60)continue;const X=RW/2+(dx*rx+dy*ry)/z*K,Y=cam.hz+(X-RW/2)*cam.roll+(cam.h-p.z)*K/z,s=clamp(Math.round(p.s*K/z),1,5);
      if(X<-4||X>RW||Y<-4||Y>RH)continue;sctx.globalAlpha=Math.min(1,p.t/p.t0*1.6)*.85;sctx.fillStyle=p.c;sctx.fillRect(X|0,Y|0,s,s)}
    sctx.globalAlpha=1;
  }
  function snowAt(x,y){if(!W0)return 0;const X=x+MG|0,Y=y+MG|0;return X<0||Y<0||X>=FW||Y>=FH?0:W0.hb[Y*FW+X]}

  const api={fx,get ok(){return ok&&!lost},get on(){return isOn()},get cv(){return cv},get gl(){return gl},get scale(){return scale},set scale(v){scale=v;targets()},get fps(){return fps},buildMs:0,
    init,scene,present,ground,particles:particlesDraw,tick,cloudAt:(x,y,z)=>cloudAt(x,y,z),
    get wants(){return ok}, // moet buildWorld gegevens meegeven?
    world(d){W0=d;dirty=true;if(ok)sync()},
    heli(y,rot,dy){hel=[y,rot,dy]},
    set(k,v){const on=isOn();if(k==='*'){for(const f of FXLIST)fx[f[0]]=v}else fx[k]=v;if(k==='erosion'||k==='*')dirty=true;store.set('fx',fx);sync()}
  };
  return api;
})();
