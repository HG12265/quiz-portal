import PDFDocument from 'pdfkit'
import {createRequire} from 'node:module'
const {resolve}=createRequire(import.meta.url)
export function pdf(r,res){
 const doc=new PDFDocument({size:'A4',margin:44})
 doc.registerFont('Latin',resolve('@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff'))
 doc.registerFont('Tamil',resolve('@fontsource/noto-sans-tamil/files/noto-sans-tamil-tamil-400-normal.woff'))
 doc.on('error',()=>res.destroy())
 doc.pipe(res)
 function line(text,size=11,color='#192444'){
  const parts=String(text).match(/[\u0B80-\u0BFF]+|[^\u0B80-\u0BFF]+/g)||['']
  parts.forEach((p,i)=>doc.font(/[\u0B80-\u0BFF]/.test(p)?'Tamil':'Latin').fontSize(size).fillColor(color).text(p,{continued:i<parts.length-1}))
  doc.moveDown(.35)
 }
 const stamp=t=>new Date(t).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})
 line('QUIZORA   /   INDIVIDUAL REPORT',10,'#5142D5')
 line(r.title,21);line(r.student,16);line('Attempt '+r.id,9)
 line('Start (IST) '+stamp(r.started)+'    |    '+(r.finished?'End '+stamp(r.finished):'In progress'))
 line('Score '+r.score+' / '+r.total+'     Attempted '+r.answered+' / '+r.paper.length,14,'#5142D5')
 line('Correct '+r.correct+'    Wrong '+r.wrong+'    Skipped '+r.skipped)
 r.paper.forEach((q,i)=>{
  if(doc.y>680)doc.addPage()
  doc.moveDown(.6);line((i+1)+'. '+q.question,12)
  q.options.forEach((o,j)=>line('ABCD'[j]+'. '+o,10))
  const a=r.answers[i]
  line('Selected '+(a||'None')+'    Correct '+q.key+'    Marks '+(a===q.key?q.marks:0)+' / '+q.marks,11,a===q.key?'#047759':'#B13E40')
 })
 doc.end()
}
export function overallPdf(r,res){
 const doc=new PDFDocument({size:'A4',margin:36,bufferPages:true})
 doc.registerFont('Latin',resolve('@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff'))
 doc.registerFont('LatinBold',resolve('@fontsource/noto-sans/files/noto-sans-latin-700-normal.woff'))
 doc.registerFont('Tamil',resolve('@fontsource/noto-sans-tamil/files/noto-sans-tamil-tamil-400-normal.woff'))
 doc.registerFont('TamilBold',resolve('@fontsource/noto-sans-tamil/files/noto-sans-tamil-tamil-700-normal.woff'))
 doc.on('error',()=>res.destroy())
 doc.pipe(res)

 const pageW=595.28,pageH=841.89,margin=36,contentW=pageW-margin*2
 const splitText=text=>String(text??'').match(/[\u0B80-\u0BFF]+|[^\u0B80-\u0BFF]+/g)||['']
 const fontFor=(str,bold=false)=>/[\u0B80-\u0BFF]/.test(str)?(bold?'TamilBold':'Tamil'):(bold?'LatinBold':'Latin')

 function writeText(text,x,y,width,size=9,color='#191B39',align='left',bold=false){
  const parts=splitText(text)
  doc.save().rect(x,y-2,width,size*2.2).clip()
  parts.forEach((p,i)=>{
   doc.font(fontFor(p,bold)).fontSize(size).fillColor(color)
   if(i===0)doc.text(p,x,y,{width,align,lineBreak:false,continued:parts.length>1})
   else doc.text(p,{lineBreak:false,continued:i<parts.length-1})
  })
  doc.restore()
 }

 const stamp=t=>new Date(t).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})
 const s=r.stats

 // Header banner
 const bannerH=86
 doc.save()
 doc.roundedRect(margin,margin,contentW,bannerH,12).clip()
 doc.rect(margin,margin,contentW,bannerH).fill('#312677')
 doc.circle(margin+contentW-20,margin+10,92).fillOpacity(0.12).fill('#8B7CFF')
 doc.circle(margin+contentW-20,margin+10,56).fillOpacity(0.14).fill('#8B7CFF')
 doc.fillOpacity(1)
 doc.restore()

 writeText('QUIZORA  •  OVERALL REPORT',margin+20,margin+16,320,8,'#C8FA81','left',true)
 writeText(r.title,margin+20,margin+31,340,19,'#FFFFFF','left',true)
 writeText('Duration: '+r.minutes+' min   •   Questions: '+r.questions+'   •   Total Marks: '+r.totalMarks,margin+20,margin+60,340,8.5,'#DDD9FF','left',false)

 // Status pill & timestamp on right of banner
 const statusLabel=r.state.toUpperCase()
 const pillBg=r.state==='live'?'#08765A':r.state==='closed'?'#4F4591':'#64748B'
 doc.roundedRect(margin+contentW-104,margin+16,84,20,10).fill(pillBg)
 writeText(statusLabel,margin+contentW-104,margin+21,84,7.5,'#FFFFFF','center',true)
 writeText('Generated (IST)',margin+contentW-160,margin+47,140,7,'#B9B2EE','right',false)
 writeText(stamp(Date.now()),margin+contentW-160,margin+59,140,7.5,'#FFFFFF','right',true)

 // Summary stat cards
 const cardsY=margin+bannerH+16,gap=9,cardW=(contentW-gap*3)/4,cardH=66
 const cards=[
  ['COMPLETED',s.completed+' / '+s.totalAttempts,s.active+' active','#4338CA'],
  ['AVERAGE',s.completed?s.averagePercent+'%':'—',s.completed?s.averageScore+' / '+r.totalMarks+' marks':'No submissions','#6355E0'],
  ['HIGHEST',s.completed?s.highestPercent+'%':'—',s.completed?s.highestScore+' / '+r.totalMarks+' marks':'—','#047759'],
  ['LOWEST',s.completed?s.lowestPercent+'%':'—',s.completed?s.lowestScore+' / '+r.totalMarks+' marks':'—','#B12E43']
 ]
 cards.forEach(([label,value,sub,accent],i)=>{
  const cx=margin+i*(cardW+gap)
  doc.save()
  doc.roundedRect(cx,cardsY,cardW,cardH,8).fill('#FFFFFF')
  doc.roundedRect(cx,cardsY,cardW,cardH,8).lineWidth(0.7).stroke('#E3E5F0')
  doc.roundedRect(cx,cardsY,cardW,cardH,8).clip()
  doc.rect(cx,cardsY,cardW,3.5).fill(accent)
  doc.restore()
  writeText(label,cx+12,cardsY+12,cardW-24,7,'#646885','left',true)
  writeText(value,cx+12,cardsY+25,cardW-24,17,'#191B39','left',true)
  writeText(sub,cx+12,cardsY+48,cardW-24,7.5,'#646885','left',false)
 })

 // Section heading
 let curY=cardsY+cardH+20
 writeText('STUDENT RESULTS',margin,curY,200,8.5,'#4338CA','left',true)
 writeText(r.results.length+(r.results.length===1?' student':' students'),margin+contentW-140,curY,140,8.5,'#646885','right',false)
 curY+=16

 // Table columns (total = 523.28pt)
 const cols=[
  ['Rank',46,'center'],
  ['Student Name',215.28,'left'],
  ['Correct',54,'center'],
  ['Wrong',52,'center'],
  ['Skipped',56,'center'],
  ['Score',54,'center'],
  ['%',46,'right']
 ]
 const headH=26,rowH=28,bottomLimit=pageH-margin-38

 const drawHeader=y=>{
  doc.save()
  doc.roundedRect(margin,y,contentW,headH,6).clip()
  doc.rect(margin,y,contentW,headH).fill('#312677')
  doc.restore()
  let x=margin
  cols.forEach(([label,w,align])=>{
   writeText(label,x+6,y+8.5,w-12,8,'#FFFFFF',align,true)
   x+=w
  })
  return y+headH
 }

 if(!r.results.length){
  doc.roundedRect(margin,curY,contentW,64,8).fill('#F7F8FD')
  doc.roundedRect(margin,curY,contentW,64,8).lineWidth(0.7).stroke('#E3E5F0')
  writeText('No student attempts recorded yet.',margin,curY+26,contentW,10,'#646885','center',false)
 }else{
  let tableTop=curY
  curY=drawHeader(curY)
  r.results.forEach((row,idx)=>{
   if(curY+rowH>bottomLimit){
    doc.rect(margin,tableTop,contentW,curY-tableTop).lineWidth(0.6).stroke('#E3E5F0')
    doc.addPage()
    curY=margin
    tableTop=curY
    curY=drawHeader(curY)
   }
   if(idx%2===1)doc.rect(margin,curY,contentW,rowH).fill('#F7F8FD')
   const xPositions=[]
   let cx=margin
   cols.forEach(([,w])=>{xPositions.push([cx,w]);cx+=w})

   // Rank badge
   const [rx,rw]=xPositions[0]
   if(row.rank&&row.rank<=3){
    const bg=row.rank===1?'#FEF3C7':row.rank===2?'#E2E8F0':'#FFEDD5'
    const fg=row.rank===1?'#92400E':row.rank===2?'#334155':'#9A3412'
    doc.circle(rx+rw/2,curY+rowH/2,9.5).fill(bg)
    writeText(String(row.rank),rx,curY+rowH/2-4.5,rw,8.5,fg,'center',true)
   }else{
    writeText(row.rank!=null?String(row.rank):'—',rx+6,curY+rowH/2-5,rw-12,9,'#4A4E6B','center',false)
   }

   // Student Name
   writeText(row.student,xPositions[1][0]+6,curY+rowH/2-5,xPositions[1][1]-12,9.5,'#191B39','left',true)
   // Correct / Wrong / Skipped
   writeText(String(row.correct),xPositions[2][0]+6,curY+rowH/2-5,xPositions[2][1]-12,9,'#047759','center',true)
   writeText(String(row.wrong),xPositions[3][0]+6,curY+rowH/2-5,xPositions[3][1]-12,9,row.wrong>0?'#B12E43':'#646885','center',row.wrong>0)
   writeText(String(row.skipped),xPositions[4][0]+6,curY+rowH/2-5,xPositions[4][1]-12,9,'#64748B','center',false)
   // Score
   writeText(row.score+' / '+r.totalMarks,xPositions[5][0]+4,curY+rowH/2-5,xPositions[5][1]-8,9,'#191B39','center',true)
   // Percentage
   const pctColor=!row.finished?'#646885':row.percent>=75?'#047759':row.percent>=40?'#4338CA':'#B12E43'
   writeText(row.finished?row.percent+'%':'—',xPositions[6][0]+4,curY+rowH/2-5,xPositions[6][1]-10,9.5,pctColor,'right',true)

   curY+=rowH
   if(idx<r.results.length-1)doc.moveTo(margin,curY).lineTo(margin+contentW,curY).lineWidth(0.5).stroke('#E8EAF3')
  })
  doc.rect(margin,tableTop,contentW,curY-tableTop).lineWidth(0.6).stroke('#E3E5F0')
 }

 // Footer with page numbers
 const range=doc.bufferedPageRange()
 for(let i=0;i<range.count;i++){
  doc.switchToPage(i)
  const prevBottom=doc.page.margins.bottom
  doc.page.margins.bottom=0
  const fy=pageH-margin-16
  doc.moveTo(margin,fy-6).lineTo(margin+contentW,fy-6).lineWidth(0.5).stroke('#E3E5F0')
  writeText('Quizora  •  Overall Assessment Report',margin,fy,260,7.5,'#767A94','left',false)
  writeText('Page '+(i+1)+' of '+range.count,margin+contentW-100,fy,100,7.5,'#767A94','right',false)
  doc.page.margins.bottom=prevBottom
 }
 doc.end()
}
