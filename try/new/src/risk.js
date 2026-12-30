import {amount, choice} from './tasks.js'
import {bar, format, row, scenarios} from './story.js'
import {exposure} from './fee-math.js'
import {riskBudget} from './simulation.js'

const lossHint = '已有股数 ×（现在每股的价格 − 假设跌到的价格）。'
const portionHint = '这只股票现在值的钱 ÷（现金 ＋ 股票现在值的钱）× 100%。填百分号前的数。'
const sizeHint = '最多能亏的钱 ÷ 每股会少的钱。只买整股，有小数就舍去。'
const roomHint = '上限先减原有股票的损失，再减一次新买费用。余款除以每股跌价，舍去小数。'
const lossFromNow = '只算从现在到假设价格的变化，另计新买一次的费用。还没有卖出。实际可能跌得更多。'

const example = {current:120, stress:100, cash:650, budget:180, fee:3, lot:1}

function roomDetail(room, capacity) {
  const {fee, current, stress, cash} = example
  const drop = current - stress
  if (room < 0) return '就算不加，原来的股票也会让损失超出 ' + format(-room) + '。不能再加。'
  if (!room) return '原来的股票已用完损失额度，不能再加。'
  if (!capacity) return '只剩 ' + format(room) + ' 额度。加 1 股连同买入费就会少 ' + format(drop + fee) + '，不够。'
  const usable = room - fee
  if ((capacity + 1) * drop <= usable) {
    return '现金 ' + format(cash) + '，最多加 ' + capacity + ' 股。再多 1 股要付 ' + format((capacity+1)*current + fee) + '。'
  }
  return '剩 ' + format(room) + '，先扣买入费 ' + format(fee) + '。' +
    usable + ' ÷ ' + drop + ' 是 ' + capacity + ' 余 ' + usable % drop +
    '，最多加 ' + capacity + ' 股。要付 ' + format(capacity * current + fee) + '，现金够。'
}

/** 从此刻起算的跌价损失。买入前已经付过的钱不重复扣。 */
export function additionalRisk(held, extra) {
  const plan = {...example,held}
  const perShare = plan.current - plan.stress
  const paid = extra > 0 ? plan.fee : 0
  const original = held * perShare
  return {
    original, paid, capacity:riskBudget(plan),
    loss:original + extra * perShare + paid,
    remaining:plan.cash - extra * plan.current - paid
  }
}

