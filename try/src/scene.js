// 首页的活背景。第一屏是天、海、浮空城和云各一层；往下滑时换成立体的城（city.js），镜头沿 voyage.js 的航线走。
// 没有 WebGL2，或系统要求减少动态时不启动，静态图照常显示。
import {createCity} from './city.js'
import {bars, lens, pose} from './voyage.js'
import {createVista} from './vista.js'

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
uniform sampler2D far, clear, open; uniform float part, veil, stars, low, sink, bare, rise, mist; uniform vec4 view; uniform vec2 strip, glow; uniform vec3 haze, foam, sun;
void main() {
  // 整片天作为一块往下移，形状不变；只拉长靠近地平线的一段，星空就会被扯开
  vec2 w = mix(view.xy, view.zw, q), s = w; if (w.y < H) s.y -= sink; float shine = 0.;
  if (w.y > H) { vec4 r = wave(w); s += r.xy * power; s.y = max(s.y, H + .0008); shine = r.z * smoothstep(0., .25, r.w); }
  vec3 c = texture(far, s, -.6).rgb;
  if (veil > 0.) {
    float y = w.y > H ? 2. * H - w.y : w.y;
    float n = N(vec2(w.x * .9 * aspect + t * .004, y * 1.9 - w.x * .5)).b;
    c = mix(texture(clear, s, -.6).rgb, c, smoothstep(part * 1.5 - .5, part * 1.5, n));
  }
  // 离开水面以后，雪山都由立体的那一份来画，天空换成没有山的
  if (bare > 0. && w.y < H) c = mix(c, texture(open, vec2(s.x, (s.y - strip.x) / (strip.y - strip.x)), -.6).rgb, bare * smoothstep(strip.x, strip.x + .02, s.y));
  float far0 = abs(w.y - H);
  if (rise > 0.) c = mix(c, haze, rise * max(.72 * exp(-far0 / (w.y < H ? .030 : .012)), exp(-far0 / .0035)));
  if (mist > 0.) { // 水天相接处的雾：慢慢飘，有厚有薄
    float n = N(vec2(w.x * aspect * .75 + t * .005, w.y * 2.3)).b * .62 + N(vec2(w.x * aspect * 1.9 - t * .008, w.y * 5.1 + .3)).r * .38;
    c = mix(c, foam, mist * (w.y < H ? .62 : .46) * smoothstep(.12, .95, exp(-far0 / (w.y < H ? .085 : .060)) * (.35 + 1.3 * n)));
    if (w.y < H) { float k = N(vec2(w.x * aspect * .38 + t * .003, w.y * 1.25 + .6)).b * .6 + N(vec2(w.x * aspect * .9 - t * .005, w.y * 2.7)).r * .4; c = mix(c, foam, mist * .66 * smoothstep(.34, .74, k + .16 * smoothstep(.22, .04, far0)) * smoothstep(.44, .08, far0)); }
  }
  vec2 g = (w - glow) * vec2(aspect, 1.); c += sun * exp(-dot(g, g) * 13.);
  float l = dot(c, vec3(.3, .59, .11));
  c += mix(c, vec3(l), .45) * shine * .40 * power * smoothstep(.10, .55, l);
  if (stars > 0. && w.y < H) c *= 1. + stars * power * (1. - smoothstep(low * .75, low, w.y)) * smoothstep(.42, .85, l) * (N(w * vec2(aspect, 1.) * 9. + t * .05).r - .5);
  o = vec4(c, 1);
}`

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

// 立体的城在水里的倒影：先画进一张小图，再随波纹铺到水面上
const mirrorShader = common + `
uniform sampler2D tex; uniform vec4 view; uniform vec3 sea; uniform float amount;
void main() {
  vec2 w = mix(view.xy, view.zw, q); if (w.y < H + .0006) discard;
  vec4 r = wave(w); vec2 u = q + r.xy * power * 1.15 / (view.zw - view.xy); u.y = max(u.y, (H - view.y) / (view.w - view.y));
  vec4 c = texture(tex, vec2(u.x, 1. - u.y)); c.rgb = mix(c.rgb, sea * c.a, .30 + .25 * r.w); o = c * (1. - .35 * r.w) * amount * smoothstep(H + .0006, H + .010, w.y);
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
// 航线上的云：方位角、离城轴多远、多高、多宽，从哪一段出现、到哪一段散尽。离镜头近的几朵会从身边升上去。
const puffs = [
  {s:5, a:-34, r:.60, y:.47, w:.30, p:[.09,.50]}, {s:7, a:16, r:.56, y:.60, w:.17, p:[.09,.47]}, {s:4, a:14, r:.72, y:.20, w:.36, p:[.10,.60]}, {s:5, a:-30, r:.74, y:.06, w:.34, p:[.12,.62]},
  {s:0, a:-150, r:2.3, y:-.10, w:1.15, p:[.08,.58]}, {s:1, a:152, r:2.5, y:-.12, w:1.25, p:[.08,.60]}, {s:2, a:-118, r:2.0, y:-.14, w:.80, p:[.08,.60]}, {s:3, a:112, r:1.9, y:-.17, w:.85, p:[.08,.62]},
  {s:3, a:-48, r:1.30, y:-.20, w:.62, p:[.13,.66], o:.95}, {s:0, a:34, r:1.36, y:-.17, w:.62, p:[.13,.66], o:.95}, {s:3, a:8, r:1.20, y:-.25, w:.58, p:[.26,.68], o:.9},
  {s:5, a:-24, r:1.00, y:.34, w:.24, p:[.28,.62], o:.8}, {s:4, a:6, r:1.10, y:.12, w:.24, p:[.38,.66], o:.85}, {s:3, a:-26, r:1.02, y:-.17, w:.34, p:[.44,.74], o:.95}, {s:1, a:-38, r:1.10, y:-.22, w:.42, p:[.48,.76], o:.95}, {s:3, a:6, r:1.06, y:-.25, w:.36, p:[.50,.77], o:.95},
  {s:0, a:176, r:5.5, y:-.16, w:2.3, p:[.56,.95]}, {s:1, a:-146, r:5.2, y:-.10, w:2.4, p:[.56,.95]}, {s:3, a:146, r:5.0, y:-.20, w:2.2, p:[.56,.95]}, {s:5, a:-38, r:.86, y:-.40, w:.36, p:[.62,.92], o:.8}, {s:4, a:22, r:.80, y:-.56, w:.32, p:[.66,.95], o:.8}
]
// 城图里最前面那根尖柱的位置，它单独成一层，近处经过时比城身快
const post = [.43, .47792, .51208, .74208]
// 正面图的镜头：焦距、城轴和镜头高度在图上的位置
const portrait = {focus:1259/1254, x:632/1254, y:666/1254}

const ramp = (a,b,x) => { x = Math.min(1,Math.max(0,(x-a)/(b-a))); return x*x*(3-2*x) }
/** 离开第一屏的程度，0 是原样，1 是已经飞起来。 */
export const leaving = scroll => ramp(.02,.10,pose(scroll).part)
const looks = {
  day: {lit:[.97,.97,1], mid:[.79,.83,.94], shade:[.50,.57,.75], low:0, sea:[.20,.28,.42], air:[.51,.59,.78], cloud:.94, stars:0, glow:0, foam:[.845,.865,.955], haze:[.70,.75,.90], dark:[.07,.11,.19], shadow:.22, bright:1, snow:[.89,.90,1], rock:[.34,.40,.53], wood:[.21,.27,.32], cool:[.92,.95,1.07], wash:[.90,.925,1.05], calm:.74, ground:[.84,.88,.96], still:.72, mist:1, veil:.52, sun:[.15,.115,.10]},
  dusk: {lit:[1,.80,.68], mid:[.93,.42,.52], shade:[.40,.17,.46], low:.34, sea:[.55,.16,.42], air:[.98,.52,.50], cloud:.92, stars:.5, glow:0, foam:[.86,.55,.62], haze:[1,.62,.48], dark:[.16,.05,.20], shadow:.18, bright:.95, snow:[1,.74,.66], rock:[.52,.25,.44], wood:[.30,.14,.30], cool:[.84,.76,1.04], wash:[1,1,1], calm:1, ground:[1,1,1], still:1, mist:.22, veil:.26},
  night: {lit:[.50,.62,.92], mid:[.22,.31,.62], shade:[.06,.10,.28], low:.60, sea:[.03,.07,.22], air:[.10,.24,.52], cloud:.8, stars:.9, glow:1.1, foam:[.17,.24,.46], haze:[.12,.27,.52], dark:[.01,.02,.08], shadow:.20, bright:.7, snow:[.42,.54,.82], rock:[.10,.16,.34], wood:[.04,.09,.20], cool:[.88,.96,1.08], wash:[1,1,1], calm:1, ground:[1,1,1], still:1, mist:.20, veil:.24}
}
// 天空图里海平线的高度，浮空城的中心、上沿和宽度
export const stage = {
  phone: {day:.6215, dusk:.6170, night:.6180, castle:[.633,.2600,.63], ratio:9/16, peak:.150, strip:[.42,.66]},
  desktop: {day:.6600, dusk:.6620, night:.6560, castle:[.752,.1930,.300], ratio:3/2, peak:.202, strip:[.38,.70]}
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
  const sky = program(skyShader), sprite = program(spriteShader), pool = program(mirrorShader)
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
  const noise = texture(clouds(),true), city = createCity(gl,program,noise,sheet,shroud), vista = createVista(gl,program,noise,sheet,texture,flat)
  let set = null

  const drop = old => { if (old) for (const key of ['far','clear','open','castle','cloud','pillar','plate','between','closer']) if (old[key]) gl.deleteTexture(old[key]); old?.views?.forEach(id => gl.deleteTexture(id)) }
  /** 换天色：图片交上来以后一次换好，旧的随即释放。 */
  function load({name, wide, far, clear, castle, cloud, pillar}) {
    const old = set
    set = {name, wide, far:texture(far,gl.MIRRORED_REPEAT), clear:clear && texture(clear,gl.MIRRORED_REPEAT), castle:texture(castle), cloud:texture(cloud), pillar:texture(pillar)}
    drop(old)
  }
  /** 往下滑要用的东西晚一步送到：城的形状、五张关键画面、脚下的大地和各种材料的底色。 */
  function deepen(name, {shape, land, views, plate, between, closer, open, tone}) {
    if (set?.name !== name) return
    if (shape) city.shape(shape)
    set.views = views.map(view => texture(view)); set.plate = texture(plate,gl.MIRRORED_REPEAT); set.between = texture(between,gl.MIRRORED_REPEAT); set.closer = texture(closer,gl.MIRRORED_REPEAT); set.open = texture(open,gl.MIRRORED_REPEAT); set.tone = tone; city.terrain(land)
  }

  function use(program, time, power, H, aspect) {
    gl.useProgram(program.id)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,noise)
    gl.uniform1i(program.at.noise,0); gl.uniform1f(program.at.t,time); gl.uniform1f(program.at.H,H)
    gl.uniform1f(program.at.power,power); gl.uniform1f(program.at.aspect,aspect)
  }

  /** 画一帧。x、y、w、h 是整张天空图此刻在画面上的位置和大小，part 是往下滑的进度，力度 0 时静止。
   * rest 是停着看风景的程度：停在菜单时最大，城浮得明显；一往下滑就收回去。drift 是云走过的时间。
   * close 是刚穿出云时离城有多近：1 时城撑满画面，退到 0 就是首页原来的取景。 */
  function draw({x, y, w, h, width, height, part:scroll, time, power, rest = 0, drift = time, close = 0}) {
    if (!set) return
    if (close > 0) ({x, y, w, h} = nearer({x, y, w, h, width, height},close))
    const shot = pose(scroll,width/height), {part} = shot
    const {name,wide} = set, place = stage[wide ? 'desktop' : 'phone'], H = place[name], look = looks[name], ratio = place.ratio
    gl.viewport(0,0,canvas.width,canvas.height); gl.clear(gl.DEPTH_BUFFER_BIT)
    // 第一屏里城的位置，换算成同一座立体城的镜头；离开第一屏以后，镜头慢慢对正
    const [cx,cy,cw] = place.castle, hang = rest*(1-ramp(.004,.09,part)), sway = power*Math.sin(time*.21)*.0012
    // 塔底离水面很近，所以从原位往上浮，再落回原位，不往水里沉
    const lift = power*((Math.sin(time*.62)*.0052+Math.sin(time*.27+1)*.0022)*(1-hang)-hang*(wide ? .0120 : .0185)*(1-.86*Math.sin(time*.88)-.14*Math.sin(time*.33+1))), lean = power*hang*(1-ramp(0,.014,part))*.0125*Math.sin(time*.47+.6)
    const area = [cx-cw/2+sway,cy+lift,cx+cw/2+sway,cy+lift+cw*ratio], size0 = cw*w, left0 = x+area[0]*w, top0 = y+area[1]*h
    const turn = ramp(.02,.125,part), mix = (a,b,k) => a+(b-a)*k
    const focus0 = portrait.focus*size0, middle0 = [left0+portrait.x*size0,top0+portrait.y*size0], narrow = Math.min(1,Math.sqrt(width/height/.5625))
    // 黑边收进来时取景跟着松一点，塔尖不会被切掉
    const focus = Math.exp(mix(Math.log(focus0),Math.log(lens(shot.fov)*height/2*narrow*(1-.13*bars(scroll))),turn)), middle = [mix(middle0[0],width/2,turn),mix(middle0[1],height/2,turn)]
    const cam = city.camera(shot,{focus, middle, width, height, sway:power*turn*(Math.sin(time*.17)*.9+Math.sin(time*.071)*.7), lift:power*turn*(1+rest*.8)*(Math.sin(time*.62)*.006+Math.sin(time*.27+1)*.003)})
    // 天空跟着真正的海平线走，左右随镜头转动
    const horizon = mix(y+H*h,middle[1]-focus*(shot.from[1]-shot.to[1])/Math.hypot(shot.from[0]-shot.to[0],shot.from[2]-shot.to[2]),turn)
    const tall = Math.exp(mix(Math.log(h),Math.log(Math.max(height*(wide ? 1.42 : 1.50),width*1.18/ratio)),turn)), broad = tall*ratio
    const pan = Math.atan2(shot.from[0]-shot.to[0],shot.from[2]-shot.to[2])*focus*.45, sx = mix(x+(w-broad)*.5*turn,(width-broad)/2+Math.max(-1,Math.min(1,pan/((broad-width)/2+1)))*(broad-width)/2,turn), sky0 = horizon-H*tall
    const up = city.altitude(shot.up), deep = deepened()
    // 天空跟着地平线走，但慢一些，像真的远处；快贴到水面时和地平线合在一起，画里的山正好接上立体的山
    const base = mix(y+H*h,height/2+focus*.3998,turn), risen = Math.max(0,base-horizon)/height
    const sink = deep ? place.peak*1.12*(1-Math.exp(-((risen/.30)**1.35))) : 0, sy = sky0, fog = look.mist*(1-.72*ramp(.60,.90,part))
    use(sky,time,power,H,ratio)
    gl.uniform1f(sky.at.depth,0); gl.uniform4f(sky.at.box,0,0,1,1)
    const view = [-sx/broad,-sy/tall,(width-sx)/broad,(height-sy)/tall]
    gl.uniform4f(sky.at.view,...view)
    gl.uniform1f(sky.at.part,ramp(.12,.97,part)); gl.uniform1f(sky.at.veil,set.clear ? 1 : 0); gl.uniform1f(sky.at.stars,look.stars); gl.uniform1f(sky.at.low,look.low); gl.uniform1f(sky.at.sink,sink); gl.uniform1f(sky.at.bare,deep ? ramp(.015,.10,up) : 0); gl.uniform1f(sky.at.rise,deep ? ramp(.05,1.6,up) : 0); gl.uniform2fv(sky.at.strip,place.strip); gl.uniform1f(sky.at.mist,fog); gl.uniform3fv(sky.at.haze,look.haze); gl.uniform3fv(sky.at.foam,look.foam)
    const light = city.locate(cam,0,.05,0), sunny = mix(1,.75,turn)
    gl.uniform3fv(sky.at.sun,(look.sun || [0,0,0]).map(v => v*sunny)); gl.uniform2f(sky.at.glow,view[0]+(light ? light.x/width : .5)*(view[2]-view[0]),view[1]+(light ? light.y/height : .5)*(view[3]-view[1]))
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,set.far); gl.uniform1i(sky.at.far,1)
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,set.clear || set.far); gl.uniform1i(sky.at.clear,2)
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D,set.open || set.far); gl.uniform1i(sky.at.open,3)
    gl.bindVertexArray(flat); gl.drawArrays(gl.TRIANGLE_STRIP,0,4)

    const at = sprite.at
    const dress = () => {
      use(sprite,time,power,H,ratio); gl.bindVertexArray(flat)
      gl.uniform1i(at.tex,1); gl.uniform1f(at.glow,look.glow); gl.uniform1f(at.depth,0); gl.uniform4f(at.spin,0,0,0,1); gl.activeTexture(gl.TEXTURE1)
      for (const key of ['lit','mid','shade','sea','air','wash','foam']) gl.uniform3fv(at[key],look[key])
      gl.uniform1f(at.calm,look.calm); gl.uniform1f(at.mist,fog); gl.uniform1f(at.solid,1)
    }
    const quad = (area, box, src, water) => {
      if (box[2] < 0 || box[0] > width || box[3] < 0 || box[1] > height) return
      gl.uniform4f(at.box,box[0]/width,box[1]/height,box[2]/width,box[3]/height)
      gl.uniform4fv(at.area,area); gl.uniform4fv(at.src,src); gl.uniform1f(at.water,water ? 1 : 0)
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    }
    const many = () => { gl.bindTexture(gl.TEXTURE_2D,set.cloud); gl.uniform1f(at.cloud,1) }
    const paint = (c,water) => {
      if (c.open >= 1 || c.alpha <= .004) return
      gl.uniform1f(at.gone,c.open); gl.uniform1f(at.seed,c.seed); gl.uniform1f(at.alpha,c.alpha*look.cloud*(water ? .5 : 1))
      quad(c.area,c.box,c.src,water)
    }

    // 第一屏的云、倒影和平面的城。开始往下滑时，它们随镜头推近、散开，换成立体的
    const early = 1-ramp(.03,.115,part), first = 1-ramp(.026,.088,part), solo = 1-ramp(.012,.05,part), push = focus/focus0, fall = horizon-(y+H*h)
    const flip = a => [a[0],2*H-a[3],a[2],2*H-a[1]], onScreen = a => [x+a[0]*w,y+a[1]*h,x+a[2]*w,y+a[3]*h]
    const flock = early <= 0 ? [] : flocks[wide ? 'desktop' : 'phone'].map((c,i) => {
      const [ax,ay,bx,by] = sheet[c.s], high = c.w*(by-ay)/(bx-ax)*sheet.ratio*ratio
      const span = 1.25+c.w, home = ((c.x+c.w+.1+c.v*drift*power) % span + span) % span - c.w - .1, bob = power*hang*(c.near ? .0075 : .0030)*Math.sin(time*.52+i*2.3)
      const spot = [home,c.y-high/2+bob,home+c.w,c.y+high/2+bob], on = onScreen(spot), k = c.near ? push**1.5*(1+1.5*close) : push*(1+.22*close), down = fall*(c.near ? -1.6 : .2)*(1-early)
      return {near:c.near, area:spot, box:on.map((v,n) => n%2 ? middle[1]+(v-middle0[1])*k-down : middle[0]+(v-middle0[0])*k), open:(1-(c.near ? first : early))*.92, alpha:(c.o || 1)*Math.min(1,(c.near ? first : early)*2.2), seed:i*.137+.05, src:[ax,ay,bx,by]}
    })
    const size = focus/portrait.focus, box = [middle[0]-portrait.x*size,middle[1]-portrait.y*size,middle[0]+(1-portrait.x)*size,middle[1]+(1-portrait.y)*size]
    const tip = (b,k) => gl.uniform4f(at.spin,lean*k,(b[0]+b[2])/2/width,(b[1]+b[3])/2/height,width/height), level = () => gl.uniform4f(at.spin,0,0,0,1)
    dress()
    if (early > 0) {
      many(); for (const c of flock) if (!c.near) paint({...c, area:flip(c.area), box:onScreen(flip(c.area)), alpha:c.alpha*early},true)
      const [u0,v0,u1,v1] = post, deep = area[3]-area[1], bar = [area[0]+u0*cw,area[1]+v0*deep,area[0]+u1*cw,area[1]+v1*deep]
      gl.uniform1f(at.cloud,0); gl.uniform1f(at.alpha,.86*solo)
      if (solo > 0) { tip(onScreen(flip(area)),-1); gl.bindTexture(gl.TEXTURE_2D,set.castle); quad(flip(area),onScreen(flip(area)),[0,0,1,1],true); gl.bindTexture(gl.TEXTURE_2D,set.pillar); quad(flip(bar),onScreen(flip(bar)),[0,0,1,1],true); level() }
      many(); for (const c of flock) if (!c.near) paint(c)
    }

    // 立体的城、云海，和绕着城的云
    if (solo < 1 && deepened()) {
      const ground = {view, H, rise:portrait.focus*cw*ratio, up, axis:cx, ratio}
      city.drawGround(ground,set,look,flat,time,fog); city.drawLow(ground,part,set,look,time,power)
      const pond = ramp(1.02,1.14,part)
      if (pond > 0) reflect(cam,part,look,time,power,fog,{view, H, ratio, amount:pond})
      city.drawCity(cam,part,set,look,time,power,1-ramp(.03,.12,part),fog)
      city.drawClouds(cam,part,set,look,time,power)
      dress(); many()
      const middleAway = Math.hypot(...cam.from), round = puffs.map((c,i) => {
        const a = (c.a+power*Math.sin(time*.021+i*2.1)*3)*Math.PI/180, [ax,ay,bx,by] = sheet[c.s], spot = city.locate(cam,Math.sin(a)*c.r,c.y+power*Math.sin(time*.1+i)*.006,Math.cos(a)*c.r)
        if (!spot || part < c.p[0] || part > c.p[1]) return null
        const wide = c.w*spot.size, high = wide*(by-ay)/(bx-ax)*sheet.ratio
        return {away:spot.away, depth:spot.depth, area:[0,0,1,1], box:[spot.x-wide/2,spot.y-high/2,spot.x+wide/2,spot.y+high/2], open:ramp(c.p[0]+(c.p[1]-c.p[0])*.45,c.p[1],part), alpha:(c.o || 1)*ramp(c.p[0],c.p[0]+.05,part)*ramp(.10,.42,spot.away), seed:i*.193+.31, src:[ax,ay,bx,by]}
      }).filter(Boolean).sort((a,b) => b.away-a.away)
      gl.enable(gl.DEPTH_TEST); gl.depthMask(false)
      for (const c of round) if (c.away > middleAway) { gl.uniform1f(at.depth,c.depth); paint(c) }
      gl.depthMask(true); gl.disable(gl.DEPTH_TEST); gl.uniform1f(at.depth,0)
      for (const c of round) if (c.away <= middleAway) paint(c)
    }
    if (solo > 0) {
      dress(); tip(box,1); gl.uniform1f(at.cloud,0); gl.uniform1f(at.alpha,solo); gl.bindTexture(gl.TEXTURE_2D,set.castle); quad(area,box,[0,0,1,1],false)
      const part2 = (u0,v0,u1,v1) => [box[0]+u0*size,box[1]+v0*size,box[0]+u1*size,box[1]+v1*size]
      gl.bindTexture(gl.TEXTURE_2D,set.pillar); quad(area,part2(...post),[0,0,1,1],false)
      many(); wisps.forEach((c,i) => {
        const [ax,ay,bx,by] = sheet[c.s], high = c.w*(by-ay)/(bx-ax)*sheet.ratio, u = c.u+power*Math.sin(time*.05+i*1.9)*.05+power*hang*.035*Math.sin(time*.19+i*2.6)
        paint({area, box:part2(u-c.w/2,c.v-high/2,u+c.w/2,c.v+high/2), open:0, alpha:(c.o || 1)*solo, seed:i*.211+.4, src:[ax,ay,bx,by]})
      })
    }
    if (early > 0) { dress(); many(); for (const c of flock) if (c.near) paint(c) }
    // 镜头前的薄雾：往下降时从身边升上去；穿过两层雾时浓一些，出来就看见下面的东西
    if (shot.white > .01) vista.cover({width, height, time, name, amount:shot.white*(name === 'day' ? 1 : .72), travel:scroll*24, part:part > .68 ? 1 : 0, tone:1, foam:look.foam, middle:[.5,.45]})
    if (deep && look.veil > 0) city.drawVeil({width, height, across:pan/height, y:shot.from[1], time, flat, look, amount:look.veil*ramp(.03,.12,part)*(1-.80*ramp(.70,.92,part))})
  }
  // 倒影那张小图，尺寸是画面的一半
  let pane = null
  function reflect(cam, part, look, time, power, fog, {view, H, ratio, amount}) {
    const w = Math.max(1,canvas.width>>1), h = Math.max(1,canvas.height>>1)
    if (!pane || pane.w !== w || pane.h !== h) {
      if (pane) { gl.deleteTexture(pane.image); gl.deleteRenderbuffer(pane.depth); gl.deleteFramebuffer(pane.id) }
      pane = {w, h, id:gl.createFramebuffer(), image:gl.createTexture(), depth:gl.createRenderbuffer()}
      gl.bindTexture(gl.TEXTURE_2D,pane.image); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
      for (const [key,value] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,key,value)
      gl.bindRenderbuffer(gl.RENDERBUFFER,pane.depth); gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h)
      gl.bindFramebuffer(gl.FRAMEBUFFER,pane.id); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,pane.image,0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,pane.depth)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,pane.id); gl.viewport(0,0,w,h); gl.clearColor(0,0,0,0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    city.drawCity(city.mirror(cam,cam.from[1]-.04),part,set,look,time,power,0,fog)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.viewport(0,0,canvas.width,canvas.height)
    use(pool,time,power,H,ratio); const at = pool.at
    gl.uniform1f(at.depth,0); gl.uniform4f(at.box,0,0,1,1); gl.uniform4f(at.spin,0,0,0,1); gl.uniform4f(at.view,...view); gl.uniform3fv(at.sea,look.sea); gl.uniform1f(at.amount,amount*.9)
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,pane.image); gl.uniform1i(at.tex,1); gl.bindVertexArray(flat); gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
  }
  const deepened = () => Boolean(set?.views && city.ready())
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
