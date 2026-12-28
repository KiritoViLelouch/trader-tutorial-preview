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
uniform sampler2D tex; uniform vec4 src, area; uniform vec3 lit, mid, shade, sea, air; uniform float gone, seed, alpha, water, cloud, glow;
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
  else { c.rgb = mix(pow(c.rgb, vec3(.86)), air * c.a, .05 + .13 * smoothstep(.35, 1., u.y)); if (glow > 0.) c.rgb *= 1. + glow * power * smoothstep(.05, .35, c.r - c.b) * (N(u * 7. + t * .11).g - .4); }
  if (water > 0.) { c.rgb = mix(c.rgb, sea * c.a, .30 + .25 * d); c *= 1. - .35 * d; }
  o = c * k * alpha;
}`

// 每朵云：图块、画面位置、宽度、远近（1 跟着天空走，大于 1 离镜头近）、飘的速度、开始散和散完的位置
const flocks = {
  phone: [
    {s:0, x:-.22, y:.445, w:.62, k:1, v:.0030, a:.04, b:.55}, {s:1, x:.80, y:.425, w:.66, k:1, v:.0026, a:.04, b:.6},
    {s:3, x:.02, y:.572, w:.46, k:1, v:.0022, a:.10, b:.7}, {s:3, x:.78, y:.585, w:.40, k:1, v:.0020, a:.12, b:.7},
    {s:2, x:.30, y:.535, w:.30, k:1, v:.0024, a:.10, b:.62}, {s:5, x:.05, y:.315, w:.26, k:1, v:.0045, a:.05, b:.5},
    {s:4, x:.46, y:.452, w:.24, k:1, v:.0055, a:.08, b:.6, front:1}, {s:5, x:.66, y:.532, w:.22, k:1, v:.0050, a:.10, b:.66, front:1}, {s:7, x:.36, y:.560, w:.17, k:1, v:.0060, a:.10, b:.66, front:1},
    {s:6, x:-.10, y:.640, w:1.15, k:1.5, v:.0085, a:.02, b:.72, front:1, o:.72}, {s:0, x:-.34, y:.660, w:.86, k:1.9, v:.0100, a:.05, b:.80, front:1, o:.95}, {s:1, x:.70, y:.690, w:.95, k:2.2, v:.0110, a:.06, b:.84, front:1, o:.95},
    {s:3, x:.10, y:.790, w:.95, k:2.5, v:.0120, a:.03, b:.78, front:1, o:.9}
  ],
  desktop: [
    {s:0, x:.02, y:.50, w:.27, k:1, v:.0016, a:.04, b:.55}, {s:1, x:.80, y:.33, w:.30, k:1, v:.0015, a:.04, b:.6}, {s:2, x:.54, y:.47, w:.19, k:1, v:.0014, a:.06, b:.6},
    {s:3, x:.28, y:.575, w:.24, k:1, v:.0012, a:.10, b:.7}, {s:3, x:.72, y:.592, w:.22, k:1, v:.0011, a:.12, b:.7}, {s:0, x:.33, y:.40, w:.16, k:1, v:.0017, a:.05, b:.55}, {s:5, x:.16, y:.30, w:.12, k:1, v:.0024, a:.05, b:.5},
    {s:4, x:.655, y:.425, w:.115, k:1, v:.0026, a:.08, b:.6, front:1}, {s:5, x:.77, y:.515, w:.10, k:1, v:.0024, a:.10, b:.66, front:1}, {s:7, x:.68, y:.545, w:.075, k:1, v:.0028, a:.10, b:.66, front:1},
    {s:6, x:-.05, y:.640, w:.62, k:1.5, v:.0045, a:.02, b:.72, front:1, o:.72}, {s:6, x:.50, y:.655, w:.66, k:1.6, v:.0045, a:.02, b:.74, front:1, o:.7}, {s:0, x:-.10, y:.690, w:.40, k:1.9, v:.0055, a:.05, b:.80, front:1, o:.95},
    {s:1, x:.68, y:.700, w:.46, k:2.2, v:.0060, a:.06, b:.84, front:1, o:.95}, {s:3, x:.26, y:.785, w:.44, k:2.5, v:.0065, a:.03, b:.78, front:1, o:.9}
  ]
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
  function program(fragment) {
    const id = gl.createProgram()
    for (const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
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
  const sky = program(skyShader), sprite = program(spriteShader)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)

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

  /** 换天色：图片交上来以后一次换好，旧的随即释放。 */
  function load({name, wide, far, clear, castle, cloud}) {
    const old = set
    set = {name, wide, far:texture(far), clear:clear && texture(clear), castle:texture(castle), cloud:texture(cloud)}
    if (old) for (const key of ['far','clear','castle','cloud']) if (old[key]) gl.deleteTexture(old[key])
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
    gl.viewport(0,0,canvas.width,canvas.height)
    use(sky,time,power,H,place.ratio)
    gl.uniform4f(sky.at.box,0,0,1,1)
    gl.uniform4f(sky.at.view,-x/w,-y/h,(width-x)/w,(height-y)/h)
    gl.uniform1f(sky.at.part,ramp(.12,.97,part)); gl.uniform1f(sky.at.veil,set.clear ? 1 : 0); gl.uniform1f(sky.at.stars,look.stars); gl.uniform1f(sky.at.low,look.low)
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,set.far); gl.uniform1i(sky.at.far,1)
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,set.clear || set.far); gl.uniform1i(sky.at.clear,2)
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4)

    use(sprite,time,power,H,place.ratio)
    const at = sprite.at
    gl.uniform1i(at.tex,1); gl.uniform3fv(at.lit,look.lit); gl.uniform3fv(at.mid,look.mid); gl.uniform3fv(at.shade,look.shade); gl.uniform3fv(at.sea,look.sea); gl.uniform3fv(at.air,look.air); gl.uniform1f(at.glow,look.glow)
    const quad = (area, box, src, water) => {
      if (box[2] < 0 || box[0] > width || box[3] < 0 || box[1] > height) return
      gl.uniform4f(at.box,box[0]/width,box[1]/height,box[2]/width,box[3]/height)
      gl.uniform4fv(at.area,area); gl.uniform4fv(at.src,src); gl.uniform1f(at.water,water ? 1 : 0)
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    }
    const onScreen = a => [x+a[0]*w,y+a[1]*h,x+a[2]*w,y+a[3]*h]
    const flip = a => [a[0],2*H-a[3],a[2],2*H-a[1]]
    const centre = place.castle[0]

    const flock = flocks[wide ? 'desktop' : 'phone'].map((c,i) => {
      const [sx,sy,ex,ey] = sheet[c.s], tall = c.w*(ey-sy)/(ex-sx)*sheet.ratio*place.ratio
      const span = 1.25+c.w, home = ((c.x+c.w+.1+c.v*time*power) % span + span) % span - c.w - .1
      const open = Math.min(1,Math.max(0,(part-c.a)/(Math.min(.97,c.b+.30)-c.a))), side = home+c.w/2 < centre ? -1 : 1
      const left = home + side*open*(.10+.12*c.k), top = c.y-tall/2
      const area = [left,top,left+c.w,top+tall]
      let box = onScreen(area)
      if (c.k > 1) {
        const grow = 1+(c.k-1)*.55*part, mx = (box[0]+box[2])/2, my = (box[1]+box[3])/2-(c.k-1)*.42*height*part
        const bw = (box[2]-box[0])/2*grow, bh = (box[3]-box[1])/2*grow
        box = [mx-bw,my-bh,mx+bw,my+bh]
      }
      return {...c, area, box, open, seed:i*.137+.05, src:[sx,sy,ex,ey]}
    })
    gl.activeTexture(gl.TEXTURE1)
    const paint = (c,water) => {
      if (c.open >= 1) return
      gl.uniform1f(at.gone,c.open); gl.uniform1f(at.seed,c.seed); gl.uniform1f(at.alpha,(c.o || 1)*look.cloud*(water ? .5 : 1))
      quad(water ? flip(c.area) : c.area,water ? onScreen(flip(c.area)) : c.box,c.src,water)
    }
    const many = () => { gl.bindTexture(gl.TEXTURE_2D,set.cloud); gl.uniform1f(at.cloud,1) }
    const [cx,cy,cw] = place.castle, lift = power*(Math.sin(time*.62)*.0052+Math.sin(time*.27+1)*.0022), sway = power*Math.sin(time*.21)*.0012
    const area = [cx-cw/2+sway,cy+lift,cx+cw/2+sway,cy+lift+cw*place.ratio]
    const castle = water => { gl.bindTexture(gl.TEXTURE_2D,set.castle); gl.uniform1f(at.cloud,0); gl.uniform1f(at.alpha,water ? .86 : 1); quad(water ? flip(area) : area,onScreen(water ? flip(area) : area),[0,0,1,1],water) }
    many(); flock.filter(c => c.k === 1).forEach(c => paint(c,true))
    castle(true)
    many(); flock.filter(c => !c.front).forEach(c => paint(c))
    castle(false)
    many(); flock.filter(c => c.front).forEach(c => paint(c))
  }
  function resize(width, height, density) {
    const w = Math.round(width*density), h = Math.round(height*density)
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
  }
  return {load, draw, resize, ready:() => Boolean(set)}
}
