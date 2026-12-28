// 开场的远眺：站在悬崖边，隔着一片林海望浮空城。点一下，镜头离开悬崖，掠过林海，穿过云层，落到首页。
// 底图只画天和林海，城、云、悬崖各是一层；往前飞时，林海按远近一段一段地铺过来。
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

// 底图的取景：地平线在图上的高度，悬崖那一层在图上的位置，城的中心和大小（以图高为单位，从地平线正中量起）
const frames = {
  phone: {ratio:941/1672, H:.5775, eye:.585, tilt:1, cliff:[.37407,.72428,1,1], castle:[-.005,-.212,.452], flock:[
    {s:1, x:.16, y:-.115, w:.30, d:9, v:.0010, o:.80}, {s:0, x:-.17, y:-.085, w:.28, d:9, v:.0012, o:.85},
    {s:4, x:-.03, y:-.345, w:.34, d:5.4, v:.0022, o:.95}, {s:5, x:.10, y:-.300, w:.24, d:5.2, v:.0026, o:.85}, {s:6, x:.02, y:-.410, w:.44, d:5.6, v:.0018, o:.70},
    {s:3, x:-.12, y:-.105, w:.26, d:5.0, v:.0024, o:.90}, {s:1, x:.15, y:-.062, w:.28, d:4.8, v:.0020, o:.90}, {s:5, x:-.02, y:-.040, w:.20, d:4.4, v:.0028, o:.75},
    {s:6, x:-.10, y:-.030, w:.60, d:3.3, v:0, o:0, p:1}, {s:0, x:.14, y:-.060, w:.42, d:3.1, v:0, o:0, p:1}, {s:3, x:-.06, y:.020, w:.40, d:2.9, v:0, o:0, p:1}]},
  desktop: {ratio:3/2, H:.5930, eye:.600, tilt:1.4, cliff:[.54232,.6123,1,1], castle:[-.10,-.330,.700], flock:[
    {s:1, x:.34, y:-.150, w:.42, d:9, v:.0010, o:.80}, {s:0, x:-.46, y:-.120, w:.40, d:9, v:.0012, o:.85}, {s:2, x:.10, y:-.070, w:.24, d:9, v:.0011, o:.80},
    {s:4, x:-.02, y:-.500, w:.50, d:5.4, v:.0022, o:.95}, {s:0, x:-.30, y:-.430, w:.36, d:5.3, v:.0020, o:.92}, {s:5, x:.16, y:-.420, w:.34, d:5.2, v:.0026, o:.85}, {s:6, x:-.12, y:-.560, w:.70, d:5.6, v:.0018, o:.75},
    {s:3, x:-.32, y:-.150, w:.34, d:5.0, v:.0024, o:.90}, {s:1, x:.12, y:-.105, w:.36, d:4.8, v:.0020, o:.90}, {s:5, x:-.14, y:-.060, w:.26, d:4.4, v:.0028, o:.75},
    {s:6, x:-.24, y:-.050, w:.90, d:3.3, v:0, o:0, p:1}, {s:0, x:.28, y:-.090, w:.62, d:3.1, v:0, o:0, p:1}, {s:3, x:-.02, y:.020, w:.60, d:2.9, v:0, o:0, p:1}]}
}
const casts = {
  day: {lit:[.97,.97,1], mid:[.80,.84,.94], shade:[.55,.62,.79], haze:[.58,.66,.86], foam:[.88,.91,.97], cliff:[.76,.82,.94], calm:.62, sun:[.20,.18,.15], thick:.64, stars:0},
  dusk: {lit:[1,.80,.74], mid:[.90,.50,.60], shade:[.45,.21,.44], haze:[.74,.36,.52], foam:[.96,.66,.70], cliff:[.70,.42,.54], calm:.60, sun:[.24,.11,.07], thick:.56, stars:.7},
  night: {lit:[.56,.68,.94], mid:[.26,.36,.62], shade:[.09,.14,.30], haze:[.13,.22,.44], foam:[.36,.48,.74], cliff:[.26,.36,.58], calm:.50, sun:[.03,.06,.12], thick:.48, stars:1}
}
const far = 6.6, edge = .42

