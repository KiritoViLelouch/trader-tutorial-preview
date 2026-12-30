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
  controls.setAttribute('aria-label','按形状筛选')
  const direction=selectOne('收盘方向',[2,1,-1,0],filter.direction,value=>{
    const length=value===0?0:value!==2 && !filter.length?-1:filter.length
    update({direction:value,length})
  },v=>v===2?'方向不限':v===1?'收高':v===-1?'收低':'开收相等')
  const size=selectOne('实体长度',[-1,0,.2,1,3],filter.length,length=>update({length}),
    v=>v<0?'长度不限':v===0?'横 · 0':v===.2?'极短 · 0.2':v===1?'短 · 1':'长 · 3')
  const tail=(side,value,choose)=>selectOne(side+'影',[-1,0,1,3],value,choose,
    n=>side+(n<0?'影不限':n===0?'无':'有 · '+n))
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
      entry:name,page:0,later:0},'从名字找')
  }
  const reverse=selectOne('从名字找',['',...names.map(e=>e.name)],entry,choose,v=>v||'从名字找一根图…')
  if (conflict) return {items:[controls,reverse,action('size','清掉长度条件',()=>update({length:-1}))],
    result:'方向和实体长度冲突。开收相同才画横，清掉长度条件再查。'}
  const sample=example(shape)
  const chart=marketChart({bars:[sample,...later?[oneLater(sample.close,later)]:[]],selected:0,
    priceRange:{min:43,max:57,ticks:[44,47,50,53,56]},part:shape.lower?'lower':shape.upper?'upper':'body',
    title:entry===hangingName?hangingName+'的形状':entry||'样本开 50 元',volume:false,reads:['high','low','close']})
  const list=el('div','candle-hits')
  list.setAttribute('role','group')
  list.setAttribute('aria-label','在符合条件的名称里选一根')
  const perPage=3
  for (const item of entries.slice(page*perPage,page*perPage+perPage)) {
    const name=action('name-'+item.name,item.name,()=>choose(item.name))
    name.setAttribute('aria-pressed',String(entry===item.name))
    name.append(el('small','',item.note))
    list.append(name)
  }
  if (entries.length>perPage) {
    const count=Math.ceil(entries.length/perPage)
    list.append(action('names','换一页 '+(page+1)+' / '+count,()=>change({page:(page+1)%count})))
  }
  const exact=matches(shape).map(e=>e.name===hangingName?hangingName+'（还要看前面是否涨过）':e.name)
  const text='实体 '+money(Math.abs(shape.delta))+' 元，'+(shape.upper||shape.lower?
    '上影 '+money(shape.upper)+' 元，下影 '+money(shape.lower)+' 元。':'上下都没伸出。')
  const result=!shape.delta && !shape.upper && !shape.lower?'全天同价，画一横，不硬叫 T 形或十字。':
    text+(exact.length?'这根可查'+(/^[A-Za-z]/.test(exact[0])?' ':'')+exact.join('、')+'。':'本册没有单列这个样子。')
  return {items:[controls,chart,reverse,list,branches(later,value=>change({later:value}))],
    result:result+(later?'这条路次日收 '+money(sample.close+later)+' 元。':'')}
}

/** 查阅不离开课文窗，关闭时还原原来的滚动位置与键盘焦点。
 * @param {{book?:typeof bookStart,pair?:typeof pairStart,combos?:boolean}} state @param {()=>void} save */
export function lookup(state,save) {
  const host=el('span','book-launch')
  const panel=el('dialog','candle-dictionary')
  panel.setAttribute('aria-label','K 线小册子')
  const body=el('div','bench bench-surface')
  const caption=el('div','candle-dictionary-top')
  const close=button('回到原处',()=>panel.close())
  caption.append(el('strong','','K 线小册子'),close)
  panel.append(caption,el('small','note','模拟数据 · 这把尺只供本册选样，长度用元。'),body)
  function paint(focus='') {
    const nextFocus=()=>document.activeElement instanceof HTMLElement?document.activeElement.dataset.focus:''
    const tabs=switches('查哪一页',[false,true],!!state.combos,combos=>{
      state.combos=combos
      save()
      paint(nextFocus())
    },v=>v?'相邻组合':'单根形状')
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
    body.replaceChildren(tabs,...items,readout,action('reset-book','重置小册子',()=>{
      state.book=bookStart
      state.combos=false
      state.pair=pairStart
      save()
      paint('收盘方向')
    }))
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