/** @type {import('./story.js').Unit} */
export const risk = {
  intro:'买一只股票时，你会用光手里的钱吗？先试两种买法，看看同样的涨跌会怎样影响你。',
  recall:choice('一笔买 3 股，每股 120 元，另付 3 元手续费，花了多少？',
    ['360 元','363 元','369 元'],1,'一笔买完只付一次费用。120 × 3 ＋ 3 ＝ 363 元。'),
  reflection:'写下你能接受的损失和担心会跌到的价格。如果已经持有的股票就可能亏这么多，还能多买吗？',
  check:'从能承受的损失中扣除已有股票可能少的钱和新买费用。没有余量，就不再买。再想想跌得更多或卖不出去会怎样。',
  parts:{
    1:{
      question:'1,000 元都拿去买吗？',
      scene:'晴天茶铺每股 100 元。小林买 10 股，用完 1,000 元。小陈只买 4 股，另外 600 元留在手里。先不算费用。',
      guess:choice('如果一股跌到 80 元，谁手里的钱和股票加起来更多？',['小林','小陈','一样多'],1,
        '小林的 10 股值 800 元。小陈有 4 股值 320 元，另有现金 600 元，共 920 元。'),
      action:'先看 80 元时两人的账，再把股价调到 120 元。只盯着小陈留下的 600 元。',
      activity:scenarios('后来一股值多少',['跌到 80 元','仍是 100 元','涨到 120 元'],index => {
        const price = [80,100,120][index]
        const {all,part} = exposure(price)
        return {
          heading:'两人相差',value:Math.abs(all-part),unit:'元',
          visual:{kind:'compare',bars:[bar('小林 · 全买',all),bar('小陈 · 留现金',part)]},
          detail:all === part ? '两人现在一样多。' : (all > part ? '涨的时候，小林多赚了钱。' : '跌的时候，小陈少亏了钱。') + '小陈留的 600 元没变。',
          rows:[row('小林　10 × ' + price,format(all)),row('小陈　4 × ' + price + ' ＋ 600',format(part)),row('相差',format(Math.abs(all-part)),true)]
        }
      },1),
      why:'现金不跟着股价变。少买几股，跌时少亏一些，涨时也会少赚一些。',
      exercise:amount('有 600 元，每股 100 元，买 2 股。跌到 70 元，现金加股票共值多少？不计费。','元',540,
        '剩余现金 ＋ 股数 × 现在每股的价格。','600 − 200 ＋ 2 × 70 ＝ 540 元。别漏了没花的 400 元。'),
      quiz:{
        first:amount('有 800 元，每股 100 元，买了 3 股。每股再跌 10 元，一共少多少钱？不计费。','元',30,
          '股数 × 每股少的钱。填损失金额。','3 × 10 ＝ 30 元。剩下的 500 元现金没有跟着跌。'),
        again:amount('有 700 元，每股 100 元，买了 4 股。涨到 120 元，现金和股票共值多少？不计费。','元',780,
          '剩余现金 ＋ 股数 × 现在每股的价格。','300 ＋ 4 × 120 ＝ 780 元。只有股票的部分涨了。')
      }
    },
    2:{
      question:'这只股票占你多少钱？',
      scene:'你拿出 1,000 元，一部分买晴天茶铺的股票，剩下留成现金。手里的股票按现在的价钱算值多少，叫市值。这里先不计费用。',
      guess:choice('股票值 600 元，另有现金 400 元。股票占了多少？',['40%','60%','150%'],1,
        '总钱数是 600 ＋ 400 ＝ 1,000 元。600 ÷ 1,000 ＝ 60%。'),
      action:'把这次的 600 元涂成 6 格。再多买 1 股，把一格现金换成股票。',
      activity:{
        label:'买多少股',unit:'股',min:0,max:10,start:2,step:1,ticks:[0,5,10],
        evaluate:qty => ({
          heading:'股票占全部钱的比例', value:qty*10, unit:'%',
          visual:{kind:'shares',total:10,count:qty},
          detail:'实心格是股票，剩下的格子是现金。每格 100 元。股票跌一半，这笔钱就少 ' + qty*50 + ' 元。',
          rows:[row('股票市值',format(qty*100)),row('现金',format(1000-qty*100)),row('合计','1,000 元',true)]
        })
      },
      why:'这只股票占账户总额的比例叫仓位。只放一半的钱进去，股票跌一半，全部钱就少四分之一。全买进去，全部钱也跟着少一半。',
      terms:{'仓位':'这里指这只股票的市值占账户总额的百分比。'},
      exercise:amount('股票值 300 元，现金 900 元，仓位是多少？','%',25,portionHint,'300 ÷ 1,200 ＝ 25%。分母包括现金和股票。'),
      quiz:{
        first:amount('现金 200 元，股票值 800 元。仓位是多少？','%',80,portionHint,'800 ÷ 1,000 ＝ 80%。20% 是现金占的比例。'),
        again:amount('现金 600 元，股票值 400 元。仓位是多少？','%',40,portionHint,'400 ÷ 1,000 ＝ 40%。')
      }
    },
    3:{
      question:'能亏 50 元，能买几股？',
      scene:'还没买。假设 120 元买进，随后跌到 100 元。你能承受这次少掉 50 元。现金足够，不计费用，只买整股。',
      guess:choice('为了让损失不超过 50 元，最多买几股？',['2 股','3 股','5 股'],0,
        '跌 20 元，2 股少 40 元，3 股就少 60 元了。'),
      action:'仍按能少 50 元算，改成跌到 110、100 和 90 元。第 1 章留过金额的话，也能换成自己的数。',
      activity:scenarios('假设每股跌到',['110 元','100 元','90 元'],index => {
        const drop = 10 * (index+1)
        const qty = riskBudget({held:0,current:120,stress:120-drop,cash:1000,budget:50,fee:0,lot:1})
        return {
          heading:'这个假设下最多买', value:qty, unit:'股',
          visual:{kind:'compare',bars:[bar('买 ' + qty + ' 股会少',drop*qty),bar('多 1 股会少',drop*(qty+1))]},
          detail:'每股少 ' + drop + ' 元。再多买一股就超过 50 元。',
          rows:[row('能承受的损失','50 元'),row('一股会少',format(drop)),row('买入要备',format(120*qty)),row('整股数量',qty+' 股',true)]
        }
      }),
      why:'能承受的损失除以每股可能少的钱，买整股时舍去小数。股价要是跌得比假设还多，损失仍可能超过你定的上限。',
      insight:{title:'两只股票能各用一次这 50 元吗？',text:'如果两只股票各亏 50 元，合起来就亏了 100 元。假如你总共只能承受 50 元的损失，买之前就要把这 50 元分给两只股票。'},
      exercise:amount('最多承受 35 元，每股可能少 8 元。钱够，不计费，最多买几股？','股',4,sizeHint,'35 ÷ 8 ＝ 4 余 3，多买 1 股就要承受 40 元。'),
      quiz:{
        first:amount('最多承受 45 元，每股可能少 10 元。钱够，不计费，最多买几股？','股',4,sizeHint,'45 ÷ 10 ＝ 4.5。向下取整得 4 股。'),
        again:amount('最多承受 64 元，每股可能少 12 元。钱够，不计费，最多买几股？','股',5,sizeHint,'5 股少 60 元，6 股少 72 元。')
      }
    },
    4:{
      question:'手里的 6 股还会少多少钱？',
      scene:'你已经有 6 股，每股现价 120 元。如果跌到 100 元，打算让这次损失不超过 180 元。另有现金 650 元，新买一次收 3 元。先把原来的 6 股算进去。',
      guess:choice('不再买，原来的 6 股也会少多少钱？',['0 元','20 元','120 元'],2,
        '持有的股票会一起跌，6 ×（120 − 100）＝ 120 元。'),
      action:'把这笔旧账加回来。已有股数从 0 拉到 6，再拉到 9，看还剩多少余地。',
      activity:{
        label:'已经有几股',unit:'股',min:0,max:10,start:0,step:1,ticks:[0,3,6,10],
        evaluate:held => {
          const {original,capacity} = additionalRisk(held,0)
          const room = example.budget - original
          return {
            heading:'原来的股票会少', value:original, unit:'元',
            visual:{kind:'bars',bars:[bar('原有股票会少',original),bar('能承受的损失',example.budget)]},
            detail:roomDetail(room,capacity),
            rows:[row(held + ' 股 × 20 元',format(original)),
              room < 0 ? row('已超出上限',format(-room)) : row('剩下的损失额度',format(room)),
              row('最多再买',capacity + ' 股',true)]
          }
        }
      },
      why:'先扣掉原来的股票可能少的钱。想再买一股，剩下的额度得够付买入费，还要能承受这一股的跌价。',
      assumption:lossFromNow,
      exercise:amount('原有 4 股。现在每股 90 元，假设再跌到 75 元，原来的股票会少多少？','元',60,lossHint,'90 − 75 ＝ 15 元。4 股一起少 60 元。'),
      quiz:{
        first:amount('已有 3 股，现价 50 元，担心跌到 40 元。能亏 55 元，另收一次新买费 2 元，现金充足。最多加几股？','股',2,roomHint,'（55 − 30 − 2）÷ 10，舍去小数得 2 股。'),
        again:amount('已有 5 股，现价 70 元，担心跌到 62 元。能亏 70 元，另收一次新买费 3 元，现金充足。最多加几股？','股',3,roomHint,'（70 − 40 − 3）÷ 8，舍去小数得 3 股。')
      }
    },
    5:{
      question:'买得起，就承受得起吗？',
      scene:'原来 6 股，现在每股 120 元，手上还有 650 元。新买收 3 元。你担心跌到 100 元，能接受从现在起少 180 元。',
      guess:choice('再买 3 股，哪个条件过不了？',['现金不够','损失太大','两个都能过'],1,
        '363 元买得起。可是 9 股一共会少 180 元，再加买入费就超了 3 元。'),
      action:'让两条限制一起起作用。分别试加 2 股、3 股和 6 股，逐次查现金和损失。',
      activity:scenarios('决定买多少',['不加','加 2 股','加 3 股','加 6 股'],index => {
        const extra = [0,2,3,6][index]
        const held = 6
        const {original,loss,remaining,paid} = additionalRisk(held,extra)
        const {cash,stress,budget} = example
        const payment = row('要付的钱',format(cash - remaining))
        if (remaining < 0) {
          const balance = cash + held * stress
          return {
            heading:'现金不够，还差',value:-remaining,unit:'元',
            detail:'没买成，不扣费。原来的 ' + held + ' 股会少 ' + format(original) + '，账户还剩 ' + format(balance) + '。',
            rows:[payment,row('假如买成，连费用共少',format(loss)),
              row('没买成，原来的股票少',format(original)),row('现金加股票还剩',format(balance),true)]
          }
        }
        return {
          heading:'跌到 100 元会少',value:loss,unit:'元',
          detail:loss > budget ? '现金足够，损失超了 ' + format(loss - budget) + '。' : '两项都没有超过。仍要考虑跌得更多的情况。',
          rows:[payment,row('假设每股少 20 元',format(loss - paid)),
            row('一次买入费用',format(paid)),row('预计共少',format(loss),true)]
        }
      }),
      why:'钱够付，还要看跌下去能不能承受。两种算法得出的股数，取小的那个作上限。也可以不加。',
      assumption:lossFromNow,
      review:{id:'F8',part:2,label:'把加买前后放在一起比'},
      exercise:amount('已有 4 股，又买 2 股。新买费 2 元，此后每股跌 10 元，共少多少？','元',62,
        '（原有股数 ＋ 新增股数）× 每股跌价 ＋ 新买费。','6 × 10 ＋ 2 ＝ 62 元。'),
      quiz:{
        first:choice('剩 200 元，每股 50 元，新买费 3 元。按损失能加 4 股，现金最多够加几股？',['3 股','4 股','5 股'],0,'买 4 股要付 203 元。扣掉 3 元，用 197 元最多买 3 股。'),
        again:choice('剩 125 元，每股 60 元，新买费 4 元。按损失可以加 3 股，现金最多够几股？',['1 股','2 股','3 股'],1,'2 股要付 124 元，3 股就要 184 元了。')
      }
    }
  }
}
