// Terrain: heights, chunked mesh with levels of detail, the blended ground material and the grass.
// The mesh is north-up in map space: x east, z south. One metre grid, 512 m square.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shared, glslNoise, glslMacro, glslWind } from './chunks.js';

const S = 512, N = 513, HS = 256, CH = 32; // chunk edge in metres

export class Terrain {
  constructor(G, data) {
    this.G = G; const { world, height } = data; this.w = world; const H = this.H = new Float32Array(N * N), k = (world.hi - world.lo) / 65535;
    for (let i = 0; i < H.length; i++) H[i] = world.lo + height[i] * k;
    this.group = new THREE.Group(); this.group.name = 'terrain'; this.chunks = [];
    this.heightTex = new THREE.DataTexture(H, N, N, THREE.RedFormat, THREE.FloatType); this.heightTex.needsUpdate = true;
    this._textures(data); this._mesh(); G.scene.add(this.group);
  }

  heightAt(x, z) {
    let u = x + HS, v = z + HS; if (u < 0) u = 0; if (v < 0) v = 0; if (u > S - .001) u = S - .001; if (v > S - .001) v = S - .001;
    const i = u | 0, j = v | 0; u -= i; v -= j; const H = this.H, a = j * N + i;
    return u + v < 1 ? H[a] + (H[a + 1] - H[a]) * u + (H[a + N] - H[a]) * v : H[a + N + 1] + (H[a + N] - H[a + N + 1]) * (1 - u) + (H[a + 1] - H[a + N + 1]) * (1 - v);
  }
  normalAt(x, z, out = new THREE.Vector3(), e = .7) { return out.set(this.heightAt(x - e, z) - this.heightAt(x + e, z), 2 * e, this.heightAt(x, z - e) - this.heightAt(x, z + e)).normalize(); }
  mask(which, x, z) { const m = this.maskPx, i = Math.min(1023, Math.max(0, ((x + HS) * 2) | 0)), j = Math.min(1023, Math.max(0, ((z + HS) * 2) | 0)); return m[which][(j * 1024 + i) * 4 + ({ grass: 0, path: 1, rock: 2, sky: 0, scrub: 1, shore: 2 }[this._c])] / 255; }
  grassAt(x, z) { this._c = 'grass'; return this.mask('A', x, z); }
  pathAt(x, z) { this._c = 'path'; return this.mask('A', x, z); }
  rockAt(x, z) { this._c = 'rock'; return this.mask('A', x, z); }
  scrubAt(x, z) { this._c = 'scrub'; return this.mask('B', x, z); }
  // Used for footsteps, dust and driving.
  surfaceAt(x, z) { const h = this.heightAt(x, z); if (h < -.05) return 'water'; if (this.pathAt(x, z) > .5) return 'path'; if (this.rockAt(x, z) > .5) return 'rock'; if (this.grassAt(x, z) > .5) return 'grass'; return h < .75 ? 'wetsand' : 'sand'; }

  _textures(d) {
    const G = this.G, sz = G.pipeline ? G.pipeline.level.tex : G.level.tex, r = G.renderer, aniso = Math.min(r.capabilities.getMaxAnisotropy(), G.level.aniso);
    const pixels = imgs => { const c = document.createElement('canvas'); c.width = c.height = sz; const x = c.getContext('2d', { willReadFrequently: true }); const out = new Uint8Array(sz * sz * 4 * imgs.length);
      imgs.forEach((im, i) => { x.drawImage(im, 0, 0, sz, sz); out.set(x.getImageData(0, 0, sz, sz).data, i * sz * sz * 4); }); return out; };
    // the pixels are dropped after upload and made again only if the graphics context is lost
    const drop = t => { t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; t.needsUpdate = true; };
    const arr = (imgs, srgb) => { const t = new THREE.DataArrayTexture(pixels(imgs), sz, sz, imgs.length); t.format = THREE.RGBAFormat; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; drop(t); return t; };
    this.restore = () => { for (const [t, im] of [[this.albedo, d.ground.a], [this.nrm, d.ground.n]]) { t.image.data = pixels(im); drop(t); } };
    this.albedo = arr(d.ground.a, true); this.nrm = arr(d.ground.n, false);
    const mask = im => { const t = new THREE.Texture(im); t.flipY = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; };
    this.maskA = mask(d.maskA); this.maskB = mask(d.maskB); const px = im => { const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return x.getImageData(0, 0, 1024, 1024).data; };
    this.maskPx = { A: px(d.maskA), B: px(d.maskB) };
  }

