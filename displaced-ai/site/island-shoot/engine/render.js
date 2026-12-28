// Renderer, HDR pipeline and quality levels.
// scene (MSAA, HDR, depth) -> half-res ambient occlusion -> bloom chain -> sun shafts -> composite (haze, tone map, grade) -> FXAA
import * as THREE from 'three';
import { Quad, quadVert } from './quad.js';
import { glslDome } from './sky.js';
import { shared } from './chunks.js';

export const LEVELS = {
  low:    { samples: 0, ao: 0, bloom: 1, shafts: 0, fxaa: 1, maxDpr: 1, minScale: .5, grass: .35, view: .7, tex: 512, maps: [512, 512, 256], aniso: 2, maxPixels: 1.0e6 },
  medium: { samples: 2, ao: 7, bloom: 1, shafts: 1, fxaa: 1, maxDpr: 1.25, minScale: .55, grass: .7, view: .9, tex: 1024, maps: [1024, 512, 512], aniso: 4, maxPixels: 1.7e6 },
  high:   { samples: 4, ao: 11, bloom: 1, shafts: 1, fxaa: 1, maxDpr: 1.5, minScale: .6, grass: 1, view: 1, tex: 1024, maps: [1024, 1024, 512], aniso: 8, maxPixels: 2.8e6 },
};

export function guessQuality(gl) {
  let name = ''; try { const e = gl.getExtension('WEBGL_debug_renderer_info'); name = (e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) + ''; } catch { /* hidden by the browser */ }
  const n = name.toLowerCase(), touch = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency || 4;
  if (/swiftshader|llvmpipe|software|basic render/.test(n)) return 'low';
  if (touch) return /apple/.test(n) && cores >= 6 ? 'medium' : 'low';
  if (/rtx|radeon rx|radeon pro|geforce gtx 1[06]|arc|apple m[2-9]|apple m\d+ (pro|max)/.test(n)) return 'high';
  if (/uhd|hd graphics|mali|adreno|vega 3|vega 6/.test(n)) return 'low';
  if (/apple|iris|radeon|geforce|nvidia/.test(n)) return 'medium';
  return cores >= 8 ? 'medium' : 'low';
}

const M = (frag, uniforms, defines) => new Quad(new THREE.ShaderMaterial({ vertexShader: quadVert, fragmentShader: frag, uniforms, defines: defines || {}, depthTest: false, depthWrite: false, toneMapped: false }));

