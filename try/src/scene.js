// 首页的活背景。第一屏是天、海、浮空城和云各一层；往下滑时镜头钻进迎面的云，出来换成立体的世界（world.js），沿 voyage.js 的航线走。
// 没有 WebGL2，或系统要求减少动态时不启动，静态图照常显示。
import {createCity} from './city.js'
import {afloat, bars, length, lens, pose, push, swap, white} from './voyage.js'
import {createVista} from './vista.js'
import {birds, createAir, tall, wide as broad} from './air.js'
import {createWorld, sea} from './world.js'

const common = `#version 300 es
precision highp float;
uniform sampler2D noise; uniform float t, H, power, aspect; in vec2 q; out vec4 o;
vec4 N(vec2 u) { return texture(noise, u); }`
const vertex = `#version 300 es
in vec2 p; uniform vec4 box, spin; uniform float depth; out vec2 q;
void main() { q = p; vec2 s = mix(box.xy, box.zw, p), e = (s - spin.yz) * vec2(spin.w, 1.); s += spin.x * vec2(-e.y / max(spin.w, .001), e.x); gl_Position = vec4(s.x * 2. - 1., 1. - s.y * 2., depth, 1); }`

const fogShader = common + `uniform vec3 high, low; uniform vec2 strong; uniform float amount; void main() {
  float d = q.y - H, near0 = exp(-d * d / (d < 0. ? .075 : .030)), n = N(vec2(q.x * aspect * .42 + t * .010, q.y * .85)).b * .6 + N(vec2(q.x * aspect * 1.05 - t * .013, q.y * 2.1 + .4)).r * .4;
  float a = mix(strong.x, strong.y, near0) * smoothstep(0., 1., amount * 1.6 - .6 * clamp(n * 2.6 - .80, 0., 1.)); o = vec4(mix(high, low, near0), 1) * a; }`

export const shroud = `// 城身上的雾：越低越浓，厚薄不匀，慢慢飘。m 是城里的位置，第一屏的平面图和立体的城共用
float shroud(vec2 m, float t, sampler2D s) {
  float n = texture(s, vec2(m.x * .42 + t * .006, m.y * .55 - t * .002)).b * .6 + texture(s, vec2(m.x * 1.1 - t * .009, m.y * 1.3)).r * .4;
  return .12 + .52 * smoothstep(.10, -1.05, m.y + (n - .5) * 1.10);
}`

// 立体的城还没取到时先用的平面图，两样对得上，换的时候只是慢慢化过去
const spriteShader = common + shroud + `
uniform sampler2D tex; uniform vec3 air, wash, foam; uniform float alpha, glow, calm, mist, solid;
void main() {
  vec4 c = texture(tex, q, -.6); c.rgb = mix(pow(c.rgb, vec3(.86)), air * c.a, .05 + .13 * smoothstep(.35, 1., q.y)); if (glow > 0.) c.rgb *= 1. + glow * power * smoothstep(.05, .35, c.r - c.b) * (N(q * 7. + t * .11).g - .4);
  c.rgb = mix(vec3(dot(c.rgb, vec3(.3, .59, .11))), c.rgb, calm) * wash; if (mist > 0. && solid > 0.) c.rgb = mix(c.rgb, foam * c.a, mist * shroud(vec2(q.x - .504, .531 - q.y) * 2.39, t, noise));
  o = c * alpha;
}`
// 一缕薄雾：没有图，全是现算的，自己会长、会散、会拉长
const veilShader = `#version 300 es
precision highp float; uniform sampler2D noise; uniform float t, seed, alpha; uniform vec2 size; uniform vec3 lit, shade; in vec2 q; out vec4 o;
float N(vec2 u) { return texture(noise, u).b * .52 + texture(noise, u * 2.1 + .31).r * .28 + texture(noise, u * 4.7 - .17).g * .14 + texture(noise, u * 9.3 + .6).a * .06; }
void main() {
  vec2 p = q * 2. - 1., u = q * size * vec2(.72, 1.9) + seed + t * vec2(.0042, .0009); u += (texture(noise, u * .7 + t * .0025).rg - .5) * vec2(.16, .07);
  float n = N(u), up = N(u + vec2(.010, .030)), fall = (1. - p.x * p.x) * (1. - p.y * p.y); fall *= fall * .4 + .6;
  float a = smoothstep(.18, .92, fall * (.10 + 1.45 * n)) * smoothstep(0., .25, fall);
  o = vec4(mix(shade, lit, clamp(.52 + (n - up) * 3.4 - p.y * .30, 0., 1.)), 1) * a * alpha;
}`

