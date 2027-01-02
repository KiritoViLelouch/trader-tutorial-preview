import {shanghai,nasdaq,yili,amd} from './trial-one-index.js'

/** @type {Array<number|'story'|'exam'>} */
export const open = [1,2,3,4,5,'story','exam']

export const distribution = 'https://static.cninfo.com.cn/finalpage/2024-05-29/1220185740.PDF'
export const yiliNext = 'https://www.yili.com/uploads/2025-04-29/478095e5-22ea-40f7-87eb-7d55651a0ad51745927217322.pdf'
export const yiliRelease = 'https://www.yili.com/news/company/5118'
export const amdNext = 'https://www.sec.gov/Archives/edgar/data/2488/000000248825000012/amd-20241228.htm'
export const amdRelease = 'https://www.sec.gov/Archives/edgar/data/2488/000000248825000012/0000002488-25-000012-index.htm'
export const laterQuote = 'https://ir.amd.com/financial-information/sec-filings/content/0000002488-26-000021/amd-20251227.htm'
export const sources = {3:[shanghai,nasdaq],5:[shanghai,nasdaq,yili,amd,distribution,yiliNext,yiliRelease,amdNext,amdRelease,laterQuote]}
