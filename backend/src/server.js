import express from 'express'
import helmet from 'helmet'
import {rateLimit} from 'express-rate-limit'
import cookieParser from 'cookie-parser'
import {fileURLToPath} from 'node:url'
import {connect} from './db.js'
import {service,token,hash,matches,password,check} from './core.js'
import {read,template,overallExcel} from './excel.js'
import {pdf,overallPdf} from './report.js'

const db=await connect(),svc=service(db),app=express(),env=process.env
if(env.TRUST_PROXY==='true')app.set('trust proxy',1)
const secure=env.SECURE_COOKIE==='true'
const cookie={httpOnly:true,sameSite:'strict',secure,path:'/'}
app.use(helmet({strictTransportSecurity:secure?undefined:false,contentSecurityPolicy:{directives:{'upgrade-insecure-requests':secure?[]:null}}}),cookieParser())
const limit=(limit,windowMs=60000)=>rateLimit({limit,windowMs,standardHeaders:true,legacyHeaders:false,message:{error:'Too many requests. Please wait and retry.'}})
app.use('/api',(req,res,next)=>{
 res.set('Cache-Control','no-store')
 if(req.method!=='GET'&&req.get('X-Quizora')!=='1')return res.status(403).json({error:'Request denied'})
 next()
},express.json({limit:'16kb'}))
const dummy=await password(token())
app.post('/api/login',limit(12,600000),async(req,res)=>{
 const {email,password:pass}=req.body||{}
 check(typeof email==='string'&&typeof pass==='string'&&pass.length<=128)
 const [user]=await db.run('SELECT * FROM admins WHERE email=?',email.trim().toLowerCase())
 check(await matches(pass,user?.password_hash||dummy)&&user,'Incorrect email or password.',401)
 const secret=token(),maxAge=8*3600000
 await db.run('DELETE FROM sessions WHERE expires<=?',Date.now())
 await db.run('INSERT INTO sessions(digest,email,expires) VALUES(?,?,?)',hash(secret),user.email,Date.now()+maxAge)
 res.cookie('admin',secret,{...cookie,maxAge}).json({ok:true})
})
app.post('/api/join',limit(300),async(req,res)=>{
 const secret=token(),{name,code}=req.body||{}
 const result=await svc.join(name,code,secret)
 res.cookie('attempt',secret,{...cookie,maxAge:86400000}).json(result)
})
app.get('/api/attempt',async(req,res)=>res.json(await svc.attempt(req.cookies.attempt)))
app.post('/api/attempt',async(req,res)=>res.json(await svc.attempt(req.cookies.attempt,req.body)))
const admin=express.Router()
app.use('/api/admin',admin)
admin.use(async(req,res,next)=>{
 const [session]=await db.run('SELECT email FROM sessions WHERE digest=? AND expires>?',hash(req.cookies.admin),Date.now())
 check(session,'Sign in to continue.',401)
 next()
})
admin.post('/logout',async(req,res)=>{
 await db.run('DELETE FROM sessions WHERE digest=?',hash(req.cookies.admin))
 res.clearCookie('admin',cookie).json({ok:true})
})
admin.get('/template',async(req,res)=>res.attachment('Quizora.xlsx').send(Buffer.from(await template())))
admin.post('/quizzes',limit(20),express.raw({type:'application/octet-stream',limit:'1mb'}),async(req,res)=>{
 check(Buffer.isBuffer(req.body),'Choose an XLSX workbook.')
 res.json(await svc.create(req.query.title,Number(req.query.minutes),await read(req.body)))
})
admin.get('/quizzes',async(req,res)=>res.json(await svc.list()))
admin.get('/quizzes/:id',async(req,res)=>res.json(await svc.detail(req.params.id)))
admin.post('/quizzes/:id',async(req,res)=>res.json(await svc.change(req.params.id,req.body?.action)))
admin.get('/quizzes/:id/report',async(req,res)=>{
 const report=await svc.report(req.params.id)
 if(req.query.pdf==='1')return overallPdf(report,res.attachment('Overall-Report-'+report.id+'.pdf'))
 if(req.query.xlsx==='1')return res.attachment('Overall-Report-'+report.id+'.xlsx').send(Buffer.from(await overallExcel(report)))
 res.json(report)
})
admin.get('/quizzes/:id/results/:aid',async(req,res)=>{
 const result=await svc.detail(req.params.id,req.params.aid)
 if(req.query.pdf==='1')return pdf(result,res.attachment('Result-'+result.id+'.pdf'))
 res.json(result)
})
app.use(express.static(fileURLToPath(new URL('../../frontend/dist/',import.meta.url))))
app.use((e,req,res,next)=>{
 if(res.headersSent)return next(e)
 if(!e.expected)console.error(e.code||e.name)
 res.status(e.status||500).json({error:e.expected?e.message:e.status===413?'File too large. Limit 1 MB.':e.code==='ER_DUP_ENTRY'?'Please generate the code again.':'Request failed. Please retry.'})
})
const server=app.listen(Number(env.PORT||3000),env.HOST||'127.0.0.1',()=>console.log('Quizora listening on port '+(env.PORT||3000)))
process.on('SIGTERM',()=>server.close(()=>db.close()))
