// Materials. One big "stone" shader draws every built surface: the material id stored per vertex picks the pattern.
import * as THREE from 'three';
import { X0, Z0, SIZE } from './terrain.js';

const tex1 = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); tex1.needsUpdate = true;
export const U = {
  tNoise: { value: tex1 }, tAO: { value: tex1 }, tSun: { value: tex1 }, tTorch: { value: tex1 }, tSplat: { value: tex1 },
  uMap: { value: new THREE.Vector3(X0, Z0, 1 / SIZE) }, uTime: { value: 0 }, uNight: { value: 0 }, uBaked: { value: 0 },
  uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
  uFog: { value: 0.00022 }, uShC: { value: new THREE.Vector3() }, uShX: { value: new THREE.Vector3(1, 0, 0) }, uShY: { value: new THREE.Vector3(0, 0, 1) }, uShR: { value: 1 }, uRoom: { value: new THREE.Vector4() }, uVel: { value: 0.45 }, uCloud: { value: .5 },
};

export function noiseTexture() { // tileable value-noise, 4 octave sets in rgba
  const n = 256, d = new Uint8Array(n * n * 4); let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let c = 0; c < 4; c++) {
    const f = new Float32Array(n * n); let amp = 1, tot = 0;
    for (let o = [4, 8, 16, 64][c], k = 0; k < 4 && o <= 256; o *= 2, k++) {
      const g = new Float32Array(o * o).map(R), st = o / n;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const fx = x * st, fy = y * st, i = fx | 0, j = fy | 0; let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = g[j * o + i], b = g[j * o + (i + 1) % o], e = g[((j + 1) % o) * o + i], h = g[((j + 1) % o) * o + (i + 1) % o]; f[y * n + x] += amp * (a + (b - a) * u + (e - a) * v + (a - b - e + h) * u * v); }
      tot += amp; amp *= .5;
    }
    let lo = 1e9, hi = -1e9; for (const v of f) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    for (let i = 0; i < n * n; i++) d[i * 4 + c] = (f[i] - lo) / (hi - lo) * 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

const COMMON = `
uniform sampler2D tNoise,tAO,tSun,tTorch; uniform vec3 uMap,uSun,uSunCol,uZen,uHor,uGlow,uShC,uShX,uShY; uniform float uTime,uNight,uFog,uShR,uBaked; uniform vec4 uRoom;
varying vec3 vW;
vec2 mapUV(vec3 p){return (p.xz-uMap.xy)*uMap.z;}
float farSun(vec3 p){ vec2 q=mapUV(p); if(uBaked<.5||q.x<0.||q.y<0.||q.x>1.||q.y>1.) return 1.; float S=texture2D(tSun,q).r; return smoothstep(S-2.5,S+1.5,p.y); }
float farMix(vec3 p){ vec3 d=p-uShC; float m=max(abs(dot(d,uShX)),abs(dot(d,uShY)))/uShR; return mix(1.,farSun(p),smoothstep(.86,.97,m)); }
float cityAO(vec3 p){ if(uRoom.w>0.&&distance(p.xz,uRoom.xz)<uRoom.w&&p.y<uRoom.y) return .62+.5*clamp((p.y-uRoom.y+44.)/44.,0.,1.); vec2 q=mapUV(p); if(uBaked<.5||q.x<0.||q.y<0.||q.x>1.||q.y>1.) return 1.; vec3 h=texture2D(tAO,q).rgb; return (1.-.45*clamp((h.r-p.y)/9.,0.,1.))*(1.-.3*clamp((h.g-p.y)/16.,0.,1.)); }
vec3 torch(vec3 p){ if(uNight<.01) return vec3(0.); vec4 t=texture2D(tTorch,mapUV(p)); float g=t.g*128.; float fl=.88+.12*sin(uTime*9.+p.x*.7)*sin(uTime*6.3+p.z*.9); return vec3(1.,.46,.14)*t.r*uNight*fl*exp(-max(0.,p.y-g)/9.)*2.2; }
vec3 aerial(vec3 c,vec3 p){ vec3 v=p-cameraPosition; float d=length(v); v/=d; float hy=max(0.,(p.y+cameraPosition.y)*.5-20.);
  float f=1.-exp(-d*uFog*exp(-hy/900.)-pow(d*uFog*.55,2.)); float s=max(dot(v,uSun),0.);
  vec3 fc=mix(uHor,uZen,clamp(v.y*1.6+.06,0.,.5))+uGlow*(pow(s,5.)*.55+pow(s,32.)*.6); return mix(c,fc,clamp(f,0.,1.)); }
`;

