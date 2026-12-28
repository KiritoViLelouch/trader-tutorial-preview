// 飞起来以后的世界：天、海、云海和城共用同一台镜头。镜头往哪里转，每一样都按真实的方向和远近一起动。
// 云是立体的，先在一张小图里一步一步往前量，再铺回画面；城前面的云和城后面的云分开存，所以城能半截埋在云里。

/** 海面和云海的高度，城的长臂是 1。 */
export const sea = -1.36
const depthRange = 12
const plain = `#version 300 es
in vec2 p; out vec2 q; void main() { q = p; gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0, 1); }`

const ray = `
uniform vec3 eye, right, above, ahead; uniform vec4 lens; uniform vec4 map; uniform sampler2D far, noise; uniform float t;
vec3 look(vec2 s) { vec2 n = vec2(s.x * 2. - 1., 1. - s.y * 2.); return normalize(ahead + right * ((n.x - lens.z) / lens.x) + above * ((n.y - lens.w) / lens.y)); }
// 天空那张画卷成一个圆筒围在四周，海平线正好落在平视的高度；抬头看到顶上时收成一片匀净的蓝
vec2 roll(vec3 d) { float e = atan(d.y, length(d.xz)), g = e < .7 ? tan(e) : .8423 + (e - .7) * 1.7095; return vec2(map.x + atan(d.x, -d.z) * map.y, map.z - max(g, .004) * map.w); }
vec3 rim(vec3 d) { return textureLod(far, vec2(map.x + atan(d.x, -d.z) * map.y, map.z - .020), 5.).rgb; }
`
const head = `#version 300 es
precision highp float; precision highp sampler3D;
in vec2 q;`

const airShader = head + ray + `
uniform sampler2D pane; uniform vec3 deep, shallow, haze; uniform float mirror, calm, stars, wet; out vec4 o;
vec3 heaven(vec3 d) {
  vec2 u = roll(d); float e = atan(d.y, length(d.xz)); vec3 c = texture(far, u, -.4).rgb;
  if (e > .78) { vec2 v = d.xz / (d.y + .45); c = mix(c, texture(far, vec2(.60, .19) + vec2(v.x * .8 + v.y * .6, v.y * .8 - v.x * .6) * vec2(.17, .255), -.4).rgb, smoothstep(.79, .97, e)); }
  if (stars > 0.) { float l = dot(c, vec3(.3, .59, .11)); c *= 1. + stars * smoothstep(.25, .5, e) * smoothstep(.42, .85, l) * (texture(noise, u * 9. + t * .05).r - .5); }
  return mix(c, rim(d), .55 * exp(-max(e, 0.) / .022));
}
void main() {
  vec3 d = look(q);
  if (d.y >= -.0004) { o = vec4(heaven(d), 1); return; }
  float s = (${sea.toFixed(3)} - eye.y) / d.y; vec2 p = eye.xz + d.xz * s, w = vec2(t * .035, t * .021);
  // 浪：大浪推着中浪，中浪上有细纹。远处的细纹比一个点还小，就自然化成一片平光
  vec2 n = (texture(noise, p * .21 + w * .35).rg + texture(noise, p.yx * .27 - w * .30).gr - 1.) * .55 + (texture(noise, p * .83 + w).rg + texture(noise, p.yx * 1.07 - w * 1.1).gr - 1.) * .55 + (texture(noise, p * 3.1 + w * 2.6).rg + texture(noise, p.yx * 3.9 - w * 3.).gr - 1.) * .42;
  n *= .030 * calm; float graze = -d.y; vec3 up = normalize(vec3(-n.x, 1., -n.y)), r = reflect(d, up); r.y = abs(r.y) + .001;
  float shine = .05 + .95 * pow(1. - clamp(dot(-d, up), 0., 1.), 2.6);
  vec2 v = roll(r); vec2 v2 = vec2(0., .030 * graze * map.w); vec3 light = (textureLod(far, v, 2.6).rgb * 2. + textureLod(far, v + v2, 3.2).rgb + textureLod(far, v - v2, 3.2).rgb) * .25;
  float swell = texture(noise, p * .13 - w * .2).b; vec3 body = mix(deep, shallow, .30 + .30 * smoothstep(.30, .85, swell) + .20 * clamp(n.y * 34., 0., 1.));
  vec3 c = mix(body, light, shine);
  if (mirror > 0.) {
    vec2 a = vec2(dot(n, right.xz) * graze * 2.4, dot(n, normalize(ahead.xz)) * 1.5) * lens.xy * .5; vec4 m = texture(pane, vec2(q.x + a.x, 1. - q.y - a.y), .4);
    m.rgb = mix(m.rgb, light * m.a, .22); c = mix(c, c * (1. - m.a) + m.rgb, mirror * mix(.80, .52, smoothstep(.10, .50, graze)));
  }
  c += (light * .9 + .1) * smoothstep(.62, .92, texture(noise, p * 2.3 + w * 1.7).b * .6 + texture(noise, p.yx * 5.1 - w * 2.).a * .4) * smoothstep(.02, .18, graze) * smoothstep(.75, .35, graze) * .16 * wet;
  // 越远越淡，最后和它正上方的那一段天是同一个颜色，所以看不见一条线
  float away = 1. - exp(-s * .085), low = exp(-graze / .042); c = mix(c, mix(haze, rim(d), .85), max(away * .82, low * .94));
  o = vec4(c, 1);
}`

