import {el} from './dom.js'
import {money} from './numbers.js'
import {action,experiment,row,switches} from './experiment.js'
import {branches,selectOne} from './chart-tools.js'
import {moveText,oneLater} from './chart-data.js'
import {closeBars} from './averages-math.js'
import {indicatorsGaps} from './indicators.js'
import {prices,editFourth,indicators,screen,diverges,weighted,spreads,bandFor,twoSpeeds,differences} from './indicator-math.js'
import {indicatorChart,indicatorSieve,indicatorWindows,indicatorBand,indicatorDifference} from './indicator-visuals.js'

const axis={min:45,max:59,ticks:[46,50,54,58]}
const line=(label,values)=>({label,values})
const series=(data,name)=>line(name.toUpperCase(),data.map(d=>d[name]))
const read=n=>n==null?'暂不算':money(n)
const note=text=>el('p','note',text)

// 算式只留手头这一步，切换数据回到第一格。撤销、续读沿用实验区的历史记录。
function pencil(steps,index,change) {
  const i=Math.min(index,steps.length)
  const panel=el('div','indicator-work')
  const next=i===0?'看第一步怎么算':i===steps.length?'收起算式':'算下一步'
  if (i) {
    const text=el('p','bench-formula',i+' / '+steps.length+'　'+steps[i-1])
    text.setAttribute('role','status')
    panel.append(text)
  }
  const buttons=row(action('write',next,()=>change({step:i===steps.length?0:i+1})))
  if (i>1) buttons.prepend(action('previous','回到上一步',()=>change({step:i-1})))
  buttons.setAttribute('role','group')
  buttons.setAttribute('aria-label','翻看算式')
  panel.append(buttons)
  return panel
}

function strengthSteps(data,i,name) {
  const t=data[i],old=data[i-1]
  if (i<2) return ['要先知道三天的收盘价，才能算出两次涨跌。']
  if (name==='K') return [
    '最高 '+money(t.high)+' 元，最低 '+money(t.low)+' 元。最高价和最低价相差 '+money(t.high-t.low)+' 元。',
    '收盘价比最低价高 '+money(t.rsv*(t.high-t.low)/100)+' 元。把最低价当成 0，最高价当成 100，收盘价的位置是 '+read(t.rsv)+'。这个数叫 RSV。',
    (i===2?'还没有昨天的 K，先用 50。':'昨天 K 是 '+money(t.oldK)+'。')+'昨天的 K 算两份，今天的位置算一份。加起来除以 3，今天的 K 就是 '+read(t.k)+'。'
  ]
  const totals=i===2?'先算两日 RSI 的初值。这两天一共涨了 4 元，跌了 2 元。把涨额和跌额分别除以 2，就能算出各自的平均数。':
    '昨天平均涨 '+money(old.up)+' 元、跌 '+money(old.down)+' 元。把昨天的平均涨额和今天的涨额加起来除以 2。跌额也这样算。'
  return [
    (t.delta?'比前一天'+moveText(t.delta):'和昨天的收盘价一样')+'。涨了就把金额记在涨的那一栏，跌了就记在跌的那一栏。',
    totals+'平均涨 '+money(t.up)+' 元，平均跌 '+money(t.down)+' 元。',
    '两栏合计 '+money(t.up+t.down)+' 元。用平均涨额除以这个数，再乘 100，得到 '+read(t.rsi)+'。两栏都空着或都是零时，先不算 RSI。'
  ]
}

