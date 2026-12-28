// 立体的浮空城：形状在 castle.bin，表面从正面图和五张关键镜头的画上取色，云海铺在城脚。
import {axes, lens} from './voyage.js'
import {depthShader} from './world.js'

export const shots = ['top','mid','up','under','below']
// 五张画各是从哪里画的。取色按这几个位置算，和现在的航线无关，改航线不用动它
const stops = [
  {from:[-.3162,1.05,2.1054], to:[0,.18,0], fov:64}, {from:[-.2045,.3753,1.4026], to:[0,.2892,0], fov:68.0768}, {from:[-.4127,-.5,1.4442], to:[0,.22,0], fov:74},
  {from:[-.2273,-.8319,1.3722], to:[0,-.101,0], fov:74}, {from:[.12,-1.5,1.0502], to:[0,-.86,0], fov:74}
]
const toward = v => { const n = Math.hypot(...v); return v.map(c => c/n) }, painted = [[0,0,1],...stops.map(s => toward(s.from))]
const scale = 27000, near = .02, far = 60

const rangeVertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 p; uniform mat4 lens; out float back; void main() { gl_Position = lens * vec4(p / ${scale}., 1); back = gl_Position.w; }`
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
const cityShader = shroud => `#version 300 es
precision highp float;${shroud}
uniform sampler2D front, view0, view1, view2, view3, view4, noise; uniform float gain[6], plain, mist, glow, t, calm; uniform vec3 air, cloud, cool, wash;
in vec3 at[5]; in vec3 face, base, model; in vec4 wa; in vec2 wb; out vec4 o;
void main() {
  vec4 f = texture(front, face.xy / face.z); float g0 = wa.x * wa.x * gain[0] * smoothstep(.55, .95, f.a), g1 = wa.y * wa.y * gain[1], g2 = wa.z * wa.z * gain[2], g3 = wa.w * wa.w * gain[3], g4 = wb.x * wb.x * gain[4], g5 = wb.y * wb.y * gain[5];
  vec3 c = f.rgb / max(f.a, .01) * g0 + texture(view0, at[0].xy / at[0].z, -.5).rgb * g1 + texture(view1, at[1].xy / at[1].z, -.5).rgb * g2 + texture(view2, at[2].xy / at[2].z, -.5).rgb * g3 + texture(view3, at[3].xy / at[3].z, -.5).rgb * g4 + texture(view4, at[4].xy / at[4].z, -.5).rgb * g5;
  // 画没照到的面：按朝向现算光，加一点石头的颗粒，和画过的地方平滑接上
  vec3 n = normalize(cross(dFdx(model), dFdy(model))); float grain = texture(noise, model.xz * 3.1 + model.y * vec2(1.7, 4.3)).r * .55 + texture(noise, model.zy * 9. + model.x * vec2(5., 2.)).g * .45;
  float sun = max(dot(n, vec3(.55, .62, .56)), 0.); vec3 plainStone = base * max(.60 + .62 * sun + .10 * n.y, .5) * mix(cool, vec3(1.07, 1., .93), smoothstep(.1, .7, sun)) * (.80 + .40 * grain);
  // 没画到的面也要有做工：墙上一层层的线脚和一排排小窗，长臂上一块块的钢板
  { float r = length(model.xz), a = atan(model.x, model.z), wall = smoothstep(.75, .45, abs(n.y)), red = smoothstep(.02, .10, base.r - base.b), rows = mix(46., 92., red), near = 1. - smoothstep(.0016, .0060, max(fwidth(model.y), fwidth(r)));
    vec2 g = vec2(a * r * mix(70., 150., red), model.y * rows), c = fract(g); float win = smoothstep(.24, .30, c.x) * smoothstep(.76, .70, c.x) * smoothstep(.22, .30, c.y) * smoothstep(.80, .70, c.y), line = smoothstep(.10, .03, min(c.y, 1. - c.y));
    float arm = mod(a + .0524 + .2618, .5236) - .2618, side = arm * r; vec2 p = vec2(r * 21., side * 30.), e = abs(fract(p) - .5); float seam = max(smoothstep(.455, .485, e.x), smoothstep(.46, .49, e.y)) * step(.60, r) * (1. - wall) * step(-.2, model.y), bolt = smoothstep(.09, .05, length((fract(p * 2.) - .5) * vec2(1., .7))) * step(.60, r) * (1. - wall);
    plainStone *= 1. - near * (.46 * wall * win * step(r, .60) + .26 * wall * line * step(r, .60) + .40 * seam + .10 * bolt); plainStone *= 1. + near * .10 * (texture(noise, floor(p) * .173).r - .5) * step(.60, r); }
  float sure = smoothstep(0., .05, max(max(max(wa.x * wa.x * smoothstep(.55, .95, f.a) * gain[0], wa.y * wa.y), max(wa.z * wa.z, wa.w * wa.w)), max(wb.x * wb.x, wb.y * wb.y)));
  c = mix(plainStone, c / max(g0 + g1 + g2 + g3 + g4 + g5, 1e-5), sure);
  c = mix(c, mix(pow(c, vec3(.86)), air, .10), plain);
  if (glow > 0.) c *= 1. + glow * smoothstep(.05, .35, c.r - c.b) * (texture(noise, model.xy * 5. + t * .11).g - .4);
  c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, calm) * wash; if (mist > 0.) c = mix(c, cloud, mist * shroud(vec2(model.x, model.y + model.z * .12), t, noise));
  o = vec4(c, 1);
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

