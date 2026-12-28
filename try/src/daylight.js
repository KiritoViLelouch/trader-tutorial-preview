export const skies = {auto:'跟着时间', day:'白天', dusk:'黄昏', night:'晚上'}

// 颜色映射与图片下载分开，比较同一页面的三种天色时不必重复下载。
export function applySky(body,sky) {
  for (const name of ['day','dusk','night']) body.classList.toggle(name, name === sky)
  body.classList.toggle('dark',sky === 'night')
}

export function timeOfDay(hour) {
  if (hour >= 6 && hour < 17) return 'day'
  if (hour >= 17 && hour < 20) return 'dusk'
  return 'night'
}

export function background(sky, wide, width, density) {
  const large = wide && width >= 1280 && density >= 1.5 && width * density >= 2560
  return './public/bg/' + (wide ? 'desktop-' : 'phone-') + sky + (large ? '-4k' : '') + '.webp'
}

const clamp = n => Math.min(1, Math.max(0, n))

// 打开菜单的镜头停在全程的四分之一。以上次选中行为原点，可以向两头翻。
export function travel(y, end, origin = 0, menu = false) {
  if (!menu) return end > 1 ? (y >= end - 1 ? 1 : clamp(y / end)) : 0
  if (y <= origin) return origin ? clamp(.25 * y / origin) : .25
  return end - origin > 1 ? clamp(.25 + .75 * (y - origin) / (end - origin)) : .25
}

export function cameraX(position, wide) {
  const t = clamp(position / .5)
  return wide ? .7 : .9 + .026 * t * t * (3 - 2 * t)
}