const birdShader = `#version 300 es
precision highp float; uniform float flap; uniform vec4 ink; in vec2 q; out vec4 o;
void main() { float x = abs(q.x - .5) * 2., y = (.5 - q.y) * 2., w = fwidth(y) * 1.2, bend = flap * (x * 1.15 - .62 * x * x) * .9 - .10 * x * x, a = smoothstep(w, -w, abs(y - bend) - (.15 * pow(1. - x, .7) * step(x, 1.))) * step(x, .98); a = max(a, smoothstep(w, -w, length(vec2(x * 2.6, y * 2.2)) - .42)); o = vec4(ink.rgb, 1) * a * ink.a; }`
// 最后一道：亮的地方往外漫一圈柔光，四角压暗一点。先缩成四分之一的小图，只留亮处，再一层比一层模糊地铺回去
const brightShader = `#version 300 es
precision highp float; uniform sampler2D tex; uniform vec2 one; uniform float cut; in vec2 q; out vec4 o;
void main() { vec2 u = vec2(q.x, 1. - q.y); vec3 c = (texture(tex, u + one).rgb + texture(tex, u - one).rgb + texture(tex, u + one * vec2(1., -1.)).rgb + texture(tex, u + one * vec2(-1., 1.)).rgb) * .25; o = vec4(c * smoothstep(cut, 1.02, max(c.r, max(c.g, c.b))), 1); }`
const finishShader = `#version 300 es
precision highp float; uniform sampler2D tex; uniform vec2 one; uniform float amount, dark; in vec2 q; out vec4 o;
vec3 soft(vec2 u, float l) { vec2 d = one * exp2(l) * .5; return (textureLod(tex, u + d, l).rgb + textureLod(tex, u - d, l).rgb + textureLod(tex, u + d * vec2(1., -1.), l).rgb + textureLod(tex, u + d * vec2(-1., 1.), l).rgb) * .25; }
void main() { vec2 u = vec2(q.x, 1. - q.y), e = (q - .5) * vec2(1., .82); o = vec4((textureLod(tex, u, 1.).rgb * .30 + soft(u, 2.6) * .45 + soft(u, 4.2) * .55) * amount, 1. - dark * smoothstep(.10, .46, dot(e, e) * 1.25)); }`

// 第一屏漂在水面上的雾带：画面位置、宽和高、飘的速度。往里推的时候会从镜头两边过去
const banks = {
  phone: [{x:-.10, y:.628, w:1.30, h:.050, v:.0070, near:1.0, o:.50}, {x:.62, y:.652, w:1.15, h:.060, v:.0088, near:1.12, o:.42}, {x:-.45, y:.718, w:1.50, h:.085, v:.0110, near:1.3, o:.26}],
  desktop: [{x:-.05, y:.664, w:.72, h:.050, v:.0038, near:1.0, o:.50}, {x:.52, y:.676, w:.80, h:.056, v:.0046, near:1.05, o:.46}, {x:.20, y:.735, w:1.00, h:.085, v:.0056, near:1.2, o:.26}]
}
// 第一屏绕着城的薄云：在城图里的位置、宽和高，back 是从城后面过
const wisps = [{u:.16, v:.640, w:.70, h:.110, o:.50, back:true}, {u:.88, v:.700, w:.70, h:.110, o:.50, back:true}, {u:.60, v:.415, w:.50, h:.050, o:.42}, {u:.28, v:.560, w:.46, h:.060, o:.40}, {u:.70, v:.690, w:.62, h:.085, o:.55}, {u:.40, v:.835, w:.86, h:.115, o:.70}]
// 城图里最前面那根尖柱的位置，它单独成一层，近处经过时比城身快
const post = [.43, .47792, .51208, .74208]
// 正面图的镜头：焦距、城轴和镜头高度在图上的位置
const portrait = {focus:1259/1254, x:632/1254, y:666/1254}

