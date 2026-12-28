// Sky: scattering atmosphere and raymarched clouds, drawn in slices into a dome texture and cross-faded,
// plus the sun light, the two shadow maps and the environment light made from the same dome.
import * as THREE from 'three';
import { shared } from './chunks.js';
import { Quad } from './quad.js';

const atmos = /* glsl */`
const float PI=3.14159265; const float RE=6371e3, RA=6431e3;
const vec3 BR=vec3(5.802e-6,13.558e-6,33.1e-6); const vec3 BO=vec3(.65e-6,1.881e-6,.085e-6);
uniform float uMie; uniform vec3 uSunDir;
float shell(vec3 o,vec3 d,float R){ float b=dot(o,d),c=dot(o,o)-R*R; return -b+sqrt(max(0.,b*b-c)); }
vec3 dens(float h){ return vec3(exp(-h/8000.),exp(-h/1300.),max(0.,1.-abs(h-25000.)/15000.)); }
vec3 ext(vec3 od){ return exp(-(BR*od.x+vec3(4.44e-6*uMie)*od.y+BO*od.z)); }
vec3 sunOD(vec3 p,vec3 l){ float t=shell(p,l,RA)/6.; vec3 od=vec3(0.); for(int i=0;i<6;i++){ od+=dens(max(0.,length(p+l*t*(float(i)+.5))-RE)); } return od*t; }
vec3 sky(vec3 d,vec3 l,float bright,out vec3 trans){
  vec3 o=vec3(0.,RE+60.,0.); float T=shell(o,d,RA); const int N=16; vec3 od=vec3(0.),sr=vec3(0.),sm=vec3(0.); float prev=0.;
  for(int i=0;i<N;i++){ float f=(float(i)+1.)/float(N); float t=T*f*f, dt=t-prev; vec3 p=o+d*(prev+dt*.5); prev=t; float h=length(p)-RE; vec3 dn=dens(h);
    od+=dn*dt; vec3 a=ext(od+sunOD(p,l)); vec3 ms=ext(od)*.028*(.35+.65*smoothstep(-.12,.35,l.y)); sr+=(a+ms*4.*PI*.6)*dn.x*dt; sm+=(a+ms*2.)*dn.y*dt; }
  float mu=dot(d,l),g=.76; float pr=3./(16.*PI)*(1.+mu*mu); float pm=3./(8.*PI)*((1.-g*g)*(1.+mu*mu))/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));
  trans=ext(od); return bright*(sr*BR*pr+sm*4.*1e-6*uMie*pm); }`;

const domeMap = /* glsl */`
vec2 domeUv(vec3 d){ return vec2(atan(d.z,d.x)*.15915494+.5, sqrt(asin(clamp(d.y,0.,1.))*.63661977)); }
vec3 domeDir(vec2 uv){ float e=uv.y*uv.y*1.5707963, a=(uv.x-.5)*6.2831853; return vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a)); }`;
export const glslDome = /* glsl */`uniform sampler2D uDomeA,uDomeB; uniform float uDomeT;
${domeMap}
vec4 dome(vec3 d,float lod){ vec2 u=domeUv(d); return mix(textureLod(uDomeA,u,lod),textureLod(uDomeB,u,lod),uDomeT); }`;

