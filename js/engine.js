// Renderer: baking of city-wide light maps, sun and sky by the hour, shadows, post-processing.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { U, FINAL, sky, noiseTexture } from './shaders.js';
import { X0, Z0, SIZE } from './terrain.js';
import { clamp, lerp, smooth, D2R } from './util.js';

const LAT = 41.9 * D2R, DEC = 11.8 * D2R; // 21 April
export const SUNRISE = 12 - Math.acos(-Math.tan(LAT) * Math.tan(DEC)) / D2R / 15, SUNSET = 24 - SUNRISE;
export function sunAt(t) { const h = (t - 12) * 15 * D2R, el = Math.asin(Math.sin(LAT) * Math.sin(DEC) + Math.cos(LAT) * Math.cos(DEC) * Math.cos(h)), a = Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(LAT) - Math.tan(DEC) * Math.cos(LAT)); return { el: el / D2R, v: new THREE.Vector3(-Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)) }; }
const KEYS = [ // elevation, zenith, horizon, glow, sunlight, exposure, ambient
  [-16, '#04070f', '#0b111d', [0, 0, 0], [0, 0, 0], 1.55, .7], [-7, '#0b1530', '#2a2b42', [.10, .04, .03], [0, 0, 0], 1.5, .8], [-1, '#1f3560', '#a3705c', [.62, .24, .08], [.5, .17, .06], 1.2, .9], [4, '#33568c', '#e2a578', [.75, .34, .11], [2.3, 1.16, .5], 1.0, .95],
  [12, '#3f72b4', '#e6cba8', [.5, .29, .13], [3.8, 2.55, 1.5], .92, 1], [25, '#3a74c0', '#ccd3d3', [.3, .22, .13], [4.6, 3.55, 2.45], .8, 1], [50, '#2f69b4', '#c6d6e2', [.18, .16, .12], [4.9, 4.25, 3.4], .7, 1], [80, '#2b64b0', '#c0d3e4', [.16, .15, .12], [5, 4.5, 3.8], .68, 1]];
const cz = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
for (const k of KEYS) { k[1] = cz(k[1]); k[2] = cz(k[2]); }

// Contact shade: darkens the places where surfaces crowd each other (streets, eaves, colonnades), read from the depth buffer.
class Shade extends Pass {
  constructor(cam) {
    super(); this.cam = cam; this.res = .5; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
    const vs = 'varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}', D = 'varying vec2 v; uniform sampler2D tD; uniform mat4 iP; uniform vec2 px; vec3 pos(vec2 u){ u=(floor(u/px)+.5)*px; vec4 p=iP*vec4(vec3(u,texture2D(tD,u).r)*2.-1.,1.); return p.xyz/p.w; }\n';
    this.u = { tD: { value: null }, tC: { value: null }, tA: { value: null }, iP: { value: cam.projectionMatrixInverse }, uP: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() }, pa: { value: new THREE.Vector2() }, uFog: U.uFog };
    this.a = new FullScreenQuad(new THREE.ShaderMaterial({ defines: { N: 14 }, uniforms: this.u, vertexShader: vs, fragmentShader: D + `uniform vec2 uP;
      void main(){ if(texture2D(tD,v).r>=1.){ gl_FragColor=vec4(1.,-6e4,0.,1.); return; } vec3 p=pos(v),l=p-pos(v-vec2(px.x,0.)),r=pos(v+vec2(px.x,0.))-p,d=p-pos(v-vec2(0.,px.y)),u=pos(v+vec2(0.,px.y))-p; vec3 n=cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(u.z)?d:u); n/=max(length(n),1e-12);
        float z=-p.z,R=clamp(z*.04,.7,17.),s=min(R*uP.x*.5/z,.14),j=fract(dot(floor(gl_FragCoord.xy),vec2(.7548776662,.5698402910)))*6.2832,o=0.;
        for(int i=0;i<N;i++){ float k=(float(i)+.5)/float(N),t=float(i)*2.39996+j; vec2 e=v+vec2(cos(t)*uP.y,sin(t))*s*k; if(e.x<0.||e.y<0.||e.x>1.||e.y>1.) continue; vec3 q=pos(e)-p; float L=length(q)+1e-4; o+=clamp(dot(q,n)/L-.14,0.,1.)*max(0.,1.-L*L/(R*R)); }
        gl_FragColor=vec4(clamp(1.-2.5*o/float(N),0.,1.),p.z,0.,1.); }` }));
    this.b = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: vs, fragmentShader: D + `uniform sampler2D tC,tA; uniform vec2 pa; uniform float uFog;
      void main(){ vec4 c=texture2D(tC,v); float z=pos(v).z,s=0.,w=0.; if(texture2D(tD,v).r<1.){ for(int i=-2;i<=2;i++) for(int j=-2;j<=2;j++){ vec2 a=texture2D(tA,v+vec2(float(i),float(j))*pa).rg; float k=exp(-abs(a.g-z)/(.02*-z+.05)*2.)*(1.-.12*float(i*i+j*j)*.5)+1e-5; s+=a.r*k; w+=k; } float o=mix(1.,s/w,exp(z*uFog*3.)); c.rgb*=mix(vec3(o),vec3(1.),(1.-o)*vec3(.2,.1,.06)); } gl_FragColor=c; }` }));
  }
  setSize(w, h) { this.W = w; this.H = h; this.rt.setSize(Math.ceil(w * this.res), Math.ceil(h * this.res)); this.u.px.value.set(1 / w, 1 / h); this.u.pa.value.set(1 / this.rt.width, 1 / this.rt.height); }
  render(r, write, read) { const u = this.u; u.tD.value = read.depthTexture; u.tC.value = read.texture; u.tA.value = this.rt.texture; u.uP.value.set(this.cam.projectionMatrix.elements[5], this.H / this.W); r.setRenderTarget(this.rt); this.a.render(r); r.setRenderTarget(this.renderToScreen ? null : write); this.b.render(r); }
}