const ramp = (a,b,x) => { x = Math.min(1,Math.max(0,(x-a)/(b-a))); return x*x*(3-2*x) }
/** 离开第一屏的程度，0 是原样，1 是已经飞起来。 */
export const leaving = scroll => ramp(.004,.05,scroll)
const looks = {
  day: {lit:[.93,.965,.985], mid:[.67,.775,.86], shade:[.34,.46,.64], low:0, sea:[.07,.24,.42], air:[.38,.52,.68], cloud:.94, stars:0, glow:0, foam:[.70,.785,.835], haze:[.50,.645,.745], cool:[.90,.94,1.08], wash:[.86,.87,1.02], calm:.92, mist:1, deep:[.030,.150,.290], shallow:[.085,.300,.450], sun:[.55,.62,.56], fog:.12, white:[.87,.925,.97], dawn:[[.48,.48,.78],[.86,.88,.97],.34,.56], steel:[1.01,1.04,1.10,.68], beam:[1.40,1.24,1.06], side:[.10,.12,.16], lamp:[0,0,0,0], key:[.66,.52,.34,.06], rim:[.30,.38,.50], back:[-.5,.6,-.4], lens:[.72,.20,.20], birds:{flocks:2, ink:[.13,.17,.25,.80]}},
  dusk: {lit:[1,.80,.68], mid:[.93,.42,.52], shade:[.40,.17,.46], low:.34, sea:[.55,.16,.42], air:[.98,.52,.50], cloud:.92, stars:.5, glow:0, foam:[.86,.55,.62], haze:[1,.62,.48], cool:[.84,.76,1.04], wash:[1,1,1], calm:1, mist:.22, deep:[.20,.045,.20], shallow:[.46,.13,.32], sun:[.55,.42,.56], fog:.12, white:[.96,.68,.70], bank:{lit:[1,.88,.76], mid:[.98,.55,.56], shade:[.40,.17,.44]}, steel:[1,1,1,1], beam:[1.62,1.42,.80], side:[.06,.05,.16], lamp:[.80,.42,.14,.34], spill:[.7,.30,.10], halo:.35, ember:[.26,.085,.015], key:[.62,.24,.04,.12], rim:[.72,.32,.18], back:[.1,.25,-1], lens:[.58,.34,.30], birds:{flocks:1, ink:[.16,.055,.16,.85]}},
  night: {lit:[.50,.62,.92], mid:[.22,.31,.62], shade:[.06,.10,.28], low:.60, sea:[.03,.07,.22], air:[.10,.24,.52], cloud:.8, stars:.9, glow:1.1, foam:[.17,.24,.46], haze:[.12,.27,.52], cool:[.88,.96,1.08], wash:[1,1,1], calm:1, mist:.20, deep:[.012,.030,.105], shallow:[.035,.085,.22], sun:[.35,.75,.45], fog:.12, white:[.24,.34,.60], bank:{lit:[.62,.74,.96], mid:[.130,.195,.400], shade:[.012,.026,.095]}, ember:[.40,.20,.055], key:[.34,.36,.42,.10], rim:[.26,.30,.52], back:[-.4,.35,-.85], lens:[.42,.55,.38], steel:[1,1,1,1], beam:[.98,.86,.62], side:[1.25,1.30,1.05], lamp:[.98,.64,.24,.95], spill:[4.6,2.5,.92], halo:1, over:{beam:[2.3,2.4,2.6], side:[.16,.19,.27], cool:[.80,.90,1.10], moon:[.72,.95,1.42,.80], veil:[.060,.095,.205,.55]}}
}
for (const look of Object.values(looks)) { const n = Math.hypot(...look.sun); look.sun = look.sun.map(v => v/n) }
// 天空图里海平线的高度，浮空城的中心、上沿和宽度
/** 第一屏的镜头朝着哪个方位，和最后停在水面上时一样。 */
const facing = 6
export const stage = {
  phone: {day:.6215, dusk:.6170, night:.6180, castle:[.633,.2600,.63], ratio:9/16},
  desktop: {day:.6600, dusk:.6620, night:.6560, castle:[.752,.1930,.300], ratio:3/2}
}

