// 天和远处的地：首页第一屏、飞行和水面上的倒影看的都是同一片天。
// 雪山用真实的高程画成，银河是真实的星图；星星、流星、云、雾都按真实的方向现画，所以镜头怎么转都对得上，停着的时候也是活的。
// 图的来历和画法记在设计说明的 sky 一节里。

const turn = Math.PI/180
/** 每种天色：从地平线到头顶的颜色（朝着太阳的一边、背着的一边），太阳的方位，和各样东西的浓淡。 */
const heights = [0,.05,.14,.33,.72,1.5708]
export const airs = {
  day: {
    near:[[.80,.89,.95],[.67,.82,.92],[.46,.69,.88],[.23,.49,.78],[.095,.31,.63],[.045,.20,.49]], sun:20,
    foam:[.80,.88,.94], fog:.62, bank:[1,.0011,.18], cirrus:[[1,1,1],[.95,.98,1],.62], glow:0, stars:0, lamps:0, shadow:.20, globe:[.92,.96,1,.55], dark:1,
    // 开场时天还是雾蒙蒙的，偏紫，落到首页再慢慢变成上面的蓝
    early:{near:[[.90,.89,.96],[.80,.82,.95],[.62,.69,.90],[.33,.45,.75],[.13,.24,.55],[.06,.13,.40]], foam:[.84,.86,.95], fog:1.5}
  },
  dusk: {
    near:[[1,.90,.64],[1,.82,.50],[1,.62,.34],[.78,.27,.38],[.17,.078,.29],[.050,.038,.16]],
    away:[[.88,.52,.52],[.78,.40,.49],[.55,.24,.46],[.24,.115,.37],[.075,.052,.21],[.038,.032,.13]], sun:9,
    early:{foam:[.93,.53,.47], fog:1.4}, foam:[.96,.55,.50], fog:.30, bank:[1,.0006,.52], cirrus:[[1,.56,.34],[.80,.30,.44],.85], glow:.55, stars:1.1, lamps:.5, shadow:0, globe:[.62,.70,1,.85], dark:.95
  },
  night: {
    near:[[.080,.165,.38],[.052,.115,.30],[.024,.058,.190],[.010,.026,.105],[.005,.012,.056],[.003,.008,.040]], sun:9,
    early:{foam:[.155,.235,.42], fog:1.4}, foam:[.095,.200,.47], fog:.40, bank:[.92,.0008,.30], cirrus:[[.3,.4,.6],[.3,.4,.6],0], glow:1, stars:1, lamps:1, shadow:0, globe:[.60,.78,1,1], dark:.85, vivid:1, earth:[.62,.84,1.10]
  }
}
/** 银河的摆法：银心在哪个方位、多高，这条光带往右上方斜多少度；放大多少。 */
const band = {at:[-7,20], lean:41, size:1.22}
/** 那颗行星：方位、多高、多大。 */
const globe = {wide:{at:[-25,23.5], size:7.8}, tall:{at:[-5.5,31.5], size:7.4}}
export const wide = {from:-70, to:122}, tall = {from:-26, to:92}
const landTop = 593/(30/turn), bankTop = .5