export class Engine {
  constructor(canvas, low) {
    this.low = low; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(42, 1, 1, 30000); U.tNoise.value = noiseTexture();
    const s = this.sun = new THREE.DirectionalLight('#fff', 1); s.castShadow = true; s.shadow.mapSize.setScalar(low ? 2048 : 4096); s.shadow.bias = -.0004; s.shadow.normalBias = .35; s.shadow.radius = 1.6; s.shadow.camera.near = 1; this.scene.add(s, s.target);
    this.hemi = new THREE.HemisphereLight('#fff', '#a8906c', .3); this.scene.add(this.hemi);
    this.sky = sky(); this.scene.add(this.sky); this.envScene = new THREE.Scene(); const e = sky(); e.material.uniforms.uEnv = { value: 1 }; this.envScene.add(e); this.pm = new THREE.PMREMGenerator(r);
    this.fs = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.fsS = new THREE.Scene(); this.fsS.add(this.fs); this.fsC = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scale = 1; this.maxPR = Math.min(devicePixelRatio || 1, low ? 1.5 : 2); this.hour = -1; this.shK = '';
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: low ? 2 : 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }); this.comp = new EffectComposer(r, rt); this.comp.addPass(new RenderPass(this.scene, this.cam)); this.shade = new Shade(this.cam); this.shade.enabled = !low; this.comp.addPass(this.shade); this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .2, .7, 1.1); this.comp.addPass(this.bloom); this.final = new ShaderPass(FINAL); this.final.uniforms.uTime = U.uTime; this.final.uniforms.uNight = U.uNight; this.comp.addPass(this.final);
  }
  size(w, h) { this.w = w; this.h = h; const pr = this.maxPR * this.scale; this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.comp.setPixelRatio(pr); this.comp.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); return pr * h; }
  pass(frag, uni, target) { const m = new THREE.ShaderMaterial({ uniforms: uni, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;\n' + frag }); this.fs.material = m; this.r.setRenderTarget(target); this.r.render(this.fsS, this.fsC); this.r.setRenderTarget(null); return m; }
  bake(hide) { // look straight down once: height map -> ambient occlusion and sun-shadow maps
    const n = 2048, o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }; const top = 500, c = new THREE.OrthographicCamera(-SIZE / 2, SIZE / 2, SIZE / 2, -SIZE / 2, 1, 520); c.up.set(0, 0, -1); c.position.set(X0 + SIZE / 2, top, Z0 + SIZE / 2); c.lookAt(X0 + SIZE / 2, 0, Z0 + SIZE / 2); c.updateMatrixWorld();
    const d = new THREE.WebGLRenderTarget(n, n, { depthTexture: new THREE.DepthTexture(n, n, THREE.UnsignedIntType) }); for (const h of hide) h.visible = false; this.sky.visible = false; this.scene.overrideMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); this.r.setRenderTarget(d); this.r.render(this.scene, c); this.r.setRenderTarget(null); this.scene.overrideMaterial = null; for (const h of hide) h.visible = true; this.sky.visible = true;
    const a = new THREE.WebGLRenderTarget(n, n, o), b = this.ao = new THREE.WebGLRenderTarget(n, n, o); this.sunRT = new THREE.WebGLRenderTarget(this.low ? 1024 : 2048, this.low ? 1024 : 2048, o); const H = `float H(vec2 q){return 499.-texture2D(t,vec2(q.x,1.-q.y)).r*519.;} `;
    this.pass(`uniform sampler2D t; ${H} void main(){ float s=0.,w=0.,l=0.,k=0.; for(int i=-6;i<=6;i++){float x=float(i),g=exp(-x*x/14.); s+=H(v+vec2(x/${n}.,0.))*g; w+=g; float G=exp(-x*x/16.); l+=H(v+vec2(x*3.4/${n}.,0.))*G; k+=G;} gl_FragColor=vec4(H(v),s/w,l/k,1.); }`, { t: { value: d.depthTexture } }, a);
    this.pass(`uniform sampler2D t; void main(){ float s=0.,w=0.,l=0.,k=0.; for(int i=-6;i<=6;i++){float x=float(i),g=exp(-x*x/14.); s+=texture2D(t,v+vec2(0.,x/${n}.)).g*g; w+=g; float G=exp(-x*x/16.); l+=texture2D(t,v+vec2(0.,x*3.4/${n}.)).b*G; k+=G;} gl_FragColor=vec4(s/w,l/k,texture2D(t,v).r,1.); }`, { t: { value: a.texture } }, b); a.dispose(); d.dispose();
    U.tAO.value = b.texture; U.tSun.value = this.sunRT.texture; U.uBaked.value = 1; this.hour = -1;
  }
  setHour(t) {
    if (Math.abs(t - this.hour) < 1e-4) return; const big = Math.abs(t - (this.envH ?? -9)) > .12; this.hour = t; const s = sunAt(t), el = s.el; let i = 0; while (i < KEYS.length - 2 && el > KEYS[i + 1][0]) i++; const A = KEYS[i], B = KEYS[i + 1], k = clamp((el - A[0]) / (B[0] - A[0])), mix = q => [0, 1, 2].map(j => lerp(A[q][j], B[q][j], k));
    const night = U.uNight.value = 1 - smooth(-5, 5, el), moon = smooth(-3, -8, el), sc = mix(4); U.uZen.value.setRGB(...mix(1)); U.uHor.value.setRGB(...mix(2)); U.uGlow.value.setRGB(...mix(3)); this.exp = lerp(A[5], B[5], k); const amb = lerp(A[6], B[6], k);
    const dir = el > -3.2 ? s.v.clone() : new THREE.Vector3(.5, .62, .36).normalize(); if (el > -3.2 && dir.y < .035) { dir.y = .035; dir.normalize(); } this.dir = dir; U.uSun.value.copy(dir);
    if (el > -3.2) { const f = smooth(-3.2, 1, el); U.uSunCol.value.setRGB(...sc.map(v => v * f)); } else U.uSunCol.value.setRGB(.13 * moon, .19 * moon, .32 * moon);
    this.sun.color.copy(U.uSunCol.value); this.sun.intensity = 1.25; this.hemi.color.setRGB(...mix(1).map((v, j) => v * .6 + mix(2)[j] * .5)); this.hemi.intensity = .8 * amb + night * .4; this.final.uniforms.uExp.value = this.exp; this.bloom.strength = lerp(.13, .55, night); this.bloom.threshold = lerp(1.25, .7, night); U.uFog.value = lerp(.0001, .00015, smooth(35, 4, el));
    if (big || this.envH == null) { this.envH = t; const o = this.env; this.env = this.pm.fromScene(this.envScene, 0, .1, 10); this.scene.environment = this.env.texture; this.scene.environmentIntensity = .8; o?.dispose(); }
    if (this.ao) this.pass(`uniform sampler2D t; uniform vec3 d; void main(){ vec2 e=normalize(d.xz)/${SIZE}.; float tn=d.y/length(d.xz),S=-50.; for(int i=0;i<60;i++){ float f=float(i),r=4.+f*3.+f*f*.19; vec2 q=v+e*r; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) break; S=max(S,texture2D(t,q).b-r*tn); } gl_FragColor=vec4(S,0.,0.,1.); }`, { t: { value: this.ao.texture }, d: { value: dir } }, this.sunRT);
    this.shK = '';
  }
  shadows(focus, dist, force) { // one crisp shadow map that follows what you look at
    const R = clamp(dist * .95, 60, 900), q = Math.pow(1.35, Math.ceil(Math.log(R) / Math.log(1.35))), st = q * .22, fx = Math.round(focus.x / st) * st, fz = Math.round(focus.z / st) * st, key = [q.toFixed(1), fx, fz, this.hour.toFixed(3)].join(); if (key === this.shK && !force) return false; const now = performance.now(); if (now - (this.shT || 0) < 90 && !force) return false; this.shT = now; this.shK = key;
    const s = this.sun, c = s.shadow.camera; s.target.position.set(fx, 25, fz); s.position.copy(this.dir).multiplyScalar(1500).add(s.target.position); c.left = c.bottom = -q; c.right = c.top = q; c.far = 3200; c.updateProjectionMatrix(); s.target.updateMatrixWorld(); s.updateMatrixWorld(); s.shadow.normalBias = clamp(q / 600, .05, .9); s.shadow.bias = -.00015 - q * 2.5e-7; this.r.shadowMap.needsUpdate = true;
    const X = new THREE.Vector3(0, 1, 0).cross(this.dir).normalize(), Y = this.dir.clone().cross(X).normalize(); U.uShC.value.copy(s.target.position); U.uShX.value.copy(X); U.uShY.value.copy(Y); U.uShR.value = q; return true;
  }
  frame(dt) { this.r.info.reset(); this.comp.render(dt); }
}
