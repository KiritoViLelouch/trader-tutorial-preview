import {reply,trail,pair} from './response-scenes.js'

/** @type {import('./response-scenes.js').ChapterReplies} */
export const forkReplies = {
  1:{
    'A 股这边':reply(trail('第一天按各自的起价比',['A 股跌 10%','美股跌 25%','美股跌得深'],0),
      '这次 A 股跌得少。','从 20 元到 18 元是跌 10%，小于这只美股的 25%。'),
    '美股这边':reply(pair('第一天的模拟结果',{'A 股 · 元':'20 → 18','美股 · 美元':'20 → 15'},1),
      '这只美股跌得更深。','按各自的起价算，美股跌了 25%，A 股跌了 10%。'),
    '一样多':reply(pair('两家公司传出同样的坏消息',{'A 股这边':'跌 10%','美股这边':'跌 25%'}),
      '这一天的跌幅不同。','消息相同也可能遇到不同的报价，不能把两条路当成一条。')
  }
}
