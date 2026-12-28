import {el} from './dom.js'
import {svg} from './widgets.js'
import {createScene, leaving} from './scene.js'
import {shots, unpack} from './city.js'
import {tones} from './city-tones.js'
import {cue, flight} from './vista.js'
import {bars, length, pose} from './voyage.js'
import {applySky, background, cameraX, skies, timeOfDay, travel} from './daylight.js'

const body = document.body
const cam = /** @type {HTMLElement} */ (document.querySelector('.cam'))
const stars = /** @type {HTMLElement} */ (document.querySelector('.live'))
const wide = matchMedia('(min-aspect-ratio: 1/1)')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const start = () => body.classList.contains('start')
const menuOpen = () => body.classList.contains('menu-open')
const isHome = () => start() && !menuOpen() && !phase
// 背景露出来、值得动起来的时候：首页，或者从哪一页打开的菜单
const inView = () => start() || menuOpen()
const hint = document.querySelector('.hint')
// 开场：far 是站在崖边远眺，fly 是点过以后镜头在飞，空着就是平常的首页。每次打开网站放一次，直接打开某一课时不放。
const gate = /** @type {HTMLElement} */ (document.querySelector('.gate'))
let phase = ''
let flown = 0
let hurry = false
/** @type {(value?:unknown) => void} */
let landed = () => {}

function readSky() {
  try {
    const name = localStorage.getItem('sky-pick')
    if (Object.hasOwn(skies, name)) return name
  } catch { /* 本次打开仍能选择。 */ }
  return 'auto'
}

let pick = readSky()
let source = ''
let loaded = false
let clock
export const selection = () => pick
export const currentSky = () => pick === 'auto' ? timeOfDay(new Date().getHours()) : pick

export function chooseSky(choice) {
  if (!Object.hasOwn(skies,choice)) return
  pick = choice
  try { localStorage.setItem('sky-pick', pick) } catch { /* 只保存在内存。 */ }
  watch()
}

function nightSky(sky) {
  stars.replaceChildren()
  if (sky !== 'night' || reduced.matches) return
  const points = wide.matches
    ? [[62,6.25],[88.9,21],[83.1,33.7],[31.5,26],[30.4,6.1],[55.1,56.8],[56,16],[40,40]]
    : [[53.2,11.4],[78.1,34.9],[56.3,19.4],[95.4,30.8],[31.8,56],[41.3,4],[42,38],[70,14]]
  points.forEach(([x,y], i) => {
    const star = i < 6 ? svg('svg',{viewBox:'-13 -13 26 26'}) : el('i')
    if (i < 6) {
      star.append(svg('path',{d:'M0-12Q.8-.8 12 0 .8.8 0 12-.8.8-12 0-.8-.8 0-12z', fill:'var(--white)'}),
        svg('circle',{r:2.2,fill:'var(--star)'}))
      star.style.animationDuration = [7,9,6,8,11,10][i] + 's'
    }
    star.style.left = x + '%'
    star.style.top = y + '%'
    star.style.animationDelay = [1,4,2.5,6,3,8,-42,-16][i] + 's'
    stars.append(star)
  })
}

function turn() {
  const sky = currentSky()
  const next = background(sky,wide.matches,innerWidth,devicePixelRatio)
  if (source === next) return
  source = next
  loaded = false
  applySky(body,sky)
  nightSky(sky)
  document.dispatchEvent(new Event('skychange'))
  dress(sky)
  if (phase) return distant(sky)
  const image = new Image()
  image.alt = ''
  image.className = 'bg'
  const ready = () => {
    if (source !== next) return
    loaded = true
    startTimer()
  }
  image.onload = () => {
    if (source !== next) return
    const previous = cam.querySelectorAll('.bg')
    const clear = () => previous.forEach(node => node.remove())
    if (previous.length && !reduced.matches) {
      image.classList.add('enter')
      image.addEventListener('animationend',clear,{once:true})
      image.addEventListener('animationcancel',clear,{once:true})
    } else clear()
    cam.insertBefore(image, stars)
    ready()
  }
  image.onerror = ready
  image.src = next
}

