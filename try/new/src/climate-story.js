import {choice,amount} from './tasks.js'
import {money} from './numbers.js'
import {article,books,labels,points,follow,forecasts,climatePending} from './climate-math.js'
import {climateAnonymous,climatePmi,climateVolume} from './climate-visuals.js'

const help=(part,label)=>({id:'A19',part,label})
const gates=(correct,message,part)=>({correct,message,help:help(part,'回看这一步')})
const signed=(prompt,unit,answer,hint,why)=>({...amount(prompt,unit,answer,hint+'减少填负数，填整数。',why),signed:true})
const amounts=['日均更多','日均更少','日均不能算']

/** @type {import('./story-end.js').StoryModel} */
export const climateStory={
  title:'图注写到第 6 月为止',variants:['方向线 6%','方向线 10%'],chooseAtStart:true,steps:7,
  frame(index,path){
    const threshold=index?10:6
    const line='方向线 '+threshold+'%'
    const n=path.length
    const [graph,name,missing,busy,late,guess,end]=path
    const log=[]
    if(!n)return {log,story:'先在下方选方向线，再翻图。过关要写两幅图，遇到一次漏印天数、一次调查还没发布。猜测对错不计分。',
      prompt:'已选'+line+'，现在翻哪一张？',choices:['翻甲图','翻乙图']}
    const {label,prices,volume,now,last}=books[graph]
    const draft=article(graph,threshold,missing,late)
    const {info,average,recent}=draft
    const body='从第 1 月到第 6 月，'+line
    log.push(line+'，'+label+'图')
    const chart=()=>climateAnonymous({points:points(prices),threshold:threshold+'%'})
    if(n===1)return {log,story:label+'图。先看首尾。没到方向线，再查跨度和折返。只用六个月末。',
      figure:chart,work:[signed('第 1 月到第 6 月的变化','%',info.pct,'（最后一个月的收盘 − 第一个月的收盘）÷ 第一个月的收盘 × 100%。','用 '+prices[5]+' 减 '+prices[0]+'，除以 '+prices[0]+'。')],
      checkWork:true,prompt:'按'+line+'，这段怎么叫？',choices:labels,
      gate:gates(labels.indexOf(draft.name),'先比头尾。跨度不超过 3% 才像牛皮市。跨度至少 8%、折返两次以上、头尾相差不超过 3% 才像猴市。',5)}
    log.push(body+'，'+money(info.pct,2,true)+'%，'+labels[name])
    const intro=body+'，'+draft.name+'。跨度 '+money(info.span)+'%，折返 '+info.turns+' 次。'
    if(n===2)return {log,story:intro+'只给同一组股票，前月 18 天共成交 1,800 万股。',
      prompt:'本月成交量这行，翻到哪一版？',choices:['印着 20 天','本月天数漏印']}
    log.push('本月成交 '+money(volume,0)+' 万股，'+(missing?'天数漏印':'20 天'))
    if(n===3)return {log,story:'前月日均 100 万股。本月的天数能找到吗？',
      figure:()=>climateVolume({rows:[{label:'前月',total:1800,days:18},{label:'本月',total:volume,days:missing?null:20,detail:missing?'天数漏印':''}]}),
      work:missing?undefined:[
        amount('本月日均','万股',average,'总量除以交易日数。填整数。','本月给了 20 个交易日。'),
        signed('比前月变化','%',average-100,'（本月日均 − 100）÷ 100 × 100%。','分别按交易天数算完，才比较日均。')],
      checkWork:!missing,prompt:'能怎样比较？',choices:amounts,
      gate:gates(missing?2:graph,missing?'只知道总量，不能借前月天数。':'先把本月的总量除以 20，再跟 100 比。',3)}
    log.push(amounts[busy]+(average==null?'':'，每天 '+average+' 万股'))
    if(n===4)return {log,story:log[3]+'。交稿定在第 6 月最后一个交易日 15:00。上次制造业调查读数是 '+last+'%。',
      prompt:'这次调查何时公布？',choices:['交稿前发布','交稿后发布']}
    log.push(late?'交稿后才发':'交稿前已发')
    if(n===5)return {log,story:'图注只写交稿时已公布的数。下个月的猜测另放一行，可以留空。',
      figure:()=>climatePmi({previous:last,current:late?null:now,release:late?'下一交易日 10:00':'交稿日 10:00',cutoff:'交稿日 15:00'}),
      work:[amount('交稿时最新调查','%',recent,'按发布时间选。填整数。','晚于交稿的那份还不能用。')],checkWork:true,
      prompt:'存好原图注，要不要另猜一次？',choices:forecasts}
    log[4]+='，'+(late?'沿用上次':'用这次')+'的 '+recent+'%'
    log.push(forecasts[guess])
    const original=draft.text+'另记“'+forecasts[guess]+'”。'
    if(n===6)return {log,story:original,figure:chart,prompt:'原稿留在这里。现在揭开哪一种后来？',choices:['下月高收','下月低收']}
    const next=follow(graph,guess,end)
    const outcomes=['猜中','没中','没有猜过']
    log.push('第 7 月收在 '+next.price+' 点')
    const changes=guess===2?['比第 6 月高','比第 6 月低']:outcomes
    return {log,story:original,figure:()=>climateAnonymous({points:points([...prices,next.price]),boundary:6,threshold:threshold+'%'}),
      choices:[],prompt:'保留原稿，单独核对第 7 月。',checks:[
        signed('第 7 月比第 6 月多了多少','点',next.delta,'本月减上月。','只算最后两个点，别从第 1 月算。'),
        choice(guess===2?'没写预测，后来怎样？':'你原来选了“'+forecasts[guess]+'”。后来呢？',changes,
          guess===2?end:guess===end?0:1,'只核对原话，不改动原话。')],
      findings:['从第 6 月到第 7 月，'+(next.delta>0?'多':'少')+'了 '+Math.abs(next.delta)+' 点。'+(guess===2?'原稿没有预测。':'这一次'+next.result+'。一次猜测算不出可靠的命中率。')],
      help:[help(1,'回看起点'),help(5,'回看原判断')],passedText(routes){
        const pending=climatePending(routes)
        return pending.length?label+'图已核过。还差'+pending.join('、')+'。':'甲乙两图都核过了，也遇到过天数漏印和交稿后发布。'
      }}
  }
}
