import {format} from './story.js'
import {shopAccount,otherReports,offerAccount,newsAccount} from './business-math.js'

/** @typedef {import('./story-end.js').StoryModel} StoryModel */
const variants = ['第一组','第二组']
const another = group => '换几个选择，再走一遍'+variants[1-group]+'。'
const titles = ['利润表','现金流量表','资产负债表']
const sheets = [
  '利润表：卖了 200 万元，开销 180 万元，赚了 20 万元。其中 60 万元，是给一家公司送早餐。',
  '现金流量表：卖了 200 万元，实际只收到 150 万元，付出去 180 万元。一年下来，现金少了 30 万元。',
  '资产负债表：有 10 万元现金，别人欠它 50 万元，它欠别人 45 万元。欠它 50 万元的，都是那家订早餐的公司。'
]
const wan = amount=>amount/10000+' 万元'

/** @type {StoryModel} */
export const companyStory = {
  title:'要不要投表哥的店？',variants,steps:3,
  frame(group,path) {
    const {reports,stake,cash,total,start,profit} = shopAccount(group,path)
    const account = {start,now:total}
    const second = otherReports(path[0]).map(n=>titles[n]).concat('不看了')
    const invest = ['5 万元','2 万元','不投']
    const log = path.map((pick,i)=>[titles,second,invest][i][pick])
    if (!path.length) return {
      story:'表哥开了三家早餐店，想找人一起投钱。你有 5 万元，两年里用不到。他说：“去年卖了 200 万元，赚了 20 万元！”',
      prompt:'表哥拿出三张表，你先看哪一张？',choices:titles,log,account
    }
    const story = reports.map(n=>sheets[n]).join('\n\n')
    if (path.length===1) return {
      story,prompt:'还要再看一张吗？',choices:second,log,account,
      choiceGroup:{label:'看剩下两张里的任意一张',count:2}
    }
    if (path.length===2) return {story,prompt:'你投多少？',choices:invest,log,account}
    const notes = [
      group ? '那家公司倒闭了，50 万元没有收回来，早餐店也关了门。投进去的每 1 万元，只拿回来 2,000 元。' :
        '那家公司把 50 万元付清了，生意照常做。两年以后，投进去的每 1 万元变成了 1.3 万元。',
      stake ? '投进去的 '+wan(stake)+'变成了 '+wan(total-cash)+'，和没有投的加起来一共 '+wan(total)+'，比 5 万元'+(profit>0?'多了 ':'少了 ')+wan(Math.abs(profit))+'。' :
        '你手里还是 5 万元。',
      reports.includes(2) ? '你看到了那家公司还欠着 50 万元，这是这家店最大的危险。' :
        reports.includes(1) ? '你看到了收到的钱比卖的少 50 万元。' : '你只看了利润表，不知道还有 50 万元没有收到。',
      '当时没有人知道那家公司会不会付钱。能提前看到的，是还有这么大一笔钱没有收到。'
    ]
    return {story:notes.join('\n\n'),prompt:another(group),choices:[],log,account}
  }
}