const SURF = `
varying vec3 vWN; varying vec3 vT; flat varying vec4 vC; flat varying vec2 vI; flat varying float vTop; uniform vec3 uTintOn;
vec3 sN,sE; float sR,sM; 
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float line(float x,float w){float f=fwidth(x)+1e-4; float d=abs(fract(x-.5)-.5); return (1.-smoothstep(w,w+f,d))*clamp(1.3-f*1.6,0.,1.);}
float band(float x,float a,float b){float f=fwidth(x)+1e-4; return smoothstep(a-f,a+f,x)*(1.-smoothstep(b-f,b+f,x));}
float bandw(float f,float x,float a,float b){ return smoothstep(a-f,a+f,x)*(1.-smoothstep(b-f,b+f,x)); }
vec3 blocks(vec3 c,float u,float y,float L,float Hh,float k){ float r=floor(y/Hh); float q=u/L+.5*mod(r,2.)+h21(vec2(r,3.))*.2; float f=clamp(1.4-fwidth(q)*3.,0.,1.); float v=h21(vec2(floor(q),r)); c*=1.+(v-.5)*.2*f*k; c*=1.-.3*k*max(line(y/Hh,.018),line(q,.012)); return c; }
float seg(vec2 p,vec2 a,vec2 b,float r){ vec2 k=b-a; return length(p-a-k*clamp(dot(p-a,k)/dot(k,k),0.,1.))-r; }
float carve(vec2 p,float row){ // height of a carved crowd: two ranks of figures with shields and spears
  float h=.12*smoothstep(.06,.0,abs(p.y-.5)-.44);
  for(int i=0;i<2;i++){ float fi=float(i),x=p.x/.34+fi*.5+row*.37,k=floor(x),r=h21(vec2(k,row*3.+fi*7.)),r2=fract(r*17.3); vec2 q=vec2((fract(x)-.5)*.34+(r-.5)*.07,p.y-.05-fi*.07); q.x+=(q.y-.4)*(r2-.5)*.3;
    float st=.03+.05*r2, d=min(length(q-vec2(0.,.79))-.062,seg(q,vec2(0.,.46),vec2(0.,.64),.085)); d=min(d,min(seg(q,vec2(-st,.02),vec2(-.02,.42),.036),seg(q,vec2(st,.02),vec2(.02,.42),.036)));
    d=min(d,r2>.5?length((q-vec2(.05,.5))*vec2(1.25,.85))-.12:seg(q,vec2(.05,.6),vec2(.15,.42+.4*r),.028)); if(r>.66) d=min(d,seg(q,vec2(-.12,.1),vec2(-.1,.9),.012));
    h=max(h,smoothstep(.012,-.05,d)*(1.-.3*fi)); }
  return h; }
vec3 surf(vec3 N,vec3 tintc){
  int m=int(vC.a*255.+.5); vec3 c=pow(vC.rgb,vec3(2.2)); sN=vec3(0.); sE=vec3(0.); sR=.82; sM=0.;
  vec2 th=abs(N.y)>.98?vec2(1.,0.):normalize(vec2(N.z,-N.x)); float u=dot(vW.xz,th), y=vW.y; bool flat_=abs(N.y)>.75; vec2 p=flat_?vW.xz:vec2(u,y);
  vec4 big=texture2D(tNoise,p/83.), fin=texture2D(tNoise,p/11.); float stain=flat_?big.g:texture2D(tNoise,vec2(u/7.,y/60.)).b;
  float dst=distance(vW,cameraPosition);
  if(m==0||m==13){ // marble
    c*=.86+.2*big.g+.1*fin.b; c=mix(c,c*vec3(.93,.84,.68),smoothstep(.45,.85,stain)*.5); sR=.55;
    if(m==13){ float a=vT.x*20.; float f=clamp(1.5-fwidth(a)*2.5,0.,1.); float s=sin(a*6.2832); vec3 t=normalize(vec3(N.z,0.,-N.x)); sN=t*cos(a*6.2832)*.55*f; c*=1.-.28*f*smoothstep(.1,-1.,s); }
    else if(!flat_) c=blocks(c,u,y,2.6,1.15,.45);
  } else if(m==1){ c*=.8+.26*big.g+.16*fin.b; c=mix(c,c*vec3(.82,.72,.58),smoothstep(.42,.9,stain)*.65); if(!flat_) c=blocks(c,u,y,1.9,.82,1.); sR=.86; }
  else if(m==2){ c*=.76+.3*fin.b+.2*big.g; c=blocks(c,u,y,.62,.18,1.); }
  else if(m==3||m==4){ vec2 d=normalize(N.xz+vec2(1e-5,0.)); float a=dot(vW.xz,vec2(-d.y,d.x))/.92, l=dot(vW.xz,d)/1.05; float f=clamp(1.5-fwidth(a)*2.4,0.,1.), s=cos(a*6.2832);
    if(m==3){ float v=h21(vec2(floor(a),floor(l+h21(vec2(floor(a),1.))*.4))); float hv=vI.x>0.?vI.x:big.g; c*=mix(vec3(.82,.8,.78),vec3(1.12,1.0,.88),hv); c*=.72+.42*big.r+.2*fin.b; c*=1.+(v-.5)*.5*f; c=mix(c,c*vec3(.72,.78,.62),smoothstep(.55,.9,big.b)*.55); c*=mix(.86,.66+.38*(s*.5+.5),f); c*=1.-.35*f*line(l,.05); sR=.9; }
    else { sM=.85; sR=.36+.2*fin.b; c*=1.05+.25*fin.b; c*=mix(1.,.74+.3*(s*.5+.5),f); }
    if(abs(N.y)<.97&&N.y>0.) sN=vec3(-d.y,0.,d.x)*(-sin(a*6.2832))*.6*f; }
  else if(m==5){ c*=.8; sR=1.; }
  else if(m==6||m==15){ c*=.78+.26*big.g+.14*fin.b; vec2 q=vW.xz/vec2(1.5,2.1); q.x+=.5*mod(floor(q.y),2.); float f=clamp(1.4-fwidth(q.x)*3.,0.,1.); c*=1.+(h21(floor(q))-.5)*.26*f; c*=1.-.16*max(line(q.x,.012),line(q.y,.009)); sR=.7; }
  else if(m==7){ c*=.84+.2*big.g+.14*fin.a; float r=texture2D(tNoise,vW.xz/vec2(2.,29.)).b; c*=.94+.12*r; sR=1.; }
  else if(m==8){ c*=.55+.6*fin.b+.35*big.g; c=mix(c,c*vec3(1.35,1.15,.6),smoothstep(.5,.9,big.b)*.6); sR=1.; }
  else if(m==9){ c*=.8+.25*big.g+.12*fin.b; c=mix(c,c*.72,smoothstep(.5,.9,stain)*.5); sR=.75; }
  else if(m==10){ float s=.5+.5*sin(vT.x*6.2832*vT.z/1.4); c*=.9+.12*s*clamp(1.-dst/500.,0.,1.); sR=.95; float b=max(0.,-dot(N,uSun)*sign(dot(N,cameraPosition-vW))); sE=c*uSunCol*.16*b; }
  else if(m==11){ vec2 w=vW.xz*.16+uTime*.03; sN=vec3(texture2D(tNoise,w).b-.5,0.,texture2D(tNoise,w.yx*1.3-uTime*.02).b-.5)*.22; sR=.06; c*=.6; }
  else if(m==12){ c*=.7+.5*texture2D(tNoise,vec2(u,y)*vec2(.4,.06)).b; sR=.9; }
  else if(m==14){ vec3 q=vW*.42; float n=texture2D(tNoise,q.xz+q.y*.3).a*.5+texture2D(tNoise,q.xy*.8).b*.5; vec3 g=vec3(texture2D(tNoise,q.zy).a,texture2D(tNoise,q.xz).a,texture2D(tNoise,q.xy).a)-.5; sN=g*1.5; c*=(.35+1.*n)*(.7+.5*vI.x); c=mix(c,c*vec3(1.5,1.2,.7),vI.x*vI.x*.4); float b=pow(max(dot(normalize(vW-cameraPosition),uSun),0.),3.); sE=c*uSunCol*b*.12; sR=1.; }
  else if(m==20||m==21){ // plastered walls with windows; vT = (0..1 along the wall, height, wall width)
    float v=vT.y,W=vT.z; float s=vI.x>0.?vI.x:.5; c*=tintc; c*=.84+.2*big.g+.1*fin.b; c=mix(c,c*vec3(.74,.62,.5),smoothstep(.4,.95,stain)*.55);
    float top=clamp(v/3.,0.,1.); 
    if(m==20){
      float fl=3.25, r=floor(v/fl), fv=fract(v/fl); bool g=r<.5; float n=max(1.,floor(W/(g?4.2:2.7)+.5)); float cu=vT.x*n, id=floor(cu), fu=fract(cu); float cw=W/n; float rnd=h21(vec2(id+r*17.,s*91.+floor(N.x*3.)+floor(N.z*5.)*3.));
      vec3 V=normalize(cameraPosition-vW); vec3 T=vec3(th.x,0.,th.y); float pu=dot(V,T)/max(dot(V,N),.25)*.28/cw, pv=V.y/max(dot(V,N),.25)*.28/fl;
      float w2=g?.33:min(.27,.55/cw), lo=g?0.:.32, hi=g?.74:.76; float fw=fwidth(cu)+1e-4, fh=fwidth(v/fl)+1e-4, vis=clamp(1.35-fw*2.2,0.,1.);
      float o=bandw(fw,fu,.5-w2,.5+w2)*bandw(fh,fv+(g?.02:0.),lo,hi), in_=bandw(fw,fu+pu,.5-w2,.5+w2)*bandw(fh,fv+pv+(g?.02:0.),lo,hi); if(rnd>(g?.8:.9)) {o=0.;in_=0.;}
      float ok=step(0.,v)*step((r+.84)*fl,vTop); o*=ok; in_*=ok;
      float fr=bandw(fw,fu,.5-w2-.05,.5+w2+.05)*bandw(fh,fv,lo-.05,hi+.05)*ok-o; 
      c=mix(c,c*1.18,clamp(fr,0.,1.)*vis*.8);
      if(g&&s>.35) c=mix(c,vec3(.33,.07,.04)*(.7+.5*fin.b),step(fv,.36)*(1.-o)*.8);
      float sh=(!g&&rnd<.35)?bandw(fw,abs(fu-.5),w2,w2+.13)*bandw(fh,fv,lo,hi)*ok:0.; c=mix(c,rnd<.18?vec3(.09,.13,.1):vec3(.16,.07,.03),sh*vis);
      vec3 ins=vec3(.022,.016,.012)+vec3(.05,.03,.02)*(1.-in_); float cover=o*mix(.55,1.,vis); c=mix(c,mix(c*.35,ins,vis),cover);
      float lit=step(rnd,g?.34:.24)*in_*o; sE+=vec3(1.,.5,.17)*lit*uNight*(.5+1.6*h21(vec2(rnd,s)))*1.5;
      c=mix(c,c*.72,bandw(fh,fv,.965,1.)*vis*.6);
    } else { // tall arched windows between pilasters
      float n=max(1.,floor(W/5.4+.5)), cu=vT.x*n, fu=fract(cu)-.5, cw=W/n, r=floor(v/8.5), fv=v-r*8.5; float ww=1.35; float du=abs(fu)*cw; float vis=clamp(1.35-fwidth(cu)*2.4,0.,1.);
      float ar=fv>5.6?length(vec2(du,fv-5.6)):du; float aa=fwidth(ar)+.01; float o=(1.-smoothstep(ww-aa,ww+aa,ar))*smoothstep(1.7,1.8,fv)*step(fv,7.2); float fr=(1.-smoothstep(ww+.35-aa,ww+.35+aa,ar))*smoothstep(1.4,1.5,fv)*step(fv,7.6)-o;
      c=mix(c,c*1.2,clamp(fr,0.,1.)*vis); c=mix(c,c*1.12,(1.-smoothstep(.32,.36,cw*.5-du))*vis); vec3 V=normalize(cameraPosition-vW); c=mix(c,vec3(.03,.028,.03)+uZen*.06*step(.5,fract(fv*1.1)*fract(du*1.1)*4.),o*mix(.6,1.,vis)); c=mix(c,c*.7,band(fv,8.1,8.5)*vis*.6); sE+=vec3(1.,.52,.2)*o*uNight*.5*step(h21(vec2(floor(cu),r+s*7.)),.6); }
  }
  else if(m==22){ sE=vec3(1.,.45,.12)*uNight*4.; c*=.6; }
  else if(m==23||m==26){ // carved relief
    vec2 q=m==26?vec2(vT.x*vT.z,vT.y-7.7+vT.x):vec2(vT.x*vT.z,vT.y/.95); float row=floor(q.y),f=clamp(1.-dst/240.,0.,1.),a=.55; q.y-=row;
    if(f>0.){ float e=.014; a=carve(q,row); vec3 T=vec3(th.x,0.,th.y); sN=(T*(a-carve(q+vec2(e,0.),row))+vec3(0.,1.,0.)*(a-carve(q+vec2(0.,e),row)))*1.15*f; }
    c*=mix(.8,.5+.52*a,f); c*=.88+.2*big.g+.1*(fin.b-.5); sR=.65; }
  else if(m==24){ c*=tintc; sR=.9; }
  else if(m==27){ c*=.95+.1*fin.b; sR=.62; float rim=pow(1.-abs(dot(N,normalize(cameraPosition-vW))),3.); sE=c*uSunCol*rim*.05; }
  else if(m==25){ sM=.88; sR=.34+.16*fin.b; c*=1.02+.24*fin.b; }
  #ifdef INST_TINT
  if(m!=20&&m!=21&&m!=24) c*=tintc;
  #endif
  return c; }
`;

