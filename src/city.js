// 立体的浮空城：形状在 castle.bin。平视和仰视时，表面从正面图和五张关键镜头的画上取色；俯视时按材料现画：砌石、瓦、钢板，加上太阳的影子和角落里的暗。
import {axes, lens} from './voyage.js'
import {depthShader} from './world.js'

export const shots = ['top','mid','up','under','below']
// 五张画各是从哪里画的。取色按这几个位置算，和现在的航线无关，改航线不用动它
const stops = [
  {from:[-.3162,1.05,2.1054], to:[0,.18,0], fov:64}, {from:[-.2045,.3753,1.4026], to:[0,.2892,0], fov:68.0768}, {from:[-.4127,-.5,1.4442], to:[0,.22,0], fov:74},
  {from:[-.2273,-.8319,1.3722], to:[0,-.101,0], fov:74}, {from:[.12,-1.5,1.0502], to:[0,-.86,0], fov:74}
]
const toward = v => { const n = Math.hypot(...v); return v.map(c => c/n) }, painted = [[0,0,1],...stops.map(s => toward(s.from))]
const scale = 25000, near = .02, far = 60
// 太阳的方向，和两张影子图：一张照全城，一张只照城顶的宫殿。城自己转的时候影子跟着城走，所以开头画一次就够
const sun = toward([.55,.62,.56]), boxes = [{at:[0,.1,0], half:1.22}, {at:[.006,1.05,0], half:.250}], grid = 2048
const beam = ({at, half}) => { const x = toward([sun[2],0,-sun[0]]), y = [sun[1]*x[2]-sun[2]*x[1],sun[2]*x[0]-sun[0]*x[2],sun[0]*x[1]-sun[1]*x[0]], row = (v,k) => [v[0]*k,v[1]*k,v[2]*k], a = row(x,1/half), b = row(y,1/half), c = row(sun,-1/2.4), dot = v => -(v[0]*at[0]+v[1]*at[1]+v[2]*at[2]); return [a[0],b[0],c[0],0, a[1],b[1],c[1],0, a[2],b[2],c[2],0, dot(a),dot(b),dot(c),1] }