export class Sky {
  constructor(G, noise3d) {
    this.G = G; const r = this.renderer = G.renderer;
    const q = G.quality, W = q === 'low' ? 1024 : 2048, H = q === 'low' ? 256 : 512;
    this.slices = q === 'low' ? 32 : 48;
    const mk = () => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false });
    this.rt = [mk(), mk(), mk()]; this.a = 0; this.b = 1; this.w = 2; this.slice = 0; this.blend = 1; this.H = H; this.W = W;
    const tex = new THREE.Data3DTexture(noise3d, 64, 64, 64); tex.format = THREE.RGFormat; tex.type = THREE.UnsignedByteType; tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true;
    this.noise = tex;
    this.quad = new Quad(new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
      defines: { STEPS: q === 'high' ? 56 : q === 'medium' ? 40 : 26 },
      uniforms: { tN: { value: tex }, uSunDir: { value: new THREE.Vector3() }, uMie: { value: 1 }, uCover: { value: .4 }, uDark: { value: 0 }, uOff: { value: new THREE.Vector3() }, uBright: { value: 20 }, uCirrus: { value: .5 } },
      vertexShader: 'in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: /* glsl */`precision highp float; precision highp sampler3D; in vec2 vUv; out vec4 o;
uniform sampler3D tN; uniform float uCover,uDark,uBright,uCirrus; uniform vec3 uOff;
${atmos}${domeMap}
float remap(float v,float a,float b){ return clamp((v-a)/(b-a),0.,1.); }
const float Y0=1100., Y1=2700.;
float sm(vec3 u){ vec3 p=u*64.+.5; vec3 i=floor(p),f=p-i; f=f*f*f*(f*(f*6.-15.)+10.); return texture(tN,(i+f-.5)/64.).r; }
float cloud(vec3 p,float lod,bool fine){ float h=(p.y-Y0)/(Y1-Y0); if(h<0.||h>1.) return 0.; vec3 q=p+uOff;
  float cov=sm(vec3(q.xz/26000.,.37)); float c2=sm(vec3(q.zx/9000.+.3,.71)); float cv=clamp(uCover*1.25-.16+(cov-.52)*1.7+(c2-.5)*.6,0.,1.);
  float prof=smoothstep(0.,.10,h)*(1.-smoothstep(.25+.6*cv,.5+.6*cv,h));
  float n=texture(tN,q/4300.).r*.72+texture(tN,q/1500.+.17).r*.28; float d=remap(n*prof,1.-cv*.80,1.); if(d<=0.) return 0.;
  if(fine){ float e=texture(tN,q/560.+vec3(0.,uOff.x*1e-5,0.)).g*.65+texture(tN,q/190.).g*.35; d=remap(d,(1.-e)*.34*(1.-.5*uDark),1.); }
  return d; }
float hg(float mu,float g){ return (1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*mu,1.5)); }
void main(){ vec3 d=domeDir(vUv); vec3 tr; vec3 l=normalize(uSunDir); vec3 bg=sky(d,l,uBright,tr);
  vec3 o0=vec3(0.,RE,0.); vec3 sunT; { vec3 od=sunOD(o0+vec3(0.,1500.,0.),l); sunT=ext(od); }
  vec3 sunC=sunT*uBright*.92; vec3 t1; vec3 amb=(sky(normalize(vec3(.2,1.,.1)),l,uBright,t1)*1.25+vec3(.012,.013,.016)*uBright*.6*smoothstep(-.05,.3,l.y)+sunC*.018)*mix(1.,.55,uDark);
  // overcast light greys the whole sky
  float over=smoothstep(.62,1.,uCover);
  // cirrus
  float ci=0.; if(d.y>.02){ vec2 c=d.xz/(d.y+.12)*1.3+uOff.xz*2e-5; float n1=texture(tN,vec3(c.x*.16,c.y*.5,.2)).r*.6+texture(tN,vec3(c.x*.5,c.y*1.3,.6)).r*.3+texture(tN,vec3(c*2.1,.9)).g*.14; ci=smoothstep(.50,.86,n1)*uCirrus*smoothstep(.02,.25,d.y); }
  float mu=dot(d,l); vec3 col=bg+ (sunC*(.11+.5*hg(mu,.6))+amb*.35-bg*.35)*ci; float T=1.-ci*.25;
  if(d.y>.012){ float t0=shell(o0,d,RE+Y0),t2=shell(o0,d,RE+Y1); float dist=t2-t0; dist=min(dist,9000.); float st=dist/float(STEPS); float j=.3+.4*fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
    float t=t0+st*j; vec3 L=vec3(0.); float Tc=1.; float avg=0.,wsum=0.;
    for(int i=0;i<STEPS;i++){ vec3 p=d*t; p.y=length(o0+d*t)-RE; float den=cloud(p,0.,true);
      if(den>0.){ float sg=den*.017*(1.+uDark*.7); float od=0.; float ls=70.; vec3 q=p; for(int k=0;k<5;k++){ q+=l*ls; od+=cloud(q,0.,k<2)*ls; ls*=1.7; } od*=.017;
        float h=(p.y-Y0)/(Y1-Y0); float beer=max(exp(-od),.42*exp(-od*.22)); float ph=mix(hg(mu,-.18),hg(mu,.72),.42)*.9+.065; vec3 S=sunC*beer*ph*2.5*(1.-.6*uDark)+amb*(.16+.55*h)*mix(1.,.8,over);
        float a=1.-exp(-sg*st); L+=Tc*S*a; avg+=t*a*Tc; wsum+=a*Tc; Tc*=1.-a; if(Tc<.012) break; }
      t+=st; }
    avg=wsum>0.?avg/wsum:t0; float aer=1.-exp(-avg/mix(42000.,15000.,over)); vec3 hz=bg; L=mix(L,hz*(1.-Tc),aer); float fade=smoothstep(.012,.07,d.y); Tc=mix(1.,Tc,fade); L*=fade; col=col*Tc+L; T*=Tc; }
  vec3 gr=vec3(dot(amb,vec3(.33)))*vec3(.92,.98,1.06); col=mix(col,gr*(.62+.5*d.y),over*(.35+.55*exp(-d.y*9.)));
  o=vec4(max(col,0.),T*step(-.02,l.y)); }`,
    }));
    this.u = this.quad.material.uniforms;

    this.dome = { uDomeA: { value: null }, uDomeB: { value: null }, uDomeT: { value: 1 } };
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: true,
      uniforms: { ...this.dome, uSun: shared.uSun, uSunCol: { value: new THREE.Color() }, uGround: { value: new THREE.Color() }, uDisc: { value: 1 } },
      vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `${glslDome}
