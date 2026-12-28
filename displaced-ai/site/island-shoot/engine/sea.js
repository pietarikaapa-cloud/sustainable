// The sea: a camera-centred grid with travelling waves, sky reflection, depth colour and shoreline foam.
// Water depth comes from the island height map, so no extra depth pass is needed.
import * as THREE from 'three';
import { shared, glslNoise } from './chunks.js';
import { glslDome } from './sky.js';

const WAVES = [[.86, .50, 31, .30], [.62, .78, 19, .20], [.98, -.18, 12.5, .12], [.30, .95, 7.4, .065], [.77, -.63, 4.6, .035]]; // dir, length m, amplitude at full sea

export class Sea {
  constructor(G, T, normalImg) {
    this.G = G; this.T = T; const q = G.quality, seg = q === 'low' ? 72 : q === 'medium' ? 112 : 144, ring = q === 'low' ? 60 : q === 'medium' ? 96 : 128;
    const P = [0, 0, 0], I = []; for (let r = 1; r <= ring; r++) { const f = r / ring, R = .6 * r + 3600 * Math.pow(f, 5.2); for (let a = 0; a < seg; a++) { const t = (a + (r & 1) * .5) / seg * 6.28318; P.push(Math.cos(t) * R, 0, Math.sin(t) * R); } }
    for (let a = 0; a < seg; a++) I.push(0, 1 + (a + 1) % seg, 1 + a);
    for (let r = 1; r < ring; r++) for (let a = 0; a < seg; a++) { const o = 1 + (r - 1) * seg, n = o + seg, b = (a + 1) % seg; if (r & 1) I.push(o + a, o + b, n + a, o + b, n + b, n + a); else I.push(o + a, n + b, n + a, o + a, o + b, n + b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
    const nt = new THREE.Texture(normalImg); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.anisotropy = G.level.aniso; nt.needsUpdate = true;
    const w = WAVES.map(([x, z, L, A]) => { const l = Math.hypot(x, z), k = 6.28318 / L; return `W(${(x / l * k).toFixed(5)},${(z / l * k).toFixed(5)},${Math.sqrt(9.81 * k).toFixed(4)},${A.toFixed(3)})`; }).join(' ');
    this.u = { ...G.sky.dome, tN: { value: nt }, tH: { value: T.heightTex }, tMB: { value: T.maskB }, uTime: shared.uTime, uSea: { value: .4 }, uSun: shared.uSun, uSunCol: shared.uSunCol, uWind: shared.uWind, uAmb: { value: new THREE.Color() }, uRain: { value: 0 }, uBoat: { value: new THREE.Vector4(0, 0, 0, 0) }, uBoatD: { value: new THREE.Vector2(1, 0) }, tFar: { value: null }, uFarM: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 } };
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: true, uniforms: this.u, defines: { HQ: q === 'low' ? 0 : 1 },
      vertexShader: /* glsl */`varying vec3 vW; varying vec3 vN; varying float vD; varying float vCr; uniform sampler2D tH; uniform float uTime,uSea; 
float bed(vec2 p){ vec2 q=clamp(p+256.,0.,511.); return textureLod(tH,(floor(q)+.5)/513.,0.).r; }
void main(){ vec3 p=(modelMatrix*vec4(position,1.)).xyz; float cd=length(p.xz-cameraPosition.xz); float d=(abs(p.x)<256.&&abs(p.z)<256.)?max(0.,-bed(p.xz)):13.; float sh=smoothstep(.15,5.5,d); float amp=uSea*1.55*sh; float cr=0.; vec3 n=vec3(0.,1.,0.); vec3 o=vec3(0.); vec2 b=p.xz;
#define W(kx,kz,w,A) { float a=A*amp; float ph=dot(b,vec2(kx,kz))-uTime*w; float s=sin(ph),c=cos(ph); float kl=length(vec2(kx,kz)); o.y+=a*s; o.xz+=vec2(kx,kz)/kl*a*c*.75; n.xz-=vec2(kx,kz)*a*c; cr+=a*s; }
  ${w}
  float ff=exp(-cd*.0035); p+=o*ff; n=vec3(n.x*ff,1.,n.z*ff); vCr=cr/max(.001,uSea*.72); vN=normalize(n); vW=p; vD=d; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: /* glsl */`varying vec3 vW; varying vec3 vN; varying float vD; varying float vCr; uniform sampler2D tN,tH,tMB; uniform float uTime,uSea,uRain,uShadowOn; uniform vec3 uSun,uSunCol,uAmb; uniform vec4 uWind,uBoat; uniform vec2 uBoatD; uniform mat4 uFarM;
${glslDome}${glslNoise}
float bedL(vec2 p){ vec2 q=clamp(p+256.,0.,511.); ivec2 i=ivec2(floor(q)); vec2 f=fract(q); return mix(mix(texelFetch(tH,i,0).r,texelFetch(tH,i+ivec2(1,0),0).r,f.x),mix(texelFetch(tH,i+ivec2(0,1),0).r,texelFetch(tH,i+ivec2(1,1),0).r,f.x),f.y); }
vec3 nm(vec2 u){ return texture2D(tN,u).rgb*2.-1.; }
void main(){ vec3 V=cameraPosition-vW; float dist=length(V); V/=dist; bool inside=abs(vW.x)<255.&&abs(vW.z)<255.; float bed=inside?bedL(vW.xz):-13.; float d=vW.y-bed; if(d<-.02) discard; d=max(d,0.);
  vec2 p=vW.xz; vec2 wd=uWind.xy; float t=uTime; float far=smoothstep(40.,600.,dist);
  vec3 n1=nm(p/7.3+wd*t*.045+vec2(.0,t*.008)),n2=nm(p.yx/3.1+vec2(-t*.05,t*.034)),n3=nm(p/31.+wd*t*.02),n4=nm(p/97.-wd*t*.006);
  float calm=mix(.55,1.,smoothstep(.0,2.5,d)); vec2 s=(n1.xy*.55+n2.xy*.38*(1.-far)+n3.xy*.75+n4.xy*.7*far)*(.18+.36*uSea)*calm;
  vec2 bw=vec2(0.); float wake=0.; if(uBoat.w>.01){ vec2 q=p-uBoat.xy; float al=-dot(q,uBoatD),ac=dot(q,vec2(-uBoatD.y,uBoatD.x)); if(al>-3.&&al<60.){ float wv=.9+al*.24; float e=abs(abs(ac)-wv); wake=(smoothstep(1.+al*.03,0.,e)*.9+smoothstep(1.1,.0,abs(ac))*.8)*smoothstep(60.,4.,al)*smoothstep(-3.,1.,al)*uBoat.w; bw=vec2(-uBoatD.y,uBoatD.x)*sign(ac)*sin(e*4.)*wake*.25; } }
  vec3 N=normalize(vec3(vN.x+s.x+bw.x,vN.y,vN.z+s.y+bw.y)); if(uRain>.02&&dist<40.){ N.xz+=(vec2(vnoise(p*9.+t*7.),vnoise(p*9.7-t*6.))-.5)*.16*uRain; N=normalize(N); }
  float nv=dot(N,V); nv=.5*(nv+sqrt(nv*nv+.03)); float F=.02+.98*pow(1.-nv,5.); F=min(F,mix(.74,.60,far));
  vec3 R=reflect(-V,N); R.y=abs(R.y)*.94+.06; vec3 sky=dome(normalize(R),1.2+2.4*far+1.2*uSea).rgb;
  float sh=1.; 
  // sun glint: wide lobe that sharpens near the camera
  vec3 H=normalize(V+uSun); float a=mix(.05,.14,far)+.05*uSea; float nh=max(dot(N,H),0.); float a2=a*a; float D=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.)); vec3 spec=uSunCol*min(D,90.)*(.02+.98*pow(1.-max(dot(V,H),0.),5.))*.95*max(uSun.y+.08,0.)/(4.*max(nv,.12))*4.;
  // body colour: sun and sky scattered back out, greener in the shallows and through wave crests
  vec3 li=uSunCol*max(uSun.y,0.)*1.15+uAmb; float dd=d/max(.22,nv*.8+.2); vec3 deep=vec3(.006,.045,.068),mid=vec3(.020,.155,.165); vec3 body=mix(mid,deep,1.-exp(-d*.22))*li; 
  float thin=pow(max(0.,dot(-V.xz,normalize(uSun.xz+1e-4))),3.)*smoothstep(.2,1.,vCr)*uSea; body+=vec3(.03,.22,.17)*uSunCol*thin*.7*smoothstep(1.,4.,d);
  float al=mix(1.-exp(-d*.42),1.,smoothstep(2.2,5.,d));
  // shoreline: water runs up and back, leaving a lace edge
  float fn=fbm2(p*1.3+vec2(t*.05,0.)),fn2=vnoise(p*5.+t*.2),lace=pow(1.-abs(vnoise(p*2.3+t*.12)*2.-1.),3.)*.6+pow(1.-abs(vnoise(p*5.1-t*.1)*2.-1.),3.)*.5;
  float shore=inside?(texture2D(tMB,p/512.+.5).b-.5)*80.:-40.; float ph=shore*.52+t*(.55+.25*uSea)+fbm2(p*.06)*5.; float band=pow(max(0.,sin(ph)),9.)*smoothstep(-26.,-3.,shore)*smoothstep(2.6,.5,d); 
  float edge=smoothstep(.34+.2*uSea,.0,d-.05*fn); float foam=edge*(.35+.8*lace)+band*(.25+.95*lace)*(.45+.65*uSea);
  float caps=smoothstep(.62,1.05,vCr+fn*.35)*smoothstep(.45,1.,uSea)*smoothstep(.35,.62,fn)*lace*1.6*smoothstep(3.,7.,d); foam+=caps*(1.-far*.5);
#if HQ > 0
  float str=smoothstep(.80,.95,vnoise(vec2(dot(p,wd)*.02,dot(p,vec2(-wd.y,wd.x))*.35)+fn))*smoothstep(.55,1.,uSea)*.25; foam+=str*(.4+lace);
#endif
  foam+=wake*(.35+.9*lace); foam=clamp(foam,0.,1.);
  vec3 col=mix(body*al,sky,F)+spec; float A=max(max(al,F),clamp(dot(spec,vec3(.4)),0.,1.)); vec3 fc=li*vec3(.62,.66,.68); col=mix(col/max(A,.001),fc,foam*.92); A=max(A,foam*.95); A*=smoothstep(0.,.035,d);
  gl_FragColor=vec4(col,A); }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; this.mesh.raycast = () => {}; this.mesh.userData.noTop = true; this.mesh.name = 'sea'; G.scene.add(this.mesh);
    // sea floor beyond the terrain tiles
  }
  // Wave height for boats and buoys: the same sum as the shader.
  heightAt(x, z) { const t = shared.uTime.value, d = Math.max(0, -this.T.heightAt(x, z)), s = Math.min(1, Math.max(0, (d - .15) / 5.35)), amp = this.u.uSea.value * 1.55 * s * s * (3 - 2 * s); let y = 0; for (const [a, b, L, A] of WAVES) { const l = Math.hypot(a, b), k = 6.28318 / L; y += A * amp * Math.sin((a / l * x + b / l * z) * k - t * Math.sqrt(9.81 * k)); } return y; }
  update() {
    const c = this.G.camera.position, w = this.G.weather.state, s = this.G.sky.sunRGB; this.mesh.position.set(Math.round(c.x / 2) * 2, 0, Math.round(c.z / 2) * 2); this.u.uSea.value = w.sea; this.u.uRain.value = w.rain;
    const y = Math.max(0, shared.uSun.value.y); this.u.uAmb.value.setRGB(.34, .46, .60).multiplyScalar((.25 + 1.0 * y) * (1 - .35 * w.dark));
  }
}