/** @type {import('./story.js').Lab} */
function strength(state,save) {
  /** @type {HTMLElement|undefined} */
  let chart
  const initial={count:3,selected:2,high:57,close:53,mode:'high',name:'RSI',step:0,sign:0,editedHigh:false,editedClose:false,
    previewHigh:/** @type {number|undefined} */ (undefined)}
  return experiment(state,save,initial,indicatorsGaps[1],(s,change,preview)=>{
    const fourth=s.count===4, start=s.mode==='start'
    const bars=editFourth(s.previewHigh??s.high,s.close).slice(0,s.count)
    if (s.sign) bars.push(oneLater(bars.at(-1).close,s.sign))
    const data=indicators(bars)
    const i=Math.min(s.selected,bars.length-1)
    const today=data[i]
    const pick=selected=>change({selected,step:0})
    // 旧档案可能已经在第二或第三步，恢复时不把已经用过的入口藏起来。
    const moved=s.editedHigh || s.high!==57 || s.mode!=='high' || !!s.sign
    const finished=s.editedClose || s.close!==53 || !!s.sign
    const edit=(patch,focus='')=>change({editedHigh:moved,editedClose:finished,...patch,selected:3,step:0,sign:0},focus)
    if (start) {
      const first=indicators(bars,3).at(-1),other=indicators(bars,3,true).at(-1)
      const steps=[
        '前三次变化是跌 2 元、涨 4 元、涨 1 元。先各取三次平均，涨 5 ÷ 3，跌 2 ÷ 3。涨占 '+money(first.rsi)+'%。',
        '换一种算法，从第一次涨跌开始算。先记涨 0 元、跌 2 元，第二次算的时候，原来的数算两份，新加的数算一份。涨跌都变成 4 ÷ 3 元。',
        '再放进涨 1 元、跌 0 元，得到涨 11 ÷ 9、跌 8 ÷ 9。涨占 '+money(other.rsi)+'%。',
        'K 若用第一笔位置起步，第 3 天就是 100。先放 50 再算，才是 '+money(data[2].k)+'。'
      ]
      return {items:[indicatorChart({bars,selected:3,priceAxis:axis}),
        note('换成三日 RSI，只比第 4 天的结果。上面还是原来的图。'),
        pencil(steps,s.step,change),action('back','换回两日 RSI',()=>edit({mode:'high'},'start'))],
        result:'先算三次涨跌的平均数，算出的 RSI 是 '+money(first.rsi)+'。从第一次涨跌开始算，RSI 是 '+money(other.rsi)+'。两日时这两种起步在第 3 天都是 66.67。'}
    }
    const wick=fourth&&s.mode==='high'&&!s.sign?{
      index:3,min:53,max:57,onChange:high=>edit({high,editedHigh:moved || high!==57}),
      onPreview:high=>preview(high==null?{}:{previewHigh:high,selected:3,step:0})
    }:undefined
    chart=indicatorChart({bars,selected:i,priceAxis:axis,rows:[series(data,'rsi'),series(data,'k')],
      cover:fourth?0:1,compare:fourth&&i>=2&&i<=3?[2,3]:undefined,onPick:finished?pick:undefined,wick},chart)
    /** @type {HTMLElement[]} */
    const items=[chart]
    const next=row()
    next.setAttribute('role','group')
    next.setAttribute('aria-label','接着做哪一步')
    if (!fourth) items.push(note('点「再看一天」，第 4 天的方块上面才会出现能拖的细线。'))
    if (!fourth) next.append(action('tomorrow','再看一天',()=>edit({count:4},'short'),true))
    else {
      if (!moved) items.push(note('先往下拖上面那条细线，或点「把最高价降到 53」。'))
      else if (s.mode==='high') {
        const label=s.high===57?'保持最高价 57 元，改收盘价':'把最高价调回 57 元，再改收盘价'
        next.append(action('lock',label,()=>edit({mode:'close',high:57,close:53},'收盘价（元）2'),true))
      } else {
        const label=s.close===53?'回去改最高价':'把收盘价调回 53 元，再改最高价'
        next.append(action('unlock',label,()=>edit({mode:'high',high:57,close:53},'short')))
        items.push(note('第 4 天的最高价固定在 57 元。现在试着改收盘价。'))
        items.push(switches('收盘价（元）',[51,52,53,54,55,56,57],s.close,
          close=>edit({close,editedClose:finished || close!==53}),c=>String(c)))
      }
    }
    const where=today.rsv==null?'还不到三天，暂时算不出这两行。':
      '三天里的最高价是 '+money(today.high)+' 元。从最低价往上算，收盘价在这段距离的 '+read(today.rsv)+'%。'+
      '这是今天的位置。算 K 时，今天的位置算一份，昨天的 K 算两份。'+
      (i===2?'第一次还没有昨天的 K，先用 50。':'')+(i<4?'点「K」就能看每一步。':'')
    const history='收 '+money(bars[i].close)+' 元，'+(today.delta==null?'没有前一天的收盘价可以比较。':today.delta?moveText(today.delta)+'。':'和昨天的收盘价一样。')
    const result='第 '+(i+1)+' 天，'+history+where
    if (i>=2 && i<=3) {
      const work=el('div','indicator-steps')
      work.append(switches('要算哪行',['RSI','K'],s.name,name=>change({name,step:0})),
        pencil(strengthSteps(data,i,s.name),s.step,change))
      items.push(work)
    }
    if (fourth && finished) {
      next.append(action('start','换成三日 RSI，比较两种算法',()=>edit({mode:'start',high:57,close:53},'back')))
      if (s.high===57&&s.close===53) {
        const fork=branches(s.sign,sign=>change({sign,selected:sign?4:3,step:0},sign===0?'higher':sign===1?'换一种走势0':'换一种走势1'))
        if (s.sign) next.append(fork)
        else next.append(...fork.children)
      } else next.append(action('original','换回原图，看看下一天',()=>edit({mode:'high',high:57,close:53},'higher')))
    }
    if (next.childElementCount>1) next.classList.add('indicator-more')
    if (next.childElementCount) items.splice(1,0,next)
    return {items,result,formula:i<2?undefined:'RSI '+read(today.rsi)+'　K '+read(today.k)}
  },s=>s.count===4)
}

