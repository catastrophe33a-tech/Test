// كل الانتقالات بشيدر واحد. fx = رقم الانتقال، k = الكادر داخل الانتقال (على 24 كادر بالثانية).
export const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a,0.,1.); }`;

export const FRAG = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D A, B, S;
uniform vec2 R, hot; uniform vec4 pa, pb; // نسب إضاءة الصورتين: 50% 80% 93% 98%
uniform int fx, k;
uniform float raw, seed, mono, fade;
uniform float sc, rot, blurLen, blurAng, radial; uniform vec2 off; uniform int src; // للرجّة
out vec4 o;

float h1(float n){ float q=fract(n*.1031+seed*.0137+.071); q*=q+33.33; q*=q+q; return fract(q); }
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031+seed*.0171); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
float lum(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
vec2 mir(vec2 u){ return 1.-abs(1.-mod(u,2.)); }
vec3 tx(sampler2D t, vec2 u, float l){ vec3 c=textureLod(t,mir(u),l).rgb; return mix(c,vec3(lum(c)),mono); }
vec2 U(){ return R/min(R.x,R.y); }
vec2 P(vec2 uv){ return (uv-.5)*U(); }
vec2 xf(vec2 uv,float s,float r,vec2 of){ vec2 p=P(uv)-of; float c=cos(r),n=sin(r); p=mat2(c,-n,n,c)*p/s; return p/U()+.5; }
vec3 mb(sampler2D t, vec2 uv, vec2 d, float l){ vec3 s=vec3(0); float j=h2(gl_FragCoord.xy)-.5;
  for(int i=0;i<32;i++){ s+=tx(t,uv+d*((float(i)+.5+j)/32.-.5),l); } return s/32.; }
vec3 rb(sampler2D t, vec2 uv, vec2 c, float a, float l){ vec3 s=vec3(0); float j=h2(gl_FragCoord.xy)-.5;
  for(int i=0;i<32;i++){ float z=1.-a*(float(i)+.5+j)/32.; s+=tx(t,c+(uv-c)*z,l); } return s/32.; }
float con(float l,float a,float b){ return smoothstep(a,b,l); }
vec3 hi(vec3 c,float t){ return c*smoothstep(t,t+.12,lum(c)); }

// توسيع/تقليص (Minimax) على خط مائل، وكل خط بطول مختلف حتى تطلع الحافة مسننة
vec3 mmx(sampler2D t, vec2 uv, vec2 dir, float len, bool mx){
  vec2 p=P(uv); float q=dot(p,vec2(-dir.y,dir.x));
  float j=.35+.65*h1(floor(q*170.)); j*=.75+.25*h1(floor(q*31.)+9.);
  vec3 m=tx(t,uv,0.); vec2 d=dir/U()*len*j;
  for(int i=1;i<=36;i++){ float a=float(i)/36.; vec3 c1=tx(t,uv+d*a,1.), c2=tx(t,uv-d*a,1.);
    if(mx){ m=max(m,max(c1,c2)); } else { m=min(m,min(c1,c2)); } }
  return m; }

vec3 glint(sampler2D t, vec2 u, float lo){ vec3 c=tx(t,u,0.); float d=lum(c)-lum(tx(t,u,5.)); return vec3(smoothstep(lo,lo+.20,d))*mix(vec3(1.),c/max(lum(c),.05),.5); } // حواف تلمع بالعتمة

float seg(vec2 uv, vec4 l, float w){ // خط أفقي أو عمودي: x0,y0,x1,y1
  vec2 p=uv*U(), a=l.xy*U(), b=l.zw*U(); vec2 d=b-a; float t=clamp(dot(p-a,d)/dot(d,d),0.,1.);
  return 1.-smoothstep(w*.5,w*1.2,length(p-a-d*t)); }
bool inr(vec2 u, vec4 r){ return u.x>r.x&&u.x<r.z&&u.y>r.y&&u.y<r.w; }
float gridLines(vec2 u, int st){
  float s=0., w=.0032;
  s+=.55*seg(u,vec4(.11,.13,.11,.70),w); s+=.45*seg(u,vec4(.275,.10,.275,.70),w);
  s+=.35*seg(u,vec4(.60,.0,.60,.70),w);  s+=.30*seg(u,vec4(.60,.80,.60,.97),w);
  s+=.55*seg(u,vec4(.275,.705,.43,.705),w); s+=.55*seg(u,vec4(.03,.79,.43,.79),w);
  s+=.45*seg(u,vec4(.64,.67,1.,.67),w); s+=.45*seg(u,vec4(.60,.755,1.,.755),w);
  s+=.40*seg(u,vec4(.08,.885,.60,.885),w); s+=.35*seg(u,vec4(.63,.80,.63,.86),w);
  s+=.30*seg(u,vec4(.66,.935,.75,.935),w); s+=.4*seg(u,vec4(.40,.735,.40,.77),w);
  if(st>0) s*=step(st==1?.12:.35,h1(floor(u.x*9.)+floor(u.y*7.)*13.+float(st)));
  return s; }

float loopStroke(vec2 p, vec2 c, float len, float w, float th){ // حلقة رفيعة مايلة مگطعة
  p-=c; float a=-.27; p=mat2(cos(a),-sin(a),sin(a),cos(a))*p; vec2 q=p/vec2(w,len);
  float d=abs(length(q)-1.)*min(w*1.0,len)/max(.35,length(q/vec2(w,len))*w); 
  float g=step(.22,fract(p.y/len*1.6+.37)+step(p.x,0.)*.6);
  return (1.-smoothstep(th*.6,th*1.5,d))*g; }

float powder(vec2 p, vec2 c, float s, float t){ // بودرة: غيمة تحت وخيط يصعد
  vec2 q=(p-c)/s; vec2 w=vec2(fbm(q*1.7+vec2(3.,t*.22)),fbm(q*1.7+vec2(8.2,-t*.18)))-.5;
  vec2 b=q+w*.9; float r=length(b*vec2(.85,1.35)); float f=fbm(q*3.6+w*1.6+vec2(0.,t*.3)); float fi=fbm(q*11.+w*3.+vec2(t*.2,0.));
  float base=pow(smoothstep(1.45,.0,r+(f-.5)*1.3),1.3)*(.72+.42*fi);
  float cx=.10+.20*sin(q.y*1.9+.6)+w.x*.55-.10*q.y; float up=smoothstep(-.35,-.95,q.y)*smoothstep(-2.9,-1.5,q.y);
  vec2 g=vec2((q.x-cx)*2.6,q.y*1.1+t*.10); float wr=1.-abs(2.*fbm(g*1.7+w*1.2)-1.); float col=exp(-pow((q.x-cx)/.24,2.))*up*smoothstep(.62,.98,wr)*(.45+.8*fi);
  return clamp(base*.95+col*.65,0.,1.4); }
float specks(vec2 p, float n, float rad, float t){ float s=0.; for(int i=0;i<46;i++){ if(float(i)>=n) break; float f=float(i);
  vec2 c=(vec2(h1(f+1.),h1(f+51.))-.5)*U()*1.02+vec2(.012*sin(t*.11+f),-.004*t*h1(f+7.)); 
  s+=(.35+.65*h1(f+3.))*(1.-smoothstep(rad*.5,rad*(.8+h1(f+90.)),length(p-c))); } return s; }

float streaks(vec2 p, float t, float grow){ // خطوط الضوء من مركز اللقطة
  float r=length(p), th=atan(p.y,p.x)/6.2831853+.5, s=0.;
  for(int L=0;L<14;L++){ float fl=float(L); float N=34.+mod(fl*7.,13.); float a=(th+h1(fl+.3))*N; float id=floor(a);
    vec2 key=vec2(id,fl*17.); float aa=(id+.5+(h2(key+.4)-.5)*.6)/N-h1(fl+.3); float ang=(aa-.5)*6.2831853;
    float up=smoothstep(.12,-.12,sin(ang)); if(h2(key+3.1)>mix(.13,.95,up)) continue;
    float z=fract(h2(key)+t*(.010+.006*h2(key+8.))); float r0=.035+1.45*z*z; float len=(.018+.34*r0*(.45+.75*h2(key+5.)))*grow;
    vec2 d=vec2(cos(ang),sin(ang)); float along=dot(p,d), ac=abs(dot(p,vec2(-d.y,d.x)));
    float w=.0011+.0062*r0*(.35+.65*h2(key+6.)); float x=(along-r0)/len;
    float m=smoothstep(-.02,.25,x)*(1.-smoothstep(.93,1.,x))*(1.-smoothstep(w*.55,w*1.25,ac));
    s+=m*(.45+.55*h2(key+2.)); }
  return s; }

void main(){
  vec2 uv=vec2(gl_FragCoord.x/R.x,1.-gl_FragCoord.y/R.y), p=P(uv); vec3 c=vec3(0);
  vec3 b0=tx(B,uv,0.), a0=tx(A,uv,0.);
  if(fx==0){ c=k==0?a0:b0; }

  else if(fx==1){ // CC Ball Action
    if(k==0){ float g=.0195; vec2 q=(floor(p/g)+.5)*g, d=(p-q)/g*2.; d.x*=.35; float sh=1.-smoothstep(.10,1.05,length(d)); // صفوف كرات صغار، قريبة من بعض
      float w=mix(1.,.12,smoothstep(.35,.95,uv.x+.15*uv.y)); vec3 cc=mix(b0,tx(B,q/U()+.5,1.),.35)*(.66+.52*sh)+.05*sh; c=mix(b0,cc,w); }
    else if(k==1){ float low=smoothstep(.40,.72,uv.y+.06*vn(vec2(uv.x*4.,3.))); vec2 u=uv; float cx=uv.x-.45; float ax=smoothstep(.02,.28,abs(cx)); u.x=.45+cx*mix(1.,.62,low*ax);
      u.y+=((vn(vec2(uv.x*3.,uv.y*16.))-.5)*.07+(vn(vec2(uv.x*2.,uv.y*48.))-.5)*.03)*low*ax; c=mb(B,u,vec2(mix(.015,.20*ax+.015,low),0.),mix(2.5,.6,low));
      vec3 v=mix(mb(B,uv,vec2(.02,.10),3.),vec3(pb.y),.35); c=mix(v,c,low); vec2 e=(uv-vec2(.45,.30))/vec2(.05,.12); c*=1.-.20*exp(-dot(e,e)*dot(e,e)); }
    else if(k==2){ float l=lum(tx(B,uv,1.)); float i=.20+.46*pow(1.-l,1.25); float bd=exp(-pow((uv.y-.30+.12*(uv.x-.5))/.13,2.));
      i*=1.-.38*bd*smoothstep(.25,.7,fbm(vec2(uv.x*1.6,uv.y*7.))); for(int n=0;n<2;n++){ vec2 q=p-vec2(-.36+.06*float(n),.27)*vec2(U().x,1.); float a=abs(q.x-.018*cos(q.y*24.)); i+=.6*(1.-smoothstep(.003,.012,a))*(1.-smoothstep(.05,.075,abs(q.y))); } c=vec3(i); }
    else if(k<=4){ float y0=.295; float row=h1(floor(uv.y*64.)); float inb=step(y0,uv.y)*(1.-smoothstep(.36,.52,uv.y+.06*row)); 
      float cx=.42+(row-.5)*.05; float L=step(uv.x,cx); vec2 u=uv; u.x=mix(uv.x,cx+(uv.x-cx)*mix(.75,.14,L),inb); vec3 s=mb(B,u,vec2(.05,0.),1.5); c=mix(b0,s,inb*mix(.75,mix(.95,.35,smoothstep(.0,.42,cx-uv.x)),L));
      float lo=step(.80,uv.y)*step(uv.x,.42)*step(.4,h1(floor(uv.y*60.)+4.)); u=uv; u.x=mix(uv.x,.40,.8); c=mix(c,mb(B,u,vec2(.06,0.),2.),lo*.5); }
    else { float f=1.-float(k-5)/7.; float g=h2(floor(gl_FragCoord.xy/max(1.,min(R.x,R.y)/420.))+raw)-.5; c=b0+g*.20*f*smoothstep(.30,.75,length(p)); } }

  else if(fx==2){ // Pixel Sorter
    vec2 z=xf(uv,1.04,0.,vec2(0)); float side=abs(uv.x-.5)+(h1(floor(uv.x*170.))-.5)*.09*float(k==3)+(vn(vec2(uv.x*40.,1.))-.5)*.05;
    if(k<=1){ c=tx(A,xf(uv,1.03,0.,vec2(0)),0.); float rw=floor(uv.y*95.), ry=fract(uv.y*95.); float on=step(h1(rw+2.),uv.y<.62?.80:.45)*step(ry,.55);
      float x0=.12+.05*h1(floor(rw/5.)+30.)+.02*h1(rw), x1=x0+.03+.12*h1(rw+60.); float dash=step(.22,h2(vec2(floor(uv.x*230.),rw)));
      if(uv.x>x0&&uv.x<x1) c=mix(c,vec3(.05),on*dash*.85); }
    else if(k==2){ vec3 v=mb(A,z,vec2(0.,.16),2.); c=mix(tx(A,z,0.),v,smoothstep(.26,.42,side)); }
    else if(k==3){ vec3 v=mb(A,z,vec2(0.,.46),3.); vec3 so=mix(tx(S,uv,0.),mb(S,uv,vec2(0.,.05),1.),.45); c=mix(so,v,smoothstep(.27,.285,side)); }
    else if(k==4){ vec2 q=p-(hot-.5)*U()*.3; c=vec3(.30*exp(-pow(q.y/.010,2.)-pow(q.x/.13,2.))*(.5+vn(q*vec2(30.,90.)))+1.*exp(-pow((q.x+q.y*.7)/.004,2.)-pow(q.y/.03,2.))); }
    else { c=glint(B,uv,k<=6?.22:k==7?.16:k==8?.11:.06)*(k<=6?.7:k==9?.9:.8); if(k<=6){ c+=.55*specks(p+float(k)*.01,30.,.0035,0.); vec2 q=p-(hot-.5)*U()*.3; c+=exp(-pow((q.x+q.y*.7)/.005,2.)-pow(q.y/.045,2.)); } } }

  else if(fx==3){ // Hotspots
    vec2 q=p-P(hot); float d=length(q);
    if(k==0){ c=vec3(.95-.38*smoothstep(.35,1.15,length((uv-vec2(.5,.25))*vec2(.9,1.35)))); }
    else if(k<=2){ c=glint(A,uv,.12)*.85; }
    else if(k<=4){ c=vec3(1.1*exp(-pow(d/.010,2.))+.35*exp(-pow(q.y/.006,2.)-pow(q.x/.035,2.))+.05*exp(-pow(d/.09,2.))); }
    else { int i=k-5; float RR[16]=float[16](.055,.075,.09,.09,.13,.18,.22,.31,.31,.42,.98,.98,1.2,1.5,1.9,2.4);
      float r=RR[i]*max(U().x,U().y)/1.6; float g=clamp(float(i)/10.,0.,1.); float l=lum(tx(B,uv,mix(3.,0.,g))); 
      float w=1.-smoothstep(r*.25,r*1.05,d+(.5-l)*r*.55); vec3 bb=tx(B,uv,mix(3.,0.,g)); c=bb*w*mix(1.35,1.,g)*mix(l,1.,g*g); c=mix(c,b0,smoothstep(1.2,2.3,RR[i]));
      if(i==0){ c=vec3(1.15*exp(-pow(d/.055,2.))+.40*exp(-pow(d/.20,2.))+.10*exp(-pow(d/.55,2.))); 
        vec2 q2=q-vec2(.01,.10); float ra=length(q2); c+=.20*exp(-pow((ra-.165)/.0045,2.)); 
        vec2 q3=q-vec2(.03,.42); float rb2=length(q3); c+=.36*exp(-pow((rb2-.29)/.0026,2.))*smoothstep(.24,.12,q3.y); }
      if(i==1){ vec2 q3=q-vec2(.05,.44); c+=.22*exp(-pow((length(q3)-.31)/.0028,2.))*smoothstep(.2,.0,q3.y); }
      if(i>=1&&i<=5){ float e=exp(-pow((d-.92*min(1.,max(U().x,1.)))/.06,2.))*smoothstep(.30,.6,q.y)*smoothstep(.15,.6,fbm(q*vec2(3.,5.)))*smoothstep(.10,.35,abs(q.x)); c+=e*.6*(1.-float(i-1)/5.); } } }

  else if(fx==4){ // Mosaic
    if(k<=1){ c=tx(A,xf(uv,1.02,0.,vec2(.008,.004)),0.); if(uv.y>.86){ vec2 u=uv; u.x=mix(uv.x,floor(uv.x*4.)/4.+.1,.55); c=mix(c,mb(A,u,vec2(.08,0),2.),.35);} }
    else if(k==2){ c=tx(A,xf(uv,1.02,0.,vec2(.008,.004)),0.); vec4 r[7]=vec4[7](vec4(.11,.305,.265,.335),vec4(.265,.31,.36,.333),vec4(.42,.13,.535,.205),vec4(.705,.565,.865,.71),vec4(.0,.86,.60,1.),vec4(.61,.10,.73,.15),vec4(.0,.13,.10,.20));
      float g[7]=float[7](.45,1.45,.45,.42,1.0,1.35,.8); float ox[7]=float[7](.0,.12,-.12,.10,.12,.1,.2);
      for(int i=0;i<7;i++) if(inr(uv,r[i])){ vec2 u=uv; u.x=mix(uv.x,(r[i].x+r[i].z)*.5,.75)+ox[i]; c=mix(c,mb(A,u,vec2(.04,0.),2.)*g[i],.85); }
      c+=gridLines(uv,0)*.55; }
    else if(k==3){ float rw=floor(uv.y*34.); float hh=h1(rw+.5), grp=h1(floor(rw/3.)+40.); vec2 u=uv; u.x+=(hh-.5)*.035*step(.45,hh);
      float am=smoothstep(.10,.30,uv.x-.5)*smoothstep(.22,.36,uv.y)+.9*smoothstep(.80,.84,uv.y)*step(.22,uv.x)+.8*step(uv.y,.10)*step(.3,uv.x)*step(uv.x,.75)+.55*smoothstep(.36,.42,uv.y)*step(uv.y,.52)*step(.42,uv.x);
      float cid=floor((uv.x+grp)*5.); float cell=(cid+.5)/5.-grp; float sm=clamp(am,0.,1.)*step(.22,h2(vec2(floor(rw/2.),cid)));
      vec3 s=mb(A,vec2(mix(u.x,cell+(hh-.5)*.10,sm*.85),mix(uv.y,(rw+.5)/34.,.7*sm)),vec2(.02+.16*sm,0.),1.5*sm); c=mix(tx(A,u,0.),s,clamp(sm*.95+.1,0.,1.));
      if(uv.x<.24) c=mix(c,mb(A,uv,vec2(.0,.10),2.),.75*step(.4,vn(vec2(uv.x*60.,1.))));
      if(inr(uv,vec4(.72,.72,.80,.77))) c*=.35; if(inr(uv,vec4(.745,.77,.82,.86))) c*=.25; if(inr(uv,vec4(.655,.77,.745,.86))) c=vec3(.88); if(inr(uv,vec4(.88,.52,1.,.71))) c*=.4; c+=gridLines(uv,0)*.25; }
    else { c=tx(B,uv,k==4?1.:0.); if(k==4){ if(inr(uv,vec4(.42,.165,.635,.235))) c=mix(b0,mb(A,vec2(.5,uv.y),vec2(.2,0.),3.)*.42,.35+.6*(uv.x-.42)/.215);
        if(inr(uv,vec4(.625,.165,.655,.235))) c=vec3(.93); if(inr(uv,vec4(.735,.60,.885,.67))) c*=.38; if(inr(uv,vec4(.885,.605,1.,.69))) c=mb(B,uv,vec2(.2,0.),2.)*.8; if(inr(uv,vec4(.13,.335,.28,.355))) c*=.55; }
      float f=k==4?.50:k<=6?.48:.36; c+=gridLines(uv,k==4?0:k==7?2:1)*f; } }

  else if(fx==5){ // Stretch Wipe
    if(k==0){ vec2 u=uv; float x=uv.x-.5; u.x=.5+x*mix(.95,.38,smoothstep(.0,.16,abs(x))); c=mb(A,u,vec2(.06+.30*smoothstep(.05,.3,abs(x)),0.),4.); c=mix(c,mb(A,u,vec2(.3,.08),4.),.5); }
    else if(k<=2){ float s=min(R.x,R.y)/366.; vec2 g=gl_FragCoord.xy/s; float row=floor(g.y/7.); float zz=abs(fract(g.y/7.)-.5)*5.; float l=lum(tx(A,uv,4.));
      float st=.5+.5*sin((g.x+zz+h1(row)*9.)*1.55); float env=smoothstep(.35,.8,vn(vec2(uv.x*5.+h1(row)*4.,row*.55)))*smoothstep(.0,.12,uv.x)*(1.-smoothstep(.72,1.,uv.x)); c=vec3(.02+.05*l+st*env*(.08+.26*pow(vn(vec2(uv.x*22.,row*.9)),2.))); }
    else if(k==3){ c=vec3(.13+.36*(1.-lum(mb(A,uv,vec2(.06,.02),3.)))); }
    else if(k<=5){ c=vec3(0); }
    else { float s=0.; float th=.0028; 
      if(k<=7) s=loopStroke(p,vec2(-.42*U().x,.24),.215,.026,th);
      else if(k==8){ for(int i=0;i<5;i++) s+=loopStroke(p,vec2(-.44+.13*float(i),.16-.065*float(i))*vec2(U().x,1.),.12,.016,th); }
      else { for(int i=0;i<4;i++){ s+=loopStroke(p,vec2(.20+.13*float(i),-.24-.055*float(i))*vec2(U().x,1.),.12,.015,th)*(k<=10?1.:step(.55,h1(float(i)+uv.y*9.))); } 
        s+=loopStroke(p,vec2(-.30*U().x,.10),.07,.012,th)+loopStroke(p,vec2(-.16*U().x,.13),.09,.012,th);
        for(int i=0;i<3;i++){ vec2 q=p-vec2((.17+.10*float(i))*U().x,-.03+.01*float(i)); float a=abs(q.x+q.y*q.y*9.)*.75; s+=(1.-smoothstep(th*.5,th*1.6,a))*step(abs(q.y),.055+.01*float(i)); } }
      s=clamp(s,0.,1.);
      if(k<=8) c=vec3(s*.72); else if(k<=10){ float l=lum(mb(B,uv,vec2(.02,0.),1.)); float g=mix(.10,.72,pow(1.-l,1.3))+.12*(.5-uv.y); c=mix(vec3(g),vec3(.06),s); }
      else c=mix(b0,vec3(.85),s*.8*step(0.,p.x)); } }

  else if(fx==6){ // Stretch، شكل المروحة
    if(k<=1){ c=a0+.30*(1.-smoothstep(.0,.55,length((uv-vec2(-.05,.75))*vec2(1.,.8)))); }
    else if(k<=4){ float l=lum(tx(A,uv,2.5)); c=mix(vec3(l),vec3(.22),.45)*(1.-.35*length(p)); }
    else { float S1=k<=9?1.35:k<=11?1.28:k==12?1.13:1.04; vec2 of=k<=9?vec2(.0,.10):k<=11?vec2(.0,-.17):k==12?vec2(0.,-.07):vec2(0.,-.02); float ro=k<=11?-.05:k==12?-.02:0.;
      if(k<=9){ float R0=(k<=6?.52:k==7?.74:1.05)*max(U().x,U().y)/1.7; vec2 cc=vec2(.12*U().x,.06); vec2 q=p-cc; float an=.45; vec2 e=mat2(cos(an),sin(an),-sin(an),cos(an))*q; e*=vec2(.72,1.35); 
        float r=length(e), th=atan(e.y,e.x); float n=vn(vec2(th*9.+20.,1.)), n2=abs(fract(th*7.3)-.5); float RR=R0*(1.+.16*(n-.5)+.10*n2); float In=RR*.52;
        float r2=r<In?r:In+(r-In)*.16; vec2 u=xf((p+q*(r2/max(r,1e-4)-1.))/U()+.5,S1,ro,of); vec3 f=tx(B,u,r<In?0.:1.); float ridge=.90+.16*vn(vec2(th*42.,2.))*smoothstep(In,RR,r);
        f=(k<=7)?smoothstep(.10,.62,f)*.93*ridge:f*.85*ridge; if(k>=8) f=mix(f,mb(B,u,vec2(.012,.05),1.5)*.85,.6);
        vec3 bg=mix(vec3(lum(tx(A,uv,3.))),vec3(.15),k<=6?.6:.8)*(.75); c=mix(bg,f,1.-smoothstep(RR-.006,RR+.004,r)); }
      else c=mb(B,xf(uv,S1,ro,of),vec2(0.,k<=11?.012:0.),0.); } }

  else if(fx==7){ // Shake
    vec2 u=xf(uv,sc,rot,off); vec2 d=vec2(cos(blurAng),sin(blurAng))*blurLen/U()/sc; vec2 cc=vec2(.5);
    if(src==0) c=radial>0.?rb(A,u,cc,radial,0.):mb(A,u,d,blurLen>.03?1.:0.); else c=radial>0.?rb(B,u,cc,radial,0.):mb(B,u,d,blurLen>.03?1.:0.); }

  else if(fx==8){ // Dust Overlay
    vec2 o1=P(vec2(.56,.86)); float s1=.23;
    if(k==0){ c=a0; for(int i=0;i<9;i++){ float f=float(i); vec2 e=p-vec2(.08+.26*h1(f+4.),.02+.22*h1(f+14.)); c=mix(c,vec3(.03),1.-smoothstep(.004,.004+.012*h1(f),length(e*vec2(1.6,.8+h1(f+2.))))); } }
    else if(k<=2){ c=tx(A,uv,3.5)*.13; for(int i=0;i<9;i++){ float f=float(i); vec2 e=(p-(vec2(h1(f+11.),h1(f+21.))-.5)*U()); float a=h1(f)*3.; e=mat2(cos(a),-sin(a),sin(a),cos(a))*e; c+=(.10+.75*step(.82,h1(f+5.)))*exp(-pow(e.x/.028,2.)-pow(e.y/.05,2.)); } vec2 e=p-P(vec2(.63,.78)); c+=.75*exp(-pow(e.x/.022,2.)-pow(e.y/.045,2.))+.10*exp(-dot(e,e)/.03); }
    else if(k==3){ c=mb(A,xf(uv,1.04,0.,vec2(.07,.01)),vec2(.05,0.),1.); }
    else if(k==4){ vec3 z=rb(A,xf(uv,1.12,-.04,vec2(.04,0.)),vec2(.55,.52),.12,1.); c=z*smoothstep(pa.x*.8,pa.z,lum(z))*.85; vec2 e=p-P(vec2(.53,.50)); c+=1.0*exp(-dot(e,e)/.0018)+.30*exp(-dot(e,e)/.016); }
    else if(k==5){ vec3 z=rb(A,xf(uv,1.35,-.10,vec2(.05,0.)),vec2(.68,.6),.25,2.); c=z*smoothstep(pa.y,min(pa.w+.08,1.),lum(z))*.45; vec2 e=p-P(vec2(.68,.62)); c+=1.0*exp(-pow(e.x/.075,2.)-pow(e.y/.055,2.))+.30*exp(-dot(e,e)/.045); c+=.20*specks(p,16.,.02,3.); }
    else { float t=raw, L=k<=19?1.:0.; float dk=k<=11?.10:k==12?.14:mix(.18,1.,smoothstep(12.,20.,float(k))); vec3 bb=tx(B,uv,0.); 
      if(k==6){ vec2 q=p-o1; q=mat2(.94,-.34,.34,.94)*q; float w=.42-.0*q.x; float cone=1.-smoothstep(0.,.02,length(vec2(max(-q.x-.02,q.x*.55),q.y*1.7))-.34-.04*vn(vec2(atan(q.y,q.x)*16.,1.)));
        float st=vn(q*mat2(.92,.39,-.39,.92)*vec2(5.,130.)); float body=mix(.25+.75*st,.95,smoothstep(-.05,.22,q.x)); c=vec3(cone*body*.92*smoothstep(-.21,-.02,q.y+.03)); vec2 e=p-o1+vec2(-.05,.20); c+=1.1*exp(-dot(e,e)/.0022); }
      else { c=mix(hi(bb,min(pb.w,.93)-.05)*.75+bb*dk*.6,bb,smoothstep(.2,1.,dk)); float sz=k<=8?s1*1.55:k==9?s1*1.40:k==10?s1*1.25:k==11?s1*1.10:s1; float gain=k<=8?.95:k==9?.85:k==10?.75:.62; 
        float fo=k<=12?1.:1.-float(k-12)/8.; float pw=powder(p,o1,sz,t*.6)*gain*fo; vec2 e=(p-o1-vec2(.03,.12)); float mound=(k<=11?1.:.0)*(1.-smoothstep(.75,1.,length(e*vec2(2.,3.6)/(sz*2.6))))*(k<=8?.40:k==9?.28:k==10?.16:.06)*(.55+.75*fbm(e*9.));
        c=c+vec3(pw+mound)*(1.-c*.35); c+=.8*specks(p,k<=8?8.:26.,.0032,t)*fo; } } }

  else if(fx==9){ // Stretch مايل
    vec2 dir=normalize(vec2(.66,.75));
    if(k==0){ c=mb(A,uv,dir/U()*.07,1.); }
    else if(k<=2){ vec3 m=mmx(A,uv,dir,k==1?.16:.24,true); float q=dot(p,vec2(-dir.y,dir.x)); float j=h1(floor(q*170.)+float(k)*7.); c=hi(m,min(k==1?pa.z:pa.w,.93)-.04)*step(k==1?.35:.62,j)*(.35+.65*j); c+=a0*.05; }
    else { float ln=k<=4?.36:k==5?.25:k==6?.17:k==7?.11:k==8?.07:.035; float cs=k<=4?.75:k==5?.45:k==6?.3:.12; vec3 m=mmx(B,uv,dir,ln,false); vec3 s=mb(B,uv,dir/U()*ln*.9,1.); float l=lum(m), sl=lum(s);
      vec3 v=mix(m,s,.25+.75*smoothstep(pb.x,pb.z+.02,sl)); v=mix(v,vec3(con(lum(v),pb.x*.35,min(pb.z*1.02,.97))),cs*mono+cs*.0*(1.-mono)); c=mix(v,b0,1.-smoothstep(.0,.05,ln)); } }

  else if(fx==10){ // Minimax
    vec2 dir=normalize(vec2(.66,.75));
    if(k<=6){ float z=1.+.62*pow(float(k)/6.,2.); c=mb(A,xf(uv,z,0.,vec2(-.10,-.07)*pow(float(k)/6.,2.)),dir/U()*(.004+.010*float(k)/6.),0.); }
    else { vec2 u=xf(uv,1.75,.0,vec2(-.10,-.05)); float l=lum(tx(A,u,0.)); vec2 pd=P(u); float mx=lum(mmx(A,u,dir,.13,true)); float bl=lum(mmx(A,(floor(u*U()*46.)+.5)/46./U(),dir,.05,true));
      float inv=1.-l; float m2=1.-mx; float v=mix(m2,inv,smoothstep(.45,.75,inv)); v=min(v,mix(1.,1.-bl,.45)); v=clamp((v-(1.-pa.z)*.9)/max(.2,1.-pa.z*0.-(1.-pa.z)*.9),0.,1.); v=pow(v,1.7)*.95; float g=(h2(floor(gl_FragCoord.xy/max(1.,min(R.x,R.y)/420.)))-.5)*.07*smoothstep(.1,.5,v); 
      vec3 ic=mix(1.-tx(A,u,0.),vec3(1.),0.); c=mix(ic*(v/max(inv,.05)),vec3(v+g),mono); } }

  else if(fx==11){ // One Framers
    float ro=k==0?.60:k<=2?.52:k==3?.26:.05; float s=k==0?1.10:k<=2?1.12:k==3?1.10:1.03; vec2 of=k==0?vec2(-.16,.06):k<=2?vec2(-.13,.05):k==3?vec2(-.05,.02):vec2(0.); vec2 u=xf(uv,s,ro,of);
    if(k==0){ vec3 z=mb(B,u,vec2(.05,.035),1.5); c=.16+.80*z; }
    else if(k<=2){ float l=lum(tx(B,u,1.)); float li=smoothstep(pb.x-.03,pb.x+.07,l); float rw=floor(uv.y*40.); float a=vn(vec2(uv.x*2.2+h1(floor(rw/4.))*6.,floor(rw/3.)*.9)); float fine=vn(vec2(uv.x*1.5,uv.y*160.)); float bar=smoothstep(.28,.66,a*.85+fine*.18);
      float ck=.95+.07*sin(uv.x*R.x/min(R.x,R.y)*150.)*step(uv.y,.5)*step(.45,uv.x); float g=mix(.05,.92,bar)*mix(1.,ck,.8); g=mix(g,.93,smoothstep(.62,.95,uv.y)*.0); c=vec3(li*g); c=mix(c,vec3(li*.93),.18); }
    else if(k==3){ float l=lum(tx(B,u,0.)); c=mix(tx(B,u,0.)*smoothstep(.2,.6,l),vec3(con(l,pb.x*.75,pb.x*.75+.35)*.93),mono*.85); float q=p.y-p.x*.24; float li=(1.-smoothstep(.0012,.003,abs(q+.20)))+(1.-smoothstep(.0012,.003,abs(q+.155))); c*=1.-.8*clamp(li,0.,1.)*step(0.,p.x); }
    else { c=mb(B,u,vec2(.008,.004),0.); } }

  else if(fx==12){ // Trapcode Particular
    vec2 ce=p-P(vec2(.47,.57)); float s=streaks(ce,raw,k==0?1.25:1.); vec2 u=xf(uv,1.10-.10*smoothstep(0.,45.,raw),0.,vec2(0.));
    vec3 bb=tx(B,u,0.); if(k==0){ c=bb*con(lum(bb),.22,1.)*.55; float r=length(ce); c+=.9*exp(-dot(ce,ce)/.0012); float ar=1.-smoothstep(.0015,.0038,abs(r-.50)); c+=ar*.35*step(abs(ce.y+.02),.26); c=mix(c,vec3(.02),(1.-smoothstep(.0015,.0035,abs(length(ce-vec2(-.13,0.))-.54)))*step(0.,ce.x)*step(abs(ce.y+.05),.17)); }
    else { c=bb; }
    c=c+vec3(clamp(s,0.,1.))*(1.-c*.55)*fade; }

  o=vec4(clamp(c,0.,1.),1.);
}`;
