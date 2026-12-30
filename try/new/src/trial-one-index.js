/** @type {Array<number|'story'|'exam'>} */
export const open = [1,2,3,4,5,'story','exam']

export const yili = 'https://www.sse.com.cn/disclosure/listedinfo/announcement/c/new/2024-04-30/600887_20240430_91F6.pdf'
export const notes = 'https://www.yili.com/uploads/2024-06-20/5f497176-2366-48bf-b45b-3d6da58553ef1718860520349.pdf'
export const amd = 'https://www.sec.gov/Archives/edgar/data/2488/000000248824000012/amd-20231230.htm'
export const filing = 'https://www.sec.gov/Archives/edgar/data/2488/000000248824000012/0000002488-24-000012-index.htm'
export const shanghai = 'https://www.sse.com.cn/assortment/stock/list/info/price/index.shtml?COMPANY_CODE=600887'
export const nasdaq = 'https://ir.amd.com/financial-information/sec-filings/content/0000002488-25-000012/amd-20241228.htm'

const reports = [yili,notes,amd,filing]
export const sources = {1:reports,2:reports,3:reports,4:reports,5:[...reports,shanghai,nasdaq]}