const FOGF = `gl_FragColor.rgb=aerial(gl_FragColor.rgb,vW);`;
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace(/(directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap[^;]*;)/, '$1\n directLight.color *= farMix(vW);');

// shadow caster that moves the same way as a stone() material with the same vmain
export function caster(o) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = s => { s.uniforms.uTime = U.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime; ${o.vpars || ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvec3 objectNormal=vec3(0.,1.,0.);\n${o.vmain || ''}`); };
  m.customProgramCacheKey = () => 'cast' + o.key; return m;
}

export function stone(o = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, side: o.side ?? THREE.FrontSide });
  m.defines = { ...(o.tint ? { INST_TINT: 1 } : {}) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aCol; attribute vec3 aUV; varying vec3 vW,vWN,vT; flat varying vec4 vC; flat varying vec2 vI; flat varying float vTop; uniform float uTime,uVel; ${o.vpars || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vmain || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
vec4 wp=vec4(transformed,1.); vec3 wn=objectNormal; vec3 sc=vec3(1.); vI=vec2(0.);
#ifdef USE_INSTANCING
wp=instanceMatrix*wp; mat3 iM=mat3(instanceMatrix); vec3 s2=vec3(dot(iM[0],iM[0]),dot(iM[1],iM[1]),dot(iM[2],iM[2])); sc=sqrt(s2); wn=iM*(wn/s2); vI=vec2(fract(sin(dot(floor(instanceMatrix[3].xz*4.),vec2(12.9898,78.233)))*4375.5453)*.98+.01,instanceMatrix[3].y);
#endif
wp=modelMatrix*wp; vW=wp.xyz; vWN=normalize(mat3(modelMatrix)*wn); ${o.house ? 'vTop=floor(aUV.z*.5+.001)*.02*sc.y; float wd=mod(aUV.z+.002,2.)-.002;' : 'vTop=1e4; float wd=aUV.z;'} vT=vec3(aUV.x,aUV.y*sc.y,wd*(abs(objectNormal.x)>.5?sc.z:sc.x)); vC=aCol;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON + SURF)
      .replace('#include <color_fragment>', `vec3 WN=normalize(vWN); ${o.side === THREE.DoubleSide ? 'if(!gl_FrontFacing) WN=-WN;' : ''}
vec3 tc=vec3(1.);
#if defined(USE_INSTANCING_COLOR)||defined(USE_COLOR)
tc=vColor;
#endif
diffuseColor.rgb=surf(WN,tc);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=sR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=sM;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(normalize(WN+sN),0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=sE+diffuseColor.rgb*torch(vW);')
      .replace('#include <lights_fragment_begin>', LIGHTS)
      .replace('#include <aomap_fragment>', 'float ao_=cityAO(vW); reflectedLight.indirectDiffuse*=ao_; reflectedLight.indirectSpecular*=ao_*ao_; reflectedLight.indirectDiffuse+=diffuseColor.rgb*uSunCol*vec3(1.,.82,.6)*.022*(1.-WN.y*.6)*max(uSun.y,0.);')
      .replace('#include <fog_fragment>', FOGF);
  };
  m.customProgramCacheKey = () => 'stone' + (o.key || '') + (o.tint ? 't' : '') + (o.side || 0);
  return m;
}

export function ground() {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vWN;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz; vWN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON + `
uniform sampler2D tSplat; varying vec3 vWN; float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} vec3 gN;
vec3 land(vec3 N){ vec2 q=mapUV(vW); bool ins=q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.; vec3 s=ins?texture2D(tSplat,q).rgb:vec3(0.,1.,0.); s/=(s.r+s.g+s.b+1e-3);
 vec4 a=texture2D(tNoise,vW.xz/310.),b=texture2D(tNoise,vW.xz/57.),c=texture2D(tNoise,vW.xz/9.);
 vec2 f=mat2(.94,.34,-.34,.94)*vW.xz/vec2(150.,105.)+a.rg*.3; f.x+=.37*floor(f.y); vec2 fi=floor(f); float fr=h21(fi); // field patchwork
 vec3 g1=mix(vec3(.125,.135,.045),vec3(.3,.235,.09),smoothstep(.2,.8,fr+b.g*.4-.2)); vec3 crop=mix(g1,vec3(.2,.14,.075),step(.78,fr)); float rows=.88+.12*sin((fr>.5?vW.x:vW.z)*1.4)*clamp(1.-distance(vW,cameraPosition)/900.,0.,1.);
 vec3 gr=mix(vec3(.12,.135,.04),crop*rows,ins?smoothstep(.98,1.,s.g):1.); gr*=.62+.45*b.g+.35*c.b; vec2 hd=abs(fract(f)-.5); gr*=1.-.45*smoothstep(.465,.49,max(hd.x,hd.y))*(ins?smoothstep(.98,1.,s.g):1.);
 vec3 dirt=vec3(.37,.27,.165)*(.68+.3*b.g+.32*c.b); vec3 pv=vec3(.4,.345,.265)*(.72+.25*b.g+.25*c.b);
 vec2 cell=vW.xz/.9+c.rg*.4; float cs=h21(floor(cell)),near=clamp(1.3-fwidth(cell.x)*3.,0.,1.); vec2 e=abs(fract(cell)-.5); pv*=1.+near*((cs-.5)*.3-.35*smoothstep(.42,.49,max(e.x,e.y)));
 float slope=smoothstep(.985,.93,N.y)*(ins?1.:0.); s=mix(s,vec3(0.,.72,.28),slope*.85*(1.-s.r*s.r)); vec3 col=(gr*s.g+dirt*s.b+pv*s.r); float hf=smoothstep(150.,900.,vW.y); col=mix(col,vec3(.075,.095,.06),hf);
 gN=vec3(c.b-.5,0.,c.a-.5)*.5; return col; }`)
      .replace('#include <color_fragment>', 'vec3 WN=normalize(vWN); diffuseColor.rgb=land(WN);')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(normalize(WN+gN),0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=diffuseColor.rgb*torch(vW);')
      .replace('#include <lights_fragment_begin>', LIGHTS)
      .replace('#include <aomap_fragment>', 'float ao_=cityAO(vW+vec3(0.,.5,0.)); reflectedLight.indirectDiffuse*=ao_*ao_; reflectedLight.indirectSpecular*=ao_;')
      .replace('#include <fog_fragment>', FOGF);
  };
  return m;
}