export function createScene(canvas) {
  const gl = canvas.getContext('webgl2',{alpha:true, antialias:true, premultipliedAlpha:true, powerPreference:'low-power'})
  if (!gl) return null
  // 各种画法一起交给显卡去准备，不在这里等：等的时候页面会顿住。都好了再开始画
  const together = gl.getExtension('KHR_parallel_shader_compile'), made = []
  function program(fragment, top = vertex) {
    const id = gl.createProgram(), parts = [[gl.VERTEX_SHADER,top],[gl.FRAGMENT_SHADER,fragment]].map(([type,code]) => { const part = gl.createShader(type); gl.shaderSource(part,code); gl.compileShader(part); gl.attachShader(id,part); return part })
    gl.bindAttribLocation(id,0,'p'); gl.linkProgram(id)
    let names
    const one = {id, get at() {
      if (names) return names
      if (!gl.getProgramParameter(id,gl.LINK_STATUS)) throw Error(parts.map(part => gl.getShaderInfoLog(part)).join('') || gl.getProgramInfoLog(id))
      names = {}
      for (let i = gl.getProgramParameter(id,gl.ACTIVE_UNIFORMS); i--;) { const {name} = gl.getActiveUniform(id,i); names[name] = gl.getUniformLocation(id,name) }
      return names
    }}
    made.push(one)
    return one
  }
  /** 等所有画法准备好；一种一种认名字，中间让页面先喘口气。有一种不行就报错，照旧用静态图。 */
  let checked
  const prepared = () => checked ??= (async () => {
    const pause = () => new Promise(done => setTimeout(done,16))
    if (together) while (!made.every(({id}) => gl.getProgramParameter(id,together.COMPLETION_STATUS_KHR) || gl.isContextLost())) await pause()
    for (const one of made.slice()) { void one.at; await pause() }
  })()
  const fog = program(fogShader), sprite = program(spriteShader), haze = program(veilShader), bird = program(birdShader), bright = program(brightShader), last = program(finishShader)
  const flat = gl.createVertexArray()
  gl.bindVertexArray(flat)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)
  gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)

  function texture(source, repeat) {
    const id = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,id)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,repeat !== true)
    if (repeat === true) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,source)
    else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source)
    source.close?.(); gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    const wrap = repeat === true ? gl.REPEAT : repeat || gl.CLAMP_TO_EDGE
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap)
    return id
  }
  // 四张可以无缝拼接的柔和噪声，波纹、云边和星光都用它
  function clouds() {
    const n = 256, out = new Uint8Array(n*n*4), field = new Float32Array(n*n)
    let seed = 11
    const random = () => (seed = (seed*16807) % 2147483647) / 2147483647
    for (let c = 0; c < 4; c++) {
      field.fill(0)
      for (let step = c === 2 ? 4 : 8, weight = 1; step <= 64; step *= 2, weight *= .55) {
        const grid = Float32Array.from({length:step*step},random)
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
          const fx = x/n*step, fy = y/n*step, x0 = fx|0, y0 = fy|0, x1 = (x0+1)%step, y1 = (y0+1)%step
          let a = fx-x0, b = fy-y0
          a = a*a*(3-2*a); b = b*b*(3-2*b)
          field[y*n+x] += weight*((grid[y0*step+x0]*(1-a)+grid[y0*step+x1]*a)*(1-b)+(grid[y1*step+x0]*(1-a)+grid[y1*step+x1]*a)*b)
        }
      }
      let low = Infinity, high = -Infinity
      for (const v of field) { low = Math.min(low,v); high = Math.max(high,v) }
      for (let i = 0; i < n*n; i++) out[i*4+c] = 255*(field[i]-low)/(high-low)
    }
    return out
  }
  const noise = texture(clouds(),true), city = createCity(gl,program,noise,shroud), air = createAir(gl,texture), world = createWorld(gl,program,noise,flat,air), vista = createVista(gl,program,noise,texture,flat)
  let set = null

  const drop = old => { if (old) for (const key of ['castle','pillar']) if (old[key]) gl.deleteTexture(old[key]); old?.views?.forEach(id => gl.deleteTexture(id)); air.drop(old?.dome) }
  /** 换天色：图片交上来以后一次换好，旧的随即释放。 */
  function load({name, wide, castle, pillar, land, plate, stars}) {
    const old = set
    set = {name, wide, dome:air.load(name,{land, plate, stars}), castle:texture(castle), pillar:texture(pillar)}
    drop(old)
  }
  /** 往下滑要用的东西晚一步送到：城的形状、五张关键画面和各种材料的底色。一样一样往显卡里搬，中间让画面先走一帧，手机上不会顿住。 */
  async function deepen(name, {shape, views, tone}) {
    const now = set, made = [], rest = () => new Promise(done => setTimeout(done,40))
    if (now?.name !== name) return
    if (shape) { city.shape(shape); await rest() }
    for (const image of views) {
      // 搬到一半换了天色，这几张就不要了
      if (set !== now) { made.forEach(id => gl.deleteTexture(id)); return }
      made.push(texture(image)); await rest()
    }
    if (set !== now) { made.forEach(id => gl.deleteTexture(id)); return }
    now.tone = tone; now.views = made
  }
  function use(program, time, power, H, aspect) {
    gl.useProgram(program.id)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,noise)
    gl.uniform1i(program.at.noise,0); gl.uniform1f(program.at.t,time); gl.uniform1f(program.at.H,H)
    gl.uniform1f(program.at.power,power); gl.uniform1f(program.at.aspect,aspect)
  }

  /** 画一帧。x、y、w、h 是整张天空图此刻在画面上的位置和大小，part 是往下滑的进度，力度 0 时静止。
   * rest 是停着看风景的程度：停在菜单时最大，城浮得明显；一往下滑就收回去。drift 是云走过的时间。
   * close 是刚穿出云时离城有多近：1 时城撑满画面，退到 0 就是首页原来的取景。
   * dawn 是开场的雾蓝色还剩多少：落到首页时是 1，慢慢散成这个天色本来的蓝。
   * grain 和 steps 是云海的精细程度，显卡慢时调低。given 是指定的镜头，只有检查时用。 */
  function draw({x, y, w, h, width, height, part, time, power, rest = 0, drift = time, close = 0, dawn = 0, calm = 1, grain = .5, steps = 72, given, whole}) {
    if (!set) return
    // 立体的城到齐以后，用一秒多从平面图慢慢化过去
    solid = !deepened() ? 0 : whole ?? Math.min(1,solid+Math.min(.1,Math.max(0,time-before))/1.4); before = time
    const {name} = set, look = looks[name], cloud = white(part)
    if (warmed < 3 && part < .002 && deepened()) warm({width, height, time, power, look, grain, steps})
    gl.viewport(0,0,canvas.width,canvas.height); gl.clear(gl.DEPTH_BUFFER_BIT)
    if (part*length >= swap && deepened()) film({width, height, part, time, power, look, calm, grain, steps, given})
    else {
      const shove = push(part), near = close+shove*.70
      first({...(near > 0 ? nearer({x, y, w, h, width, height},near) : {x, y, w, h}), width, height, time, power, rest:rest*(1-shove), drift, close:near, calm, look, grain, steps})
    }
    // 迎面的那朵云：钻进去以前是首页那张画，钻出来就在云海上空
    if (cloud > .002) vista.cover({width, height, time, name, amount:cloud, travel:part*length*.62, part:part*length > swap ? 1 : 0, tone:1, body:.55, foam:look.white, middle:[.5,.45]})
    finish(look)
    if (dawn > .002 && look.dawn) mist(dawn,(y+stage[set.wide ? 'desktop' : 'phone'][name]*h)/height,time,power,width/height,look.dawn)
  }
  let grab = null, glow = null, solid = 0, before = 0
  const mix = (a,b,k) => a.map((v,i) => v+(b[i]-v)*k)
  const sheetOf = (w,h,levels) => { const id = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,id); gl.texStorage2D(gl.TEXTURE_2D,levels,gl.RGBA8,w,h); for (const [key,value] of [[gl.TEXTURE_MIN_FILTER,levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,key,value); return id }
  /** 收尾：柔光和暗角。look.lens 是 [从多亮算起, 多强, 四角多暗]。 */
  function finish(look) {
    const W = canvas.width, H = canvas.height, [cut,amount,dark] = look.lens
    if (grab?.w !== W || grab.h !== H) {
      if (grab) { gl.deleteTexture(grab.id); gl.deleteTexture(glow.id); gl.deleteFramebuffer(glow.board) }
      const w = Math.max(64,W>>2), h = Math.max(64,H>>2); grab = {id:sheetOf(W,H,1), w:W, h:H}; glow = {id:sheetOf(w,h,6), w, h, board:gl.createFramebuffer()}
      gl.bindFramebuffer(gl.FRAMEBUFFER,glow.board); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,glow.id,0); gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,grab.id); gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,W,H)
    gl.bindVertexArray(flat); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER,glow.board); gl.viewport(0,0,glow.w,glow.h)
    gl.useProgram(bright.id); gl.uniform1i(bright.at.tex,1); gl.uniform2f(bright.at.one,1/W,1/H); gl.uniform1f(bright.at.cut,cut); gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.viewport(0,0,W,H); gl.bindTexture(gl.TEXTURE_2D,glow.id); gl.generateMipmap(gl.TEXTURE_2D)
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE,gl.SRC_ALPHA,gl.ZERO,gl.ONE)
    gl.useProgram(last.id); gl.uniform1i(last.at.tex,1); gl.uniform2f(last.at.one,1/glow.w,1/glow.h); gl.uniform1f(last.at.amount,amount); gl.uniform1f(last.at.dark,dark); gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  }
  /** 远处飞过的鸟。cam 是此刻看天的镜头。 */
  function flight(cam, time, look) {
    if (!look.birds) return
    gl.useProgram(bird.id); gl.bindVertexArray(flat); gl.uniform4fv(bird.at.ink,look.birds.ink); gl.uniform1f(bird.at.depth,0); gl.uniform4f(bird.at.spin,0,0,0,1)
    const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2], shape = canvas.width/canvas.height
    for (const one of birds(time,look.birds.flocks)) {
      const d = air.aimed(one.az,one.e), z = dot(d,cam.z); if (z < .2) continue
      const x = (cam.fx*dot(d,cam.x)/z+cam.cx)*.5+.5, y = .5-(cam.fy*dot(d,cam.y)/z+cam.cy)*.5, h = Math.max(.0036,one.size*Math.PI/180*cam.fy*.25), w = h/shape
      if (x < -.05 || x > 1.05 || y < -.05 || y > 1.05) continue
      gl.uniform4f(bird.at.box,x-w,y-h,x+w,y+h); gl.uniform1f(bird.at.flap,one.flap); gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    }
  }
  /** 开场的薄雾：天顶偏紫，越靠近海平线越白，一团一团地散开，露出这个天色本来的蓝。line 是海平线在屏幕上的高度。 */
  function mist(amount, line, time, power, wideness, [high,low,top,bottom]) {
    use(fog,time,power,line,wideness); gl.uniform4f(fog.at.box,0,0,1,1); gl.uniform4f(fog.at.spin,0,0,0,1); gl.uniform1f(fog.at.depth,0)
    gl.uniform1f(fog.at.amount,amount); gl.uniform3fv(fog.at.high,high); gl.uniform3fv(fog.at.low,low); gl.uniform2f(fog.at.strong,top,bottom)
    gl.bindVertexArray(flat); gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
  }
  /** 第一屏：天和水、立体的城、绕着它的薄云。城的取景和那张平面图完全一样，立体的还没取到就先用平面的。 */
  function first({x, y, w, h, width, height, time, power, rest, drift, close, calm, look, grain, steps}) {
    const {name,wide} = set, place = stage[wide ? 'desktop' : 'phone'], H = place[name], ratio = place.ratio, [cx,cy,cw] = place.castle
    // 塔底离水面很近，所以从原位往上浮，再落回原位，不往水里沉
    const lift = power*((Math.sin(time*.62)*.0052+Math.sin(time*.27+1)*.0022)*(1-rest)-rest*(wide ? .0120 : .0185)*(1-.86*Math.sin(time*.88)-.14*Math.sin(time*.33+1))), lean = power*rest*.0105*Math.sin(time*.47+.6)
    const size = cw*w, left = x+(cx-cw/2)*w, top = y+(cy+lift)*h, line = y+H*h, middle = [left+portrait.x*size,top+portrait.y*size]
    // 天和水看的是真实的方向：把这张取景换算成一台平视的镜头
    const reach = 1.15, dx = width/w, dy = height/h, fx = 2/(dx*ratio*reach), fy = 2/(dy*reach), a = facing*Math.PI/180
    const eye = {from:[0,sea+.62,0], x:[Math.cos(a),0,Math.sin(a)], y:[0,1,0], z:[Math.sin(a),0,-Math.cos(a)], fx, fy, cx:-(-x/w+dx/2-.5)*2/dx, cy:-(H+y/h-dy/2)*2/dy}
    // 镜头绕着城极慢地来回，城的前后左右错开一点，看得出是立体的
    const cam = solid > 0 && city.camera({from:[0,0,2.4], to:[0,0,0], roll:lean},{focus:portrait.focus*size, middle, width, height, sway:power*solid*(3.4*Math.sin(time*.105)+.8*Math.sin(time*.31+2)), lift:0})
    const spot = (u0,v0,u1,v1) => [left+u0*size,top+v0*size,left+u1*size,top+v1*size]
    const plane = (one,[ax,ay,bx,by],turn) => { gl.uniform4f(one.at.box,ax/width,ay/height,bx/width,by/height); gl.uniform4f(one.at.spin,turn,(left+size/2)/width,(top+size/2)/height,width/height); gl.uniform1f(one.at.depth,0); gl.drawArrays(gl.TRIANGLE_STRIP,0,4) }
    const flat0 = (amount,down) => {
      const turned = b => down ? [b[0],2*line-b[1],b[2],2*line-b[3]] : b
      use(sprite,time,power,H,ratio); gl.bindVertexArray(flat); gl.uniform1i(sprite.at.tex,1); gl.activeTexture(gl.TEXTURE1)
      for (const key of ['air','wash','foam']) gl.uniform3fv(sprite.at[key],look[key])
      gl.uniform1f(sprite.at.glow,look.glow); gl.uniform1f(sprite.at.calm,look.calm); gl.uniform1f(sprite.at.mist,look.mist); gl.uniform1f(sprite.at.solid,1); gl.uniform1f(sprite.at.alpha,amount)
      gl.bindTexture(gl.TEXTURE_2D,set.castle); plane(sprite,turned(spot(0,0,1,1)),0); gl.bindTexture(gl.TEXTURE_2D,set.pillar); plane(sprite,turned(spot(...post)),0)
    }
    const mists = (list,put) => { const {lit,mid,shade} = look.bank ?? look; gl.useProgram(haze.id); gl.bindVertexArray(flat); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,noise); gl.uniform1i(haze.at.noise,0); gl.uniform1f(haze.at.t,time)
      gl.uniform3fv(haze.at.lit,mix(mix(mid,lit,.55),look.foam,.45)); gl.uniform3fv(haze.at.shade,mix(mix(shade,mid,.55),look.foam,.45))
      list.forEach((c,i) => { const b = put(c,i); if (b[2] < 0 || b[0] > width || b[3] < 0 || b[1] > height) return; gl.uniform2f(haze.at.size,(b[2]-b[0])/h,(b[3]-b[1])/h); gl.uniform1f(haze.at.seed,i*.237+(c.v ? .6 : .1)); gl.uniform1f(haze.at.alpha,c.o*look.cloud); plane(haze,b,0) }) }
    const around = (c,i) => { const u = c.u+power*(Math.sin(time*.043+i*1.9)*.10+rest*.03*Math.sin(time*.17+i*2.6)), v = c.v+power*.010*Math.sin(time*.11+i*2.2); return spot(u-c.w/2,v-c.h/2,u+c.w/2,v+c.h/2) }
    world.draw({cam:eye, set, look, view:{...sight(), time, power, calm}, grain, steps, sky:{cover:0, open:0, mirror:.60, still:.85}, drawCity:kind => {
      const down = kind === 'mirror'
      if (!down) mists(wisps.filter(c => c.back),around)
      if (cam) city.drawCity(down ? city.flip(cam,1-2*line/height) : cam,0,set,look,time,power,0,look.fog,!down)
      if (solid < 1) flat0(1-solid,down)
    }})
    mists(wisps.filter(c => !c.back),(c,i) => around(c,i+2))
    mists(banks[wide ? 'desktop' : 'phone'],(c,i) => {
      const span = 1.25+c.w, home = ((c.x+c.w+.1+c.v*drift*power) % span + span) % span - c.w - .1, bob = power*rest*.004*Math.sin(time*.52+i*2.3), k = 1+1.5*close
      return [x+home*w,y+(c.y-c.h/2+bob)*h,x+(home+c.w)*w,y+(c.y+c.h/2+bob)*h].map((v,n) => middle[n%2]+(v-middle[n%2])*k)
    })
    flight(eye,time,look)
  }

  const sight = () => ({span:set.wide ? broad : tall, middle:facing, spread:set.wide ? 36 : 13, ceiling:set.wide ? 34 : 35})
  /** 飞起来以后：同一台镜头看天、海、云海和城。 */
  function film({width, height, part, time, power, look, calm = 0, grain, steps, given}) {
    const shot = given || pose(part,width/height)
    // 停在水面上时城是活的：慢慢浮起来、落下去，轻轻地歪，也慢慢转过一点侧面；在路上飞的时候收着
    const rest = ramp(.80,.95,part), {lift,lean,turned} = afloat(time,ramp(.80,.97,part),power)
    const cam = city.camera({...shot, spin:(shot.spin ?? 0)+turned},{focus:lens(shot.fov)*height/2*(1-.10*bars(part)), middle:[width/2,height*(.5+(shot.sink ?? 0))], width, height, sway:power*(Math.sin(time*.17)*.7+Math.sin(time*.071)*.5), lift})
    // 停下来的时候城端端正正对着人，水里只剩它碎开的光
    const upright = city.stand(cam,shot.stand,lean), mirrored = city.stand(city.mirror(cam,sea-lift),shot.stand,lean)
    world.draw({cam, mirrored, set, look, view:{...sight(), time, power, calm}, grain, steps, sky:{cover:shot.cover, open:shot.open, mirror:ramp(.60,.72,part)*(1-.55*rest), still:1+1.2*rest},
      drawCity:(kind,eye) => kind === 'depth' ? city.drawRange(upright) : city.drawCity(kind === 'body' ? upright : eye,part,set,look,time,power,0,look.fog,kind === 'body')})
    flight(cam,time,look)
  }
  /** 显卡第一次用一种画法要停下来准备。趁停在首页时分三帧先各画一遍，马上又被首页盖住，看不见。 */
  let warmed = 0
  function warm(place) {
    const part = warmed === 2 ? 1 : .5
    gl.viewport(0,0,canvas.width,canvas.height); gl.clear(gl.DEPTH_BUFFER_BIT)
    film({...place, part, given:{...pose(part,place.width/place.height), cover:warmed === 1 ? 1 : 0, open:0}})
    warmed++
  }
  const deepened = () => Boolean(set?.views && city.ready() && world.sow(8))
  // 以城为中心放大整张画，城放在画面正中偏上；退回去的时候湖和雪山从下面露出来
  function nearer({x, y, w, h, width, height}, close) {
    const place = stage[set.wide ? 'desktop' : 'phone'], [cx,cy,cw] = place.castle, mid = cy+cw*place.ratio*.5, big = 1+(set.wide ? 1.1 : .95)*close, px = x+cx*w, py = y+mid*h
    return {x:px+(width*.5-px)*close-cx*w*big, y:py+(height*.45-py)*close-mid*h*big, w:w*big, h:h*big}
  }
  /** 开场的远眺，和它落到首页的这一段。
   * @param {Parameters<typeof draw>[0] & {shot:ReturnType<typeof import('./vista.js').flight>, speed:number}} place */
  function arrive(place) {
    const {shot, speed, ...home} = place, {width, height, time, power} = home
    gl.viewport(0,0,canvas.width,canvas.height)
    if (shot.home) draw({...home, close:shot.close})
    else { vista.draw({width, height, time, power, shot, speed}); if (vista.name()) finish(looks[vista.name()]) }
    const spot = set && stage[set.wide ? 'desktop' : 'phone']
    vista.cover({width, height, time, amount:shot.white, travel:time*.55, part:shot.home ? 1 : 0, tone:shot.tone, foam:looks[set?.name ?? 'day'].foam, middle:spot && shot.home ? [.5+((home.x+spot.castle[0]*home.w)/width-.5)*(1-shot.close),.45] : [.5,.45]})
  }
  function resize(width, height, density) {
    const w = Math.round(width*density), h = Math.round(height*density)
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
  }
  return {load, deepen, draw, arrive, vista, resize, prepared, shaped:city.ready, deep:deepened, ready:() => Boolean(set)}
}