export const airChunk = `
uniform sampler2D noise, land, ramp, bank, galaxy, cirrus, globe; uniform float t, mistful;
uniform vec4 plot, veil, shine; uniform vec3 foam, high, low, ballC, tint, earth; uniform vec4 ball; uniform float lamps; uniform vec2 spin; uniform mat3 frame; uniform float dot0; uniform vec4 fall[4]; uniform vec2 burn[4], vivid;
// 第几层星星：一格里最多一颗，大小按屏幕上的点算，所以永远是针尖那么细
vec3 hash3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
vec3 spark(vec3 g, float n, float share, float size, float shimmer) {
  vec3 a = abs(g); vec3 f = a.x > a.y && a.x > a.z ? vec3(g.yz / a.x, g.x > 0. ? 1. : 2.) : a.y > a.z ? vec3(g.xz / a.y, g.y > 0. ? 3. : 4.) : vec3(g.xy / a.z, g.z > 0. ? 5. : 6.);
  vec2 p = f.xy * n, i = floor(p); vec3 h = hash3(vec3(i + 311., f.z * 37. + n)); if (h.z > share) return vec3(0);
  vec3 s = hash3(vec3(i.yx + 97., f.z * 11. + n)); vec2 v = (p - i - .22 - .56 * h.xy) / (n * dot0 * size); float r = dot(v, v), l = pow(s.x, 5.) * 1.6 + .10;
  l *= 1. - shimmer * (.5 + .5 * sin(t * (1.1 + 4.2 * s.y) + s.z * 40.)) * (.35 + .65 * s.y);
  vec3 c = s.z < .5 ? mix(vec3(.66, .78, 1.), vec3(1.), s.z * 2.) : mix(vec3(1.), vec3(1., .80, .58), s.z * 2. - 1.);
  if (size > 2.) { if (r > 900.) return vec3(0); vec2 m = (i + .22 + .56 * h.xy) / n; vec3 s0 = a.x > a.y && a.x > a.z ? vec3(sign(g.x), m) : a.y > a.z ? vec3(m.x, sign(g.y), m.y) : vec3(m, sign(g.z)), off = (g - normalize(s0)) * frame; v = vec2(dot(off, right), dot(off, above)) / (dot0 * size); r = dot(v, v); v = abs(v);
    return c * smoothstep(.16, 1.2, l) * (1.6 * exp(-r * 2.2) + .22 * exp(-sqrt(r) * .9) + .80 * exp(-v.x * 4.5 - v.y * .34) + .80 * exp(-v.y * 4.5 - v.x * .34)); }
  return c * l * (exp(-r * 1.1) + (size > 1.05 ? smoothstep(.55, 1., s.x) * (.16 * exp(-sqrt(r) * .62) + .22 * exp(-abs(v.x) * 1.5 - abs(v.y) * .30) + .22 * exp(-abs(v.y) * 1.5 - abs(v.x) * .30)) : 0.));
}
vec3 tone(float side, float e) { return texture(ramp, vec2(exp(-side * side * 1.7) * .94 + .03, sqrt(clamp(e, 0., 1.57) / 1.5708) * .984 + .008)).rgb; }
// 夜里的银河：真实星图给出骨架和一缕一缕的暗带，颜色是蓝、紫、粉、金的星云。g 是银河里的方向，m 是星图，l 和 a 是这一点和周围有多亮
vec3 nebula(vec3 g, vec3 m, float l, float a) {
  vec2 q = vec2(atan(g.y, g.x), asin(clamp(g.z, -1., 1.))); q += (texture(noise, q * .9 + .3).rg - .5) * .10;
  float n1 = texture(noise, q * vec2(.42, .60) + vec2(.21, .37)).b, n2 = texture(noise, q * 1.35 + n1 * .22 + .1).r, n3 = texture(noise, q * 3.6 + n2 * .16).g, n4 = texture(noise, q * 9.1 - n3 * .08).a;
  float puff = n1 * .30 + n2 * .34 + n3 * .22 + n4 * .14, y = q.y + .035 + (n1 - .5) * .10, belt = exp(-y * y * 30.), wing = exp(-y * y * 7.), lane = smoothstep(.25, 1.25, l / (a + .03));
  float gas = smoothstep(.34, .74, puff + .16 * belt) * wing * (.10 + .90 * lane) * (.22 + .78 * belt), heart = smoothstep(.20, .74, a + (puff - .5) * .55) * smoothstep(.12, .85, belt);
  // 外圈是蓝，往里是紫，再往里一团一团的粉
  vec3 hue = mix(vec3(.03, .17, .90), vec3(.24, .09, .95), smoothstep(.10, .55, belt + (n2 - .5) * .9)); hue = mix(hue, vec3(.92, .15, .60), smoothstep(.50, .68, n2 * .6 + n3 * .4) * smoothstep(.15, .7, belt)); hue = mix(hue, vec3(.02, .42, 1.), smoothstep(.58, .74, n1) * .7);
  vec3 c = 1. - exp(-hue * gas * 2.);
  // 最里面是金色的星光，暗带把它切成一缕一缕
  float k = clamp(pow(l, 1.35) * (.52 + .66 * smoothstep(.28, .70, n1 * .25 + n2 * .40 + n3 * .20 + n4 * .15)) * (.35 + .65 * lane), 0., 1.);
  vec3 gold = mix(mix(vec3(.30, .035, .13), vec3(.90, .27, .10), smoothstep(.0, .30, k)), mix(vec3(1., .60, .22), vec3(1., .90, .68), smoothstep(.62, 1., k)), smoothstep(.22, .66, k)) * (.30 + .80 * smoothstep(.0, .55, k));
  c = mix(c, gold, heart * .94);
  return c + vec3(.010, .030, .17) * wing * (.25 + .75 * puff);
}
/** 往 d 看过去是什么。soft 是模糊多少：直接看是 0，看水里的影子大一些。 */
vec3 air(vec3 d, float soft) {
  float flat0 = max(length(d.xz), 1e-4), up = max(d.y, 0.), k = max(up / flat0, .0012), e = atan(up, flat0), az = atan(d.x, -d.z), side = az - plot.w, clear = soft > 0. ? 0. : 1.;
  vec3 c = tone(side, e), base = c; float hidden = 0.;
  if (tint.x > 0.) { // 行星：亮的一边朝着太阳，暗的一边化进天里
    vec3 m = clear > .5 ? vec3(1.) : vec3(1., -1., 1.), f = ahead * m; float fd = dot(d, f), fc = dot(ballC, f); vec3 v = d / fd - ballC / fc; vec2 b = vec2(dot(v, right * m), dot(v, above * m)) / ball.z; float r = dot(b, b);
    if (fd > .1 && fc > .1 && r < 1.9 + 1.7 * vivid.x) {
      float z = sqrt(max(1. - r, 0.)), lit = smoothstep(-.12, 1.05, dot(vec3(b, z), normalize(vec3(ball.xy, .10 + .42 * vivid.x)))), edge = soft > 0. ? .85 * smoothstep(1.45, .40, r) : smoothstep(1. + 1.6 * dot0 / ball.z, 1. - 2.4 * dot0 / ball.z, r);
      vec2 u = vec2(atan(b.x, z + .001) * .1592 + t * .00022, .5 - asin(clamp(b.y * .94 + b.x * .34, -1., 1.) * .94) * .3183); vec3 w = textureLod(globe, u, soft > 0. ? 3. : .5 + 1.5 * (1. - z) + vivid.x * 5. * smoothstep(.30, .06, min(u.y, 1. - u.y))).rgb;
      vec3 skin = mix(vec3(.018, .075, .22), vec3(.04, .17, .36), w.b) * tint; skin = mix(skin, vec3(.13, .15, .11), smoothstep(.1, .5, w.g) * .6); skin = mix(skin, vec3(.86, .92, 1.), w.r * .92); skin = mix(skin, tint * vec3(.42, .62, .95), pow(1. - z, 2.4) * .75); skin = mix(skin, mix(mix(vec3(.004, .055, .32), vec3(.02, .22, .80), w.b), vec3(.80, .88, 1.), smoothstep(.10, .85, w.r) * .92) + vec3(.06, .24, 1.) * pow(1. - z, 2.) * 1.2, vivid.x);      hidden = edge * veil.w; c = mix(c, mix(base * ball.w, 1. - (1. - base) * (1. - min(skin, 1.) * .92), lit), hidden); c += tint * (r < 1. ? 0. : exp(-(sqrt(r) - 1.) * 26.)) * smoothstep(-.5, .9, dot(normalize(b), normalize(ball.xy))) * .34 * veil.w; c += vivid.x * vec3(.04, .30, 1.) * (1. - edge) * exp(-max(sqrt(r) - 1., 0.) * 9.) * smoothstep(1.89, 1.5, sqrt(r)) * smoothstep(-1., .9, dot(normalize(b), normalize(ball.xy))) * .62 * veil.w; }
  }
  if (shine.x > 0.) {
    vec3 g = frame * d; vec2 u = vec2(.5 - atan(g.y, g.x) * spin.x, .5 - asin(clamp(g.z, -1., 1.)) * spin.y); vec3 m = soft > 0. ? textureLod(galaxy, u, soft + 1.).rgb : texture(galaxy, u, -.4).rgb; m = m * m; vec3 aura = textureLod(galaxy, u, 5.5).rgb; aura *= aura; float open = smoothstep(.015, .30, e) * (1. - hidden) * pow(1. - min(dot(base, vec3(.3, .59, .11)) * .9, 1.), 7.), lum = dot(m, vec3(.3, .59, .11));
    vec3 glow = 1. - exp(-(m * (.95 + .55 * lum) + aura * .30)); glow += vec3(.030, .045, .115) * smoothstep(.0, .25, dot(aura, vec3(.33))); glow = mix(glow, vec3(dot(glow, vec3(.3, .59, .11))), .30 * smoothstep(.25, .6, lum)); if (vivid.x > 0.) glow = mix(glow, nebula(g, m, lum, dot(aura, vec3(.3, .59, .11))), vivid.x); glow *= shine.x * open;
    if (clear > .5) { // 看不清的千万颗星就是银河里的光尘
      float thin = clamp(lum * 2.4, 0., 1.); glow += shine.y * open * (spark(g, 34., .34, 1.25, .55) * 1.35 + spark(g, 96., .30 + .25 * thin, .85, .62) * (.55 + .3 * thin) + spark(g, 230., .10 + .62 * thin, .72, .35) * (.20 + .55 * thin)); if (vivid.x > 0.) glow += vivid.x * open * spark(g, 9., .66, 2.4 * vivid.y, .45); }
    else glow += shine.y * open * lum * .10;
    c += glow * mix(vec3(1.), vec3(1.05, .66, 1.02), smoothstep(.02, .12, base.r - base.g)) * (1. - c * .5);
    for (int i = 0; i < 4; i++) if (burn[i].x > 0.) { // 流星：头亮尾淡，一闪往下落
      vec2 s = vec2(cos(e), 1.), a = fall[i].xy * s, v = fall[i].zw * s - a, p = vec2(az, e) * s - a; float q = clamp(dot(p, v) / dot(v, v), 0., 1.), r = length(p - v * q) / dot0 / (burn[i].y + soft * 5.), h = length(p) / dot0 / (burn[i].y + soft * 5.), left = 1. - q;
      c += burn[i].x * (mix(vec3(.45, .72, 1.), vec3(1., .97, .90), left * left) * exp(-r * r * (1.7 + 4. * q)) * (pow(left, 1.5) * .9 + .35 * pow(left, 9.)) + vec3(.42, .62, 1.) * exp(-r * .34) * left * left * .16 + vec3(1., .98, .94) * (.85 * exp(-h * h * 1.5) + .10 * exp(-h * .55)) * clear) * (1. - hidden) * (.30 + .70 * clear); }
  }
  // 高空的薄云：离得越远越挤在一起，都朝着太阳那边收拢
  if (veil.z > 0.) { vec2 s = vec2(sin(plot.w), -cos(plot.w)), p = d.xz / (d.y + .085); vec2 u = vec2(dot(p, s) * .115 - t * .0011, dot(p, vec2(-s.y, s.x)) * .185 + .31); float w = soft > 0. ? textureLod(cirrus, u, soft).r : texture(cirrus, u, -.3).r; w = w * w * (.55 + .9 * texture(noise, u * .7 + t * .0006).b); float s1 = exp(-side * side * 1.4); c = mix(c, mix(low, high, s1 * exp(-e * 1.1)), clamp(w * 1.7, 0., 1.) * veil.z * smoothstep(.03, .22, e)); }
  // 远处一座一座的云，慢慢往右走，边上慢慢长、慢慢化
  if (veil.x > 0. && k < ${bankTop}) { vec2 u = vec2(az * .3183 - t * veil.y + shine.z, 1. - k * ${(1/bankTop).toFixed(3)}); u += (texture(noise, vec2(az * 1.3 + t * .003, k * 2.6 - t * .002)).rg - .5) * vec2(.0050, .016) * smoothstep(0., .08, k); vec4 b = textureLod(bank, u, soft > 0. ? soft : max(log2(float(textureSize(bank, 0).x) * .3183 * dot0) - .35, 0.)); b.rgb = mix(b.rgb * earth, base * b.a, .60 * smoothstep(.24, .02, k)); c = c * (1. - b.a * veil.x) + b.rgb * veil.x; }
  float drift = texture(noise, vec2(az * .55 + t * .0034, k * 2.2 + .13)).b * .62 + texture(noise, vec2(az * 1.5 - t * .0052, k * 5.6 + t * .0010)).r * .38;
  if (k * plot.z < 1.) { k = max(k, .005); vec4 m = textureLod(land, vec2((az - plot.x) * plot.y, 1. - k * plot.z), soft > 0. ? soft : max(log2(float(textureSize(land, 0).x) * plot.y * dot0) - .45, 0.));
    m.rgb *= vec3(1.) - shine.w * vec3(1.15, 1., .72) * smoothstep(.48, .70, texture(noise, vec2(az * .62 - t * .0042, k * 1.9 + .4)).b);
    c = c * (1. - m.a) + m.rgb * earth; }
  if (lamps > 0. && k < .03) { float p = az * 34., i = floor(p); vec3 h = hash3(vec3(i, 7., 3.)); if (h.x < .52 * smoothstep(.42, .66, texture(noise, vec2(i * .031, .7)).b)) { vec2 v = vec2((p - i - .5 + (h.y - .5) * .6) / 34., k - .0045 - .010 * h.z * h.z) / dot0; v.y /= 1. + soft * .55 * (.4 + h.y); float r = dot(v, v); c += lamps * vec3(1., .66, .30) * (.8 + .2 * sin(t * (1. + 3. * h.z) + h.y * 30.)) * (exp(-r * .7) + .16 * exp(-sqrt(r) * .42)) * (.45 + .8 * h.y); } }
  // 山脚下的雾，一缕一缕地漫过去；最贴着水的一线最浓
  float bed = exp(-k / .030), roll0 = smoothstep(.40, .80, drift + .20 * exp(-k / .05)) * smoothstep(.17, .02, k); c = mix(c, foam, clamp(mistful * (bed * .62 + roll0 * .72), 0., .92));
  return c;
}`

