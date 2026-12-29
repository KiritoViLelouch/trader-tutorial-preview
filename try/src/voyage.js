// 首页往下滑是一个长镜头。第一段还是首页那张画：镜头往前推，钻进迎面的云；钻出来已经在云海上空，后面全程都在同一个立体的世界里（world.js）。
// 贴着云海冲向城，沿城身拔高到塔尖，翻过去往下看，贴着城壁俯冲，从两条长臂之间穿过去，扎进云海；出来在城的正下方，最后掠着水面退远，云散开，城慢慢正过来，停在平视整座城的地方。
// 城立在原点不动，长度的单位是城的长臂。每一行是摄影机的一个记号：
// 第几秒；方位角、离轴心多远、多高；看向轴上哪个高度、偏右多少；上下视角；机身倾斜几度；云海有多满；从中间散开到多远
const marks = [
  [1.3,  -56, 2.70, -.04,  .16, -.10, 60,  -5,  1,   0],
  [3.0,  -52, 1.95,  .00,  .26, -.06, 64,  -6,  1,   0],
  [4.8,  -46, 1.22,  .52,  .62, -.02, 70,  -2,  1,   0],
  [6.4,  -40, .68,  1.41,  .80,  .00, 76,   3,  1,   0],
  [7.7,  -34, .49,  1.68,  .02,  .00, 82,   6,  1,   0],
  [9.0,  -27, .74,  1.02, -.90,  .00, 86,   6,  1,   0],
  [10.2, -21, .88,  .30, -1.10,  .00, 88,   3,  1,   0],
  [11.1, -19, .92, -.20,  -.70,  .00, 88,  -1,  1,   0],
  [11.9, -18, .95, -.60,  -.38,  .00, 86,  -3,  1,   0],
  [12.6, -17, .98, -.92,  -.32,  .00, 85,  -3,  1,   2.0],
  [13.3, -15, 1.08,-1.12, -.30,  .00, 84,  -2,  .95, 2.3],
  [14.2, -13, 1.46,-1.25, -.40,  .00, 81,  -1,  .76, 2.8],
  [15.6, -10, 2.70,-1.23, -.78,  .00, 70,   0,  .40, 3.9],
  [17.7,  -6, 4.60,-1.20,-1.20,  .00, 56,   0,  .0,  6.0]
]
/** 全程多少秒；第几秒从首页那张画换进立体的世界，那一刻云最厚。 */
export const length = 18.8
export const swap = 1.45
/** 立体的世界还没取到时，镜头停在云最厚的地方等。 */
export const hold = 1.32/length
const rate = 20, heavy = .55
// 记号之间先走直线，再整条抹圆：没有一处急转，也没有一处停顿，像架在沉沉的机臂上
const raw = t => { let i = 1; while (i < marks.length-1 && marks[i][0] < t) i++; const a = marks[i-1], b = marks[i], s = Math.min(1,Math.max(0,(t-a[0])/(b[0]-a[0]))); return a.map((v,c) => v+(b[c]-v)*s) }
const film = Array.from({length:Math.round(length*rate)+1},(_,n) => {
  const t = n/rate, sum = marks[0].map(() => 0); let all = 0
  for (let k = -40; k <= 40; k++) { const w = Math.exp(-((k/16)**2)*1.28); all += w; raw(t+k*heavy/16).forEach((v,c) => { sum[c] += v*w }) }
  return sum.map(v => v/all)
})

/** 走到 part（0 到 1）时镜头在哪里。aspect 是画面的宽除以高。 */
export function pose(part, aspect = .46) {
  const at = Math.min(1,Math.max(0,part))*(film.length-1), n = Math.min(film.length-2,Math.floor(at)), k = at-n
  const [,turn,away,up,aim,side,fov,roll,cover,open] = film[n].map((v,c) => v+(film[n+1][c]-v)*k), a = turn*Math.PI/180
  const wide = Math.max(0,Math.min(1,(aspect-.6)/.9)), near = away*(1+.06*wide*ease(.72,.92,part)), from = [Math.sin(a)*near,up,Math.cos(a)*near]
  const calm = ease(.72,.935,part)
  return {from, to:[-Math.cos(a)*side,aim,Math.sin(a)*side], fov:fov-wide*(8+4*calm), roll:roll*Math.PI/180, cover, open, spin:(turn+6)*.6*Math.PI/180, sink:calm*(.225+.035*wide), stand:calm*.215}
}

const ease = (a,b,x) => { x = Math.min(1,Math.max(0,(x-a)/(b-a))); return x*x*(3-2*x) }
/** 首页那张画往前推的程度，和迎面那朵云有多白。 */
export const push = part => { const u = Math.min(1,Math.max(0,part*length/swap)); return u*u*u }
export const white = part => { const t = part*length; return Math.max(ease(.45,1.30,t)*(1-ease(1.60,2.9,t)), .30*ease(8.6,9.8,t)*(1-ease(10.8,11.6,t)), .86*ease(11.3,12.15,t)*(1-ease(12.35,13.3,t))) }
/** 上下两道黑边收进来多少：飞起来以后是宽银幕，停到水面上再放开。 */
export const bars = part => ease(.03,.09,part)*(1-ease(.87,.96,part))

/** 镜头的三个方向：右、上、前。 */
export function axes({from, to, roll = 0}) {
  const f = to.map((v,i) => v-from[i]), n = Math.hypot(...f), z = f.map(v => v/n), m = Math.max(1e-4,Math.hypot(z[0],z[2]))
  const x = [-z[2]/m,0,z[0]/m], y = [-z[1]*z[0]/m,m,-z[1]*z[2]/m], c = Math.cos(roll), s = Math.sin(roll)
  return {x:x.map((v,i) => v*c+y[i]*s), y:y.map((v,i) => v*c-x[i]*s), z}
}

/** 视角换算成焦距，单位是半个画面高。 */
export const lens = fov => 1/Math.tan(fov*Math.PI/360)

/** 城这一刻浮到哪里：lift 是升起多少，lean 是左右歪多少，turned 是转过多少。rest 是停在最后一屏的程度，在路上飞的时候只轻轻动一点。 */
export function afloat(time, rest, power = 1) {
  const slow = Math.sin(time*.27+1)
  return {
    lift:power*((Math.sin(time*.62)*.006+slow*.003)*(1-rest)+rest*(.092*Math.sin(time*.80)+.016*slow)),
    lean:power*rest*(.016*Math.sin(time*.43+.6)+.005*Math.sin(time*.97)),
    turned:power*rest*(.12*Math.sin(time*.19)+.03*Math.sin(time*.41+2))
  }
}
