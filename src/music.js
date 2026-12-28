import {el} from './dom.js'

// 背景音乐。浏览器要等人碰过页面才准出声，所以打开后第一次点哪里都行，点过就轻轻响起来。
export const songs = {legend:'古老传说',fantasy:'幻想管弦乐'}
export const levels = {low:'小声',mid:'适中',high:'大声'}
const volume = {low:.16,mid:.32,high:.6}
const key = 'sound-pick'
const body = document.body
const buttons = document.querySelectorAll('.sound')

/** 首页和菜单按选好的音量放，读课时放轻，免得分心。自带的两首调得轻，成品唱片通常响得多，也压低一点。
 * @param {{on:boolean,level:string,song:string}} choice @param {boolean} reading */
export const loudness = (choice,reading) => choice.on ? volume[choice.level]*(reading ? .55 : 1)*(choice.song === 'own' ? .6 : 1) : 0

function read() {
  const choice = {on:true,level:'mid',song:'legend'}
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}')
    if (typeof saved.on === 'boolean') choice.on = saved.on
    if (Object.hasOwn(levels,saved.level)) choice.level = saved.level
    if (saved.song === 'own' || Object.hasOwn(songs,saved.song)) choice.song = saved.song
  } catch { /* 读不到就用默认，本次仍能开关。 */ }
  return choice
}

let pick = read()
let own = null
let note = ''
let playing = false
let armed = false
let player = null
let playerSong = ''
let resting = 0

export const music = () => ({...pick,playing,note,own:own?.name ?? ''})
const reading = () => !body.classList.contains('start') && !body.classList.contains('menu-open')

// 自己的音乐只放在这台设备的浏览器里，不上传。
function shelf(mode,action) {
  return new Promise((done,fail) => {
    const open = indexedDB.open('own-music',1)
    open.onupgradeneeded = () => open.result.createObjectStore('songs')
    open.onerror = () => fail(open.error)
    open.onsuccess = () => {
      const deal = open.result.transaction('songs',mode)
      const request = action(deal.objectStore('songs'))
      deal.oncomplete = () => { open.result.close(); done(request.result) }
      deal.onerror = deal.onabort = () => { open.result.close(); fail(deal.error) }
    }
  })
}

function keep(name,blob) {
  if (own) URL.revokeObjectURL(own.url)
  own = {name,url:URL.createObjectURL(blob)}
}

async function recall() {
  try {
    const saved = await shelf('readonly',songs => songs.get('mine'))
    if (saved?.blob && !own) keep(saved.name,saved.blob)
  } catch { /* 无痕窗口可能不让存。 */ }
  if (pick.song === 'own' && !own) pick.song = 'legend'
  show()
}

function make() {
  const audio = new Audio()
  audio.loop = true
  audio.addEventListener('playing',() => { playing = true; show() })
  audio.addEventListener('pause',() => { playing = false; show() })
  audio.addEventListener('error',() => { playing = false; show() })
  // iPhone 不让网页改播放器的音量，经过这一级才能渐强、渐弱。
  const context = 'AudioContext' in window ? new AudioContext() : null
  const gain = context?.createGain()
  if (gain) {
    gain.gain.value = 0
    context.createMediaElementSource(audio).connect(gain)
    gain.connect(context.destination)
  } else audio.volume = 0
  function fade(to,seconds) {
    if (!gain) { audio.volume = to; return }
    const now = context.currentTime
    gain.gain.cancelScheduledValues(now)
    gain.gain.setValueAtTime(gain.gain.value,now)
    gain.gain.linearRampToValueAtTime(to,now+seconds)
  }
  return {audio,fade,resume:() => context?.resume()}
}

