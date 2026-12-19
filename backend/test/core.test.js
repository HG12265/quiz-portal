import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {PassThrough} from 'node:stream'
import ExcelJS from 'exceljs'
import {schema} from '../src/db.js'
import {service,header,validate,token,password,matches} from '../src/core.js'
import {overallExcel} from '../src/excel.js'
import {overallPdf} from '../src/report.js'
const rows=[header,['Capital of India?','Delhi','Mumbai','Chennai','Kolkata','A',2],['2+2','1','2','3','4','D',3],['1+1','1','2','3','4','B',4]]
async function fixture(){
 const db=new DatabaseSync(':memory:')
 db.exec(schema)
 const run=async(sql,...params)=>db.prepare(sql.replace(' FOR UPDATE','')).all(...params)
 let now=1000000
 const s=service({run,tx:fn=>fn(run)},()=>now)
 const {id}=await s.create('Quiz',1,rows)
 await s.change(id,'open')
 const {code}=await s.detail(id)
 const secret=token()
 const a=await s.join('Keerthi',code,secret)
 const save=(answers,finish=false,revision=0)=>s.attempt(secret,{id:a.id,answers,revision,finish})
 return {s,id,code,secret,a,save,tick:()=>now+=60000}
}
test('Excel validation',()=>{
 assert.equal(validate(rows).length,3)
 for(const row of [[],['q','a','a','c','d','B',2],['q','a','b','c','d','E',2],['q','a','b','c','d','A',0]])assert.throws(()=>validate([header,row]))
 assert.throws(()=>validate([[],rows[1]]))
})
test('student does not receive key, incorrect token refused',async()=>{
 const {s,a}=await fixture()
 assert(!('key' in a.questions[0]))
 await assert.rejects(s.attempt('other'))
})
test('invalid and retired codes refused, same names stay separate',async()=>{
 const {s,id,a,code}=await fixture()
 assert.equal(code.length,6)
 await assert.rejects(s.join('X','000000',token()))
 await s.change(id,'rotate')
 await assert.rejects(s.join('X',code,token()))
 const b=await s.join('Keerthi',(await s.detail(id)).code,token())
 assert.notEqual(a.id,b.id)
 assert.equal((await s.list())[0].students,2)
})
test('save, reload, score and lock submission',async()=>{
 const {s,id,a,save,secret}=await fixture()
 await save({0:'A'})
 assert.equal((await s.attempt(secret)).answers[0],'A')
 assert.equal((await save({0:'A'})).revision,1)
 await assert.rejects(save({0:'B'}))
 await save({0:'A',1:'C'},true,1)
 await save({0:'A',1:'D'},true,2)
 const r=await s.detail(id,a.id)
 assert.deepEqual([r.answered,r.correct,r.wrong,r.skipped,r.score,r.total],[2,1,1,1,2,9])
})
test('server expiry counts only saved answers',async()=>{
 const {save,tick,s,id}=await fixture()
 await save({0:'A'});tick()
 assert.equal((await save({1:'D'},false,1)).done,true)
 assert.equal((await s.detail(id)).results[0].score,2)
})
test('closing quiz ends all attempts, refuses joins and reopening',async()=>{
 const {s,id,code,save}=await fixture()
 await s.change(id,'close')
 assert.equal((await save({0:'A'})).done,true)
 await assert.rejects(s.join('X',code,token()))
 await assert.rejects(s.change(id,'open'))
})
test('reject invalid answer payloads',async()=>{
 const {save}=await fixture()
 for(const answers of [{3:'A'},{0:'F'},{'01':'B'},null,[]])await assert.rejects(save(answers))
})
test('admin password verification',async()=>{
 const p=await password('test-only')
 assert(await matches('test-only',p))
 assert(!await matches('wrong',p))
})
test('overall report ranks completed students and exports PDF/Excel',async()=>{
 const {s,id,code,save}=await fixture()
 await save({0:'A',1:'D'},true,0) // score 5
 const s2=token(),b=await s.join('Arun',code,s2)
 await s.attempt(s2,{id:b.id,answers:{0:'A',1:'D'},revision:0,finish:true}) // score 5 (tie)
 const s3=token(),c=await s.join('தமிழ் மாணவர்',code,s3)
 await s.attempt(s3,{id:c.id,answers:{0:'A',1:'D',2:'B'},revision:0,finish:true}) // score 9 (rank 1)
 const s4=token();await s.join('ActiveStudent',code,s4) // in progress
 const rep=await s.report(id)
 assert.deepEqual(
  [rep.stats.totalAttempts,rep.stats.completed,rep.stats.active,rep.stats.highestScore,rep.stats.lowestScore,rep.totalMarks],
  [4,3,1,9,5,9]
 )
 assert.deepEqual(rep.results.map(r=>r.rank),[1,2,2,null])
 assert.equal(rep.results[0].student,'தமிழ் மாணவர்')
 assert.equal(rep.results[3].student,'ActiveStudent')
 const xlsx=await overallExcel(rep)
 const wb=new ExcelJS.Workbook()
 await wb.xlsx.load(xlsx)
 assert.equal(wb.worksheets.length,2)
 assert.equal(wb.worksheets[0].name,'Summary')
 assert.equal(wb.worksheets[1].name,'Results')
 assert.equal(wb.worksheets[1].rowCount,5)
 assert.deepEqual(wb.worksheets[1].getRow(1).values.slice(1),['Rank','Student Name','Attempted','Correct','Wrong','Skipped','Score','Total Marks','Percentage (%)'])
 const stream=new PassThrough(),chunks=[]
 stream.on('data',d=>chunks.push(d))
 const done=new Promise((resolve,reject)=>{stream.on('end',resolve);stream.on('error',reject)})
 overallPdf(rep,stream)
 await done
 assert.equal(Buffer.concat(chunks).subarray(0,5).toString(),'%PDF-')
})
test('overall report handles quiz with zero attempts',async()=>{
 const db=new DatabaseSync(':memory:')
 db.exec(schema)
 const run=async(sql,...params)=>db.prepare(sql.replace(' FOR UPDATE','')).all(...params)
 const s=service({run,tx:fn=>fn(run)},()=>1000000)
 const {id}=await s.create('Empty Quiz',10,rows)
 const rep=await s.report(id)
 assert.deepEqual([rep.stats.totalAttempts,rep.stats.completed,rep.stats.averageScore,rep.results.length],[0,0,0,0])
})

