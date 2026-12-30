// 天和远处的地：首页第一屏、飞行和水面上的倒影看的都是同一片天。
// 天是一张画：云、星星、银河和行星都在画上，开场和首页用同一张。雪山用真实的高程画成；流星、薄雾和灯按真实的方向现画。所以镜头怎么转都对得上，停着的时候也是活的。
// 图的来历和画法记在设计说明的 sky 一节里。

// 画出来的天，开场和首页用同一张。plateAt 是 [地平线在图上的高度, 图的宽除以高, 星星闪不闪, 云动不动]，plateOrb 是行星在图上的中心和半径，plateCloud 是多亮算云、这一刻看多细
export const plateChunk = `
uniform sampler2D plate; uniform vec4 plateAt; uniform vec3 plateOrb, plateCloud;
vec3 heaven(vec2 u, float soft) {
  const vec3 grey = vec3(.3, .59, .11); float sharp = max(plateCloud.z, soft), away = plateAt.x - u.y; vec3 c = textureLod(plate, u, sharp).rgb, w = textureLod(plate, u, max(4.5, soft)).rgb;
  vec2 f = vec2(1. - abs(mod(u.x, 2.) - 1.), u.y) - plateOrb.xy; float orbit = length(f * vec2(plateAt.y, 1.)) / plateOrb.z;
  float m = smoothstep(.01, .07, away) * smoothstep(1.06, 1.35, orbit) * smoothstep(plateCloud.x, plateCloud.y, dot(w, grey)); if (plateAt.z > .9) m *= smoothstep(.10, .0, w.r - w.b * .52);
  // 云慢慢朝着人漫过来：两份错开的画轮流淡入淡出，看不出接头。星星、银河和行星不动
  if (m * plateAt.w > .004 && soft < 1.) {
    vec2 v = vec2(u.x - .5, .03 - away * .7) * .085 * plateAt.w; float a = fract(t * .030 + texture(noise, u * .45).b * 1.4), b = fract(a + .5);
    c = mix(c, mix(textureLod(plate, u - v * (a - .5), sharp).rgb, textureLod(plate, u - v * (b - .5), sharp).rgb, abs(a * 2. - 1.)), m);
  }
  // 画上的星一颗一颗地闪，各闪各的
  if (plateAt.z > 0. && soft < 1.) { float d = dot(c - textureLod(plate, u, 2.5).rgb, grey); c *= 1. + plateAt.z * plateAt.w * (1. - m) * smoothstep(.02, .12, d) * smoothstep(.03, .12, away) * smoothstep(1., 1.2, orbit) * clamp((textureLod(noise, u * vec2(14., 11.) + t * vec2(.043, .031), 3.).b - .46) * 3.2, -.24, .75); }
  return c;
}`
/** 每种天色的画：地平线、行星和云各在哪里。开场和首页都从这里取。 */
export const plates = {
  phone: {ratio:941/1672, H:.5775, orb:[.157,.1475,.100]}, desktop: {ratio:3/2, H:.605, orb:[.134,.176,.185]},
  cloud: {day:[.50,.72], dusk:[.20,.42], night:[.16,.34]}, stars: {day:0, dusk:.8, night:1}
}
/** 把画交给一段画法。size 是画在屏幕上有多少个点高。 */
export function hang(gl, at, unit, {id, name, kind, tall}, size, flow) {
  const one = plates[kind], [low,high] = plates.cloud[name]
  gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D,id); gl.uniform1i(at.plate,unit)
  gl.uniform4f(at.plateAt,one.H,one.ratio,plates.stars[name],flow); gl.uniform3fv(at.plateOrb,one.orb); gl.uniform3f(at.plateCloud,low,high,Math.max(0,Math.log2(tall/size)))
}