// 云海。先定哪里高哪里低，再用立体噪声雕出一团一团的边
const field = `
uniform sampler3D puff; uniform float cover, open, wind;
const float FLOOR = -.90, ROOF = .34;
float hill(vec2 p, out float roof) {
  float r = length(p), a = textureLod(noise, p * .050 + vec2(wind * .010, .13), 0.).b, b = textureLod(noise, p * .17 + vec2(.41, wind * .016), 0.).r;
  // 城脚下的云压低一截，长臂露在外面；远处有几座云山
  roof = mix(-.60, -.28, smoothstep(.30, .78, a * .6 + b * .4)) + .62 * smoothstep(2.4, 6.5, r) * smoothstep(.52, .82, a) * (.5 + b);
  roof = min(roof, mix(-.42, 2., smoothstep(.95, 2.0, r)));
  // 散开：从城的正下方先开一个口，慢慢扩大到看不见
  return clamp((.46 + .78 * (a * .55 + b * .45)) * cover - 1.5 * (1. - smoothstep(open * .55, open * 1.25 + .001, r)) * step(.001, open), 0., 1.);
}
float thick(vec3 p, bool fine) {
  float roof, k = hill(p.xz, roof); if (k <= .02 || p.y > roof) return 0.;
  float h = (p.y - FLOOR) / (roof - FLOOR), body = smoothstep(0., .16, h) * (1. - smoothstep(.30, 1., h) * .98);
  vec4 n = textureLod(puff, p * vec3(.36, .50, .36) + vec3(wind * .012, 0., wind * .007), 0.);
  float d = n.r * .72 + n.g * .28 - (1. - k * body);
  if (fine && d > -.05) { vec4 m = textureLod(puff, p * vec3(1.35, 1.6, 1.35) + vec3(wind * .03, wind * .01, 0.), 0.); d -= (1. - (m.g * .65 + m.b * .35)) * .30 * (1. - smoothstep(0., .5, d)); }
  return clamp(d * 4.5, 0., 1.);
}`
const cloudShader = head + ray + field + `
uniform sampler2D depth; uniform vec3 lit, mid, shade, haze, sun; uniform float steps, dense; layout(location=0) out vec4 all; layout(location=1) out vec4 front;
void main() {
  vec3 d = look(q); all = front = vec4(0);
  float a = (FLOOR - eye.y) / d.y, b = (ROOF - eye.y) / d.y, from = max(min(a, b), .0), to = min(max(a, b), 22.); if (abs(d.y) < 1e-4) { from = eye.y > FLOOR && eye.y < ROOF ? 0. : 1.; to = from > 0. ? 0. : 22.; }
  if (to <= from) return;
  float wall = 1e3; for (int n = 0; n < 9; n++) { vec4 e = texelFetch(depth, ivec2(gl_FragCoord.xy) + ivec2(n % 3 - 1, n / 3 - 1), 0); if (e.a > .5 && (n == 4 || wall > 900.)) wall = (e.r + e.g / 255. + e.b / 65025.) * ${depthRange}. / max(dot(d, ahead), .05); if (n == 4 && wall < 900. && e.a > .5) break; }
  float s = from, left = 1.; vec3 c = vec3(0); bool past = false, inside = false; vec3 dim = rim(d); float steep = smoothstep(.25, .70, abs(d.y)), last = 0.;
  // 空的地方大步走；碰到云先对半找准云的表面，再换成小步，云上才没有颗粒和一圈圈的波纹
  for (float i = 0.; i < steps; i++) {
    if (!past && s > wall) { front = vec4(c, 1. - left); past = true; }
    if (s > to || left < .02) break;
    vec3 p = eye + d * s; float small = .011 + s * .011, k = thick(p, s < 9.);
    if (k > .003) {
      if (!inside) { inside = true; float lo = s - last, hi = s; for (int n = 0; n < 4; n++) { float m = (lo + hi) * .5; if (thick(eye + d * m, s < 9.) > .003) hi = m; else lo = m; } s = hi; last = 0.; continue; }
      float shut = thick(p + sun * .05, false) * .8 + thick(p + sun * .13, false) * 1.1 + thick(p + sun * .30, false) * .9, high = clamp((p.y - FLOOR) / .60, 0., 1.);
      float l = clamp(exp(-shut * 1.05) * (.62 + .46 * high) + .22 * high - .06 * k, 0., 1.); vec3 g = l < .5 ? mix(shade, mid, l * 2.) : mix(mid, lit, l * 2. - 1.);
      g = mix(g, dim, 1. - exp(-s * .060)); float take = 1. - exp(-k * small * dense * (1. + s * .06)); c += g * take * left; left *= 1. - take; s += small;
    } else { last = inside ? small * 1.5 : mix(.034 + s * .060, .050, steep); s += last; if (inside && thick(eye + d * s, false) <= 0.) inside = false; }
  }
  if (!past && wall < 900.) front = vec4(c, 1. - left);
  all = vec4(c, 1. - left);
}`