const mix = (a,b,k) => a.map((v,i) => v+(b[i]-v)*k)
const aimed = (az,el) => [Math.sin(az*turn)*Math.cos(el*turn),Math.sin(el*turn),-Math.cos(az*turn)*Math.cos(el*turn)]
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], unit = a => { const n = Math.hypot(...a); return a.map(v => v/n) }
/** 绕着 axis 转 angle。 */
const spun = (v,axis,angle) => { const c = Math.cos(angle), s = Math.sin(angle), k = cross(axis,v), d = v[0]*axis[0]+v[1]*axis[1]+v[2]*axis[2]; return v.map((x,i) => x*c+k[i]*s+axis[i]*d*(1-c)) }

const roll = n => { const x = Math.sin(n*127.1+31.7)*43758.5453; return x-Math.floor(x) }
/** 这一刻天上的流星。静着看的时候多，正在飞的时候少；隔一阵有一小群。spread 是画面左右各看得到多少度。 */
export function meteors(time, calm, middle, spread, ceiling) {
  const fall = new Float32Array(16), burn = new Float32Array(8)
  if (calm > .02) for (let i = 0; i < 4; i++) {
    const beat = [7.3,10.9,16.7,3.7][i], at = time/beat+i*.37, n = Math.floor(at)*7+i*101, crowd = i < 3 || roll(Math.floor(time/3.7/7)*3+5) < .24
    const wait = roll(n+1)*.55, life = (.75+.75*roll(n+2)), u = ((at-Math.floor(at))-wait)*beat/life
    if (u <= 0 || u >= 1 || !crowd || roll(n+3) > .35+.65*calm) continue
    // 同一群流星从同一个方向来，都往左下落
    const big = roll(n+4), long = 15+17*big, slant = (-48-20*roll(n+5))*turn, start = [middle+(roll(n+6)*2-1)*spread+4,ceiling*(.62+.40*roll(n+7))]
    const run = u*(1.6-.6*u), tail = Math.min(run,.52+.26*big)*(1-Math.max(0,(u-.72)/.28)*.7), put = k => [(start[0]+Math.cos(slant)*long*k*(roll(n+8) < .85 ? -1 : 1))*turn,(start[1]+Math.sin(slant)*long*k)*turn]
    const [ax,ay] = put(run), [bx,by] = put(Math.max(0,run-tail)-.001); fall.set([ax,ay,bx,by],i*4)
    burn[i*2] = Math.min(1,u*9)*(1-Math.max(0,(u-.62)/.38))**1.4*(.55+.75*big)*Math.min(1,calm*1.4); burn[i*2+1] = 1.25+1.1*big
  }
  return {fall, burn}
}

