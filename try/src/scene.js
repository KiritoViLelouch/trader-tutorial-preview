// 首页的活背景。第一屏是天、海、浮空城和云各一层；往下滑时镜头钻进迎面的云，出来换成立体的世界（world.js），沿 voyage.js 的航线走。
// 没有 WebGL2，或系统要求减少动态时不启动，静态图照常显示。
import {createCity} from './city.js'
import {bars, length, lens, pose, push, swap, white} from './voyage.js'
import {createVista} from './vista.js'
import {createWorld, sea} from './world.js'

const common = `#version 300 es
precision highp float;
uniform sampler2D noise; uniform float t, H, power, aspect; in vec2 q; out vec4 o;
vec4 N(vec2 u) { return texture(noise, u); }
// 水面按远近铺开：越靠近海平线，波纹越密越小
vec4 wave(vec2 w) {
  float d = (w.y - H) / (1. - H), z = 1. / (d + .07); vec2 g = vec2((w.x - .5) * z * aspect, z);
  vec4 a = N(g * vec2(.16, .62) + vec2(.010, .052) * t), b = N(g * vec2(.27, .95) + vec2(-.014, .037) * t + .37);
  return vec4((a.r + b.g - 1.) * .020 * pow(d, .75), (a.g + b.r - 1.) * .034 * d, smoothstep(.60, .86, (a.b + b.a) * .5), d);
}`
const vertex = `#version 300 es
in vec2 p; uniform vec4 box, spin; uniform float depth; out vec2 q;
void main() { q = p; vec2 s = mix(box.xy, box.zw, p), e = (s - spin.yz) * vec2(spin.w, 1.); s += spin.x * vec2(-e.y / max(spin.w, .001), e.x); gl_Position = vec4(s.x * 2. - 1., 1. - s.y * 2., depth, 1); }`

const skyShader = common + `
uniform sampler2D far, clear; uniform float veil, stars, low, mist; uniform vec4 view; uniform vec3 foam;
void main() {
  vec2 w = mix(view.xy, view.zw, q), s = w; float shine = 0.;
  if (w.y > H) { vec4 r = wave(w); s += r.xy * power; s.y = max(s.y, H + .0008); shine = r.z * smoothstep(0., .25, r.w); }
  vec3 c = texture(far, s, -.6).rgb;
  if (veil > 0.) {
    float y = w.y > H ? 2. * H - w.y : w.y;
    float n = N(vec2(w.x * .9 * aspect + t * .004, y * 1.9 - w.x * .5)).b;
    c = mix(texture(clear, s, -.6).rgb, c, smoothstep(-.5, 0., n));
  }
  float far0 = abs(w.y - H);
  // 海越远越淡，到海平线和它正上方那一段天同色，水天之间没有一条线
  vec3 edge = textureLod(far, vec2(w.x, H - .022), 5.).rgb; c = mix(c, edge, (w.y < H ? .62 : .86) * exp(-far0 / (w.y < H ? .008 : .020)));
  if (mist > 0.) { // 水天相接处的雾：慢慢飘，有厚有薄
    float n = N(vec2(w.x * aspect * .75 + t * .005, w.y * 2.3)).b * .62 + N(vec2(w.x * aspect * 1.9 - t * .008, w.y * 5.1 + .3)).r * .38;
    c = mix(c, foam, mist * .54 * smoothstep(.12, .95, exp(-far0 / (w.y < H ? .085 : .060)) * (.35 + 1.3 * n)));
    if (w.y < H) { float k = N(vec2(w.x * aspect * .38 + t * .003, w.y * 1.25 + .6)).b * .6 + N(vec2(w.x * aspect * .9 - t * .005, w.y * 2.7)).r * .4; c = mix(c, foam, mist * .66 * smoothstep(.34, .74, k + .16 * smoothstep(.22, .04, far0)) * smoothstep(.44, .08, far0)); }
  }
  float l = dot(c, vec3(.3, .59, .11));
  c += mix(c, vec3(l), .45) * shine * .40 * power * smoothstep(.10, .55, l);
  if (stars > 0. && w.y < H) c *= 1. + stars * power * (1. - smoothstep(low * .75, low, w.y)) * smoothstep(.42, .85, l) * (N(w * vec2(aspect, 1.) * 9. + t * .05).r - .5);
  o = vec4(c, 1);
}`

