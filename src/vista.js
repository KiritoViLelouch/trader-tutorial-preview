// 开场的远眺：站在悬崖边，隔着一片林海望浮空城。点一下，镜头离开悬崖，掠过林海，穿过云层，落到首页。
// 底图是一张画：天、云、雾和林海在同一种光里；城、近处的云、悬崖各是一层。往前飞时，林海按远近一段一段地铺过来。
import {hang, plateChunk, plates} from './air.js'
const near = (a,b,x) => { x = Math.min(1,Math.max(0,(x-a)/(b-a))); return x*x*(3-2*x) }
const soft = (a,b,x) => { x = Math.min(1,Math.max(0,(x-a)/(b-a))); return x*x*x*(x*(6*x-15)+10) }

/** 点下去以后第 t 秒，镜头在哪里。时间到 hold 时云最厚，首页的图还没到齐就停在云里等。 */
export const cue = {hold:3.5, words:5.9, end:7.6}
export function flight(t) {
  const go = Math.max(0,t), u = Math.min(1,Math.max(0,(go-3.5)/(cue.end-3.5)))
  return {
    travel:3.1*(Math.min(go,4)/3.8)**2.4,
    // 离开崖边时先低头看一眼林海，再抬起来迎着城
    pitch:-.050*soft(.1,1.7,go)+.195*soft(1.4,3.7,go), roll:-.040*near(.3,1.5,go)+.066*near(1.5,2.9,go)-.026*near(2.9,3.7,go),
    zoom:1+.20*soft(1.2,3.8,go), clear:near(.4,2.6,go), white:near(2.45,3.42,go)*(1-soft(3.5,5.5,go)),
    home:go >= 3.5, tone:near(3.5,4.6,go), close:(1-u)**2.5, leave:near(0,.7,go), bars:near(.05,.9,go)*(1-soft(5.7,6.9,go))
  }
}

