// 立体的浮空城：形状在 castle.bin，表面从正面图和五张关键镜头的画上取色，云海铺在城脚。
import {axes, lens} from './voyage.js'

export const shots = ['top','mid','up','under','below']
// 五张画各是从哪里画的。取色按这几个位置算，和现在的航线无关，改航线不用动它
const stops = [
  {from:[-.3162,1.05,2.1054], to:[0,.18,0], fov:64}, {from:[-.2045,.3753,1.4026], to:[0,.2892,0], fov:68.0768}, {from:[-.4127,-.5,1.4442], to:[0,.22,0], fov:74},
  {from:[-.2273,-.8319,1.3722], to:[0,-.101,0], fov:74}, {from:[.12,-1.5,1.0502], to:[0,-.86,0], fov:74}
]
const toward = v => { const n = Math.hypot(...v); return v.map(c => c/n) }, painted = [[0,0,1],...stops.map(s => toward(s.from))]
const scale = 27000, near = .02, far = 60, level = -.24
// 云图里八朵云的分工：大的当主心骨，小的、薄的围在旁边
const big = [0,1,2,3,1], small = [3,7,4,5,7,2,5]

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
  float sure = smoothstep(0., .05, max(max(max(wa.x * wa.x * smoothstep(.55, .95, f.a) * gain[0], wa.y * wa.y), max(wa.z * wa.z, wa.w * wa.w)), max(wb.x * wb.x, wb.y * wb.y)));
  c = mix(plainStone, c / max(g0 + g1 + g2 + g3 + g4 + g5, 1e-5), sure);
  c = mix(c, mix(pow(c, vec3(.86)), air, .10), plain);
  if (glow > 0.) c *= 1. + glow * smoothstep(.05, .35, c.r - c.b) * (texture(noise, model.xy * 5. + t * .11).g - .4);
  c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, calm) * wash; if (mist > 0.) c = mix(c, cloud, mist * shroud(vec2(model.x, model.y + model.z * .12), t, noise));
  o = vec4(c, 1);
}`
// 脚下的湖和地：一张俯视的画铺在很远的平面上。取景和天空那张画一致，镜头一升高，地面就从地平线下面展开；贴着镜头的地方是第一屏那片水。
const seaVertex = `#version 300 es
in vec2 p; out vec2 q; void main() { q = p; gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0, 1); }`
const landCommon = `#version 300 es
precision highp float;
uniform vec4 view, frame; uniform float H, up, high, middle, lower, rise; const float near0 = 4.3, near1 = 5.;
vec2 onPlate(float u, float s) { return vec2((u - frame.x) / (frame.y - frame.x), frame.z + frame.w * s); }`
const fogCode = `
// 贴地的雾：谷里浓、山顶薄，一片一片，慢慢飘；越远越连成一片
float lowFog(float x, float d, float h, float t, sampler2D s) {
  float n = texture(s, vec2(x * .021 + t * .0016, d * .021)).b * .62 + texture(s, vec2(x * .062 - t * .0022, d * .055 + .4)).r * .38;
  return min(.96, smoothstep(.36, .72, n + .16 * smoothstep(8., 70., d)) * .86 + .34 * smoothstep(10., 90., d)) * exp(-max(h, 0.) * 1.15);
}`
const seaShader = landCommon + fogCode + `
uniform sampler2D plate, between, closer, noise; uniform vec3 haze, foam, ground; uniform float t, mist, still, ratio, axis; in vec2 q; out vec4 o;
void main() {
  vec2 w = mix(view.xy, view.zw, q); float s = (w.y - H) / rise; if (s < .0004) discard;
  float d = up / s, n = texture(noise, vec2(w.x * 1.7, d * .10)).b * .7 + texture(noise, vec2(w.x * 6.1, d * .31)).b * .3;
  vec2 a = onPlate(w.x, s * high / up), b = onPlate(w.x, s * middle / up);
  vec3 c = mix(mix(texture(plate, a, -.5).rgb, texture(between, b, -.5).rgb, smoothstep(.74, .84, a.y)), texture(closer, onPlate(w.x, s * lower / up), -.5).rgb, smoothstep(.89, .98, b.y));
  c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, still) * ground;
  if (mist > 0.) c = mix(c, foam, mist * lowFog((w.x - axis) * d * ratio / rise, d, 0., t, noise));
  c = mix(c, haze, max(.72 * exp(-s / .035), exp(-s / .009)));
  float e = d - (n - .5) * 2.4 - (texture(noise, vec2(w.x * 9., d * .5)).g - .5) * .22;
  c = mix(c, mix(c, haze, .30), smoothstep(5.2, 4.8, e)); o = vec4(c, 1) * smoothstep(4.5, 4.85, e) * smoothstep(.0004, .010, s);
}`
// 山：正面和第一屏画里的山脊线对齐，每一座都真的立在地上。升高以后换成俯视那张画的颜色，山的位置不变。
const landVertex = landCommon + `
layout(location=0) in vec3 p; layout(location=1) in vec4 veil; layout(location=2) in vec2 tilt; out vec2 front, above, amid, beside; out float solid, low, away; out vec4 form, open;
void main() {
  form = vec4(tilt, p.y, p.z); open = 1. - veil; away = max(.72 * exp(-up / p.y / .035), exp(-up / p.y / .009)); low = 1. - smoothstep(.06, .17, p.z / p.y); float h = p.z, d = p.y, y = H + (up - h) / d * rise; vec2 s = (vec2(p.x, y) - view.xy) / (view.zw - view.xy);
  front = vec2(p.x, min(H - h / d * rise, H - .0012)); above = onPlate(p.x, (high - h) / d); amid = onPlate(p.x, (middle - h) / d); beside = onPlate(p.x, (lower - h) / d); solid = smoothstep(.01, .10, h) * smoothstep(near0, near1, d);
  gl_Position = vec4(s.x * 2. - 1., 1. - s.y * 2., 0, 1);
}`
const landShader = `#version 300 es
precision highp float;` + fogCode + `
uniform sampler2D far, plate, between, closer, noise; uniform float turn, foot, up, high, middle, lower, rise, ratio, axis, t, mist, still; uniform vec3 haze, snow, rock, wood, foam, ground; in vec2 front, above, amid, beside; in float solid, low, away; in vec4 form, open; out vec4 o;
// 从 eye 那么高画的坡面，搬到现在的镜头里还剩多少细节：1 是原样，接近 0 就是被拉成了丝
float keep(float eye) {
  float run = form.y * form.z - form.w, k = max(run + eye, 0.) / max(run + up, .03), lean = rise / ratio * form.x / form.z * (k - 1.);
  return smoothstep(.20, .42, 1.41 * k / sqrt(1. + k * k + lean * lean));
}
// 画里看不见的坡面自己画：雪、岩石和林子，按朝向受光
vec3 own() {
  float d = form.z, h = form.w, x = (front.x - axis) * d * ratio / rise; vec2 g = vec2(form.x * rise / ratio / d, form.y - form.x * (front.x - axis) / d);
  vec4 a = texture(noise, vec2(x, d) * .16 + h * .11), b = texture(noise, vec2(x, d) * .47 + h * vec2(.31, .23)); g += (a.rg - .5) * 1.7 + (b.gr - .5) * 1.3;
  float lit = max(dot(normalize(vec3(-g.x, 1., -g.y)), vec3(-.66, .55, -.51)), 0.), white = smoothstep(.35, 1.1, h + (a.b - .5) * 1.6 + (b.r - .5) * .9 - .28 * length(g) + .2);
  return mix(mix(wood, rock, smoothstep(.15, .9, h + (b.b - .5) * .9)) * (.62 + .75 * lit), mix(mix(rock, snow, .55), snow, smoothstep(.12, .62, lit)), white);
}
void main() {
  float k1 = smoothstep(.74, .84, above.y), k2 = smoothstep(.89, .98, amid.y), land1 = max(turn, low * foot), sure = mix(mix(keep(high) * open.y, keep(middle) * open.z, k1), keep(lower) * open.w * (1. - smoothstep(.93, .99, beside.y)), k2);
  vec3 mine = mix(own(), mix(mix(textureLod(plate, above, 4.5).rgb, textureLod(between, amid, 4.5).rgb, k1), textureLod(closer, beside, 4.5).rgb, k2), .6 * land1), land = mix(mix(texture(plate, above, -.5).rgb, texture(between, amid, -.5).rgb, k1), texture(closer, beside, -.5).rgb, k2);
  land = mix(mine, land, sure); vec3 face = mix(mine, texture(far, front, -.6).rgb, max(keep(0.) * open.x, 1. - smoothstep(.05, .5, up)));
  land = mix(vec3(dot(land, vec3(.3, .59, .11))), land, still) * ground; vec3 c = mix(face, land, land1);
  if (mist > 0.) c = mix(c, foam, mist * land1 * lowFog((front.x - axis) * form.z * ratio / rise, form.z, form.w, t, noise));
  o = vec4(c, 1) * solid; o.rgb = mix(o.rgb, haze * o.a, away * turn);
}`
// 城和大地之间的小云：立在地面的空间里，每朵在地上投一块影子。它们越小，城就显得越高
const lowVertex = landCommon + `
layout(location=1) in vec4 place; layout(location=2) in vec4 src; layout(location=3) in vec4 more; layout(location=0) in vec2 p;
uniform float t, power, part, drop, axis, ratio; out vec2 u; out vec4 cut; out vec3 state;
void main() {
  float h = place.y * (1. - drop), d = place.z + drop * place.y * .74, x = place.x + power * (sin(t * .013 + more.x * 40.) * .5 + t * .012) + drop * place.y * .34, wide = drop > .5 && place.w < 1.9 ? 0. : place.w * (1. + drop * .12);
  vec2 c = vec2(axis + rise / ratio * x / d, H + (up - h) / d * rise) + (p - .5) * vec2(wide * rise / ratio, mix(max(more.z, up / d * .35), up / d * .42 + .06, drop) * wide * rise) / d; vec2 s = (c - view.xy) / (view.zw - view.xy);
  float go = smoothstep(more.y, more.y + .12, part); u = vec2(more.w > .5 ? 1. - p.x : p.x, p.y); cut = src; state = vec3(max(go, 1. - smoothstep(1.6, 4.5, d)), more.x, d * .09 + 1.); gl_Position = vec4(s.x * 2. - 1., 1. - s.y * 2., 0, 1);
}`
const shadeShader = `#version 300 es
precision highp float;
uniform sampler2D tex; uniform vec3 dark; uniform float strength; in vec2 u; in vec4 cut; in vec3 state; out vec4 o;
float cover(vec2 v) { return texture(tex, mix(cut.xy, cut.zw, clamp(v, 0., 1.)), 3.).a; }\nvoid main() { o = vec4(dark, 1) * smoothstep(.05, .95, (cover(u) * 2. + cover(u + vec2(.09, .05)) + cover(u - vec2(.09, .05)) + cover(u + vec2(-.05, .12)) + cover(u + vec2(.05, -.12))) / 6.) * smoothstep(.5, .36, length(u - .5)) * (1. - state.x) * strength * exp(-max(state.z - 4., 0.) / 9.); }`
// 镜头前的薄雾，铺满画面：两层各走各的，跟着镜头的高低往上升
const veilShader = `#version 300 es
precision highp float;
uniform sampler2D noise; uniform float t, amount, tall, across, y; uniform vec3 foam; in vec2 q; out vec4 o;
void main() {
  vec2 p = vec2((q.x - .5) * tall, q.y); float a = texture(noise, p * vec2(.30, .52) + vec2(across * .35 + t * .008, -y * .34)).b, b = texture(noise, p * vec2(.62, 1.15) + vec2(across * .7 - t * .013, .37 - y * .75)).r;
  float through = exp(-pow((y - .52) / .24, 2.)) * .32 + exp(-pow((y + .16) / .17, 2.)), n = a * .62 + b * .38;
  o = vec4(foam, 1) * amount * (.16 + .84 * through) * smoothstep(.34, .80, n + .10 * through) * mix(.55, 1., smoothstep(.15, .75, abs(q.x - .5) + (q.y - .4) * .5)) * mix(.38, 1., smoothstep(.05, .62, q.y));
}`
// 一朵朵独立的云：各在各的位置，有大有小，几朵一团；往下滑时先后散开，并向两边让
const cloudVertex = `#version 300 es
layout(location=0) in vec2 p; layout(location=1) in vec4 place; layout(location=2) in vec4 src; layout(location=3) in vec4 more;
uniform mat4 lens; uniform vec4 size; uniform float part, t, power; out vec2 u; out vec4 cut; out vec3 state;
void main() {
  float go = smoothstep(more.y, more.y + .16, part), come = smoothstep(.03 + more.x * .03, .09 + more.x * .035, part);
  vec3 c = place.xyz; c.xz *= 1. + go * .30 + (1. - come) * .12; c.x += power * sin(t * .011 + more.x * 40.) * .10 * place.w; c.y += power * sin(t * .09 + more.x * 60.) * .006;
  vec4 m = lens * vec4(c, 1); float back = m.w; m.xy += (p - .5) * vec2(1, -1) * place.w * vec2(size.x, size.y * more.z);
  u = vec2(more.w > .5 ? 1. - p.x : p.x, p.y); cut = src; state = vec3(max(go, (1. - come) * .9), more.x, back); gl_Position = m;
}`
const cloudShader = `#version 300 es
precision highp float;
uniform sampler2D tex, noise; uniform vec3 lit, mid, shade, haze; uniform float t, power, strength; in vec2 u; in vec4 cut; in vec3 state; out vec4 o;
void main() {
  float gone = state.x, seed = state.y * 7.; if (gone >= 1.) discard;
  vec2 v = u + (texture(noise, u * vec2(.55, .4) + seed + vec2(t * .004, 0)).rg - .5) * (.05 * power + .22 * gone) * vec2(1, .8); if (v.x < 0. || v.x > 1. || v.y < 0. || v.y > 1.) discard;
  float k = smoothstep(gone * 1.5 - .5, gone * 1.5, texture(noise, u * vec2(.8, .5) + seed * 1.7).b);
  vec4 c = texture(tex, mix(cut.xy, cut.zw, v), -.6); float l = smoothstep(.35, 1., c.r / max(c.a, .01)), away = smoothstep(3., 26., state.z);
  vec3 g = mix(l < .5 ? mix(shade, mid, l * 2.) : mix(mid, lit, l * 2. - 1.), haze, away * .55);
  o = vec4(g, 1) * c.a * k * strength * (1. - away * .35) * smoothstep(.25, .75, state.z);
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

/** 把云撒在镜头前面：几朵一团，团和团之间留空；近的小而散，远的连成薄薄几条。 */
function scatter(sheet) {
  let seed = 77
  const random = () => (seed = (seed*16807) % 2147483647) / 2147483647
  const list = [], eye = stops[0].from, facing = Math.atan2(-eye[0],-eye[2])
  const add = (x,y,z,w,s) => { if (Math.hypot(x,z) < .62+w*.5) return; const [ax,ay,bx,by] = sheet[s]; list.push({away:Math.hypot(x-eye[0],z-eye[2]), data:[x,y,z,w, ax,ay,bx,by, random(),.20+random()*.27,(by-ay)/(bx-ax)*sheet.ratio,random() > .5 ? 1 : 0]}) }
  for (let i = 0; i < 44; i++) {
    const away = .9*Math.pow(38,(i+random())/44), turn = facing+(random()-.5)*1.9, x = eye[0]+Math.sin(turn)*away, z = eye[2]+Math.cos(turn)*away
    const grow = Math.pow(away/2,.62), w = (.20+.62*random()**2)*grow, y = level-.10-random()*.30-away*.012
    add(x,y,z,w,big[Math.floor(random()*big.length)])
    for (let n = Math.floor(1+random()*5); n--;) { const a = random()*Math.PI*2, far = w*(.45+random()*.95); add(x+Math.sin(a)*far*1.3,y+(random()-.4)*.10*grow,z+Math.cos(a)*far,w*(.18+.42*random()),small[Math.floor(random()*small.length)]) }
  }
  return new Float32Array(list.sort((a,b) => b.away-a.away).flatMap(c => c.data))
}

/** 低空的小云：一团一团铺在大地上空，近处疏，远处密，横向铺满视野。 */
function sprinkle(sheet) {
  let seed = 4021
  const random = () => (seed = (seed*16807) % 2147483647) / 2147483647, list = []
  for (let i = 0; i < 84; i++) {
    const d = 6*Math.pow(42,(i+random())/84), x = (random()-.5)*5.2*d, grow = 1+d/90
    for (let n = Math.floor(2+random()*4); n--;) {
      const lead = n === 0, s = lead ? big[Math.floor(random()*big.length)] : small[Math.floor(random()*small.length)], [ax,ay,bx,by] = sheet[s]
      const w = (lead ? 1.5+2.2*random()**2 : .9+1.1*random())*grow, z = d+(lead ? 0 : (random()-.5)*3.4*grow)
      list.push([x+(lead ? 0 : (random()-.5)*6*grow),6.2+random()*1.1,z,w, ax,ay,bx,by, random(),.60+random()*.10,(by-ay)/(bx-ax)*sheet.ratio,random() > .5 ? 1 : 0])
    }
  }
  return new Float32Array(list.sort((a,b) => b[2]-a[2]).flat())
}

/** 贴着湖岸和山脚的一长条低云。降到水面以前从里面穿过去，云一散，湖就在眼前。 */
function shore(sheet) {
  let seed = 911
  const random = () => (seed = (seed*16807) % 2147483647) / 2147483647, list = []
  for (let i = 0; i < 62; i++) {
    const d = 5*Math.pow(15,(i+random())/62), x = (random()-.5)*3*d, grow = Math.pow(d/5,.8)
    for (let n = Math.floor(2+random()*3); n--;) {
      const lead = n === 0, s = lead ? big[Math.floor(random()*big.length)] : small[Math.floor(random()*small.length)], [ax,ay,bx,by] = sheet[s], w = (lead ? 1.9+1.5*random() : .9+1.2*random())*grow
      list.push([x+(lead ? 0 : (random()-.5)*2.6*grow),(.10+.30*random())*(.6+.4*grow),d+(lead ? 0 : (random()-.5)*.9*grow),w, ax,ay,bx,by, random(),.665+.05*Math.min(1,Math.log(d/5)/2.2)+random()*.02,(by-ay)/(bx-ax)*sheet.ratio*.8,random() > .5 ? 1 : 0])
    }
  }
  for (let i = 0; i < 46; i++) { // 水和岸相接的地方正上方，密一些
    const s = i%3 ? small[Math.floor(random()*small.length)] : big[Math.floor(random()*big.length)], [ax,ay,bx,by] = sheet[s], d = 4.5+2.1*random()
    list.push([((i+random())/46-.5)*13,.05+.14*random(),d,1.3+1.1*random(), ax,ay,bx,by, random(),.655+random()*.03,(by-ay)/(bx-ax)*sheet.ratio*.72,random() > .5 ? 1 : 0])
  }
  return new Float32Array(list.sort((a,b) => b[2]-a[2]).flat())
}

export function createCity(gl, program, noise, sheet, shroud) {
  const city = program(cityShader(shroud),cityVertex), haze = program(veilShader,seaVertex), sea = program(seaShader,seaVertex), hill = program(landShader,landVertex), puff = program(cloudShader,cloudVertex), low = program(cloudShader,lowVertex), shadow = program(shadeShader,lowVertex), eyes = stops.map(p => { const l = lens(p.fov); return matrix(p,l*16/9,l) })
  let body = null, land = null
  const [flock,many] = spread(scatter(sheet)), [herd,plenty] = spread(sprinkle(sheet)), [strip,lots] = spread(shore(sheet))
  function spread(field) {
  const id = gl.createVertexArray()
  gl.bindVertexArray(id)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,field,gl.STATIC_DRAW)
  for (let i = 1; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,(i-1)*16); gl.vertexAttribDivisor(i,1) }
  gl.bindVertexArray(null)
  return [id,field.length/12]
  }
  function shape({points, seen, order}) {
    body = {id:gl.createVertexArray(), count:order.length}
    gl.bindVertexArray(body.id)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.SHORT,false,8,0)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,seen,gl.STATIC_DRAW)
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,4,gl.UNSIGNED_BYTE,true,8,0); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2,4,gl.UNSIGNED_BYTE,true,8,4)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,order,gl.STATIC_DRAW)
    gl.bindVertexArray(null)
  }
  /** 地形：每个方向上由远到近一排点，先画远的，近的自然盖住它。 */
  function terrain(raw) {
    const [cols,rows] = new Uint32Array(raw,0,2), [u0,u1,d0,d1,peak,high,a,b,y0,g,middle,lower] = new Float32Array(raw,8,12), heights = new Uint16Array(raw,56), wide = 9, points = new Float32Array(cols*rows*wide), lead = [0,1,2,3].map(() => new Float32Array(cols).fill(1e9)), order = new Uint16Array((cols-1)*(rows-1)*6)
    for (let r = 0, i = 0; r < rows; r++) for (let c = 0, d = d0*(d1/d0)**(r/(rows-1)); c < cols; c++, i++) {
      const h = heights[i]/65535*peak
      points[i*wide] = u0+(u1-u0)*c/(cols-1); points[i*wide+1] = d; points[i*wide+2] = h
      // 山背在画里被前面的山挡住：记下来，那里不从画上取色
      ;[0,high,middle,lower].forEach((up,n) => { const s = (up-h)/d; points[i*wide+3+n] = smooth(-.001,.006,(s-lead[n][c])*g); lead[n][c] = Math.min(lead[n][c],s) })
    }
    const tall = (r,c) => heights[Math.min(rows-1,Math.max(0,r))*cols+Math.min(cols-1,Math.max(0,c))]/65535*peak, step = Math.log(d1/d0)/(rows-1), across = (u1-u0)/(cols-1)
    for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) { points[i*wide+7] = (tall(r,c+1)-tall(r,c-1))/across/2; points[i*wide+8] = (tall(r+1,c)-tall(r-1,c))/step/2/points[i*wide+1] }
    for (let r = rows-2, n = 0; r >= 0; r--) for (let c = 0; c < cols-1; c++) { const i = r*cols+c; order.set([i,i+1,i+cols,i+1,i+cols+1,i+cols],n); n += 6 }
    if (land) { gl.deleteVertexArray(land.id); land.held.forEach(id => gl.deleteBuffer(id)) }
    land = {id:gl.createVertexArray(), held:[gl.createBuffer(),gl.createBuffer()], count:order.length, high, middle, lower, frame:[a,b,y0,g]}
    gl.bindVertexArray(land.id)
    gl.bindBuffer(gl.ARRAY_BUFFER,land.held[0]); gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,36,0); for (const [i,size,at] of [[1,4,12],[2,2,28]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i,size,gl.FLOAT,false,36,at) }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,land.held[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,order,gl.STATIC_DRAW)
    gl.bindVertexArray(null)
  }
  /** 镜头离地多高，up 是航线给的 0 到 1。 */
  const altitude = up => (land?.high || 0)*Math.max(0,up)
  const bind = (unit,id,at) => { gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D,id); gl.uniform1i(at,unit) }

  /** 这一刻的镜头。focus 是焦距（像素），middle 是城轴的画面中心。 */
  function camera({from, to}, {focus, middle, width, height, sway, lift}) {
    const shot = {from, to}, turn = sway*Math.PI/180, [x,y,z] = shot.from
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
    // 镜头朝哪个方向看城，就多用从那个方向画的那张
    const here = toward(cam.from), gain = painted.map((v,i) => (i ? .012 : .002)+Math.exp(-((Math.acos(Math.min(1,v[0]*here[0]+v[1]*here[1]+v[2]*here[2]))/.24)**2)))
    gl.uniform1fv(at['gain[0]'],gain); gl.uniform3fv(at['tone[0]'],set.tone); gl.uniform3fv(at.air,look.air); gl.uniform3fv(at.cloud,look.foam); gl.uniform3fv(at.cool,look.cool)
    gl.uniform1f(at.plain,plain); gl.uniform1f(at.mist,mist); gl.uniform1f(at.calm,look.calm); gl.uniform3fv(at.wash,look.wash); gl.uniform1f(at.glow,look.glow*power); gl.uniform1f(at.t,time)
    bind(0,noise,at.noise); bind(1,set.castle,at.front); set.views.forEach((v,i) => bind(4+i,v,at['view' + i]))
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND)
    gl.bindVertexArray(body.id); gl.drawElements(gl.TRIANGLES,body.count,gl.UNSIGNED_INT,0)
    gl.enable(gl.BLEND); gl.disable(gl.DEPTH_TEST)
  }
  /** 脚下的湖、地和山，画在城的后面。view 是画面对着天空图的哪一块，rise 是每单位斜率占多少画高。 */
  function drawGround({view, H, rise, up, axis, ratio}, set, look, flat, time, mist) {
    if (up < .02 || !land) return
    const dress = at => { gl.uniform4f(at.view,...view); gl.uniform4f(at.frame,...land.frame); gl.uniform1f(at.H,H); gl.uniform1f(at.rise,rise); gl.uniform1f(at.up,up); gl.uniform1f(at.high,land.high); gl.uniform1f(at.middle,land.middle); gl.uniform1f(at.lower,land.lower); bind(3,set.closer,at.closer); bind(4,set.between,at.between); gl.uniform3fv(at.haze,look.haze); gl.uniform3fv(at.foam,look.foam); gl.uniform3fv(at.ground,look.ground); gl.uniform1f(at.still,look.still); gl.uniform1f(at.mist,mist); gl.uniform1f(at.t,time); gl.uniform1f(at.axis,axis); gl.uniform1f(at.ratio,ratio); bind(1,set.plate,at.plate) }
    gl.useProgram(sea.id); dress(sea.at); bind(0,noise,sea.at.noise); gl.bindVertexArray(flat); gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    gl.useProgram(hill.id); dress(hill.at); bind(2,set.far,hill.at.far); gl.uniform1f(hill.at.turn,smooth(.5,4,up)); gl.uniform1f(hill.at.foot,smooth(.03,.5,up)); for (const key of ['snow','rock','wood']) gl.uniform3fv(hill.at[key],look[key]); bind(0,noise,hill.at.noise); gl.bindVertexArray(land.id); gl.drawElements(gl.TRIANGLES,land.count,gl.UNSIGNED_SHORT,0)
  }
  function drawVeil({width, height, across, y, time, flat, look, amount}) {
    gl.useProgram(haze.id); const at = haze.at
    gl.uniform1f(at.t,time); gl.uniform1f(at.amount,amount); gl.uniform1f(at.tall,width/height); gl.uniform1f(at.across,across); gl.uniform1f(at.y,y); gl.uniform3fv(at.foam,look.foam); bind(0,noise,at.noise)
    gl.bindVertexArray(flat); gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
  }
  /** 低空的小云和它们的影子，还有贴着湖岸的那一条。 */
  function drawLow({view, H, rise, up, axis, ratio}, part, set, look, time, power) {
    if (!land) return
    const draw = (one, field, count, strength) => {
      if (strength < .004) return
      const at = one.at; gl.useProgram(one.id)
      gl.uniform4f(at.view,...view); gl.uniform1f(at.H,H); gl.uniform1f(at.rise,rise); gl.uniform1f(at.up,up); gl.uniform1f(at.axis,axis); gl.uniform1f(at.ratio,ratio)
      gl.uniform1f(at.t,time); gl.uniform1f(at.power,power); gl.uniform1f(at.part,part); gl.uniform1f(at.drop,one === shadow ? 1 : 0); gl.uniform1f(at.strength,strength); bind(1,set.cloud,at.tex)
      if (one === shadow) gl.uniform3fv(at.dark,look.dark)
      else { for (const key of ['lit','mid','shade','haze']) gl.uniform3fv(at[key],look[key]); bind(0,noise,at.noise) }
      gl.bindVertexArray(field); gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count)
    }
    if (part < .84) draw(low,strip,lots,look.cloud*(1-smooth(2.6,7,up))*(part > .4 ? 1 : smooth(.05,.6,up)))
    if (up < .3) return
    draw(shadow,herd,plenty,look.shadow*smooth(1,8,up)); draw(low,herd,plenty,look.cloud*smooth(.3,3,up))
  }
  /** 城脚周围的云，一次画完。 */
  function drawClouds(cam, part, set, look, time, power) {
    if (part < .03 || part > .72) return
    gl.useProgram(puff.id); const at = puff.at
    gl.uniformMatrix4fv(at.lens,false,cam.world); gl.uniform4f(at.size,cam.fx,cam.fy,0,0); gl.uniform1f(at.part,part); gl.uniform1f(at.t,time); gl.uniform1f(at.power,power); gl.uniform1f(at.strength,look.cloud)
    for (const key of ['lit','mid','shade','haze']) gl.uniform3fv(at[key],look[key])
    bind(0,noise,at.noise); bind(1,set.cloud,at.tex); gl.enable(gl.DEPTH_TEST); gl.depthMask(false)
    gl.bindVertexArray(flock); gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,many); gl.depthMask(true); gl.disable(gl.DEPTH_TEST)
  }
  /** 水里的倒影：同一座城上下翻过来，水面在 level 那么高。 */
  const mirror = (cam, level) => ({...cam, city:multiply(cam.city,[1,0,0,0, 0,-1,0,0, 0,0,1,0, 0,2*level,0,1])})
  return {shape, terrain, altitude, camera, mirror, locate, drawCity, drawGround, drawLow, drawClouds, drawVeil, ready:() => Boolean(body)}
}
