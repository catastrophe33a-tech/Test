// Materials. Surface texture comes from small height functions in the shader, so no image files are used.
import * as THREE from 'three';
const NOISE = `
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

/** Adds bump detail from a GLSL body that returns a height for object-space p. */
function withHeight(material, body, strength, tint = '') {
  material.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj=position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vObj;${NOISE}\nfloat surfaceHeight(vec3 p){${body}}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{vec3 p=vObj;${tint}}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float h0=surfaceHeight(vObj); vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition);
        float hx=surfaceHeight(vObj+dFdx(vObj))-h0, hy=surfaceHeight(vObj+dFdy(vObj))-h0;
        vec3 r1=cross(dy,normal), r2=cross(normal,dx); float det=dot(dx,r1);
        vec3 g=sign(det)*(hx*r1+hy*r2)*float(${strength})*(1.-smoothstep(.012,.04,length(fwidth(vObj))));
        normal=normalize(abs(det)*normal-g); }`);
  };
  material.customProgramCacheKey = () => body + strength + tint;
  return material;
}

export function createMaterials() {
  const skin = withHeight(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.56, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ff9a73'), specularIntensity: 0.55 }),
    'return n3(p*70.)*.6+n3(p*150.)*.4;', '0.0014', 'diffuseColor.rgb*=.95+.1*n3(p*9.); float fr=smoothstep(.83,.9,n3(p*34.))*smoothstep(.35,.1,abs(p.y+.15)); diffuseColor.rgb*=1.-.12*fr;');
  const hair = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide, sheen: 0.5, sheenRoughness: 0.4, sheenColor: new THREE.Color('#4a382c'), specularIntensity: 0.5 });
  const knitBody = 'vec2 q=vec2(p.x*24.,p.y*30.); float cx=fract(q.x)-.5; float s=abs(cx); float v=fract(q.y-s*1.15); return (1.-pow(abs(v-.5)*2.,2.2))*smoothstep(0.,.1,s)*smoothstep(.5,.4,s);';
  const knit = withHeight(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.95, sheen: 0.6, sheenRoughness: 0.8, sheenColor: new THREE.Color('#9a948c') }), knitBody, '0.013', 'diffuseColor.rgb*=.5+.62*surfaceHeight(p);');
  const leather = withHeight(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.46, clearcoat: 0.22, clearcoatRoughness: 0.45, side: THREE.DoubleSide }),
    'float a=n3(p*32.),b=n3(p*15.+4.); return abs(a-.5)*1.1+abs(b-.5)*.9+n3(p*5.)*1.6;', '0.003');
  const gold = new THREE.MeshStandardMaterial({ color: '#d9ae62', metalness: 1, roughness: 0.2 });
  const zip = new THREE.MeshStandardMaterial({ color: '#a89f92', metalness: 1, roughness: 0.34 });
  const lens = new THREE.MeshPhysicalMaterial({ color: '#2a170d', roughness: 0.06, specularIntensity: 0.4, clearcoat: 0.3, clearcoatRoughness: 0.03, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
  const pad = new THREE.MeshPhysicalMaterial({ color: '#e8d6c0', roughness: 0.2, transparent: true, opacity: 0.55 });
  const thread = new THREE.MeshStandardMaterial({ color: '#8d857a', roughness: 0.8 });
  return { skin, hair, knit, leather, gold, zip, lens, pad, thread };
}
