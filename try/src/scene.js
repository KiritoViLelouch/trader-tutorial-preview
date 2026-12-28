// 首页的活背景：天和海、浮空城、云各是一层，叠在静态图上面。
// 没有 WebGL2，或系统要求减少动态时不启动，静态图照常显示。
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
in vec2 p; uniform vec4 box; out vec2 q;
void main() { q = p; vec2 s = mix(box.xy, box.zw, p); gl_Position = vec4(s.x * 2. - 1., 1. - s.y * 2., 0, 1); }`

// 城身按远近分成细网格：离我们近的地方，经过镜头时动得更快，环带也会跟着弯
const meshVertex = `#version 300 es
in vec2 p; uniform vec4 box; uniform sampler2D depth; uniform float relief, axis, turn; out vec2 q;
void main() {
  q = p; float z = textureLod(depth, p, 0.).r - .502; vec2 s = mix(box.xy, box.zw, p) - .5;
  s = s * mix(1., axis / (axis - z), relief) + .5; s.x += z * turn * relief;
  gl_Position = vec4(s.x * 2. - 1., 1. - s.y * 2., -z, 1);
}`

const skyShader = common + `
uniform sampler2D far, clear; uniform float part, veil, stars, low; uniform vec4 view;
void main() {
  vec2 w = mix(view.xy, view.zw, q), s = w; float shine = 0.;
  if (w.y > H) { vec4 r = wave(w); s += r.xy * power; s.y = max(s.y, H + .0008); shine = r.z * smoothstep(0., .25, r.w); }
  vec3 c = texture(far, s, -.6).rgb;
  if (veil > 0.) {
    float y = w.y > H ? 2. * H - w.y : w.y;
    float n = N(vec2(w.x * .9 * aspect + t * .004, y * 1.9 - w.x * .5)).b;
    c = mix(texture(clear, s, -.6).rgb, c, smoothstep(part * 1.5 - .5, part * 1.5, n));
  }
  float l = dot(c, vec3(.3, .59, .11));
  c += mix(c, vec3(l), .45) * shine * .40 * power * smoothstep(.10, .55, l);
  if (stars > 0. && w.y < H) c *= 1. + stars * power * (1. - smoothstep(low * .75, low, w.y)) * smoothstep(.42, .85, l) * (N(w * vec2(aspect, 1.) * 9. + t * .05).r - .5);
  o = vec4(c, 1);
}`

const spriteShader = common + `
uniform sampler2D tex, detail; uniform vec4 src, area, patch_; uniform float fine; uniform vec3 lit, mid, shade, sea, air; uniform float gone, seed, alpha, water, cloud, glow;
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
  if (fine > 0.) {
    if (c.a < .02) discard;
    vec2 g = (q - patch_.xy) / (patch_.zw - patch_.xy), e = smoothstep(vec2(0), vec2(.05, .02), min(g, 1. - g)); c.rgb = mix(c.rgb, texture(detail, g, -.5).rgb * c.a, fine * e.x * e.y);
  }
  if (cloud > 0.) { float l = smoothstep(.35, 1., c.r / max(c.a, .01)); c = vec4((l < .5 ? mix(shade, mid, l * 2.) : mix(mid, lit, l * 2. - 1.)) * c.a, c.a); }
  else { c.rgb = mix(pow(c.rgb, vec3(.86)), air * c.a, .05 + .13 * smoothstep(.35, 1., u.y)); if (glow > 0.) c.rgb *= 1. + glow * power * smoothstep(.05, .35, c.r - c.b) * (N(u * 7. + t * .11).g - .4); }
  if (water > 0.) { c.rgb = mix(c.rgb, sea * c.a, .30 + .25 * d); c *= 1. - .35 * d; }
  o = c * k * alpha;
}`

// 天上的云：图块、画面位置、宽度、飘的速度。near 是离镜头近的云，跟着城的高低走，往下降时会从中间穿过去。
const flocks = {
  phone: [
    {s:0, x:-.22, y:.445, w:.62, v:.0030, a:.10, b:.80}, {s:1, x:.80, y:.425, w:.66, v:.0026, a:.10, b:.82}, {s:3, x:.02, y:.572, w:.46, v:.0022, a:.16, b:.88}, {s:3, x:.78, y:.585, w:.40, v:.0020, a:.18, b:.88},
    {s:2, x:.30, y:.535, w:.30, v:.0024, a:.14, b:.84}, {s:5, x:.05, y:.315, w:.26, v:.0045, a:.08, b:.76},
    {s:6, x:-.10, y:.640, w:1.15, v:.0085, a:.42, b:.86, near:1.0, o:.72}, {s:0, x:-.34, y:.660, w:.86, v:.0100, a:.44, b:.90, near:1.12, o:.95}, {s:1, x:.70, y:.690, w:.95, v:.0110, a:.46, b:.92, near:1.2, o:.95}, {s:3, x:.10, y:.790, w:.95, v:.0120, a:.46, b:.92, near:1.3, o:.9}
  ],
  desktop: [
    {s:0, x:.02, y:.50, w:.27, v:.0016, a:.10, b:.80}, {s:1, x:.80, y:.33, w:.30, v:.0015, a:.10, b:.82}, {s:2, x:.54, y:.47, w:.19, v:.0014, a:.14, b:.84}, {s:3, x:.28, y:.575, w:.24, v:.0012, a:.16, b:.88},
    {s:3, x:.72, y:.592, w:.22, v:.0011, a:.18, b:.88}, {s:0, x:.33, y:.40, w:.16, v:.0017, a:.12, b:.80}, {s:5, x:.16, y:.30, w:.12, v:.0024, a:.08, b:.76},
    {s:6, x:-.05, y:.640, w:.62, v:.0045, a:.42, b:.86, near:1.0, o:.72}, {s:6, x:.50, y:.655, w:.66, v:.0045, a:.42, b:.86, near:1.05, o:.7}, {s:0, x:-.10, y:.690, w:.40, v:.0055, a:.44, b:.90, near:1.12, o:.95},
    {s:1, x:.68, y:.700, w:.46, v:.0060, a:.46, b:.92, near:1.2, o:.95}, {s:3, x:.26, y:.785, w:.44, v:.0065, a:.46, b:.92, near:1.3, o:.9}
  ]
}
// 贴着城身的薄云：在城图里的位置、宽度和离我们的远近
const wisps = [
  {s:4, u:.37, v:.300, w:.17, z:.22, a:.20, b:.62}, {s:5, u:.70, v:.372, w:.21, z:.24, a:.24, b:.66}, {s:7, u:.34, v:.470, w:.11, z:.27, a:.30, b:.72},
  // 离镜头很近的薄云，经过时又大又快，让人觉得自己真的在往下降
  {s:5, u:.44, v:.215, w:.17, z:.47, a:.20, b:.60, o:.5}, {s:7, u:.57, v:.400, w:.10, z:.50, a:.30, b:.70, o:.5}, {s:4, u:.46, v:.560, w:.15, z:.48, a:.40, b:.78, o:.5},
  {s:5, u:.27, v:.668, w:.24, z:.34, a:.44, b:.84}, {s:4, u:.63, v:.592, w:.20, z:.36, a:.40, b:.80}, {s:6, u:.52, v:.830, w:.70, z:.26, a:.52, b:.90, o:.55}
]
// 城图里最前面那根尖柱的位置，它单独成一层，近处经过时比城身快
const post = [.43, .47792, .51208, .74208], reach = .37, axis = .85
// 近看用的细致城身占城图的哪一块
const body = [.286, .015, .726, .995]

/** 往下滑的航线：先飞到城顶，贴着城身往下，经过裙边、弯角和石洞，再落到水面拉远。look 是此刻正对着城的哪个高度，size 是城有几个画面宽（手机、电脑）。 */
export function flight(part) {
  const ease = (a,b) => { const x = Math.min(1,Math.max(0,(part-a)/(b-a))); return x*x*(3-2*x) }
  const way = [[0,.075,2.7,1.15],[.13,.085,2.7,1.15],[.27,.28,3.5,1.6],[.40,.455,3.8,1.75],[.50,.565,3.4,1.5],[.58,.635,2.7,1.25],[.69,.80,2.7,1.2],[.79,.94,2.5,1.1],[1,.97,2.5,1.1]]
  let i = 1
  while (way[i][0] < part && i < way.length-1) i++
  const from = way[i-1], to = way[i], before = way[Math.max(0,i-2)], after = way[Math.min(way.length-1,i+1)], gap = to[0]-from[0]
  const t = Math.min(1,Math.max(0,(part-from[0])/gap))
  // 平滑曲线穿过每一站，中途不停顿
  const at = k => (2*t**3-3*t*t+1)*from[k]+(t**3-2*t*t+t)*(to[k]-before[k])/(to[0]-before[0])*gap+(3*t*t-2*t**3)*to[k]+(t**3-t*t)*(after[k]-from[k])/(after[0]-from[0])*gap
  return {near:ease(.015,.15)*(1-ease(.80,.97)), look:at(1), size:[at(2),at(3)], land:ease(.84,.95)}
}
const looks = {
  day: {lit:[1,1,1], mid:[.82,.90,1], shade:[.58,.76,.97], low:0, sea:[.16,.66,.93], air:[.62,.86,1], cloud:1, stars:0, glow:0},
  dusk: {lit:[1,.80,.68], mid:[.93,.42,.52], shade:[.40,.17,.46], low:.34, sea:[.55,.16,.42], air:[.98,.52,.50], cloud:.92, stars:.5, glow:0},
  night: {lit:[.50,.62,.92], mid:[.22,.31,.62], shade:[.06,.10,.28], low:.60, sea:[.03,.07,.22], air:[.10,.24,.52], cloud:.8, stars:.9, glow:1.1}
}
// 天空图里海平线的高度，浮空城的中心、上沿和宽度
export const stage = {
  phone: {day:.6215, dusk:.6170, night:.6180, castle:[.633,.2600,.63], ratio:9/16},
  desktop: {day:.6600, dusk:.6620, night:.6560, castle:[.752,.1930,.300], ratio:3/2}
}

export function createScene(canvas, sheet) {
  const gl = canvas.getContext('webgl2',{alpha:true, antialias:false, premultipliedAlpha:true, powerPreference:'low-power'})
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
  const sky = program(skyShader), sprite = program(spriteShader), mesh = program(spriteShader,meshVertex)
  const flat = gl.createVertexArray(), net = gl.createVertexArray(), across = 64, down = 104
  gl.bindVertexArray(flat)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)
  gl.bindVertexArray(net)
  const points = [], order = []
  for (let r = 0; r <= down; r++) for (let c = 0; c <= across; c++) {
    points.push(c/across,r/down)
    if (r < down && c < across) { const k = r*(across+1)+c; order.push(k,k+1,k+across+1,k+1,k+across+2,k+across+1) }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(order),gl.STATIC_DRAW)
  gl.bindVertexArray(flat)
  gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)

  function texture(source, repeat) {
    const id = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,id)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!repeat)
    if (repeat) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,source)
    else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE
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
  const noise = texture(clouds(),true)
  let set = null

  /** 近看用的细致城身晚一步送到，没到之前用普通城图。 */
  function refine(name, image) {
    if (set?.name !== name) return
    if (set.detail) gl.deleteTexture(set.detail)
    set.detail = texture(image); set.fine = 0
  }

  /** 换天色：图片交上来以后一次换好，旧的随即释放。 */
  function load({name, wide, far, clear, castle, cloud, pillar, depth}) {
    const old = set
    set = {name, wide, far:texture(far), clear:clear && texture(clear), castle:texture(castle), cloud:texture(cloud), pillar:texture(pillar), depth:texture(depth)}
    if (old) for (const key of ['far','clear','castle','cloud','pillar','depth','detail']) if (old[key]) gl.deleteTexture(old[key])
  }

  function use(program, time, power, H, aspect) {
    gl.useProgram(program.id)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,noise)
    gl.uniform1i(program.at.noise,0); gl.uniform1f(program.at.t,time); gl.uniform1f(program.at.H,H)
    gl.uniform1f(program.at.power,power); gl.uniform1f(program.at.aspect,aspect)
  }
  const ramp = (a,b,x) => { x = Math.min(1,Math.max(0,(x-a)/(b-a))); return x*x*(3-2*x) }

  /** 画一帧。x、y、w、h 是整张天空图此刻在画面上的位置和大小，part 是往下滑的进度，力度 0 时静止。 */
  function draw({x, y, w, h, width, height, part, time, power}) {
    if (!set) return
    const {name,wide} = set, place = stage[wide ? 'desktop' : 'phone'], H = place[name], look = looks[name]
    gl.viewport(0,0,canvas.width,canvas.height); gl.clear(gl.DEPTH_BUFFER_BIT)
    use(sky,time,power,H,place.ratio)
    gl.uniform4f(sky.at.box,0,0,1,1)
    gl.uniform4f(sky.at.view,-x/w,-y/h,(width-x)/w,(height-y)/h)
    gl.uniform1f(sky.at.part,ramp(.12,.97,part)); gl.uniform1f(sky.at.veil,set.clear ? 1 : 0); gl.uniform1f(sky.at.stars,look.stars); gl.uniform1f(sky.at.low,look.low)
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,set.far); gl.uniform1i(sky.at.far,1)
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,set.clear || set.far); gl.uniform1i(sky.at.clear,2)
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4)

    const dress = program => {
      use(program,time,power,H,place.ratio)
      const at = program.at
      gl.uniform1i(at.tex,1); gl.uniform1i(at.detail,2); gl.uniform1f(at.fine,0); gl.uniform1f(at.glow,look.glow)
      for (const key of ['lit','mid','shade','sea','air']) gl.uniform3fv(at[key],look[key])
    }
    dress(sprite)
    const at = sprite.at
    const quad = (area, box, src, water) => {
      if (box[2] < 0 || box[0] > width || box[3] < 0 || box[1] > height) return
      gl.uniform4f(at.box,box[0]/width,box[1]/height,box[2]/width,box[3]/height)
      gl.uniform4fv(at.area,area); gl.uniform4fv(at.src,src); gl.uniform1f(at.water,water ? 1 : 0)
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    }
    const onScreen = a => [x+a[0]*w,y+a[1]*h,x+a[2]*w,y+a[3]*h]
    const flip = a => [a[0],2*H-a[3],a[2],2*H-a[1]]

    // 城在画面上的位置：远看时嵌在天空里，靠近时由航线决定
    const {near,look:height0,size:span0,land} = flight(part)
    const [cx,cy,cw] = place.castle, lift = power*(Math.sin(time*.62)*.0052+Math.sin(time*.27+1)*.0022), sway = power*Math.sin(time*.21)*.0012
    const area = [cx-cw/2+sway,cy+lift,cx+cw/2+sway,cy+lift+cw*place.ratio], away = onScreen(area)
    const close = wide ? Math.max(width*span0[1],height*span0[1]*1.7) : Math.max(width*span0[0],height*span0[0]*.55), size = Math.exp(Math.log(away[2]-away[0])*(1-near)+Math.log(close)*near)
    const drift = power*(Math.sin(time*.62)*.006+Math.sin(time*.27+1)*.003)*close
    const middle = (away[0]+away[2])/2*(1-near)+(width*.5-.006*close)*near, top = away[1]*(1-near)+(height*.5-height0*close+drift)*near
    const box = [middle-size/2,top,middle+size/2,top+size]
    const turn = Math.sin(part*Math.PI*2.4+.6)*.16+power*Math.sin(time*.33)*.02
    /** 城图里的一小块，按它离我们的远近放到画面上 */
    const place2 = (u0,v0,u1,v1,z) => {
      const k = 1+(axis/(axis-z)-1)*near, fx = u => (box[0]+u*size-width/2)*k+width/2+z*turn*near*width, fy = v => (box[1]+v*size-height/2)*k+height/2
      return [fx(u0),fy(v0),fx(u1),fy(v1)]
    }
    const level = box[1]+.66*size, still = y+(area[1]+.66*cw*place.ratio)*h
    const opened = c => Math.min(1,Math.max(0,(part-c.a)/(c.b-c.a)))

    const flock = flocks[wide ? 'desktop' : 'phone'].map((c,i) => {
      const [sx,sy,ex,ey] = sheet[c.s], tall = c.w*(ey-sy)/(ex-sx)*sheet.ratio*place.ratio
      const span = 1.25+c.w, home = ((c.x+c.w+.1+c.v*time*power) % span + span) % span - c.w - .1
      const open = opened(c), side = home+c.w/2 < cx ? -1 : 1, left = home+side*open*(c.near ? .34 : .20), up = c.y-tall/2
      const spot = [left,up,left+c.w,up+tall]
      let on = onScreen(spot)
      if (c.near) {
        const grow = 1+.35*near*c.near, mx = (on[0]+on[2])/2, my = (on[1]+on[3])/2+(level-still)*c.near, bw = (on[2]-on[0])/2*grow, bh = (on[3]-on[1])/2*grow
        on = [mx-bw,my-bh,mx+bw,my+bh]
      }
      return {...c, area:spot, box:on, open, seed:i*.137+.05, src:[sx,sy,ex,ey]}
    })
    const thin = wisps.map((c,i) => {
      const [sx,sy,ex,ey] = sheet[c.s], tall = c.w*(ey-sy)/(ex-sx)*sheet.ratio, open = opened(c)
      const u = c.u+power*Math.sin(time*.05+i*1.9)*.05+(c.u < .5 ? -1 : 1)*open*.12
      return {...c, area, box:place2(u-c.w/2,c.v-tall/2,u+c.w/2,c.v+tall/2,c.z), open, seed:i*.211+.4, src:[sx,sy,ex,ey]}
    })
    gl.activeTexture(gl.TEXTURE1)
    const paint = (c,water) => {
      if (c.open >= 1) return
      gl.uniform1f(at.gone,c.open); gl.uniform1f(at.seed,c.seed); gl.uniform1f(at.alpha,(c.o || 1)*look.cloud*(water ? .5 : 1))
      quad(water ? flip(c.area) : c.area,water ? onScreen(flip(c.area)) : c.box,c.src,water)
    }
    const many = () => { gl.bindTexture(gl.TEXTURE_2D,set.cloud); gl.uniform1f(at.cloud,1) }
    // 倒影：城贴近镜头时先收起，落到水面再慢慢映出来
    const shown = part < .17 ? 1-near : land
    many(); flock.filter(c => !c.near).forEach(c => paint(c,true))
    if (shown > 0) {
      const [u0,v0,u1,v1] = post, tall = area[3]-area[1], bar = [area[0]+u0*cw,area[1]+v0*tall,area[0]+u1*cw,area[1]+v1*tall]
      gl.uniform1f(at.cloud,0); gl.uniform1f(at.alpha,.86*shown)
      gl.bindTexture(gl.TEXTURE_2D,set.castle); quad(flip(area),onScreen(flip(area)),[0,0,1,1],true)
      gl.bindTexture(gl.TEXTURE_2D,set.pillar); quad(flip(bar),onScreen(flip(bar)),[0,0,1,1],true)
    }
    many(); flock.filter(c => !c.near).forEach(c => paint(c))
    dress(mesh)
    gl.uniform4f(mesh.at.box,box[0]/width,box[1]/height,box[2]/width,box[3]/height); gl.uniform4f(mesh.at.src,0,0,1,1); gl.uniform4fv(mesh.at.area,area)
    gl.uniform1f(mesh.at.cloud,0); gl.uniform1f(mesh.at.water,0); gl.uniform1f(mesh.at.alpha,1)
    gl.uniform1f(mesh.at.relief,near); gl.uniform1f(mesh.at.axis,axis); gl.uniform1f(mesh.at.turn,turn)
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D,set.depth); gl.uniform1i(mesh.at.depth,3)
    if (set.detail) { set.fine = Math.min(1,set.fine+.04); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,set.detail) }
    gl.uniform1f(mesh.at.fine,Math.max(.0001,set.detail ? set.fine*Math.min(1,near*3) : 0)); gl.uniform4fv(mesh.at.patch_,body)
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,set.castle)
    gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(net); gl.drawElements(gl.TRIANGLES,across*down*6,gl.UNSIGNED_SHORT,0); gl.bindVertexArray(flat); gl.disable(gl.DEPTH_TEST)
    dress(sprite)
    gl.activeTexture(gl.TEXTURE1)
    many(); thin.filter(c => c.z < .33).forEach(c => paint(c))
    gl.bindTexture(gl.TEXTURE_2D,set.pillar); gl.uniform1f(at.cloud,0); gl.uniform1f(at.alpha,1); quad(area,place2(...post,reach),[0,0,1,1],false)
    many(); thin.filter(c => c.z >= .33).forEach(c => paint(c)); flock.filter(c => c.near).forEach(c => paint(c))
  }
  function resize(width, height, density) {
    const w = Math.round(width*density), h = Math.round(height*density)
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
  }
  return {load, refine, draw, resize, ready:() => Boolean(set)}
}