const head = `#version 300 es
precision highp float;
uniform sampler2D noise; uniform vec2 eye, turn, span; uniform float t; in vec2 q; out vec4 o;
vec4 N(vec2 u) { return texture(noise, u); }`
// 画面上的点换成底图的单位：原点是地平线正中，1 是一张底图的高
const landTop = `#version 300 es
in vec2 p; out vec2 q; void main() { q = p; gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0, 1); }`
const landShader = head + `
uniform sampler2D back; uniform float H, ratio, travel, blur, side, mist, stars; uniform vec3 foam, sun; uniform vec2 glow;
vec3 forest(float x, float d, float go) { float z = d + go; vec2 u = vec2(.5 + (x + side) / z / ratio, H + (1. - H) / z); return texture(back, u).rgb; }
void main() {
  vec2 r = (q - eye) * span; r = vec2(r.x * turn.x + r.y * turn.y, r.y * turn.x - r.x * turn.y); vec3 c;
  float away = abs(r.y);
  if (r.y <= 0.) {
    vec2 u = vec2(.5 + r.x / ratio, H + r.y); u += (N(u * vec2(.55, .8) + t * .0035).rg - .5) * .010 * smoothstep(.03, .2, away);
    c = textureLod(back, u, 0.).rgb;
    if (stars > 0.) { float l = dot(c, vec3(.3, .59, .11)); c *= 1. + stars * smoothstep(.12, .35, away) * smoothstep(.45, .85, l) * (N(u * 9. + t * .05).r - .5); }
  } else {
    float d = (1. - H) / max(r.y, .0004), x = r.x * d; c = vec3(0);
    // 同一片林海每飞过一段就接上新的一段，接的时候叠一下，树冠不会被越拉越长
    float lap = floor(travel / 1.15), a = travel - lap * 1.15, k = lap < .5 ? 0. : 1. - smoothstep(0., .42, a);
    for (int i = 0; i < 5; i++) { float b = blur * (float(i) - 2.) * .2; vec3 one = forest(x, d, max(a + b, 0.)); if (k > 0.) one = mix(one, forest(x, d, a + 1.15 + b), k); c += one * .2; }
    float z = d + travel, near0 = smoothstep(.9, 3., d);
    c *= 1. - .30 * smoothstep(.48, .74, N(vec2((x + side) * .10 + t * .0045, z * .085)).b) * smoothstep(12., 3., d);
    float n = N(vec2((x + side) * .16 + t * .006, z * .21)).b * .6 + N(vec2((x + side) * .43 - t * .008, z * .55 + .3)).r * .4;
    c = mix(c, foam, mist * smoothstep(.50, .80, n + .06 * near0));
  }
  c = mix(c, foam, .34 * exp(-away / .012)); vec2 g = r - glow; c += sun * exp(-dot(g, g) * 14.) * (.85 + .15 * sin(t * .23));
  o = vec4(c, 1);
}`
const pieceTop = `#version 300 es
in vec2 p; uniform vec4 box; uniform vec2 eye, turn, span; out vec2 q;
void main() { q = p; vec2 r = mix(box.xy, box.zw, p); r = vec2(r.x * turn.x - r.y * turn.y, r.y * turn.x + r.x * turn.y); vec2 s = eye + r / span; gl_Position = vec4(s.x * 2. - 1., 1. - s.y * 2., 0, 1); }`
const pieceShader = head + `
uniform sampler2D tex; uniform vec4 src; uniform float kind, alpha, gone, seed, thick, calm; uniform vec3 lit, mid, shade, haze, foam, tint;
void main() {
  if (kind > 2.5) { vec2 e = (q - .5) * vec2(1., 2.); float a = smoothstep(.5, .1, length(e)) * alpha; o = vec4(lit, 1) * a; return; }
  vec2 u = q; float k = 1.;
  if (kind < .5) { vec4 n = N(u * vec2(.55, .4) + seed + vec2(t * .005, 0)); u += (n.rg - .5) * (.045 + .22 * gone) * vec2(1, .8); k = smoothstep(gone * 1.5 - .5, gone * 1.5, N(u * vec2(.8, .5) + seed * 1.7).b); }
  // 风从左往右一阵一阵地过，只动草，不动石头
  if (kind > 1.5) { float g = smoothstep(.30, .02, u.y), w = N(vec2(u.x * .7 - t * .16, t * .03)).b; u.x += g * ((w - .5) * .020 + sin(t * 2.3 + u.x * 34.) * .0022 * (.4 + w)); u.y += g * (w - .5) * .006; }
  if (u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1.) discard;
  vec4 c = texture(tex, mix(src.xy, src.zw, u), -.5); if (c.a < .004) discard; vec3 g = c.rgb / c.a;
  if (kind < .5) { float l = smoothstep(.35, 1., g.r); g = l < .5 ? mix(shade, mid, l * 2.) : mix(mid, lit, l * 2. - 1.); g = mix(mix(mid, lit, .5), g, smoothstep(.15, .85, c.a)); }
  else if (kind < 1.5) {
    // 隔着这么远，城只剩一个发蓝的影子；云从它身上慢慢流过去
    g = mix(vec3(dot(g, vec3(.3, .59, .11))), g, .62) * vec3(.84, .93, 1.10); g = mix(g, haze, thick + .10 * smoothstep(.45, 1., u.y));
    float n = N(vec2(u.x * .50 + t * .005, u.y * 1.05 - t * .001)).b * .6 + N(vec2(u.x * 1.4 - t * .007, u.y * 2.6 + .2)).r * .4;
    float hide = min(.94, (1. - gone) * (smoothstep(.50, .74, n + .16 * smoothstep(.52, .20, u.y)) + .30 * smoothstep(.80, 1., u.y))); g = mix(g, foam, hide * .42); k = 1. - hide * .74;
  } else { float l = dot(g, vec3(.3, .59, .11)); g = mix(vec3(l), g, calm) * tint; g = mix(g, haze, .10); }
  o = vec4(g, 1) * c.a * k * alpha;
}`
// 穿云：一层层云雾迎面扑来，从镜头两边掠过去；散开时先露出正中
const rushShader = head + `
uniform float amount, travel, part; uniform vec3 foam, lit, shade; uniform vec2 glow;
float puffs(vec2 r, float go) { r += (N(r * 2.7 + t * .01).rg - .5) * .07 + (N(r * 8.3).ba - .5) * .018; float a = fract(go), b = fract(go + .5); return N(r * (1.5 - 1.15 * a) + floor(go) * .37).b * (1. - abs(a * 2. - 1.)) + N(r * (1.5 - 1.15 * b) + floor(go + .5) * .37 + .19).b * (1. - abs(b * 2. - 1.)); }
void main() {
  vec2 r = (q - eye) * span - glow; float n = puffs(r, travel) * .65 + puffs(r * 2.3 + .4, travel * 1.4) * .27 + (N(r * 5.1 + travel * .2).a) * .08, rim = smoothstep(.0, .52, length(r * vec2(1., .8)));
  float a = clamp(amount * 2.3 - 1.15 + (n - .5) * 1.5 + part * (rim - .55) * 1.1 * (1. - amount), 0., 1.) * smoothstep(0., .08, amount); a = max(a, smoothstep(.90, 1., amount));
  vec3 c = mix(mix(foam, shade, .34), foam, smoothstep(.22, .50, n)); o = vec4(mix(c, lit, smoothstep(.45, .78, n)), 1) * a;
}`

