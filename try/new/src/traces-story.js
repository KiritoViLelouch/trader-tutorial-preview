import {choice,amount} from './tasks.js'
import {traceChart} from './traces-visuals.js'
import {traceDocument,traceBars,traceCondition,tracesPending} from './traces-math.js'

const files=['查月末户数','查这方三天的回单']
const priceRules=['明天收盘高于 22 元','明天收盘低于 20 元']
const claims=['已增持','资料不足','已减持']
const decisions=['符合','不符合']
const accusations=['划去猜测，只留可查的两句','据此认定洗盘']
const help=(part,label)=>({id:'A25',part,label})
const firstChart=()=>traceChart({bars:traceBars(),selected:2})

/** 每一步只打开选中的原件。对增持的早期判断即刻回应，不拦住后面的价格复查。
 * @type {import('./story-end.js').StoryModel} */
export const tracesStory={
  title:'把一条群消息改成能核对的两句话',steps:5,variants:['甲组','乙组'],chooseAtStart:true,
  frame(group,path) {
    const n=path.length
    const [receipt,claim,rule,answer]=path
    const log=[]
    const rumor='群消息说“户数少了，他一定在增持”。增持就是手里的股数比以前多了。'
    if (!n) return {log,story:'试算 · '+(group?'乙组':'甲组')+'。今天是第 3 天。'+rumor,
      figure:firstChart,prompt:'先选一份原件，另一份暂时盖着。',choices:files,
      highlight:'甲乙各做一次，记得换一份原件。按自己看到的材料回答。'}
    const doc=traceDocument(group,receipt)
    log.push(files[receipt]+'。'+doc.line)
    if (n===1) return {log,story:rumor+doc.line,figure:firstChart,prompt:'只看这份'+(receipt?'回单':'户数表')+'，关于这方的持股，能支持哪句？',choices:claims}
    // 旧版第二项是“还确认不了”。保留当时的选择，不把它改写成已减持。
    log.push(claim===1?'当时没下增减的结论。':'当时选了“'+claims[claim]+'”。')
    if(n===2) return {log,story:doc.line+'保留这次原选，接着写一句明天能查的话。',figure:firstChart,
      response:{ok:claim===doc.claim,text:doc.fact+(doc.claim===1?'还缺这方的回单。':doc.claim===2?'这叫减持，增持已排除。':'这份能确认增持。')},
      prompt:'选哪一句复查收盘？',choices:priceRules}
    const {close,met}=traceCondition(group,rule)
    const condition=priceRules[rule]
    const check='第 4 天收 '+close+' 元，'+(met?'符合':'不符合')+'“'+condition+'”。'
    const figure=()=>traceChart({bars:traceBars(group,4),selected:3})
    log.push('原句 · '+condition+'。')
    if (n===3) return {log,story:'你的原句是“'+condition+'”。今天才翻到第 4 天，收盘 '+close+' 元。',figure,
      prompt:'实际收盘和原句相符吗？',choices:decisions,
      gate:{correct:Number(!met),message:check+'还在这一天，重看两个数。',help:help(3,'回看价格与用意')}}
    log.push('复查时选了“'+decisions[answer]+'”。')
    if(n===4) return {log,story:doc.fact+check+'消息里还写着“所以有人故意吓别人卖掉”。',figure,
      response:{ok:answer===Number(!met),text:check},prompt:'最后那句怎么处理？',choices:accusations,
      gate:{correct:0,message:'这句话添了用意。收盘和手里的原件都没有写明它。',help:help(3,'换另一种经过')}}
    log.push('保留原消息，去掉对用意的猜测。')
    return {log,story:doc.line+check,figure,prompt:'按这份原件，核对数量和结论。',choices:[],
      checks:[
        {...amount('从开始到最后，净变化多少？',doc.unit,doc.change,receipt?
          '买入减卖出，减少填负数，填整数。':'后一期户数减前一期，减少填负数，填整数。',doc.fact),signed:true},
        choice('关于这方持股，能说到哪一步？',claims,doc.claim,doc.fact)],
      findings:[doc.fact,check+'价格的变化没有证明谁的用意。'],
      help:[help(receipt?2:1,'回看净变化'),help(2,'回看这方的回单')],
      passedText(routes){
        const pending=tracesPending(routes)
        return pending.length?'还差'+pending.join('、')+'。':'两组、两份原件都核过了，可以去小考。'
      }}
  }
}