// 底图的取景：eye 是地平线在屏幕上的高度，cliff 是悬崖那一层在图上的四边，castle 是城的中心和大小（都以图高为单位，从地平线正中量起）
const frames = {
  phone: {eye:.585, tilt:1, castle:[-.005,-.222,.452], cliff:{day:[.3775,.7245,1,1], dusk:[.3831,.7452,1,1], night:[.3605,.7416,1,1]}, flock:[
    {s:1, x:.17, y:-.105, w:.30, d:9, v:.0010, o:.70}, {s:0, x:-.19, y:-.080, w:.28, d:9, v:.0012, o:.75},
    {s:4, x:-.10, y:-.325, w:.30, d:5.4, v:.0022, o:.92}, {s:5, x:.13, y:-.262, w:.24, d:5.2, v:.0026, o:.90},
    {s:3, x:-.19, y:-.085, w:.27, d:5.0, v:.0024, o:.95}, {s:1, x:.20, y:-.062, w:.30, d:4.8, v:.0020, o:.95}, {s:3, x:-.03, y:-.030, w:.25, d:4.4, v:.0028, o:.85},
    {s:6, x:-.10, y:-.030, w:.60, d:3.3, v:0, o:0, p:1}, {s:0, x:.14, y:-.060, w:.42, d:3.1, v:0, o:0, p:1}, {s:3, x:-.06, y:.020, w:.40, d:2.9, v:0, o:0, p:1}],
    haze:[{x:.02, y:-.020, w:.95, h:.060, o:.62}, {x:-.05, y:-.060, w:.50, h:.050, o:.42}, {x:.09, y:-.215, w:.46, h:.040, o:.38}, {x:-.05, y:.030, w:1.05, h:.050, o:.45}]},
  desktop: {eye:.600, tilt:1.4, castle:[-.10,-.330,.700], cliff:{day:[.5464,.5104,1,1], dusk:[.5434,.5163,1,1], night:[.5412,.5677,1,1]}, flock:[
    {s:1, x:.36, y:-.140, w:.42, d:9, v:.0010, o:.70}, {s:0, x:-.50, y:-.120, w:.40, d:9, v:.0012, o:.75}, {s:2, x:.13, y:-.070, w:.24, d:9, v:.0011, o:.70},
    {s:5, x:-.30, y:-.430, w:.36, d:5.3, v:.0020, o:.92}, {s:4, x:.12, y:-.350, w:.32, d:5.2, v:.0026, o:.90},
    {s:3, x:-.34, y:-.135, w:.36, d:5.0, v:.0024, o:.95}, {s:1, x:.13, y:-.100, w:.38, d:4.8, v:.0020, o:.95}, {s:3, x:-.12, y:-.050, w:.32, d:4.4, v:.0028, o:.85},
    {s:6, x:-.24, y:-.050, w:.90, d:3.3, v:0, o:0, p:1}, {s:0, x:.28, y:-.090, w:.62, d:3.1, v:0, o:0, p:1}, {s:3, x:-.02, y:.020, w:.60, d:2.9, v:0, o:0, p:1}],
    haze:[{x:-.10, y:-.030, w:1.70, h:.095, o:.80}, {x:-.22, y:-.090, w:.90, h:.070, o:.50}, {x:.02, y:-.280, w:.70, h:.050, o:.36}, {x:-.05, y:.035, w:1.9, h:.060, o:.42}]}
}
// 八朵画出来的云在 clouds.webp 里的位置
const sheet = Object.assign([[.0113,.0059,.4839,.3548],[.5039,.0951,.987,.3574],[.0443,.3581,.4696,.623],[.5117,.4668,.9735,.5892],[.066,.6732,.4457,.7617],[.5273,.6556,.9479,.765],[.0408,.834,.4783,.9661],[.6241,.8223,.8733,.9603]],{ratio:2/3})
// rays 是从城背后透出来的光，lamps 是窗里的灯
const casts = {
  day: {lit:[1,1,1], mid:[.80,.86,.97], shade:[.56,.66,.86], haze:[.60,.72,.92], foam:[.90,.94,1], sun:[.24,.22,.17], thick:.56, bits:[1,1,.96], rays:.55, lamps:0, rim:[.24,.25,.26], mist:.30, cliff:[.96,.98,.98]},
  dusk: {lit:[1,.74,.58], mid:[.92,.42,.52], shade:[.40,.16,.42], haze:[.70,.30,.50], foam:[1,.62,.62], sun:[.30,.15,.07], thick:.50, bits:[1,.72,.36], rays:.50, lamps:.35, rim:[.62,.30,.14], mist:.26, cliff:[1,.92,.94]},
  night: {lit:[.64,.75,1], mid:[.23,.35,.68], shade:[.060,.115,.33], haze:[.115,.23,.52], foam:[.36,.52,.86], sun:[.020,.055,.13], thick:.46, bits:[.92,1,.42], rays:0, lamps:1, rim:[.16,.28,.62], mist:.24, cliff:[.66,.74,.94]}
}
const far = 6.6, edge = .42, lap = 1.15

