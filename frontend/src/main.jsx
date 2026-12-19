import React,{useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {Layers,ArrowRight,ArrowLeft,ShieldCheck,GraduationCap,CheckCircle2,Clock3,LayoutGrid,Check} from 'lucide-react'
import {api} from './api'
import Admin from './Admin'
import './style.css'

function App(){
 const admin=location.hash==='#admin'
 const [exam,setExam]=useState(null),[loading,load]=useState(!admin),[error,fail]=useState('')
 useEffect(()=>{
  if(!admin)api('attempt').then(a=>{if(!a.done||sessionStorage.getItem('receipt')!==a.id)setExam(a)}).catch(e=>{if(e.status!==404)fail('Cannot restore your exam. Check your connection and reload.')}).finally(()=>load(false))
 },[])
 return <><header><strong><Layers/>Quizora</strong>{!exam&&<button className="plain" onClick={()=>{location.hash=admin?'':'admin';location.reload()}}>{admin?<GraduationCap/>:<ShieldCheck/>}{admin?'Student portal':'Admin'}</button>}</header>
 <main>{admin?<Admin/>:error?<section>{error}<button onClick={()=>location.reload()}>Reload</button></section>:loading?<p>Connecting…</p>:exam?<Exam initial={exam} leave={()=>{sessionStorage.setItem('receipt',exam.id);setExam(null)}}/>:<Join enter={setExam}/>}</main></>
}
function Join({enter}){
 const [name,N]=useState(''),[code,C]=useState(''),[step,S]=useState(false),[busy,B]=useState(false),[error,E]=useState('')
 async function submit(e){
  e.preventDefault()
  if(!step)return S(true)
  B(true);E('')
  try{enter(await api('join',{name,code}))}catch(e){E(e.message);B(false)}
 }
 return <div className="welcome"><aside><small>STUDENT PORTAL</small><h1>Ready for<br/>your quiz<span>?</span></h1>
 <div className="art" aria-hidden="true"><div><b>Q.</b><i/><i/><i/><em><Check size={34}/></em></div></div>
 </aside><section><small>STEP 0{step?2:1} / 02</small><h2>{step?'Enter quiz code':'Join a quiz'}</h2>
 <p>{step?'Hi '+name+'! Your timer starts when you join.':'Use your full name so your teacher can identify your result.'}</p>
 <form onSubmit={submit}>{step?<label>Quiz code<input key="code" autoFocus className="code" value={code} maxLength={6} minLength={6} required placeholder="ABC123" autoComplete="off" onChange={e=>C(e.target.value.trim().toUpperCase())}/></label>:<label>Full name<input key="name" required maxLength={80} autoComplete="name" placeholder="Enter your name" value={name} onChange={e=>N(e.target.value)}/></label>}
 {error&&<p role="alert">{error}</p>}<button disabled={busy||!name.trim()||(step&&code.length!==6)}>{busy?'Joining…':step?'Start quiz':'Continue'}<ArrowRight/></button>
 {step&&<button type="button" className="plain" disabled={busy} onClick={()=>{S(false);E('')}}><ArrowLeft/>Edit name</button>}</form></section></div>
}
function Exam({initial,leave}){
 const [i,I]=useState(0),[answers,A]=useState(initial.answers),[status,S]=useState('Saved'),[left,L]=useState(initial.deadline-initial.now),[grid,G]=useState(false),[done,D]=useState(false),[ending,F]=useState(false)
 const [job]=useState(()=>({revision:initial.revision,answers:initial.answers,end:Date.now()+initial.deadline-initial.now}))
 const qs=initial.questions,q=qs[i],count=Object.keys(answers).length
 async function save(){
  if(job.active||job.done||job.conflict)return
  job.active=true
  const snapshot=job.pending??job.answers,finish=job.pending?job.pendingFinish:!!job.finish
  S('Saving…')
  try{
   const r=await api('attempt',{id:initial.id,answers:snapshot,revision:job.revision,finish})
   job.pending=null;job.revision=r.revision;job.end=Date.now()+r.deadline-r.now
   if(r.done){job.done=true;A(r.answers);D(true);return}
   S('Saved')
  }catch(e){
   if([409,404].includes(e.status)){job.conflict=true;S('Session changed. Reload now.');return}
   job.pending=snapshot;job.pendingFinish=finish;S('Not saved • retrying…');job.retry=true;return
  }finally{job.active=false}
  if(snapshot!==job.answers||job.finish)save()
 }
 useEffect(()=>{
  const timer=setInterval(()=>{
   const ms=job.end-Date.now();L(ms)
   if(ms<=0||job.retry){job.retry=false;save()}
  },500)
  function warn(e){if(job.active||job.retry){e.preventDefault();e.returnValue=''}}
  window.addEventListener('beforeunload',warn)
  return ()=>{clearInterval(timer);window.removeEventListener('beforeunload',warn)}
 },[])
 if(done)return <section className="narrow"><CheckCircle2 color="#14836b" size={44}/><h2>Quiz submitted</h2><p>{initial.student} · {count} of {qs.length} answered</p><p>Receipt #{initial.id.slice(0,8)}</p><button onClick={leave}>Back to home</button></section>
 const seconds=Math.max(0,Math.ceil(left/1000))
 return <div className="narrow"><div className="row"><b>{initial.title}</b><strong className={seconds<60?'danger':'timer'}><Clock3/>{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</strong></div>
 <progress value={count} max={qs.length}/><div className="row"><p>{count}/{qs.length} answered · {status}</p><button className="light" onClick={()=>G(!grid)}><LayoutGrid/>All</button></div>
 {grid&&<section className="grid">{qs.map((_,n)=><button key={n} className={answers[n]?'':'light'} onClick={()=>{I(n);G(false)}}>{n+1}</button>)}</section>}
 <section><small>QUESTION {i+1} OF {qs.length} · {q.marks} {q.marks===1?'MARK':'MARKS'}</small><h3>{q.question}</h3>
 {q.options.map((o,n)=>{
  const k='ABCD'[n],chosen=answers[i]===k
  return <button key={n} aria-pressed={chosen} className={'option '+(chosen?'selected':'')} disabled={ending||left<=0||job.conflict} onClick={()=>{
   const a={...answers};if(chosen)delete a[i];else a[i]=k
   A(a);job.answers=a;save()
  }}><b>{k}</b>{o}{chosen&&<Check/>}</button>
 })}</section>
 <div className="row foot"><button className="light" disabled={!i} onClick={()=>I(i-1)}><ArrowLeft/>Previous</button>
 {i<qs.length-1?<button onClick={()=>I(i+1)}>Next<ArrowRight/></button>:<button disabled={ending||job.conflict} onClick={()=>{if(confirm('Submit now? '+(qs.length-count)+' unanswered. You cannot edit after submission.')){job.finish=true;F(true);save()}}}>Submit quiz</button>}</div></div>
}
createRoot(document.getElementById('root')).render(<App/>)