// 远眺的静态图：活的画布出来以前先看见它，取景和画布一样
function distant(sky) {
  const image = new Image()
  image.alt = ''
  image.className = 'far-still'
  image.onload = () => { if (phase && currentSky() === sky) { box.querySelectorAll('.far-still').forEach(node => node.remove()); box.prepend(image) } }
  image.src = './public/bg/distant-' + (wide.matches ? 'desktop-' : 'phone-') + sky + '.webp'
}

function watch() {
  window.clearTimeout(clock)
  turn()
  if (pick !== 'auto') return
  const next = new Date()
  next.setHours(next.getHours()+1,0,0,0)
  clock = window.setTimeout(watch, Math.max(10,next.getTime() - Date.now()))
}

// 定时从字体、背景和提示同时可见时算起，离开标签页后重新算。
let visible = false
let armed = false
let timer
let fade
const observer = new IntersectionObserver(([entry]) => {
  visible = entry.intersectionRatio >= .5
  startTimer()
}, {threshold:.5})

function startTimer() {
  clearTimeout(timer)
  if (!armed || document.hidden || !visible || !loaded || document.fonts.status !== 'loaded') return
  timer = window.setTimeout(() => {
    armed = false
    if (reduced.matches) hideHint()
    else {
      hint.classList.add('out')
      fade = window.setTimeout(hideHint,760)
    }
  },4200)
}

function hideHint() {
  armed = false
  clearTimeout(timer)
  clearTimeout(fade)
  observer.disconnect()
  hint.setAttribute('hidden','')
  hint.classList.remove('out')
}

export function sceneChanged() {
  if (phase && !start()) arrive()
  wake()
  hideHint()
  drag = 0
  if (isHome()) {
    visible = false
    armed = true
    hint.removeAttribute('hidden')
    observer.observe(hint)
    document.fonts.ready.then(startTimer)
  }
  aim(130)
}

const home = document.getElementById('home')
const toTop = /** @type {HTMLElement} */ (document.querySelector('.to-top'))
const smooth = t => t*t*(3-2*t)
const mix = (a,b,t) => a + (b-a)*smooth(Math.min(1,Math.max(0,t)))
let zoom = 1

export function homeTop(fly) {
  // 飞着回去：同一条航线倒着走，快一些
  if (fly && alive() && !phase) { cruise = -1; rush = true; speed = 0; quiet = 1; return }
  cruise = 0
  if (!fly) glide = pace = 0
  home.scrollTo({top:0,behavior:fly && !reduced.matches ? 'smooth' : 'instant'})
}

// 往下滑一下，镜头就自己一直飞到水面，不用一直滑；往上滑就倒着飞回去。点一下画面停住，再点一下接着飞。
let cruise = 0
let rush = false
let speed = 0
let quiet = 0
let seat = 0
let held = false
let since = 0
/** 这一刻镜头该往哪里去（0 到 1）。滑动条和镜头永远对得上，所以随时能接着用手滑。 */
function drive(dt, ready) {
  const range = Math.max(1,home.scrollHeight-home.clientHeight), y = home.scrollTop, moved = y-seat
  if (Math.abs(moved) > 1.5) {
    // 手在滑
    seat = y; quiet = 0; rush = false
    since = Math.sign(moved) === Math.sign(since) ? since+moved : moved
    if (Math.abs(since) > home.clientHeight*.05) { cruise = Math.sign(since); if (speed*cruise < 0) speed = 0 }
  } else quiet += dt
  if (!isHome() || !ready || held || y <= 0 && cruise > 0 && !since) speed = 0
  else if (cruise && quiet > .11) {
    const full = cruise > 0 ? 1 : rush ? -4.6 : -2
    speed += (full-speed)*(1-Math.exp(-dt/.45))
    const next = Math.min(range,Math.max(0,seat+speed*dt/length*range))
    if (next === seat || next <= 0 || next >= range) { cruise = 0; since = 0; speed = 0; rush = false }
    seat = next
    home.scrollTop = next
    // 浏览器会把位置取成整数，记住没取整的那个，慢慢走才不会一卡一卡
    if (Math.abs(home.scrollTop-next) > 1.5) seat = home.scrollTop
  }
  return seat/range
}