/** @type {import('./story.js').Lab} */
function sieve(state,save) {
  const initial={mode:0,index:2,visited:[],step:0,row:'d',sign:0,alone:false}
  return experiment(state,save,initial,indicatorsGaps[2],(s,change)=>{
    const divergence=s.mode===1,special=s.mode===2
    const i=special?3:divergence?5:s.index
    const bars=special?editFourth(57,57):prices.slice()
    const data=indicators(bars),today=data[i]
    const pair=divergence?diverges(s.alone?null:prices[3].close,prices[5].close,data[3].rsi,today.rsi):null
    const test=n=>divergence?pair:screen(data[n].k,data[n].d)
    const pick=index=>{
      if (index<2||index>5||special||divergence&&index!==5) return
      change({index,visited:[...new Set([...s.visited,index])],step:0,sign:0})
    }
    const fields=divergence?[series(data,'rsi')]:[series(data,'k'),series(data,special?'j':s.row)]
    if (s.sign) {
      bars.push(oneLater(54,s.sign))
      for (const field of fields) field.values.push(null)
    }
    const label=special?'单独改第 4 天的收盘价':divergence?'收盘高过上次，RSI 更低':'今天 K 高过 D'
    const isKnown=divergence||s.visited.includes(i)
    /** @type {HTMLElement[]} */
    const items=[switches('一次选一个条件',[0,1,2],s.mode,mode=>change({...initial,mode,index:mode?5:2,visited:s.visited}),
      n=>['K 高过 D','收盘价更高，RSI 更低','把第 4 天收盘价改成 57 元'][n])]
    if (!divergence && !special) items.push(switches('第二行显示哪条线',['d','j'],s.row,r=>change({row:r,step:0}),v=>v==='d'?'慢线 D':'放大差距的 J'))
    const first=s.alone?5:0
    items.push(indicatorChart({bars:bars.slice(first),selected:i-first,priceAxis:axis,
      rows:fields.map(field=>({...field,values:field.values.slice(first),min:0,max:field.label==='J'?120:100})),
      compare:divergence&&!s.alone?[3,5]:undefined}))
    if (special) {
      items.push(pencil(['只把这天的收盘价改成 57 元，正好是最高价。新的 K 是 '+money(today.k)+'。',
        '昨天的 D 算两份，今天的 K 算一份。三份取平均，今天的 D 是 '+money(today.d)+'。',
        'J＝3 × K − 2 × D，用没取整的值算得 '+money(today.j)+'。'],s.step,change))
      return {items,result:'J 到了 '+money(today.j)+'。超过 100 的部分也算在内。我们只算到改价的这一天，原来选出的日期不变。'}
    }
    const days=(divergence?[5]:[2,3,4,5]).map(index=>({
      index,label:'第 '+(index+1)+' 天',status:(!divergence&&!s.visited.includes(index))||test(index)==null?
        /** @type {const} */ ('pending'):test(index)?/** @type {const} */ ('kept'):/** @type {const} */ ('rejected')
    }))
    items.push(indicatorSieve({label,days,selected:i,onPick:pick}))
    if (divergence) items.push(action('alone',s.alone?'放回第 4 天的读数':'只看今天',()=>change({alone:!s.alone,sign:0})))
    else items.push(pencil(['第一次算 D 时先用 50。把上一次的 D 值 '+money(today.oldD)+' 算两份。',
      '再加今天的 K '+money(today.k)+'，合计除以 3，D 约为 '+money(today.d)+'。',
      '把 K 和 D 的差放大，J＝3 × K − 2 × D。点“放大差距的 J”看这一行。'],s.step,change))
    if (isKnown&&!s.alone) items.push(branches(s.sign,sign=>change({sign}),'再过一天'))
    const why=divergence?'收盘从 53 元到 54 元，RSI 从 75 到 '+money(today.rsi)+'。':
      'K '+money(today.k)+(today.k>today.d?' 高过 ':' 没高过 ')+'D '+money(today.d)+'。'
    const result=!isKnown?'点一个日期，看看这一天符不符合条件。':s.alone?'少了第 4 天的收盘价和 RSI。点「放回第 4 天的读数」，就能一起看了。':
      '第 '+(i+1)+' 天'+(test(i)?'留下':'不留')+'。'+why
    return {items,result,formula:s.sign?'第 7 天收 '+money(bars.at(-1).close)+' 元。原来选出的日期不变。':undefined}
  },s=>s.mode!==0||s.visited.length>0)
}

