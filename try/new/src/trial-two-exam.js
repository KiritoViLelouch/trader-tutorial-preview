import {choice,amount} from './tasks.js'
import {paper} from './trial-exam.js'
import {capacity,priceBand} from './trial-two-math.js'

/** @param {import('./trial-frame.js').TrialContext} ctx */
export function exam(ctx) {
  const {unit,market} = ctx
  const a = market==='A'
  const source = (count,originals)=>amount(count+' 篇报道转自'+(originals===1?'同一份':'两份不同的')+'已核公告。有几份独立原件？',
    '份',originals,'按能回去核对的原件计数，填整数。','沿每条报道回到起点，只有 '+originals+' 份不同的公告。转发次数不增加原件数。')
  const band = (lo,hi,k)=>{
    const {low,high} = priceBand(lo,k,hi,k)
    const hint = '每股盈利乘所给倍数，金额到分。两种情形各算一次。'
    const why = lo+' × '+k+' ＝ '+low+'，'+hi+' × '+k+' ＝ '+high+'。两端都要写，不能只留较高的数。'
    return {...amount('每股可能赚 '+lo+' 到 '+hi+' '+unit+'，都愿给 '+k+' 倍。低端是多少？',unit,low,hint,why),
      also:[amount('高端是多少？',unit,high,'用高端每股盈利和相同倍数。',why)]}
  }
  const shares = limit=>{
    const {maximum} = capacity({market,cash:limit,company:limit,loss:limit,price:15})
    return amount('每股 15 '+unit+'，最紧一项限 '+limit+' '+unit+'，买费预留 6 '+unit+'。计划损失已核，最多能买几股？',
      '股',maximum,'限额先扣买费，再除以每股价格。'+(a?'按 100 股一手向下取。':'只收整股，向下取整。'),
      '可用 '+(limit-6)+' '+unit+'，100 股需要 1,500 '+unit+'。'+(limit===1506?'刚好买 100 股。':a?'差 1，放不下一手，写零。':'最多买 99 股，不能向上凑。'))
  }
  const plan = (start,end)=>choice('没有写退出办法。买了 100 股，后来每股从 '+start+' 变成 '+end+' '+unit+'，原稿怎样评？',
    ['理由写齐了','仍缺项'],1,'后来价格变化没有写明当初如何退出。要补条件，只能另写一页。')
  const questions = [
    [source(4,1),source(6,2)],
    [choice('约定低于 7 亿就撤回，结果正好 7 亿。怎么办？',['撤回','不撤回'],1,'低于 7 才触发，正好相等不触发。'),
      choice('约定不超过 9 亿就撤回，结果正好 9 亿。怎么办？',['撤回','不撤回'],0,'不超过包含相等，正好 9 亿也要撤回。')],
    [band(1,3,9),band(2,4,8)],
    [shares(1505),shares(1506)],
    [plan(12,15),plan(14,11)]
  ].map((pair,i)=>pair.map(task=>({...task,section:i+1})))
  const reflections = [[8,6,10,13],[5,7,9,8]].map(([goal,actual,before,after])=>({
    prompt:'经营净现金目标至少 '+goal+' 亿，实际 '+actual+' 亿。股价从 '+before+' 到 '+after+' '+unit+'。你照原计划等待，没买。写一句复核，分清经营、账户和价格。现金差用实际减目标，持股损益用后价减前价再乘持股数。',
    example:'经营净现金'+(actual<goal?'差 2 亿，撤回判断，暂停新增':'超出 2 亿，达到了目标')+'。按计划等待，持股为零，实际持股损益为零。每股报价另记'+(after>before?'上涨 3 ':'下降 1 ')+unit+'。',
    criteria:['用经营净现金核了差额、方向和原判断','写了照计划等待、零股和零损益','把每股报价的变化另列，没有算成持股赚亏']
  }))
  return paper(ctx,questions,reflections)
}
