import {balance,decide,finish,order,total,variants} from './a-ledger.js'

const news = ['热点又换了。药品 20 元，食品 26 元，设备 22 元。','药品一直很热。药品 29 元，食品 20 元，设备 18 元。']

/** @type {import('./story-end.js').StoryModel} */
export const story = {
  title:'换，还是不换',variants,steps:2,
  frame(group,path) {
    const [first,second] = path
    const options = [['卖掉设备，买 400 股食品','不换'],first ? ['卖掉设备，留着现金','继续拿着设备'] : ['再换成 400 股药品','继续拿着食品']]
    const start = 500*20
    if (!path.length) return decide(path,options,balance(start,0,500,20),'你有 500 股设备公司的股票，每股 20 元，一共 1 万元。昨天，食品组变成了最热的。不算税和费用。','今天早上，食品那只一开盘就是 25 元。换不换？',
      pick=>pick ? null : order('buy',400,25,{name:'食品',description:options[0][pick]}))

    const shares = first ? 500 : 400
    const cash = first ? 0 : start-shares*25
    const quote = first ? 19 : 23
    if (path.length===1) return decide(path,options,balance(start,cash,shares,quote),
      '一个星期以后，最热的又变成了药品。食品跌到 23 元，设备跌到 19 元，药品是 23 元。',first ? '没有换的：' : '换成食品的：',
      pick=>pick ? null : first ? order('sell',shares,quote,{name:'设备'})
        : order('buy',400,23,{name:'药品',description:options[1][pick]}))

    const sold = second ? 0 : shares
    const bought = !first && !second ? 400 : 0
    const price = first ? (group ? 18 : 22) : bought ? (group ? 29 : 20) : group ? 20 : 26
    const account = balance(start,cash+sold*quote-bought*23,shares-sold+bought,price)
    const changes = first ? '没有换。' : bought ? '换了两次。' : '换了一次。'
    const note = first ? (!second ? '后来谁热谁冷，都和你没有关系了。' : group ? '它没有再热起来，少了 1,000 元。' : '你什么也没做，它自己涨回来了。')
      : bought ? (group ? '第二次换对了。第一次换过去的那个星期，亏了 800 元。' : '每次换过去，都是它最热的时候。')
      : group ? '你换过去以后，它就冷下来了。' : '换完先亏了，后来它才涨回来。'
    return finish(group,path,options,account,news[group],changes+total(account),note)
  }
}