const rooms = `
// 哪些屋子亮着：先分片，再一间一间定。窗和光晕用同一套算法，才不会对不上
float zone(vec3 v, sampler2D n) { float a = atan(v.x, v.z); return smoothstep(.30, .62, textureLod(n, vec2(a * .55, v.y * 2.3), 0.).b + (v.y > .84 ? .16 : 0.)) * mix(.46 + .70 * smoothstep(.38, .62, textureLod(n, vec2(a * 2.3, v.y * 9.1), 0.).g), .86, step(.84, v.y)); }
// 一间屋子的灯：颜色有深有浅，多数不亮堂，少数很亮
vec4 room(float id, float share) { float k = id * 7.31, b = fract(k * 3.1), w = fract(k * 9.7); vec3 c = mix(vec3(1., .43, .13), vec3(1., .70, .36), w); if (fract(k * 13.3) > .88) c = vec3(1., .88, .68); return vec4(c, step(fract(k * 5.77), share) * mix(.42, 1.32, b * b)); }
`
const rangeVertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 p; uniform mat4 lens; out float back; void main() { gl_Position = lens * vec4(p / ${scale}., 1); back = gl_Position.w; }`
const cityVertex = `#version 300 es
precision highp float;
layout(location=0) in vec4 p; layout(location=1) in vec4 seenA; layout(location=2) in vec4 seenB; layout(location=3) in float lampB; layout(location=4) in vec4 gridB;
uniform mat4 lens; uniform mat4 eye[5]; uniform vec4 tone[40];
out vec3 at[5]; out vec3 face, base, model; out vec4 wa; out vec3 wb; flat out vec2 made; flat out float drawn; out float near; out vec4 grid;
void main() { near = lampB; grid = gridB;
  vec3 v = p.xyz / ${scale}.; model = v;
  for (int i = 0; i < 5; i++) { vec4 e = eye[i] * vec4(v, 1); at[i] = vec3(e.x * .5 + e.w * .5, e.w * .5 - e.y * .5, e.w); }
  float z = 2.4 - v.z; face = vec3(632. * z + 1259. * v.x, 666. * z - 1259. * v.y, 1254. * z);
  vec4 k = tone[int(seenB.w * 255. + .5)]; drawn = step(9.5, k.w); k.w -= 10. * drawn; made = vec2(k.w, seenB.z); wa = seenA; wb = vec3(seenB.xy, p.w / 255.); base = k.rgb * (k.w == 3. ? 1. : seenB.z * 1.99);
  gl_Position = lens * vec4(v, 1);
}`
const fronts = `
float pick(vec2 k) { vec3 p = fract(vec3(k.xyx) * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
// 一扇拱窗盖住这个像素多少。p 从窗的正中量起，h 是半宽和半高，f 是一个像素有多大
float hole(vec2 p, vec2 h, vec2 f) { float x = min(abs(p.x) / h.x, 1.), top = h.y - h.x * (1. - sqrt(1. - x * x)); return clamp((h.x - abs(p.x)) / f.x + .5, 0., 1.) * clamp((top - p.y) / f.y + .5, 0., 1.) * clamp((p.y + h.y) / f.y + .5, 0., 1.); }
float line(float d, float w, float f) { return clamp((w - abs(d)) / f + .5, 0., 1.); }
struct Front { float tone, open, glow; vec4 fire; };
// 一面墙的样子：一段一段换花样，拱廊、小窗、壁柱、素墙。x 是沿着墙走了多远，v 是墙脚到墙头，H 是墙高，small 是缩小几倍（小屋的窗小）
Front front_(float x, float v, float H, float id, float small, float slant, float share) {
  float y = v * H, fy = max(fwidth(y), 1e-6), fx = max(fwidth(x), 1e-6); vec2 f = vec2(fx, fy); Front o = Front(1., 0., 0., vec4(0));
  float span = mix(.07, .15, pick(vec2(id * 251., 3.))), part = x / span + id * 9., sec = floor(part), k = pick(vec2(sec, id * 255. + 7.)); vec2 cell = vec2(.0033, .0050), size = vec2(.00072, .00125); float miss = .10;
  if (small < 1.) { cell = vec2(.0016, .0024); size = vec2(.00036, .00062); miss = .22; }
  else if (k < .34) { cell = vec2(.0050, clamp(H * .52, .0060, .0120)); size = vec2(.00140, cell.y * .33); miss = .05; }
  else if (k < .60) { cell = vec2(.0029, .0044); }
  else if (k < .84) { cell = vec2(.0040, .0066); size = vec2(.00090, .00210); miss = .30; }
  else { cell = vec2(.0105, .0085); size = vec2(.00100, .00240); miss = .45; }
  float rows = floor(H * .84 / cell.y), low = H * (small < 1. ? .12 : .10), high = H * .86, tall = rows > .5 ? (high - low) / rows : 1.;
  vec2 u = vec2(x / cell.x, (y - low) / tall), c = floor(u), p = (u - c - .5) * vec2(cell.x, tall); float in_ = step(low, y) * step(y, high) * step(.5, rows), show = 1. - smoothstep(.36, .80, max(fx / cell.x, fy / tall)), room_ = pick(c + vec2(id * 511., sec * 3.));
  in_ *= step(miss, room_) * step(.0035 / span * small, min(fract(part), 1. - fract(part)));
  float mean = size.x * size.y * 3.4 / (cell.x * tall), cover = mix(mean, hole(p, size, f), show) * in_; o.open = cover;
  if (small >= 1. && k < .34) o.tone += .16 * show * in_ * (hole(p, size + .00065, f) - hole(p, size, f)); // 拱廊外一圈浅色的石框
  // 灯：一间一间亮，亮的窗下半截更亮，墙上跟着有一点光
  vec4 l = room(pick(c * 1.7 + vec2(id * 97., 5.)), share); float q = clamp((p.y + size.y) / (2. * size.y), 0., 1.); o.fire = vec4(l.rgb, l.a * mix(1., 1.35 - .8 * q, show) * cover); o.glow = l.a * in_ * mix(mean * 1.6, exp(-dot(p / (size * 2.3 + f * .5), p / (size * 2.3 + f * .5))), show);
  if (small < 1.) { o.tone *= 1. - .16 * line(y - H, H * .10, fy); return o; }
  // 壁柱：一根亮边，背光的一侧拖一条影子
  if (k >= .60 && k < .84) { float w = .0160, e = (fract(x / w) - .5) * w; o.tone += .20 * line(e, .0010, fx) - .34 * line(e + sign(slant) * .0022, .0011, fx) * min(1., abs(slant) * 2.); }
  // 墙头一道亮的檐、檐下一道影，中间两道线脚，墙脚发暗
  float e = y - H; o.tone *= (1. + .26 * line(e, H * .045, fy)) * (1. - .40 * line(e + H * .085, H * .040, fy)) * (1. - .30 * smoothstep(H * .14, 0., y)) * (1. - .16 * line(y - low * .8, .00035, fy) - .16 * line(y - high, .00035, fy));
  // 大石块的缝和一层层的细砌缝
  float s0 = 1. - smoothstep(.25, .7, fy / .0021), s1 = 1. - smoothstep(.25, .7, fx / .0130); o.tone *= 1. - .13 * s0 * line((fract(y / .0021) - .5) * .0021, .00016, fy) - .16 * s1 * line((fract(x / .0260 + id * 5.) - .5) * .0260, .00022, fx);
  return o;
}
`
const cityShader = shroud => `#version 300 es
precision highp float; precision highp sampler2DShadow;${shroud}${rooms}${fronts}
uniform sampler2D front, view0, view1, view2, view3, view4, noise; uniform sampler2DShadow shade; uniform mat4 beam[2]; uniform float gain[6], plain, mist, glow, t, calm, trust, way; uniform vec3 air, cloud, cool, wash, beamed, side; uniform vec4 lamp, moon, veil, key; uniform vec3 spill, seen, rim, back;
in vec3 at[5]; in vec3 face, base, model; in vec4 wa; in vec3 wb; flat in vec2 made; flat in float drawn; in float near; in vec4 grid; out vec4 o;
const vec3 sun = vec3(${sun.map(v => v.toFixed(5))});
float lit(vec3 n) {
  bool top = model.y > .845 && length(model.xz) < .19; vec3 v = model + n * (top ? .0007 : .0032); vec3 s = ((top ? beam[1] : beam[0]) * vec4(v, 1)).xyz * .5 + .5; if (min(s.x, s.y) < 0. || max(s.x, s.y) > 1.) return 1.;
  s.x = s.x * .5 + (top ? .5 : 0.); s.z -= top ? .0003 : .0008; vec2 e = vec2(.5, 1.) / ${grid}.; return (texture(shade, s + vec3(-e.x * .4, -e.y * .9, 0)) + texture(shade, s + vec3(e.x * .9, -e.y * .4, 0)) + texture(shade, s + vec3(e.x * .4, e.y * .9, 0)) + texture(shade, s + vec3(-e.x * .9, e.y * .4, 0))) * .25;
}
// 砌缝：u 是砖的格子，w 是缝有多宽；离远了自己淡掉，不闪
float joint(vec2 u, vec2 w) { vec2 f = fwidth(u), e = abs(fract(u) - .5), k = smoothstep(.5 - w - f, .5 - w * .5, e) * (1. - smoothstep(.22, .55, f)); return max(k.x, k.y); }
void main() {
  vec3 n = normalize(cross(dFdx(model), dFdy(model))) * way;
  vec4 f = vec4(0); vec3 c = vec3(0), carved = vec3(0); float g = 0., blur = 0.;
  if (drawn > .5) { // 有画可取的材料
  // 城墙的画放大以后会糊：放得越大，越只借它的大块颜色，细处用现画的
  vec2 grain0 = fwidth(at[1].xy / at[1].z) * vec2(1080., 1920.); blur = made.x < .5 ? smoothstep(1.5, .60, max(grain0.x, grain0.y)) : 0.; float b = mix(-.5, 2.8, blur);
  f = texture(front, face.xy / face.z, b + .5); float g0 = wa.x * wa.x * gain[0] * smoothstep(.55, .95, f.a), g1 = wa.y * wa.y * gain[1], g2 = wa.z * wa.z * gain[2], g3 = wa.w * wa.w * gain[3], g4 = wb.x * wb.x * gain[4], g5 = wb.y * wb.y * gain[5];
  g = g0 + g1 + g2 + g3 + g4 + g5; c = f.rgb / max(f.a, .01) * g0 + texture(view0, at[0].xy / at[0].z, b).rgb * g1 + texture(view1, at[1].xy / at[1].z, b).rgb * g2 + texture(view2, at[2].xy / at[2].z, b).rgb * g3 + texture(view3, at[3].xy / at[3].z, b).rgb * g4 + texture(view4, at[4].xy / at[4].z, b).rgb * g5;
  if (blur > .02) { vec4 h = texture(front, face.xy / face.z, -.5); carved = h.rgb / max(h.a, .01) * g0 + texture(view0, at[0].xy / at[0].z, -.5).rgb * g1 + texture(view1, at[1].xy / at[1].z, -.5).rgb * g2; carved /= max(g0 + g1 + g2, 1e-5); } }
  // 沿着墙面横着量、竖着量；平地上绕着城轴量
  float r = length(model.xz), flatness = step(.72, abs(n.y)); vec2 u = flatness > .5 ? vec2(atan(model.x, model.z) * r, r) : vec2(dot(model, normalize(vec3(n.z, 0., -n.x))), model.y);
  float rough = texture(noise, u * vec2(3.1, 3.7) + model.y * .7).r * .5 + texture(noise, u * 11. + .3).g * .5, fine = texture(noise, u * 47.).r, streak = texture(noise, vec2(u.x * 17., u.y * 1.3)).b;
  float sort = made.x, tex = .82 + .36 * rough, tint = 0., leaf = 0.; vec3 street = vec3(0); Front wall = Front(1., 0., 0., vec4(0)); float H = grid.y * .06, share = 0.;
  if (sort < .5) { float R = floor(grid.z * 255. + .5) / 255. * .6, id = floor(grid.w * 255. + .5) / 255., a = atan(model.x, model.z), big = texture(noise, vec2(a * 1.9, model.y * 6.3)).r;
    if (flatness < .5) { share = lamp.w * zone(model, noise); vec3 along = normalize(vec3(n.z, 0., -n.x)); if (H > .0008) wall = front_(R > .001 ? a * R : dot(model, along), grid.x, H, id, R > .001 ? 1. : .5, dot(sun, along), share); tex = (.80 + .40 * rough) * (.86 + .28 * big) * (.80 + .34 * streak) * wall.tone; tint = big - .5; }
    else { // 平台：靠墙发暗，外沿一道矮护栏；地面是一块块铺装，有的地方种了草木
      float e = grid.x, edge = fwidth(e) + 1e-5, up0 = R > .001 ? 1. : 0.; vec2 b = vec2(a * r, r) / .0058, big0 = vec2(a * r, r) / .031; float close0 = 1. - smoothstep(.25, .7, max(fwidth(b.x), fwidth(b.y)));
      tex = (.74 + .34 * rough) * (.84 + .30 * big) * (1. - .16 * joint(b, vec2(.05)) * close0 - .14 * joint(big0, vec2(.018))) * (1. + .16 * close0 * (texture(noise, floor(b) * .137).r - .5)); leaf = up0 * smoothstep(.56, .66, texture(noise, vec2(a * 4.3, r * 9. + model.y * 3.)).g + .25 * (texture(noise, u * 31.).r - .5)) * smoothstep(.10, .25, e) * smoothstep(.86, .72, e);
      tex *= 1. + up0 * (.34 * smoothstep(.94 - edge, .94 + edge, e) - .42 * smoothstep(.85 - edge, .87, e) * smoothstep(.94 + edge, .94 - edge, e)); tex *= mix(1., .55 + .7 * texture(noise, u * 67.).g, leaf);
      if (up0 * lamp.r > 0.) { // 夜里平台外沿一排街灯，灯下一小圈光；远了一盏盏连成一条淡淡的光带
        float gap = mix(.0100, .0170, fract(id * 41.)), x = a * R / gap, W = min(fwidth(r) / edge, .06), k = pick(vec2(floor(x), id * 255.)), step0 = fwidth(a * R) + 1e-6, lit0 = step(k, .10 + .95 * lamp.w * zone(model, noise)) * step(.0040, W) * mix(.35, 1.30, fract(k * 7.7)); vec2 d = vec2((fract(x) - .30 - .40 * fract(k * 23.)) * gap, (e - mix(.62, .82, fract(k * 5.3))) * W);
        float show = 1. - smoothstep(.0030, .0070, step0), far0 = exp(-d.y * d.y / 4.4e-6) * .22, pool = mix(far0, exp(-dot(d, d) / 7e-6), show) + .16 * mix(.4, exp(-d.x * d.x / 1.4e-5), show) * exp(-d.y * d.y / 3e-5), core = .75 * show * smoothstep(.00034 + step0 * .55, .00012, length(d));
        street = lit0 * (vec3(1., .54, .20) * pool * .50 + vec3(1., .76, .42) * core); } } }
  else if (sort < 1.5) { vec2 b = vec2(u.x / .0009, model.y / .0008); b.x += .5 * mod(floor(b.y), 2.); float near = 1. - smoothstep(.3, .9, max(fwidth(b.x), fwidth(b.y))); tex *= (.74 + .60 * texture(noise, floor(model.xz * 190.) * .0371).r) * (1. + near * (.34 * (fract(b.y) - .55) + .22 * (texture(noise, floor(b) * .171).r - .5))); }
  else if (sort < 2.5) { vec2 b = u / vec2(.027, .021); float each = texture(noise, floor(b) * .193).r - .5; tex *= (1. - .26 * joint(b, vec2(.018, .022))) * (1. + .22 * each) * (.90 + .20 * fine) * mix(1., .82 + .34 * streak, 1. - flatness); vec2 d = (abs(fract(b) - .5) - vec2(.43, .42)) * vec2(.027, .021); tex *= 1. - .22 * smoothstep(.0011, .0006, length(d)) * (1. - smoothstep(.0004, .0010, fwidth(u.x))); tint = each; }
  else if (sort > 6.5) { float a = atan(model.x, model.z); tex *= (.88 + .24 * texture(noise, vec2(a * 31., r * 2.1)).b) * (.93 + .14 * fine) * (1. - .16 * joint(vec2(a * 22.918 + .5, r / .0225), vec2(.010, .040))); }
  else if (sort > 3.5) tex *= .93 + .14 * fine;
  // 天光从上面来，角落里暗；太阳照到的地方暖，照不到的地方冷
  float s = max(dot(n, sun), 0.), on = s > 0. ? s * lit(n) : 0., open = wb.z * wb.z * .72 + wb.z * .28;
  vec3 light = ((.72 + .12 * n.y + .62 * max(-n.y, 0.)) * mix(.36, 1., open) * mix(cool, vec3(1), .25) + on * beamed + max(dot(n, vec3(-.76, .42, .50)), 0.) * open * side); light = mix(light, vec3(dot(light, vec3(.36, .46, .18))), .75 * smoothstep(.03, .12, base.r - base.b)); vec3 stone = mix(base, base * vec3(.66, .84, .57), leaf) * light * tex * (1. + vec3(.10, .01, -.09) * tint);
  // 夜里从高处看：石头失去颜色，只剩月光的冷；红墙还认得出红。灯光另外加，照到哪里哪里暖
  float high = 1. - trust, red = smoothstep(.03, .12, base.r - base.b);
  stone = mix(stone, dot(stone, vec3(.3, .59, .11)) * moon.rgb, moon.a * high * (1. - .72 * red));
  if (sort < 2.9 || sort > 3.1 && sort < 7.5) { vec3 warmth = mix(vec3(dot(base, vec3(.36, .46, .18))), base, .5 + .3 * red) * tex * spill * near * near * (r > .50 ? .25 + near : 1.) * (drawn > .5 ? high : 1.) * (model.y > .845 || r > .50 ? 1. : .15 + .85 * zone(model, noise)); stone = r > .50 ? stone * (1. - .45 * near * min(spill.r, 1.)) + warmth * vec3(1.15, .84, .50) / (1. + 1.2 * warmth.r) : stone + warmth; } // 长臂上一盏灯照亮一小圈路，圈外还是月光
  if (sort > 7.5) stone = vec3(1., .90, .68);
  if (abs(sort - 2.2) < .1) stone *= mix(vec3(1), vec3(.74, .80, .86), trust); // 裙边平视时用画上的颜色，护板跟着沉下来
  if (sort == 3.) { // 窗：灯在屋里偏下的地方，越靠边越暗；近看有窗格，有的拉着半截帘子
    vec4 lit0 = room(made.y, lamp.w * zone(model, noise)); float id = made.y * 7.31, kind = fract(id * 13.3); vec2 w = vec2(wb.z, near), f = fwidth(w), q = (w - vec2(.38 + .24 * fract(id * 2.3), .36)) * vec2(1.25, 1.15);
    float close = 1. - smoothstep(.07, .24, max(f.x, f.y)), spot = exp(-dot(q, q) * 4.2), inner = mix(.80, .30 + .95 * spot, .35 + .65 * close);
    vec2 bar = abs(w - vec2(.5, w.y < .54 ? .36 : .70)); inner *= 1. - .78 * close * max(smoothstep(.055 + f.x, .030, bar.x), smoothstep(.030 + f.y, .016, bar.y)); inner *= mix(1., smoothstep(-.02, .13, min(min(w.x, 1. - w.x), min(w.y, 1. - w.y))), .75 * close);
    if (kind < .34) inner *= 1. - .62 * smoothstep(-f.y, f.y, w.y - .50 - .3 * kind);
    float l = lit0.a * inner * (1. + .05 * sin(t * (.6 + fract(id * 9.7)) + id * 40.)); stone = base * (.42 + .30 * w.y) + (lit0.rgb * l + vec3(.34, .30, .20) * smoothstep(.62, 1.25, l)) * lamp.r; }
  float sure = max(trust, step(sort, .5) * smoothstep(.62, .40, abs(n.y))) * smoothstep(0., .05, max(max(max(wa.x * wa.x * smoothstep(.55, .95, f.a) * gain[0], wa.y * wa.y), max(wa.z * wa.z, wa.w * wa.w)), max(wb.x * wb.x, wb.y * wb.y)));
  c /= max(g, 1e-5);
  // 城墙上的画远看好，近看糊：镜头一升高，就只借它的颜色，砌缝和光影用现画的
  if (sort < .5) { float warm0 = smoothstep(.015, .13, c.r - c.b) * step(.001, lamp.r) * step(.9, lamp.w); c = mix(c, stone, max(warm0 * max(blur, .62), .36 * high)); c *= mix(1., clamp(tex * 1.12, .35, 1.7), max(blur * (1. - flatness * .5), .8 * high));
    vec3 cut = max(carved - c - .10, 0.); c += cut * blur * step(H, .0008) * smoothstep(.02, -.06, carved.r - carved.b) * 1.1; } // 画上的白色花纹留着
  c = mix(stone, c, sure);
  if (sort < .5) { c = mix(c, base * light * .22, wall.open * .92); c += (wall.fire.rgb * wall.fire.a * 1.05 + vec3(.34, .30, .20) * smoothstep(.7, 1.3, wall.fire.a)) * lamp.r + wall.fire.rgb * wall.glow * c * 1.5 * lamp.r + street * lamp.r * (.55 + .45 * tex); }
  c = mix(c, mix(pow(c, vec3(.86)), air, .10), plain);
  if (glow > 0.) c *= 1. + glow * smoothstep(.05, .35, c.r - c.b) * (texture(noise, model.xy * 5. + t * .11).g - .4) * step(sort, 2.5);
  if (veil.a > 0.) c = mix(c, veil.rgb, high * (1. - exp(-max(1. / gl_FragCoord.w - .45, 0.) * veil.a)) * (sort == 3. ? .6 : 1.));
  // 画是平光的：太阳照到的一面提亮，背光的一面压下去；轮廓上带一线身后的天光
  { float r1 = max(trust, .35) * step(sort, 7.4), edge = 1. - abs(dot(n, normalize(seen - model))); c *= 1. + r1 * (key.rgb * on - key.a * (1. - on) * mix(1., open, .4)); c += rim * edge * edge * smoothstep(-.15, .70, dot(n, back)) * (.25 + .75 * open) * r1 * step(.5, plain + 1.); }
  c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, calm) * wash; if (mist > 0.) c = mix(c, cloud, mist * shroud(vec2(model.x, model.y + model.z * .12), t, noise));
  o = vec4(c, 1);
}`
// 光晕：每扇亮着的窗、每盏灯外面一圈柔光，被挡住的灯没有
const haloVertex = `#version 300 es
precision highp float; ${rooms}
layout(location=0) in vec3 p; layout(location=1) in vec2 k; uniform mat4 lens; uniform sampler2D noise; uniform float px, share, t; uniform vec3 seen; out vec4 c; out float core;
void main() {
  vec3 v = p / ${scale}.; float lamp = step(k.y, .001), wide = lamp > .5 ? .0135 : .0030 + k.y * .030 * 1.5; vec4 l = lamp > .5 ? vec4(1., .72, .38, .80) : room(k.x, share * zone(v, noise)) * vec4(1, 1, 1, .20);
  vec3 to = seen - v; float d = length(to); gl_Position = lens * vec4(v + to / d * (lamp > .5 ? .0022 : .0034), 1); float size = 2. * wide * px / max(gl_Position.w, .01);
  // 太小的灯放大到看得见，同时按面积变淡，远处不会一闪一闪
  float s = clamp(size, 2.5, 220.); c = vec4(l.rgb, l.a * min(1., size * size / (s * s)) * (1. + .06 * sin(t * (1. + k.x * 3.) + k.x * 90.))); core = lamp * (1. - smoothstep(.45, .85, to.y / d)); gl_PointSize = s; if (l.a <= 0.) gl_Position = vec4(2, 2, 2, 1);
}`
const haloShader = `#version 300 es
precision highp float; in vec4 c; in float core; uniform float amount; out vec4 o;
void main() { float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; float g = (1. - r) * (1. - r), a = (g * g * .75 + g * .25) * c.a; o = vec4(c.rgb * a + vec3(.5, .45, .3) * core * exp(-r * r * 90.) * c.a, 0.) * amount; }`
/** 解开形状文件。 */
export async function unpack(response) {
  const raw = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const [n,m,main,many] = new Uint32Array(raw,0,4), all = new Uint8Array(raw,16), points = new Int16Array(n*4), seen = new Uint8Array(n*8), warm = all.slice(12*n,13*n), grid = new Uint8Array(n*4), order = new Uint32Array(m), pause = () => new Promise(done => setTimeout(done))
  for (let c = 0; c < 3; c++) for (let i = 0, v = 0; i < n; i++) { const z = all[c*n+i] | all[(c+3)*n+i]<<8; v += (z>>>1)^-(z&1); points[i*4+c] = v }
  await pause() // 一段一段地拆，手机上不会卡住一下
  for (let c = 0; c < 3; c++) for (let i = 0; i < n; i++) { const b = all[(6+c)*n+i]; seen[i*8+c*2] = (b&15)*17; seen[i*8+c*2+1] = (b>>4)*17 }
  for (let c = 0; c < 4; c++) for (let i = 0; i < n; i++) grid[i*4+c] = all[(13+c)*n+i]
  for (let i = 0; i < n; i++) { seen[i*8+7] = all[9*n+i]; seen[i*8+6] = all[10*n+i]; points[i*4+3] = all[11*n+i] }
  await pause()
  for (let i = 0, top = 0, at = 17*n; i < m; i++) { const v = top-(all[at+i] | all[at+m+i]<<8 | all[at+2*m+i]<<16); order[i] = v; if (v === top) top++ }
  return {points, seen, warm, grid, order, main, spots:all.slice(17*n+3*m,17*n+3*m+8*many)}
}

const multiply = (a,b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k*4+r]*b[c*4+k]; o[c*4+r] = s } return o }
/** 镜头矩阵。fx、fy 是焦距，cx、cy 是画面中心，都以半个画面为单位。 */
function matrix(shot, fx, fy, cx = 0, cy = 0, lift = 0) {
  const {x,y,z} = axes(shot), f = shot.from, dot = v => -(v[0]*f[0]+v[1]*(f[1]-lift)+v[2]*f[2])
  const look = [x[0],y[0],-z[0],0, x[1],y[1],-z[1],0, x[2],y[2],-z[2],0, dot(x),dot(y),-dot(z),1]
  return multiply([fx,0,0,0, 0,fy,0,0, -cx,-cy,(far+near)/(near-far),-1, 0,0,2*far*near/(near-far),0],look)
}
const smooth = (a,b,x) => { x = Math.min(1,Math.max(0,(x-a)/(b-a))); return x*x*(3-2*x) }

export function createCity(gl, program, noise, shroud) {
  const city = program(cityShader(shroud),cityVertex), halo = program(haloShader,haloVertex), range = program(depthShader,rangeVertex), eyes = stops.map(p => { const l = lens(p.fov); return matrix(p,l*16/9,l) })
  let body = null
  const dark = gl.createTexture(), lamps = gl.createFramebuffer(), beams = boxes.map(beam)
  gl.bindTexture(gl.TEXTURE_2D,dark); gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT16,grid*2,grid)
  for (const [key,value] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D,key,value)
  /** 从太阳那边看一眼城，记下哪里先挡住光。 */
  function cast() {
    const [x,y,w,h] = gl.getParameter(gl.VIEWPORT), before = gl.getParameter(gl.FRAMEBUFFER_BINDING)
    gl.bindFramebuffer(gl.FRAMEBUFFER,lamps); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,dark,0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE)
    gl.useProgram(range.id); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.bindVertexArray(body.id)
    beams.forEach((b,i) => { gl.viewport(i*grid,0,grid,grid); gl.enable(gl.SCISSOR_TEST); gl.scissor(i*grid,0,grid,grid); gl.uniformMatrix4fv(range.at.lens,false,b); gl.drawElements(gl.TRIANGLES,body.main,gl.UNSIGNED_INT,0) })
    gl.disable(gl.SCISSOR_TEST); gl.enable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER,before); gl.viewport(x,y,w,h)
  }
  function shape({points, seen, warm, grid, order, main, spots}) {
    body = {id:gl.createVertexArray(), count:order.length, main, halo:gl.createVertexArray(), spots:spots.length/8}
    gl.bindVertexArray(body.halo); gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,spots,gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.SHORT,false,8,0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,2,gl.UNSIGNED_BYTE,true,8,6)
    gl.bindVertexArray(body.id)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,4,gl.SHORT,false,8,0)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,seen,gl.STATIC_DRAW)
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,4,gl.UNSIGNED_BYTE,true,8,0); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2,4,gl.UNSIGNED_BYTE,true,8,4)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,warm,gl.STATIC_DRAW); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3,1,gl.UNSIGNED_BYTE,true,1,0)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,grid,gl.STATIC_DRAW); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4,4,gl.UNSIGNED_BYTE,true,4,0)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,order,gl.STATIC_DRAW)
    gl.bindVertexArray(null); cast()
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
  function drawCity(cam, part, set, look, time, power, plain, mist, full = true) {
    gl.useProgram(city.id); const at = city.at
    gl.uniformMatrix4fv(at.lens,false,cam.city); eyes.forEach((e,i) => gl.uniformMatrix4fv(at['eye[' + i + ']'] || gl.getUniformLocation(city.id,'eye[' + i + ']'),false,e))
    // 镜头朝哪个方向看城，就多用从那个方向画的那张
    const here = toward(cam.seen), gain = painted.map((v,i) => (i ? .012 : .002)+Math.exp(-((Math.acos(Math.min(1,v[0]*here[0]+v[1]*here[1]+v[2]*here[2]))/.24)**2)))
    gl.uniform1fv(at['gain[0]'],gain); gl.uniform4fv(at['tone[0]'],set.tone); beams.forEach((b,i) => gl.uniformMatrix4fv(at['beam[' + i + ']'] || gl.getUniformLocation(city.id,'beam[' + i + ']'),false,b)); gl.uniform4fv(at.lamp,look.lamp);
    // 镜头升到城顶以后，换成 over 里那套光
    const high = smooth(.10,.70,cam.seen[1]), over = look.over ?? {}, blend = key => look[key].map((v,i) => v+((over[key]?.[i] ?? v)-v)*high)
    gl.uniform3fv(at.beamed,blend('beam')); gl.uniform3fv(at.side,blend('side')); gl.uniform3fv(at.cool,blend('cool')); gl.uniform1f(at.trust,1-high); gl.uniform4fv(at.moon,over.moon ?? [1,1,1,0]); gl.uniform4fv(at.veil,over.veil ?? [0,0,0,0]); gl.uniform3fv(at.spill,look.spill ?? [0,0,0]); gl.uniform3fv(at.air,look.air); gl.uniform4fv(at.key,look.key ?? [0,0,0,0]); gl.uniform3fv(at.rim,look.rim ?? [0,0,0]); gl.uniform3fv(at.back,toward(look.back ?? [0,.3,-1])); gl.uniform3fv(at.seen,cam.seen); gl.uniform3fv(at.cloud,look.foam);
    gl.uniform1f(at.way,cam.way ?? 1); gl.uniform1f(at.plain,plain); gl.uniform1f(at.mist,mist); gl.uniform1f(at.calm,look.steel[3]); gl.uniform3fv(at.wash,look.steel.slice(0,3)); gl.uniform1f(at.glow,look.glow*power); gl.uniform1f(at.t,time)
    bind(0,noise,at.noise); bind(1,set.castle,at.front); bind(2,dark,at.shade); set.views.forEach((v,i) => bind(4+i,v,at['view' + i]))
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND)
    gl.bindVertexArray(body.id); gl.drawElements(gl.TRIANGLES,full ? body.count : body.main,gl.UNSIGNED_INT,0)
    if (full && look.halo) {
      gl.useProgram(halo.id); const at = halo.at; gl.uniformMatrix4fv(at.lens,false,cam.city); gl.uniform3fv(at.seen,cam.seen); gl.uniform1f(at.px,cam.fy*gl.drawingBufferHeight/2); gl.uniform1f(at.share,look.lamp[3]); gl.uniform1f(at.t,time); gl.uniform1f(at.amount,look.halo); bind(0,noise,at.noise)
      gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); gl.bindVertexArray(body.halo); gl.drawArrays(gl.POINTS,0,body.spots); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(true)
    }
    gl.enable(gl.BLEND); gl.disable(gl.DEPTH_TEST)
  }
  /** 只量城离镜头多远，给云海用。 */
  function drawRange(cam) {
    gl.useProgram(range.id); gl.uniformMatrix4fv(range.at.lens,false,cam.city)
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND)
    gl.bindVertexArray(body.id); gl.drawElements(gl.TRIANGLES,body.main,gl.UNSIGNED_INT,0)
    gl.enable(gl.BLEND); gl.disable(gl.DEPTH_TEST)
  }
  /** 水里的倒影：同一座城上下翻过来，水面在 level 那么高。 */
  const mirror = (cam, level) => ({...cam, way:-1, city:multiply(cam.city,[1,0,0,0, 0,-1,0,0, 0,0,1,0, 0,2*level,0,1])})
  /** 城绕着自己的正中转一点，远近不变。x、y、z 是转轴，angle 是转多少。 */
  function tip(cam, [x,y,z], angle) {
    if (!angle) return cam
    const c = Math.cos(angle), s = Math.sin(angle), k = 1-c, h = .04, v = [cam.seen[0],cam.seen[1]-h,cam.seen[2]]
    const m = [c+x*x*k,x*y*k+z*s,x*z*k-y*s,0, x*y*k-z*s,c+y*y*k,y*z*k+x*s,0, x*z*k+y*s,y*z*k-x*s,c+z*z*k,0, h*(z*s-x*y*k),h*(1-c-y*y*k),-h*(x*s+y*z*k),1]
    return {...cam, city:multiply(cam.city,m), seen:[0,1,2].map(i => m[i*4]*v[0]+m[i*4+1]*v[1]+m[i*4+2]*v[2]+(i === 1 ? h : 0))}
  }
  /** angle：城朝镜头这边正过来多少，上沿往前、底往后，看过去就是平视。lean：左右轻轻歪一点。 */
  function stand(cam, angle, lean = 0) {
    const [a,,b] = cam.x, n = Math.hypot(a,b)
    return tip(tip(cam,[-b/n,0,a/n],lean),[a/n,0,b/n],angle)
  }
  /** 首页第一屏的倒影：整张画面沿着水天线翻下来。line 是那条线，画面正中是 0，上沿是 1。 */
  const flip = (cam, line) => ({...cam, way:-1, city:multiply([1,0,0,0, 0,-1,0,0, 0,0,1,0, 0,2*line,0,1],cam.city)})
  return {shape, camera, mirror, flip, stand, drawCity, drawRange, ready:() => Boolean(body)}
}