/** 首页的静态图怎么跟着滑动。活的画布另有自己的航线，画布在动时静态图停在第一屏的位置。 */
function homeShot() {
  const vh = home.clientHeight || innerHeight, screens = home.scrollTop/vh
  if (alive()) return {p:glide, y:0, screens, zoom:1, across:0}
  const p = Math.min(1, home.scrollTop / Math.max(1,home.scrollHeight - vh))
  return {p, y:mix(0,1,(p-.1)/.85), screens, zoom:1, across:mix(0,1,p/.17)}
}

// 活的首页：图层到齐才显示画布，别的页面用静态图，省电也不分心。
const canvas = /** @type {HTMLCanvasElement} */ (document.querySelector('.scene'))
const box = /** @type {HTMLElement} */ (document.querySelector('.sky'))
const sheet = Object.assign([[.0113,.0059,.4839,.3548],[.5039,.0951,.987,.3574],[.0443,.3581,.4696,.623],[.5117,.4668,.9735,.5892],[.066,.6732,.4457,.7617],[.5273,.6556,.9479,.765],[.0408,.834,.4783,.9661],[.6241,.8223,.8733,.9603]],{ratio:2/3})
let scene
let dressed = ''
let still = false
let running = 0
let clockTime = 0
let glide = 0
let pace = 0
let bank = 0
let heading = 0
let shown = 0
let power = 0
let rest = 0
let drift = 0
let deeper = ''
const picture = name => new Promise((done,fail) => {
  const image = new Image()
  image.onload = () => image.decode().then(() => done(image),() => done(image))
  image.onerror = fail
  image.src = './public/bg/' + name + '.webp'
})

async function dress(sky) {
  if (reduced.matches || !inView() && !scene) return
  const key = (wide.matches ? 'desktop-' : 'phone-') + sky
  if (dressed === key) return
  dressed = key
  still = false
  try {
    scene ??= createScene(canvas,sheet)
    if (!scene) return
    if (phase) {
      const [back,cliff,castle,cloud] = await Promise.all([picture('far-' + key),picture('cliff-' + (wide.matches ? 'desktop' : 'phone')),picture('castle-' + sky),picture('clouds')])
      if (dressed !== key) return
      if (phase) scene.vista.load({name:sky, wide:key.startsWith('desktop'), back, cliff, castle, cloud})
      wake()
    }
    const [pillar,far,clear,castle,cloud] = await Promise.all([picture('pillar-' + sky),picture('layer-' + key),sky === 'dusk' ? picture('layer-' + key + '-clear') : null,picture('castle-' + sky),picture('clouds')])
    if (dressed !== key) return
    scene.load({name:sky, wide:key.startsWith('desktop'), far, clear, castle, cloud, pillar})
    wake()
  } catch { dressed = '' /* 图层没到齐就留着静态图。 */ }
}

// 往下滑才用得到的立体城，第一屏出来以后再取。没到齐之前，画面停在第一屏等它；取不到或浏览器太旧，就退回静态图，照样能滑到底。
function fetchDeep() {
  if (!start() || !scene?.ready() || deeper === dressed) return
  const key = deeper = dressed
  deepen(currentSky()).catch(() => { if (dressed === key) { still = true; wake() } })
}
async function deepen(sky) {
  if (!('DecompressionStream' in window)) throw Error('旧浏览器')
  const kind = wide.matches ? 'desktop' : 'phone', name = dressed
  const [shape,land,open,plate,between,closer,...views] = await Promise.all([scene.shaped() ? null : fetch('./public/bg/castle.bin').then(unpack),fetch('./public/bg/land-' + kind + '.bin').then(r => r.arrayBuffer()),picture('open-' + kind + '-' + sky),...['ground-','between-','closer-'].map(name => picture(name + (kind === 'desktop' ? 'wide-' : '') + sky)),...shots.map(name => picture('view-' + name + '-' + sky))])
  // 镜头正在飞的时候不往显卡里搬大图，免得顿一下
  while (phase === 'fly') await new Promise(done => { landed = done })
  if (dressed === name) scene.deepen(sky,{shape, land, plate, between, closer, open, views, tone:new Float32Array(tones[sky].flat().map(v => v/255))})
}

