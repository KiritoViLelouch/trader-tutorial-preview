import {el} from './dom.js'
import {svg} from './widgets.js'
import {createScene, flight} from './scene.js'
import {applySky, background, cameraX, skies, timeOfDay, travel} from './daylight.js'

const body = document.body
const cam = document.querySelector('.cam')
const stars = document.querySelector('.live')
const wide = matchMedia('(min-aspect-ratio: 1/1)')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const start = () => body.classList.contains('start')
const isHome = () => body.classList.contains('start') && !body.classList.contains('menu-open')
const hint = document.querySelector('.hint')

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
const toTop = document.querySelector('.to-top')
const smooth = t => t*t*(3-2*t)
const mix = (a,b,t) => a + (b-a)*smooth(Math.min(1,Math.max(0,t)))
let zoom = 1

/** 首页背后的天空：城由 scene.js 的航线带着走，天空只慢慢往下，落到水面时才追上来。数字都是占画面的比例。 */
function homeShot() {
  const vh = home.clientHeight || innerHeight, screens = home.scrollTop/vh
  const p = alive() ? glide : Math.min(1, home.scrollTop / Math.max(1,home.scrollHeight - vh))
  const base = cam.offsetHeight / innerHeight
  const cap = wide.matches ? 9 : 2.62*innerWidth/innerHeight
  const near = Math.max(base, Math.min(1.42, cap)), end = Math.max(base, Math.min(wide.matches ? 1.24 : 1.3, cap))
  const view = p < .5 ? mix(base,near,p/.17) : mix(near,end,(p-.78)/.2)
  const y = p < .76 ? mix(0,.40,(p-.12)/.64) : mix(.40,1,(p-.76)/.21)
  return {p, y, screens, zoom:view/base, across:mix(0,1,p/.17)}
}

// 活的首页：图层到齐才显示画布，别的页面用静态图，省电也不分心。
const canvas = document.querySelector('.scene')
const box = document.querySelector('.sky')
const sheet = Object.assign([[.0113,.0059,.4839,.3548],[.5039,.0951,.987,.3574],[.0443,.3581,.4696,.623],[.5117,.4668,.9735,.5892],[.066,.6732,.4457,.7617],[.5273,.6556,.9479,.765],[.0408,.834,.4783,.9661],[.6241,.8223,.8733,.9603]],{ratio:2/3})
let scene
let dressed = ''
let running = 0
let clockTime = 0
let glide = 0
let shown = 0
let power = 0
const picture = name => new Promise((done,fail) => {
  const image = new Image()
  image.onload = () => image.decode().then(() => done(image),() => done(image))
  image.onerror = fail
  image.src = './public/bg/' + name + '.webp'
})

async function dress(sky) {
  if (reduced.matches || !start() && !scene) return
  const key = (wide.matches ? 'desktop-' : 'phone-') + sky
  if (dressed === key) return
  dressed = key
  try {
    scene ??= createScene(canvas,sheet)
    if (!scene) return
    const [pillar,depth,far,clear,castle,cloud] = await Promise.all([picture('pillar-' + sky),picture('castle-depth'),picture('layer-' + key),sky === 'dusk' ? picture('layer-' + key + '-clear') : null,picture('castle-' + sky),picture('clouds')])
    if (dressed !== key) return
    scene.load({name:sky, wide:key.startsWith('desktop'), far, clear, castle, cloud, pillar, depth})
    wake()
    picture('detail-' + sky).then(image => scene.refine(sky,image),() => {})
  } catch { dressed = '' /* 图层没到齐就留着静态图。 */ }
}

const alive = () => Boolean(scene?.ready()) && start() && !document.hidden && !reduced.matches
function wake() {
  if (start() && dressed === '') void dress(currentSky())
  if (!alive()) { box.classList.remove('alive'); power = 0; return }
  if (running) return
  shown = performance.now()
  running = requestAnimationFrame(live)
}
function live(now) {
  running = 0
  if (!alive()) return wake()
  running = requestAnimationFrame(live)
  const part = home.scrollTop/Math.max(1,home.scrollHeight-home.clientHeight)
  if (!frame && Math.abs(part-glide) < .0004 && now-shown < 30) return
  const dt = Math.min(.1,(now-shown)/1000)
  // 镜头跟着手指走，但往下最快也只是缓缓地降；回到顶部时可以快一些
  const gap = part-glide, fastest = gap > 0 ? .115 : .55
  glide += Math.sign(gap)*Math.min(Math.abs(gap)*(1-Math.exp(-dt/.16)),fastest*dt)
  if (isHome() && Math.abs(gap) > .0002) aim(60)
  shown = now
  clockTime += dt
  power = Math.min(1,power+dt/1.4)
  scene.resize(innerWidth,innerHeight,Math.min(devicePixelRatio,Math.sqrt(3.2e6/(innerWidth*innerHeight))))
  const w = cam.offsetWidth*zoom, h = cam.offsetHeight*zoom
  scene.draw({x:across*(innerWidth-w), y:position*(innerHeight-h), w, h, width:innerWidth, height:innerHeight,
    part:glide, time:clockTime, power})
  box.classList.add('alive')
  home.classList.add('long')
}

let across = 0
let drag = 0
let position = 0
let frame = 0
let last = 0
let tau = 130

function target() {
  if (reduced.matches) return 0
  if (isHome()) return home.scrollTop > 1 || alive() && glide > .001 ? homeShot().y : .25 * Math.min(1, drag/55)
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
    body.style.setProperty('--leave',String(Math.min(1,screens/.5)))
    const words = home.querySelector('.home-first')
    words.style.opacity = String(1-Math.min(1,Math.max(0,(screens-.22)/.36)))
    words.style.visibility = screens > .6 ? 'hidden' : ''
    toTop.hidden = p < .60
    stars.style.opacity = String(1-flight(p).near)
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
  watch()
  shot()
  window.addEventListener('resize',() => { turn(); aim() })
  window.addEventListener('storage',event => {
    if (event.key === 'sky-pick') { pick = readSky(); watch() }
  })
  document.fonts.addEventListener('loadingdone',startTimer)
  document.addEventListener('visibilitychange',() => { watch(); startTimer(); wake() })
  reduced.addEventListener('change',() => { home.classList.toggle('long',!reduced.matches && Boolean(scene?.ready())); nightSky(currentSky()); aim(); wake() })
  document.addEventListener('scroll',() => aim(),{passive:true,capture:true})
  toTop.addEventListener('click',() => home.scrollTo({top:0,behavior:reduced.matches ? 'auto' : 'smooth'}))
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