export class Pipeline {
  constructor(G) {
    this.G = G; const L = this.level = LEVELS[G.quality]; this.on = { ao: !!L.ao, bloom: true, shafts: !!L.shafts, grade: true, fxaa: !!L.fxaa };
    this.scale = 1; this.size = new THREE.Vector2(2, 2); this.ms = []; this.exposure = 1; this.fade = 0; this.lens = 0;
    const r = G.renderer; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false;
    const depthPars = /* glsl */`uniform sampler2D tDepth; uniform vec2 uNF; uniform mat4 uIP; uniform vec2 uPx;
float linZ(float d){ float z=d*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)); }
vec3 vpos(vec2 uv,float lz){ return vec3((uv*2.-1.)*vec2(uIP[0][0],uIP[1][1])*lz,-lz); }`;
    this.common = { tDepth: { value: null }, uNF: { value: new THREE.Vector2() }, uIP: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() } };
    this.ao = M(/* glsl */`varying vec2 vUv; ${depthPars}
float Z(vec2 u){ return linZ(textureLod(tDepth,u,0.).r); }
void main(){ vec2 u0=(floor(gl_FragCoord.xy)*2.+.5)*uPx; float z=Z(u0); if(z>140.){ gl_FragColor=vec4(1.); return; } vec3 P=vpos(u0,z);
  vec2 e=uPx; float zl=Z(u0-vec2(e.x,0.)),zr=Z(u0+vec2(e.x,0.)),zd=Z(u0-vec2(0.,e.y)),zu=Z(u0+vec2(0.,e.y));
  vec3 dx=abs(zl-z)<abs(zr-z)?P-vpos(u0-vec2(e.x,0.),zl):vpos(u0+vec2(e.x,0.),zr)-P; vec3 dy=abs(zd-z)<abs(zu-z)?P-vpos(u0-vec2(0.,e.y),zd):vpos(u0+vec2(0.,e.y),zu)-P;
  vec3 N=normalize(cross(dx,dy)); float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float R=mix(.55,2.2,smoothstep(3.,60.,z)); float occ=0.; vec2 asp=vec2(uIP[1][1]/uIP[0][0],1.);
  for(int i=0;i<NS;i++){ float f=(float(i)+.5)/float(NS); float a=(float(i)*2.399963+n*6.2831); float rr=f*R; vec2 uv=u0+vec2(cos(a),sin(a))*asp*clamp(rr/(z*uIP[1][1]*2.),0.,.14);
    float sz=Z(uv); vec3 S=vpos(uv,sz)-P; float d2=dot(S,S),d=sqrt(d2); float c=max(0.,dot(S,N)/max(d,1e-4)-.09-.0012*z/max(d,.02)); occ+=c*smoothstep(R*1.7,R*.3,d); }
  float ao=1.-clamp(occ*2.6/float(NS),0.,1.); ao=mix(ao*ao*.35+ao*.65,1.,smoothstep(70.,140.,z)); gl_FragColor=vec4(ao,clamp(z/160.,0.,1.),0.,1.); }`, { ...this.common }, { NS: Math.max(4, L.ao) });
    this.aoBlur = M(/* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec2 uD; void main(){ vec2 c=texture2D(t,vUv).rg; float s=c.r,w=1.; for(int i=-3;i<=3;i++){ if(i==0) continue; vec2 q=texture2D(t,vUv+uD*float(i)).rg; float k=exp(-float(i*i)*.12)*max(0.,1.-abs(q.g-c.g)*160.*mix(6.,.35,smoothstep(0.,.25,c.g))); s+=q.r*k; w+=k; } gl_FragColor=vec4(s/w,c.g,0.,1.); }`, { t: { value: null }, uD: { value: new THREE.Vector2() } });
    this.down = M(/* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec2 p; uniform float first; vec3 S(vec2 o){ vec3 c=min(texture2D(t,vUv+o*p).rgb,vec3(60.)); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.75,2.4,l); c/=1.+max(c.r,max(c.g,c.b))*.10; } return c; }
void main(){ vec3 c=S(vec2(0.))*.125+(S(vec2(-1.,-1.))+S(vec2(1.,-1.))+S(vec2(-1.,1.))+S(vec2(1.,1.)))*.125+(S(vec2(-2.,0.))+S(vec2(2.,0.))+S(vec2(0.,-2.))+S(vec2(0.,2.)))*.0625+(S(vec2(-2.,-2.))+S(vec2(2.,-2.))+S(vec2(-2.,2.))+S(vec2(2.,2.)))*.03125; gl_FragColor=vec4(c,1.); }`, { t: { value: null }, p: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = M(/* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec2 p; void main(){ vec3 c=texture2D(t,vUv).rgb*4.; for(int i=-1;i<2;i+=2){ c+=(texture2D(t,vUv+vec2(float(i),0.)*p).rgb+texture2D(t,vUv+vec2(0.,float(i))*p).rgb)*2.; c+=texture2D(t,vUv+vec2(float(i),float(i))*p).rgb+texture2D(t,vUv+vec2(float(i),-float(i))*p).rgb; } gl_FragColor=vec4(c/16.,1.); }`, { t: { value: null }, p: { value: new THREE.Vector2() } });
    this.up.material.blending = THREE.CustomBlending; this.up.material.blendSrc = THREE.OneFactor; this.up.material.blendDst = THREE.OneFactor; this.up.material.transparent = true;
    this.shaft = M(/* glsl */`varying vec2 vUv; uniform sampler2D tDepth; uniform vec2 uS; uniform float uA; void main(){ vec2 d=(uS-vUv); float s=0.,w=1.,n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec2 p=vUv+d*n/20.; for(int i=0;i<20;i++){ float o=step(.99999,texture2D(tDepth,p).r); float g=exp(-dot((p-uS)*vec2(uA,1.),(p-uS)*vec2(uA,1.))*9.); s+=o*g*w; w*=.94; p+=d/20.; } gl_FragColor=vec4(vec3(s/20.),1.); }`, { tDepth: this.common.tDepth, uS: { value: new THREE.Vector2() }, uA: { value: 1 } });
    this.comp = M(/* glsl */`varying vec2 vUv; uniform sampler2D tC,tA,tB,tS,tLens; ${depthPars}
${glslDome}
uniform mat4 uCW; uniform vec3 uCam,uSun,uSunCol; uniform vec4 uOn; uniform float uShaft,uExp,uHaze,uFade,uVig,uSat,uCon,uWarm,uRain,uT,uUnder;
vec3 aces(vec3 v){ v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081; v=a/b; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
vec3 toS(vec3 c){ return mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); }
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){ vec2 uv=vUv; 
  float dz=texture2D(tDepth,uv).r; vec3 c=texture2D(tC,uv).rgb; float lz=linZ(dz); vec3 vp=vpos(uv,lz); vec3 wd=mat3(uCW)*vp; float dist=length(wd); vec3 rd=wd/dist;
  if(uOn.x>.5&&dz<1.){ float ao=texture2D(tA,uv).r; float lum=dot(c,vec3(.3,.6,.1)); c*=mix(ao,1.,smoothstep(1.2,5.,lum)*.5); }
  if(dz<1.){ float wy=uCam.y+wd.y; float hf=exp(-max(0.,uCam.y)*.012); float k=rd.y*.012; float od=dist*hf*(abs(k*dist)<.01?1.:(1.-exp(-k*dist))/(k*dist)); float f=1.-exp(-od*uHaze); 
    vec3 hz=dome(normalize(vec3(rd.x,.05+max(rd.y,0.)*.5,rd.z)),4.5).rgb; float mu=max(dot(rd,uSun),0.); hz+=uSunCol*pow(mu,9.)*.55; c=mix(c,hz,clamp(f,0.,1.)); }
  if(uUnder>.5){ float f=1.-exp(-dist*.16); c=mix(c*vec3(.35,.8,.85),vec3(.02,.16,.19)*(uSunCol*1.4+.25),f); }
  if(uOn.y>.5) c+=texture2D(tB,uv).rgb*.055;
  if(uOn.z>.5) c+=uSunCol*texture2D(tS,uv).r*uShaft;
  c*=uExp; c=aces(c*1.05);
  if(uOn.w>.5){ float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,uSat); c=mix(c,c*c*(3.-2.*c),uCon); c*=mix(vec3(1.),vec3(1.035,1.,.955),uWarm); c=mix(c,c*vec3(.97,1.,1.03),(1.-smoothstep(0.,.35,l))*.7); vec2 q=uv-.5; c*=1.-dot(q,q)*uVig; }
  c=toS(c); c+=(h(gl_FragCoord.xy+fract(uT)*91.)-.5)*(1.6/255.); c*=1.-uFade; gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114))); }`, {
      tC: { value: null }, tA: { value: null }, tB: { value: null }, tS: { value: null }, ...this.common, ...G.sky.dome, uCW: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uSun: shared.uSun, uSunCol: shared.uSunCol,
      uOn: { value: new THREE.Vector4() }, uShaft: { value: 0 }, uExp: { value: 1 }, uHaze: { value: .001 }, uFade: { value: 0 }, uVig: { value: .5 }, uSat: { value: 1.06 }, uCon: { value: .2 }, uWarm: { value: 0 }, uRain: { value: 0 }, uT: { value: 0 }, uUnder: { value: 0 },
    });
    this.fx = M(/* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec2 p; uniform float uSharp;
void main(){ vec4 m=texture2D(t,vUv); float n=texture2D(t,vUv+vec2(0.,p.y)).a,s=texture2D(t,vUv-vec2(0.,p.y)).a,e=texture2D(t,vUv+vec2(p.x,0.)).a,w=texture2D(t,vUv-vec2(p.x,0.)).a; float mx=max(m.a,max(max(n,s),max(e,w))),mn=min(m.a,min(min(n,s),min(e,w))),r=mx-mn;
  if(r<max(.045,mx*.13)){ vec3 b=(texture2D(t,vUv+vec2(0.,p.y)).rgb+texture2D(t,vUv-vec2(0.,p.y)).rgb+texture2D(t,vUv+vec2(p.x,0.)).rgb+texture2D(t,vUv-vec2(p.x,0.)).rgb)*.25; gl_FragColor=vec4(clamp(m.rgb+(m.rgb-b)*uSharp,0.,1.),1.); return; }
  float nw=texture2D(t,vUv+vec2(-p.x,p.y)).a,ne=texture2D(t,vUv+p).a,sw=texture2D(t,vUv-p).a,se=texture2D(t,vUv+vec2(p.x,-p.y)).a;
  float eh=abs(nw+sw-2.*w)+2.*abs(n+s-2.*m.a)+abs(ne+se-2.*e),ev=abs(nw+ne-2.*n)+2.*abs(w+e-2.*m.a)+abs(sw+se-2.*s); bool hz=eh>=ev; vec2 st=hz?vec2(0.,p.y):vec2(p.x,0.); float l1=hz?s:w,l2=hz?n:e; float g1=abs(l1-m.a),g2=abs(l2-m.a); if(g1>=g2) st=-st; float gs=.25*max(g1,g2); float la=.5*((g1>=g2?l1:l2)+m.a);
  vec2 q=vUv+st*.5,o=hz?vec2(p.x,0.):vec2(0.,p.y); vec2 a=q-o,b=q+o; float da=texture2D(t,a).a-la,db=texture2D(t,b).a-la; bool ra=abs(da)>=gs,rb=abs(db)>=gs; for(int i=0;i<8;i++){ float k=i<3?1.:2.2; if(!ra){ a-=o*k; da=texture2D(t,a).a-la; ra=abs(da)>=gs; } if(!rb){ b+=o*k; db=texture2D(t,b).a-la; rb=abs(db)>=gs; } if(ra&&rb) break; }
  float d1=hz?vUv.x-a.x:vUv.y-a.y,d2=hz?b.x-vUv.x:b.y-vUv.y; bool c1=d1<d2; float off=(((c1?da:db)<0.)!=(m.a-la<0.))?.5-min(d1,d2)/(d1+d2):0.; float sub=clamp(abs((2.*(n+s+e+w)+nw+ne+sw+se)/12.-m.a)/r,0.,1.); sub=sub*sub*(3.-2.*sub); off=max(off,sub*sub*.6); gl_FragColor=vec4(texture2D(t,vUv+st*off).rgb,1.); }`, { t: { value: null }, p: { value: new THREE.Vector2() }, uSharp: { value: .18 } });
    this.white = new THREE.DataTexture(new Uint8Array([255, 255, 0, 255]), 1, 1); this.white.needsUpdate = true;
  }

  setSize(w, h, dpr) {
    const L = this.level; this.css = [w, h]; let d = Math.min(dpr, L.maxDpr); d = Math.min(d, Math.sqrt(L.maxPixels / (w * h)));
    this.outW = Math.max(2, Math.round(w * d)); this.outH = Math.max(2, Math.round(h * d)); this.G.renderer.setPixelRatio(1); this.G.renderer.setSize(this.outW, this.outH, false); this._alloc();
  }
  _alloc() {
    const L = this.level, w = Math.max(2, Math.round(this.outW * this.scale)), h = Math.max(2, Math.round(this.outH * this.scale)); if (this.size.x === w && this.size.y === h) return; this.size.set(w, h);
    for (const k of ['rt', 'aoA', 'aoB', 'sh', 'ldr']) this[k]?.dispose(); this.blooms?.forEach(b => b.dispose());
    const dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); dt.minFilter = dt.magFilter = THREE.NearestFilter;
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: L.samples, depthTexture: dt });
    const half = (n, o) => new THREE.WebGLRenderTarget(Math.max(1, w >> n), Math.max(1, h >> n), { depthBuffer: false, ...o });
    this.aoA = half(1); this.aoB = half(1); this.sh = half(2); this.ldr = new THREE.WebGLRenderTarget(this.outW, this.outH, { depthBuffer: false });
    this.blooms = []; for (let i = 1; i < 7 && (h >> i) > 6; i++) this.blooms.push(half(i, { type: THREE.HalfFloatType }));
  }

  // Dynamic resolution: watch frame time, change the internal size in steps no more than every 2.5 s.
  adapt(dt) {
    if (!this.dynamic || dt <= 0 || dt > .25) return; this.ms.push(dt * 1000); if (this.ms.length < 90) return;
    const s = this.ms.slice().sort((a, b) => a - b), m = s[s.length >> 1]; this.ms.length = 0; const L = this.level; let k = this.scale;
    if (m > 21) k *= .86; else if (m < 14 && k < 1) k *= 1.1; k = Math.min(1, Math.max(L.minScale, k)); if (Math.abs(k - this.scale) > .03) { this.scale = k; this._alloc(); }
    this.slow = this.scale <= L.minScale + .01 && m > 34 ? (this.slow || 0) + 1 : 0;
  }

  draw(q, t) { this.G.renderer.setRenderTarget(t); q.render(this.G.renderer); }

  render(dt) {
    const G = this.G, r = G.renderer, cam = G.camera, C = this.common, on = this.on, w = G.weather.state; r.info.reset();
    if (!this.rt) return;
    cam.updateMatrixWorld(); r.setRenderTarget(this.rt); r.autoClear = true; r.render(G.scene, cam); this.sceneInfo = { calls: r.info.render.calls, triangles: r.info.render.triangles };
    r.autoClear = false; C.tDepth.value = this.rt.depthTexture; C.uNF.value.set(cam.near, cam.far); C.uIP.value.copy(cam.projectionMatrixInverse); C.uPx.value.set(1 / this.size.x, 1 / this.size.y);
    if (on.ao) { this.draw(this.ao, this.aoA); const b = this.aoBlur.material.uniforms; b.t.value = this.aoA.texture; b.uD.value.set(1 / this.aoA.width, 0); this.draw(this.aoBlur, this.aoB); b.t.value = this.aoB.texture; b.uD.value.set(0, 1 / this.aoA.height); this.draw(this.aoBlur, this.aoA); }
    if (on.bloom) {
      const B = this.blooms, d = this.down.material.uniforms, u = this.up.material.uniforms; let src = this.rt.texture, sw = this.size.x, sh = this.size.y;
      B.forEach((b, i) => { d.t.value = src; d.p.value.set(1 / sw, 1 / sh); d.first.value = i ? 0 : 1; this.draw(this.down, b); src = b.texture; sw = b.width; sh = b.height; });
      for (let i = B.length - 1; i > 0; i--) { u.t.value = B[i].texture; u.p.value.set(1 / B[i].width, 1 / B[i].height); this.draw(this.up, B[i - 1]); }
    }
    let shaft = 0; if (on.shafts) {
      const s = this._s || (this._s = new THREE.Vector3()); s.copy(shared.uSun.value).multiplyScalar(500).add(cam.position); const f = this._f || (this._f = new THREE.Vector3()); cam.getWorldDirection(f); const facing = f.dot(shared.uSun.value);
      if (facing > .25) { s.project(cam); const m = Math.max(Math.abs(s.x), Math.abs(s.y)); shaft = Math.max(0, 1 - Math.max(0, m - .8) / .9) * (1 - Math.min(1, shared.uSun.value.y * 1.5)) * w.disc * .85; if (shaft > .01) { this.shaft.material.uniforms.uS.value.set(s.x * .5 + .5, s.y * .5 + .5); this.shaft.material.uniforms.uA.value = cam.aspect; this.draw(this.shaft, this.sh); } }
    }
    const c = this.comp.material.uniforms; c.tC.value = this.rt.texture; c.tA.value = this.aoA.texture; c.tB.value = this.blooms[0]?.texture || null; c.tS.value = this.sh.texture; c.uCW.value.copy(cam.matrixWorld); c.uCam.value.copy(cam.position);
    c.uOn.value.set(on.ao ? 1 : 0, on.bloom ? 1 : 0, shaft > .01 ? 1 : 0, on.grade ? 1 : 0); c.uShaft.value = shaft; c.uHaze.value = w.fog; c.uFade.value = this.fade; c.uT.value = G.loop.time;
    const sy = shared.uSun.value.y, target = this.exposureFor(sy, w); this.exposure += (target - this.exposure) * (dt > 0 ? 1 - Math.exp(-dt * 1.2) : 1); c.uExp.value = this.exposure; c.uWarm.value = Math.max(0, 1 - sy * 2.6) * w.sun; c.uSat.value = 1.08 - .16 * w.dark; c.uUnder.value = cam.position.y < -.05 ? 1 : 0;
    const last = this.ldr; this.draw(this.comp, last);
    const x = this.fx.material.uniforms; x.t.value = last.texture; x.p.value.set(1 / this.outW, 1 / this.outH); x.uSharp.value = on.fxaa ? .16 + .5 * (1 - this.scale) : 0; this.draw(this.fx, null); r.setRenderTarget(null); r.autoClear = true;
    this.info = { calls: r.info.render.calls, triangles: r.info.render.triangles, textures: r.info.memory.textures, geometries: r.info.memory.geometries };
  }
  exposureFor(sy, w) { const day = Math.min(1, Math.max(0, sy / .5)); return (1.75 - 1.0 * Math.pow(day, .55)) * (1 + .6 * w.dark); }
}