const head = `#version 300 es
precision highp float;
uniform sampler2D noise; uniform vec2 eye, turn, span; uniform float t; in vec2 q; out vec4 o;
vec4 N(vec2 u) { return texture(noise, u); }
float lum(vec3 c) { return dot(c, vec3(.3, .59, .11)); }`
// 画面上的点换成底图的单位：原点是地平线正中，1 是一张底图的高
const landTop = `#version 300 es
in vec2 p; out vec2 q; void main() { q = p; gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0, 1); }`
const landShader = head + plateChunk + `
uniform float travel, blur, side, mist, rays; uniform vec3 foam, sun; uniform vec2 glow;
vec3 forest(float x, float d, float go) { float z = d + go; return texture(plate, vec2(.5 + (x + side) / z / plateAt.y, plateAt.x + (1. - plateAt.x) / z)).rgb; }
void main() {
  vec2 r = (q - eye) * span; r = vec2(r.x * turn.x + r.y * turn.y, r.y * turn.x - r.x * turn.y); vec3 c;
  float away = abs(r.y), speck = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
  if (r.y <= 0.) c = heaven(vec2(.5 + r.x / plateAt.y, plateAt.x + r.y), 0.);
  else {
    float d = (1. - plateAt.x) / max(r.y, .0004), x = r.x * d; c = vec3(0);
    // 同一片林海每飞过一段就接上新的一段，接的时候叠一下，树冠不会被越拉越长
    float n0 = floor(travel / ${lap}), a = travel - n0 * ${lap}, k = n0 < .5 ? 0. : 1. - smoothstep(0., .42, a);
    for (int i = 0; i < 5; i++) { float b = blur * (float(i) - 2.) * .2; vec3 one = forest(x, d, max(a + b, 0.)); if (k > 0.) one = mix(one, forest(x, d, a + ${lap} + b), k); c += one * .2; }
    float z = d + travel, near0 = smoothstep(.9, 3., d);
    // 云影慢慢扫过树冠，雾在林间漫过去
    c *= 1. - .20 * smoothstep(.48, .74, N(vec2((x + side) * .10 + t * .0045, z * .085)).b) * smoothstep(12., 3., d);
    float n = N(vec2((x + side) * .16 + t * .009, z * .21)).b * .6 + N(vec2((x + side) * .43 - t * .011, z * .55 + .3)).r * .4;
    c = mix(c, foam, mist * smoothstep(.48, .80, n + .06 * near0));
  }
  c = mix(c, foam, .16 * exp(-away / .012)); vec2 g = r - glow; float s = dot(g, g);
  // 城背后的光：近处一团，往外一道一道
  float an = atan(g.x, -g.y), beam = N(vec2(an * .62 + t * .0030, .23)).b * .6 + N(vec2(an * 1.55 - t * .0045, .71)).r * .4;
  c += sun * ((exp(-s * 14.) + .5 * exp(-s * 3.2)) * (.90 + .10 * sin(t * .23)) + rays * smoothstep(.46, .72, beam) * exp(-s * 5.5) * smoothstep(.0, .05, s)) * (1. - c * .55);
  o = vec4(c + speck, 1);
}`
const pieceTop = `#version 300 es
in vec2 p; uniform vec4 box; uniform vec2 eye, turn, span; out vec2 q, spot;
void main() { q = p; vec2 r = mix(box.xy, box.zw, p); spot = r; r = vec2(r.x * turn.x - r.y * turn.y, r.y * turn.x + r.x * turn.y); vec2 s = eye + r / span; gl_Position = vec4(s.x * 2. - 1., 1. - s.y * 2., 0, 1); }`
const pieceShader = head + `
uniform sampler2D tex; uniform vec4 src; uniform float kind, alpha, gone, seed, thick, lamps; uniform vec2 size, glow; uniform vec3 lit, mid, shade, haze, foam, bits, sun, rim, tone; in vec2 spot;
float V(vec2 u) { return N(u).b * .52 + N(u * 2.1 + .31).r * .28 + N(u * 4.7 - .17).g * .14 + N(u * 9.3 + .6).a * .06; }
void main() {
  // 流星：从右上往左下落，头亮尾淡
  if (kind > 4.5) { vec2 v = (q - vec2(0, 1)) * size, d = normalize(vec2(size.x, -size.y)); float l = length(size), a = dot(v, d) / l, w = abs(v.x * d.y - v.y * d.x) / .0013, left = 1. - clamp(a, 0., 1.), h = length(v - d * .004) / .0013;
    float k = (exp(-w * w * (1. + 3. * a)) * (pow(left, 1.6) * .9 + .1 * left) + .14 * exp(-w * .55) * left * left) * smoothstep(-.004, .004, a) * smoothstep(1., .9, a) + .9 * exp(-h * h * .7) + .10 * exp(-h * .45); o = vec4(mix(vec3(.50, .74, 1.), vec3(1., .98, .93), left * left), 0) * k * alpha; return; }
  // 空中飘的小东西：白天是草籽，夜里是萤火虫
  if (kind > 3.5) { float r = length(q - .5) * 2., a = (exp(-r * r * 9.) + .22 * exp(-r * r * 2.2) * smoothstep(1., .6, r)) * alpha; o = vec4(bits, 1) * a; return; }
  // 一缕薄雾，现算的
  if (kind > 2.5) { vec2 p = q * 2. - 1., w = q * size * vec2(.72, 1.9) + seed + t * vec2(.0070, .0010); w += (N(w * .7 + t * .0025).rg - .5) * vec2(.16, .07); float n = V(w), up = V(w + vec2(.010, .030)), fall = (1. - p.x * p.x) * (1. - p.y * p.y); fall *= fall * .4 + .6; float a = smoothstep(.14, .92, fall * (2.05 * n - .10)) * smoothstep(0., .25, fall) * alpha; o = vec4(mix(mix(shade, foam, .72), mix(lit, foam, .5), clamp(.55 + (n - up) * 3. - p.y * .3, 0., 1.)), 1) * a; return; }
  vec2 u = q; float k = 1.;
  if (kind < .5) { vec4 n = N(u * vec2(.55, .4) + seed + vec2(t * .005, 0)); u += (n.rg - .5) * (.030 + .22 * gone) * vec2(1, .8); k = smoothstep(gone * 1.5 - .5, gone * 1.5, N(u * vec2(.8, .5) + seed * 1.7).b); }
  // 风从左往右一阵一阵地过，只动草，不动石头
  if (kind > 1.5) { float g = smoothstep(.46, .10, u.y), w = N(vec2(u.x * .7 - t * .16, t * .03)).b; u.x += g * ((w - .5) * .020 + sin(t * 2.3 + u.x * 34.) * .0022 * (.4 + w)); u.y += g * (w - .5) * .006; }
  if (u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1.) discard;
  vec2 at = mix(src.xy, src.zw, u); vec4 c = texture(tex, at, -.5); if (c.a < .004) discard; vec3 g = c.rgb / c.a;
  if (kind < .5) { float l = smoothstep(.35, 1., g.r); g = l < .5 ? mix(shade, mid, l * 2.) : mix(mid, lit, l * 2. - 1.); g = mix(mix(mid, foam, .5), g, smoothstep(.15, .85, c.a)); g = mix(g, foam, .34 * smoothstep(.55, 1., u.y)); vec2 v = spot - glow; g += sun * exp(-dot(v, v) * 7.) * (.5 + 1.2 * (1. - smoothstep(.25, .95, c.a))); }
  else if (kind < 1.5) {
    // 隔着这么远，城蒙着一层空气：越往下越淡，脚埋在雾里；背后的光从边上漏过来，窗里的灯透得出来
    float warm = smoothstep(.10, .34, g.r - g.b) * smoothstep(.30, .60, g.r) * lamps, body = lum(g); g = mix(vec3(body), g, .62) * vec3(.84, .93, 1.10); g = mix(g, haze, thick * mix(.78, 1.35, smoothstep(.30, .95, u.y)));
    float open = 1. - smoothstep(.20, .80, textureLod(tex, at, 3.5).a); g += rim * open * (.15 + .90 * body); g += warm * vec3(1., .70, .34) * (.62 + .16 * sin(t * 1.3 + u.x * 90. + u.y * 60.));
    float n = N(vec2(u.x * .50 + t * .006, u.y * 1.05 - t * .001)).b * .6 + N(vec2(u.x * 1.4 - t * .008, u.y * 2.6 + .2)).r * .4;
    float hide = min(.90, (1. - gone) * (smoothstep(.56, .80, n) + .40 * smoothstep(.74, 1., u.y))); g = mix(g, foam, hide * .60); k = 1. - hide * .42;
  }
  else g = mix(vec3(lum(g)), g, .86) * tone;
  o = vec4(g, 1) * c.a * k * alpha;
}`
// 穿云：一层层云雾迎面扑来，从镜头两边掠过去；散开时先露出正中
const rushShader = head + `
uniform float amount, travel, part; uniform vec3 foam, lit, shade; uniform vec2 glow;
float puffs(vec2 r, float go) { float a = fract(go), b = fract(go + .5); return N(r * (1.5 - 1.15 * a) + floor(go) * .37).b * (1. - abs(a * 2. - 1.)) + N(r * (1.5 - 1.15 * b) + floor(go + .5) * .37 + .19).b * (1. - abs(b * 2. - 1.)); }
// 往前冲得快，云被拉成一丝一丝的：沿着从中心往外的方向多看几处，取个平均
float bank(vec2 r, float go) { float s = 0.; for (float i = -2.; i < 3.; i++) { vec2 v = r * (1. + i * .055); s += puffs(v, go) * .70 + puffs(v * 2.3 + .4, go * 1.4) * .30; } return s * .2; }
void main() {
  vec2 r = (q - eye) * span - glow; float rim = smoothstep(.0, .52, length(r * vec2(1., .8))), n = bank(r, travel), up = bank(r + vec2(-.03, -.11), travel), light = clamp(.52 + (n - up) * 1.5 - r.y * .30, 0., 1.);
  float wisp = (puffs(r * 5.2 + .7, travel * 1.8) - .5) * .20 + (N(r * 9.1 + travel * .3).a - .5) * .07;
  float a = clamp(amount * 2.3 - 1.15 + (n + wisp - .5) * 1.7 + part * (rim - .55) * 1.1 * (1. - amount), 0., 1.) * smoothstep(0., .08, amount); a = max(a, smoothstep(.90, 1., amount));
  vec3 c = mix(mix(foam, shade, .38), foam, smoothstep(.05, .50, light)); c = mix(c, lit, smoothstep(.45, 1., light) * .8); o = vec4(c, 1) * a;
}`

