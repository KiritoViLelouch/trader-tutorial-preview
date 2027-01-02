import {showLabReadings} from './lab-readings.js'
import {action,switches} from './experiment.js'
import {pairStart,showPair} from './combinations.js'
import {el,button} from './dom.js'
import {marketChart} from './market-chart.js'
import {oneLater} from './chart-data.js'
import {money} from './numbers.js'
import {selectOne,branches} from './chart-tools.js'
import {startFilter,names,example,filtered,matches} from './candle-names.js'

export const bookStart={filter:startFilter,page:0,entry:'',later:0}

const hangingName='上吊阳线'

/** 同一把样本尺，开收不等时不让“零”假扮极短。筛选可多选候选，图只画当前样本。
 * @param {typeof bookStart} state @param {(patch:Partial<typeof bookStart>,focus?:string)=>void} change
 * @returns {import('./experiment.js').Drawing} */
export function bookPage(state,change) {
  const {filter,page,entry,later}=state
  const update=patch=>change({filter:{...filter,...patch},entry:'',page:0,later:0})
  const controls=el('div','candle-filters')
  controls.setAttribute('role','group')
  controls.setAttribute('aria-label','按开盘价、收盘价和影线找 K 线')
  const direction=selectOne('收盘价和开盘价比，哪个高？',[2,1,-1,0],filter.direction,value=>{
    const length=value===0?0:value!==2 && !filter.length?-1:filter.length
    update({direction:value,length})
  },v=>v===2?'不比开盘和收盘':v===1?'收盘高于开盘':v===-1?'收盘低于开盘':'开盘和收盘同价')
  const size=selectOne('实体有多长？',[-1,0,.2,1,3],filter.length,length=>update({length}),
    v=>v<0?'实体多长都行':v===0?'实体长 0 元':v===.2?'实体长 0.2 元':v===1?'实体长 1 元':'实体长 3 元')
  const tail=(side,value,choose)=>selectOne(side+'影线有多长？',[-1,0,1,3],value,choose,
    n=>n<0?'不看'+side+'影线':n===0?'没有'+side+'影线':side+'影线长 '+n+' 元')
  controls.append(direction,size,tail('上',filter.up,up=>update({up})),tail('下',filter.down,down=>update({down})))
  const {conflict,shape,entries}=filtered(filter)
  function choose(name) {
    const item=names.find(x=>x.name===name)
    if (!item) {
      change({entry:'',page:0,later:0})
      return
    }
    const {delta,upper,lower}=item
    change({filter:{direction:Math.sign(delta),length:Math.abs(delta),up:upper,down:lower},
      entry:name,page:0,later:0},'按名字找 K 线')
  }
  const reverse=selectOne('按名字找 K 线',['',...names.map(e=>e.name)],entry,choose,v=>v||'按名字找一根 K 线…')
  if (conflict) return {items:[controls,reverse,action('size','不再限制实体长度',()=>update({length:-1}))],
    result:'这两个条件有冲突。开盘价和收盘价一样，实体才是一横。点「不再限制实体长度」再试。'}
  const sample=example(shape)
  const chart=marketChart({bars:[sample,...later?[oneLater(sample.close,later)]:[]],selected:0,
    priceRange:{min:43,max:57,ticks:[44,47,50,53,56]},part:shape.lower?'lower':shape.upper?'upper':'body',
    title:entry===hangingName?hangingName+'的形状':entry||'这一天开盘价是 50 元',volume:false,reads:['high','low','close']})
  const list=el('div','candle-hits')
  list.setAttribute('role','group')
  list.setAttribute('aria-label','选一个名字，看看它长什么样')
  const perPage=3
  for (const item of entries.slice(page*perPage,page*perPage+perPage)) {
    const name=action('name-'+item.name,item.name,()=>choose(item.name))
    name.setAttribute('aria-pressed',String(entry===item.name))
    name.append(el('small','',item.note))
    list.append(name)
  }
  if (entries.length>perPage) {
    const count=Math.ceil(entries.length/perPage)
    list.append(action('names','翻到下一页（现在是第 '+(page+1)+' 页，共 '+count+' 页）',()=>change({page:(page+1)%count})))
  }
  const exact=matches(shape).map(e=>e.name===hangingName?hangingName+'（还要看前面是否涨过）':e.name)
  const text='实体长 '+money(Math.abs(shape.delta))+' 元。'+(shape.upper||shape.lower?
    '上影线长 '+money(shape.upper)+' 元，下影线长 '+money(shape.lower)+' 元。':'上面和下面都没有影线。')
  const result=!shape.delta && !shape.upper && !shape.lower?'全天同价，画出来只有一横。这里不把它叫作 T 形线或十字线。':
    text+(exact.length?'小册子里叫它'+(/^[A-Za-z]/.test(exact[0])?' ':'')+exact.join('、')+'。':'小册子里没有给这个形状单独起名。')
  return {items:[controls,chart,reverse,list,branches(later,value=>change({later:value}))],
    result:result+(later?'这样走，第二天收盘价是 '+money(sample.close+later)+' 元。':'')}
}

/** 查阅不离开课文窗，关闭时还原原来的滚动位置与键盘焦点。
 * @param {{book?:typeof bookStart,pair?:typeof pairStart,combos?:boolean}} state @param {()=>void} save */
export function lookup(state,save,explainLeads=false) {
  const host=el('span','book-launch')
  const panel=el('dialog','candle-dictionary')
  panel.setAttribute('aria-label','K 线小册子')
  const body=el('div','bench bench-surface')
  const caption=el('div','candle-dictionary-top')
  const close=button('回到原处',()=>panel.close())
  caption.append(el('strong','','K 线小册子'),close)
  panel.append(caption)
  if (explainLeads) panel.append(el('p','note',
    '点「看相邻几根 K 线」，在菜单里选「高位切入线」。看完点「回到原处」，再到原图下面点「前面先跌了一段」或「前面先涨了一段」。'))
  panel.append(el('small','note','模拟数据。这里用元来量长短，只是为了方便你在小册子里找图。'),body)
  function paint(focus='') {
    const nextFocus=()=>document.activeElement instanceof HTMLElement?document.activeElement.dataset.focus:''
    const tabs=switches('想看哪种 K 线？',[false,true],!!state.combos,combos=>{
      state.combos=combos
      save()
      paint(nextFocus())
    },v=>v?'看相邻几根 K 线':'看一根 K 线')
    const {items,result}=state.combos?showPair(state.pair??pairStart,patch=>{
      state.pair={...(state.pair??pairStart),...patch}
      save()
      paint(nextFocus())
    }):bookPage(state.book??bookStart,(patch,key)=>{
      state.book={...(state.book??bookStart),...patch}
      save()
      paint(key || nextFocus())
    })
    const readout=el('p','dictionary-result',result)
    readout.setAttribute('role','status')
    body.replaceChildren(tabs,...items,readout,action('reset-book','把小册子翻回最开始的例子',()=>{
      state.book=bookStart
      state.combos=false
      state.pair=pairStart
      save()
      paint('收盘价和开盘价比，哪个高？')
    }))
    showLabReadings(body)
    if (focus) {
      const next=Array.from(body.querySelectorAll('[data-focus]')).find(n=>n.getAttribute('data-focus')===focus)
      if (next instanceof HTMLElement) next.focus({preventScroll:true})
    }
  }
  const start=button('查 K 线小册子',()=>{
    paint()
    panel.showModal()
    panel.scrollTop=0
  },'book-trigger')
  panel.onclose=()=>start.focus({preventScroll:true})
  host.append(start,panel)
  return host
}