const turn = Math.PI/180
/** 每种天色：从地平线到头顶的颜色（朝着太阳的一边、背着的一边），太阳的方位，和各样东西的浓淡。画的上沿以外，天接着用这些颜色，夜里和黄昏再撒上星星。 */
const heights = [0,.05,.14,.33,.72,1.5708]
export const airs = {
  day: {
    near:[[.80,.89,.95],[.67,.82,.92],[.46,.69,.88],[.23,.49,.78],[.055,.27,.60],[.040,.19,.49]], sun:20,
    foam:[.80,.88,.94], fog:.62, stars:0, meteors:0, lamps:0, shadow:.20, earth:[1,1,1]
  },
  dusk: {
    near:[[1,.84,.66],[1,.74,.56],[.98,.52,.44],[.42,.17,.38],[.105,.060,.25],[.050,.038,.16]],
    away:[[.88,.52,.56],[.78,.40,.52],[.50,.22,.46],[.150,.080,.31],[.070,.048,.23],[.045,.035,.15]], sun:9,
    foam:[1,.62,.64], fog:.52, stars:.75, meteors:1.1, lamps:.5, shadow:0, earth:[.92,.74,1.02]
  },
  night: {
    near:[[.080,.165,.38],[.052,.115,.30],[.024,.062,.215],[.014,.040,.170],[.010,.028,.128],[.007,.020,.095]], sun:9,
    foam:[.095,.200,.47], fog:.40, stars:1, meteors:1, lamps:1, shadow:0, earth:[.62,.84,1.10]
  }
}
/** 第一屏朝着哪个方位。 */
const facing = 6
export const wide = {from:-70, to:122}, tall = {from:-26, to:92}
const landTop = 593/(30/turn)

export const airChunk = plateChunk.replace('uniform sampler2D plate;','uniform sampler2D plate, noise; uniform float t;')+`
uniform sampler2D land, ramp, stars; uniform float mistful, lamps, dot0; uniform vec2 sprinkle; uniform vec3 hung, foam, earth; uniform vec4 plot, fall[4]; uniform vec2 burn[4];
vec3 hash3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
// 水天相接的那一线总有一层薄雾，天这边和水那边一样浓，看不出一条硬边
float seam(float k, float az) { return exp(-k / .0085) * (.56 + .34 * texture(noise, vec2(az * .42 + t * .0021, .7)).b); }
vec3 tone(float side, float e) { return texture(ramp, vec2(exp(-side * side * 1.7) * .94 + .03, sqrt(clamp(e, 0., 1.57) / 1.5708) * .984 + .008)).rgb; }
/** 往 d 看过去是什么。soft 是模糊多少：直接看是 0，看水里的影子大一些。 */
vec3 air(vec3 d, float soft) {
  float flat0 = max(length(d.xz), 1e-4), up = max(d.y, 0.), k = max(up / flat0, .0012), e = atan(up, flat0), az = atan(d.x, -d.z), clear = soft > 0. ? 0. : 1.;
  vec2 u = vec2(hung.x + az * hung.y, plateAt.x - k * hung.z); vec3 c = tone(az - plot.w, e);
  // 画的上沿慢慢化进头顶的天色；行星正好贴着上沿，它整个留住
  float orbit = length((vec2(1. - abs(mod(u.x, 2.) - 1.), u.y) - plateOrb.xy) * vec2(plateAt.y, 1.)) / plateOrb.z, shown = max(smoothstep(.0, .13, u.y), smoothstep(1.16, .92, orbit) * smoothstep(-.09, -.01, u.y) * step(0., u.x));
  if (sprinkle.x > 0. && shown < 1.) { vec2 p = d.xz / (d.y + .62); c += textureLod(stars, p * 2.2, max(soft, log2(2250. * dot0 / (d.y + .62)))).rgb * sprinkle.x * (1. - shown) * (.72 + .56 * smoothstep(.36, .62, texture(noise, p * 9. + t * vec2(.043, .031)).r)); }
  // 画的左边接着一份翻过来的画。那一份里不能再有一颗行星，就用画上别处同样高的一片天慢慢接过去
  float twin = smoothstep(.014, -.014, u.x) * smoothstep(1.7, 1.05, orbit); vec3 w = twin < 1. ? heaven(u, soft) : vec3(0); if (twin > 0.) w = mix(w, heaven(vec2(.29 - u.x * .9, u.y), soft), twin);
  c = mix(c, w, shown);
  for (int i = 0; i < 4; i++) if (burn[i].x > 0.) { // 流星：头亮尾淡，一闪往下落
    vec2 s = vec2(cos(e), 1.), a = fall[i].xy * s, v = fall[i].zw * s - a, p = vec2(az, e) * s - a; float q = clamp(dot(p, v) / dot(v, v), 0., 1.), r = length(p - v * q) / dot0 / (burn[i].y + soft * 5.), h = length(p) / dot0 / (burn[i].y + soft * 5.), left = 1. - q;
    c += burn[i].x * (mix(vec3(.45, .72, 1.), vec3(1., .97, .90), left * left) * exp(-r * r * (1.7 + 4. * q)) * (pow(left, 1.5) * .9 + .35 * pow(left, 9.)) + vec3(.42, .62, 1.) * exp(-r * .34) * left * left * .16 + vec3(1., .98, .94) * (.85 * exp(-h * h * 1.5) + .10 * exp(-h * .55)) * clear) * (.30 + .70 * clear); }
  float drift = texture(noise, vec2(az * .55 + t * .0034, k * 2.2 + .13)).b * .62 + texture(noise, vec2(az * 1.5 - t * .0052, k * 5.6 + t * .0010)).r * .38;
  if (k * plot.z < 1.) { k = max(k, .005); vec4 m = textureLod(land, vec2((az - plot.x) * plot.y, 1. - k * plot.z), soft > 0. ? soft : max(log2(float(textureSize(land, 0).x) * plot.y * dot0) - .45, 0.));
    m.rgb *= vec3(1.) - sprinkle.y * vec3(1.15, 1., .72) * smoothstep(.48, .70, texture(noise, vec2(az * .62 - t * .0042, k * 1.9 + .4)).b);
    c = c * (1. - m.a) + m.rgb * earth; }
  if (lamps > 0. && k < .03) { float p = az * 34., i = floor(p); vec3 h = hash3(vec3(i, 7., 3.)); if (h.x < .52 * smoothstep(.42, .66, texture(noise, vec2(i * .031, .7)).b)) { vec2 v = vec2((p - i - .5 + (h.y - .5) * .6) / 34., k - .0045 - .010 * h.z * h.z) / dot0; v.y /= 1. + soft * .55 * (.4 + h.y); float r = dot(v, v); c += lamps * vec3(1., .66, .30) * (.8 + .2 * sin(t * (1. + 3. * h.z) + h.y * 30.)) * (exp(-r * .7) + .16 * exp(-sqrt(r) * .42)) * (.45 + .8 * h.y); } }
  // 山脚下的雾，一缕一缕地漫过去；最贴着水的一线最浓
  float bed = exp(-k / .030), roll0 = smoothstep(.40, .80, drift + .20 * exp(-k / .05)) * smoothstep(.17, .02, k); c = mix(c, foam, clamp(mistful * (bed * .62 + roll0 * .72), 0., .92)); c = mix(c, foam, seam(k, az));
  return c;
}`