const samples=[[50,50,50,54],[50,50,50,50],[50,50,50,46],[54,50,50,50],[50,50,50]]
const labels=['最后一天收盘 54 元','最后一天收盘 50 元','最后一天收盘 46 元','第一天就多 4 元','只到第 3 天']
const relation=(close,label,average)=>close===average?'和 '+label+' 正好相等':'在 '+label+(close>average?' 上方':' 下方')

/** @type {import('./story.js').Lab} */
function portions(state,save) {
  const initial={example:0,stage:0,opened:0,sign:0}
  return experiment(state,save,initial,indicatorsGaps[3],(s,change)=>{
    const closes=samples[s.example]
    const data=weighted(closes)
    const t=data.at(-1),last=closes.at(-1)
    /** @type {HTMLElement[]} */
    const items=[selectOne('只改一天的收盘价',[0,1,2,3,4],s.example,example=>change({...initial,example}),i=>labels[i])]
    const bars=closeBars(closes).map((bar,i)=>({...bar,label:'第'+(i+1)+'天'}))
    if (s.sign) bars.push(oneLater(last,s.sign))
    const measure=s.stage===1?{index:bars.length-1,from:t.old,to:t.expma,label:'昨天的均线在 '+money(t.old)+' 元。今天往收盘价的方向走一半，到 '+money(t.expma)+' 元。'}:undefined
    const lines=[]
    if (s.stage) lines.push(line('EXPMA',data.map(d=>d.expma)))
    if (s.stage===3&&t.bbi!=null) lines.push(line('BBI',data.map(d=>d.bbi)))
    if (s.stage!==2) items.push(indicatorChart({bars,selected:closes.length-1,priceAxis:{min:45,max:56,ticks:[46,50,54]},
      priceMeasure:measure,lines}))
    const diff=last-t.old
    if (!s.stage) {
      items.push(action('split',s.example===0?'点开今天多出来的 4 元':'先看均线今天走了多远',()=>change({stage:1}),true))
      return {items,result:'从第一天开始，每天的收盘价依次是 '+closes.join('、')+' 元。'}
    }
    if (s.stage===1) {
      items.push(action('four','把同一笔变化放进四个框',()=>change({stage:2}),true))
      return {items,formula:'今天的收盘价减去昨天的均价，等于 '+money(diff,2,true)+' 元。只取这个差的一半，均线就移动了 '+money(diff/2,2,true)+' 元。',
        result:'这条叫指数移动平均线，记作 EXPMA。第一天用收盘价，以后每天把当天的收盘价和昨天的均价各算一半。'}
    }
    if (s.stage===2) {
      items.push(indicatorWindows({closes,averages:t.averages,opened:s.opened,onOpen:i=>change({opened:i+1})}))
      if (s.opened===closes.length) items.push(action('close','合上四个框，比较两条线',()=>change({stage:3}),true))
      const share=s.opened?'今天的收盘价在这个框里占 '+s.opened+' 份中的 1 份。':'这四个框最右边都是今天，点第一个框看看。'
      return {items,formula:s.opened?closes.slice(-s.opened).join(' ＋ ')+'，合计除以 '+s.opened+' 得 '+money(t.averages[s.opened-1])+' 元。':'',
        result:share+(closes.length<4?'要算第四个框里的均价还少一天。':'四个均价再平均，叫多空指标，记作 BBI。')}
    }
    items.push(action('review','再翻一次四个框',()=>change({stage:2,opened:0,sign:0})))
    if (s.example===0) items.push(branches(s.sign,sign=>change({sign}),'明天'))
    const memory=s.example===3?'第一天多出的 4 元，到今天只影响这条线 4 ÷ 8 元。四个框里，只有算四天均价的框还用到第一天。':
      t.bbi==null?'还不到四天，暂时画不出 BBI。':'先保留每个框里没取整的均价，再把这四个均价加起来除以 4。'
    return {items,formula:memory,result:'收 '+money(last)+' 元，'+relation(last,'EXPMA',t.expma)+'。'+
      (t.bbi==null?'':relation(last,'BBI',t.bbi)+'。')+(s.sign?'假设明天的收盘价是 '+money(last+s.sign)+' 元。':'')}
  },s=>s.stage>0)
}