const alive = () => Boolean(phase ? scene?.vista.ready() : scene?.ready()) && !still && inView() && !document.hidden && !reduced.matches
function wake() {
  if (inView() && dressed === '') void dress(currentSky())
  fetchDeep()
  if (!alive()) { box.classList.remove('alive'); if (still || !scene) home.classList.remove('long'); power = 0; return }
  if (running) return
  if (!start()) glide = pace = 0
  shown = performance.now()
  running = requestAnimationFrame(live)
}
function live(now) {
  running = 0
  if (!alive()) return wake()
  running = requestAnimationFrame(live)
  if (phase) return opening(now)
  if (!frame && !cruise && Math.abs(home.scrollTop-seat) < 1.5 && Math.abs(seat/Math.max(1,home.scrollHeight-home.clientHeight)-glide) < .0004 && Math.abs(pace) < .0004 && now-shown < 30) return
  const dt = Math.min(.1,(now-shown)/1000)
  const part = Math.min(scene.deep() ? 1 : .02,drive(dt,scene.deep()))
  // 镜头像架在沉沉的机臂上：慢慢起步，缓缓停稳，手滑得再快，往下也只比平常快一倍；回到顶部时可以快一些
  for (let left = dt; left > 0; left -= 1/120) {
    const tick = Math.min(left,1/120), gap = part-glide, push = gap*26-pace*10.2, most = gap > 0 ? .20 : 1.2
    pace = Math.max(-.42,Math.min(.120,pace+Math.max(-most,Math.min(most,push))*tick))
    glide = Math.min(1,Math.max(0,glide+pace*tick))
  }
  if (Math.abs(part-glide) < .0002 && Math.abs(pace) < .0004) { glide = part; pace = 0 }
  else if (isHome()) aim(60)
  // 绕着城转的时候，机身往转弯的一侧轻轻倾一点
  const {from, roll} = pose(glide), next = Math.atan2(from[0],from[2]), lean = dt > 0 ? (next-heading)/dt : 0
  heading = next
  bank += (Math.max(-.026,Math.min(.026,lean*.16))-bank)*(1-Math.exp(-dt/.7))
  tilt(bank+roll*Math.min(1,Math.abs(pace)*30))
  // 飞起来以后上下收成宽银幕，和开场一样；停到水面上再放开
  box.style.setProperty('--bars',bars(glide).toFixed(3))
  shown = now
  clockTime += dt
  power = Math.min(1,power+dt/1.4)
  // 停在菜单时城浮得最明显；首页第一屏有标题，浮得轻一些
  rest += ((menuOpen() ? 1 : .25)-rest)*(1-Math.exp(-dt/.9))
  drift += dt*(1+1.6*rest)
  scene.resize(innerWidth,innerHeight,Math.min(devicePixelRatio,Math.sqrt(2.6e6/(innerWidth*innerHeight))))
  const w = cam.offsetWidth*zoom, h = cam.offsetHeight*zoom
  scene.draw({x:across*(innerWidth-w), y:position*(innerHeight-h), w, h, width:innerWidth, height:innerHeight,
    part:glide, time:clockTime, power, rest, drift})
  box.classList.add('alive')
  home.classList.add('long')
}

/** 整张画布歪一点点，同时放大一点点，四角不露边。 */
function tilt(angle) {
  const size = Math.max(innerWidth/innerHeight,innerHeight/innerWidth)
  canvas.style.transform = Math.abs(angle) < .0003 ? '' : 'rotate(' + angle.toFixed(5) + 'rad) scale(' + (1+Math.abs(Math.sin(angle))*size).toFixed(5) + ')'
}

