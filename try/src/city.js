// 立体的浮空城：形状在 castle.bin，表面从正面图和五张关键镜头的画上取色，云海铺在城脚。
import {axes, lens, pose} from './voyage.js'

export const shots = ['top','mid','up','under','below']
// 五张画的镜头停在航线的哪里
const stops = [.15,.49,.75,.845,1]
const scale = 27000, near = .02, far = 60, level = -.24

const cityVertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 p; layout(location=1) in vec4 seenA; layout(location=2) in vec4 seenB;
uniform mat4 lens; uniform mat4 eye[5]; uniform vec3 tone[20];
out vec3 at[5]; out vec3 face, base, model; out vec4 wa; out vec2 wb;
void main() {
  vec3 v = p / ${scale}.; model = v;
  for (int i = 0; i < 5; i++) { vec4 e = eye[i] * vec4(v, 1); at[i] = vec3(e.x * .5 + e.w * .5, e.w * .5 - e.y * .5, e.w); }
  float z = 2.4 - v.z; face = vec3(632. * z + 1259. * v.x, 666. * z - 1259. * v.y, 1254. * z);
  wa = seenA; wb = seenB.xy; base = tone[int(seenB.w * 255. + .5)] * seenB.z * 1.99;
  gl_Position = lens * vec4(v, 1);
}`
const cityShader = `#version 300 es
precision highp float;
uniform sampler2D front, view0, view1, view2, view3, view4, noise; uniform float gain[6], plain, foot, mist, glow, t; uniform vec3 air, cloud;
in vec3 at[5]; in vec3 face, base, model; in vec4 wa; in vec2 wb; out vec4 o;
void main() {
  vec4 f = texture(front, face.xy / face.z); float g0 = wa.x * wa.x * gain[0] * smoothstep(.55, .95, f.a), g1 = wa.y * wa.y * gain[1], g2 = wa.z * wa.z * gain[2], g3 = wa.w * wa.w * gain[3], g4 = wb.x * wb.x * gain[4], g5 = wb.y * wb.y * gain[5];
  vec3 c = f.rgb / max(f.a, .01) * g0 + texture(view0, at[0].xy / at[0].z, -.5).rgb * g1 + texture(view1, at[1].xy / at[1].z, -.5).rgb * g2 + texture(view2, at[2].xy / at[2].z, -.5).rgb * g3 + texture(view3, at[3].xy / at[3].z, -.5).rgb * g4 + texture(view4, at[4].xy / at[4].z, -.5).rgb * g5;
  float s = g0 + g1 + g2 + g3 + g4 + g5, k = .0012; c = (c + base * k) / (s + k);
  c = mix(c, mix(pow(c, vec3(.86)), air, .10), plain);
  if (glow > 0.) c *= 1. + glow * smoothstep(.05, .35, c.r - c.b) * (texture(noise, model.xy * 5. + t * .11).g - .4);
  if (mist > 0.) { float n = texture(noise, model.xz * .9 + t * .006).b * .08; c = mix(c, cloud, mist * .7 * smoothstep(foot - .02, foot - .16, model.y - n)); }
  o = vec4(c, 1);
}`
// 云海：一张画好的云海铺在平面上，越往下划开口越多，最后全部散掉
const seaVertex = `#version 300 es
in vec2 p; out vec2 q; void main() { q = p; gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0, 1); }`
const seaShader = `#version 300 es
precision highp float;
uniform sampler2D plate, noise; uniform mat4 eye, lens; uniform vec3 from, X, Y, Z, haze; uniform vec4 frame; uniform float foot, gone, gather, t, bright; in vec2 q; out vec4 o;
void main() {
  vec3 d = Z + X * (q.x - frame.x) * frame.z + Y * (frame.y - q.y) * frame.w; float h = foot - from.y; if (d.y * h <= 0.) discard;
  float s = min(h / d.y, 400.); vec3 w = from + d * s; float r = length(w.xz);
  vec2 g = w.xz + vec2(sin(t * .013) * .30, sin(t * .009 + 1.) * .18);
  g += (texture(noise, w.xz * .35 + t * .003).rg - .5) * .10 / (1. + r * .3);
  vec4 e = eye * vec4(g.x, ${level}, g.y, 1); vec2 u = vec2(e.x, -e.y) / max(e.w, .001) * .5 + .5; u.y = .206 + (u.y - .173) * .96;
  vec3 c = texture(plate, vec2(u.x, max(u.y, .2065))).rgb;
  float n = texture(noise, w.xz * .16 + .13).b * .62 + texture(noise, w.xz * .55 - t * .002).r * .26 + texture(noise, w.xz * 1.9 + t * .003).g * .12;
  float open = mix(.10, .90, max(gone, 1. - gather)), a = smoothstep(open - .09, open + .05, n);
  c = mix(c, vec3(1) * bright, (1. - smoothstep(0., .5, abs(a - .55))) * .16);
  float away = smoothstep(5., 34., s); c = mix(c, haze, away * .35);
  a *= smoothstep(.0, .22, s) ;
  vec4 clip = lens * vec4(w, 1); gl_FragDepth = clamp(clip.z / clip.w * .5 + .5, 0., .99999);
  o = vec4(c, 1) * a;
}`

/** 解开形状文件。 */
export async function unpack(response) {
  const raw = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const [n,m] = new Uint32Array(raw,0,2), all = new Uint8Array(raw,8), points = new Int16Array(n*4), seen = new Uint8Array(n*8), order = new Uint32Array(m)
  for (let c = 0; c < 3; c++) for (let i = 0, v = 0; i < n; i++) { const z = all[c*n+i] | all[(c+3)*n+i]<<8; v += (z>>>1)^-(z&1); points[i*4+c] = v }
  for (let c = 0; c < 3; c++) for (let i = 0; i < n; i++) { const b = all[(6+c)*n+i]; seen[i*8+c*2] = (b&15)*17; seen[i*8+c*2+1] = (b>>4)*17 }
  for (let i = 0; i < n; i++) { seen[i*8+7] = all[9*n+i]; seen[i*8+6] = all[10*n+i] }
  for (let i = 0, top = 0, at = 11*n; i < m; i++) { const v = top-(all[at+i] | all[at+m+i]<<8 | all[at+2*m+i]<<16); order[i] = v; if (v === top) top++ }
  return {points, seen, order}
}

const multiply = (a,b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k*4+r]*b[c*4+k]; o[c*4+r] = s } return o }
/** 镜头矩阵。fx、fy 是焦距，cx、cy 是画面中心，都以半个画面为单位。 */
function matrix(shot, fx, fy, cx = 0, cy = 0, lift = 0) {
  const {x,y,z} = axes(shot), f = shot.from, dot = v => -(v[0]*f[0]+v[1]*(f[1]-lift)+v[2]*f[2])
  const look = [x[0],y[0],-z[0],0, x[1],y[1],-z[1],0, x[2],y[2],-z[2],0, dot(x),dot(y),-dot(z),1]
  return multiply([fx,0,0,0, 0,fy,0,0, -cx,-cy,(far+near)/(near-far),-1, 0,0,2*far*near/(near-far),0],look)
}
const smooth = (a,b,x) => { x = Math.min(1,Math.max(0,(x-a)/(b-a))); return x*x*(3-2*x) }

export function createCity(gl, program, noise) {
  const city = program(cityShader,cityVertex), sea = program(seaShader,seaVertex), eyes = stops.map(s => { const p = pose(s), l = lens(p.fov); return matrix(p,l*16/9,l) })
  let body = null
  function shape({points, seen, order}) {
    body = {id:gl.createVertexArray(), count:order.length}
    gl.bindVertexArray(body.id)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.SHORT,false,8,0)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,seen,gl.STATIC_DRAW)
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,4,gl.UNSIGNED_BYTE,true,8,0); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2,4,gl.UNSIGNED_BYTE,true,8,4)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,order,gl.STATIC_DRAW)
    gl.bindVertexArray(null)
  }
  const bind = (unit,id,at) => { gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D,id); gl.uniform1i(at,unit) }

  /** 这一刻的镜头。focus 是焦距（像素），middle 是城轴的画面中心。 */
  function camera(part, {focus, middle, width, height, sway, lift}) {
    const shot = pose(part), turn = sway*Math.PI/180, [x,y,z] = shot.from
    shot.from = [x*Math.cos(turn)+z*Math.sin(turn),y,z*Math.cos(turn)-x*Math.sin(turn)]
    const fx = 2*focus/width, fy = 2*focus/height, cx = middle[0]/width*2-1, cy = 1-middle[1]/height*2
    return {...shot, ...axes(shot), fx, fy, cx, cy, width, height, city:matrix(shot,fx,fy,cx,cy,lift), world:matrix(shot,fx,fy,cx,cy)}
  }
  /** 空间里的一点落在画面哪里：像素坐标、每单位多少像素、深度。 */
  function locate(cam, x, y, z) {
    const m = cam.world, w = m[3]*x+m[7]*y+m[11]*z+m[15]
    if (w < .05) return null
    const at = r => (m[r]*x+m[r+4]*y+m[r+8]*z+m[r+12])/w
    return {x:(at(0)*.5+.5)*cam.width, y:(.5-at(1)*.5)*cam.height, size:cam.fy*cam.height/2/w, depth:at(2), away:w}
  }
  function drawCity(cam, part, set, look, time, power, plain, mist) {
    gl.useProgram(city.id); const at = city.at
    gl.uniformMatrix4fv(at.lens,false,cam.city); eyes.forEach((e,i) => gl.uniformMatrix4fv(at['eye[' + i + ']'] || gl.getUniformLocation(city.id,'eye[' + i + ']'),false,e))
    const gain = [.05+.95*(1-smooth(.02,.11,part)),...stops.map(s => .012+Math.exp(-(((part-s)/.085)**2))*(part < .15 && s === .15 ? .5 : 1))]
    gl.uniform1fv(at['gain[0]'],gain); gl.uniform3fv(at['tone[0]'],set.tone); gl.uniform3fv(at.air,look.air); gl.uniform3fv(at.cloud,look.foam)
    gl.uniform1f(at.plain,plain); gl.uniform1f(at.foot,level); gl.uniform1f(at.mist,mist); gl.uniform1f(at.glow,look.glow*power); gl.uniform1f(at.t,time)
    bind(0,noise,at.noise); bind(1,set.castle,at.front); set.views.forEach((v,i) => bind(4+i,v,at['view' + i]))
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND)
    gl.bindVertexArray(body.id); gl.drawElements(gl.TRIANGLES,body.count,gl.UNSIGNED_INT,0)
    gl.enable(gl.BLEND); gl.disable(gl.DEPTH_TEST)
  }
  function drawSea(cam, set, look, time, gather, gone, flat) {
    if (gather <= 0 || gone >= 1) return
    gl.useProgram(sea.id); const at = sea.at
    gl.uniformMatrix4fv(at.eye,false,eyes[0]); gl.uniformMatrix4fv(at.lens,false,cam.world); gl.uniform3fv(at.from,cam.from); gl.uniform3fv(at.X,cam.x); gl.uniform3fv(at.Y,cam.y); gl.uniform3fv(at.Z,cam.z); gl.uniform3fv(at.haze,look.haze)
    gl.uniform4f(at.frame,cam.cx*.5+.5,.5-cam.cy*.5,2/cam.fx,2/cam.fy); gl.uniform1f(at.foot,level); gl.uniform1f(at.gone,gone); gl.uniform1f(at.gather,gather); gl.uniform1f(at.t,time); gl.uniform1f(at.bright,look.bright)
    bind(0,noise,at.noise); bind(1,set.plate,at.plate)
    gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.bindVertexArray(flat); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); gl.depthMask(true); gl.disable(gl.DEPTH_TEST)
  }
  return {shape, camera, locate, drawCity, drawSea, ready:() => Boolean(body)}
}
