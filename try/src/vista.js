// 开场的远眺：站在悬崖边，隔着一片林海望浮空城。点一下，镜头离开悬崖，掠过林海，穿过云层，落到首页。
// 天和首页是同一片天（air.js），城、云、悬崖各是一层；往前飞时，林海按远近铺过来。
import {airChunk, tall as slim, wide as broad} from './air.js'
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

// 取景：以画面高为单位，从地平线正中量起。eye 是地平线在屏幕上的高度，ground 是林海从多近铺起，half 是林海图的半宽，cliff 是悬崖那一层的四边，castle 是城的中心和大小
const frames = {
  phone: {ratio:941/1672, eye:.585, tilt:1, ground:.4225, half:.42, cliff:[-.24,.04,.34,.445], castle:[-.005,-.212,.452], flock:[
    {s:4, x:.20, y:-.135, w:.36, d:9, v:.0010, o:.85}, {s:5, x:-.20, y:-.105, w:.34, d:9, v:.0012, o:.85},
    {s:3, x:-.13, y:-.330, w:.26, d:5.4, v:.0022, o:.90}, {s:6, x:.13, y:-.262, w:.22, d:5.2, v:.0026, o:.85},
    {s:0, x:-.15, y:-.092, w:.27, d:5.0, v:.0024, o:.95}, {s:7, x:.17, y:-.066, w:.21, d:4.8, v:.0020, o:.92},
    {s:0, x:-.13, y:-.030, w:.50, d:3.3, v:0, o:0, p:1}, {s:5, x:.14, y:-.060, w:.42, d:3.1, v:0, o:0, p:1}, {s:3, x:-.06, y:.020, w:.40, d:2.9, v:0, o:0, p:1}],
    haze:[{x:.07, y:-.372, w:.46, h:.060, o:.62}, {x:-.05, y:-.022, w:.80, h:.075, o:.85}, {x:.06, y:-.185, w:.50, h:.045, o:.45}]},
  desktop: {ratio:3/2, eye:.600, tilt:1.4, ground:.407, half:.82, cliff:[-.25,-.10,.80,.42], castle:[-.10,-.330,.700], flock:[
    {s:4, x:.44, y:-.175, w:.50, d:9, v:.0010, o:.85}, {s:5, x:-.54, y:-.150, w:.46, d:9, v:.0012, o:.85},
    {s:3, x:-.30, y:-.440, w:.34, d:5.4, v:.0022, o:.92}, {s:6, x:.10, y:-.345, w:.27, d:5.2, v:.0026, o:.88},
    {s:0, x:-.33, y:-.140, w:.38, d:5.0, v:.0024, o:.95}, {s:7, x:.15, y:-.095, w:.27, d:4.8, v:.0020, o:.92},
    {s:0, x:-.28, y:-.050, w:.80, d:3.3, v:0, o:0, p:1}, {s:5, x:.28, y:-.090, w:.62, d:3.1, v:0, o:0, p:1}, {s:3, x:-.02, y:.020, w:.60, d:2.9, v:0, o:0, p:1}],
    haze:[{x:-.16, y:-.500, w:.70, h:.060, o:.62}, {x:-.12, y:-.030, w:1.20, h:.080, o:.80}, {x:0, y:-.270, w:.70, h:.055, o:.45}]}
}
// 八朵云在 clouds.webp 里的位置
const sheet = Object.assign([[.0052,.0039,.4948,.1973],[.5052,.0039,.8939,.2461],[.0052,.2539,.4948,.4251],[.5052,.2539,.9948,.4219],[.0052,.5039,.4948,.6302],[.5052,.5039,.9948,.6621],[.0052,.7539,.4948,.9102],[.5052,.7539,.9596,.9961]],{ratio:1})
// 林海是按真实的样子一棵一棵画的，沿途画了八张；飞到两张之间时，前一张往前推、后一张往回退，叠着换过去，树就真的从脚下过
const stops = [0,.16,.38,.66,1,1.42,1.92,2.5], angle = 1.15, toward = 8, deep = .47
const casts = {
  day: {lit:[.97,.97,1], mid:[.80,.84,.94], shade:[.55,.62,.79], haze:[.56,.64,.85], foam:[.88,.91,.97], sun:[.42,.38,.33], thick:.58, bits:[1,1,.96]},
  dusk: {lit:[1,.80,.74], mid:[.90,.50,.60], shade:[.45,.21,.44], haze:[.74,.36,.52], foam:[.96,.66,.70], sun:[.42,.20,.09], thick:.52, bits:[1,.72,.36]},
  night: {lit:[.44,.56,.84], mid:[.21,.30,.55], shade:[.09,.14,.30], haze:[.13,.22,.44], foam:[.36,.48,.74], sun:[.03,.06,.12], thick:.44, bits:[.92,1,.42]}
}
const far = 6.6, edge = .42

