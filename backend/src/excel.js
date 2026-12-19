import ExcelJS from 'exceljs'
import yauzl from 'yauzl'
import {header,check,validate} from './core.js'
export async function template(){
 const book=new ExcelJS.Workbook(),sheet=book.addWorksheet('Questions')
 sheet.addRows([header,['Which data structure follows FIFO?','Stack','Queue','Tree','Graph','B',1],['What does CSS style?','Web pages','SQL tables','DNS records','Network packets','A',2]])
 sheet.columns.forEach((c,i)=>c.width=i===0?55:i>4?14:22)
 sheet.getRow(1).eachCell(c=>{c.font={bold:true,color:{argb:'FFFFFFFF'}};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF4338CA'}}})
 sheet.views=[{state:'frozen',ySplit:1}]
 return book.xlsx.writeBuffer()
}
async function inspect(buffer){
 await new Promise((resolve,reject)=>yauzl.fromBuffer(buffer,{lazyEntries:true},(error,zip)=>{
  if(error)return reject(error)
  let size=0,count=0
  zip.on('error',reject).on('end',resolve).on('entry',entry=>{
   size+=entry.uncompressedSize
   if(size>5000000||++count>80||/vbaProject|externalLinks|\.\.\//i.test(entry.fileName)){zip.close();return reject(new Error('Invalid archive'))}
   zip.readEntry()
  })
  zip.readEntry()
 }))
}
export async function read(buffer){
 const book=new ExcelJS.Workbook()
 try{await inspect(buffer);await book.xlsx.load(buffer)}catch{check(false,'Invalid or oversized workbook. Use the XLSX template.')}
 const sheet=book.worksheets[0]
 check(book.worksheets.length===1&&sheet.rowCount<=201&&sheet.actualColumnCount===7,'Use one sheet, seven columns and up to 200 questions.')
 const rows=Array.from({length:sheet.rowCount},(_,i)=>header.map((_,j)=>{
  const v=sheet.getCell(i+1,j+1).value
  check(v==null||['string','number'].includes(typeof v),'Use plain values only. Check row '+(i+1))
  return String(v??'').trim()
 }))
 validate(rows)
 return rows
}
export async function overallExcel(r){
 const book=new ExcelJS.Workbook()
 const stamp=t=>new Date(t).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})
 const styleHead=row=>{
  row.eachCell(c=>{c.font={bold:true,color:{argb:'FFFFFFFF'}};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF4338CA'}}})
 }
 const s=r.stats
 const summary=book.addWorksheet('Summary')
 summary.addRows([
  ['Metric','Value'],
  ['Quiz title',r.title],
  ['Status',r.state.toUpperCase()],
  ['Duration (minutes)',r.minutes],
  ['Questions',r.questions],
  ['Total marks',r.totalMarks],
  ['Generated (IST)',stamp(Date.now())],
  ['Total attempts',s.totalAttempts],
  ['Completed',s.completed],
  ['Active',s.active],
  ['Average score',s.completed?s.averageScore+' / '+r.totalMarks:'—'],
  ['Average %',s.completed?s.averagePercent:'—'],
  ['Highest score',s.completed?s.highestScore+' / '+r.totalMarks:'—'],
  ['Highest %',s.completed?s.highestPercent:'—'],
  ['Lowest score',s.completed?s.lowestScore+' / '+r.totalMarks:'—'],
  ['Lowest %',s.completed?s.lowestPercent:'—']
 ])
 summary.columns=[{width:24},{width:42}]
 styleHead(summary.getRow(1))
 summary.views=[{state:'frozen',ySplit:1}]
 const sheet=book.addWorksheet('Results')
 sheet.addRow(['Rank','Student Name','Attempted','Correct','Wrong','Skipped','Score','Total Marks','Percentage (%)'])
 r.results.forEach(row=>{
  sheet.addRow([
   row.rank??'',
   row.student,
   row.answered,
   row.correct,
   row.wrong,
   row.skipped,
   row.score,
   r.totalMarks,
   row.finished?row.percent:''
  ])
 })
 const widths=[8,30,12,10,10,10,10,13,16]
 sheet.columns.forEach((c,i)=>c.width=widths[i])
 styleHead(sheet.getRow(1))
 sheet.views=[{state:'frozen',ySplit:1}]
 sheet.autoFilter='A1:I1'
 return book.xlsx.writeBuffer()
}
