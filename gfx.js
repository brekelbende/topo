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
  ['blur','BEWEGING','Hoe harder je vooruit vliegt, hoe meer de randen van het beeld vegen (motion blur).'],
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
  ['vol','LICHTSTRALEN','Zonnestralen vallen zichtbaar langs bergen en wolken (volumetric light).'],
  ['model','3D-MODELLEN','Landmarks en heli zijn echte bouwwerken in plaats van plaatjes (3D meshes).'],
  ['city','GEBOUWEN','Steden met losse huizen, flats en verlichte ramen (geometry).'],
  ['tree','BOMEN','Bossen met losse bomen in plaats van groene vlakken (instancing).'],
  ['dag','DAG EN NACHT','De zon zakt tijdens de vlucht; daarna volgt een neonnacht met maan en sterren (time of day).'],
  ['weer','WEER','Regen, sneeuw, mist of onweer, afhankelijk van waar je vliegt (weather).'],
  ['leven','LEVEN','Bootjes, autolichtjes, vogels en draaiende windmolens (ambient life).'],
  ['wind','ROTORWIND','De rotor blaast kringen in het water en gras en bomen opzij (downwash).'],
  ['kust','BRANDING','Golven rollen het strand op en ondiep water schijnt door (shoreline).'],
  ['cam','CAMERA','De camera loopt iets achter, trilt bij turbo en vangt de zon in de lens (lens flare).'],
  ['crt','BEELDBUIS','Scanlijnen, lichte bolling en gloed van een oude tv (CRT filter).']
];
const GFX=(()=>{
  const fx={};FXLIST.forEach(f=>fx[f[0]]=true);
  let gl=null,cv=null,lost=false,ok=false,W0=null,dirty=false,H=null,HW=0,HH=0,hTop=26,nz3=null;
  let P={},T={},F={},scale=2,vao=null,envOK=false,hel=null,heliKey='',fps=0;
  const SL=.35,N3=64,CB=11,CT=20; // zonhelling; wolkenlaag van CB tot CT eenheden hoog
  const sprT=new Map();
  // Spaarstand voor trage chips (tablets): eff = wat echt aan staat. De keuze in de instellingen blijft staan.
  const eff={},ECO=[[],['refl','vol'],['refl','vol','cloud','blur','crt']];let eco=0;
  const effs=()=>{for(const k in fx)eff[k]=fx[k]&&!ECO[eco].includes(k)};
  // Sfeer: dag en nacht, weer, rotorwind. De klok loopt alleen tijdens het vliegen en begint bij elk spel opnieuw
  const sf={kl:0,g:null,n:0,sz:.156,sc:[1,1,1],wx:[0,0,0,0],bl:[0,0],wi:0,vast:null,t:0,en:-9,ed:0};
  const KLIMAAT=[ // [lengte, breedte, straal in graden, regen, sneeuw, mist, onweer]
    [-4.8,57,3.2,.9,0,.15,0],[-8,53.4,2.8,.75,0,.25,0],[6,60.6,2.4,.8,0,.1,0],[-7,43,2.4,.7,0,.2,0],[21,67.5,6,0,.9,0,0],[10,62.5,2.4,0,.8,0,0],[27,65,5,0,.75,0,0],[-19,65,4,0,.8,.1,0],
    [9.6,46.8,1.9,0,.8,0,0],[48,62,9,0,.8,0,0],[3,55.2,2.3,.1,0,.9,0],[-2.6,49.9,1.9,.1,0,.85,0],[10.6,45.1,1.4,0,0,.8,0],[19.5,57.2,2.2,0,0,.8,0],[3,43.4,2,.7,0,0,.9],[21,43.5,2.6,.65,0,0,.85],[21,52,2.2,.6,0,0,.75],[14,40.5,2.2,.6,0,0,.8],[35,50,4,.55,0,0,.7]];
  const glad=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
  function sfeer(time){
    const dt=clamp(time-sf.t,0,.1);sf.t=time;if(game!==sf.g){sf.g=game;sf.kl=0}if(state==='play')sf.kl+=dt;
    const k=sf.kl,v=sf.vast;let n=v&&v.n!=null?v.n:!fx.dag?0:zonEcht?zonNacht():k<45?0:k<200?glad(45,200,k):.8+.2*Math.cos((k-200)*.021); // drie kwart minuut goud, dan in tweeënhalve minuut nacht; daarna wisselt het tussen nacht en diepe schemering
    sf.n=n;sf.sz=.156-n*.72;const zon=1-glad(.22,.52,n),maan=glad(.5,.85,n);
    let W=[0,0,0,0],st=0;
    if(v&&v.wx)W=v.wx.slice(),st=v.st||0;
    else if(fx.weer&&PROJ[SETK]){const[PX,PY,PA,PB,PN,PL]=PROJ[SETK],dx=heli.x-PX,dy=heli.y-PY,la=(Math.hypot(dx,dy)-PA)/PB,lo=PL+Math.atan2(dx,dy)/PN*57.2958,c=Math.cos(la*.01745);
      KLIMAAT.forEach((z,i)=>{const e=Math.hypot((lo-z[0])*c,la-z[1])/z[2],s=(1-glad(.6,1,e))*(.45+.55*glad(.3,.6,vnoise(time*.013+i*7.3,i*3.1)));if(s<=0)return;for(let q=0;q<3;q++)W[q]=Math.max(W[q],z[3+q]*s);st=Math.max(st,z[6]*s)});W[3]=clamp(W[0]*.55+W[1]*.35+W[2]*.12+st*.35,0,.9)}
    const l=v?1:1-Math.exp(-dt*.45);for(let q=0;q<4;q++)sf.wx[q]+=(W[q]-sf.wx[q])*l;
    if(st>.25&&sf.bl[1]<.02&&Math.random()<dt*.16*st)sf.bl=[Math.atan2(cur.fx,-cur.fy)+(Math.random()-.5)*1.3,1];else sf.bl[1]*=Math.exp(-dt*(sf.bl[1]>.5?9:3.2)); // flits, met kort nagloeien
    if(v&&v.bl)sf.bl=v.bl.slice();
    const d=1-.62*sf.wx[3];sf.sc=[(zon+maan*.20)*d,(zon*(1-.35*glad(.05,.4,n))+maan*.38)*d,(zon*(1-.45*glad(.05,.4,n))+maan*1.05)*d];
    const gr=ground(heli.x,heli.y);sf.wi=fx.wind?clamp(1-(heli.alt-gr-2)/2.1,0,1)*(state==='play'||v?1:0):0;
  }
  const wantGL=()=>FXLIST.some(f=>f[0]!=='part'&&fx[f[0]]);
  const isOn=()=>ok&&!lost&&wantGL()&&!!W0;

  /* ---------- GLSL ---------- */
  const VS=`#version 300 es
  void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
  const HEAD=`#version 300 es
  precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;
  uniform vec3 uCam;uniform vec2 uF,uRes,uMap;uniform vec3 uPi; // uPi = kijkhoek omlaag (cos, sin) en bovenaanzicht 0-1 (boven.js)
  uniform float uHz,uRoll,uT,uTop,uKp;uniform vec3 uHp;uniform vec2 uHf;
  uniform float uNt,uSz,uWi;uniform vec3 uSc;uniform vec4 uWx;uniform vec2 uBl; // sfeer: nacht 0-1, hoogte van de zon, rotorwind, kleur van zon/maan (1 = gouden uur), weer (regen, sneeuw, mist, donker), bliksem (richting, sterkte)
  uniform sampler2D uH,uAlb,uC1,uC2,uSh,uMx,uNz,uEnv,uSky;uniform sampler3D uN3;
  uniform bool ${FXLIST.map(f=>'fx_'+f[0]).join(',')};
  const float FAR=440.,MG=60.,DMAX=460.,SL=${SL},CB=${CB}.,CT=${CT}.;const vec2 FIELD=vec2(7.,5.);const vec3 SUN=normalize(vec3(-1.,0.,SL));
  vec3 enc(vec3 c){return sqrt(clamp(c,0.,8.)/8.);} vec3 dec(vec3 c){return c*c*8.;}
  vec3 lin(vec3 c){return pow(c,vec3(2.2));}
  vec2 Rv(){return vec2(-uF.y,uF.x);}
  vec2 pix(){vec2 q=gl_FragCoord.xy/uRes*vec2(384.,216.);return vec2(q.x,216.-q.y);}
  vec3 ray(vec2 q){float dx=q.x-192.;float v=(uHz+dx*uRoll-q.y)/192.;return vec3(uF*(uPi.x+uPi.y*v)+Rv()*dx/192.,uPi.x*v-uPi.y);}
  float bayer(vec2 p){ivec2 i=ivec2(p)&3;int v=((i.x^i.y)&1)<<3|(i.y&1)<<2|((i.x^i.y)>>1&1)<<1|(i.y>>1&1);return (float(v)+.5)/16.;}
  float hsh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float stap(float x,float n){return floor(x*n+.5)/n;} // licht in stappen, zoals de klassieke renderer
  vec2 snap(vec2 p){return (floor(p*8.)+.5)/8.;} // het ene raster voor kleur, licht, schaduw en ruis
  float hgt(vec2 p){return textureLod(uH,((p+MG)*2.+.5)/(uMap*2.),0.).r;}
  vec2 cuv(vec2 p){return(p+MG+.5)/uMap;}
  bool inMap(vec2 p){vec2 q=p+MG;return all(greaterThan(q,vec2(1.)))&&all(lessThan(q,uMap-2.));}
  const vec3 FOGC=vec3(.845,.311,.212);
  float sunAz(vec2 d){return dot(normalize(d+1e-5),vec2(-1.,0.));}
  vec3 sfeer(vec3 c,float a){ // nacht: indigo met neonroze in het westen; slecht weer: grijspaars
    c=mix(c,mix(vec3(.085,.075,.25),vec3(.50,.11,.38),smoothstep(.35,1.,a)),uNt*.92);
    if(uWx.z+uWx.w+uBl.y<.01)return c;c=mix(c,mix(vec3(.40,.31,.42),vec3(.13,.11,.25),uNt),clamp(uWx.z*.55+uWx.w*.75,0.,.85));return c+vec3(.35,.32,.6)*uBl.y*.35;}
  vec3 haze(vec2 d){float a=sunAz(d)*.5+.5;if(!fx_atmos)return sfeer(FOGC,a);
    return sfeer(mix(vec3(.25,.15,.38),mix(vec3(.62,.24,.33),vec3(.98,.40,.17),smoothstep(.72,1.,a)),smoothstep(.05,.85,a)),a);}
  float fogAmt(float z,float h){float f;
    if(!fx_atmos)f=pow(clamp((z-90.)/350.,0.,1.),.8);
    else{f=1.-exp(-pow(z*.0052,1.7)*exp(-max(h,0.)*.022));f=max(f,smoothstep(300.,436.,z));}
    if(uWx.x+uWx.y+uWx.z<.01)return f;float w=uWx.z*exp(-max(h,0.)*.14)*.030+(uWx.x+uWx.y)*.0035;return max(f,(1.-exp(-max(z-9.,0.)*w))*.86);} // mist ligt laag en laat de vormen altijd zichtbaar
  vec3 fog(vec3 c,vec2 d,float z,float h){float f=fogAmt(z,h)*(1.-uPi.z);
    if(fx_atmos)c*=mix(vec3(1.),vec3(.96,.86,.9),f);   // blauw/groen dooft het eerst uit
    return mix(c,haze(d),f);}
  vec2 envUV(vec3 d){return vec2(atan(d.x,-d.y)/6.2831853,clamp(atan(d.z,length(d.xy))/1.5707963,.004,.996));}
  vec3 env(vec3 d,float l){
    if(fx_hdri)return dec(textureLod(uEnv,envUV(d),l).rgb);
    float s=clamp(d.z/length(d.xy)*192.,0.,218.);return lin(textureLod(uSky,vec2(atan(d.x,-d.y)/6.2831853,(220.-s)/330.),0.).rgb)*mix(vec3(1.),vec3(.16,.13,.42),uNt)*(1.-.5*uWx.w);}
  vec3 ambient(vec3 n){
    if(!fx_hdri)return vec3(.40,.36,.47)*mix(vec3(1.),vec3(.62,.66,1.15),uNt)+vec3(.5,.5,.8)*uBl.y;
    vec3 e=dec(textureLod(uEnv,envUV(vec3(n.xy,max(n.z*.8,.15))),6.).rgb);return e*.72+vec3(.12,.13,.22)*(.6+.4*n.z)+vec3(.05)+vec3(.16,.17,.34)*uNt*(.65+.35*n.z)+vec3(.05,.05,.06)*uWx.w+vec3(.5,.5,.8)*uBl.y;}
  float cov(vec2 p){return textureLod(uNz,p*.0021+vec2(uT*.0004,.3),0.).r+uWx.w*.17;}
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
  uniform sampler2D uMk;uniform vec4 uLm[3],uLb[3]; // schaduwmasker per landmark: het silhouet zoals de zon het ziet. uLm = plek + tegel, uLb = straal, onderkant, bovenkant
  float lmSh(vec3 p){float s=0.;for(int i=0;i<3;i++){if(uLb[i].x<=0.)continue;vec3 q=p-uLm[i].xyz;float v=q.z+q.x*SL;
      if(abs(q.y)>uLb[i].x||v<uLb[i].y||v>uLb[i].z||q.x<-uLb[i].x)continue;
      vec2 t=vec2(q.y/uLb[i].x*.5+.5,(v-uLb[i].y)/(uLb[i].z-uLb[i].y))*.94+.03;
      s=max(s,textureLod(uMk,(vec2(mod(uLm[i].w,4.),floor(uLm[i].w/4.))+t)/4.,clamp(log2(1.+max(q.x,0.)*.14),0.,3.)).r);}
    return s;}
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
    float L=max(length(d.xy),.05),zs=d.z<0.?-o.z/d.z:1e9,ze=min(FAR,zs),pz=z;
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
    float kr=0.;if(uWi>.01&&z<45.){vec2 e=p.xy-uHp.xy;float r=length(e),k=uWi*smoothstep(.3,1.1,r)*(1.-smoothstep(3.,7.5,r)),w=sin(r*5.2-uT*13.+textureLod(uNz,p.xy*.2,0.).r*3.); // rotorwind: kringen van de heli af
      n=normalize(vec3(n.xy+e/max(r,.1)*w*.34*k,n.z));kr=k*smoothstep(.72,1.,w)*.75*(.35+.65*step(.45,hsh(floor(p.xy*8.)+floor(uT*9.))));}
    float gust=.5;if(fx_rough)gust=smoothstep(.42,.58,textureLod(uNz,p.xy*.0062+vec2(uT*.002),0.).g);
    float cosv=clamp(dot(-v,n),0.02,1.),fr=.03+.97*pow(1.-cosv,5.);fr=min(fr,mix(.38,.24,gust));
    vec3 col=lin(al.rgb)*vec3(.7,1.12,1.18)*mix(vec3(1.),vec3(.85,.62,.52),uNt);
    float sh=fx_shadow?mix(.45,1.,sunSh(vec3(p.xy,0.))):1.;
    col*=(ambient(vec3(0,0,1))*.9+vec3(.62,.50,.42)*uSc*sh);
    if(fx_wave)col*=1.+crest*.22;
    if(fx_sss){float s=pow(clamp(dot(v,vec3(-1.,0.,0.))*.5+.5,0.,1.),2.);
      col+=vec3(.02,.30,.27)*(.12+.45*s)*(max(crest,0.)*.8+smoothstep(.45,1.,c1.r)*.75)*sh*min(uSc.g+.12,1.);}
    float ku=0.;if(fx_kust&&al.a<.3){ku=smoothstep(.68,1.,c1.r)*.62+smoothstep(.16,.46,c2.b)*.38; // ondiep water: het zand schijnt door, met een netje van zonlicht
      float ca=1.-abs(textureLod(uNz,q*.19+vec2(uT*.012,0.),0.).r-textureLod(uNz,q.yx*.21-vec2(0.,uT*.014),0.).r)*7.;
      col=mix(col,(mix(vec3(.05,.44,.46),vec3(.62,.54,.36),smoothstep(.20,.50,c2.b)*.8)+vec3(.30,.32,.22)*max(ca,0.)*ku)*(ambient(vec3(0,0,1))*.8+vec3(.75,.58,.42)*uSc*sh),ku*.62*(1.-smoothstep(120.,260.,z)*.5));}
    vec3 r=reflect(v,n);r.z=abs(r.z)+.02;
    vec3 rc=env(r,fx_hdri?fx_rough?mix(1.5,4.5,gust):2.2:0.);
    if(fx_atmos)rc=mix(rc,haze(r.xy),.35*exp(-r.z*9.));
    if(refl&&fx_refl){
      vec2 uv=gl_FragCoord.xy/uRes+vec2(n.x*Rv().x+n.y*Rv().y,-abs(dot(n.xy,uF))*1.)*mix(.08,.022,smoothstep(8.,120.,z));
      float o=fx_rough?gust*.006+.001:.002;vec4 t=vec4(0.);
      for(int i=0;i<4;i++){vec4 s=textureLod(uRef,uv+vec2(float(i&1)-.5,float(i>>1)*2.-1.)*o,0.);t+=vec4(dec(s.rgb)*s.a,s.a);}
      if(t.a>.1){rc=mix(rc,t.rgb/t.a,t.a*.25);fr=mix(fr,max(fr,.60),t.a*.25);}
    }
    col=mix(col,rc,fr*(1.-ku*.35));
    vec3 hv=normalize(SUN-v);float gl=glint(max(dot(n,hv),0.),fx_rough?mix(.22,.42,gust):.3);
    col+=vec3(1.5,.72,.30)*uSc*min(gl*.06,1.3)*sh*(fx_hdri?1.:.6);
    col+=vec3(.75,.72,.78)*kr*(ambient(vec3(0,0,1))+sh*.6*uSc);
    if(fx_kust&&al.a<.3&&c1.r>.5&&z<230.){ // branding: golven rollen naar het strand, breken en laten schuim achter
      float no=textureLod(uNz,q*.045,0.).r,ph=c1.r*4.+c2.b*3.-uT*.30+no*2.4,w=fract(ph),k=(smoothstep(.62,.95,c1.r)*.45+smoothstep(.12,.36,c2.b)*.55)*(1.-smoothstep(150.,230.,z));
      float top=smoothstep(.82,.94,w)*(1.-smoothstep(.95,1.,w)),na=w*w*w*smoothstep(.50,.66,textureLod(uNz,q*.33-vec2(uT*.01),0.).g)*.7;
      col=mix(col,vec3(.97,.93,.95)*(ambient(vec3(0,0,1))*.9+vec3(.75,.58,.45)*uSc*sh),clamp(max(top*(.55+.45*no),na)*k,0.,.92));}
    if(fx_wave){
      float sp=hsh(floor(p.xy*4.)+floor(uT*5.));if(z<90.&&sp>.9965-uWx.x*.03&&(crest>0.||uWx.x>.3))col+=vec3(.9,.8,.7)*max(uSc,vec3(.25,.25,.4))*(1.-z/90.);
      float cs=c2.b,k=smoothstep(.02,.42,cs);
      float fo=smoothstep(.60,.95,sin(cs*26.-uT*1.3+textureLod(uNz,q*.05,0.).r*7.)*.5+.5)*k+smoothstep(.36,.5,cs)*.55;fo*=1.-smoothstep(.5,.62,cs);
      if(al.a<.3&&!fx_kust)col=mix(col,vec3(.95,.9,.92)*(.5+.5*sh)*mix(vec3(1.),vec3(.45,.45,.75),uNt),clamp(fo*(.45+.7*textureLod(uNz,q*.21,0.).r)*(1.-smoothstep(60.,200.,z)),0.,.85));
    }
    return col;}
  vec3 ground(vec3 p,vec3 d,float z,bool refl){
    // Kleur, licht, schaduw en ruis op hetzelfde raster (een achtste eenheid). Anders liggen er vloeiende overgangen over
    // harde kleurblokken en lijkt het landschap dichtbij dubbel getekend: scherp en onscherp door elkaar.
    // De kleurkaart zelf is grover (een halve eenheid): de opzoekplek wordt met ruis verschoven, zodat randen van akkers, bos en kust grillig worden in plaats van trapjes.
    p.xy=snap(p.xy);bool in_=inMap(p.xy);vec4 al=vec4(.086,.188,.486,0.);
    float lod=max(0.,log2(z*2./uKp)+.35);
    if(in_){vec2 f0=textureLod(uC2,cuv(p.xy),0.).rg;float k=(1.-smoothstep(1.5,3.5,lod))*mix(1.,.5,f0.g)*mix(1.,.45,min(1.,f0.r*2.)); // akkers en straten houden hun vorm, bos en kust mogen grillig
      vec2 w=(textureLod(uNz,p.xy*.21,0.).rg-.5)*1.5+(textureLod(uNz,p.xy*.63+.3,0.).gr-.5)*.7+(vec2(hsh(p.xy*8.),hsh(p.yx*8.+7.))-.5)*.28;
      al=textureLod(uAlb,(p.xy+w*k+MG)/uMap,lod);vec4 a0=textureLod(uAlb,(p.xy+w*k*.35+MG)/uMap,lod);if((al.a<.9)!=(a0.a<.9))al=a0;} // oevers: weinig verschuiven, anders valt een rivier in stukken
    if(al.a<.62)return water(p,d,z,vec4(al.rgb,al.a),refl);
    p.z=hgt(p.xy);vec4 c1=textureLod(uC1,cuv(p.xy),0.),c2=textureLod(uC2,cuv(p.xy),0.);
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
    if(fx_noise&&c2.g>.5&&z<70.){ // ploegvoren: per akker een eigen richting, vervaagt voordat het gaat flikkeren
      vec2 c=floor((q+(t2.rg-.5)*2.)/FIELD);float t=hsh(c+3.)*3.14,f=sin(dot(q,vec2(cos(t),sin(t)))*(9.+hsh(c)*5.));
      a*=1.+f*.13*smoothstep(.5,.9,c2.g)*(1.-smoothstep(28.,70.,z));}
    if(fx_normal){float k=.30+rocky*1.5+forest*.8+snowy*.45;k*=1.-smoothstep(60.,260.,z)*.6;
      n=normalize(n+vec3(((t1.ba-.5)*1.5+(t2.ab-.5)*.9)*k,0.));}
    float nat=0.;if(fx_kust&&c2.b<.75&&p.z<1.2&&mt<.2){float sw=.545+.05*sin(uT*1.9*.98-textureLod(uNz,q*.045,0.).r*16.);nat=1.-smoothstep(sw,sw+.05,c2.b);a*=mix(vec3(1.),vec3(.62,.60,.66),1.-smoothstep(.58,.68,c2.b));a=mix(a,vec3(.9,.86,.88),nat*.75);} // nat zand en uitlopend schuim
    if(uWi>.01&&z<45.){vec2 e=q-uHp.xy;float r=length(e),k=uWi*(1.-smoothstep(3.,7.,r))*(1.-rocky)*(1.-city),w=sin(r*3.6-uT*15.+t1.r*6.);a*=1.+.30*k*w*(1.-snowy*.6);} // gras golft weg onder de rotor
    a=mix(a,a*vec3(.72,.74,.82),uWx.x*.6);
    float ndl=dot(n,SUN),sh=1.;if(fx_shadow)sh=sunSh(p)*(1.-.68*lmSh(p));
    float ao=1.;if(fx_ao)ao=pow(c1.a,2.6);
    float dif=max(ndl,0.);
    vec3 sun=vec3(2.35,1.62,1.02)*uSc;
    if(fx_sss)dif=mix(dif,max((ndl+.45)/1.45,0.)*.95,snowy*.8);
    ao=stap(ao,8.);
    vec3 col=a*(sun*stap(dif*sh*mix(1.,ao,.45),20.)+ambient(n)*ao*1.15);
    float tw=clamp(dot(v,vec3(-1.,0.,0.)),0.,1.);
    if(fx_sss){col+=a*vec3(1.5,2.1,.45)*forest*(.12+pow(tw,2.)*1.0)*sh*uSc;col+=vec3(.10,.17,.34)*snowy*(1.-sh*max(ndl,0.))*.55;}
    if(fx_rough){float r=mix(.62,.30,snowy);r=mix(r,.42,rocky);r=mix(r,.30,city);r=mix(r,.24,(1.-smoothstep(.56,.72,c2.b)));r=clamp(r+(t1.g-.5)*.25,.16,.9);
      vec3 hv=normalize(SUN-v);float f=.04+.5*pow(1.-max(dot(hv,-v),0.),5.);
      col+=sun*glint(max(dot(n,hv),0.),r)*f*(.35+snowy*1.1+rocky*.7+city*.6)*sh*step(0.,ndl)*1.7;}
    return col;}
  `;
  const SKYF=`
  vec3 skyCol(vec3 d){
    float s=d.z/length(d.xy);vec3 c=env(d,0.);vec4 sn=vec4(0.);
    vec3 w=vec3(-d.y,0.,d.z)/max(-d.x,1e-4);vec2 k=vec2(w.x,w.z-uSz)*192.;float r=length(k); // gestreepte Outrun-zon, pal west
    if(d.x<0.&&r<40.&&s>0.){float y=-k.y;bool b=y>-6.&&mod(y+6.,9.)<1.5+(y+6.)*.09;
      if(!b){float f=(y+40.)/80.;sn=vec4(lin(vec3(1.,.94-f*.66,.42-f*.05))*(fx_hdri?1.7:1.),1.);}}
    else if((fx_hdri&&s>.45)||uNt>.05){vec2 g=vec2(atan(d.x,-d.y)*244.,s*192.);float q=hsh(floor(g)),st=max(fx_hdri?smoothstep(.45,.8,s):0.,uNt*smoothstep(.05,.3,s));
      if(q>.9982-.0022*uNt)c+=mix(vec3(.9,.85,1.),vec3(1.,.65,.95),step(.9992,q))*st*(.7+.3*sin(uT*2.+q*9e4))*(1.-uWx.w*.85);}
    if(d.x<0.&&uNt>.35){vec2 m=vec2(w.x+.36,w.z-.29)*192.;float l=length(m),a=smoothstep(.35,.8,uNt)*(1.-uWx.w*.8); // maan: links boven de plek van de zon, met kraters
      if(l<13.){float kr=textureLod(uNz,floor(m)*.021+.2,0.).r;c=mix(c,vec3(1.25,1.2,1.35)*(.72+.42*smoothstep(.38,.6,kr))*(1.-.3*smoothstep(4.,13.,length(m-vec2(4.,3.)))),a);}
      else c+=vec3(.20,.17,.38)*a*exp(-(l-13.)*.045);}
    if(uBl.y>.12&&s>0.&&s<.42){float az=atan(d.x,-d.y)-uBl.x,y=floor(s*90.),x=(textureLod(uNz,vec2(y*.031,uBl.x),0.).r-.5)*.16+(hsh(vec2(y,uBl.x*50.))-.5)*.006; // bliksemschicht
      if(abs(az-x)<.0045)c+=vec3(3.,2.8,4.)*uBl.y;}
    if(fx_atmos)c=mix(c,haze(d.xy),.92*exp(-max(s,0.)*13.));
    c=mix(c,sn.rgb,sn.a*smoothstep(-.01,.12,s)*(fx_atmos?1.-.6*exp(-max(s,0.)*22.):1.));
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
    vec3 nc=mix(vec3(.012,.010,.055),vec3(.075,.045,.24),pow(t,1.6));nc=mix(nc,vec3(.50,.07,.36),pow(t,5.)*smoothstep(.45,1.,a)*.85);nc=mix(nc,vec3(.16,.10,.40),pow(t,7.)*.6*(1.-a));
    float ds=length(vec2(acos(clamp(a*2.-1.,-1.,1.)),el-max(uSz,-.25)));
    c+=vec3(.85,.26,.05)*exp(-ds*3.6)+vec3(.22,.04,.08)*exp(-ds*1.5);c=mix(c,nc,uNt);
    vec2 q=vec2(u.x*6.,el*7.);float n=textureLod(uNz,vec2(u.x*3.,el*1.9),0.).r*.6+textureLod(uNz,vec2(u.x*9.+.3,el*6.3),0.).g*.4;
    float w=smoothstep(.50,.72,n)*smoothstep(.06,.22,el)*(1.-smoothstep(.5,1.2,el));           // hoge sluierwolken, van onderen aangelicht
    c=mix(c,mix(vec3(.36,.12,.34),vec3(1.5,.52,.36),pow(a,2.))*mix(vec3(1.),vec3(.14,.12,.32),uNt),w*.55);
    c=mix(c,mix(vec3(.30,.23,.33),vec3(.055,.05,.13),uNt)*(.7+.6*n),uWx.w*.8);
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
    float jit=bayer(gl_FragCoord.xy);vec3 v=normalize(d);float c=dot(v,normalize(vec3(-1.,0.,mix(max(uSz,0.),.42,uNt))));vec3 acc=vec3(0.);float tr=1.;
    if(fx_vol){float ze=min(zS,240.),dl=ze/24.;float ph=min(hg(c,.55),2.4)*.55+.10;vec3 s=vec3(0.);
      for(int i=0;i<24;i++){float z=(float(i)+jit)*dl;vec3 p=uCam+d*z;if(p.z>34.)break;
        float l=shade0(p.xy,p.z);if(l>0.)l*=cshade(p);s+=l*exp(-p.z*.055)*exp(-z*.004);}
      acc+=vec3(1.,.50,.22)*uSc*s*dl*ph*.0036*(dz>=1.?.5:1.);}
    if(fx_cloud){float a=(CB-uCam.z)/d.z,b=(CT-uCam.z)/d.z;if(abs(d.z)<1e-4){a=uCam.z>CB&&uCam.z<CT?0.:1e5;b=1e5;}
      float z0=max(min(a,b),.5),z1=min(max(a,b),min(zS,330.));
      if(z1>z0){float n=min(34.,8.+(z1-z0)*.8),L=z1-z0;
        vec3 lit=vec3(1.75,.92,.60)*uSc*(.5+.32*min(hg(c,.5),2.2)),amb=(fx_hdri?vec3(.50,.33,.52):vec3(.52,.34,.46))*mix(vec3(1.),vec3(.34,.30,.62),uNt)*(1.-.45*uWx.w)+vec3(.6,.6,.9)*uBl.y;
        vec3 hz=haze(d.xy);for(int i=0;i<34;i++){if(float(i)>=n||tr<.03)break;float t=(float(i)+jit)/n,z=z0+L*t*t,dl=2.*L*t/n;vec3 p=uCam+d*z; // stapjes worden groter met de afstand
          float e=cden(p,z<130.);if(e<.01)continue;
          float od=cden(p+SUN*2.2,false)+cden(p+SUN*5.,false)*1.3;float l=exp(-od*1.5)*(1.-exp(-e*4.)*.35);
          float ss=e*dl*.42*smoothstep(1.,16.,z);float al=(1.-exp(-ss))*(1.-smoothstep(110.,290.,z));
          vec3 cc=lit*l+amb*(.55+.6*(p.z-CB)/(CT-CB));cc=mix(cc,hz,fogAmt(z,p.z)*.8);
          acc+=tr*al*cc;tr*=1.-al;}}}
    float bv=smoothstep(0.,.55,uPi.z);acc*=1.-bv;tr=mix(tr,1.,bv); // van boven: door de wolken heen kijken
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
  fin:HEAD+`uniform sampler2D uDep;uniform vec2 uIn;uniform vec3 uFl;uniform sampler2D uCol,uOv,uHn;uniform vec4 uHt;uniform vec3 uHl;uniform float uHs,uHc,uDt;out vec4 o;
  vec3 neer(vec2 q,vec3 c){ // regen en sneeuw, in dezelfde grove pixels als de rest
    if(uWx.x>.02){float a=0.;for(int i=0;i<3;i++){float f=float(i),x=floor(q.x+q.y*(.16+uRoll*.9)+f*37.),l=16.+f*15.,y=q.y/l-uT*(4.6-f*.7)+hsh(vec2(x,f))*17.,r=hsh(vec2(x+f*91.,floor(y)));
        a=max(a,step(1.-.075*uWx.x*(1.+f*.25),r)*smoothstep(.35,1.,1.-fract(y))*(.22+f*.13));}
      c=mix(c,ambient(vec3(0.,0.,1.))*1.5+vec3(.16,.17,.24),a*.8);}
    if(uWx.y>.02){float a=0.;for(int i=0;i<4;i++){float f=float(i),s=13.+f*11.;vec2 g=q+vec2(sin(uT*.7+f*2.+q.y*.02)*9.-uT*(6.+f*5.),-uT*(17.+f*15.));vec2 e=floor(g/s);float r=hsh(e+f*19.);
        if(r<.62*uWx.y){vec2 m=(vec2(hsh(e+3.),hsh(e+8.))*.7+.15)*s,k=abs(floor(g-e*s)-floor(m));if(max(k.x,k.y)<(f<2.?.5:1.5)&&k.x+k.y<1.5)a=.55+f*.11;}}
      c=mix(c,ambient(vec3(0.,0.,1.))*1.6+vec3(.30)*max(uSc,vec3(.3)),a*.85);}
    return c;}
  vec3 lens(vec2 u,vec3 c){ // zon in de lens: streep, gloed en spiegelvlekken, alleen als de zon vrij staat
    float vrij=0.;for(int i=0;i<5;i++){vec2 s=uFl.xy+vec2(float(i%3)-1.,float(i/3)*1.6-.6)*vec2(.028,.05);if(s.x>0.&&s.y>0.&&s.x<1.&&s.y<1.)vrij+=step(.999,textureLod(uDep,s,0.).r)*.2;}
    float k=uFl.z*vrij;if(k<.01)return c;vec2 a=vec2(1.7778,1.),e=(u-uFl.xy)*a;c+=vec3(1.,.42,.24)*k*.34*exp(-length(e)*3.)+vec3(1.,.30,.50)*k*.85*exp(-abs(e.y)*75.)*exp(-abs(e.x)*2.2);
    vec2 as=vec2(.5)-uFl.xy;for(int i=0;i<5;i++){float f=float(i);vec2 g=(u-(uFl.xy+as*(.55+f*.42)))*a;float r=.022+.030*hsh(vec2(f,4.)),l=max(abs(g.x)*.866+abs(g.y)*.5,abs(g.y));
      c+=mix(vec3(1.,.35,.25),i==1||i==3?vec3(.25,.9,.8):vec3(.7,.35,1.),.6)*k*(.13*(1.-smoothstep(r*.92,r,l))+.16*smoothstep(r*.8,r*.92,l)*(1.-smoothstep(r*.92,r,l)));}
    return c;}
  void main(){vec2 u=gl_FragCoord.xy/uRes,su=u;float rand=1.;
    if(fx_crt){vec2 e=u*2.-1.;e*=1.+vec2(.012,.020)*e.yx*e.yx;su=e*.5+.5;vec2 b=(1.-abs(e))*vec2(384.,216.);rand=clamp(min(b.x,b.y)*.5,0.,1.)*step(1.,b.x+b.y-1.);u=(floor(clamp(su,0.,.9999)*uIn)+.5)/uIn;} // licht bolle buis; het beeld blijft in zijn eigen pixels
    vec2 q=u*vec2(384.,216.);q.y=216.-q.y;vec2 ip=u*uIn;vec3 c=dec(textureLod(uCol,u,0.).rgb);
    vec3 b=vec3(0.);for(int i=2;i<7;i++){vec3 m=dec(textureLod(uCol,u,float(i)).rgb);b+=max(m-.55,0.)*(.5+.1*float(i));}
    c+=b*(fx_hdri?.13:.07);
    vec4 ov=texelFetch(uOv,ivec2(q),0);
    if(ov.a>0.&&textureLod(uCol,u,0.).a<.5){vec3 k=ov.rgb/ov.a;if((k.b>.9&&k.g-k.r>.03&&k.g-k.r<.075)||max(k.r,k.g)<.08)ov=vec4(0.);} // kringen en schaduwvlek (aan hun kleur te kennen) liggen onder de 3D-heli
    if(uPi.z>0.&&textureLod(uCol,u,0.).a<.5)ov=vec4(0.); // van boven: grenzen en stippen onder de heli door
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
    c=neer(floor(q*2.)*.5,c);if(uFl.z>.01)c=lens(u,c);
    if(fx_grade){
      float l=dot(c,vec3(.3,.55,.15));c=mix(vec3(l),c,1.18);c*=mix(vec3(.80,.94,1.22),vec3(1.10,1.0,.88),smoothstep(.03,.55,l));
      c=max(c,0.);c=c*mix(vec3(.72),vec3(1.10),smoothstep(0.,.32,l));
      vec2 w=u-.5;c*=1.-dot(w,w)*.85;}
    c=max(c,0.);float mc=max(c.r,max(c.g,c.b));                       // zachte schouder op het felste kanaal: oranje blijft oranje
    if(mc>.6){float k=.6+(1.-exp(-(mc-.6)/.55))*.4;c*=k/mc;c=mix(c,vec3(k),smoothstep(1.4,5.,mc)*.45);}
    c=pow(c,vec3(1./2.2));
    float n=36.;c=floor(c*n+bayer(ip))/n;               // geordende dithering: weinig kleurstappen, zoals toen
    if(fx_crt){float y=su.y*216.,l=dot(c,vec3(.33)),sl=.5-.5*cos(6.2831853*y);c*=mix(1.,.74+.36*sl,smoothstep(1.4,2.6,uRes.y/216.)*(1.-l*.45)); // beeldlijnen: in het felle licht lopen ze dicht
      float m=mod(floor(gl_FragCoord.x),3.);c*=vec3(m==0.?1.07:.975,m==1.?1.07:.975,m==2.?1.07:.975);vec2 e=su-.5;c*=(1.06-dot(e,e)*.42)*rand;}
    o=vec4(c,1.);}`,
  spr:HEAD+`uniform sampler2D uTx;uniform vec4 uCt;uniform vec3 uBc;uniform bool uMir;in vec2 vU;out vec4 o;
  void main(){float z=uCt.w;gl_FragDepth=clamp((z-1.5)/DMAX,0.,1.);
    if(uBc.x>0.){o=vec4(enc(vec3(5.,.35,.3)),1.);return;}
    vec4 t=texture(uTx,vU);if(t.a<.5)discard;vec3 a=lin(t.rgb);
    vec2 d=uCt.xy-uCam.xy;float sh=fx_shadow?mix(.35,1.,shade0(uCt.xy-vec2(4.,0.),uCt.z+2.5*(1.-vU.y)+.5)*cshade(vec3(uCt.xy,uCt.z+1.))):1.;
    float side=uF.x*.5+.5,x=(vU.x-.5)*Rv().x;                                      // zon west: kant van de zon lichter
    vec3 c=a*(vec3(1.35,.95,.66)*uSc*sh*clamp(.55+side*.45-x*.9,.15,1.3)+ambient(vec3(-uF*.6,.6))*1.1);
    if(fx_ao)c*=mix(.5,1.,smoothstep(0.,.35,1.-vU.y));
    if(t.r>.97&&t.g>.85&&t.b<.6)c=vec3(2.2,1.35,.45);                              // verlichte ramen
    o=vec4(enc(fog(c,d,z,uCt.z+2.)),1.);}`,
  mesh:HEAD+`uniform float uSol;uniform vec4 uSd;in vec3 vP,vN;in vec2 vT;flat in vec4 vC;flat in float vM;out vec4 o;
  ${'float glint(float x,float r){float a=r*r;a*=a;float d=x*x*(a-1.)+1.;return a/(3.14*d*d);}'}
  void main(){float z=1./gl_FragCoord.w;gl_FragDepth=clamp(z/DMAX,0.,1.);int m=int(vM+.5);
    vec2 fw=fwidth(vT);
    if(m==2){vec2 u=fract(vT),w=max(vec2(.075),fw*.55);float g=abs(u.x-u.y),h=abs(1.-u.x-u.y); // vakwerk: rand, dwarsligger en kruis; ver weg lopen de lijnen dicht
      if(min(u.x,1.-u.x)>w.x*1.5&&min(u.y,1.-u.y)>w.y&&min(g,h)>max(w.x,w.y)*.95)discard;}
    if(m==7){float f=(1.-vT.y)*smoothstep(0.,.3,min(vT.x,1.-vT.x)+.08)*(.35+1.1*textureLod(uNz,snap(vP.xy)*.31+uT*.02,0.).r);if(f<.12+.8*bayer(gl_FragCoord.xy))discard;} // schuim van bootjes (leven.js): gespikkeld doorzichtig
    vec3 d=vP-uCam,v=normalize(vec3(d.xy,vP.z-uCam.z)),n=normalize(vN);if(dot(n,v)>0.)n=-n;
    vec3 a=lin(vC.rgb),sun=vec3(2.35,1.62,1.02)*uSc;
    if(fx_noise&&(m==0||m==4)){vec2 q=abs(n.z)>.7?vP.xy:vec2(vP.x+vP.y,vP.z);a*=.80+.40*textureLod(uNz,q*.35,max(0.,log2(z*.03))).r;}
    if(m==3){o=vec4(enc(fog(a*(3.2+1.6*uNt),d.xy,z,vP.z)),1.);return;}
    float sh=uSd.x;if(fx_shadow&&uSd.x>.99)sh=sunSh(vP+vec3(-.4,0.,.1));
    float ndl=dot(n,SUN),dif=max(ndl,0.);vec3 gl=vec3(0.);
    if(m==4){ // muur met raampjes: per raam een loting of het licht brandt
      vec2 c=vT/vec2(.17,.20),i=floor(c),u=c-i,e=fw/vec2(.17,.20);float r=hsh(i+floor(vP.xy*.7+n.xy*3.)*7.),far=smoothstep(.45,1.1,max(e.x,e.y));
      float win=step(.25,u.x)*step(u.x,.75)*step(.25,u.y)*step(u.y,.78);vec3 lc=r>.93?vec3(.55,.95,1.3):r>.87?vec3(1.5,.45,1.05):vec3(1.9,1.15,.42);
      float on=step(.52,r);a=mix(a,a*mix(vec3(1.),vec3(.22,.2,.34),win*(1.-on)),1.-far);gl=mix(lc*win*on,vec3(.30,.19,.08),far)*mix(1.25,.55,dif*sh)*(1.+uNt*.7);}
    if(m==6){if(fx_sss)gl+=a*vec3(1.4,1.9,.4)*pow(clamp(-v.x,0.,1.),2.)*.55*sh*uSc;dif=dif*.8+.12;}
    vec3 c=a*(sun*dif*sh+ambient(n)*1.15)+gl;
    if((m==1||m==5)&&fx_rough){vec3 r=reflect(v,n);float f=.04+.96*pow(1.-max(dot(n,-v),0.),5.),g=m==5?.9:.35;
      c+=env(vec3(r.xy,abs(r.z)+.02),m==5?2.:4.)*mix(f,1.,m==5?.25:.12)*g;c+=sun*glint(max(dot(n,normalize(SUN-v)),0.),m==5?.2:.36)*.10*sh*step(0.,ndl);}
    else if(fx_rough&&m==0)c+=sun*glint(max(dot(n,normalize(SUN-v)),0.),.5)*.03*sh*step(0.,ndl);
    if(fx_ao)c*=mix(.62,1.,smoothstep(0.,uSd.z,vP.z-uSd.y));
    o=vec4(enc(uSol>.5?c:fog(c,d.xy,z,vP.z)),1.);}`,
  hel:HEAD+`uniform vec4 uHv;in vec3 vP,vN;in vec2 vT;flat in vec4 vC;flat in float vM;out vec4 o; // de heli (heli3d.js). uHv = zon, wolkenwaas, uitlaatgloed, zwaailicht
  // alfa 0 = heli: daar laat het eindbeeld kringen en grondschaduw uit de 2D-laag weg
  float spec(float x,float r){float a=r*r;a*=a;float d=x*x*(a-1.)+1.;return a/(3.14*d*d);}
  void main(){int m=int(vM+.5);vec3 a=lin(vC.rgb),v=normalize(vP-uCam),n=normalize(vN),sun=vec3(1.5,1.1,.74)*mix(uSc,vec3(.8,.8,1.),uNt*.35);const vec3 W=vec3(.95,.62,.55);
    if(m==5){ // rotorschijf: lichte waas, donkere veeg achter elk blad, streepje van de gele punten
      float t=fract(vT.x),e=pow(t,3.),r=vT.y;vec3 c=mix(vec3(.80,.78,.92),vec3(.05,.035,.10),e*.9);float al=(.20+.45*e)*smoothstep(.05,.3,r);
      if(r>.94){c=mix(c,vec3(1.1,.75,.2),.6);al+=.12;}o=vec4(enc(mix(c,W,uHv.y)),al);return;}
    vec3 c;if(m==3)c=mix(vec3(.10,.03,.02),vec3(2.3,.62,.07),uHv.z);
    else if(m==6)c=a*1.7;else if(m==7)c=mix(a*.35,vec3(5.,.8,.6),uHv.w);
    else{
      float sh=uHv.x;if(fx_shadow)sh*=mix(.6,1.,cshade(vP));
      float nv=max(dot(n,-v),0.),dif=max(dot(n,SUN),0.)*sh,fr=pow(1.-nv,m==4?3.:4.),wr=0.;
      if(fx_pbr&&m==0){float q=textureLod(uNz,vT*.13+vC.rg*3.,0.).r;wr=smoothstep(.70,.78,q)*.5;a=mix(a,vec3(.34,.31,.32),wr*.5);} // hier en daar dof geworden lak
      c=a*(sun*dif+ambient(n)*1.05+vec3(.17,.16,.2)*(.4+nv));                                            // het laatste: beetje licht van de kijker, zodat de kleur in de schaduw leesbaar blijft
      vec3 rf=reflect(v,n);vec3 ev=env(vec3(rf.xy,abs(rf.z)+.03),m==4?1.5:m==2?3.:4.);
      float g=m==4?.55+.45*fr:m==2?.35:m==0?.05+.3*fr:.03;if(!fx_pbr)g*=.5;c+=ev*g;
      float r=m==4?.2:m==2?.35:mix(.33,.5,wr);if(m!=1&&fx_rough)c+=sun*spec(max(dot(n,normalize(SUN-v)),0.),r)*(m==4?.12:.06)*sh*step(0.,dot(n,SUN));
      c=c*.84+vec3(1.5,.65,.2)*uSc*pow(1.-nv,4.)*max(-v.x,0.)*.4*sh;                                              // tegenlicht: gouden rand
    }
    o=vec4(enc(mix(c,W,uHv.y)),0.);}`,
  msk:`#version 300 es
  precision highp float;in vec2 vT;flat in float vM;out vec4 o;void main(){if(vM>1.5&&vM<2.5){vec2 u=fract(vT);if(min(u.x,1.-u.x)>.13&&min(u.y,1.-u.y)>.09&&min(abs(u.x-u.y),abs(1.-u.x-u.y))>.09)discard;}o=vec4(1.);}`
  };
  // Meshes: zelfde projectie als de stralen (y-shear). uM/uO = stand en plek; aI/aR/aT = plek, draaiing en tint per boom. uMir = -1: spiegelbeeld in het water
  const VSM=`#version 300 es
  precision highp float;layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aU;layout(location=3)in vec4 aC;layout(location=4)in vec4 aI;layout(location=5)in float aR;layout(location=6)in vec4 aT;
  uniform vec3 uCam,uO,uPi;uniform vec2 uF;uniform mat3 uM;uniform float uHz,uRoll,uMir,uFar,uT,uWi;uniform vec3 uHp;out vec3 vP,vN;out vec2 vT;flat out vec4 vC;flat out float vM;
  void main(){float c=cos(aR),s=sin(aR);mat3 R=mat3(c,s,0.,-s,c,0.,0.,0.,1.);vec3 w=uO+aI.xyz;float zi=dot(w.xy-uCam.xy,uF);
    float k=aI.w;if(uFar>0.)k*=1.-smoothstep(uFar*.7,uFar,length(w.xy-uCam.xy));
    vP=w+uM*(R*aP)*k;
    if(uFar>0.&&aP.z>.15){vec2 e=w.xy-uHp.xy;float l=length(e),b=uWi*(1.-smoothstep(2.,8.,l));vP.xy+=(e/max(l,.3)*b*.34*(.8+.2*sin(uT*17.+l*2.))+vec2(sin(uT*1.3+w.x),cos(uT*1.1+w.y))*.025)*aP.z;}vN=uM*(R*aN);vT=aU;vC=vec4(aC.rgb*aT.rgb,1.);vM=floor(aC.a*255.+.5);
    vec2 d=vP.xy-uCam.xy;float z=dot(d,uF),x=dot(d,vec2(-uF.y,uF.x)),dh=uMir<0.?uCam.z+vP.z:uCam.z-vP.z,z0=z;z=z0*uPi.x+dh*uPi.y;dh=dh*uPi.x-z0*uPi.y;
    gl_Position=vec4(x,z-2.*(uHz*z+x*192.*uRoll+dh*192.)/216.,z-2.4,z);}`;
  const VSK=`#version 300 es
  precision highp float;layout(location=0)in vec3 aP;layout(location=2)in vec2 aU;layout(location=3)in vec4 aC;uniform vec4 uB;out vec2 vT;flat out float vM;
  void main(){vT=aU;vM=floor(aC.a*255.+.5);float v=aP.z+aP.x*${SL};vec2 t=vec2(aP.y/uB.x,(v-uB.y)/(uB.z-uB.y)*2.-1.)*.94;gl_Position=vec4(t,0.,1.);}`;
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
    const w=Math.round(RW*scale),h=Math.round(RH*scale);if(!eff.crt){cv.width=w;cv.height=h}mt=0;
    F.sc=target(w,h,'hdr',true);F.rf=target(w>>1,h>>1,'hdr',true);F.vo=target(w>>1,h>>1,'rgba',false);F.co=target(w,h,'hdr',true,true); // co heeft diepte voor de 3D-heli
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
    effs();const oc=h1.slice();for(const c of cities){if(fx.model&&has3D&&MODELS[nameOf(c.spr)]||fx.city&&has3D&&!nameOf(c.spr))continue;const R=c.cap?2:1;for(let y=-R;y<=R;y++)for(let x=-R;x<=R;x++){const i=(c.y+MG+y|0)*FW+(c.x+MG+x|0);oc[i]+=c.cap?4:2.6}}
    for(const m of CT_||[])if(m.va){gl.deleteVertexArray(m.va);gl.deleteBuffer(m.bf)}CT_=null;treesOff(); // andere kaart: gebouwen en bomen opnieuw
    if(fx.city&&has3D){CT_=[];const land=(x,y)=>{const X=(x+MG)*2|0,Y=(y+MG)*2|0;return X>1&&Y>1&&X<MW-1&&Y<MH-1&&(w.alb[Y*MW+X]>>>24)>200};
      for(const c of cities){const b=meshBuilder(),nm=nameOf(c.spr);cityMesh(b,c,nm?Math.max(VRIJ[nm]||0,c.spr.uw*.5+.7):0,land,ground,(x,y,z)=>{const i=(y+MG|0)*FW+(x+MG|0);oc[i]=Math.max(oc[i],h1[i]+z*.9)});const m=b.done();if(m.n)CT_.push(Object.assign(upload(m),{c,lm:!!nm}))}}
    const sh=new Float32Array(n*2);for(let y=0;y<FH;y++){let c=-9,d=0;for(let x=1;x<FW;x++){const i=y*FW+x,p=oc[i-1];if(p>=c){c=p;d=0}c-=SL;d++;sh[i*2]=Math.max(c,-9);sh[i*2+1]=Math.min(d,60)}}
    // maxima per blok van 8 (R) en 32 (G) eenheden incl. buren: daarboven mag een straal in één keer doorspringen
    const mw=Math.ceil(FW/8),mh=Math.ceil(FH/8),m1=new Float32Array(mw*mh),mx=new Float32Array(mw*mh*2);
    for(let y=0,i=0;y<FH;y++)for(let x=0;x<FW;x++,i++){const k=(y>>3)*mw+(x>>3);if(h1[i]>m1[k])m1[k]=h1[i]}
    for(let y=0;y<mh;y++)for(let x=0;x<mw;x++)for(const[r,c]of[[1,0],[4,1]]){let m=0;for(let v=Math.max(0,y-r);v<=Math.min(mh-1,y+r);v++)for(let u=Math.max(0,x-r);u<=Math.min(mw-1,x+r);u++){const q=m1[v*mw+u];if(q>m)m=q}mx[(y*mw+x)*2+c]=m}
    {const b=new Float32Array(n);for(let i=0;i<n;i++)b[i]=sh[i*2];blur(b,FW,FH,1,1);for(let i=0;i<n;i++)sh[i*2]=b[i]} // rafels tussen de rijen wegpoetsen
    const c1=new Uint8Array(n*4),c2=new Uint8Array(n*4);
    for(let i=0;i<n;i++){const k=w.lc[i],j=i*4;c1[j]=clamp(w.inl[i]*2,0,1)*255;c1[j+1]=clamp(w.hb[i]*.5,0,1)*255;c1[j+2]=(k===LOOF||k===NAALD)&&w.hb[i]<.55?255:0;c1[j+3]=ao[i]*255;
      c2[j]=k===STAD?255:k===VOOR?110:0;c2[j+1]=k===AKK&&w.hb[i]<.5?255:0;c2[j+2]=w.coast[i]*255;c2[j+3]=clamp(w.mtH[i]/16,0,1)*255}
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
    P={};T={};F={};sprT.clear();ML={};CT_=null;TR.clear();trB=null;heliKey='';envOK=false;
    for(const k in FS)P[k]=prog(({spr:VSS,mesh:VSM,hel:VSM,msk:VSK})[k]||VS,FS[k],k); // eerst alles starten, dan pas opvragen: zo kan de driver parallel compileren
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
    trap=Math.max(0,(store.get('tempo',0)|0)-1);scale=TRAP[trap][0];eco=TRAP[trap][1];effs(); // begin één trap boven wat vorige keer lukte: snel goed, en toch weer omhoog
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

  /* ---------- 3D-modellen (models.js), gebouwen en bomen ---------- */
  let ML={},lmN=0,CT_=null,near3=[];const TR=new Map();let trB=null;
  const has3D=typeof MODELS!=='undefined';
  const nameOf=sp=>{if(sp)for(const k in lmSpr)if(lmSpr[k]===sp)return k;return null};
  function attrs(){gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,36,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,36,12);
    gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,2,gl.FLOAT,false,36,24);gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,4,gl.UNSIGNED_BYTE,true,36,32)}
  function upload(m){const va=gl.createVertexArray(),bf=gl.createBuffer();gl.bindVertexArray(va);gl.bindBuffer(gl.ARRAY_BUFFER,bf);gl.bufferData(gl.ARRAY_BUFFER,m.data,gl.STATIC_DRAW);attrs();gl.bindVertexArray(vao);
    return{va,bf,n:m.n,R:m.R,H:m.H,beacon:m.beacon,tile:-1}}
  function model(name){ // bouwt een landmark één keer en tekent zijn schaduwmasker in de verzamelplaat (4x4 tegels van 256)
    if(!name||!has3D||!MODELS[name])return null;if(name in ML)return ML[name];
    const b=meshBuilder();MODELS[name](b);const m=ML[name]=upload(b.done());
    if(!F.mk){F.mk=target(1024,1024,'rgba',false,true);T.uMk=F.mk.c;gl.bindFramebuffer(gl.FRAMEBUFFER,F.mk.f);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);lmN=0}
    if(lmN>15)return m;m.tile=lmN++;m.box=[m.R*1.04,-m.R*SL,m.H+m.R*SL*.5];
    const q=P.msk;gl.useProgram(q.p);gl.bindFramebuffer(gl.FRAMEBUFFER,F.mk.f);gl.viewport((m.tile%4)*256,(m.tile>>2)*256,256,256);gl.uniform4f(q.u.uB,...m.box,0);
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.bindVertexArray(m.va);gl.drawArrays(gl.TRIANGLES,0,m.n);gl.bindVertexArray(vao);bind(0,F.mk.c);gl.generateMipmap(gl.TEXTURE_2D);return m}
  function meshUse(mir,tg){const q=use('mesh',tg.w,tg.h);q.s('uMir','uniform1f',mir?-1:1);q.s('uFar','uniform1f',0);q.s('uSol','uniform1f',0);q.s('uSd','uniform4f',1,-99,1,0);
    gl.uniformMatrix3fv(q.u.uM,false,[1,0,0,0,1,0,0,0,1]);gl.vertexAttrib4f(4,0,0,0,1);gl.vertexAttrib1f(5,0);gl.vertexAttrib4f(6,1,1,1,1);return q}
  function pick(){ // de drie dichtstbijzijnde landmarks werpen een echte schaduw
    near3=[];if(!fx.model||!has3D)return;for(const c of cities)model(nameOf(c.spr)); // hier alles bouwen: model() wisselt van shader en dieptetest
    for(const c of cities){const n=nameOf(c.spr);if(!n||!MODELS[n])continue;near3.push([Math.hypot(c.x-cur.x,c.y-cur.y),c,n])}
    near3.sort((a,b)=>a[0]-b[0]);near3.length=Math.min(3,near3.length);near3.forEach(e=>e.push(model(e[2])))}
  function meshes(mir){
    if(!has3D||!(fx.model||fx.city||fx.tree))return;
   const {x:cx,y:cy,fx:f,fy:g}=cur,tg=mir?F.rf:F.sc,q=meshUse(mir,tg);
    if(fx.model)for(const c of cities){const nm=nameOf(c.spr);if(!nm||!MODELS[nm])continue;const dx=c.x-cx,dy=c.y-cy,z=diep(dx,dy);if(z<-8||z>FAR*.93||Math.abs(-dx*g+dy*f)>Math.abs(z)+12)continue;
      const m=model(nm);const gr=ground(c.x,c.y);gl.bindFramebuffer(gl.FRAMEBUFFER,tg.f);gl.viewport(0,0,tg.w,tg.h);
      q.s('uO','uniform3f',c.x,c.y,gr);q.s('uSd','uniform4f',1,gr,.8,0);gl.bindVertexArray(m.va);gl.drawArrays(gl.TRIANGLES,0,m.n)}
    gl.bindFramebuffer(gl.FRAMEBUFFER,tg.f);gl.viewport(0,0,tg.w,tg.h);q.s('uO','uniform3f',0,0,0);
    if(CT_&&fx.city)for(const m of CT_){const c=m.c,dx=c.x-cx,dy=c.y-cy,z=diep(dx,dy),R=c.rs;if(z<-R||z>FAR*.9||Math.abs(-dx*g+dy*f)>Math.abs(z)+R*1.5)continue;
      q.s('uSd','uniform4f',1,ground(c.x,c.y)-.3,.7,0);gl.bindVertexArray(m.va);gl.drawArrays(gl.TRIANGLES,0,m.n)}
    if(fx.tree&&!mir&&cur.bo<.5)trees(q);
    gl.bindVertexArray(vao);
  }
  function treesOff(){for(const c of TR.values())for(const e of c)if(e){gl.deleteVertexArray(e.va);gl.deleteBuffer(e.bf)}TR.clear()}
  const TC=16; // bomen per vak van 16x16 eenheden, gemaakt zodra de heli in de buurt komt
  function chunk(I,J){const w=W0,o=[[],[],[]],lm=fx.model?cities.filter(c=>{const v=VRIJ[nameOf(c.spr)];return v&&Math.abs(c.x+MG-(I+.5)*TC)<TC/2+v&&Math.abs(c.y+MG-(J+.5)*TC)<TC/2+v}):[]; // lm: landmarks in de buurt, daar groeit geen bos doorheen

    for(let y=J*TC;y<(J+1)*TC;y++)for(let x=I*TC;x<(I+1)*TC;x++){if(x<2||y<2||x>=FW-2||y>=FH-2)continue;const i=y*FW+x,k=w.lc[i],hb=w.hb[i];if(k===255||hb>.6)continue;
      const bos=k===LOOF||k===NAALD,n=bos?2:1,kans=bos?.78:k===VOOR?.20:k===MED?.22:k===WEI?.035:k===HEI?.05:k===AKK?.012:k===TOEN||k===MOER?.03:0;if(!kans)continue;
      for(let q=0;q<n;q++){if(hash(x*3+q,y*5+q*7)>kans)continue;const X=x+hash(x+q*31,y+977),Y=y+hash(x+555,y+q*17),A=w.alb[(Y*2|0)*MW+(X*2|0)];if((A>>>24)<200||lm.some(c=>Math.hypot(c.x+MG-X,c.y+MG-Y)<VRIJ[nameOf(c.spr)]))continue;
        const r=hash(x+q*7,y+331),t=k===NAALD||(bos&&hb>.3&&r>.4)?1:k===HEI||k===MED&&r>.4?2:0,gr=[A&255,A>>8&255,A>>16&255],f=.92+r*.45,c=bos||k===MED?gr:[70+r*40,120+r*30,48];
        o[t].push(X-MG,Y-MG,ground(X-MG,Y-MG)-.06,(t===2?.8:bos?.80:.68)*(.75+r*.6),r*6.28,c.map(v=>Math.min(255,v*f)))}}
    return o.map((a,t)=>{const n=a.length/6;if(!n)return null;const d=new ArrayBuffer(n*24),F_=new Float32Array(d),U=new Uint8Array(d);
      for(let i=0;i<n;i++){for(let k=0;k<5;k++)F_[i*6+k]=a[i*6+k];const c=a[i*6+5];U.set([c[0],c[1],c[2],255],i*24+20)}
      const va=gl.createVertexArray(),bf=gl.createBuffer();gl.bindVertexArray(va);gl.bindBuffer(gl.ARRAY_BUFFER,trB[t].bf);attrs();gl.bindBuffer(gl.ARRAY_BUFFER,bf);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);
      [[4,4,gl.FLOAT,false,0],[5,1,gl.FLOAT,false,16],[6,4,gl.UNSIGNED_BYTE,true,20]].forEach(([l,k,ty,nm,of])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,k,ty,nm,24,of);gl.vertexAttribDivisor(l,1)});
      gl.bindVertexArray(vao);return{va,bf,n}})}
  function trees(q){
    if(!trB)trB=TREES.map(f=>{const b=meshBuilder();f(b);return upload(b.done())});
    const {x:cx,y:cy,fx:f,fy:g}=cur,ver=(eco?38:scale<1.5?50:66)*(1-cur.bo),X=cx+MG,Y=cy+MG;let nieuw=TR.size?4:999;
    q.s('uFar','uniform1f',ver);q.s('uSd','uniform4f',1,-99,1,0);
    for(let J=Math.floor((Y-ver)/TC);J<=(Y+ver)/TC;J++)for(let I=Math.floor((X-ver)/TC);I<=(X+ver)/TC;I++){
      const dx=(I+.5)*TC-X,dy=(J+.5)*TC-Y,z=diep(dx,dy);if(z<-11||dx*dx+dy*dy>(ver+11)*(ver+11)||Math.abs(-dx*g+dy*f)>Math.abs(z)+17)continue;
      const k=J*1000+I;let c=TR.get(k);if(!c){if(nieuw--<=0&&dx*dx+dy*dy>900)continue;c=chunk(I,J);TR.set(k,c)}
      for(let t=0;t<3;t++)if(c[t]){gl.bindVertexArray(c[t].va);gl.drawArraysInstanced(gl.TRIANGLES,0,trB[t].n,c[t].n)}}
    q.s('uFar','uniform1f',0);
    if(TR.size>220)for(const[k,c]of TR){const J=Math.round(k/1000),I=k-J*1000;if(Math.hypot((I+.5)*TC-X,(J+.5)*TC-Y)>130){for(const e of c)if(e){gl.deleteVertexArray(e.va);gl.deleteBuffer(e.bf)}TR.delete(k)}}
  }

  function leven(mir,t){ // leven.js: bootjes, auto's, vogels, windmolens
    if(typeof LEVEN==='undefined'||!has3D)return;if(!eff.leven){LEVEN.weg(gl,vao);return}const tg=mir?F.rf:F.sc,q=meshUse(mir,tg);
    gl.bindFramebuffer(gl.FRAMEBUFFER,tg.f);gl.viewport(0,0,tg.w,tg.h);LEVEN.teken({gl,vao,w:W0,cur,eco,t,ground,upload,attrs,q,mir})}

  /* ---------- tekenen ---------- */
  let cur=null;const diep=(dx,dy)=>(dx*cur.fx+dy*cur.fy)*cur.cp+cur.h*cur.sp; // afstand langs de kijkrichting
  function use(k,w,h){const q=P[k],u=q.u;gl.useProgram(q.p);
    if(typeof u.uRes!=='undefined')gl.uniform2f(u.uRes,w,h);
    const s=(n,f,...v)=>{if(u[n]!=null)gl[f](u[n],...v)};
    s('uCam','uniform3f',cur.x,cur.y,cur.h);s('uF','uniform2f',cur.fx,cur.fy);s('uMap','uniform2f',FW,FH);s('uPi','uniform3f',cur.cp,cur.sp,cur.bo);s('uHz','uniform1f',cur.hz);s('uRoll','uniform1f',cur.roll);
    s('uT','uniform1f',cur.t);s('uNt','uniform1f',sf.n);s('uSz','uniform1f',sf.sz);s('uSc','uniform3f',...sf.sc);s('uWx','uniform4f',...sf.wx.map(v=>v*(1-cur.bo)));s('uBl','uniform2f',...sf.bl);s('uWi','uniform1f',sf.wi);s('uHp','uniform3f',heli.x,heli.y,Math.max(0,heli.alt-ground(heli.x,heli.y)));s('uHf','uniform2f',Math.sin(heli.phi),-Math.cos(heli.phi));s('uTop','uniform1f',hTop+.01);s('uKp','uniform1f',192*scale);
    for(const f of FXLIST)s('fx_'+f[0],'uniform1i',eff[f[0]]&&!(cur.bo&&f[0]==='refl')?1:0);
    if(u['uLm[0]']!=null){const a=[],b=[];for(let i=0;i<3;i++){const e=near3[i],m=e&&e[3];if(m&&m.tile>=0){a.push(e[1].x,e[1].y,ground(e[1].x,e[1].y),m.tile);b.push(...m.box,0)}else{a.push(0,0,0,0);b.push(0,0,0,0)}}gl.uniform4fv(u['uLm[0]'],a);gl.uniform4fv(u['uLb[0]'],b)}
    for(const n in T)if(typeof u[n]==='number')bind(u[n],T[n],n==='uN3');
    if(typeof u.uMk==='number'&&!T.uMk)bind(u.uMk,T.uNz);if(typeof u.uEnv==='number')bind(u.uEnv,F.env.c);if(typeof u.uRef==='number')bind(u.uRef,T.uNz); // standaard onschadelijk; anders zou de spiegelpass uit zichzelf lezen
    return{u,s};
  }
  function bind(i,t,d3){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(d3?gl.TEXTURE_3D:gl.TEXTURE_2D,t)}
  function pass(k,f,extra){gl.bindFramebuffer(gl.FRAMEBUFFER,f?f.f:null);const w=f?f.w:cv.width,h=f?f.h:cv.height;gl.viewport(0,0,w,h);const q=use(k,w,h);if(extra)extra(q);gl.drawArrays(gl.TRIANGLES,0,3)}
  function sprites(mir){
    const {x:cx,y:cy,h:ch,fx:f,fy:g}=cur,rx=-g,ry=f,vis=[];
    for(const c of cities){const dx=c.x-cx,dy=c.y-cy,z0=dx*f+dy*g,dh=ch-(cur.bo?ground(c.x,c.y):0),z=z0*cur.cp+dh*cur.sp;if(z<3||z>FAR*.93)continue;const t=dx*rx+dy*ry;if(Math.abs(t)>z+8)continue;vis.push([z,t,c,z0])}
    if(!vis.length)return;const tg=mir?F.rf:F.sc,q=use('spr',tg.w,tg.h),blink=(cur.t*2|0)&1;gl.uniform1i(q.u.uMir,mir?1:0);
    for(const[z,t,c,z0]of vis){
      const nm=has3D?nameOf(c.spr):null,m3=nm?fx.model&&MODELS[nm]?model(nm):null:fx.city&&CT_?CT_.find(m=>m.c===c):null;if(m3){if(m3.beacon&&blink&&!cur.bo){const p=m3.beacon,ddx=c.x+p[0]-cx,ddy=c.y+p[1]-cy,zz=ddx*f+ddy*g;if(zz>2){const bx=RW/2+(ddx*rx+ddy*ry)/zz*K,hh=ground(c.x,c.y)+p[2],by=cur.hz+(bx-RW/2)*cur.roll+(mir?ch+hh:ch-hh)*K/zz,rr=Math.max(.9,.12*K/zz);q.s('uCt','uniform4f',c.x,c.y,0,zz);q.s('uBc','uniform3f',1,0,0);q.s('uQ','uniform4f',bx-rr,by-rr,bx+rr,by+rr);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}}continue}
      const sp=c.spr||(c.cap?sprCap:sprTown)[c.seed%3];let tx=sprT.get(sp);
      if(!tx){tx=tex(gl.RGBA8,sp.w,sp.h,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(sp.px.buffer),{near:true});sprT.set(sp,tx)}
      const k=sp.uw/sp.w*K/z,sx=RW/2+t/z*K,hz=cur.hz+(sx-RW/2)*cur.roll,gr=ground(c.x,c.y),w=sp.w*k,hh=sp.h*k,b=mir?hz+(ch+gr)*K/z:hz+((ch-gr)*cur.cp-z0*cur.sp)*K/z;
      q.s('uCt','uniform4f',c.x,c.y,gr,z);bind(q.u.uTx,tx);q.s('uBc','uniform3f',0,0,0);
      const X=sx-w/2,Y=mir?b+hh:b-hh;q.s('uQ','uniform4f',X,Y,X+w,b);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      if(sp.beacon&&blink){const bx=X+(sp.beacon[0]+.5)*k,by=mir?Y-(sp.beacon[1]+.5)*k:Y+(sp.beacon[1]+.5)*k,r=.9;q.s('uBc','uniform3f',1,0,0);q.s('uQ','uniform4f',bx-r,by-r,bx+r,by+r);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
    }
  }
  function scene(time){
    effs();if(dirty)build();
    const phi=cam.phi;cur={x:cam.x,y:cam.y,h:Math.max(cam.h,ground(cam.x,cam.y)+.8),fx:Math.sin(phi),fy:-Math.cos(phi),hz:cam.hz,roll:cam.roll,t:time%3600,cp:Math.cos(cam.pit),sp:Math.sin(cam.pit),bo:cam.bo};
    if(fx.cam&&!cam.bo&&heli.spd>CRUISE+3){const k=clamp((heli.spd-CRUISE-3)/20,0,1);cur.hz+=Math.sin(time*47)*Math.sin(time*31)*1.1*k;cur.roll+=Math.sin(time*39)*.0022*k} // trilling bij turbo
    sfeer(time);
    for(let i=0;i<RW;i++)hzc[i]=cam.hz+Math.round((i-RW/2)*cam.roll);
    hel=null;gl.bindVertexArray(vao);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
    if(!envOK||Math.abs(sf.n-sf.en)>.012||Math.abs(sf.wx[3]-sf.ed)>.03){sf.en=sf.n;sf.ed=sf.wx[3];pass('env',F.env);bind(0,F.env.c);gl.generateMipmap(gl.TEXTURE_2D);envOK=true} // de lucht verandert langzaam: alleen bijwerken als het te zien is
    const deep=f=>{gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.ALWAYS);gl.depthMask(true);f();gl.depthFunc(gl.LEQUAL)};
    pick();
    if(eff.refl&&!cur.bo){deep(()=>pass('refl',F.rf));meshes(true);leven(true,time);sprites(true)}
    deep(()=>pass('scene',F.sc,q=>{if(typeof q.u.uRef==='number')bind(q.u.uRef,F.rf.c)}));meshes(false);if(cur.bo<.25)leven(false,time);sprites(false);
    gl.disable(gl.DEPTH_TEST);
    if(eff.vol||eff.cloud)pass('vol',F.vo,q=>bind(q.u.uDep,F.sc.z));
    pass('comb',F.co,q=>{bind(q.u.uCol,F.sc.c);bind(q.u.uDep,F.sc.z);bind(q.u.uVol,F.vo.c);q.s('uSpd','uniform1f',cur.bo?0:heli.spd/60*.3)});
    if(api.heli3){if(state==='pilot'||state==='hangar')proef();else heli3()} // op het keuzescherm staat de heli alleen in het kader
    bind(0,F.co.c);gl.generateMipmap(gl.TEXTURE_2D);
    sctx.clearRect(0,0,RW,RH);
  }
  /* ---------- de heli als 3D-model (heli3d.js): na de bewegingsonscherpte, met eigen diepte ---------- */
  let pvB=null;
  function proef(){ // draaiend voorbeeld in de gekozen kleur, op het keuzescherm: klein beeld tekenen, teruglezen en in het kader zetten
    const w=170,h=96,W=128,p=$(state==='hangar'?'hPrev':'pPrev'),c0=cur,co=F.co,a=cur.t*.55+.6,d=5.7,mx=heli.x-Math.sin(heli.phi)*.75,my=heli.y+Math.cos(heli.phi)*.75,oud=[hv.rol,hv.neus,hv.gier,hZon,hc,heli.yaw,heli.spd];
    if(!F.pv)F.pv=target(w,h,'hdr',true);if(p.width!==W){p.width=W;p.height=h}
    cur={...c0,x:mx-Math.sin(a)*d,y:my+Math.cos(a)*d,h:heli.alt+1.8,fx:Math.sin(a),fy:-Math.cos(a),hz:58,roll:0};hv.rol=hv.neus=hv.gier=0;hZon=1;hc=0;heli.yaw=heli.spd=0;F.co=F.pv;
    const e=v=>Math.sqrt(Math.pow(v/255,2.2)/8);gl.bindFramebuffer(gl.FRAMEBUFFER,F.pv.f);gl.clearColor(e(36),e(21),e(63),1);gl.clear(gl.COLOR_BUFFER_BIT);
    heli3();
    F.co=co;cur=c0;[hv.rol,hv.neus,hv.gier,hZon,hc,heli.yaw,heli.spd]=oud;
    pvB=pvB||{d:new Uint8Array(w*h*4),i:new ImageData(W,h),t:Uint8Array.from({length:256},(_,i)=>{let c=i*i/65025*8;if(c>.6)c=.6+(1-Math.exp(-(c-.6)/.55))*.4;return Math.pow(c,1/2.2)*255})};
    gl.bindFramebuffer(gl.FRAMEBUFFER,F.pv.f);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pvB.d);
    const o=pvB.i.data,x0=(w-W)>>1;for(let y=0;y<h;y++)for(let x=0;x<W;x++){const i=((h-1-y)*w+x+x0)*4,j=(y*W+x)*4;for(let k=0;k<3;k++)o[j+k]=pvB.t[pvB.d[i+k]];o[j+3]=255}
    p.getContext('2d').putImageData(pvB.i,0,0);
  }
  let HE=null,hZon=1;const hv={t:0,v:0,acc:0,rol:0,neus:0,gier:0},hM=new Float32Array(9),hN=new Float32Array(9);
  function heli3(){
    if(!HE||HE.key!==heliSleutel()||HE.ctx!==vao){if(HE&&HE.ctx===vao){gl.deleteVertexArray(HE.va);gl.deleteBuffer(HE.bf)}const m=heliBouw();HE=upload(m);HE.parts=m.parts;HE.mast=m.mast;HE.st=m.st;HE.key=heliSleutel();HE.ctx=vao} // nieuwe kleur of nieuwe context
    const dt=clamp(cur.t-hv.t,0,.05),lag=k=>1-Math.exp(-dt*k),gr=ground(heli.x,heli.y),los=clamp((heli.alt-gr-.55)/1.4,0,1); // los = 0 op de grond
    hv.t=cur.t;if(dt>.001){hv.acc+=(clamp((heli.spd-hv.v)/dt,-120,60)-hv.acc)*lag(7);hv.v=heli.spd}
    hv.rol+=(heli.yaw*.27*los-hv.rol)*lag(9);hv.gier+=(heli.yaw*.13*los-hv.gier)*lag(6);
    hv.neus+=((heli.spd/TURBO*.15+(hv.acc>0?hv.acc*.0035:hv.acc*.0032))*los-hv.neus)*lag(6);                                    // neus omlaag bij gas, omhoog bij remmen
    const a=heli.phi+hv.gier,X=Math.sin(a),G=-Math.cos(a),cp=Math.cos(hv.neus),sp=Math.sin(hv.neus),c=Math.cos(hv.rol),s=Math.sin(hv.rol),M=hM; // kolommen: rechts, vooruit, omhoog
    M[0]=-G*c-X*sp*s;M[1]=X*c-G*sp*s;M[2]=-cp*s;M[3]=X*cp;M[4]=G*cp;M[5]=-sp;M[6]=X*sp*c-G*s;M[7]=G*sp*c+X*s;M[8]=cp*c;if(cur.bo)for(let i=0;i<9;i++)M[i]*=1+cur.bo*BOVEN_HELI; // van boven: groter, anders is hij een stipje
    const nat=heli.fl>0,z=heli.alt-Math.max(0,heli.alt-gr-.5-heli.fl*.05)*(1-los)-Math.sin(cur.t*3)*.07*(nat?Math.max(.5,los):los)+heli.spd/TURBO*.19*los;                          // zweven zoals de sprite; op het land staat hij stil
    gl.bindFramebuffer(gl.FRAMEBUFFER,F.co.f);gl.viewport(0,0,F.co.w,F.co.h);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.clearDepth(1);gl.clear(gl.DEPTH_BUFFER_BIT);
    const q=use('hel',F.co.w,F.co.h);q.s('uMir','uniform1f',1);q.s('uFar','uniform1f',0);gl.vertexAttrib4f(4,0,0,0,1);gl.vertexAttrib1f(5,0);gl.vertexAttrib4f(6,1,1,1,1);
    q.s('uHv','uniform4f',hZon,hc,clamp(.15+Math.abs(heli.spd)/TURBO*.8+Math.sin(cur.t*31)*.04,0,1),cur.t%1.1<.14?1:0);gl.bindVertexArray(HE.va);
    const deel=(k,m,x,y,zz)=>{gl.uniformMatrix3fv(q.u.uM,false,m);gl.uniform3f(q.u.uO,heli.x+M[0]*x+M[3]*y+M[6]*zz,heli.y+M[1]*x+M[4]*y+M[7]*zz,z+M[2]*x+M[5]*y+M[8]*zz);gl.drawArrays(gl.TRIANGLES,HE.parts[k][0],HE.parts[k][1])};
    // draaiend deel: om de mast, die iets naar voren helt (zo zie je de schijf van boven), of, voor de staartrotor, om een as schuin naar rechts zodat je hem van achteren ziet
    const draai=(r,st)=>{const C=Math.cos(r),S=Math.sin(r),N=hN;for(let i=0;i<3;i++){const x=st?M[3+i]:M[i],y=st?M[6+i]*.92-M[i]*.39:M[3+i]*.991-M[6+i]*.13,w=st?M[i]*.92+M[6+i]*.39:M[6+i]*.991+M[3+i]*.13;N[i]=x*C+y*S;N[3+i]=y*C-x*S;N[6+i]=w}return N};
    deel('romp',M,0,0,0);
    if(nat){const e=1-(1-heli.fl)*(1-heli.fl),d=.25+.75*e,l=.55+.45*e;for(let i=0;i<9;i++)hN[i]=M[i]*(i>2&&i<6?l:d);deel('drijver',hN,-.74,0,-.38-.09*e);deel('drijver',hN,.74,0,-.38-.09*e)}
    if(state==='play'&&game&&game.vracht){for(let i=0;i<9;i++)hN[i]=M[i]*(i>5?Math.max(.05,los):1);deel('kabel',hN,0,.1,-.2);deel('krat',M,0,.1,-.28-1.15*los)} // vracht: hangt in de lucht, staat tussen de ski's op de grond
    const rot=(k,[y,z,s],i)=>{const N=draai(i?1.1-heli.rotor:heli.rotor,0);for(let j=0;j<9;j++)N[j]*=s;deel(k,N,0,y,z)};HE.mast.forEach((m,i)=>rot('rotor',m,i));if(HE.st)deel('staart',draai(heli.rotor*1.7,1),...HE.st);
    gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);
    if(HE.st)deel('stschijf',hN,...HE.st);HE.mast.forEach((m,i)=>rot('schijf',m,i));
    gl.disable(gl.BLEND);gl.depthMask(true);gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(vao);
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
    let s=1;if(fx.shadow){const i=((heli.y+MG|0)*FW+(heli.x+MG|0));s=1-.6*clamp((shAt(i)-heli.alt)/1.7,0,1)}hZon=s;
    if(eff.cloud&&!cur.bo){const d=cloudAt(heli.x,heli.y,heli.alt);hc+=(d*.5-hc)*.15}else hc=0;
    maat();let fl=[0,0,0];const zz=-cur.fx;if(fx.cam&&!cur.bo&&zz>.2&&sf.sc[0]>.25){const x=RW/2+cur.fy/zz*K,y=cur.hz+(x-RW/2)*cur.roll-sf.sz*K;fl=[x/RW,1-y/RH,glad(.2,.5,zz)*glad(.25,.8,sf.sc[0])]}
    pass('fin',null,q=>{bind(q.u.uCol,F.co.c);bind(q.u.uDep,F.sc.z);q.s('uIn','uniform2f',F.co.w,F.co.h);q.s('uFl','uniform3f',...fl);q.s('uHt','uniform4f',RW/2,hel?hel[0]:0,hel?hel[1]:0,hel?100+hel[2]:0);q.s('uHl','uniform3f',lx,SL/l,lz);q.s('uHs','uniform1f',s);q.s('uHc','uniform1f',hc)});
  }
  let mt=0;
  function maat(){ // beeldbuis: teken het eindbeeld op schermpixels, anders vallen de beeldlijnen ongelijk
    if(mt-->0)return;mt=30;let w=F.co.w,h=F.co.h;if(eff.crt){const p=cv.clientWidth*(window.devicePixelRatio||1),k=Math.max(1,Math.ceil(p/(eco?1100:1700)));if(p>=RW){w=Math.round(p/k);h=Math.round(w*RH/RW)}}
    if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}}
  function shAt(i){ // schaduwhoogte op de heli-plek: naar het westen kijken
    let m=-9;for(let d=1;d<70&&(i-d)%FW>0;d++){const v=H[(((i-d)/FW|0)*2)*HW+((i-d)%FW)*2]-d*SL;if(v>m)m=v}return m}
  function ground(x,y){
    if(!H)return 0;const X=(x+MG)*2,Y=(y+MG)*2,i=Math.floor(X),j=Math.floor(Y);if(i<2||j<2||i>=HW-4||j>=HH-4)return 0;
    const u=X-i,v=Y-j,q=j*HW+i,a=H[q],b=H[q+1],c=H[q+HW],d=H[q+HW+1];return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v}
  function sync(){const on=isOn();cv.hidden=!on;scr.style.visibility=on?'hidden':'';if(on&&dirty)build();tq.length=0}

  /* ---------- tempo: te traag? dan minder beeldpunten ---------- */
  const tq=[];
  // Trappen: 768x432, 576x324, 384x216, dan spaarstand 1 (geen spiegeling en lichtstralen) en 2 (ook geen wolken en veeg)
  const TRAP=[[2,0],[1.5,0],[1,0],[1,1],[1,2]];let trap=0,bodem=0,goed=0,op=false; // bodem = trap die hier echt nodig bleek
  function naar(t){trap=clamp(t,0,TRAP.length-1);eco=TRAP[trap][1];if(scale!==TRAP[trap][0]){scale=TRAP[trap][0];if(gl&&!lost)targets()}effs();tq.length=0}
  function tick(ms){
    if(ms<=0||ms>400){tq.length=0;return}tq.push(ms);const n=tq.length;if(n<36)return;
    const s=tq.slice().sort((a,b)=>a-b)[n>>1];if(n<90&&s<34)return; // heel traag: niet anderhalve seconde afwachten
    fps=Math.round(1000/s);tq.length=0;
    if(!isOn())return;
    if(s>23){goed=0;if(trap<TRAP.length-1){const oud=trap;naar(trap+(s>45?2:1));if(op)bodem=oud+1;op=false;store.set('tempo',trap)}}
    else if(s<18&&trap>bodem&&++goed>=7){goed=0;op=true;naar(trap-1);store.set('tempo',trap)} // tien tellen vlot: het was maar een hapering, dus weer mooier
  }

  /* ---------- deeltjes (2D, ook over het klassieke beeld) ---------- */
  const ps=[];let pt=0;
  function particlesDraw(dt,time){
    if(!fx.part||cam.bo){ps.length=0;return}
    const f=Math.sin(cam.phi),g=-Math.cos(cam.phi),rx=-g,ry=f,gr=groundAt(heli.x,heli.y),low=heli.alt-gr,wet=onWater(heli.x,heli.y),R=Math.random,cold=snowAt(heli.x,heli.y);
    const add=(x,y,z,vx,vy,vz,c,t,s,gv)=>{if(ps.length<220)ps.push({x,y,z,vx,vy,vz,c,t,t0:t,s,g:gv||0})};
    pt+=dt;while(pt>.016){pt-=.016;
      if(R()<.85){const d=6+R()*34,l=(R()-.5)*d*1.8;add(cam.x+f*d+rx*l,cam.y+g*d+ry*l,cam.h-3+R()*7,(R()-.5)*2,(R()-.5)*2,cold>.75?-3-R()*2:.4,cold>.75?'#ffffff':wet?'#ffe9c8':'#ffd27a',1.6+R()*1.4,cold>.75?.07:.05)}
      if(low<(fx.wind?5:4.2))for(let k=0;k<(low<2?3:1);k++){const a=R()*6.283,r=.8+R()*1.4,v=6+R()*7;add(heli.x+Math.cos(a)*r,heli.y+Math.sin(a)*r,gr+.1,Math.cos(a)*v,Math.sin(a)*v,wet?2+R()*4:.8+R()*1.6,wet?(R()<.5?'#ffffff':'#bfe6ff'):cold>.85?'#f2f5ff':R()<.5?'#c9a878':'#8f7450',.5+R()*.6,wet?.07:.13,wet?-9:-.5)}
      if(heli.spd>50&&R()<.8)add(heli.x-f*.9+rx*(R()-.5)*.8,heli.y-g*.9+ry*(R()-.5)*.8,heli.alt+.5,f*heli.spd*.6,g*heli.spd*.6,.6,R()<.35?'#ffb050':'#5a4a68',.22+R()*.2,.10);
    }
    for(let i=ps.length-1;i>=0;i--){const p=ps[i];p.t-=dt;if(p.t<=0){ps.splice(i,1);continue}p.vz+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z=Math.max(gr*0,p.z+p.vz*dt);
      const dx=p.x-cam.x,dy=p.y-cam.y,z=dx*f+dy*g;if(z<1.5||z>60)continue;const X=RW/2+(dx*rx+dy*ry)/z*K,Y=cam.hz+(X-RW/2)*cam.roll+(cam.h-p.z)*K/z,s=clamp(Math.round(p.s*K/z),1,5);
      if(X<-4||X>RW||Y<-4||Y>RH)continue;sctx.globalAlpha=Math.min(1,p.t/p.t0*1.6)*.85;sctx.fillStyle=p.c;sctx.fillRect(X|0,Y|0,s,s)}
    sctx.globalAlpha=1;
  }
  function snowAt(x,y){if(!W0)return 0;const X=x+MG|0,Y=y+MG|0;return X<0||Y<0||X>=FW||Y>=FH?0:W0.hb[Y*FW+X]}

  const api={fx,get ok(){return ok&&!lost},get on(){return isOn()},get cv(){return cv},get gl(){return gl},get scale(){return scale},set scale(v){scale=v;targets()},get fps(){return fps},get eco(){return eco},sfeer:sf,buildMs:0,
    init,scene,present,ground,particles:particlesDraw,tick,cloudAt:(x,y,z)=>cloudAt(x,y,z),
    get wants(){return ok}, // moet buildWorld gegevens meegeven?
    world(d){W0=d;dirty=true;if(ok)sync()},
    get heli3(){return isOn()&&fx.model&&typeof heliMesh!=='undefined'}, // tekent de WebGL-kant de heli?
    heli(y,rot,dy){hel=[y,rot,dy]},
    set(k,v){const on=isOn();if(k==='*'){for(const f of FXLIST)fx[f[0]]=v}else fx[k]=v;mt=0;effs();if(['erosion','model','city','*'].includes(k))dirty=true;store.set('fx',fx);sync()}
  };
  return api;
})();
