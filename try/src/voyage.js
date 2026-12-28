// 首页往下滑的航线。城立在原点不动，镜头绕着它走：方位角、离轴心多远、多高、看向轴上哪个高度、上下视角。
// 长度的单位是城的长臂；第一站就是首页那张正面图的镜头。
const way = [
  [0,     0,     2.400,  0,    0,    52.95],
  [.045, -1.2,   2.380,  .16,  .02,  54],
  [.150, -8.54,  2.129,  1.05, .18,  64],
  [.215, -8.4,   2.100,  1.035,.187, 64],
  [.420, -7.6,   1.530,  .62,  .34,  66],
  [.545, -9.4,   1.378,  .16,  .24,  70],
  [.665, -14.2,  1.485, -.26,  .20,  73],
  [.750, -15.95, 1.502, -.50,  .22,  74],
  [.830, -11.0,  1.420, -.76, -.02,  74],
  [.930,  2.6,   1.150, -1.32,-.71,  74],
  [1,     6.52,  1.057, -1.50,-.86,  74]
]
// 单调的切线：镜头不会冲过头再退回来
const slopes = way.map((k,i) => k.map((v,c) => {
  if (!c || !i || i === way.length-1) return 0
  const a = (v-way[i-1][c])/(k[0]-way[i-1][0]), b = (way[i+1][c]-v)/(way[i+1][0]-k[0])
  return a*b > 0 ? 2*a*b/(a+b) : 0
}))

/** 滑到 part（0 到 1）时镜头在哪里。 */
export function pose(part) {
  let i = 1
  while (i < way.length-1 && way[i][0] < part) i++
  const a = way[i-1], b = way[i], h = b[0]-a[0], s = Math.min(1,Math.max(0,(part-a[0])/h))
  const at = c => a[c]*(2*s**3-3*s*s+1)+slopes[i-1][c]*h*(s**3-2*s*s+s)+b[c]*(3*s*s-2*s**3)+slopes[i][c]*h*(s**3-s*s)
  const turn = at(1)*Math.PI/180, away = at(2)
  return {from:[Math.sin(turn)*away,at(3),Math.cos(turn)*away], to:[0,at(4),0], fov:at(5)}
}

// 滑动的快慢：画面动得多的地方多给一些滑动距离，升空不再一闪而过，停着看的地方也不拖
const tempo = [0,.0265,.0434,.0559,.0663,.0751,.0832,.0911,.0992,.1083,.1198,.1387,.2126,.2842,.3272,.3655,.4051,.4481,.4856,.5178,.5498,.582,.6158,.6566,.7034,.7456,.7879,.8268,.8566,.8818,.9077,.9401,.9749,1]
const steep = tempo.map((v,i) => { const a = v-(tempo[i-1] ?? v), b = (tempo[i+1] ?? v)-v; return a && b ? 2*a*b/(a+b) : a+b })
/** 手指滑到 scroll（0 到 1）时，走到航线的哪里。 */
export function along(scroll) {
  const x = Math.min(1,Math.max(0,scroll))*(tempo.length-1), i = Math.min(tempo.length-2,Math.floor(x)), s = x-i
  return tempo[i]*(2*s**3-3*s*s+1)+steep[i]*(s**3-2*s*s+s)+tempo[i+1]*(3*s*s-2*s**3)+steep[i+1]*(s**3-s*s)
}

/** 镜头的三个方向：右、上、前。 */
export function axes({from,to}) {
  const f = to.map((v,i) => v-from[i]), n = Math.hypot(...f), z = f.map(v => v/n), m = Math.hypot(z[0],z[2])
  const x = [-z[2]/m,0,z[0]/m], y = [-z[1]*z[0]/m,m,-z[1]*z[2]/m]
  return {x,y,z}
}

/** 视角换算成焦距，单位是半个画面高。 */
export const lens = fov => 1/Math.tan(fov*Math.PI/360)