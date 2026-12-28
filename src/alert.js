// 答错时六边形从手指点的地方铺开，散掉以后留下一块牌子写原因。
// 全程不接点按，读者随时可以继续读、继续点。
const half = 86
const side = 62
const rise = 42
const life = 1500
/** @type {{x:number,y:number}|null} */
let touch = null
let timer = 0

if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown',event=>{ touch = {x:event.clientX,y:event.clientY} },{capture:true,passive:true})
  // 用键盘作答时没有手指的位置，从选中的控件铺开。
  document.addEventListener('keydown',()=>{ touch = null },{capture:true,passive:true})
}

function start() {
  if (touch) return touch
  const box = document.activeElement?.getBoundingClientRect()
  return box?.width ? {x:box.left+box.width/2,y:box.top+box.height/2} : {x:innerWidth/2,y:innerHeight/2}
}

const outline = (w,s,h) => `M${-w} 0L${-s} ${-h}H${s}L${w} 0L${s} ${h}H${-s}z`

/** 蜂窝纹只画在左右两个尖角里，中间留给字。 */
function comb(sign) {
  const r = 7
  const w = r*Math.sqrt(3)
  let path = ''
  for (const [x,y] of [[74,0],[62,0],[68,-10.5],[68,10.5],[62,-21],[62,21],[56,-31.5],[56,31.5]]) {
    path += `M${sign*x} ${y-r}l${w/2} ${r/2}v${r}l${-w/2} ${r/2}l${-w/2} ${-r/2}v${-r}z`
  }
  return path
}

/** 离得远的地方空出几块，不把整屏糊死。同一格每次都一样，不会闪。 */
const gap = (c,r,far) => far>.42 && Math.abs(Math.sin(c*12.9898+r*78.233)*43758.5453)%1 < (far-.3)*.62

/** 改对了就马上收掉，不让上一次的红色盖住这一次的答对。 */
export function hush() {
  document.querySelector('.alarm')?.remove()
  clearTimeout(timer)
}

/** 一块警告先画成图片，铺开时只搬图片，慢的手机也跟得上。 */
function tile(word,size,scale,ink) {
  const pad = 2
  const face = document.createElement('canvas')
  face.width = Math.ceil((half+pad)*2*scale)
  face.height = Math.ceil((rise+pad)*2*scale)
  const pen = face.getContext('2d')
  if (!pen) return face
  pen.scale(scale,scale)
  pen.translate(half+pad,rise+pad)
  pen.fillStyle = ink('--alarm')
  pen.strokeStyle = ink('--alarm-line')
  pen.lineWidth = 1.6
  const edge = new Path2D(outline(half,side,rise))
  pen.fill(edge)
  pen.stroke(edge)
  pen.lineWidth = 1
  pen.globalAlpha = .42
  pen.stroke(new Path2D(outline(half-7,side-5,rise-6)+comb(1)+comb(-1)))
  pen.globalAlpha = 1
  pen.fillStyle = ink('--alarm-ink')
  pen.font = size+"px 'UI', 'CN', sans-serif"
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  pen.fillText(word,0,1)
  return face
}

const ease = x => 1-(1-x)**3
/** 弹出、停住、散掉。返回透明度和大小。 */
function pose(p) {
  if (p<=0 || p>=1) return [0,1]
  if (p<.14) return [ease(p/.14),.55+.5*ease(p/.14)]
  if (p<.22) return [1,1.05-.05*ease((p-.14)/.08)]
  if (p<.66) return [1,1]
  const out = ease((p-.66)/.34)
  return [1-out,1-.1*out]
}

export function warn() {
  hush()
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const from = start()
  const size = innerWidth<700 ? 1 : 1.45
  const dots = Math.min(devicePixelRatio || 1,2)
  const sheet = document.createElement('canvas')
  sheet.className = 'alarm'
  sheet.setAttribute('aria-hidden','true')
  sheet.width = Math.round(innerWidth*dots)
  sheet.height = Math.round(innerHeight*dots)
  const pen = sheet.getContext('2d')
  if (!pen) return
  const colors = getComputedStyle(document.body)
  const ink = name => colors.getPropertyValue(name).trim()
  const faces = [tile('WARNING',29,size*dots,ink),tile('回答错误',21,size*dots,ink)]
  const stepX = (half+side)*size
  const stepY = rise*2*size
  const reach = Math.hypot(Math.max(from.x,innerWidth-from.x),Math.max(from.y,innerHeight-from.y))
  // 手指点到的那块写 WARNING，其余按行交替。露不进屏幕的不算。
  /** @type {{x:number,y:number,late:number,face:HTMLCanvasElement}[]} */
  const tiles = []
  const inside = (at,room,edge) => at>-edge && at<room+edge
  for (let c=-Math.ceil(from.x/stepX)-1;c<=Math.ceil((innerWidth-from.x)/stepX)+1;c++) {
    for (let r=-Math.ceil(from.y/stepY)-1;r<=Math.ceil((innerHeight-from.y)/stepY)+1;r++) {
      const x = from.x+c*stepX
      const y = from.y+(r+(c&1)/2)*stepY
      const far = Math.hypot(x-from.x,y-from.y)/reach
      if (gap(c,r,far) || !inside(x,innerWidth,half*size) || !inside(y,innerHeight,rise*size)) continue
      tiles.push({x:x*dots,y:y*dots,late:far*260,face:faces[r&1]})
    }
  }
  document.body.append(sheet)
  let began = 0
  const frame = now => {
    if (!sheet.isConnected) return
    began ||= now
    pen.clearRect(0,0,sheet.width,sheet.height)
    for (const {x,y,late,face} of tiles) {
      const [seen,scale] = pose((now-began-late)/1050)
      if (!seen) continue
      pen.globalAlpha = seen
      pen.drawImage(face,x-face.width*scale/2,y-face.height*scale/2,face.width*scale,face.height*scale)
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  timer = window.setTimeout(()=>sheet.remove(),life)
}

/** 批改的话放进六边形牌子。红牌是错，蓝牌是对，null 是还不能判。
 * @param {HTMLElement} node @param {boolean|null} ok */
export function plate(node,ok) {
  node.classList.toggle('hexa',ok!==null)
  node.classList.toggle('hexa-no',ok===false)
  node.classList.toggle('hexa-yes',ok===true)
}

/** 刚交的答案才铺屏，回看旧答案只留牌子。
 * @param {HTMLElement} node @param {boolean|null} ok @param {boolean} [fresh] */
export function verdict(node,ok,fresh=true) {
  plate(node,ok)
  if (!fresh) return
  if (ok===false) warn()
  else hush()
}

/** 选项和填空框自己也变色，一眼看出错在哪一格。
 * @param {HTMLElement} field @param {boolean|null} ok */
export function tint(field,ok) {
  if (ok===null) delete field.dataset.verdict
  else field.dataset.verdict = ok ? 'yes' : 'no'
}
