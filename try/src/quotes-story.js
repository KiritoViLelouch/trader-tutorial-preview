import {el} from './dom.js'
import {choice,amount} from './tasks.js'
import {money,whole} from './numbers.js'
import {caption,differenceText} from './quotes-math.js'

const percent=n=>money(n,0,true)+'%'
const change=n=>!n?'和昨收一样':(n>0?'涨 ':'跌 ')+money(Math.abs(n),0)+'%'
const price=n=>money(n)+' 元'

/** 选错图注时才把两张成交记录并排摊开，参照和回执保持原样。 */
function records(before,after) {
  const strip=el('div','bench-actions quotes-story-records')
  for (const [i,row] of [before,after].entries()) {
    const item=el('div')
    item.append(el('strong','',i?'回执后':'回执前'),el('p','',price(row.price)),el('p','',whole(row.volume)+' 股'))
    strip.append(item)
  }
  return strip
}

/** @type {import('./story-end.js').StoryModel} */
export const quotesStory={
  title:'给同一张图配一句话',
  variants:['甲 · 晴禾','乙 · 青松'],
  steps:3,
  frame(index,path) {
    const row=caption(index,path)
    const {start,reference,relative,traded,quote,price:latest,volume,rate,gap}=row
    const log=[]
    const header=start.name+'昨收 '+price(start.prev)+'，最新 '+price(start.price)+'。累计成交 1,000 股。'
    const book='买一 '+price(start.first)+'、买二 '+price(start.second)+'，各一张 200 股的买单。'
    const same='先取同一刻的涨跌幅，再算差额。'
    if (!path.length) return {log,story:header+'此时指数'+change(start.index)+'，另一家'+change(start.other)+'。'+book,
      prompt:'你要和谁比？',choices:['指数','另一家']}
    const before=caption(index,path.slice(0,1))
    const initial=start.name+'从昨收到现在是 '+percent(before.rate)+'。和'+reference+'的 '+percent(relative)+' 比，'+differenceText(before.gap)+'。'
    log.push(initial)
    if (path.length===1) return {log,story:initial+book+'只发生一件事，参照不变。',
      prompt:'收到哪一张回执？',choices:['买一撤回 200 股','买一成交 200 股']}
    const ticket=(traded?'成交':'撤回')+' 200 股，原买二顶上来，现在买一 '+price(quote)+'。'
    const update='最新 '+price(latest)+'，累计 '+whole(volume)+' 股。'
    log.push(ticket+update)
    const wording=['最新成交变了','只看见报价变了，成交没变']
    if (path.length===2) return {log,story:ticket+update+'刚才最新 '+price(start.price)+'，累计 1,000 股。比较对象仍是'+reference+'。',
      prompt:'要在图旁写哪句？',choices:wording,
      gate:{correct:traded?0:1,message:'对照两张记录，查最新价和累计成交。买一换行不能代替成交记录。',
        help:{id:'A6',part:3,label:'回看两张回执'}},
      figure:show=>show?records(before,row):el('span')}
    log.push(wording[path[2]])
    const note='跟'+reference+'比，'+start.name+'今天'+differenceText(gap)+'。买一换了位置，累计成交'+(traded?'多了 200 股。':'没变。')
    const hint='用个股涨跌幅减参照涨跌幅，少了填负数，一样填 0。填整数。'
    return {log,story:update+start.name+'为 '+percent(rate)+'，'+reference+'为 '+percent(relative)+'。'+wording[path[2]]+'。',
      prompt:'把比较时刻和变化写清楚。',choices:[],checks:[
        choice('用哪两个时刻作比较？',['都取回执后同一刻','个股取回执前，参照取回执后'],0,same),
        amount(start.name+'减'+reference+'，相差多少？','个百分点',gap,hint,percent(rate)+' 减 '+percent(relative)+'，'+differenceText(gap)+'。'),
        choice('成交记录变了吗？',['没变','多了 200 股成交'],traded?1:0,update)
      ],findings:[note],passedText:'这句话分清了比较对象、时刻和成交变化。',
      help:[{id:'A6',part:1,label:'回看对齐时刻'},{id:'A6',part:1,label:'回看百分点'},{id:'A6',part:3,label:'回看成交记录'}]}
  }
}