// 开场的每一帧。首页的图没到齐时，镜头停在云最厚的地方等。
function opening(now) {
  if (phase === 'far' && now-shown < 30) return
  const dt = Math.min(.05,(now-shown)/1000)
  shown = now
  clockTime += dt
  power = Math.min(1,power+dt/1.4)
  drift += dt
  if (phase === 'fly') flown = Math.min(flown+dt*(hurry ? 3.2 : 1),scene.ready() ? cue.end : cue.hold)
  scene.resize(innerWidth,innerHeight,Math.min(devicePixelRatio,Math.sqrt(2.6e6/(innerWidth*innerHeight))))
  const w = cam.offsetWidth, h = cam.offsetHeight, shot = flight(flown), {travel} = flight(flown-.03)
  scene.arrive({shot, speed:flown > 0 ? (shot.travel-travel)/.03 : 0, x:across*(innerWidth-w), y:position*(innerHeight-h), w, h, width:innerWidth, height:innerHeight,
    part:0, time:clockTime, power, rest:rest = .25, drift})
  box.classList.add('alive')
  // 首页的字和按钮趁全白的时候先排好，露出来时就不会顿一下
  if (shot.home && body.classList.contains('far')) body.classList.add('near')
  if (flown >= cue.words && body.classList.contains('far')) reveal()
  if (flown >= cue.end) arrive()
}

/** 点了一下：起飞；飞到一半再点，快一点到。 */
function enter() {
  if (phase === 'fly') { hurry = true; return }
  if (phase !== 'far') return
  phase = 'fly'
  body.classList.add('flying')
  // 图还没下完，或者浏览器画不了：等一小会儿，不行就直接换到首页
  window.setTimeout(() => { if (phase && !scene?.vista.ready()) arrive() },1200)
  wake()
}
/** 标题和按钮浮出来。 */
function reveal() {
  const held = gate === document.activeElement
  body.classList.remove('far','flying','near')
  // 按钮先露出来才接得住焦点。画不了开场的设备会直接走到这里
  if (held) document.getElementById('continue').focus({preventScroll:true})
  body.classList.add('landing')
  // 上下两道黑边慢慢退出去，这时点到的已经是首页
  gate.classList.add('done')
  window.setTimeout(() => { gate.hidden = true; body.classList.remove('landing') },1500)
}
function arrive() {
  if (!phase) return
  if (body.classList.contains('far')) reveal()
  phase = ''
  box.querySelectorAll('.far-still').forEach(node => node.remove())
  scene?.vista.drop()
  landed()
  source = ''
  turn()
  sceneChanged()
}

let across = 0
let drag = 0
let position = 0
let frame = 0
let last = 0
let tau = 130

function target() {
  if (reduced.matches) return 0
  if (isHome()) return home.scrollTop > 1 && !alive() ? homeShot().y : .25 * Math.min(1, drag/55)
  const menu = body.classList.contains('menu-open')
  const pane = document.querySelector(menu ? '#menu [data-origin]' : '#page')
  return pane instanceof HTMLElement
    ? travel(pane.scrollTop, pane.scrollHeight-pane.clientHeight, Number(pane.dataset.origin) || 0, menu)
    : .25
}

function shot() {
  let x = cameraX(position, wide.matches)
  if (isHome()) {
    const {p,across,screens} = homeShot()
    const W = cam.offsetWidth*zoom
    const castle = wide.matches ? .755 : .633
    const centred = Math.min(1,Math.max(0,(innerWidth*(wide.matches ? .56 : .5) - castle*W)/Math.min(-1,innerWidth-W)))
    x += (centred-x)*across
    body.style.setProperty('--leave',String(Math.min(1,screens/.2)))
    body.style.setProperty('--lift',(-home.scrollTop).toFixed(1)+'px')
    const words = /** @type {HTMLElement} */ (home.querySelector('.home-first'))
    words.style.opacity = String(1-Math.min(1,Math.max(0,(screens-.14)/.28)))
    words.style.visibility = screens > .44 ? 'hidden' : ''
    toTop.hidden = p < .90
    stars.style.opacity = String(1-leaving(p))
  } else { toTop.hidden = true; stars.style.opacity = '' }
  across = x
  if (cam instanceof HTMLElement) {
    cam.style.transformOrigin = '0 0'
    cam.style.transform = 'translate3d(calc(' + x.toFixed(4) + ' * (100cqw - ' + (zoom*100).toFixed(3) +
      '%)), calc(' + position.toFixed(4) + ' * (100cqh - ' + (zoom*100).toFixed(3) + '%)), 0) scale(' + zoom.toFixed(5) + ')'
  }
}