const fogShader = common + `uniform vec3 high, low; uniform vec2 strong; uniform float amount; void main() {
  float d = q.y - H, near0 = exp(-d * d / (d < 0. ? .075 : .030)), n = N(vec2(q.x * aspect * .42 + t * .010, q.y * .85)).b * .6 + N(vec2(q.x * aspect * 1.05 - t * .013, q.y * 2.1 + .4)).r * .4;
  float a = mix(strong.x, strong.y, near0) * smoothstep(0., 1., amount * 1.6 - .6 * clamp(n * 2.6 - .80, 0., 1.)); o = vec4(mix(high, low, near0), 1) * a; }`

export const shroud = `// 城身上的雾：越低越浓，厚薄不匀，慢慢飘。m 是城里的位置，第一屏的平面图和立体的城共用
float shroud(vec2 m, float t, sampler2D s) {
  float n = texture(s, vec2(m.x * .42 + t * .006, m.y * .55 - t * .002)).b * .6 + texture(s, vec2(m.x * 1.1 - t * .009, m.y * 1.3)).r * .4;
  return .12 + .52 * smoothstep(.10, -1.05, m.y + (n - .5) * 1.10);
}`

const spriteShader = common + shroud + `
uniform sampler2D tex; uniform vec4 src, area; uniform vec3 lit, mid, shade, sea, air; uniform vec3 wash, foam; uniform float gone, seed, alpha, water, cloud, glow, calm, mist, solid;
void main() {
  vec2 u = q; float k = 1., d = 0.;
  if (water > 0.) {
    vec2 w = mix(area.xy, area.zw, q); if (w.y < H + .0008) discard;
    vec4 r = wave(w); d = r.w; u += r.xy * power * .85 / (area.zw - area.xy); u.y = 1. - u.y;
  }
  if (cloud > 0.) {
    vec4 n = N(u * vec2(.55, .4) + seed + vec2(t * .004, 0)); u += (n.rg - .5) * (.035 * power + .22 * gone) * vec2(1, .8);
    k = smoothstep(gone * 1.5 - .5, gone * 1.5, N(u * vec2(.8, .5) + seed * 1.7).b);
  }
  if (u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1.) discard;
  vec4 c = texture(tex, mix(src.xy, src.zw, u), -.6);
  if (cloud > 0.) { float l = smoothstep(.35, 1., c.r / max(c.a, .01)); c = vec4((l < .5 ? mix(shade, mid, l * 2.) : mix(mid, lit, l * 2. - 1.)) * c.a, c.a); }
  else { c.rgb = mix(pow(c.rgb, vec3(.86)), air * c.a, .05 + .13 * smoothstep(.35, 1., u.y)); if (glow > 0.) c.rgb *= 1. + glow * power * smoothstep(.05, .35, c.r - c.b) * (N(u * 7. + t * .11).g - .4);
    c.rgb = mix(vec3(dot(c.rgb, vec3(.3, .59, .11))), c.rgb, calm) * wash; if (mist > 0. && solid > 0.) c.rgb = mix(c.rgb, foam * c.a, mist * shroud(vec2(u.x - .504, .531 - u.y) * 2.39, t, noise)); }
  if (water > 0.) { c.rgb = mix(c.rgb, sea * c.a, .30 + .25 * d); c *= 1. - .35 * d; }
  o = c * k * alpha;
}`

