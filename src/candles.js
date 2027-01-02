export const tickets = {甲:[10,13,8,12],乙:[10,8,13,12],无成交:[]}

/** @satisfies {Record<string,import('./candle-math.js').Candle>} */
export const samples = {
  original:{open:12,high:15,low:7,close:9},
  swapped:{open:9,high:15,low:7,close:12},
  atHigh:{open:9,high:15,low:7,close:15},
  flat:{open:9,high:15,low:7,close:9}
}

/** @satisfies {Record<string,import('./candle-math.js').Candle>} */
export const today = {
  rising:{open:9,high:11,low:8,close:10},
  falling:{open:11,high:12,low:9,close:10}
}
