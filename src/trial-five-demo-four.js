import {el} from './dom.js'
import {decide} from './dialog.js'
import {demoFile,readDemo,replay} from './trial-five-math.js'
import {action,actions,fact,facts,field,finish,fmt,message,panel,signed,swap,view} from './trial-five-demo-common.js'

const scheme = 's5-demo-copy'
const maxSize = 64*1024

/** @param {string} filename @param {string} body */
function download(filename,body) {
  const objectUrl = URL.createObjectURL(new Blob([body],{type:'application/json;charset=utf-8'}))
  const link = el('a')
  link.href = objectUrl
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(objectUrl),5000)
}

/** @param {import('./trial-frame.js').TrialContext} ctx */
export function demo(ctx) {
  const d = ctx.state.demo ??= {stage:'phone',rows:[],preview:null,error:'',duplicate:false,damaged:false,finished:false,exported:false}
  const root = panel('换一部手机，把练习账接着记')
  const host = el('div')
  root.append(host)
  const market = ctx.market==='A'?'A 股':'美股'
  const zone = ctx.market==='A'?'当地交易日':'美东当地日期'
  const money = n => fmt(n)+' '+ctx.unit
  const persist = () => {ctx.save();swap(host,render())}
  const raw = () => JSON.stringify({type:scheme,version:1,market:ctx.market,unit:ctx.unit,payload:demoFile()},null,2)
  let readAttempt = 0

  /** @param {string} text */
  function preview(text) {
    try {
      if (text.length>maxSize) throw Error('这个文件太大，打不开。请选刚才存下来的示范账。')
      let decoded
      try {decoded=JSON.parse(text)} catch {
        d.damaged = true
        throw Error('这个文件读到开头就坏了。请换一份刚才存好的账。')
      }
      if (decoded?.type!==scheme) throw Error('这个文件开头没有示范账的标记。请选刚才存好的账。')
      if (decoded.version!==1) throw Error('这个示范账的版本打不开。请用这一节重新存一份。')
      if (decoded.market!==ctx.market||decoded.unit!==ctx.unit) throw Error('这份账用的是另一个市场或币种。请换同一条路线存下来的账。')
      if (typeof decoded.payload!=='string') throw Error('这个文件里面没有账。请换一份完整的示范账。')
      const checked = readDemo(decoded.payload)
      const conflict = checked.find(row=>{
        const old=d.rows.find(x=>x.week===row.week)
        return old && JSON.stringify(old)!==JSON.stringify(row)
      })
      const fresh = checked.filter(row=>!d.rows.some(old=>old.week===row.week))
      d.preview={rows:checked,newWeeks:fresh.length,conflict:conflict?.week??0}
      d.error=''
      d.stage='preview'
    } catch (err) {
      d.preview=null
      d.error=err instanceof Error?err.message:'这份账打不开。请换一份刚才保存的完整文件。'
      d.stage='new'
    }
    persist()
  }

  function phone() {
    const body = view('先把旧手机的账存一份','先下载一份示范账文件。自己的账可能有私人想法，下载后留在自己的设备上。')
    body.append(facts(fact('旧手机的账记到了哪周','第 5 周'),fact('市场与币种',market+' · '+ctx.unit),fact('你的账到第 5 周一共值多少',money(replay()[4].total))))
    const transfer = action('recover-download','下载旧手机的示范账',()=>{
      download('s5-demo-'+ctx.market+'.json',raw())
      d.exported=true;persist()
    },!d.exported)
    body.append(actions(transfer,...(d.exported?[action('recover-new-phone','到新手机上打开示范账',()=>{d.stage='new';persist()},true)]:[])))
    return body
  }

  function newPhone() {
    const seen = d.rows.length
    const body = view(seen ? '新手机上已有 '+seen+' 周账' : '新手机上还没有这本账',
      seen?'再打开同一个文件，看看会不会重复添上几周。':'选旧手机下载的文件。先看看里面的账，再决定要不要加进来。')
    if (d.error) body.append(message(d.error,true))
    const file = el('input')
    file.type='file'
    file.accept='.json,application/json'
    file.dataset.s5dField='recovery-file'
    file.addEventListener('change',async()=>{
      const current = ++readAttempt
      const picked = file.files?.item(0)
      if (!picked) return
      try {
        if(picked.size>maxSize) throw Error('这个文件太大，打不开。请选刚才下载的示范账。')
        const data = await picked.text()
        if(current===readAttempt&&file.isConnected)preview(data)
      } catch (err) {
        if(current!==readAttempt||!file.isConnected)return
        d.error=err instanceof Error?err.message:'这份账打不开。请选另一份完整文件。'
        persist()
      }
    })
    body.append(field('选择刚才下载的账本文件',file))
    const picks = [
      action('recover-sample','直接打开刚才保存的示范账',()=>preview(raw()),!seen),
      action('recover-damaged','试着打开一份坏掉的账本文件',()=>preview('{"type":')),
    ]
    if (seen && d.duplicate && d.damaged) picks.push(action('recover-gap','从最早漏掉的一周开始补',()=>{
      d.error='';d.stage='gap';persist()
    },true))
    if(!seen) picks.push(action('recover-old-phone','回旧手机',()=>{d.stage='phone';d.error='';persist()}))
    body.append(actions(...picks))
    if(seen && (!d.duplicate||!d.damaged)) {
      body.append(el('p','s5d-note','请'+(!d.duplicate?'再打开一次刚才那份账':'试着打开一份坏掉的文件')+'，看看新手机上已经有的记录还在不在。'))
    }
    return body
  }

  function filePreview() {
    const p = d.preview
    const latest = p.rows.at(-1)
    const body = view('先看两本账用的是不是同一份记录','页面已经把模拟记录重新算过一遍。点确认前，新手机上的记录还在原处。')
    body.append(facts(fact('市场与币种',market+' · '+ctx.unit),fact('这份账从哪周写到哪周','提前写好第一张单，从第 1 周到第 '+latest.week+' 周记账'),
      fact('文件里一共有几周',String(p.rows.length)),fact('你的账最后一共值多少',money(latest.total)),fact('只买基金的账最后一共值多少',money(latest.benchmark)),
      fact('还有哪些周没记','第 6 和第 7 周漏记，第 8 周还没对。'),fact('两边有没有不同的记录',p.conflict?'第 '+p.conflict+' 周的内容不一致':'无'),
      fact('这次会添上几周',p.newWeeks+' 周')))
    const cancel = ()=>{d.preview=null;d.stage='new';persist()}
    if(p.conflict) {
      body.append(message('两份账有一周对不上，先把两份都留下。点“取消，先保留两份”，查清那一周再继续。',true),actions(action('recover-cancel','取消，先保留两份',cancel)))
      return body
    }
    const confirmation = decide('确认，把新增周数加进新手机',()=>{
      if(!p.newWeeks)d.duplicate=true
      d.rows=[...d.rows,...p.rows.filter(row=>!d.rows.some(old=>old.week===row.week))]
      d.lastImport='这次添了 '+p.newWeeks+' 周。新手机现在有 '+d.rows.length+' 周的账。'
      d.preview=null;d.stage='imported';persist()
    },'取消，先保留两份',cancel)
    const [accept,refuse] = confirmation.querySelectorAll('button')
    accept.dataset.s5dAction='recover-apply'
    refuse.dataset.s5dAction='recover-cancel'
    body.append(confirmation)
    return body
  }

  function imported() {
    const body = view('已把示范账打开在新手机上',d.lastImport)
    const old = action('recover-repeat','再试一次打开账本文件',()=>{d.stage='new';persist()},!d.duplicate)
    body.append(message('第 5 周末，你的账值 '+money(replay()[4].total)+'。只买基金的账值 '+money(replay()[4].benchmark)+'。'))
    body.append(actions(old,...(d.duplicate&&d.damaged?[action('recover-gap','从最早漏掉的一周开始补',()=>{d.stage='gap';persist()},true)]:[])))
    return body
  }

  function gap() {
    const week = d.rows.length+1
    const info = replay()[week-1]
    const last = d.rows.at(-1)
    if (week>8) return recovered()
    const start = week===6?'上次记到了第 5 周。第 6 和第 7 周漏了，先补第 6 周。':
      week===7?'第 6 周已经按记录算了一遍。第 7 周没有提前写好的单，先看那天的价格。':'漏的两周都标出来了。现在记第 8 周，今天写的决定从第 9 周开始用。'
    const body = view('查第 '+week+' 周',start)
    body.append(facts(fact('上次持有',fmt(last.qty)+' 股'),fact('卖掉后还没到账的钱',money(last.unsettled)),
      fact('先看看什么时候要停手','从最高的时候跌了 8% 就先不再买。'),fact('提前写好的单子',week===6?'第 5 周写了继续持有。':'没有找到提前写好的单。'),
      fact('来源','模拟交易所 · '+zone+' · 当周普通收盘')))
    body.append(facts(fact('你跟踪的股票每股收盘价',money(info.price)),fact('对照基金每份收盘价',money(info.basePrice)),
      fact('实际收到的分红',money(info.dividend))))
    const save = action('recover-fill-'+week,week===6?'照写好的单子重算，记为后来补的':week===7?'补上两个价格，留下没提前写单的记录':'记今天的两个价格，留下没提前写单的记录',()=>{
      d.rows.push({...info,recoveredAt:new Date().toISOString(),status:week===8?'按时':'补记',signedBefore:week===6})
      persist()
    },true)
    body.append(message(week===6?'第 5 周写好的单子可以用来重算第 6 周。今天找到的记录看不出当时有没有照做。':
      '没有提前写好的单子，这周就不补做买卖。原来持有的按那周价格记。该卖却没卖的话，把这次大的破例单独记下。'),actions(save))
    if(week>6)body.append(el('p','s5d-note','已补第 '+(week-1)+' 周 · 本人 '+money(last.total)+' · 基准 '+money(last.benchmark)))
    return body
  }

  function recovered() {
    const body = view('补完以后，再看两本账最后各值多少','第 6 和第 7 周是后来补的。第 8 周你按时记了账，当周没有提前写好的单子。')
    const past=d.rows.at(-1)
    const attended = d.rows.filter(row=>(row.status??'按时')==='按时').length
    const followed = d.rows.filter(row=>!row.recoveredAt).length
    const total = d.rows.length
    body.append(facts(fact('旧手机的账','5 周'),fact('新手机补完的账',total+' 周'),fact('有几周按时记账',attended+'／'+total+' · '+fmt(attended/total*100)+'%'),
      fact('最多有几周是按时照写过的单子做',followed+'／'+total+' · '+fmt(followed/total*100)+'%'),
      fact('你的账最后一共值多少',money(past.total)),fact('只买基金的账最后一共值多少',money(past.benchmark)),fact('你的账比只买基金的多或少多少',signed(past.diff)+' '+ctx.unit)))
    body.append(el('p','s5d-note','第一个月的账在第 5 周对过，沿用旧手机留下的记录。第二次要到第 9 周才对。'))
    const check = action('recover-compare','下载新手机上核对好的账',()=>{
      download('s5-demo-check-'+ctx.market+'.json',JSON.stringify({type:'s5-demo-check',market:ctx.market,
        unit:ctx.unit,rows:d.rows,received:total,attended,followed},null,2))
      d.compared=true;persist()
    })
    const next = action('recover-sign-next','写一张第 9 周继续持有的单子',()=>{d.nextSigned=new Date().toISOString();persist()},true)
    const done = action('finish-four','完成换手机和补账的练习',()=>{
      d.finished=true
      ctx.book.recovered=true
      finish(ctx)
    },true)
    if(d.nextSigned)body.append(message('第 9 周的单子写好了。第 6 到第 8 周仍保留原来写单或没写单的记录。'))
    body.append(actions(check,...(d.nextSigned ? (d.compared ? [done] : []) : [next])))
    return body
  }

  function render() {
    if(d.stage==='phone')return phone()
    if(d.stage==='preview')return filePreview()
    if(d.stage==='imported')return imported()
    if(d.stage==='gap')return gap()
    return newPhone()
  }
  host.append(render())
  return root
}