/** @type {StoryModel} */
export const offerStory = {
  title:'你愿意出多少钱？',variants,steps:3,
  frame(group,path) {
    const {estimate,spent,cash,price,start,total,profit} = offerAccount(group,path)
    const account = {start,now:total}
    const options = [['1 元','2 元'],['10 倍','15 倍'],['用 1 万元全买','只用 5,000 元','不买']]
    const log = path.map((pick,i)=>options[i][pick])
    const story = '有一只股票，叫小溪科技，现在 20 元。你有 1 万元，一年里用不到。它前三年每股赚了 0.80 元、1 元、1.90 元，去年多赚，是因为来了一张大订单。同行的市盈率，在 9 倍到 16 倍之间。'
    if (!path.length) return {story,prompt:'你估计明年每股赚多少？',choices:options[0],log,account}
    if (path.length===1) return {story,prompt:'你愿意给多少倍？',choices:options[1],log,account}
    if (path.length===2) return {
      story:log[0]+' × '+log[1]+' ＝ '+format(estimate)+'。',prompt:'现在 20 元，你买多少？',
      choices:options[2],log,account,
      order:pick=>pick===2 ? null : {side:'buy',price,quantity:[500,250][pick],plainLanguage:true}
    }
    const later = group ? '大订单没有了，这一年每股只赚了 0.90 元，大家只给 10 倍，股价是 9 元。' :
      '大订单又来了，这一年每股赚了 2.20 元，大家愿意给 14 倍，股价是 30.80 元。'
    const result = spent ? '你算出来每股值 '+format(estimate)+'。你花了 '+format(spent)+'，一年以后变成了 '+format(total-cash)+'，'+
      (profit>0?'赚了 ':'亏了 ')+format(Math.abs(profit))+'。' : '你手里还是 1 万元。'
    const note = !spent ? (group ? '后来它跌到了 9 元，你没有买。' : '后来它涨到了 30.80 元，你没有买。买不买的时候，没有人知道大订单还来不来。') :
      estimate<20 ? '你自己算出来只值 '+format(estimate)+'，还是花 20 元买了。' :
      estimate===20 ? '你算出来正好 20 元，没有给自己留一点出错的余地。' : '你算的 30 元，是按最好的一年来估的。'
    return {
      story:[later,result,note,'你估计的那个数，是因为查到了什么，还是因为想买？'].join('\n\n'),
      prompt:another(group),choices:[],log,account
    }
  }
}

/** @type {StoryModel} */
export const newsStory = {
  title:'三条新闻，三次决定',variants,steps:3,
  frame(group,path) {
    const firms = ['盖楼出租的公司','做面包的公司','卖家具的公司']
    const prompts = [
      '新闻说，银行利息可能要变高。盖楼出租的公司怎么办？',
      '新闻说，面粉贵了两成。做面包的公司怎么办？',
      '新闻说，大家都在省着花。卖家具的公司怎么办？'
    ]
    const choices = ['都留着','卖掉一半']
    const log = path.map((pick,i)=>firms[i]+'　'+choices[pick])
    const {positions,start,cash,total,profit} = newsAccount(group,path)
    const account = {start,now:total}
    if (path.length<3) return {
      story:'你有三家公司的股票，各 1 万元：一家借了很多钱，盖楼出租；一家做面包；一家卖家具。一年里用不到这些钱。不算税和费用。',
      prompt:prompts[path.length],choices,log,account
    }
    const later = group ? '利息后来没有变高，盖楼出租的公司涨了 15%。面包提了价，客人走了很多，跌了 25%。买家具的客人都取消了，跌了 40%。' :
      '利息真的变高了，盖楼出租的公司跌了 30%。面包提了价，客人没有走，涨了 10%。推迟买家具的客人都回来了，涨了 5%。'
    const change = value=>value===0 ? '不赚不亏' : (value>0?'赚了 ':'亏了 ')+format(Math.abs(value))
    const result = firms.map((name,i)=>name+change(positions[i].profit)).join('，')+'。加起来'+change(profit)+'。'+
      (cash ? '卖掉的 '+format(cash)+'还是现金。' : '')
    const sold = firms.flatMap((name,i)=>path[i] ? [name+'，'+(positions[i].profit>0?'后来涨了':'后来跌了')] : [])
    const note = !sold.length ? '三条新闻你都没有动。' :
      sold.length===3 ? '你每一家都卖了一半，涨跌都只有一半落在你身上。' : '你卖了一半的，是'+sold.join('。还有')+'。'
    return {
      story:[later,result,note,'新闻是一样的，后来却可以完全不同。能提前查的，是利息真的变高时它扛不扛得住、上次提价客人走没走、客人付没付定金。'].join('\n\n'),
      prompt:another(group),choices:[],log,account,routePassed:true
    }
  }
}