export function createVista(gl, program, noise, sheet, texture, flat) {
  const land = program(landShader,landTop), piece = program(pieceShader,pieceTop), rush = program(rushShader,landTop)
  let set = null
  function load({name, wide, back, cliff, castle, cloud}) {
    if (set) for (const key of ['back','cliff','castle','cloud']) gl.deleteTexture(set[key])
    set = {name, wide, back:texture(back,gl.MIRRORED_REPEAT), cliff:texture(cliff), castle:texture(castle), cloud:texture(cloud)}
  }
  function drop() { if (!set) return; for (const key of ['back','cliff','castle','cloud']) gl.deleteTexture(set[key]); set = null }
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
    const frame = frames[set.wide ? 'desktop' : 'phone'], look = casts[set.name], {travel} = shot, still = power*(1-shot.leave)
    // 站在崖边时，人会微微晃动；远近几层错开一点，就有了距离
    const side = still*(Math.sin(time*.23)*.016+Math.sin(time*.11+1)*.010), bob = still*Math.sin(time*.31+.6)*.0035, breath = 1+still*(.012+.010*Math.sin(time*.17))
    const tall = Math.max(1,width/height/frame.ratio)*1.06*breath*shot.zoom, roll = shot.roll+still*Math.sin(time*.19)*.0025
    const cam = {eye:[.5,frame.eye+shot.pitch*(shot.pitch > 0 ? frame.tilt : 1)+bob], turn:[Math.cos(roll),Math.sin(roll)], span:[width/height/tall,1/tall]}
    const [cx,cy,cw] = frame.castle, grow = far/(far-travel), lift = power*(Math.sin(time*.40)*.0030+Math.sin(time*.17)*.0016), glow = [cx*grow,(cy+lift)*grow]
    let at = view(land,cam,time)
    gl.uniform1f(at.H,frame.H); gl.uniform1f(at.ratio,frame.ratio); gl.uniform1f(at.travel,travel); gl.uniform1f(at.blur,Math.min(.5,speed*.055)); gl.uniform1f(at.side,side); gl.uniform1f(at.mist,.42+.30*shot.clear); gl.uniform1f(at.stars,look.stars*power); gl.uniform2fv(at.glow,glow); vector(at,look,['foam','sun'])
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,set.back); gl.uniform1i(at.back,1); gl.drawArrays(gl.TRIANGLE_STRIP,0,4)

    at = view(piece,cam,time); gl.uniform1i(at.tex,1); vector(at,look,['lit','mid','shade','haze','foam']); gl.uniform3fv(at.tint,look.cliff); gl.uniform1f(at.calm,look.calm)
    const quad = (x,y,w,h,src,kind,alpha,gone = 0,seed = 0) => {
      if (alpha < .004) return
      gl.uniform4f(at.box,x-w/2,y-h/2,x+w/2,y+h/2); gl.uniform4fv(at.src,src); gl.uniform1f(at.kind,kind); gl.uniform1f(at.alpha,alpha); gl.uniform1f(at.gone,gone); gl.uniform1f(at.seed,seed); gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    }
    const all = [0,0,1,1], reach = (width/height)/tall/2
    const clouds = behind => frame.flock.forEach((c,i) => {
      if (c.d > far !== behind) return
      const left = c.d-travel, k = c.d/left; if (left < .12) return
      const [ax,ay,bx,by] = sheet[c.s], w = c.w*k, room = reach+c.w*.6, x = ((c.x+c.v*power*time+room) % (2*room)+2*room) % (2*room)-room
      // 迎面的几朵平时看不见，飞近了才从雾里长出来
      const alpha = c.p ? near(.8,2.0,travel)*near(0,.5,left) : c.o*near(0,.7,left)
      quad((c.v ? x : c.x)*k-side/c.d,c.y*k,w,w*(by-ay)/(bx-ax)*sheet.ratio,[ax,ay,bx,by],0,alpha,c.p ? .15 : .05+.30*near(1.2,3.2,travel)*(c.d < far ? 1 : 0),i*.137+.05)
    })
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,set.cloud); clouds(true)
    gl.uniform1f(at.thick,look.thick*(1-.55*shot.clear)); gl.bindTexture(gl.TEXTURE_2D,set.castle)
    quad(cx*grow-side/far,(cy+lift)*grow,cw*grow,cw*grow,all,1,1,shot.clear*.75)
    gl.bindTexture(gl.TEXTURE_2D,set.cloud); clouds(false)

    // 悬崖就在脚边，一起步便从右下角退出去
    const step = edge-travel
    if (step > .02) {
      const k = edge/step, [a,b,c,d] = frame.cliff, x = ((a+c)/2-.5)*frame.ratio, y = (b+d)/2-frame.H, w = (c-a)*frame.ratio, h = d-b, down = shot.leave*.02*k
      gl.bindTexture(gl.TEXTURE_2D,set.cliff); quad((x-side*.9)*k,y*k+down,w*k,h*k,all,2,near(.02,.10,step))
    }
    // 风里的草屑
    if (still > .01) for (let i = 0; i < 9; i++) {
      const run = (time*(.050+.011*(i%4))+i*.377) % 1, x = (run-.5)*reach*2.3, y = .015+.21*((i*.618)%1)-.05*Math.sin(run*5+i)+.012*Math.sin(time*1.7+i*2)
      quad(x,y,.0050+.002*(i%3),.0022,all,3,still*.55*near(0,.12,run)*(1-near(.88,1,run)))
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