const roll0 = n => { const x = Math.sin(n*127.1+31.7)*43758.5453; return x-Math.floor(x) }
/** 开场天上的流星，从右上往左下落。seen 是画面半宽，above 是地平线以上有多高。 */
export function falling(time, seen, above, calm) {
  const out = []
  for (let i = 0; i < 3; i++) {
    const beat = [5.9,9.7,14.3][i], at = time/beat+i*.41, n = Math.floor(at)*7+i*101, life = .7+.6*roll0(n+2), u = ((at-Math.floor(at))-roll0(n+1)*.5)*beat/life
    if (u <= 0 || u >= 1 || roll0(n+3) > .82) continue
    const long = .10+.13*roll0(n+4), slant = .50+.32*roll0(n+5), run = u*(1.6-.6*u), tail = Math.min(run,.62)*(1-Math.max(0,(u-.7)/.3)*.7)+.02
    const x = (roll0(n+6)*1.7-.55)*seen, y = -above*(.62+.36*roll0(n+7)), c = Math.cos(slant)*long, s = Math.sin(slant)*long
    out.push({x:x-c*run, y:y+s*run, w:c*tail, h:s*tail, a:calm*Math.min(1,u*9)*(1-Math.max(0,(u-.62)/.38))**1.4*(.5+.5*roll0(n+4))})
  }
  return out
}