const layShader = `#version 300 es
precision highp float;
uniform sampler2D tex; uniform vec2 one; uniform float amount; in vec2 q; out vec4 o;
void main() { vec2 u = vec2(q.x, 1. - q.y); o = (texture(tex, u) * 2. + texture(tex, u + one * vec2(.75, .35)) + texture(tex, u + one * vec2(-.35, .75)) + texture(tex, u - one * vec2(.75, .35)) + texture(tex, u + one * vec2(.35, -.75))) / 6. * amount; }`

// 立体噪声：四种大小的圆团，接缝处首尾相连
const seedShader = `#version 300 es
precision highp float;
uniform float z; in vec2 q; out vec4 o;
vec3 hash(vec3 p, float m) { p = mod(p, m); p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453); }
float cell(vec3 p, float m) { p *= m; vec3 i = floor(p), f = fract(p); float d = 1.; for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) { vec3 g = vec3(x, y, z), r = g + hash(i + g, m) - f; d = min(d, dot(r, r)); } return 1. - sqrt(d); }
float value(vec3 p, float m) { p *= m; vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float v = 0.; for (int n = 0; n < 8; n++) { vec3 g = vec3(n & 1, (n >> 1) & 1, n >> 2), w = mix(1. - f, f, g); v += hash(i + g, m).x * w.x * w.y * w.z; } return v; }
void main() {
  vec3 p = vec3(q, z); float c4 = cell(p, 4.), c8 = cell(p, 8.), c16 = cell(p, 16.), v = value(p, 4.) * .55 + value(p, 8.) * .30 + value(p, 16.) * .15;
  float w = c4 * .60 + c8 * .28 + c16 * .12; o = vec4(clamp((w - .30) * 1.55 * .72 + v * .42, 0., 1.), c8 * .65 + c16 * .35, c16, v);
}`

