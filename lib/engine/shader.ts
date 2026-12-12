/**
 * The "printer" shader. Four ink layers live in world space:
 *   0 = base (tree, grass, soil)   1 = depth-1 growth (branch / sprig)
 *   2 = depth-2 growth (sprig)     3 = text (labels, page text, photos)
 * Each layer is a pair of textures (see ink.ts for the channels) plus a world
 * box and a progress value; a pixel prints once progress passes its reveal
 * time. A camera (x, y, zoom) maps screen to world.
 *
 * Printing: ink lands slightly off its mark (two-scale warp), solid ink is
 * thresholded with noise for ragged edges, the foliage field is cut into
 * small oriented leaf cells and lace holes, photo tone becomes a rotated
 * halftone, then pores, pinholes, thin patches, paper grain and specks.
 */
export const VERTEX = /* glsl */ `attribute vec2 p;
varying vec2 vUv;
void main(){vUv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;

export const FRAGMENT = /* glsl */ `precision highp float;
varying vec2 vUv;
uniform sampler2D uA0,uL0,uA1,uL1,uA2,uL2,uA3,uL3;
uniform vec4 uBox0,uBox1,uBox2,uBox3;
uniform vec4 uProg;
uniform vec2 uRes;
uniform float uDpr;
uniform vec3 uCam;
uniform vec3 uPaper,uInk;

float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.07+vec2(5.3,1.7);a*=.5;}return s/.9375;}
float leafy(vec2 p){
  vec2 g=p/5.6,i=floor(g),f=fract(g);float b=-4.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 o=vec2(float(x),float(y)),c=i+o;
    vec2 d=o+vec2(hs(c+1.3),hs(c+8.1))-f;
    float a=hs(c+4.7)*6.2832,cs=cos(a),sn=sin(a);
    vec2 q=vec2(cs*d.x+sn*d.y,-sn*d.x+cs*d.y);
    float sz=.75+.5*hs(c+2.2);
    b=max(b,1.-length(q*vec2(1.,2.))*1.55/sz);
  }
  return b;
}
float speck(vec2 w,float cell,float prob,float r0,float r1,float sd){
  vec2 c=floor(w/cell);
  if(hs(c+sd)>prob)return 0.;
  vec2 cp=(c+vec2(hs(c+sd+1.7),hs(c+sd+5.3)))*cell;
  float r=mix(r0,r1,hs(c+sd+9.1));
  return 1.-smoothstep(r-.45,r+.45,length(w-cp));
}
// reveal: 0 before the layer's progress reaches the pixel's time, 1 after
float reveal(float b,float p,float soft){
  if(p<=0.)return 0.;
  if(b<.012)return 1.;
  float t=(b*255.-5.)/250.;
  return smoothstep(t-soft,t+.002,p);
}
float thresh(float s,vec2 w,float sd){float th=.42+(vn(w*.9+sd)-.5)*.15;return smoothstep(th-.06,th+.06,s);}

void inkLayer(sampler2D TA,sampler2D TL,vec4 box,float p,vec2 w,inout float cov,inout float lit){
  if(p<=0.)return;
  vec2 uv=(w-box.xy)/box.zw;
  if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)return;
  vec2 e=.65/box.zw;
  vec4 c0=texture2D(TA,uv);
  vec4 cn=texture2D(TA,uv+vec2(e.x,0.))+texture2D(TA,uv-vec2(e.x,0.))+texture2D(TA,uv+vec2(0.,e.y))+texture2D(TA,uv-vec2(0.,e.y));
  float c=thresh(c0.r*.5+cn.r*.125,w,11.)*reveal(c0.b,p,.025);
  float F=min((c0.g*.6+cn.g*.1)*1.28,1.5)*reveal(c0.b,p,.07);
  if(F>1.46)c=1.; // deep inside a canopy: solid ink, skip the leaf maths
  else if(F>.02){
    float v=F+(clamp(leafy(w),-.6,1.)-.45)*.58-(fbm(w*.06+23.)-.5)*.9;
    c=max(c,smoothstep(.49,.51,v));
  }
  cov=max(cov,c);
  vec4 l0=texture2D(TL,uv);
  float ln=texture2D(TL,uv+vec2(e.x,0.)).r+texture2D(TL,uv-vec2(e.x,0.)).r+texture2D(TL,uv+vec2(0.,e.y)).r+texture2D(TL,uv-vec2(0.,e.y)).r;
  lit=max(lit,thresh(l0.r*.5+ln*.125,w,17.)*reveal(l0.b,p,.025));
}

