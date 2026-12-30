import {amount,choice} from './tasks.js'
import {money,whole} from './numbers.js'
import {payoutChart} from './payout-visuals.js'
import {payoutCase,payoutSale,payoutPending} from './payout-math.js'

const sources=['先看分派公告','先看量']
const verdicts=['凭这份能排除','还不能排除']
const sell=['除息日收盘卖清','次日收盘卖清']
const compares=['高于参考价','等于参考价','低于参考价']
const help=(part,label)=>({id:'A26',part,label})
const yuan=x=>money(x)+' 元'

/** @type {import('./story-end.js').StoryModel} */
export const payoutStory={
  title:'这张截图说“有人出货”，你先查哪一栏？',steps:5,variants:['甲组','乙组'],chooseAtStart:true,
  frame(group,path) {
    const log=[]
    const claim='有人说指定股东在除息日卖了 500 股。'
    const held='登记时持有 100 股，收盘 22 元。'
    if(!path.length) return {log,story:'试算 · '+(group?'乙组':'甲组')+'。'+held+claim,
      prompt:'先查一栏，另一栏盖着。',choices:sources,highlight:'两组各试一次。只凭当时看到的那一栏回答。'}
    const [source,verdict,day,comparison]=path
    const {per,ref,volume,excluded}=payoutCase(group,source)
    const announcement='分派公告写着每股派 '+yuan(per)+'，不送股。'
    const tape='除息日全场成交 '+whole(volume)+' 股。'
    const first=source?tape:announcement
    log.push(first)
    if(path.length===1) return {log,story:first+claim,
      prompt:'凭这份资料，能排除这个说法吗？',choices:verdicts,
      gate:{correct:Number(!excluded),message:source?(excluded?'全天都不够 500 股。':'量够仍可能，但不能确认是谁卖的。'):'公告只讲分派，没说谁卖了多少。',help:help(4,'回看证据的范围')}}
    log.push(verdicts[verdict]+'。再查另一份。'+(source?announcement:tape))
    if(path.length===2) return {log,story:held+announcement+tape+'两次收盘都有人接下 100 股。',
      response:{ok:verdict===Number(!excluded),text:excluded?'先看的成交量已经能排除。':source?'全场的量够，只能记仍可能。':'刚才只看了分派公告，无法排除。'},
      checkWork:true,work:[amount('填每股参考价','元',ref,'登记日收盘减每股派额，保留到分。','每股从 22 元扣掉 '+yuan(per)+'。先核对每股派额。')],
      prompt:'先填参考价，再定卖清的日子。',choices:sell}
    const sale=payoutSale(group,day)
    const {price,bars,delta,dividend,tax,fee,balance}=sale
    const figure=()=>payoutChart({bars,selected:day,references:[{price:ref,label:'参考价'}],title:'截至成交当日的记录'})
    log.push('参考价 '+yuan(ref)+'。'+sell[day]+'，成交价 '+yuan(price)+'。')
    const slip=sell[day]+'，100 股都按 '+yuan(price)+'成交。参考价 '+yuan(ref)+'。'
    const checked=price===ref?'差额 0 元，两者相等。':'成交价比参考价'+(delta>0?'高':'低')+' '+yuan(Math.abs(delta))+'。'
    if(path.length===3) return {log,story:slip,figure,prompt:'成交价和参考价比呢？',choices:compares,
      gate:{correct:sale.comparison,message:checked+'回到这张成交回单。',help:help(3,'回看比较起点')}}
    log.push(compares[comparison]+'。')
    if(path.length===4) return {log,story:slip,figure,
      response:{ok:sale.comparison===comparison,text:checked},
      prompt:'现在已经没有股票了，接下来呢？',choices:['核对这笔卖款','再卖 100 股'],
      gate:{correct:0,message:'已经空仓，手里剩 0 股。没有第二笔成交，原卖款不变。',help:help(5,'回看实际回单')}}
    log.push('只算一次成交，现金红利已经到账。')
    const proof=volume<500?'全场成交不足 500 股，原说法已排除。':'全场成交超过 500 股，仍可能，不能据此认定卖家。'
    return {log,story:slip+'每股派 '+yuan(per)+'，同一批持两个月，现金红利已到账。卖费共 4 元，无其他费用。'+tape,
      prompt:'对到分，再给截图里的说法划界。',choices:[],
      checks:[
        amount('扣完税费，最终有多少钱？','元',balance,'100 × 成交价 ＋ 100 × 每股派额 × 90% − 4。保留到分。',
          '红利 '+yuan(dividend)+'扣税 '+yuan(tax)+'，加上卖款 '+yuan(100*price)+'，再扣 '+yuan(fee)+'。'),
        choice('现在能认定指定股东卖了 500 股吗？',['可以认定','不能认定'],1,proof)],
      help:[help(2,'回看分红的税'),help(4,'回看排除与确认')],
      findings:['现金 '+yuan(balance)+'，剩 0 股。'+checked,proof],
      passedText(routes){
        const pending=payoutPending(routes)
        return pending.length?'还差'+pending.join('、')+'。':'两组都核过了。甲组的成交量连 500 股都不够。'
      }}
  }
}
