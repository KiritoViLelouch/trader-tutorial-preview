// 首页往下滑是一个长镜头：从首页那张画起步，升到城顶上空，绕着城俯冲下来，钻过云层，从城底仰望，最后贴着水面退远，看见整座城和倒影。
// 城立在原点不动，长度的单位是城的长臂。每一行是摄影机的一个记号：
// 第几秒；云和雾走到哪；方位角、离轴心多远、多高；看向轴上哪个高度、偏右多少；上下视角；机身倾斜几度；离地多高（0 贴着水面）；云有多浓
const marks = [
  [0,    0,     0,    2.400, 0,     0,    0,    52.95, 0,    0,    0],
  [1.2,  .040,  .5,   2.350, .10,   .01,  0,    54,    0,    .01,  0],
  [3.6,  .150,  3,    1.980, 1.10,  .21,  .10,  63,   -1.8,  1,    0],
  [5.0,  .240,  6,    1.780, 1.30,  .22,  .42,  66,   -1.2,  1.08, 0],
  [6.6,  .400,  1,    1.480, .82,   .40,  .22,  71,    1.6,  .60,  0],
  [8.2,  .560, -9,    1.300, .22,   .20, -.10,  76,    2.4,  .16,  0],
  [9.4,  .680, -15,   1.260, -.24,  .04, -.10,  78,    1.0,  .01,  .80],
  [10.6, .790, -14,   1.330, -.72, -.02,  0,    77,   -1.4,  0,    0],
  [12.2, .930, -3,    1.130, -1.28,-.62,  0,    76,   -1.0,  0,    0],
  [13.6, 1,     5,    1.080, -1.48,-.84,  0,    74,    .4,   0,    0],
  [15.6, 1.12,  2,    2.350, -1.42,-.78,  0,    66,    0,    0,    0],
  [17.8, 1.25, -5,    4.000, -1.33,-.74,  0,    60,    0,    0,    0]
]
/** 全程多少秒。 */
export const length = 18.8
const rate = 20, heavy = .62
// 记号之间先走直线，再整条抹圆：没有一处急转，也没有一处停顿，像架在沉沉的机臂上
const raw = t => { let i = 1; while (i < marks.length-1 && marks[i][0] < t) i++; const a = marks[i-1], b = marks[i], s = Math.min(1,Math.max(0,(t-a[0])/(b[0]-a[0]))); return a.map((v,c) => v+(b[c]-v)*s) }
const film = Array.from({length:Math.round(length*rate)+1},(_,n) => {
  const t = n/rate, sum = marks[0].map(() => 0); let all = 0
  for (let k = -40; k <= 40; k++) { const w = Math.exp(-((k/16)**2)*1.28); all += w; raw(t+k*heavy/16).forEach((v,c) => { sum[c] += v*w }) }
  return sum.map(v => v/all)
})
// 第一帧必须和首页那张画一模一样，最后一帧停稳
const first = film[0].map((v,c) => marks[0][c]-v)
film.forEach((row,n) => { const k = Math.max(0,1-n/rate/1.6), s = k*k*(3-2*k); first.forEach((v,c) => { row[c] += v*s }) })

/** 走到 part（0 到 1）时镜头在哪里。aspect 是画面的宽除以高：宽屏上城可以偏得更开，最后也站得更近。 */
export function pose(part, aspect = 1) {
  const x = Math.min(1,Math.max(0,part))*(film.length-1), i = Math.min(film.length-2,Math.floor(x)), s = x-i, at = c => film[i][c]+(film[i+1][c]-film[i][c])*s
  const broad = Math.min(1,Math.max(0,(aspect-.5)/1)), last = Math.max(0,at(1)-1)/.25
  const turn = at(2)*Math.PI/180, away = at(3)*(1-.22*broad*last), side = at(6)*(.35+.65*broad)
  return {from:[Math.sin(turn)*away,at(4),Math.cos(turn)*away], to:[Math.cos(turn)*side,at(5),-Math.sin(turn)*side], fov:at(7), part:at(1), roll:at(8)*Math.PI/180, up:at(9), white:at(10)}
}

const ease = (a,b,x) => { x = Math.min(1,Math.max(0,(x-a)/(b-a))); return x*x*(3-2*x) }
/** 上下两道黑边收进来多少：飞起来以后是宽银幕，停到水面上再放开。 */
export const bars = part => ease(.05,.14,part)*(1-ease(.86,.96,part))

/** 镜头的三个方向：右、上、前。 */
export function axes({from,to}) {
  const f = to.map((v,i) => v-from[i]), n = Math.hypot(...f), z = f.map(v => v/n), m = Math.hypot(z[0],z[2])
  const x = [-z[2]/m,0,z[0]/m], y = [-z[1]*z[0]/m,m,-z[1]*z[2]/m]
  return {x,y,z}
}

/** 视角换算成焦距，单位是半个画面高。 */
export const lens = fov => 1/Math.tan(fov*Math.PI/360)