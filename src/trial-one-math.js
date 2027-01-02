import {yili,notes,amd,filing,shanghai,nasdaq} from './trial-one-index.js'

// 金额保留报告原单位，三年序列从早到晚。换算与比率分别从原数出发。
export const evidence = {
  A:{
    company:'伊利股份',period:'2023 年',published:'2024-04-30',cutoff:'2024-05-10',
    report:yili,notesReport:notes,quoteReport:shanghai,rawUnit:'元',divisor:1e8,
    business:[
      {id:'liquid',label:'液体乳',raw:85540329892.56,page:'14'},
      {id:'powder',label:'奶粉及奶制品',raw:27598008319.91,page:'14'},
      {id:'cold',label:'冷饮',raw:10688201107.08,page:'14'},
      {id:'other',label:'其他产品',raw:634393890.84,page:'14'}
    ],
    otherRevenue:1297235706.12,
    series:[
      {id:'revenue',label:'营业收入',values:[110143986386.03,122698004080.99,125758168916.51],page:'3'},
      {id:'profit',label:'归母净利润',values:[8704915103.95,9431064679.78,10428540457.94],page:'3'},
      {id:'cash',label:'经营活动产生的现金流量净额',values:[15527519680.07,13420320580.36,18290357650.56],page:'3'}
    ],
    cash:{
      balance:42812079851.67,debt:39754855129.21,liabilities:76859801708.62,
      restricted:1000000000,excluded:1559462140.72,debtLabel:'短期借款',
      balancePage:'88',debtPage:'81',detailPage:'214'
    },
    competition:{
      rival:'未点名',condition:'购买便利',quote:'便捷在购买决策中发挥关键作用',page:'27',
      expenseLabel:'销售费用',expense:[22908208330.35,22571509868.48],expensePage:'13、84',
      channels:[{label:'经销',raw:120747355008.27},{label:'直营',raw:3713578202.12}]
    },
    quote:{price:27.95,eps:1.64,epsPage:'3、85',multiples:[12,16]}
  },
  U:{
    company:'AMD',period:'2023 财年',published:'2024-01-31',cutoff:'2024-06-28',
    report:amd,filing,quoteReport:nasdaq,rawUnit:'百万美元',divisor:100,
    business:[
      {id:'client',label:'Client（客户机）',raw:4651,page:'48'},
      {id:'data',label:'Data Center（数据中心）',raw:6496,page:'48'},
      {id:'gaming',label:'Gaming（游戏）',raw:6212,page:'48'},
      {id:'embedded',label:'Embedded（嵌入式）',raw:5321,page:'48'}
    ],
    series:[
      {id:'revenue',label:'Net revenue（收入）',values:[16434,23601,22680],page:'54'},
      {id:'profit',label:'Net income（净利润）',values:[3162,1320,854],page:'54'},
      {id:'cash',label:'Net cash provided by operating activities（经营净现金）',values:[3521,3565,1667],page:'58'}
    ],
    cash:{
      balance:3933,debt:751,liabilities:6689,restricted:null,excluded:null,
      debtLabel:'一年内到期的长期债务账面净额',balancePage:'56',debtPage:'56',detailPage:'75–76'
    },
    competition:{
      rival:'英特尔',condition:'电脑处理器供应',quote:'Our primary competitor … is Intel.',page:'11',
      expenseLabel:'Research and development（研发费）',expense:[5872],expensePage:'54'
    },
    quote:{price:162.21,eps:0.53,epsPage:'54',multiples:[30,60]}
  }
}

// 负数的半分也向远离零的一侧取整。只对显示值取整。
export function round(value,digits=2) {
  const factor = 10 ** digits
  const scaled = Math.abs(value)*factor
  const result = Math.round(scaled+Number.EPSILON*scaled)
  return result ? Math.sign(value)*result/factor : 0
}

export function amount(raw,divisor) {
  return Number.isFinite(raw) && divisor>0 && Number.isFinite(divisor) ? round(raw/divisor) : null
}

export function percent(part,whole) {
  return amount(part==null ? null : part*100,whole)
}

export function movement(before,after) {
  const delta = after-before
  return {delta,percent:percent(delta,before)}
}

export function cashGaps(cash,restricted,debt,total) {
  const usable = cash-restricted
  return {debt:debt==null ? null : usable-debt,total:total==null ? null : usable-total}
}

export function requiredEps(price,multiple) {
  return price>0 ? amount(price,multiple) : null
}

export function compareCompany(company,bill,multiple) {
  const first = company==='甲'
  const gaps = cashGaps(first?8:5,0,6,first?12:9)
  const gap = bill==='短借'?gaps.debt:gaps.total
  const required = requiredEps(24,multiple)
  return {gap,required,count:Number(gap>=0)+Number(required<=1.5)}
}