const mix = (a,b,k) => a.map((v,i) => v+(b[i]-v)*k)
const aimed = (az,el) => [Math.sin(az*turn)*Math.cos(el*turn),Math.sin(el*turn),-Math.cos(az*turn)*Math.cos(el*turn)]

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
  const load = (name, {land, plate, stars}) => ({name, plate:{id:texture(plate,gl.MIRRORED_REPEAT), tall:1536}, land:texture(land,gl.MIRRORED_REPEAT), stars:stars && texture(stars,gl.REPEAT), ramp:ramp(airs[name])})
  const drop = set => { if (set) for (const id of [set.plate.id,set.land,set.stars,set.ramp]) if (id) gl.deleteTexture(id) }
  const bind = (unit,id,at) => { if (at === undefined) return; gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D,id); gl.uniform1i(at,unit) }
  /** 把这片天交给一段画法。pixel 是一个点有多少弧度，calm 是停着看风景的程度。 */
  function apply(at, set, {time, power, noise, pixel, calm, middle = 6, spread = 40, ceiling = 34, span}) {
    const look = airs[set.name], range = span || wide
    bind(0,noise,at.noise); bind(1,set.land,at.land); bind(7,set.ramp,at.ramp); bind(4,set.stars || set.ramp,at.stars)
    gl.uniform1f(at.t,time); gl.uniform1f(at.mistful,look.fog); gl.uniform1f(at.dot0,pixel); gl.uniform1f(at.lamps,look.lamps)
    gl.uniform4f(at.plot,range.from*turn,1/((range.to-range.from)*turn),1/landTop,look.sun*turn); gl.uniform2f(at.sprinkle,set.stars ? look.stars*(.7+.3*power) : 0,look.shadow)
    gl.uniform3fv(at.foam,look.foam); gl.uniform3fv(at.earth,look.earth)
    // 天上的画：竖着的窗口窄，把画往右挪一挪，行星和银河才看得见
    const tan = .80, from = range === tall ? .30 : .43
    hang(gl,at,9,{...set.plate, name:set.name, kind:'desktop'},1/pixel/tan,power); gl.uniform3f(at.hung,from-facing*turn*tan/1.5,tan/1.5,tan)
    if (at['burn[0]']) { const m = meteors(time,look.meteors*power*calm,middle,spread,ceiling); gl.uniform4fv(at['fall[0]'],m.fall); gl.uniform2fv(at['burn[0]'],m.burn) }
  }
  return {load, drop, apply, aimed}
}
