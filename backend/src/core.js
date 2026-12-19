import {randomUUID,randomBytes,randomInt,createHash,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
export const token=()=>randomBytes(32).toString('hex')
export const hash=s=>createHash('sha256').update(s||'').digest('hex')
export async function password(value,salt=token()){
 const key=await promisify(scrypt)(value,salt,64,{N:32768,maxmem:67108864})
 return salt+'.'+key.toString('hex')
}
export async function matches(value,saved){
 return timingSafeEqual(Buffer.from(await password(value,saved.split('.')[0])),Buffer.from(saved))
}
export function check(ok,message='Invalid request',status=400){
 if(!ok)throw Object.assign(new Error(message),{status,expected:true})
}
const letters='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const code=()=>Array.from({length:6},()=>letters[randomInt(letters.length)]).join('')
export const header=['Question','A','B','C','D','Answer','Marks']
export function validate(rows){
 check(rows.length>1&&rows.length<=201,'Upload 1–200 questions.')
 check(header.every((h,i)=>rows[0][i]===h),'Use the exact template headings.')
 return rows.slice(1).map((row,i)=>{
  const [question,...rest]=row.map(v=>String(v??'').trim())
  const options=rest.slice(0,4),key=rest[4]?.toUpperCase(),marks=Number(rest[5])
  check(question&&question.length<=1000&&options.length===4&&options.every(x=>x&&x.length<=400)&&new Set(options).size===4&&/^[A-D]$/.test(key)&&Number.isInteger(marks)&&marks>0&&marks<=100,'Row '+(i+2)+': check question, four distinct options, answer A–D and marks 1–100.')
  return {question,options,key,marks}
 })
}
export function summary(a,paper,now){
 const answers=JSON.parse(a.answers)
 let correct=0,score=0,total=0,answered=0
 paper.forEach(({key,marks},i)=>{
  total+=marks
  if(answers[i])answered++
  if(answers[i]===key){correct++;score+=marks}
 })
 const finished=a.finished??(now>=a.deadline?a.deadline:null)
 return {id:a.id,student:a.student,started:a.started,deadline:a.deadline,finished,answered,correct,wrong:answered-correct,skipped:paper.length-answered,score,total}
}
export function overall(q,results){
 const totalMarks=q.paper.reduce((s,x)=>s+x.marks,0)
 const completed=results.filter(r=>r.finished)
 completed.sort((a,b)=>b.score-a.score||(a.finished-a.started)-(b.finished-b.started)||a.student.localeCompare(b.student))
 const active=results.filter(r=>!r.finished).sort((a,b)=>b.started-a.started)
 const pct=r=>totalMarks?Math.round(100*r.score/totalMarks):0
 let rank=0
 completed.forEach((r,i)=>{
  if(i===0||r.score<completed[i-1].score)rank=i+1
  r.rank=rank;r.percent=pct(r)
 })
 active.forEach(r=>{r.rank=null;r.percent=pct(r)})
 const scores=completed.map(r=>r.score)
 const stats={
  totalAttempts:results.length,
  completed:completed.length,
  active:active.length,
  averageScore:completed.length?Math.round(10*scores.reduce((s,x)=>s+x,0)/completed.length)/10:0,
  averagePercent:completed.length?Math.round(completed.reduce((s,r)=>s+pct(r),0)/completed.length):0,
  highestScore:completed.length?Math.max(...scores):0,
  highestPercent:completed.length?Math.max(...completed.map(pct)):0,
  lowestScore:completed.length?Math.min(...scores):0,
  lowestPercent:completed.length?Math.min(...completed.map(pct)):0
 }
 return {id:q.id,title:q.title,state:q.state,minutes:q.minutes,created:q.created,ended:q.ended??null,questions:q.paper.length,totalMarks,stats,results:[...completed,...active]}
}
export function service(db,clock=Date.now){
 const quiz=async(run,id,lock=false)=>{
  const [q]=await run('SELECT * FROM quizzes WHERE id=?'+(lock?' FOR UPDATE':''),id)
  check(q,'Quiz unavailable',404)
  q.paper=JSON.parse(q.paper)
  return q
 }
 const view=(a,q)=>({id:a.id,student:a.student,title:q.title,deadline:a.deadline,now:clock(),revision:a.revision,answers:JSON.parse(a.answers),done:!!a.finished||clock()>=a.deadline,questions:q.paper.map(({key,...item})=>item)})
 return {
 async create(title,minutes,rows){
  check(typeof title==='string'&&title.trim()&&title.length<=120&&Number.isInteger(minutes)&&minutes>=1&&minutes<=240,'Enter a title and 1–240 minutes.')
  const id=randomUUID()
  await db.run('INSERT INTO quizzes (id,title,minutes,state,paper,created) VALUES (?,?,?,?,?,?)',id,title.trim(),minutes,'draft',JSON.stringify(validate(rows)),clock())
  return {id}
 },
 change(id,action){return db.tx(async run=>{
  const q=await quiz(run,id,true)
  if(action==='close'){
   check(q.state==='live')
   const now=clock()
   await run("UPDATE quizzes SET state='closed',ended=?,code=NULL WHERE id=?",now,id)
   await run('UPDATE attempts SET deadline=? WHERE quiz=? AND finished IS NULL AND deadline>?',now,id,now)
  }else{
   check((action==='open'&&q.state==='draft')||(action==='rotate'&&q.state==='live'))
   let next=code()
   while(next===q.code)next=code()
   await run("UPDATE quizzes SET state='live',code=? WHERE id=?",next,id)
  }
  return {ok:true}
 })},
 join(student,pin,secret){return db.tx(async run=>{
  check(typeof student==='string'&&student.trim()&&student.length<=80&&typeof pin==='string'&&/^[A-Z2-9]{6}$/.test(pin),'Enter your name and six-character code.')
  const [row]=await run("SELECT id FROM quizzes WHERE code=? AND state='live' FOR UPDATE",pin)
  check(row,'Code is invalid or the quiz is closed.',403)
  const q=await quiz(run,row.id,true),started=clock()
  const a={id:randomUUID(),student:student.trim(),started,deadline:started+q.minutes*60000,answers:'{}',revision:0}
  await run('INSERT INTO attempts (id,quiz,student,digest,started,deadline,answers,revision) VALUES (?,?,?,?,?,?,?,?)',a.id,q.id,a.student,hash(secret),started,a.deadline,a.answers,0)
  return view(a,q)
 })},
 attempt(secret,data){return db.tx(async run=>{
  const [a]=await run('SELECT * FROM attempts WHERE digest=? FOR UPDATE',hash(secret))
  check(a,'No active attempt',404)
  const q=await quiz(run,a.quiz)
  const now=clock()
  if(data&&!a.finished&&now<a.deadline){
   const {answers,revision,finish,id}=data
   if(id===a.id&&revision===a.revision-1&&JSON.stringify(answers)===a.answers&&!finish)return view(a,q)
   check(id===a.id&&revision===a.revision,'Attempt changed. Reload to continue.',409)
   check(answers&&typeof answers==='object'&&!Array.isArray(answers)&&Object.entries(answers).every(([i,v])=>/^(0|[1-9]\d*)$/.test(i)&&+i<q.paper.length&&typeof v==='string'&&/^[A-D]$/.test(v)))
   a.answers=JSON.stringify(answers);a.revision++;a.finished=finish===true?now:null
   await run('UPDATE attempts SET answers=?,revision=?,finished=? WHERE id=?',a.answers,a.revision,a.finished,a.id)
  }
  return view(a,q)
 })},
 async list(){
  return db.run('SELECT q.id,q.title,q.state,q.minutes,q.created,q.code,(SELECT COUNT(*) FROM attempts a WHERE a.quiz=q.id) AS students FROM quizzes q ORDER BY q.created DESC')
 },
 async detail(id,aid){
  const q=await quiz(db.run,id)
  const rows=await db.run('SELECT * FROM attempts WHERE quiz=?'+(aid?' AND id=?':'')+' ORDER BY started DESC',id,...(aid?[aid]:[]))
  if(aid){
   check(rows.length,'Result unavailable',404)
   return {title:q.title,paper:q.paper,answers:JSON.parse(rows[0].answers),...summary(rows[0],q.paper,clock())}
  }
  return {...q,results:rows.map(a=>summary(a,q.paper,clock()))}
 },
 async report(id){
  const q=await quiz(db.run,id)
  const rows=await db.run('SELECT * FROM attempts WHERE quiz=? ORDER BY started DESC',id)
  const now=clock()
  return overall(q,rows.map(a=>summary(a,q.paper,now)))
 }
 }
}