// 天上的云：图块、画面位置、宽度、飘的速度。near 是离镜头近的云，跟着城的高低走，往下降时会从中间穿过去。
const flocks = {
  phone: [
    {s:0, x:-.22, y:.445, w:.62, v:.0030}, {s:1, x:.80, y:.425, w:.66, v:.0026}, {s:3, x:.02, y:.572, w:.46, v:.0022}, {s:3, x:.78, y:.585, w:.40, v:.0020},
    {s:2, x:.30, y:.535, w:.30, v:.0024}, {s:5, x:.05, y:.315, w:.26, v:.0045},
    {s:6, x:-.10, y:.640, w:1.15, v:.0085, near:1.0, o:.72}, {s:0, x:-.34, y:.660, w:.86, v:.0100, near:1.12, o:.95}, {s:1, x:.70, y:.690, w:.95, v:.0110, near:1.2, o:.95}, {s:3, x:.10, y:.790, w:.95, v:.0120, near:1.3, o:.9}
  ],
  desktop: [
    {s:0, x:.02, y:.50, w:.27, v:.0016}, {s:1, x:.80, y:.33, w:.30, v:.0015}, {s:2, x:.54, y:.47, w:.19, v:.0014}, {s:3, x:.28, y:.575, w:.24, v:.0012},
    {s:3, x:.72, y:.592, w:.22, v:.0011}, {s:0, x:.33, y:.40, w:.16, v:.0017}, {s:5, x:.16, y:.30, w:.12, v:.0024},
    {s:6, x:-.05, y:.640, w:.62, v:.0045, near:1.0, o:.72}, {s:6, x:.50, y:.655, w:.66, v:.0045, near:1.05, o:.7}, {s:0, x:-.10, y:.690, w:.40, v:.0055, near:1.12, o:.95},
    {s:1, x:.68, y:.700, w:.46, v:.0060, near:1.2, o:.95}, {s:3, x:.26, y:.785, w:.44, v:.0065, near:1.3, o:.9}
  ]
}
// 第一屏贴着城身的薄云：在城图里的位置和宽度
const wisps = [{s:4, u:.37, v:.300, w:.17}, {s:5, u:.70, v:.372, w:.21}, {s:7, u:.34, v:.470, w:.11}, {s:5, u:.27, v:.668, w:.24}, {s:4, u:.63, v:.592, w:.20}, {s:6, u:.52, v:.830, w:.70, o:.55}]
// 城图里最前面那根尖柱的位置，它单独成一层，近处经过时比城身快
const post = [.43, .47792, .51208, .74208]
// 正面图的镜头：焦距、城轴和镜头高度在图上的位置
const portrait = {focus:1259/1254, x:632/1254, y:666/1254}

