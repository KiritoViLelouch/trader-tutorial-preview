import {format} from './story.js'
import {balance,decide,difference,finish,order,variants} from './a-ledger.js'

const news = ['它接着往下跌，先到了 5.50 元，最后到了 5 元。','它涨回到 11 元。']

/** @type {import('./story-end.js').StoryModel} */
export const story = {
  title:'借一倍，还是不借？',variants,steps:2,
  frame(group,path) {
    const [borrow,second] = path
    const options = [['不借，买 2,000 股','借 2 万元，买 4,000 股'],borrow ? ['拿 2,800 元生活费补进去','自己卖掉 2,000 股去还债','不补，看它明天会不会涨'] : ['卖掉','接着拿着']]
    const start = 20000
    const loan = 20000
    const quote = 6.80
    if (!path.length) return decide(path,options,balance(start,start,0,10),'你有 2 万元，几个月里用不到。一只股票 10 元，你很看好它。券商答应再借给你 2 万元。合同写着：低于 140% 就通知，第二天要补到 150%，没有补够，就全部卖掉。先不算利息和费用。','怎么做？',
      pick=>order('buy',(start+pick*loan)/10,10,{description:options[0][pick]}))

    const saleChoice = borrow ? 1 : 0
    const debt = borrow ? loan : 0
    const shares = (start+debt)/10
    const mark = balance(start,0,shares,quote,debt)
    if (path.length===1) return decide(path,options,mark,
      '两个星期以后，它跌到了 6.80 元。'+'欠 '+format(debt)+'，还剩 '+format(mark.now)+'是自己的。',
      borrow ? '借了的：'+'比例是 136%，券商叫你补钱。' : '没有借的：',
      pick=>pick===saleChoice ? order('sell',2000,quote) : null)

    // 自己补进来的生活费也算本金。先还款再看余债，不能拿补进去的现金当成收益。
    const deposit = borrow && second===0 ? debt*1.50-shares*quote : 0
    const sold = second===saleChoice ? 2000 : 0
    const remaining = shares-sold
    const paid = Math.min(debt,sold*quote)
    const owed = debt-paid
    const cash = deposit+sold*quote-paid
    const forced = borrow && second===2
    const price = group ? 11 : 5
    const low = group ? price : 5.50
    const laterCall = owed>0 && (remaining*low+cash)/owed<1.40
    const account = forced || laterCall
      ? balance(start+deposit,cash+remaining*(forced ? 6.50 : low)-owed,0,price)
      : balance(start+deposit,cash,remaining,price,owed)
    const summary = (borrow ? '借了 2 万元' : '没有借钱')+'，最后有 '+format(account.shares,'股')+
      '，欠 '+format(account.debt)+'。'+(deposit ? '把补进去的 '+format(deposit)+'生活费也算上，' : '')+
      '自己的钱比 2 万元'+difference(account.profit)+'。'
    const note = !borrow ? (sold ? '亏了，可是没有人催你。什么时候卖，是你自己定的。' : group ? '中间跌过三成，没有人叫你补钱，你等到了它涨回来。' : '跌了一半，你的钱也少了一半。')
      : deposit ? (group ? '这次撑过来了。要是碰上第一组，补进去的生活费也会亏掉。' : '它跌到 5.50 元，券商又叫你补。你没有钱再补，全部被卖掉了，补进去的生活费也亏掉了。')
      : sold ? '亏是亏了，欠的钱少了很多，后面就不用再怕那条线。' : group ? '它涨回来的时候，你手里已经没有了。' : '被卖掉了，可是它后来跌得更多。这次是碰巧。'
    const open = forced ? '第二天一开盘是 6.50 元，股票全部被卖掉。' : ''
    return finish(group,path,options,account,open,news[group],summary,note)
  }
}