export function createVista(gl, program, noise, texture, flat) {
  const land = program(landShader,landTop), piece = program(pieceShader,pieceTop), rush = program(rushShader,landTop), keys = ['back','cliff','castle','cloud']
  let set = null
  function drop() { if (!set) return; for (const key of keys) gl.deleteTexture(set[key]); set = null }
  function load({name, wide, back, cliff, castle, cloud}) {
    drop()
    set = {name, wide, tall:back.height, back:texture(back,gl.MIRRORED_REPEAT), cliff:texture(cliff), castle:texture(castle), cloud:texture(cloud)}
  }
  const view = (one, {eye, turn, span}, time) => {
    const at = one.at; gl.useProgram(one.id); gl.bindVertexArray(flat)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,noise); gl.uniform1i(at.noise,0); gl.uniform1f(at.t,time)
    gl.uniform2fv(at.eye,eye); gl.uniform2fv(at.turn,turn); gl.uniform2fv(at.span,span)
    return at
  }
  const vector = (at,look,names) => { for (const key of names) gl.uniform3fv(at[key],look[key]) }

  /** 画一帧远眺。shot 是 flight 给的镜头，speed 是此刻往前的快慢，time 是站着看风景的时间。 */
  function draw({width, height, time, power, shot, speed = 0}) {
    if (!set) return
    const kind = set.wide ? 'desktop' : 'phone', frame = {...frames[kind], ...plates[kind]}, look = casts[set.name], {travel} = shot, still = power*(1-shot.leave)
    // 站在崖边时，人会微微晃动；远近几层错开一点，就有了距离
    const side = still*(Math.sin(time*.23)*.016+Math.sin(time*.11+1)*.010), bob = still*Math.sin(time*.31+.6)*.0035, breath = 1+still*(.012+.010*Math.sin(time*.17))
    const tall = Math.max(1,width/height/frame.ratio)*1.06*breath*shot.zoom, roll = shot.roll+still*Math.sin(time*.19)*.0025
    const cam = {eye:[.5,frame.eye+shot.pitch*(shot.pitch > 0 ? frame.tilt : 1)+bob], turn:[Math.cos(roll),Math.sin(roll)], span:[width/height/tall,1/tall]}
    // 窗口再宽，也看得见整座城：太高放不下时把城和身边的云一起缩小，城底的位置不变
    const [cx,cy0,cw0] = frame.castle, base = cy0+cw0*.46, size = set.wide ? Math.min(1,Math.max(.5,(frame.eye/tall*breath*shot.zoom*.965+base)/(cw0*.96))) : 1, cw = cw0*size, cy = base-cw*.46, grow = far/(far-travel)
    // 城浮在半空，一起一落，带着一点点摇
    const lift = power*(Math.sin(time*.55)*.0052+Math.sin(time*.23+1)*.0022), glow = [cx*grow,(cy+lift*.4)*grow]
    let at = view(land,cam,time)
    gl.uniform1f(at.travel,travel); gl.uniform1f(at.blur,Math.min(.5,speed*.055)); gl.uniform1f(at.side,side); gl.uniform1f(at.mist,look.mist+.30*shot.clear); gl.uniform1f(at.rays,look.rays); gl.uniform2fv(at.glow,glow); vector(at,look,['foam','sun'])
    hang(gl,at,1,{id:set.back, name:set.name, kind, tall:set.tall},tall*gl.drawingBufferHeight,power); gl.drawArrays(gl.TRIANGLE_STRIP,0,4)

    at = view(piece,cam,time); gl.uniform1i(at.tex,1); vector(at,look,['lit','mid','shade','haze','foam','bits','sun','rim']); gl.uniform2fv(at.glow,glow); gl.uniform1f(at.lamps,look.lamps); gl.uniform3fv(at.tone,look.cliff)
    const quad = (x,y,w,h,src,kind,alpha,gone = 0,seed = 0) => {
      if (alpha < .004) return
      gl.uniform4f(at.box,x-w/2,y-h/2,x+w/2,y+h/2); gl.uniform4fv(at.src,src); gl.uniform1f(at.kind,kind); gl.uniform1f(at.alpha,alpha); gl.uniform1f(at.gone,gone); gl.uniform1f(at.seed,seed); gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    }
    const all = [0,0,1,1], seen = (width/height)/tall/2, above = cam.eye[1]/tall
    if (set.name === 'night') for (const one of falling(time,seen,above,still)) { gl.uniform2f(at.size,one.w,one.h); quad(one.x+one.w/2,one.y-one.h/2,one.w,one.h,all,5,one.a) }
    const clouds = behind => frame.flock.forEach((c,i) => {
      if (c.d > far !== behind) return
      const left = c.d-travel, k = c.d/left, fit = c.d < far && !c.p ? size : 1; if (left < .12) return
      const [ax,ay,bx,by] = sheet[c.s], w = c.w*k*fit**.6, room = seen+c.w*.6, x = ((c.x+c.v*power*time+room) % (2*room)+2*room) % (2*room)-room
      // 迎面的几朵平时看不见，飞近了才从雾里长出来
      const alpha = c.p ? near(.8,2.0,travel)*near(0,.5,left) : c.o*near(0,.7,left)
      quad((c.v ? x : c.x)*k-side/c.d,(base*.5+(c.y-base*.5)*fit)*k,w,w*(by-ay)/(bx-ax)*sheet.ratio,[ax,ay,bx,by],0,alpha,c.p ? .15 : .04+.30*near(1.2,3.2,travel)*(c.d < far ? 1 : 0),i*.137+.05)
    })
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,set.cloud); clouds(true)
    gl.uniform1f(at.thick,look.thick*(1-.55*shot.clear)); gl.bindTexture(gl.TEXTURE_2D,set.castle)
    quad(cx*grow-side/far,(cy+lift)*grow,cw*grow,cw*grow,all,1,1,shot.clear*.75)
    gl.bindTexture(gl.TEXTURE_2D,set.cloud); clouds(false)
    frame.haze.forEach((c,i) => { const w = c.w*grow; gl.uniform2f(at.size,c.w,c.h); quad((c.x+still*.02*Math.sin(time*.07+i*2))*grow-side/far,(base+(c.y-base)*(c.y < base-.02 ? size : 1))*grow,w,c.h*grow*1.6,all,3,c.o*(1-.5*shot.clear),0,i*.31+.2) })

    // 悬崖就在脚边，一起步便从右下角退出去
    const step = edge-travel
    if (step > .02) {
      const k = edge/step, [a,b,c,d] = frame.cliff[set.name], x = ((a+c)/2-.5)*frame.ratio, y = (b+d)/2-frame.H, w = (c-a)*frame.ratio, h = d-b, down = shot.leave*.02*k
      // 画面比底图宽时，悬崖跟着往右靠边
      const over = Math.max(0,seen-frame.ratio/2)+.012
      gl.bindTexture(gl.TEXTURE_2D,set.cliff); quad((x+over-side*.9)*k,(y+.012)*k+down,w*k,h*k,all,2,near(.02,.10,step))
    }
    // 风里飘的草籽；夜里是萤火虫，一明一暗，绕着草尖打转
    if (still > .01) for (let i = 0; i < 16; i++) {
      const dark = set.name === 'night', run = (time*(dark ? .006 : .022+.006*(i%4))+i*.377) % 1, x = (run-.5)*seen*2.3+(dark ? .030*Math.sin(time*.31+i*1.7) : 0), y = (dark ? .07 : -.02)+.24*((i*.618)%1)-.05*Math.sin(run*5+i)+.012*Math.sin(time*(dark ? .6 : 1.3)+i*2)
      const size = (dark ? .0085 : .0046)*(1+.9*((i*.73)%1)), pulse = dark ? Math.max(0,Math.sin(time*(.9+.5*((i*.41)%1))+i*2.4))**2*.8 : .55
      quad(x,y,size,size,all,4,still*pulse*near(0,.10,run)*(1-near(.90,1,run)))
    }
  }
  /** 穿云的白。首页也用它收尾：part 是 1 时从正中散开。 */
  function cover({width, height, time, name = set?.name, amount, travel, part, tone, foam, middle, body = 0}) {
    if (amount <= .002) return
    const look = casts[name] ?? casts.day, at = view(rush,{eye:middle, turn:[1,0], span:[width/height,1]},time)
    gl.uniform1f(at.amount,amount); gl.uniform1f(at.travel,travel); gl.uniform1f(at.part,part); gl.uniform2f(at.glow,0,0)
    gl.uniform3fv(at.shade,look.mid.map((v,i) => v+(look.shade[i]-v)*body)); gl.uniform3fv(at.foam,look.foam.map((v,i) => v+(foam[i]-v)*tone)); gl.uniform3fv(at.lit,look.lit.map((v,i) => v+((foam[i]*.5+look.lit[i]*.5)-v)*tone)); gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
  }
  return {load, drop, draw, cover, name:() => set?.name, ready:() => Boolean(set)}
}