  _material() {
    const q = this.G.quality; const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }); m.defines = { NO_WET: '', DETAIL: q === 'low' ? 0 : 1 };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { tAl: { value: this.albedo }, tNr: { value: this.nrm }, tMA: { value: this.maskA }, tMB: { value: this.maskB }, uWet: shared.uWet, uTime: shared.uTime, tTop: shared.tTop || (shared.tTop = { value: null }), uRain: this.uRain = { value: 0 }, uSea: this.uSea = { value: .4 } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz; vWN=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
precision highp sampler2DArray; varying vec3 vW; varying vec3 vWN; uniform sampler2DArray tAl,tNr; uniform sampler2D tMA,tMB,tTop; uniform float uWet,uTime,uRain,uSea;
${glslNoise}${glslMacro}
vec3 gN; float gRough; float gAO; float gWater;
// each layer: scale (m), tint, roughness, normal strength, height contrast
void layer(float id,float w,vec2 uv,float sc,vec3 tint,float ro,float ns,float bias,inout vec3 c,inout vec3 n,inout float rr,inout float hs,inout float ws,float far){
  if(w<.004) return; vec2 u=uv/sc; vec3 a=texture(tAl,vec3(u,id)).rgb; vec3 t=texture(tNr,vec3(u,id)).rgb;
#if DETAIL > 0
  vec2 u2=mat2(.8,.6,-.6,.8)*uv/(sc*3.7)+.37; float fk=mix(.28,.72,far); vec3 a2=texture(tAl,vec3(u2,id)).rgb,t2=texture(tNr,vec3(u2,id)).rgb; a=mix(a,a2,fk); t=mix(t,t2,fk*.6);
#endif
  float h=t.b*.55+bias; float k=w*pow(max(h+w,.02),7.); c+=a*tint*k; n+=vec3((t.rg*2.-1.)*ns,1.)*k; rr+=ro*k; hs+=t.b*k; ws+=k; }
vec2 tideLine(vec2 p){ float s=sin(uTime*.42+vnoise(p*.05)*5.)*.5+.5; return vec2(.10+(.10+.16*uSea)*s*s,.34+.16*uSea); }
vec3 ripple(vec2 p,float t){ vec2 i=floor(p),f=fract(p)-.5; float r=h21(i); float tt=fract(t*(.8+.5*r)+r*7.); vec2 o=(vec2(h21(i+3.),h21(i+9.))-.5)*.45; float d=length(f-o); float a=sin((d-tt*.45)*52.)*smoothstep(.07,0.,abs(d-tt*.45))*(1.-tt); return vec3(normalize(f-o+1e-4)*a,0.); }`)
      .replace('#include <map_fragment>', /* glsl */`
{ vec2 p=vW.xz; vec3 ma=texture2D(tMA,p/512.+.5).rgb; vec3 mb=texture2D(tMB,p/512.+.5).rgb; float dist=length(vViewPosition); float far=smoothstep(18.,90.,dist);
  float n1=vnoise(p*1.9),n2=fbm2(p*.11),n3=vnoise(p*.55+4.); vec3 gn=normalize(vWN); float slope=1.-gn.y;
  float edge=(n1-.5)*.5+(n3-.5)*.4; float grass=smoothstep(.18,.82,ma.r+edge*(.6*ma.r*(1.-ma.r)*4.)); float path=smoothstep(.25,.75,ma.g+edge*.8*(ma.g*(1.-ma.g)*4.)); float rock=smoothstep(.3,.72,ma.b+edge*.7+slope*.35-.1);
  vec2 tl=tideLine(p); float wetS=1.-smoothstep(tl.y-.22,tl.y+.16,vW.y+(n3-.5)*.22);
  float wRock=rock; float wPath=path*(1.-wRock); float wGr=grass*(1.-wRock)*(1.-wPath); float wS=(1.-wRock)*(1.-wPath)*(1.-wGr); float wWet=wS*wetS; wS-=wWet; float beach=clamp(max(smoothstep(4.6,3.2,vW.y+(n3-.5)*1.2),1.-smoothstep(37.,41.,distance(p,vec2(105.,60.))+(n1-.5)*4.)),0.,1.); float wE=wS*(1.-beach); wS-=wE; float dry=smoothstep(.30,.80,n2+(n1-.5)*.12);
  vec3 c=vec3(0.),n=vec3(0.); float rr=0.,hs=0.,ws=1e-5; vec2 rp=p; vec2 cp=abs(gn.x)>abs(gn.z)?vec2(p.y,vW.y):vec2(p.x,vW.y); 
  vec3 gt=grassTint(p)*2.05;
  layer(0.,wWet,p,3.1,vec3(1.5,1.42,1.30),.52,.9,.0,c,n,rr,hs,ws,far);
  layer(1.,wS,p,2.6,vec3(2.20,2.18,2.20),.93,1.1,.05,c,n,rr,hs,ws,far);
  layer(2.,wGr*(1.-dry*.75),p,2.4,gt*.92,.95,1.1,.05,c,n,rr,hs,ws,far);
  layer(3.,wGr*dry*.75,p,3.4,gt*1.22,.95,1.,.0,c,n,rr,hs,ws,far);
  float pv=smoothstep(.38,.66,fbm2(p*.19+7.)); float pg=vnoise(p*.41+13.);
  layer(4.,wPath*(1.-.62*pv)+wE*.4,p,2.3,vec3(1.20,1.72,2.60),.92,1.25,.1,c,n,rr,hs,ws,far);
  layer(1.,wPath*.62*pv,p,2.2,vec3(1.86,1.88,1.98),.93,1.15,.05,c,n,rr,hs,ws,far);
  layer(7.,wPath*.30*pg+wGr*.10*n1+wE*.8,p,2.8,vec3(1.34,1.30,1.12),.93,1.2,.08,c,n,rr,hs,ws,far);
  vec3 rockC=mix(vec3(1.18,1.26,1.32),vec3(.72,.80,.90),smoothstep(10.5,6.5,vW.y+(n3-.5)*2.)*smoothstep(.18,.4,slope));
  if(slope>.22) layer(5.,wRock,cp,5.6,rockC,.86,2.1,.2,c,n,rr,hs,ws,far); else layer(5.,wRock,p,5.6,rockC,.86,1.9,.2,c,n,rr,hs,ws,far);
  layer(6.,wWet*.55*smoothstep(.52,.72,n2+n1*.12)+wS*.35*smoothstep(.6,.8,n2)*smoothstep(3.,1.,vW.y),p,1.9,vec3(1.12),.7,1.3,.1,c,n,rr,hs,ws,far);
  c/=ws; n/=ws; hs/=ws; rr/=ws; c*=.86+.28*n2; 
  // tyre and foot wear down the middle of the paths
  c*=1.-.16*path*smoothstep(.5,.85,vnoise(p*.31+20.)); c*=1.+.22*wGr*(fbm2(p*.045+11.)-.5)*2.;
  float sandy=wS+wWet; float rip=sin(dot(p,vec2(.93,.37))*7.+fbm2(p*.5)*9.)*smoothstep(.45,.7,fbm2(p*.07+3.))*wS*(1.-far); n.xy+=vec2(.93,.37)*rip*.20;
  gAO=mix(.42,1.,mb.r)*mix(.80,1.,hs); gWater=0.;
  // wet: rain and swash
  float cover=step(vW.y+.6,textureLod(tTop,p/512.+.5,0.).r); float wetR=uWet*(1.-cover*.92); float swash=1.-smoothstep(tl.x-.05,tl.x+.10,vW.y); float damp=max(max(wetS*.75*(wWet+wS+.4*wRock),swash),wetR);
  c*=mix(vec3(1.),vec3(.50,.50,.52),damp*(1.-.25*wRock)); rr=mix(rr,mix(.42,.24,swash),damp*.85);
  if(uWet>.01){ float pn=fbm2(p*.33+31.); float pud=smoothstep(.64-.12*uWet,.72-.12*uWet,pn+wPath*.07-mix(hs,.5,smoothstep(8.,24.,dist))*.10)*smoothstep(.035,.006,slope)*uWet*(1.-cover)*(1.-wGr*.75); gWater=pud; c*=mix(1.,.62,pud); rr=mix(rr,mix(.05,.22,smoothstep(10.,60.,dist)),pud); n.xy*=1.-.97*pud; if(uRain>.02&&dist<26.){ vec3 rp1=ripple(p*2.6,uTime)+ripple(p*3.7+5.,uTime*1.13); n.xy+=rp1.xy*.55*(1.-smoothstep(9.,24.,dist))*pud*uRain; } }
  gN=n; gRough=rr;
  // light lost under water, so the sea only has to add reflection and scatter
  if(vW.y<0.){ float d=-vW.y; c*=exp(-d*vec3(.95,.24,.20))*.95; gRough=.8; n.xy*=.6; 
    float ca=pow(1.-abs(vnoise(p*1.7+uTime*.55)-vnoise(p*1.9-uTime*.47+8.)),9.)*exp(-d*.7)*smoothstep(0.,.4,d); c*=1.+ca*1.7; }
  diffuseColor.rgb=c; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
      .replace('#include <normal_fragment_maps>', `{ vec3 wn=normalize(vWN); vec3 t=normalize(cross(wn,vec3(0.,0.,1.))),b=cross(wn,t); vec3 g=normalize(gN); wn=normalize(t*g.x+b*g.y+wn*g.z); normal=normalize((viewMatrix*vec4(wn,0.)).xyz); }`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=gAO; reflectedLight.indirectSpecular*=gAO*gAO*(1.-.0*gWater);`);
    };
    return m;
  }

  _mesh() {
    const mat = this.material = this._material(), K = S / CH; const step = [1, 2, 4, 8]; this.lodDist = [44, 92, 170];
    const idx = step.map(st => { const n = CH / st, I = [], v = (i, j) => j * (n + 1) + i; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1); I.push(a, c, b, b, c, d); }
      const base = (n + 1) * (n + 1); const sk = (k, g0, g1, flip) => { const a = base + k * (n + 1); for (let q = 0; q < n; q++) { const p0 = g0(q), p1 = g0(q + 1), s0 = a + q, s1 = a + q + 1; flip ? I.push(p0, p1, s0, p1, s1, s0) : I.push(p0, s0, p1, p1, s0, s1); } };
      sk(0, q => v(q, 0), 0, true); sk(1, q => v(q, n), 0, false); sk(2, q => v(0, q), 0, false); sk(3, q => v(n, q), 0, true); return new THREE.BufferAttribute(new Uint16Array(I), 1); });
    const nv = new THREE.Vector3();
    for (let cz = 0; cz < K; cz++) for (let cx = 0; cx < K; cx++) {
      const x0 = cx * CH - HS, z0 = cz * CH - HS; let top = -99; for (let j = 0; j <= CH; j += 2) for (let i = 0; i <= CH; i += 2) top = Math.max(top, this.H[(cz * CH + j) * N + cx * CH + i]);
      const c = { x: x0 + CH / 2, z: z0 + CH / 2, m: [], top }; const deep = top < -9.5; const from = top < -1 ? 2 : 0; if (deep) continue;
      for (let L = from; L < 4; L++) { const st = step[L], n = CH / st, P = [], Q = []; const put = (x, z, dy) => { P.push(x, this.heightAt(x, z) + dy, z); this.normalAt(x, z, nv, Math.max(.8, st * .5)); Q.push(nv.x, nv.y, nv.z); };
        for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) put(x0 + i * st, z0 + j * st, 0); const sk = -st * .5 - .1; for (let q = 0; q <= n; q++) put(x0 + q * st, z0, sk); for (let q = 0; q <= n; q++) put(x0 + q * st, z0 + CH, sk); for (let q = 0; q <= n; q++) put(x0, z0 + q * st, sk); for (let q = 0; q <= n; q++) put(x0 + CH, z0 + q * st, sk);
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setIndex(idx[L]); g.computeBoundingSphere(); g.boundingBox = null;
        const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = L < 2 && top > 1; m.matrixAutoUpdate = false; m.visible = false; m.raycast = () => {}; c.m[L] = m; this.group.add(m); }
      c.cx = cx; c.cz = cz;
      this.chunks.push(c);
    }
    // Distant ground is drawn in larger blocks to save draw calls: 2 by 2 at level 2 and 4 by 4 at level 3.
    // One coarse copy of each 4 by 4 block casts into the island-wide shadow map and the rain height map.
    const join = (cs, geo, layer) => { const l = cs.map(geo).filter(Boolean); if (!l.length) return null; const m = new THREE.Mesh(mergeGeometries(l), mat); m.geometry.computeBoundingSphere(); m.matrixAutoUpdate = false; m.raycast = () => {}; if (layer) { m.layers.set(1); m.castShadow = true; } else { m.receiveShadow = true; m.visible = false; } this.group.add(m); return m; };
    const by = n => { const M = new Map(); for (const c of this.chunks) { const k = (c.cx / n | 0) + ',' + (c.cz / n | 0); let g = M.get(k); if (!g) M.set(k, g = { x: ((c.cx / n | 0) + .5) * n * CH - HS, z: ((c.cz / n | 0) + .5) * n * CH - HS, h: n * CH / 2, cs: [], on: false }); g.cs.push(c); } return [...M.values()]; };
    this.big = by(4); this.mid = by(2);
    for (const g of this.big) { g.m = join(g.cs, c => c.m[3].geometry); join(g.cs.filter(c => c.top > -2), c => (c.m[1] || c.m[2]).geometry, true); }
    for (const g of this.mid) { g.m = join(g.cs, c => c.m[2]?.geometry); g.big = this.big.find(b => b.cs.includes(g.cs[0])); for (const c of g.cs) c.g = g; }
    for (const c of this.chunks) { for (const L of [3]) { this.group.remove(c.m[L]); c.m[L].geometry.dispose(); c.m[L] = null; } }
  }
  update(cam) {
    if (this.uRain) { this.uRain.value = this.G.weather.state.rain; this.uSea.value = this.G.weather.state.sea; } const k = this.G.level.view;
const P = cam.position, near = g => Math.hypot(Math.max(0, Math.abs(P.x - g.x) - g.h), Math.max(0, Math.abs(P.z - g.z) - g.h)), D = this.lodDist;
    for (const g of this.big) g.m.visible = g.on = near(g) > D[2] * k;
    for (const g of this.mid) g.m.visible = g.on = !g.big.on && near(g) > D[1] * k;
    for (const c of this.chunks) { let L = -1; if (!c.g.on && !c.g.big.on) { L = Math.hypot(P.x - c.x, P.z - c.z) - CH * .7 < D[0] * k ? 0 : 1; while (!c.m[L]) L++; } if (L !== c.L) { if (c.L >= 0) c.m[c.L].visible = false; if (L >= 0) c.m[L].visible = true; c.L = L; } }
  }
}

// Grass: blade clumps placed on a grid round the camera. The CPU only decides which cells are in view and grassy.
export class Grass {
  constructor(G, T) {
    this.G = G; this.T = T; const den = G.level.grass; this.rings = [{ cell: .36, r0: 0, r1: 11 * (.7 + .3 * den), blades: Math.round(24 * den) + 7, seg: 3, w: .0065, h: .40 }, { cell: .85, r0: 10 * (.7 + .3 * den), r1: 46 * (.45 + .55 * den), blades: Math.round(24 * den) + 7, seg: 1, w: .013, h: .42 }];
    this.m = new THREE.Matrix4(); this.fr = new THREE.Frustum(); this.sp = new THREE.Sphere(); this.meshes = this.rings.map((r, i) => this._ring(r, i)); G.scene.add(...this.meshes); this.last = new THREE.Vector3(1e9, 0, 0); this.lastQ = new THREE.Quaternion(); this.trample = [];
  }
  _ring(R, k) {
    let s = 5 + k; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; const P = [], D = [], I = [], ext = R.cell * .62;
    for (let b = 0; b < R.blades; b++) { const x = (rnd() - .5) * 2 * ext, z = (rnd() - .5) * 2 * ext, a = rnd() * 6.283, bend = .25 + rnd() * .75, h = .55 + rnd() * .75, base = P.length / 3, ca = Math.cos(a), sa = Math.sin(a), nseg = R.seg;
      for (let i = 0; i <= nseg; i++) { const t = i / nseg, w = (i === nseg ? 0 : 1 - t * .45); if (i === nseg) { P.push(x, t * h, z); D.push(0, t, a, bend); } else { P.push(x - ca * w, t * h, z - sa * w, x + ca * w, t * h, z + sa * w); D.push(-1, t, a, bend, 1, t, a, bend); } }
      for (let i = 0; i < nseg; i++) { const o = base + i * 2; if (i === nseg - 1) I.push(o, o + 1, o + 2); else I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
    // blade centre in xz, half width sign and angle in D: P stores centre plus unit side vector, width applied in the shader
    const C = []; for (let i = 0; i < P.length; i += 3) { const j = i / 3 * 4, side = D[j], a = D[j + 2], t = D[j + 1], w = side ? 1 - t * .45 : 0; C.push(P[i] - side * Math.cos(a) * w, P[i + 1], P[i + 2] - side * Math.sin(a) * w); D[j] = side * w; }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(D, 4)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(C.length).fill(.577), 3)); g.setIndex(I);
    const max = Math.ceil((2 * R.r1 / R.cell) ** 2 * .82); const off = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); off.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aO', off); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
    const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .62, metalness: 0 }); mat.defines = { USE_LEAF_LIGHT: '' }; const T = this.T;
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { uTime: shared.uTime, uWind: shared.uWind, uPlayer: shared.uPlayer, tH: { value: T.heightTex }, tMB: { value: T.maskB }, tMA: { value: T.maskA }, uR: { value: new THREE.Vector4(R.r0, R.r1, R.w, R.h) } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', /* glsl */`#include <common>
attribute vec4 aB; attribute vec3 aO; uniform sampler2D tH,tMB,tMA; uniform vec4 uR; varying vec3 vCol; varying float vT;
${glslNoise}${glslMacro}${glslWind}
float hAt(vec2 p){ vec2 q=p+256.; ivec2 i=ivec2(floor(q)); vec2 f=q-vec2(i); float a=texelFetch(tH,i,0).r,b=texelFetch(tH,i+ivec2(1,0),0).r,c=texelFetch(tH,i+ivec2(0,1),0).r,d=texelFetch(tH,i+ivec2(1,1),0).r; return f.x+f.y<1.?a+(b-a)*f.x+(c-a)*f.y:d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y); }`)
        .replace('#include <beginnormal_vertex>', /* glsl */`
  vec2 cell=aO.xy; float r0=h21(cell*.37+3.1),r1=h21(cell*.71+8.7),r2=h21(cell*1.13+1.9); float an=r0*6.2831; mat2 rot=mat2(cos(an),sin(an),-sin(an),cos(an)); vec2 bc=rot*position.xz+cell+(vec2(r1,r2)-.5)*${(R.cell * .8).toFixed(3)};
  float dCam=distance(bc,cameraPosition.xz); vec3 ma=textureLod(tMA,bc/512.+.5,0.).rgb; float scrub=textureLod(tMB,bc/512.+.5,0.).g; float ang=aB.z+an; float rb=fract(aB.z*7.31+r1);
  float g=smoothstep(.32,.8,ma.r)*(1.-smoothstep(.12,.4,ma.g))*(1.-smoothstep(.35,.7,ma.b)); float patchN=fbm2(bc*.23); float hgt=uR.w*position.y*mix(.55,1.75,scrub*smoothstep(.25,.7,patchN))*(.65+.6*r2)*g; hgt*=smoothstep(uR.y,uR.y*.72,dCam)*(uR.x>0.?smoothstep(uR.x-2.,uR.x+1.,dCam):smoothstep(uR.y,uR.y-2.5,dCam)); hgt*=step(rb,.35+g*.75);
  float t=aB.y; vec2 side=vec2(cos(ang),sin(ang)),fw=vec2(-side.y,side.x); float lean=aB.w*(.35+.5*t)*t; float gy=hAt(bc);
  vec2 away=bc-uPlayer.xz; float dp=length(away); float push=smoothstep(.75,.1,dp)*step(abs(uPlayer.y-gy),1.)*t;
  vec3 wp=vec3(bc.x,gy,bc.y); vec3 wb=windBend(wp,hgt*1.5*t*t,r0*5.);
  float wdt=uR.z*(1.+.3*r1)*(1.+dCam*.045)*step(.004,hgt);
  vec3 tr=vec3(bc.x,gy-.02,bc.y); tr.xz+=side*aB.x*wdt+fw*lean*hgt*.95; tr.y+=hgt*(1.-.38*lean*lean); tr+=wb; tr.xz+=normalize(away+1e-4)*push*.28; tr.y-=push*hgt*.55;
  vec3 nn=normalize(vec3(fw.x*-.5+side.x*aB.x*.9,.95,fw.y*-.5+side.y*aB.x*.9)); vec3 objectNormal=nn;
  vec3 base=grassTint(bc); vT=t; vCol=base*mix(.34,1.28,t)*mix(.82,1.2,rb); vCol=mix(vCol,vCol*vec3(1.55,1.28,.72),smoothstep(.55,1.,t)*smoothstep(.45,.8,patchN+rb*.3)*.7);`)
        .replace('#include <begin_vertex>', 'vec3 transformed=tr;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol; varying float vT;').replace('#include <map_fragment>', 'diffuseColor.rgb=vCol*.92;')
        .replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;').replace('#include <aomap_fragment>', 'float gao=mix(.30,1.,vT); reflectedLight.indirectDiffuse*=gao; reflectedLight.indirectSpecular*=gao*.6; reflectedLight.directSpecular*=.6*vT;');
    };
    mat.customProgramCacheKey = () => 'grass' + k + R.r1; const me = new THREE.Mesh(g, mat); me.frustumCulled = false; me.receiveShadow = true; me.castShadow = false; me.raycast = () => {}; me.userData.noTop = true; me.name = 'grass' + k; return me;
  }
  update(cam) {
    if (this.last.distanceToSquared(cam.position) < .04 && Math.abs(this.lastQ.dot(cam.quaternion)) > .99999) return; this.last.copy(cam.position); this.lastQ.copy(cam.quaternion);
    this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.m); const T = this.T, sp = this.sp, A = T.maskPx.A;
    this.rings.forEach((R, k) => { const o = this.meshes[k].geometry.attributes.aO, a = o.array, c = R.cell, r = Math.ceil(R.r1 / c), cx = Math.round(cam.position.x / c), cz = Math.round(cam.position.z / c); let n = 0; const r12 = R.r1 * R.r1, r02 = Math.max(0, R.r0 - 2) ** 2;
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const x = (cx + i) * c, z = (cz + j) * c, dx = x - cam.position.x, dz = z - cam.position.z, d2 = dx * dx + dz * dz; if (d2 > r12 || d2 < r02) continue; const px = ((x + HS) * 2) | 0, pz = ((z + HS) * 2) | 0; if (px < 0 || pz < 0 || px > 1023 || pz > 1023) continue; const q = (pz * 1024 + px) * 4; if (A[q] < 90 || A[q + 1] > 110) continue;
        sp.center.set(x, T.H[((z + HS) | 0) * N + ((x + HS) | 0)] + .2, z); sp.radius = c * .9 + .35; if (!this.fr.intersectsSphere(sp)) continue; if (n * 3 >= a.length) break; a[n * 3] = x; a[n * 3 + 1] = z; a[n * 3 + 2] = 0; n++; }
      this.meshes[k].geometry.instanceCount = n; o.clearUpdateRanges(); o.addUpdateRange(0, n * 3); o.needsUpdate = true; this.meshes[k].visible = n > 0; });
  }
}
