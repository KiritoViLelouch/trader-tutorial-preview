import {whole} from './numbers.js'
import {consecutive,prefixFor,profitRange,reduction} from './notices-figures.js'

export const names=['青湖','向林','浅湾','北桥','南原','木庭']
export const reviewAt=[1,2,3,5,6,4]
export const dates=['只读到周一收市','再等到周二收市']
export const actions=['沿用旧判断','根据新证据改写']
export const statements=['这只一定跌','就这份材料能确定的是……']

/** 只取截止时点以前的文件，早期窗口不生成下一天的内容。
 * @param {number} week @param {number} company @param {number} when 0 周一开市前，1 周一收市，2 周二收市 */
export function fileAt(week,company,when) {
  const later=when===2
  const stamp=later?'周二开市前':'周一开市前'
  switch(company) {
    case 0: {
      const open=later&&!week
      return {fact:stamp+'公告，'+(later?(week?'周二继续停牌':'周二起恢复交易'):'周一全天停牌')+'。',
        known:open?'复牌，成交价未知':'停牌，当天不能成交',wrong:open?'恢复后按原价成交':'仍有旧报价，可以按旧价卖',
        reason:open?'复牌只说明恢复交易，卖价要查成交回单。':'全天停牌，没有当天成交。'}
    }
    case 1: {
      const prefix=prefixFor(true,!!week)
      return {fact:'周一开市前生效，'+(week?'其他和退市两种风险警示同时实施。':'只实施其他风险警示。')+(later?'周二没有新公告。':''),
        known:'简称前用 '+prefix,wrong:'简称前用 '+(week?'ST':'*ST'),
        reason:week?'两种同时实施，退市风险警示的星号要保留。':'只有其他风险警示，不加星号。'}
    }
    case 2: {
      const monday=week?0.98:0.99, tuesday=week?1:0.98
      const prices=[...Array(18).fill(.99),...[monday,tuesday].slice(0,when)]
      const count=consecutive(prices,8).priceCount
      const streak='低于 1 元连续 '+count+' 天'
      const rule='次一交易日起停牌，等程序和决定，交易类强制退市不进整理期。'
      const calculation=count===0?'周二正好收 1 元，连续天数归零。':when?
        '18'+(later?' ＋ 1 ＋ 1':' ＋ 1')+' ＝ '+count+' 天。':'只数已公布且低于 1 元的连续收盘。'
      return {fact:'此前连续 18 天收 0.99 元，共 8 亿股。'+(when?'周一收 '+monday.toFixed(2)+' 元。':'周一尚未收盘。')+
        (later?'周二收 '+tuesday.toFixed(2)+' 元。':''),
        known:streak,claim:count===20?'满 20 天，下个交易日停牌，无整理期':streak,
        wrong:when===0?'今天也先算上，共 19 天':count===20?'满 20 天后还能在整理期卖 15 天':count===0?'到 1 元也算，共 20 天':'已经数够 20 天',
        reason:count===20?calculation+rule:calculation}
    }
    case 3: {
      const sold=week?0:20
      const left=reduction(10000,800,false,true,sold).left
      return {fact:'总股数 1 亿。股东原有 800 万股，计划最后一天，最多卖 '+(week?50:70)+' 万股。'+
        (later?'周二开市前公布结果，'+(week?'未卖。':'卖了 20 万股。'):'还只看见计划。'),
        known:later?'已卖 '+sold+' 万股，余 '+left+' 万股':'卖出数未知，缺结果公告',
        wrong:later?'按上限扣除余股':'已经确认卖了 0 股',
        reason:later?'查结果公告。800 − '+sold+' ＝ '+left+' 万股。':'只知道上限，未公布结果也不能写成零。'}
    }
    case 4: {
      const before=week?90:120,least=week?110:150,most=week?130:180
      const range=profitRange(before,least,most)
      const loss=week?100:170
      const actual=before-loss
      const forecast=whole(range.low)+' 至 '+whole(range.high)+' 万元'
      return {fact:'减值前利润 '+before+' 万元，预告减值 '+least+' 至 '+most+' 万元。忽略税。'+
        (later?'周二开市前年报确认减值 '+loss+' 万元。':'未见年报。'),
        known:later?'年报利润 '+whole(actual)+' 万元':'预计利润 '+forecast+'，缺年报',
        wrong:later?'把年报和预告的减值相加':'年报已确认亏 '+Math.abs(range.low)+' 万元',
        reason:later?'年报取代预告，只扣一次。'+before+' − '+loss+' ＝ '+whole(actual)+' 万元。':
          '较大的减值算出较低的利润。'+before+' − '+most+' ＝ '+whole(range.low)+' 万元，'+
          before+' − '+least+' ＝ '+whole(range.high)+' 万元。'}
    }
    default: {
      const count=week?8000:10000
      const moved=week?400:500
      const total=week?count+moved:count
      return {fact:'变动前共 '+whole(count)+' 万股。'+(week?'已增发 400 万股。':'500 万股已解禁。')+(later?'周二没有更新。':''),
        known:'总数 '+whole(total)+' 万股，方向未知',wrong:week?'公司还只有 8,000 万股':'总数增到 10,500 万股',
        reason:(week?'增发新股。'+whole(count)+' ＋ '+whole(moved):'解禁的旧股已计入总数。'+whole(count)+' ＋ 0')+
          ' ＝ '+whole(total)+' 万股。凭股数不能断定涨跌。'}
    }
  }
}

/** 先查自己挑的两家，再按名单补齐。第二组也可只跟踪首家。 */
export function sequence(first,second) {
  if (second===5) return [first]
  const rest=names.map((_,i)=>i).filter(i=>i!==first)
  return [first,...rest.splice(second,1),...rest]
}
export function evidence(week,company,when) {
  const data=fileAt(week,company,when)
  const right=(week+company+when)%2
  const options=[data.claim??data.known,data.wrong]
  if (right) options.reverse()
  return {...data,options,right}
}
export function revision(week,company,when) {
  return Number(fileAt(week,company,0).known!==fileAt(week,company,when).known)
}

export function noticesPassed(routes) {
  const days=[]
  for (const route of routes) {
    if (!/^[01]\/[0-5]\/[0-5](?:\/[01]){3,8}\/1$/.test(route)) continue
    const [week,first,second,...tail]=route.split('/').map(Number)
    const order=sequence(first,second)
    if (tail.length!==order.length+3||order.some((company,i)=>tail[i]!==evidence(week,company,0).right)) continue
    const [cut,decision]=tail.slice(-3)
    if (decision!==revision(week,first,cut+1)) continue
    days.push({week,first,full:order.length===6})
  }
  return days.some(a=>a.full&&days.some(b=>a.week!==b.week&&a.first!==b.first))
}