function bandSteps(t) {
  return [
    '三天的收盘价是 '+t.closes.join('、')+' 元，平均 '+money(t.middle)+' 元。这就是带子中间。',
    '每天的收盘价减去均价，再自己乘自己，得 '+t.squared.join('、')+'。三项合计 '+t.squared.reduce((a,b)=>a+b)+'，再除以 3。',
    '找一个非负数，自己乘自己刚好是上一步的平均。这个数叫标准差。这里约为 '+money(t.width)+' 元。',
    '从中线往下和往上各留一个标准差。下边 '+money(t.lower)+' 元，上边 '+money(t.upper)+' 元。这圈叫布林线，写作 BOLL。'
  ]
}
function distanceSteps(t) {
  return [
    '把每天的最高价、最低价和收盘价加起来除以 3，算出当天的代表价。这里最高价和最低价各比收盘价高、低半元，所以代表价正好等于收盘价。',
    '三天代表价平均 '+money(t.average)+' 元。离它的距离只量长短，依次是 '+t.typical.map(v=>Math.abs(v-t.average)).join('、')+' 元，平均约 '+money(t.deviation)+' 元。',
    t.cci==null?'平均距离为零，除不了，这一格留空。':
      '拿今天的偏差 '+money(t.offset)+' 元，除以平均距离的 0.015 倍，得到 '+read(t.cci)+'。0.015 只是换刻度。'
  ]
}

/**
 * 只给独立练习用。草稿格不参与交卷，也不占用作答和补考的存档。
 * @param {HTMLFormElement} form
 */