const head = `#version 300 es
precision highp float;
uniform sampler2D noise; uniform vec2 eye, turn, span; uniform float t; in vec2 q; out vec4 o;
vec4 N(vec2 u) { return texture(noise, u); }`
// 画面上的点换成底图的单位：原点是地平线正中，1 是一张底图的高
const landTop = `#version 300 es
in vec2 p; out vec2 q; void main() { q = p; gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0, 1); }`
const landShader = `#version 300 es
precision highp float; precision highp int;
uniform vec2 eye, turn, span; in vec2 q; out vec4 o; uniform vec3 ahead, right, above;${airChunk}
uniform sampler2D woods, glide; uniform float ground, half0, travel, blur, side, mist; uniform vec3 sun; uniform vec2 glow; uniform float stops[8];
vec4 N(vec2 u) { return texture(noise, u); }
// 第 i 张画里，地上离镜头 d 远、偏右 x 的那一点。a 是这张画里有没有它
vec4 forest(int i, float x, float z) {
  vec2 u = vec2(.5 + (x + side) / z / (2. * half0), ground / z / ${deep}); if (i == 0) return vec4(texture(woods, u).rgb, 1);
  float a = z > .02 ? smoothstep(0., .05, min(u.x, 1. - u.x)) * smoothstep(1., .93, u.y) : 0.; vec2 pad = .75 / vec2(textureSize(glide, 0)); u = vec2(clamp(u.x, 0., 1.), clamp(u.y, 0., 1.)) * (vec2(.5, .25) - 2. * pad) + pad + vec2(.5 * float((i - 1) % 2), .25 * float((i - 1) / 2)); return vec4(textureLod(glide, u, 0.).rgb, a);
}
void main() {
  vec2 r = (q - eye) * span; r = vec2(r.x * turn.x + r.y * turn.y, r.y * turn.x - r.x * turn.y); vec3 c; float away = abs(r.y), speck = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
  if (r.y <= 0.) c = air(normalize(ahead + (right * r.x + above * -r.y) * ${angle}), 0.);
  else {
    float d = ground / max(r.y, .0004), x = r.x * d; c = vec3(0); int n = 0; for (int i = 1; i < 7; i++) if (travel >= stops[i]) n = i; float k = smoothstep(.12, .88, (travel - stops[n]) / (stops[n + 1] - stops[n]));
    for (int i = 0; i < 5; i++) { float go = max(travel + blur * (float(i) - 2.) * .2, 0.); vec3 one = forest(n, x, d + go - stops[n]).rgb; if (k > 0.) { vec4 two = forest(n + 1, x, d + go - stops[n + 1]); one = mix(one, two.rgb, k * two.a); } c += one * .2; }
    float z = d + travel, near0 = smoothstep(.9, 3., d);
    float dapple = N(vec2((x + side) * .10 + t * .0045, z * .085)).b; c *= 1. + (.30 * smoothstep(.46, .26, dapple) - .34 * smoothstep(.46, .72, dapple)) * smoothstep(12., 3., d);
    float n0 = N(vec2((x + side) * .16 + t * .006, z * .21)).b * .6 + N(vec2((x + side) * .43 - t * .008, z * .55 + .3)).r * .4;
    c = mix(c, foam, mist * smoothstep(.50, .80, n0 + .06 * near0)); c = mix(c, mix(tone(atan(r.x * ${angle}, 1.) + ${(toward*Math.PI/180).toFixed(4)} - plot.w, .03), foam, .90), .94 * exp(-away / .015));
  }
  vec2 g = r - glow; float s2 = dot(g, g); c += sun * (exp(-s2 * 14.) + .55 * exp(-s2 * 3.2)) * (.90 + .10 * sin(t * .23)) * (1. - c * .55);
  o = vec4(c + speck, 1);
}`
const pieceTop = `#version 300 es
in vec2 p; uniform vec4 box; uniform vec2 eye, turn, span; out vec2 q, spot;
void main() { q = p; vec2 r = mix(box.xy, box.zw, p); spot = r; r = vec2(r.x * turn.x - r.y * turn.y, r.y * turn.x + r.x * turn.y); vec2 s = eye + r / span; gl_Position = vec4(s.x * 2. - 1., 1. - s.y * 2., 0, 1); }`
const pieceShader = head + `
uniform sampler2D tex; uniform vec4 src; uniform float kind, alpha, gone, seed, thick; uniform vec2 size, glow; uniform vec3 lit, mid, shade, haze, foam, bits, sun; in vec2 spot;
float V(vec2 u) { return N(u).b * .52 + N(u * 2.1 + .31).r * .28 + N(u * 4.7 - .17).g * .14 + N(u * 9.3 + .6).a * .06; }
void main() {
  // 空中飘的小东西：白天是草籽，夜里是萤火虫
  if (kind > 3.5) { float r = length(q - .5) * 2., a = (exp(-r * r * 9.) + .22 * exp(-r * r * 2.2) * smoothstep(1., .6, r)) * alpha; o = vec4(bits, 1) * a; return; }
  // 一缕薄雾，现算的
  if (kind > 2.5) { vec2 p = q * 2. - 1., w = q * size * vec2(.72, 1.9) + seed + t * vec2(.0050, .0010); w += (N(w * .7 + t * .0025).rg - .5) * vec2(.16, .07); float n = V(w), up = V(w + vec2(.010, .030)), fall = (1. - p.x * p.x) * (1. - p.y * p.y); fall *= fall * .4 + .6; float a = smoothstep(.14, .92, fall * (2.05 * n - .10)) * smoothstep(0., .25, fall) * alpha; o = vec4(mix(mix(shade, foam, .6), mix(lit, foam, .4), clamp(.55 + (n - up) * 3. - p.y * .3, 0., 1.)), 1) * a; return; }
  vec2 u = q; float k = 1.;
  if (kind < .5) { vec4 n = N(u * vec2(.55, .4) + seed + vec2(t * .005, 0)); u += (n.rg - .5) * (.045 + .22 * gone) * vec2(1, .8); k = smoothstep(gone * 1.5 - .5, gone * 1.5, N(u * vec2(.8, .5) + seed * 1.7).b) * smoothstep(0., .07, min(min(u.x, 1. - u.x), min(u.y, 1. - u.y))); }
  // 风从左往右一阵一阵地过，只动草，不动石头
  if (kind > 1.5) { float g = smoothstep(.40, .12, u.y), w = N(vec2(u.x * .7 - t * .16, t * .03)).b; u.x += g * ((w - .5) * .020 + sin(t * 2.3 + u.x * 34.) * .0022 * (.4 + w)); u.y += g * (w - .5) * .006; }
  if (u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1.) discard;
  vec4 c = texture(tex, mix(src.xy, src.zw, u), -.5); if (c.a < .004) discard; vec3 g = c.rgb / c.a;
  if (kind < .5) { float l = smoothstep(.35, 1., g.r); g = l < .5 ? mix(shade, mid, l * 2.) : mix(mid, lit, l * 2. - 1.); g = mix(mix(g, foam, .5), g, smoothstep(.10, .80, c.a)); vec2 v = spot - glow; g += sun * exp(-dot(v, v) * 7.) * (.35 + 1.5 * (1. - smoothstep(.25, .95, c.a))); }
  else if (kind < 1.5) {
    // 隔着这么远，城只剩一个发蓝的影子；云从它身上慢慢流过去
    g = mix(vec3(dot(g, vec3(.3, .59, .11))), g, .62) * vec3(.84, .93, 1.10); g = mix(g, haze, thick + .10 * smoothstep(.45, 1., u.y));
    float n = N(vec2(u.x * .50 + t * .005, u.y * 1.05 - t * .001)).b * .6 + N(vec2(u.x * 1.4 - t * .007, u.y * 2.6 + .2)).r * .4;
    float hide = min(.94, (1. - gone) * (smoothstep(.50, .74, n + .16 * smoothstep(.52, .20, u.y)) + .30 * smoothstep(.80, 1., u.y))); g = mix(g, foam, hide * .62); k = 1. - hide * .40;
  } else { float low = smoothstep(.22, 1., u.y); g = mix(g * mix(1., .50, low), haze, .04 + .30 * smoothstep(.55, 1.10, u.y + (N(vec2(u.x * .5 + t * .006, u.y * .6)).b - .5) * .8)); }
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

export function createVista(gl, program, noise, texture, flat, sky) {
  const land = program(landShader,landTop), piece = program(pieceShader,pieceTop), rush = program(rushShader,landTop)
  let set = null
  function load({name, wide, woods, glide, cliff, castle, cloud}) {
    if (set) for (const key of ['woods','glide','cliff','castle','cloud']) gl.deleteTexture(set[key])
    set = {name, wide, woods:texture(woods,gl.MIRRORED_REPEAT), glide:texture(glide), cliff:texture(cliff), castle:texture(castle), cloud:texture(cloud)}
  }
  function drop() { if (!set) return; for (const key of ['woods','glide','cliff','castle','cloud']) gl.deleteTexture(set[key]); set = null }
  const view = (one, {eye, turn, span}, time) => {
    const at = one.at; gl.useProgram(one.id); gl.bindVertexArray(flat)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,noise); gl.uniform1i(at.noise,0); gl.uniform1f(at.t,time)
    gl.uniform2fv(at.eye,eye); gl.uniform2fv(at.turn,turn); gl.uniform2fv(at.span,span)
    return at
  }
  const vector = (at,look,names) => { for (const key of names) gl.uniform3fv(at[key],look[key]) }

  /** 画一帧远眺。shot 是 flight 给的镜头，speed 是此刻往前的快慢，time 是站着看风景的时间。 */
  function draw({width, height, time, power, shot, speed = 0, dome}) {
    if (!set || !dome) return
    const frame = frames[set.wide ? 'desktop' : 'phone'], look = casts[set.name], {travel} = shot, still = power*(1-shot.leave)
    // 站在崖边时，人会微微晃动；远近几层错开一点，就有了距离
    const side = still*(Math.sin(time*.23)*.016+Math.sin(time*.11+1)*.010), bob = still*Math.sin(time*.31+.6)*.0035, breath = 1+still*(.012+.010*Math.sin(time*.17))
    const tall = Math.max(1,width/height/frame.ratio)*1.06*breath*shot.zoom, roll = shot.roll+still*Math.sin(time*.19)*.0025
    const cam = {eye:[.5,frame.eye+shot.pitch*(shot.pitch > 0 ? frame.tilt : 1)+bob], turn:[Math.cos(roll),Math.sin(roll)], span:[width/height/tall,1/tall]}
    // 窗口再宽，也看得见整座城：太高放不下时把城和身边的云一起缩小，城底的位置不变
    const [cx,cy0,cw0] = frame.castle, base = cy0+cw0*.46, size = set.wide ? Math.min(1,Math.max(.5,(frame.eye/tall*breath*shot.zoom*.965+base)/(cw0*.96))) : 1, cw = cw0*size, cy = base-cw*.46, grow = far/(far-travel), lift = power*(Math.sin(time*.40)*.0030+Math.sin(time*.17)*.0016), glow = [cx*grow,(cy+lift)*grow]
    let at = view(land,cam,time); const a = toward*Math.PI/180
    gl.uniform3f(at.ahead,Math.sin(a),0,-Math.cos(a)); gl.uniform3f(at.right,Math.cos(a),0,Math.sin(a)); gl.uniform3f(at.above,0,1,0)
    sky.apply(at,dome,{time, power, noise, pixel:angle/tall/gl.drawingBufferHeight, calm:still, early:true, far:1.45, span:set.wide ? broad : slim, middle:toward, spread:set.wide ? 34 : 13, ceiling:set.wide ? 32 : 34})
    gl.uniform1f(at.ground,frame.ground); gl.uniform1f(at.half0,frame.half); gl.uniform1f(at.travel,travel); gl.uniform1f(at.blur,Math.min(.4,speed*.045)); gl.uniform1f(at.side,side); gl.uniform1f(at.mist,.16+.20*shot.clear); gl.uniform1fv(at['stops[0]'],stops); gl.uniform2fv(at.glow,glow); vector(at,look,['sun'])
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,set.woods); gl.uniform1i(at.woods,2); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D,set.glide); gl.uniform1i(at.glide,3); gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    at = view(piece,cam,time); gl.uniform1i(at.tex,1); vector(at,look,['lit','mid','shade','haze','foam']); gl.uniform3fv(at.bits,look.bits); gl.uniform3fv(at.sun,look.sun); gl.uniform2fv(at.glow,glow)
    const quad = (x,y,w,h,src,kind,alpha,gone = 0,seed = 0) => {
      if (alpha < .004) return
      gl.uniform4f(at.box,x-w/2,y-h/2,x+w/2,y+h/2); gl.uniform4fv(at.src,src); gl.uniform1f(at.kind,kind); gl.uniform1f(at.alpha,alpha); gl.uniform1f(at.gone,gone); gl.uniform1f(at.seed,seed); gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    }
    const all = [0,0,1,1], seen = (width/height)/tall/2
    const clouds = behind => frame.flock.forEach((c,i) => {
      if (c.d > far !== behind) return
      const left = c.d-travel, k = c.d/left, fit = c.d < far && !c.p ? size : 1; if (left < .12) return
      const [ax,ay,bx,by] = sheet[c.s], w = c.w*k*fit**.6, room = seen+c.w*.6, x = ((c.x+c.v*power*time+room) % (2*room)+2*room) % (2*room)-room
      // 迎面的几朵平时看不见，飞近了才从雾里长出来
      const alpha = c.p ? near(.8,2.0,travel)*near(0,.5,left) : c.o*near(0,.7,left)
      quad((c.v ? x : c.x)*k-side/c.d,(base*.5+(c.y-base*.5)*fit)*k,w,w*(by-ay)/(bx-ax)*sheet.ratio,[ax,ay,bx,by],0,alpha,c.p ? .15 : .02+.30*near(1.2,3.2,travel)*(c.d < far ? 1 : 0),i*.137+.05)
    })
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,set.cloud); clouds(true)
    gl.uniform1f(at.thick,look.thick*(1-.55*shot.clear)); gl.bindTexture(gl.TEXTURE_2D,set.castle)
    quad(cx*grow-side/far,(cy+lift)*grow,cw*grow,cw*grow,all,1,1,shot.clear*.75)
    gl.bindTexture(gl.TEXTURE_2D,set.cloud); clouds(false)
    frame.haze.forEach((c,i) => { const w = c.w*grow; gl.uniform2f(at.size,c.w,c.h); quad((c.x+still*.02*Math.sin(time*.07+i*2))*grow-side/far,(base+(c.y-base)*(c.y < base-.02 ? size : 1)+lift)*grow,w,c.h*grow*1.6,all,3,c.o*(1-.5*shot.clear),0,i*.31+.2) })

    // 悬崖就在脚边，一起步便从右下角退出去
    const step = edge-travel
    if (step > .02) {
      const k = edge/step, [a,b,c,d] = frame.cliff, x = (a+c)/2, y = (b+d)/2, w = c-a, h = d-b, down = shot.leave*.02*k
      gl.bindTexture(gl.TEXTURE_2D,set.cliff); quad((x-side*.9)*k,y*k+down,w*k,h*k,all,2,near(.02,.10,step))
    }
    // 风里飘的草籽；夜里是萤火虫，一明一暗，绕着草尖打转
    if (still > .01) for (let i = 0; i < 16; i++) {
      const dark = set.name === 'night', run = (time*(dark ? .006 : .022+.006*(i%4))+i*.377) % 1, x = (run-.5)*seen*2.3+(dark ? .030*Math.sin(time*.31+i*1.7) : 0), y = (dark ? .05 : -.02)+.24*((i*.618)%1)-.05*Math.sin(run*5+i)+.012*Math.sin(time*(dark ? .6 : 1.3)+i*2)
      const size = (dark ? .0105 : .0052)*(1+.9*((i*.73)%1)), pulse = dark ? Math.max(0,Math.sin(time*(.9+.5*((i*.41)%1))+i*2.4))**2 : .55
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
  return {load, drop, draw, cover, ready:() => Boolean(set)}
}