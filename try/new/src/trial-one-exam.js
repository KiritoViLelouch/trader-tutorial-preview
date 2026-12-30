import {choice,amount} from './tasks.js'
import {paper} from './trial-exam.js'

export function exam(ctx) {
  const bn = '亿'+ctx.unit
  const share = (product,total,ratio)=>amount('产品收入 '+product+' '+bn+'，总收入 '+total+' '+bn+'。产品占多少？',
    '%',ratio,'产品收入除以合计，再乘 100，保留两位小数。',product+' ÷ '+total+' × 100 ＝ '+ratio+'%。分母要圈整家公司的收入。')
  const cash = (balance,loan,total)=>amount('现金 '+balance+' '+bn+'，短借 '+loan+' '+bn+'，流动负债合计 '+total+' '+bn+'。要盖住全部还差多少？',
    bn,total-balance,'用要付的账减现金，缺口填正数。短借在合计内。','范围选全部。'+total+' − '+balance+' ＝ '+(total-balance)+'，别再加一次短借。')
  const eps = (price,k)=>amount('收盘价每股 '+price+' '+ctx.unit+'，假设付 '+k+' 倍，需每股赚多少？',
    ctx.unit,price/k,'用报价除以假设倍数，到分。',price+' ÷ '+k+' ＝ '+price/k+'。把答案乘回倍数就能核价。')
  const questions = [
    [share(21,70,30),share(15,60,25)],
    [choice('利润依次为 5、9、7 '+bn+'，最近一年怎样变？',['多 2 亿','少 2 亿','多 4 亿'],1,
      '最近一年用 7 减 9，少 2 亿。从 5 开始会跨错年份。'),
    choice('利润依次为 6、8、11 '+bn+'，最近一年多了多少？',['多 3 亿','多 5 亿'],0,
      '从 8 到 11 多了 3 亿，5 亿是首尾差。')],
    [cash(14,8,19),cash(12,4,20)],
    [choice('费用从 3 亿变成 5 亿，可以确认什么？',['客户一定走了','只知费用增加'],1,'费用能相减，客户变化要另找证据。'),
    choice('费用从 9 亿降到 6 亿，能证明赢回了客户吗？',['能','不能'],1,'还要找客户或订单记录，费用减少也可能有别的原因。')],
    [eps(45,15),eps(36,18)]
  ].map((pair,i)=>pair.map(task=>({...task,section:i+1})))
  const reflections = [[20,22,11],[24,30,10]].map(([before,after,k])=>({
    prompt:'公告前一天每股 '+before+' '+ctx.unit+'，公告后 '+after+' '+ctx.unit+'。公告里每股赚了 2 '+ctx.unit+'。假设给 '+k+' 倍，写一句能核对的话，指出取价时间和所需盈利。用报价除以倍数，保留到分。',
    example:'取公告后的 '+after+' '+ctx.unit+'。假设给 '+k+' 倍，需每股赚 '+after/k+' '+ctx.unit+'。这是倒推条件，明年能否做到还不知道。',
    criteria:['用了公告后的价格，写明前后关系','写了假设倍数并算对每股所需金额','留出了明年可能做不到的余地']
  }))
  return paper(ctx,questions,reflections)
}