const ramp = (a,b,x) => { x = Math.min(1,Math.max(0,(x-a)/(b-a))); return x*x*(3-2*x) }
/** 离开第一屏的程度，0 是原样，1 是已经飞起来。 */
export const leaving = scroll => ramp(.004,.05,scroll)
const looks = {
  day: {lit:[.93,.965,.985], mid:[.67,.775,.86], shade:[.34,.46,.64], low:0, sea:[.07,.24,.42], air:[.38,.52,.68], cloud:.94, stars:0, glow:0, foam:[.70,.785,.835], haze:[.50,.645,.745], cool:[.90,.94,1.08], wash:[.86,.87,1.02], calm:.92, mist:1, deep:[.030,.150,.290], shallow:[.085,.300,.450], sun:[.55,.62,.56], fog:.12, white:[.87,.925,.97], dawn:[[.48,.48,.78],[.86,.88,.97],.34,.56], steel:[.95,.985,1.05,.66], beam:[1.40,1.24,1.06], side:[.10,.12,.16], lamp:[0,0,0,0]},
  dusk: {lit:[1,.80,.68], mid:[.93,.42,.52], shade:[.40,.17,.46], low:.34, sea:[.55,.16,.42], air:[.98,.52,.50], cloud:.92, stars:.5, glow:0, foam:[.86,.55,.62], haze:[1,.62,.48], cool:[.84,.76,1.04], wash:[1,1,1], calm:1, mist:.22, deep:[.20,.045,.20], shallow:[.46,.13,.32], sun:[.55,.42,.56], fog:.12, white:[.96,.68,.70], bank:{lit:[1,.88,.76], mid:[.98,.55,.56], shade:[.40,.17,.44]}, steel:[1,1,1,1], beam:[1.62,1.42,.80], side:[.06,.05,.16], lamp:[.80,.42,.14,.34], spill:[.7,.30,.10], halo:.35},
  night: {lit:[.50,.62,.92], mid:[.22,.31,.62], shade:[.06,.10,.28], low:.60, sea:[.03,.07,.22], air:[.10,.24,.52], cloud:.8, stars:.9, glow:1.1, foam:[.17,.24,.46], haze:[.12,.27,.52], cool:[.88,.96,1.08], wash:[1,1,1], calm:1, mist:.20, deep:[.012,.030,.105], shallow:[.035,.085,.22], sun:[.35,.75,.45], fog:.12, white:[.24,.34,.60], bank:{lit:[.56,.68,.92], mid:[.165,.240,.480], shade:[.024,.044,.140]}, steel:[1,1,1,1], beam:[.98,.86,.62], side:[1.25,1.30,1.05], lamp:[.98,.64,.24,.95], spill:[4.6,2.5,.92], halo:1, over:{beam:[2.3,2.4,2.6], side:[.16,.19,.27], cool:[.80,.90,1.10], moon:[.80,.96,1.34,.80], veil:[.060,.095,.205,.55]}}
}
for (const look of Object.values(looks)) { const n = Math.hypot(...look.sun); look.sun = look.sun.map(v => v/n) }
// 天空图里海平线的高度，浮空城的中心、上沿和宽度
export const stage = {
  phone: {day:.6215, dusk:.6170, night:.6180, castle:[.633,.2600,.63], ratio:9/16, wrap:[.29,.105,.36]},
  desktop: {day:.6600, dusk:.6620, night:.6560, castle:[.752,.1930,.300], ratio:3/2, wrap:[.44,.105,.38]}
}

