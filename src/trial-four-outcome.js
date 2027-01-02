export function outcome(first,second,group,unit,notes) {
  const loss=500*(10-7)
  const value=1000-300-(second && !group?700:0)
  const summary='股票少了 '+loss.toLocaleString('en-US')+' '+unit+'。现金还剩 '+value+' '+unit+'。'
  return {value,summary,notes:[second?notes[1][group]:notes[0][0],notes[first+2][0],notes[5][0]]}
}