export function createCity(gl, program, noise, sheet, shroud) {
  const city = program(cityShader(shroud),cityVertex), range = program(depthShader,rangeVertex), eyes = stops.map(p => { const l = lens(p.fov); return matrix(p,l*16/9,l) })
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
  function camera({from, to, roll, spin = 0}, {focus, middle, width, height, sway, lift}) {
    const shot = {from, to, roll}, turn = sway*Math.PI/180, [x,y,z] = shot.from
    shot.from = [x*Math.cos(turn)+z*Math.sin(turn),y,z*Math.cos(turn)-x*Math.sin(turn)]
    const fx = 2*focus/width, fy = 2*focus/height, cx = middle[0]/width*2-1, cy = 1-middle[1]/height*2
    const c = Math.cos(spin), s = Math.sin(spin), [a,b,e] = shot.from
    return {...shot, ...axes(shot), fx, fy, cx, cy, width, height, seen:[a*c-e*s,b,a*s+e*c], city:multiply(matrix(shot,fx,fy,cx,cy,lift),[c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1])}
  }
  function drawCity(cam, part, set, look, time, power, plain, mist) {
    gl.useProgram(city.id); const at = city.at
    gl.uniformMatrix4fv(at.lens,false,cam.city); eyes.forEach((e,i) => gl.uniformMatrix4fv(at['eye[' + i + ']'] || gl.getUniformLocation(city.id,'eye[' + i + ']'),false,e))
    // 镜头朝哪个方向看城，就多用从那个方向画的那张
    const here = toward(cam.seen), gain = painted.map((v,i) => (i ? .012 : .002)+Math.exp(-((Math.acos(Math.min(1,v[0]*here[0]+v[1]*here[1]+v[2]*here[2]))/.24)**2)))
    gl.uniform1fv(at['gain[0]'],gain); gl.uniform3fv(at['tone[0]'],set.tone); gl.uniform3fv(at.air,look.air); gl.uniform3fv(at.cloud,look.foam); gl.uniform3fv(at.cool,look.cool)
    gl.uniform1f(at.plain,plain); gl.uniform1f(at.mist,mist); gl.uniform1f(at.calm,look.steel[3]); gl.uniform3fv(at.wash,look.steel.slice(0,3)); gl.uniform1f(at.glow,look.glow*power); gl.uniform1f(at.t,time)
    bind(0,noise,at.noise); bind(1,set.castle,at.front); set.views.forEach((v,i) => bind(4+i,v,at['view' + i]))
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND)
    gl.bindVertexArray(body.id); gl.drawElements(gl.TRIANGLES,body.count,gl.UNSIGNED_INT,0)
    gl.enable(gl.BLEND); gl.disable(gl.DEPTH_TEST)
  }
  /** 只量城离镜头多远，给云海用。 */
  function drawRange(cam) {
    gl.useProgram(range.id); gl.uniformMatrix4fv(range.at.lens,false,cam.city)
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND)
    gl.bindVertexArray(body.id); gl.drawElements(gl.TRIANGLES,body.count,gl.UNSIGNED_INT,0)
    gl.enable(gl.BLEND); gl.disable(gl.DEPTH_TEST)
  }
  /** 水里的倒影：同一座城上下翻过来，水面在 level 那么高。 */
  const mirror = (cam, level) => ({...cam, city:multiply(cam.city,[1,0,0,0, 0,-1,0,0, 0,0,1,0, 0,2*level,0,1])})
  return {shape, camera, mirror, drawCity, drawRange, ready:() => Boolean(body)}
}