export function createWorld(gl, program, noise, flat) {
  const air = program(airShader,plain), cloud = program(cloudShader,plain), lay = program(layShader,plain)
  const size = 64, puff = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_3D,puff); gl.texStorage3D(gl.TEXTURE_3D,1,gl.RGBA8,size,size,size)
  gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  let sown = 0, pot = null, pane = null, far0 = null
  // 每帧雕几层，不会顿住
  function sow(many) {
    if (sown >= size) return true
    const one = program(seedShader,plain), id = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER,id); gl.viewport(0,0,size,size); gl.disable(gl.BLEND); gl.useProgram(one.id); gl.bindVertexArray(flat)
    for (let n = 0; n < many && sown < size; n++, sown++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,puff,0,sown); gl.uniform1f(one.at.z,(sown+.5)/size); gl.drawArrays(gl.TRIANGLE_STRIP,0,4) }
    gl.enable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.deleteFramebuffer(id); gl.deleteProgram(one.id)
    return sown >= size
  }
  const image = (w,h,filter) => { const id = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,id); gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h); for (const [key,value] of [[gl.TEXTURE_MIN_FILTER,filter],[gl.TEXTURE_MAG_FILTER,filter],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,key,value); return id }
  const board = (images,w,h) => { const id = gl.createFramebuffer(), deep = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,id); images.forEach((one,i) => gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,one,0)); gl.bindRenderbuffer(gl.RENDERBUFFER,deep); gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,deep); gl.drawBuffers(images.map((_,i) => gl.COLOR_ATTACHMENT0+i)); return {id, deep, images, w, h} }
  const toss = b => { if (!b) return; b.images.forEach(one => gl.deleteTexture(one)); gl.deleteRenderbuffer(b.deep); gl.deleteFramebuffer(b.id) }
  const fit = (old,w,h,count,filter) => { if (old && old.w === w && old.h === h) return old; toss(old); return board(Array.from({length:count},() => image(w,h,filter)),w,h) }
  const bind = (unit,id,at,kind = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(kind,id); gl.uniform1i(at,unit) }
  const begin = b => { gl.bindFramebuffer(gl.FRAMEBUFFER,b ? b.id : null); gl.viewport(0,0,b ? b.w : gl.drawingBufferWidth,b ? b.h : gl.drawingBufferHeight); if (b) { gl.clearColor(0,0,0,0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT) } }
  const aim = (one,cam,set,map,time) => {
    const at = one.at; gl.useProgram(one.id); gl.bindVertexArray(flat)
    gl.uniform3fv(at.eye,cam.from); gl.uniform3fv(at.right,cam.x); gl.uniform3fv(at.above,cam.y); gl.uniform3fv(at.ahead,cam.z); gl.uniform4f(at.lens,cam.fx,cam.fy,cam.cx,cam.cy); gl.uniform4f(at.map,...map); gl.uniform1f(at.t,time)
    bind(0,noise,at.noise); bind(1,set.dome,at.far); return at
  }
  /** 画一帧。city 会被叫来三次：量远近、画倒影、画城本身。 */
  function draw({cam, set, look, map, time, power, sky, grain, steps, drawCity, mirrored}) {
    const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, cloudy = sky.cover > .01 && sown >= size
    if (cloudy) {
      pot = fit(pot,Math.max(1,Math.round(W*grain)),Math.max(1,Math.round(H*grain)),2,gl.LINEAR)
      far0 = fit(far0,pot.w,pot.h,1,gl.NEAREST)
      begin(far0); drawCity('depth',cam)
      begin(pot); gl.disable(gl.BLEND)
      const at = aim(cloud,cam,set,map,time)
      bind(2,far0.images[0],at.depth); bind(3,puff,at.puff,gl.TEXTURE_3D)
      gl.uniform1f(at.cover,sky.cover); gl.uniform1f(at.open,sky.open); gl.uniform1f(at.wind,time); gl.uniform1f(at.steps,steps); gl.uniform1f(at.dense,sky.dense ?? 30)
      for (const key of ['lit','mid','shade','haze','sun']) gl.uniform3fv(at[key],(look.bank ?? look)[key] ?? look[key])
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4); gl.enable(gl.BLEND)
    }
    const wet = sky.mirror > .01
    if (wet) { pane = fit(pane,Math.max(1,W>>1),Math.max(1,H>>1),1,gl.LINEAR); begin(pane); drawCity('mirror',mirrored) }
    begin(null)
    const at = aim(air,cam,set,map,time)
    if (wet) bind(2,pane.images[0],at.pane); else bind(2,noise,at.pane)
    gl.uniform1f(at.mirror,wet ? sky.mirror : 0); gl.uniform1f(at.calm,.35+.65*power); gl.uniform1f(at.wet,1); gl.uniform1f(at.stars,look.stars*power)
    gl.uniform3fv(at.deep,look.deep); gl.uniform3fv(at.shallow,look.shallow); gl.uniform3fv(at.haze,look.haze)
    gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); gl.enable(gl.BLEND)
    const over = one => { gl.useProgram(lay.id); gl.bindVertexArray(flat); bind(1,one,lay.at.tex); gl.uniform2f(lay.at.one,1/pot.w,1/pot.h); gl.uniform1f(lay.at.amount,1); gl.drawArrays(gl.TRIANGLE_STRIP,0,4) }
    if (cloudy) over(pot.images[0])
    drawCity('body',cam)
    if (cloudy) over(pot.images[1])
  }
  return {sow, draw, ready:() => sown >= size}
}

/** 量远近用的小程序：把离镜头多远存进颜色里。 */
export const depthShader = `#version 300 es
precision highp float;
in float back; out vec4 o; void main() { float v = clamp(back / ${depthRange}., 0., .9999); vec3 e = fract(v * vec3(1., 255., 65025.)); e.xy -= e.yz / 255.; o = vec4(e, 1); }`