function step(now) {
  frame = 0
  const dt = Math.min(50,Math.max(1,now-last))
  last = now
  const goal = target()
  position = reduced.matches ? 0 : position + (goal-position) * (1-Math.exp(-dt/tau))
  if (Math.abs(position-goal) < .0005) position = goal
  const wanted = isHome() ? homeShot().zoom : 1
  zoom += (wanted-zoom) * (1-Math.exp(-dt/tau))
  if (Math.abs(zoom-wanted) < .0005) zoom = wanted
  shot()
  if (position !== goal || zoom !== wanted) frame = requestAnimationFrame(step)
}

export function aim(speed = 45) {
  if (reduced.matches) {
    if (frame) cancelAnimationFrame(frame)
    position = frame = 0
    shot()
    return
  }
  tau = speed
  if (frame) return
  last = performance.now()
  frame = requestAnimationFrame(step)
}

export function startSky(openMenu) {
  // 自动检查用 ?test= 打开，直接从首页开始
  if (['','#0'].includes(location.hash) && !reduced.matches && !location.search.includes('test=')) {
    phase = 'far'
    body.classList.add('far')
    gate.hidden = false
    gate.addEventListener('click',enter)
    gate.addEventListener('wheel',enter,{passive:true})
    gate.addEventListener('touchmove',enter,{passive:true,once:true})
  }
  watch()
  shot()
  window.addEventListener('resize',() => { turn(); aim() })
  window.addEventListener('storage',event => {
    if (event.key === 'sky-pick') { pick = readSky(); watch() }
  })
  document.fonts.addEventListener('loadingdone',startTimer)
  document.addEventListener('visibilitychange',() => { watch(); startTimer(); wake() })
  reduced.addEventListener('change',() => { if (reduced.matches) arrive(); home.classList.toggle('long',!reduced.matches && Boolean(scene?.ready())); nightSky(currentSky()); aim(); wake() })
  document.addEventListener('scroll',() => aim(),{passive:true,capture:true})
  // 手机切到后台久了，系统会收走画布：先换回静态图，还回来再重新画
  canvas.addEventListener('webglcontextlost',event => { event.preventDefault(); scene = undefined; dressed = 'lost'; deeper = ''; arrive(); wake() })
  canvas.addEventListener('webglcontextrestored',() => { dressed = ''; wake() })
  toTop.addEventListener('click',() => homeTop(true))
  // 手指按住时镜头等着；只点一下没有滑，就在停和走之间换
  let tap
  const press = event => { if (isHome() && home.scrollTop > 1 && !event.target.closest('button,a')) { held = event.pointerType !== 'mouse'; tap = {y:event.clientY, at:home.scrollTop, on:cruise || Math.sign(since) || 1, going:Boolean(cruise)} } else tap = undefined }
  const lift = event => { held = false; quiet = 0; if (tap && event.type === 'pointerup' && Math.abs(event.clientY-tap.y) < 8 && Math.abs(home.scrollTop-tap.at) < 40) cruise = tap.going ? 0 : tap.on; tap = undefined }
  home.addEventListener('pointerdown',press)
  window.addEventListener('pointerup',lift)
  window.addEventListener('pointercancel',event => { held = event.pointerType === 'touch' && held; tap = undefined })
  window.addEventListener('touchend',() => { held = false })
  window.addEventListener('keydown',event => { if (event.key === 'Escape' && isHome()) cruise = 0 })
  let finger
  home.addEventListener('touchstart',event => { finger = home.scrollTop <= 0 ? event.touches[0].clientY : null },{passive:true})
  home.addEventListener('touchmove',event => {
    if (finger != null && event.touches[0].clientY > finger) event.preventDefault()
    else finger = null
  },{passive:false})
  let start
  let pointer
  body.addEventListener('pointerdown',event => {
    if (!isHome() || home.scrollTop > 0 || !event.isPrimary || event.button !== 0) return
    start = event.clientY
    pointer = event.pointerId
  })
  body.addEventListener('pointermove',event => {
    if (pointer !== event.pointerId || !isHome()) return
    drag = Math.max(0,event.clientY-start)
    if (drag > 4) hideHint()
    if (drag > 55) {
      pointer = null
      openMenu()
    }
    aim()
  })
  function finish() { pointer = null; drag = 0; aim(130) }
  window.addEventListener('pointerup',finish)
  window.addEventListener('pointercancel',finish)
  window.addEventListener('blur',finish)
}