export function water() {
  const m = new THREE.MeshStandardMaterial({ color: '#6f6c49', roughness: .1, metalness: .0, envMapIntensity: .0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON)
      .replace('#include <normal_fragment_maps>', `vec2 w=vW.xz; float d_=distance(vW,cameraPosition); float k=.115/(1.+d_/420.);
vec2 nn=(texture2D(tNoise,w/23.+uTime*vec2(.004,.011)).bg+texture2D(tNoise,w/9.-uTime*vec2(.008,-.013)).ba+texture2D(tNoise,w/3.3+uTime*.02).ab*.5-1.25)*k*2.; normal=normalize((viewMatrix*vec4(normalize(vec3(nn.x,1.,nn.y)),0.)).xyz); diffuseColor.rgb*=.9+.24*texture2D(tNoise,w/160.+uTime*.001).g;`)
      .replace('#include <emissivemap_fragment>', 'vec3 Vv=normalize(vW-cameraPosition),Nw=normalize(vec3(nn.x*.8,1.,nn.y*.8)),Rr=reflect(Vv,Nw); Rr.y=abs(Rr.y); float Fr=.05+.8*pow(1.-max(dot(-Vv,Nw),0.),3.2),sg=max(dot(Rr,uSun),0.); totalEmissiveRadiance=torch(vW)*.06+Fr*cityAO(vW+vec3(0.,7.,0.))*(mix(uHor,uZen,1.-exp(-Rr.y*3.))*.95+uGlow*(pow(sg,5.)*.6+pow(sg,40.)*1.2)); diffuseColor.rgb*=1.-Fr*.6;')
      .replace('#include <lights_fragment_begin>', LIGHTS)
      .replace('#include <aomap_fragment>', 'float ao_=cityAO(vW+vec3(0.,3.,0.)); reflectedLight.indirectSpecular*=ao_; reflectedLight.indirectDiffuse*=ao_;')
      .replace('#include <fog_fragment>', FOGF);
  };
  return m;
}