function play() {
  if (!pick.on || document.hidden || pick.song === 'own' && !own) return
  // 浏览器还不准出声时先不下载，等真的碰过页面。
  if (navigator.userActivation?.hasBeenActive === false) return arm()
  clearTimeout(resting)
  player ??= make()
  const {audio,fade,resume} = player
  const song = pick.song === 'own' ? own.url : './public/sound/' + pick.song + '.mp3'
  const quiet = audio.paused || playerSong !== song
  if (playerSong !== song) {
    playerSong = song
    fade(0,0)
    audio.src = song
  }
  void resume()
  audio.play().then(() => {
    disarm()
    fade(loudness(pick,reading()),quiet ? 1.8 : .35)
  }).catch(error => {
    // 换歌时上一首会被打断，不用管；没有得到准许就等下一次点击。
    if (error.name === 'NotAllowedError') arm()
    else if (error.name !== 'AbortError') playerSong = ''
  })
}

function rest(seconds) {
  clearTimeout(resting)
  if (!player) return
  player.fade(0,seconds)
  if (seconds) resting = window.setTimeout(() => player.audio.pause(),seconds*1000+60)
  else player.audio.pause()
}

function firstTouch(event) {
  if (event.target instanceof Element && event.target.closest('.sound')) return
  play()
}
function arm() {
  if (armed) return
  armed = true
  for (const kind of ['pointerup','click','keydown']) document.addEventListener(kind,firstTouch,true)
}
function disarm() {
  armed = false
  for (const kind of ['pointerup','click','keydown']) document.removeEventListener(kind,firstTouch,true)
}

function show() {
  for (const control of buttons) {
    control.setAttribute('aria-pressed',String(pick.on))
    control.setAttribute('title',pick.on ? '关掉背景音乐' : '打开背景音乐')
    control.classList.toggle('playing',pick.on && playing)
  }
}

/** @param {Partial<{on:boolean,level:string,song:string}>} change */
export function setMusic(change) {
  pick = {...pick,...change}
  note = ''
  try { localStorage.setItem(key,JSON.stringify(pick)) } catch { /* 只在这次打开有效。 */ }
  if (pick.on) play()
  else rest(.4)
  show()
  document.dispatchEvent(new Event('musicchange'))
}

// 先试着读一下，放不了的文件当场说，不留下一个不出声的选项。
function readable(blob) {
  return new Promise(done => {
    const trial = new Audio()
    const url = URL.createObjectURL(blob)
    const finish = result => { clearTimeout(limit); URL.revokeObjectURL(url); done(result) }
    const limit = window.setTimeout(() => finish(true),4000)
    trial.onloadedmetadata = () => finish(true)
    trial.onerror = () => finish(false)
    trial.preload = 'metadata'
    trial.src = url
  })
}

/** 从这台设备里挑一首。 */
export function chooseFile() {
  const input = el('input')
  input.type = 'file'
  input.accept = 'audio/*,.mp3,.m4a,.aac,.flac,.ogg,.wav'
  input.hidden = true
  input.onchange = async () => {
    const file = input.files[0]
    input.remove()
    if (!file) return
    if (!await readable(file)) {
      note = '这个文件放不出来，换一个试试'
      document.dispatchEvent(new Event('musicchange'))
      return
    }
    const name = file.name.replace(/\.[^.]+$/,'')
    keep(name,file)
    setMusic({song:'own',on:true})
    try { await shelf('readwrite',songs => songs.put({name,blob:file},'mine')) } catch {
      note = '浏览器没让保存，关掉网页后要重新选'
      document.dispatchEvent(new Event('musicchange'))
    }
  }
  document.getElementById('menu').append(input)
  input.click()
}

export function startMusic() {
  for (const control of buttons) {
    control.addEventListener('click',() => {
      // 还没响起来时点喇叭，是想听，不是想关。
      if (pick.on && !playing) play()
      else setMusic({on:!pick.on})
    })
  }
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) rest(0)
    else if (player && !armed) play()
  })
  new MutationObserver(() => { if (playing && pick.on) player.fade(loudness(pick,reading()),.9) })
    .observe(body,{attributes:true,attributeFilter:['class']})
  window.addEventListener('storage',event => {
    if (event.key !== key) return
    pick = read()
    if (!pick.on) rest(0)
    show()
  })
  arm()
  show()
  void recall()
}