export function createScene(canvas, sheet) {
  const gl = canvas.getContext('webgl2',{alpha:true, antialias:true, premultipliedAlpha:true, powerPreference:'low-power'})
  if (!gl) return null
  function program(fragment, top = vertex) {
    const id = gl.createProgram()
    for (const [type,code] of [[gl.VERTEX_SHADER,top],[gl.FRAGMENT_SHADER,fragment]]) {
      const part = gl.createShader(type)
      gl.shaderSource(part,code); gl.compileShader(part)
      if (!gl.getShaderParameter(part,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(part))
      gl.attachShader(id,part)
    }
    gl.bindAttribLocation(id,0,'p'); gl.linkProgram(id)
    const at = {}
    for (let i = gl.getProgramParameter(id,gl.ACTIVE_UNIFORMS); i--;) { const {name} = gl.getActiveUniform(id,i); at[name] = gl.getUniformLocation(id,name) }
    return {id,at}
  }
  const sky = program(skyShader), fog = program(fogShader), sprite = program(spriteShader)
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
    gl.generateMipmap(gl.TEXTURE_2D)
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
  const noise = texture(clouds(),true), city = createCity(gl,program,noise,sheet,shroud), world = createWorld(gl,program,noise,flat), vista = createVista(gl,program,noise,sheet,texture,flat)
  let set = null

  const drop = old => { if (old) for (const key of ['far','clear','castle','cloud','pillar']) if (old[key]) gl.deleteTexture(old[key]); old?.views?.forEach(id => gl.deleteTexture(id)); if (old?.dome && old.dome !== old.far) gl.deleteTexture(old.dome) }
  /** 换天色：图片交上来以后一次换好，旧的随即释放。 */
  function load({name, wide, far, clear, castle, cloud, pillar}) {
    const old = set
    set = {name, wide, far:texture(far,gl.MIRRORED_REPEAT), clear:clear && texture(clear,gl.MIRRORED_REPEAT), castle:texture(castle), cloud:texture(cloud), pillar:texture(pillar)}
    drop(old)
  }
  /** 往下滑要用的东西晚一步送到：城的形状、五张关键画面和各种材料的底色。一样一样往显卡里搬，中间让画面先走一帧，手机上不会顿住。 */
  async function deepen(name, {shape, views, tone, dome}) {
    const now = set, made = [], rest = () => new Promise(done => setTimeout(done,40))
    if (now?.name !== name) return
    if (shape) { city.shape(shape); await rest() }
    for (const image of [...views,...(dome ? [dome] : [])]) {
      // 搬到一半换了天色，这几张就不要了
      if (set !== now) { made.forEach(id => gl.deleteTexture(id)); return }
      made.push(texture(image,image === dome ? gl.MIRRORED_REPEAT : undefined)); await rest()
    }
    if (set !== now) { made.forEach(id => gl.deleteTexture(id)); return }
    now.dome = dome ? made.pop() : now.far; now.tone = tone; now.views = made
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
  function draw({x, y, w, h, width, height, part, time, power, rest = 0, drift = time, close = 0, dawn = 0, grain = .5, steps = 72, given}) {
    if (!set) return
    const {name} = set, look = looks[name], cloud = white(part)
    if (warmed < 3 && part < .002 && deepened()) warm({width, height, time, power, look, grain, steps})
    gl.viewport(0,0,canvas.width,canvas.height); gl.clear(gl.DEPTH_BUFFER_BIT)
    if (part*length >= swap && deepened()) film({width, height, part, time, power, look, grain, steps, given})
    else {
      const shove = push(part), near = close+shove*.70
      first({...(near > 0 ? nearer({x, y, w, h, width, height},near) : {x, y, w, h}), width, height, time, power, rest:rest*(1-shove), drift, close:near, look})
    }
    // 迎面的那朵云：钻进去以前是首页那张画，钻出来就在云海上空
    if (cloud > .002) vista.cover({width, height, time, name, amount:cloud, travel:part*length*.62, part:part*length > swap ? 1 : 0, tone:1, body:.55, foam:look.white, middle:[.5,.45]})
    if (dawn > .002 && look.dawn) mist(dawn,(y+stage[set.wide ? 'desktop' : 'phone'][name]*h)/height,time,power,width/height,look.dawn)
  }
  /** 开场的薄雾：天顶偏紫，越靠近海平线越白，一团一团地散开，露出这个天色本来的蓝。line 是海平线在屏幕上的高度。 */
  function mist(amount, line, time, power, wideness, [high,low,top,bottom]) {
    use(fog,time,power,line,wideness); gl.uniform4f(fog.at.box,0,0,1,1); gl.uniform4f(fog.at.spin,0,0,0,1); gl.uniform1f(fog.at.depth,0)
    gl.uniform1f(fog.at.amount,amount); gl.uniform3fv(fog.at.high,high); gl.uniform3fv(fog.at.low,low); gl.uniform2f(fog.at.strong,top,bottom)
    gl.bindVertexArray(flat); gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
  }
  /** 第一屏：天、海、平面的城和云。 */
  function first({x, y, w, h, width, height, time, power, rest, drift, close, look}) {
    const {name,wide} = set, place = stage[wide ? 'desktop' : 'phone'], H = place[name], ratio = place.ratio, [cx,cy,cw] = place.castle, sway = power*Math.sin(time*.21)*.0012
    // 塔底离水面很近，所以从原位往上浮，再落回原位，不往水里沉
    const lift = power*((Math.sin(time*.62)*.0052+Math.sin(time*.27+1)*.0022)*(1-rest)-rest*(wide ? .0120 : .0185)*(1-.86*Math.sin(time*.88)-.14*Math.sin(time*.33+1))), lean = power*rest*.0125*Math.sin(time*.47+.6)
    const area = [cx-cw/2+sway,cy+lift,cx+cw/2+sway,cy+lift+cw*ratio], size = cw*w, box = [x+area[0]*w,y+area[1]*h,x+area[0]*w+size,y+area[1]*h+size]
    const middle = [box[0]+portrait.x*size,box[1]+portrait.y*size]
    use(sky,time,power,H,ratio)
    gl.uniform1f(sky.at.depth,0); gl.uniform4f(sky.at.box,0,0,1,1); gl.uniform4f(sky.at.view,-x/w,-y/h,(width-x)/w,(height-y)/h)
    gl.uniform1f(sky.at.veil,set.clear ? 1 : 0); gl.uniform1f(sky.at.stars,look.stars); gl.uniform1f(sky.at.low,look.low); gl.uniform1f(sky.at.mist,look.mist); gl.uniform3fv(sky.at.foam,look.foam)
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,set.far); gl.uniform1i(sky.at.far,1)
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,set.clear || set.far); gl.uniform1i(sky.at.clear,2)
    gl.bindVertexArray(flat); gl.drawArrays(gl.TRIANGLE_STRIP,0,4)

    const at = sprite.at
    const quad = (area, box, src, water) => {
      if (box[2] < 0 || box[0] > width || box[3] < 0 || box[1] > height) return
      gl.uniform4f(at.box,box[0]/width,box[1]/height,box[2]/width,box[3]/height)
      gl.uniform4fv(at.area,area); gl.uniform4fv(at.src,src); gl.uniform1f(at.water,water ? 1 : 0)
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    }
    const many = () => { gl.bindTexture(gl.TEXTURE_2D,set.cloud); gl.uniform1f(at.cloud,1) }
    const paint = (c,water) => {
      if (c.alpha <= .004) return
      gl.uniform1f(at.gone,0); gl.uniform1f(at.seed,c.seed); gl.uniform1f(at.alpha,c.alpha*look.cloud*(water ? .5 : 1))
      quad(c.area,c.box,c.src,water)
    }
    const flip = a => [a[0],2*H-a[3],a[2],2*H-a[1]], onScreen = a => [x+a[0]*w,y+a[1]*h,x+a[2]*w,y+a[3]*h]
    const flock = flocks[wide ? 'desktop' : 'phone'].map((c,i) => {
      const [ax,ay,bx,by] = sheet[c.s], high = c.w*(by-ay)/(bx-ax)*sheet.ratio*ratio
      const span = 1.25+c.w, home = ((c.x+c.w+.1+c.v*drift*power) % span + span) % span - c.w - .1, bob = power*rest*(c.near ? .0075 : .0030)*Math.sin(time*.52+i*2.3)
      const spot = [home,c.y-high/2+bob,home+c.w,c.y+high/2+bob], k = c.near ? 1+1.5*close : 1+.22*close
      return {near:c.near, area:spot, box:onScreen(spot).map((v,n) => middle[n%2]+(v-middle[n%2])*k), alpha:c.o || 1, seed:i*.137+.05, src:[ax,ay,bx,by]}
    })
    const tip = (b,k) => gl.uniform4f(at.spin,lean*k,(b[0]+b[2])/2/width,(b[1]+b[3])/2/height,width/height), level = () => gl.uniform4f(at.spin,0,0,0,1)
    use(sprite,time,power,H,ratio); gl.bindVertexArray(flat)
    gl.uniform1i(at.tex,1); gl.uniform1f(at.glow,look.glow); gl.uniform1f(at.depth,0); level(); gl.activeTexture(gl.TEXTURE1)
    for (const key of ['lit','mid','shade','sea','air','wash','foam']) gl.uniform3fv(at[key],look[key])
    gl.uniform1f(at.calm,look.calm); gl.uniform1f(at.mist,look.mist); gl.uniform1f(at.solid,1)

    many(); for (const c of flock) if (!c.near) paint({...c, area:flip(c.area), box:onScreen(flip(c.area))},true)
    const [u0,v0,u1,v1] = post, deep = area[3]-area[1], bar = [area[0]+u0*cw,area[1]+v0*deep,area[0]+u1*cw,area[1]+v1*deep]
    gl.uniform1f(at.cloud,0); gl.uniform1f(at.alpha,.86)
    tip(onScreen(flip(area)),-1); gl.bindTexture(gl.TEXTURE_2D,set.castle); quad(flip(area),onScreen(flip(area)),[0,0,1,1],true); gl.bindTexture(gl.TEXTURE_2D,set.pillar); quad(flip(bar),onScreen(flip(bar)),[0,0,1,1],true); level()
    many(); for (const c of flock) if (!c.near) paint(c)
    tip(box,1); gl.uniform1f(at.cloud,0); gl.uniform1f(at.alpha,1); gl.bindTexture(gl.TEXTURE_2D,set.castle); quad(area,box,[0,0,1,1],false)
    const patch = (u0,v0,u1,v1) => [box[0]+u0*size,box[1]+v0*size,box[0]+u1*size,box[1]+v1*size]
    gl.bindTexture(gl.TEXTURE_2D,set.pillar); quad(area,patch(...post),[0,0,1,1],false)
    many(); wisps.forEach((c,i) => {
      const [ax,ay,bx,by] = sheet[c.s], high = c.w*(by-ay)/(bx-ax)*sheet.ratio, u = c.u+power*Math.sin(time*.05+i*1.9)*.05+power*rest*.035*Math.sin(time*.19+i*2.6)
      paint({area, box:patch(u-c.w/2,c.v-high/2,u+c.w/2,c.v+high/2), alpha:c.o || 1, seed:i*.211+.4, src:[ax,ay,bx,by]})
    })
    level(); for (const c of flock) if (c.near) paint(c)
  }

  /** 飞起来以后：同一台镜头看天、海、云海和城。 */
  function film({width, height, part, time, power, look, grain, steps, given}) {
    const shot = given || pose(part,width/height), place = stage[set.wide ? 'desktop' : 'phone'], [centre,start,span] = place.wrap
    const cam = city.camera(shot,{focus:lens(shot.fov)*height/2*(1-.10*bars(part)), middle:[width/2,height/2], width, height, sway:power*(Math.sin(time*.17)*.7+Math.sin(time*.071)*.5), lift:power*(Math.sin(time*.62)*.006+Math.sin(time*.27+1)*.003)})
    const mirrored = city.mirror(cam,sea)
    world.draw({cam, mirrored, set, look, time, power, grain, steps, map:[centre-start*span,span,stage.desktop[set.name],span*1.5], sky:{cover:shot.cover, open:shot.open, mirror:ramp(.60,.72,part)},
      drawCity:(kind,eye) => kind === 'depth' ? city.drawRange(eye) : city.drawCity(eye,part,set,look,time,power,0,look.fog,kind === 'body')})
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
    else vista.draw({width, height, time, power, shot, speed})
    const spot = set && stage[set.wide ? 'desktop' : 'phone']
    vista.cover({width, height, time, amount:shot.white, travel:time*.55, part:shot.home ? 1 : 0, tone:shot.tone, foam:looks[set?.name ?? 'day'].foam, middle:spot && shot.home ? [.5+((home.x+spot.castle[0]*home.w)/width-.5)*(1-shot.close),.45] : [.5,.45]})
  }
  function resize(width, height, density) {
    const w = Math.round(width*density), h = Math.round(height*density)
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
  }
  return {load, deepen, draw, arrive, vista, resize, shaped:city.ready, deep:deepened, ready:() => Boolean(set)}
}