/** 远处飞过的鸟群，按方位和高低给出每一只：越飞越远，队形松松散散。 */
export function birds(time, flocks) {
  const out = []
  for (let f = 0; f < flocks; f++) {
    const beat = 44+f*17, at = time/beat+.62+f*.41, n = Math.floor(at)*13+f*5+3, u = at-Math.floor(at), way = roll(n) < .5 ? -1 : 1, many = 6+Math.floor(roll(n+1)*7), reach = 62
    for (let i = 0; i < many; i++) {
      const row = (i%2 ? 1 : -1)*Math.ceil(i/2), lag = Math.abs(row)*(1.0+.5*roll(n+i*3)), far = 1.25-.62*u, own = time*(5.4+1.6*roll(i+n))+i*2.1, glide = Math.max(0,Math.sin(time*.6+i*1.7+n))
      out.push({az:6+way*((u-.5)*2*reach-lag*far), e:7+9*roll(n+2)+5*u+row*.42*far+Math.sin(time*.5+i)*.18, size:(.92+.25*roll(n+i))*far, flap:Math.sin(own)*(1-.75*glide)+.25*glide, way})
    }
  }
  return out
}

export function createAir(gl, texture) {
  /** 天的底色做成一张小表：横着是朝着太阳还是背着，竖着是多高。 */
  function ramp({near, away = near}) {
    const w = 32, h = 64, out = new Uint8Array(w*h*4)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const e = (Math.max(0,y/(h-1)))**2*1.5708, i = Math.min(heights.length-2,heights.findIndex((v,n) => e <= heights[n+1])), k = (e-heights[i])/(heights[i+1]-heights[i])
      mix(mix(away[i],away[i+1],k),mix(near[i],near[i+1],k),x/(w-1)).forEach((v,c) => { out[(y*w+x)*4+c] = v*255+.5 }); out[(y*w+x)*4+3] = 255
    }
    const id = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,id); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,out)
    for (const [key,value] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,key,value)
    return id
  }
  const keys = ['land','bank','galaxy','cirrus','globe','ramp','early']
  const load = (name, {land, bank, galaxy, cirrus, globe}) => ({name, land:texture(land,gl.MIRRORED_REPEAT), bank:texture(bank,gl.REPEAT), galaxy:galaxy && texture(galaxy), cirrus:cirrus && texture(cirrus,gl.REPEAT), globe:texture(globe,gl.REPEAT), ramp:ramp(airs[name]), early:ramp({...airs[name], ...airs[name].early})})
  const drop = set => { if (set) for (const key of keys) if (set[key]) gl.deleteTexture(set[key]) }
  const bind = (unit,id,at) => { if (at === undefined) return; gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D,id); gl.uniform1i(at,unit) }
  const galactic = angle => {
    const pole = aimed(0,48), c = aimed(...band.at), right = unit(cross(c,[0,1,0])), top = unit(cross(right,c)), a = band.lean*turn
    const along = right.map((v,i) => v*Math.cos(a)+top[i]*Math.sin(a)).map(v => -v), north = cross(c,along)
    return [c,along,north].map(v => spun(v,pole,angle))
  }
  /** 把这片天交给一段画法。pixel 是一个点有多少弧度，calm 是停着看风景的程度，far 越大山越远，planet 是那颗行星露出多少。 */
  function apply(at, set, {time, power, noise, pixel, calm, middle = 6, spread = 40, ceiling = 34, span, early = false, far = 1, planet = 1}) {
    const look = early ? {...airs[set.name], ...airs[set.name].early} : airs[set.name], range = span || wide, bright = .7+.3*power
    bind(0,noise,at.noise); bind(1,set.land,at.land); bind(7,early ? set.early : set.ramp,at.ramp); bind(4,set.bank,at.bank); bind(5,set.galaxy || set.ramp,at.galaxy); bind(6,set.cirrus || noise,at.cirrus); bind(8,set.globe,at.globe)
    gl.uniform1f(at.t,time); gl.uniform1f(at.mistful,look.fog); gl.uniform1f(at.dot0,pixel)
    gl.uniform4f(at.plot,range.from*turn,far/((range.to-range.from)*turn),far/landTop,look.sun*turn); gl.uniform4f(at.veil,look.bank[0],look.bank[1],set.cirrus ? look.cirrus[2] : 0,look.globe[3]*planet); gl.uniform4f(at.shine,set.galaxy ? look.glow : 0,look.stars*bright,look.bank[2],look.shadow)
    gl.uniform3fv(at.foam,look.foam); gl.uniform3fv(at.earth,look.earth ?? [1,1,1]); gl.uniform3fv(at.high,look.cirrus[0]); gl.uniform3fv(at.low,look.cirrus[1]); gl.uniform3f(at.tint,...look.globe.slice(0,3))
    const ball = globe[range === tall ? 'tall' : 'wide']; gl.uniform4f(at.ball,.80,-.42,Math.tan(ball.size*turn),look.dark); gl.uniform3fv(at.ballC,aimed(...ball.at)); gl.uniform1f(at.lamps,look.lamps); gl.uniform2f(at.vivid,look.vivid ?? 0,Math.min(2,Math.max(1,gl.drawingBufferHeight/1000)))
    // 天在慢慢转，一来一回，银河不会走丢
    const [x,y,z] = galactic(.10*Math.sin(time*.0045)); gl.uniformMatrix3fv(at.frame,false,[x[0],y[0],z[0],x[1],y[1],z[1],x[2],y[2],z[2]]); gl.uniform2f(at.spin,1/(198*turn*band.size),1/(198*turn*band.size*1228/3072))
    if (at['burn[0]']) { const m = meteors(time,look.stars*power*calm,middle,spread,ceiling); gl.uniform4fv(at['fall[0]'],m.fall); gl.uniform2fv(at['burn[0]'],m.burn) }
  }
  return {load, drop, apply, aimed}
}