void textLayer(sampler2D TA,sampler2D TL,vec4 box,float p,vec2 w,inout float cov,inout float lit,inout float knock,inout float tone){
  if(p<=0.)return;
  vec2 uv=(w-box.xy)/box.zw;
  if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)return;
  vec2 e=.5/box.zw;
  vec4 c0=texture2D(TA,uv);
  vec4 cn=texture2D(TA,uv+vec2(e.x,0.))+texture2D(TA,uv-vec2(e.x,0.))+texture2D(TA,uv+vec2(0.,e.y))+texture2D(TA,uv-vec2(0.,e.y));
  float vis=reveal(c0.b,p,.03);
  knock=max(knock,smoothstep(.15,.55,c0.g)*vis);
  cov=max(cov,thresh(c0.r*.5+cn.r*.125,w,11.)*vis);
  vec4 l0=texture2D(TL,uv);
  float ln=texture2D(TL,uv+vec2(e.x,0.)).r+texture2D(TL,uv-vec2(e.x,0.)).r+texture2D(TL,uv+vec2(0.,e.y)).r+texture2D(TL,uv-vec2(0.,e.y)).r;
  float lv=reveal(l0.b,p,.03);
  lit=max(lit,thresh(l0.r*.5+ln*.125,w,17.)*lv);
  tone=max(tone,l0.g*lv);
}

void main(){
  vec2 sp=vec2(vUv.x,1.-vUv.y)*uRes/uDpr;
  vec2 w=uCam.xy+sp/uCam.z;
  vec2 wo=w+((vec2(vn(w*.5),vn(w*.5+31.7))-.5)*1.4+(vec2(vn(w*2.2+3.1),vn(w*2.2+8.9))-.5)*.7)*.5;
  float cov=0.,lit=0.,knock=0.,tone=0.,tc=0.,tl=0.;
  inkLayer(uA0,uL0,uBox0,uProg.x,wo,cov,lit);
  inkLayer(uA1,uL1,uBox1,uProg.y,wo,cov,lit);
  inkLayer(uA2,uL2,uBox2,uProg.z,wo,cov,lit);
  textLayer(uA3,uL3,uBox3,uProg.w,wo,tc,tl,knock,tone);
  cov*=1.-knock;lit*=1.-knock;
  cov=max(cov,tc);lit=max(lit,tl);
  if(tone>.004){
    vec2 q=mat2(.9239,.3827,-.3827,.9239)*wo/3.2;
    vec2 f=fract(q)-.5;
    float rad=sqrt(clamp(pow(tone,1.1)*1.05,0.,1.)/3.1416)+(vn(wo*.8+5.)-.5)*.1+(hs(floor(q)+9.)-.5)*.06;
    cov=max(cov,1.-smoothstep(rad-.09,rad+.09,length(f)));
  }
  float thin=smoothstep(.42,.78,fbm(w*.011+9.));
  vec2 dp=floor(w*uCam.z*uDpr);
  float pore=step(1.-.05*(.45+2.2*thin),hs(dp+3.));
  float pin=speck(w,7.,.035*(.6+2.*thin),.3,.95,51.);
  float hole=max(pore*.75,pin*.9);
  cov*=1.-hole;lit*=1.-hole;
  float gr=hs(dp+.5)-.5,ig=hs(dp+19.)-.5,mot=fbm(w*.004)-.5;
  vec3 paper=uPaper*(1.+gr*.1+mot*.08);
  paper*=1.-speck(w,11.,.012,.35,1.3,13.)*.35;
  vec3 ink=uInk*(1.+ig*.16-thin*.09+mot*.05);
  vec3 col=mix(paper,ink,max(cov,lit*.6));
  col=mix(col,uInk*.92,speck(w,23.,.016,.3,1.1,77.)*.75*(1.-cov));
  gl_FragColor=vec4(col,1.);
}`;