export function showVarianceDraft(form) {
  const draft=el('details','terms variance-draft')
  const grid=el('table')
  grid.setAttribute('aria-label','三天的偏差计算')
  const days=['第 1 天','第 2 天','第 3 天']
  const head=grid.createTHead().insertRow()
  head.insertCell()
  for (const day of days) {
    const heading=el('th','',day)
    heading.scope='col'
    head.append(heading)
  }
  const body=grid.createTBody()
  const offsets=body.insertRow()
  const offsetLabel=el('th','','偏差（元）')
  offsetLabel.scope='row'
  offsets.append(offsetLabel)
  for (const offset of ['−1','0','+1']) offsets.insertCell().textContent=offset
  for (const step of ['平方后','去掉负号后']) {
    const line=body.insertRow()
    const label=el('th','',step)
    label.scope='row'
    line.append(label)
    for (const day of days) {
      const field=el('label','widget-number-field')
      const input=el('input','widget-number-input')
      input.inputMode='decimal'
      input.autocomplete='off'
      input.setAttribute('aria-label',day+' '+step)
      input.setAttribute('form','')
      field.append(input)
      line.insertCell().append(field)
    }
  }
  const hint=note('先找布林线用的那一列。')
  hint.setAttribute('role','status')
  const pick=selectOne('布林线上边先用哪列',[-1,0,1,2],-1,i=>{
    hint.textContent=[
      '最高价只告诉你当天最高到了哪里。算布林线要用收盘价。算 CCI 时才要用到最高价、最低价和收盘价。',
      '对，先用收盘价算布林线的上边。算 CCI 时，要把每天的最高价、最低价和收盘价加起来除以三。这道题里，每天算出的平均数恰好都等于当天的收盘价。',
      '最高价减去最低价，只能告诉你这两个价格相差多少。这个差不能代替收盘价。'
    ][i]??'先找布林线用的那一列。'
    grid.hidden=i!==1
  },i=>['先选一列','最高价','收盘价','最高减最低'][i+1])
  grid.hidden=true
  draft.append(el('summary','','计算草稿（选填）'),pick,hint,grid,
    note('平方后那行取平均，开平方，再加均价就得到上边。'),
    note('去掉负号那行取平均就能算 CCI，不用开平方。'),
    note('再看示范的 47、51、52 元。偏差是 −3、1、2。平方后是 9、1、4，去掉负号后是 3、1、2。'))
  form.querySelector(':scope > .number-columns')?.before(draft)
}

/** @type {import('./story.js').Lab} */
function bands(state,save) {
  const initial={sample:0,other:1,face:'boll',step:0,sign:0}
  return experiment(state,save,initial,indicatorsGaps[4],(s,change)=>{
    const t=bandFor(spreads[s.sample])
    const original=bandFor(spreads[s.other])
    const boll=s.face==='boll'
    const close=t.closes.at(-1)
    const sample=n=>change({sample:n,other:s.sample===n?s.other:s.sample,step:0,sign:0})
    /** @type {HTMLElement[]} */
    const items=[indicatorBand({...t,original,face:boll?'boll':'cci'}),

      switches('换一组前两天的收盘价',[0,1],s.sample,sample,n=>n?'前两天分别收在 47 元和 51 元':'前两天分别收在 48 元和 50 元'),
      row(action('still','三天都收在 50 元',()=>sample(2)),action('low','把最后一天的收盘价调低',()=>sample(3))),
      row(action('flip',boll?'翻面看 CCI':'翻回去看布林线',()=>change({face:boll?'cci':'boll',step:0}),true),
        pencil(boll?bandSteps(t):distanceSteps(t),s.step,change)),
      branches(s.sign,sign=>change({sign}))]
    const later=s.sign?'假设下一天收在 '+money(close+s.sign)+' 元。今天算出的数不会变。':''
    const result=boll?'今天的收盘价离中线 '+money(Math.abs(t.offset))+' 元。从中线到这一边的距离是 '+money(t.width)+' 元。'+
      (t.location==='碰到'?'收盘价正好碰到边。':'收盘价在带子'+t.location+'。'):
      t.cci==null?'三天都一样，分母是零，CCI 暂不算。':'用三天的平均距离来算，CCI 是 '+money(t.cci)+'。'
    return {items,result,formula:later}
  })
}