export function sky() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...U, uEnv: { value: 0 } }, vertexShader: 'varying vec3 vD; void main(){vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 vD; uniform sampler2D tNoise; uniform vec3 uSun,uSunCol,uZen,uHor,uGlow; uniform float uNight,uTime,uEnv,uCloud;
float h31(vec3 p){p=fract(p*vec3(443.897,441.423,437.195));p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);}
float cl(vec2 p){return texture2D(tNoise,p).r*.5+texture2D(tNoise,p*2.3+.3).r*.27+texture2D(tNoise,p*5.1).r*.15+texture2D(tNoise,p*11.).r*.08;}
void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); float s=max(dot(d,uSun),0.);
 vec3 c=mix(uHor,uZen,1.-exp(-y*5.6)); c+=uGlow*(pow(s,5.)*.55*exp(-y*2.2)+pow(s,32.)*.6+pow(s,220.)*.8);
 if(uEnv<.5) c+=uSunCol*smoothstep(.99985,.99993,s)*14.*(1.-uNight);
 if(d.y>.015){ vec2 q=d.xz/(d.y+.16)*.17+vec2(uTime*.00035,0.); vec2 wv=vec2(cl(q*.5+.2),cl(q*.5+.7))*.22; float n=cl(q*vec2(1.,1.9)+wv), l=cl((q+uSun.xz*.022)*vec2(1.,1.9)+wv); float a=smoothstep(1.-uCloud,1.18-uCloud*.6,n+.12)*smoothstep(.015,.16,d.y); float lit=clamp((n-l)*5.+.55,0.,1.);
  vec3 cc=mix(uHor*.62+uZen*.4,uHor*.55+uSunCol*.24+uGlow*(.5+pow(s,4.)*1.3),lit); c=mix(c,cc,a*.8); }
 if(uNight>.01&&d.y>0.&&uEnv<.5){ vec3 g=floor(d*260.); float r=h31(g); vec3 f=fract(d*260.)-.5; c+=vec3(.8,.87,1.)*step(.9965,r)*smoothstep(.5,.05,length(f))*uNight*(.4+2.4*pow(fract(r*991.),3.))*smoothstep(0.,.25,d.y)*(.75+.25*sin(uTime*3.+r*900.)); float mw=pow(max(0.,1.-abs(dot(d,normalize(vec3(.5,.35,.79))))*2.6),3.); c+=vec3(.1,.11,.16)*mw*uNight*cl(d.xz*1.5)*.35; float mo=dot(d,normalize(vec3(.5,.62,.36))); c+=(vec3(2.6,2.5,2.2)*smoothstep(.99988,.99992,mo)*(.75+.35*texture2D(tNoise,d.xz*9.).r)+vec3(.16,.2,.3)*pow(max(mo,0.),260.))*uNight; }
 if(d.y<0.) c=mix(c,uHor*.3+vec3(.05,.045,.03)*uSunCol*.6,clamp(-d.y*6.,0.,1.)*uEnv);
 gl_FragColor=vec4(c,1.); }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); s.frustumCulled = false; s.renderOrder = -10; return s;
}