varying vec3 vD; uniform vec3 uSun,uSunCol,uGround; uniform float uDisc;
void main(){ vec3 d=normalize(vD); vec4 c=dome(vec3(d.x,max(d.y,.0015),d.z),0.); float mu=dot(d,uSun);
  vec3 col=c.rgb; float disc=smoothstep(.99992,.999965,mu)*uDisc; col+=uSunCol*c.a*(disc*260.+uDisc*(pow(max(mu,0.),1800.)*5.+pow(max(mu,0.),220.)*.35));
  if(d.y<0.) col=mix(col,uGround,smoothstep(0.,-.06,d.y)*(1.-uDisc)+smoothstep(0.,-.2,d.y)*uDisc);
  gl_FragColor=vec4(col,1.); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.name = 'sky'; this.mesh.raycast = () => {};
    G.scene.add(this.mesh);

    // sun and shadows
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true;
    this.far = new THREE.DirectionalLight(0x000000, 1); this.far.castShadow = true;
    const S = this.sun.shadow, F = this.far.shadow; const sz = q === 'high' ? 3072 : q === 'medium' ? 2048 : 1024;
    S.mapSize.set(sz, sz); F.mapSize.set(q === 'low' ? 1024 : 2048, q === 'low' ? 1024 : 2048);
    this.nearR = q === 'high' ? 34 : q === 'medium' ? 28 : 22;
    Object.assign(S.camera, { left: -this.nearR, right: this.nearR, top: this.nearR, bottom: -this.nearR, near: 10, far: 420 });
    Object.assign(F.camera, { left: -205, right: 205, top: 205, bottom: -205, near: 10, far: 820 });
    S.radius = 1.7; F.radius = 1.6; S.bias = -.00016; F.bias = -.0009; S.normalBias = .035; F.normalBias = .35;
    F.autoUpdate = false; F.needsUpdate = true; F.camera.layers.set(1);
    G.scene.add(this.sun, this.sun.target, this.far, this.far.target);

    this.cube = new THREE.WebGLCubeRenderTarget(q === 'low' ? 64 : 128, { type: THREE.HalfFloatType });
    this.cubeCam = new THREE.CubeCamera(.1, 10, this.cube); this.envScene = new THREE.Scene();
    this.envMesh = new THREE.Mesh(this.mesh.geometry, this.mesh.material.clone()); Object.assign(this.envMesh.material.uniforms, { ...this.dome, uDisc: { value: 0 }, uGround: { value: new THREE.Color() }, uSun: shared.uSun }); this.envMesh.frustumCulled = false;
    this.envScene.add(this.envMesh); this.pmrem = new THREE.PMREMGenerator(r); this.envRT = null;
    this.cloudOff = new THREE.Vector3(); this.lastFar = new THREE.Vector3(); this.envAge = 0;
    this._sd = new THREE.Vector3(); this.cloudShade = 0;
  }

  // Sun path for a spring day in the northern hemisphere: up at 05:35, down at 19:50.
  sunDir(min, out = this._sd) {
    const t = (min / 60 - 5.58) / (19.83 - 5.58), a = Math.PI * t, lat = .92; // a: 0 east horizon, PI west horizon
    out.set(Math.cos(a), Math.sin(a) * Math.sin(lat), Math.sin(a) * Math.cos(lat) + .18 * Math.cos(a) * Math.cos(a) * -1);
    return out.normalize();
  }

  sunColour(dir, mie) { // transmittance to the ground, same numbers as the shader
    const RE = 6371e3, RA = 6431e3; const y = Math.max(dir.y, -.02), b = RE * y, T = -b + Math.sqrt(b * b - RE * RE + RA * RA), n = 40; let r = 0, m = 0, o = 0;
    for (let i = 0; i < n; i++) { const t = T * (i + .5) / n, h = Math.sqrt(RE * RE + t * t + 2 * RE * t * y) - RE; r += Math.exp(-h / 8000); m += Math.exp(-h / 1300); o += Math.max(0, 1 - Math.abs(h - 25000) / 15000); }
    const s = T / n; r *= s; m *= s; o *= s;
    return [[5.802e-6, .65e-6], [13.558e-6, 1.881e-6], [33.1e-6, .085e-6]].map(([a, c]) => Math.exp(-(a * r + 4.44e-6 * mie * m + c * o)));
  }

  _latch() { const w = this.G.weather.state; const u = this.u; u.uSunDir.value.copy(shared.uSun.value); u.uMie.value = w.haze; u.uCover.value = w.cloud; u.uDark.value = w.dark; u.uOff.value.copy(this.cloudOff); u.uCirrus.value = w.cirrus; }

  _render(from, to) {
    const r = this.renderer, t = this.rt[this.w], old = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false;
    const y0 = Math.round(this.H * from / this.slices), y1 = Math.round(this.H * to / this.slices);
    t.scissorTest = true; t.scissor.set(0, y0, this.W, y1 - y0); t.texture.generateMipmaps = to >= this.slices;
    r.setRenderTarget(t); this.quad.render(r); r.setRenderTarget(old); r.autoClear = ac;
  }
  _swap() { const o = this.a; this.a = this.b; this.b = this.w; this.w = o; this.dome.uDomeA.value = this.rt[this.a].texture; this.dome.uDomeB.value = this.rt[this.b].texture; this.blend = 0; this.slice = 0; }

  // Redraw the whole sky at once. Used at start and when the clock or weather jumps.
  refresh() { for (let i = 0; i < 2; i++) { this._latch(); this._render(0, this.slices); this._swap(); } this.blend = this.dome.uDomeT.value = 1; this.updateEnv(); this.far.shadow.needsUpdate = true; this.lastFar.copy(shared.uSun.value); this.slice = 0; }

  updateEnv() {
    const g = this.envMesh.material.uniforms.uGround.value, s = this.sunRGB, y = Math.max(0, shared.uSun.value.y), k = this.G.weather.state.sun;
    g.setRGB(.16 * (s[0] * y * k * 5 + .55), .15 * (s[1] * y * k * 5 + .6), .10 * (s[2] * y * k * 5 + .7)).multiplyScalar(.30 + .5 * y);
    const vis = this.renderer.shadowMap.autoUpdate; this.renderer.shadowMap.autoUpdate = false;
    this.cubeCam.update(this.renderer, this.envScene); this.envRT = this.pmrem.fromCubemap(this.cube.texture, this.envRT); this.renderer.shadowMap.autoUpdate = vis;
    this.G.scene.environment = this.envRT.texture; this.G.scene.environmentIntensity = 1.45; this.envAge = 0;
  }

  update(dt) {
    const G = this.G, w = G.weather.state, sd = this.sunDir(G.time.minutes, shared.uSun.value);
    this.cloudOff.x -= w.windX * (60 + 220 * w.wind) * dt; this.cloudOff.z -= w.windZ * (60 + 220 * w.wind) * dt; this.cloudOff.y -= 3 * dt;
    const c = this.sunRGB = this.sunColour(sd, w.haze), k = w.sun * Math.min(1, Math.max(0, (sd.y + .01) / .06));
    shared.uSunCol.value.setRGB(c[0] * k, c[1] * k, c[2] * k);
    this.sun.color.setRGB(c[0], c[1], c[2]); this.sun.intensity = 6.4 * k; this.sun.visible = true;
    this.mesh.material.uniforms.uSunCol.value.copy(shared.uSunCol.value).multiplyScalar(w.disc);
    // smuggled per-frame values, see chunks.js
    const sh = .011; this.far.color.setRGB(((this.cloudOff.x * sh * .35) % 289 + 289) % 289, ((this.cloudOff.z * sh * .35) % 289 + 289) % 289, w.shade); this.far.shadow.intensity = shared.uWet.value;
    // near shadow map follows the view focus, snapped to texels
    const f = this.focus || G.player?.position || new THREE.Vector3(), L = this.sun, R = this.nearR, tx = 2 * R / L.shadow.mapSize.x;
    if (!this._m) { this._m = new THREE.Matrix4(); this._i = new THREE.Matrix4(); this._v = new THREE.Vector3(); this._z = new THREE.Vector3(); this._up = new THREE.Vector3(0, 1, 0); }
    const dir = this._z.copy(sd); if (dir.y < .04) { dir.y = .04; dir.normalize(); }
    this._m.lookAt(dir, new THREE.Vector3(0, 0, 0), this._up); this._i.copy(this._m).invert();
    const v = this._v.copy(f).applyMatrix4(this._i); v.x = Math.round(v.x / tx) * tx; v.y = Math.round(v.y / tx) * tx; v.applyMatrix4(this._m);
    L.target.position.copy(v); L.position.copy(v).addScaledVector(dir, 210); L.target.updateMatrixWorld(); L.updateMatrixWorld();
    this.far.target.position.set(0, 4, 0); 
    if (dir.angleTo(this.lastFar) > .018 && !this.freezeFar) { this.lastFar.copy(dir); this.far.position.copy(this.far.target.position).addScaledVector(dir, 420); this.far.target.updateMatrixWorld(); this.far.updateMatrixWorld(); this.far.shadow.needsUpdate = true; }
    this.mesh.position.copy(G.camera.position);
    // amortised dome
    if (!this.started) { this.started = true; this.far.position.copy(this.far.target.position).addScaledVector(dir, 420); this.lastFar.set(0, 0, 0); this.refresh(); return; }
    this.blend = Math.min(1, this.blend + 1 / this.slices); this.dome.uDomeT.value = this.blend;
    if (this.slice === 0) this._latch();
    if (this.slice < this.slices) { this._render(this.slice, this.slice + 1); this.slice++; }
    else if (this.blend >= 1) { this._swap(); this.dome.uDomeT.value = 0; if (++this.envAge > 3) this.updateEnv(); }
  }
}