/** @type {import('./story.js').Lab} */
function twice(state,save) {
  const initial={stage:0,count:3,selected:2,other:false,double:true,step:0}
  return experiment(state,save,initial,indicatorsGaps[5],(s,change)=>{
    const closes=twoSpeeds.slice(0,s.count)
    if (s.other) closes[4]=46
    const data=differences(closes),i=s.selected,t=data[i]
    const pick=selected=>change({selected,step:0})
    const bars=closeBars(closes).map((bar,i)=>({...bar,label:'第'+(i+1)+'天'}))
    const column=name=>data.map(value=>value[name])
    /** @type {HTMLElement[]} */
    const items=[indicatorDifference({bars,selected:i,stage:/** @type {0|1|2} */ (s.stage),onPick:pick,
      fast:column('fast'),slow:column('slow'),dif:column('dif'),dea:column('dea'),histogram:column(s.double?'histogram':'gap')})]
    const price='第 '+(i+1)+' 天收 '+money(closes[i])+' 元。'
    const comparison=t.above?'快线在上。':t.dif===0?'快慢线重合。':'快线还在慢线下。'
    if (s.stage===0) {
      items.push(action('difference','量一量快线和慢线差几元',()=>change({stage:1}),true))
      return {items,result:price+'两条都从第一天收盘起，快线每天走一半，慢线走三分之一。'}
    }
    if (s.stage===1) {
      items.push(action('again','把这个差和它的平均数比一比',()=>change({stage:2}),true))
      return {items,result:price+'快线减慢线为 '+money(t.dif)+' 元。这一格叫 DIF。'+comparison}
    }
    items.push(switches('柱的画法',[false,true],s.double,double=>change({double,step:0}),v=>v?'把差放大到两倍再画':'按实际的差来画'))
    if (s.count===3) items.push(action('add','走到第 4 天',()=>change({count:4,selected:3,step:0}),true))
    else {
      items.push(switches('第 5 天收盘',[false,true],s.count===4?null:s.other,
        other=>change({other,count:5,selected:4,step:0}),other=>other?'又跌到 46 元':'再涨到 50 元'))
      if (s.count>4) {
        const days=row(action('four','回到第 4 天',()=>change({other:false,count:4,selected:3,step:0})))
        if (s.count===5&&!s.other) days.append(action('six','看原图第 6 天',()=>change({count:6,selected:5,step:0})))
        items.push(days)
      }
    }
    items.push(pencil([
      '快线减去慢线，DIF 约为 '+money(t.dif)+' 元。想知道哪条线高，看看 DIF 比零大还是小。',
      i?'给昨天的平均 '+money(t.old)+' 元和今天的差各一半，得到新的差值平均，叫 DEA，约 '+money(t.dea)+' 元。':'两条线从同一点起步，DIF 和它的平均 DEA 都从零开始。',
      '从今天的 DEA 量到 DIF，约 '+money(t.gap,2,true)+' 元。以零为起点画'+(s.double?'两倍':'原差')+'，柱为 '+money(s.double?t.histogram:t.gap,2,true)+' 元。'
    ],s.step,change))
    const crossed=t.crosses?'今天的差从下往上穿过了它的平均线。':t.gap===0?'今天的差刚好等于它的平均数，柱子高度是零。':
      '今天的差在它自己的平均'+(t.gap>0?'上方。':'下方。')
    return {items,result:price+crossed+comparison,formula:'柱子高度是零时，DIF 和 DEA 相等。'}
  },s=>s.stage===2)
}

/** @type {Record<number,import('./story.js').Lab>} */
export const indicatorsLab={1:strength,2:sieve,3:portions,4:bands,5:twice}