export const FINAL = { // tone map + grade + vignette
  uniforms: { tDiffuse: { value: null }, uExp: { value: 1 }, uTime: U.uTime, uNight: U.uNight, uRes: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uExp,uTime,uNight; uniform vec2 uRes;
vec3 aces(vec3 v){ mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); v=a*v; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.432951)+.238081); return clamp(b*v,0.,1.); }
void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb; vec2 q=vUv-.5; c*=1.-dot(q,q)*.55; c=aces(c*uExp*1.35); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.12); c=mix(c,c*vec3(.96,1.,1.05)+vec3(0.,.003,.01),(1.-smoothstep(0.,.4,l))*.6); c*=mix(vec3(1.),vec3(1.03,1.,.95),smoothstep(.4,1.,l));
 c=pow(max(c,0.),vec3(1./2.2)); float g=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23))+fract(uTime)*43.)*43758.5); c+=(g-.5)*.014; gl_FragColor=vec4(c,1.); }` };

export function sunbeam(x, y, z, r, len) { // the shaft of light through the Pantheon's oculus
  const g = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...U, uP: { value: new THREE.Vector4(x, y, z, r) }, uL: { value: len } },
    vertexShader: 'uniform vec4 uP; uniform float uL; uniform vec3 uSun; varying vec3 vP,vN2; varying float vT; void main(){ float t=.5-position.y; vP=uP.xyz+vec3(position.x*uP.w,0.,position.z*uP.w)-uSun*t*uL; vT=t; vN2=normalize(vec3(position.x,0.,position.z)); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
    fragmentShader: 'uniform vec3 uSunCol,uSun; uniform float uTime,uNight; uniform sampler2D tNoise; varying vec3 vP,vN2; varying float vT; void main(){ vec3 v=normalize(vP-cameraPosition); float e=pow(abs(dot(v,normalize(vN2-uSun*dot(vN2,uSun)))),1.6); float n=.7+.6*texture2D(tNoise,vP.xy*.05+uTime*.006).r; gl_FragColor=vec4(uSunCol*e*n*.085*(1.-vT*.6)*smoothstep(.2,.4,uSun.y)*(1.-uNight),1.); }' });
  const b = new THREE.Mesh(g, m); b.frustumCulled = false; b.renderOrder = 6; return b;
}
