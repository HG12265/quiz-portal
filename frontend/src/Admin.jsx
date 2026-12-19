import React,{useState,useEffect} from 'react'
import {Plus,Download,ArrowLeft,LogOut,ChevronRight,Copy,RefreshCw,FileSpreadsheet,Radio,Users,BookOpen,CheckCircle2,BarChart3,Trophy,TrendingUp,TrendingDown} from 'lucide-react'
import {api,base} from './api'
const date=t=>new Date(t).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})
const percent=r=>Math.round(100*r.score/r.total)
export default function Admin(){
 const [path,P]=useState(base),[data,D]=useState(null),[login,L]=useState(false),[busy,B]=useState(false),[error,E]=useState(''),[refresh,R]=useState(0)
 function go(next){D(null);P(next);E('');R(n=>n+1)}
 function fail(e){if(e.status===401){L(true);D(null)}else E(e.message)}
 useEffect(()=>{
  if(login||path==='new')return
  let alive=true,t
  async function load(){
   try{const d=await api(path);if(alive){D(d);E('');if(d.state==='live')t=setTimeout(load,10000)}}
   catch(e){if(alive)fail(e)}
  }
  load();return ()=>{alive=false;clearTimeout(t)}
 },[path,login,refresh])
 async function run(action){
  B(true);E('')
  try{await action()}catch(e){if(login)E(e.message);else fail(e)}finally{B(false)}
 }
 if(login)return <section className="narrow"><small>FACULTY ACCESS</small><h2>Admin sign in</h2><form onSubmit={e=>{
  e.preventDefault();const body=Object.fromEntries(new FormData(e.target))
  run(async()=>{await api('login',body);L(false);go(base)})
 }}><label>Email<input name="email" type="email" autoComplete="username" required/></label><label>Password<input name="password" type="password" autoComplete="current-password" required/></label>
 {error&&<p role="alert">{error}</p>}<button disabled={busy}>Sign in</button></form></section>
 const report=path.includes('/results/')
 const overall=path.endsWith('/report')
 return <><div className="row"><button className="plain" disabled={busy} onClick={()=>go(report?path.split('/results/')[0]:overall?path.slice(0,-'/report'.length):base)}>{path===base?<><RefreshCw/>Refresh</>:<><ArrowLeft/>Back</>}</button>
 <button className="plain" disabled={busy} onClick={()=>run(async()=>{await api('admin/logout',{});location.reload()})}><LogOut/>Sign out</button></div>
 {error&&<p role="alert">{error}</p>}
 {path==='new'?<section className="narrow"><small>NEW ASSESSMENT</small><h2>Create quiz</h2><form onSubmit={e=>{
  e.preventDefault();const f=new FormData(e.target)
  run(async()=>{const q=await api(base+'?'+new URLSearchParams({title:f.get('title'),minutes:f.get('minutes')}),f.get('file'));go(base+'/'+q.id)})
 }}><label>Quiz title<input name="title" maxLength={120} placeholder="e.g. Database fundamentals" required/></label><label>Duration per student (minutes)<input name="minutes" type="number" min="1" max="240" defaultValue="20" required/></label>
 <a href="/api/admin/template"><FileSpreadsheet/>Download Excel template</a><p>Replace both examples. Use A, B, C or D for Answer and 1–100 for Marks. Up to 200 questions.</p>
 <label>Question paper (.xlsx · 1 MB)<input type="file" name="file" accept=".xlsx" required/></label><button disabled={busy}>{busy?'Validating…':'Create draft & preview'}</button></form></section>
 :!data?!error&&<p>Loading…</p>:path===base?<Dashboard list={data} go={go}/>:overall?<OverallReport r={data} path={path} go={go}/>:report?<Report r={data} path={path}/>:<Detail q={data} go={go} busy={busy} change={action=>run(async()=>{await api(path,{action});go(path)})}/>}</>
}
function Dashboard({list,go}){
 const [filter,F]=useState('all'),[search,S]=useState('')
 const shown=list.filter(q=>(filter==='all'||q.state===filter)&&q.title.toLowerCase().includes(search.toLowerCase()))
 return <><div className="banner"><div><small>FACULTY WORKSPACE</small><h2>Quiz overview</h2></div><button onClick={()=>go('new')}><Plus/>New quiz</button></div>
 <div className="stats">{[[BookOpen,list.length,'Quizzes'],[Radio,list.filter(q=>q.state==='live').length,'Live'],[Users,list.reduce((s,q)=>s+Number(q.students),0),'Attempts']].map(([Icon,n,label])=><section key={label}><Icon/><h2>{n}</h2>{label}</section>)}</div>
 <div className="row"><h3>Assessments</h3><select aria-label="Status" value={filter} onChange={e=>F(e.target.value)}>{['all','draft','live','closed'].map(s=><option key={s}>{s}</option>)}</select></div>
 <input type="search" placeholder="Search quizzes" value={search} onChange={e=>S(e.target.value)}/>
 {!shown.length&&<section><h3>{list.length?'No matching quizzes':'Create your first quiz'}</h3><p>{list.length?'Try another search or status.':'Upload an Excel sheet, check the questions and generate a join code.'}</p></section>}
 {shown.map(q=><button key={q.id} className="item" onClick={()=>go(base+'/'+q.id)}><div><b>{q.title}</b><p>{q.minutes} min · {q.students} attempts</p></div><small className={q.state}>{q.state}</small><ChevronRight/></button>)}</>
}
function Detail({q,go,busy,change}){
 const [search,S]=useState(''),[copied,C]=useState(false)
 const finished=q.results.filter(r=>r.finished)
 return <><div className="banner"><div><small>{q.state} · {q.minutes} MIN · {q.paper.length} QUESTIONS</small><h2>{q.title}</h2>
 {q.code&&<><p>Student join code</p><strong className="code">{q.code}</strong></>}</div>
 {q.state==='draft'?<button disabled={busy} onClick={()=>change('open')}>Generate code & open</button>:q.code&&<button onClick={async()=>{try{await navigator.clipboard.writeText(q.code);C(true)}catch{prompt('Copy code',q.code)}}}><Copy/>{copied?'Copied':'Copy code'}</button>}</div>
 {q.code&&<div className="row"><button disabled={busy} className="light" onClick={()=>confirm('Invalidate the current code? Active students can continue.')&&change('rotate')}><RefreshCw/>New code</button><button disabled={busy} className="danger plain" onClick={()=>confirm('End all attempts immediately? Only saved answers count. This cannot be undone.')&&change('close')}>End quiz</button></div>}
 <details open={q.state==='draft'}><summary>Question paper & answer key</summary>{q.paper.map((x,i)=><Paper key={i} x={x} i={i}/>)}</details>
 <div className="row wrap"><h3>Student results ({q.results.length})</h3><button className="light" onClick={()=>go(base+'/'+q.id+'/report')}><BarChart3/>Overall report</button></div><p>{finished.length} completed · {finished.length?Math.round(finished.reduce((s,r)=>s+100*r.score/r.total,0)/finished.length)+'% average':'Awaiting submissions'} {q.code&&' · Updates every 10s'}</p>
 <input type="search" placeholder="Search name or receipt" value={search} onChange={e=>S(e.target.value)}/>
 {q.results.filter(r=>(r.student+' '+r.id).toLowerCase().includes(search.toLowerCase())).map(r=><button className="item" key={r.id} onClick={()=>go(base+'/'+q.id+'/results/'+r.id)}><div>{r.student}<p>#{r.id.slice(0,8)} · {r.answered}/{q.paper.length} answered</p></div><small>{r.finished?percent(r)+'%':'Active'}</small><ChevronRight/></button>)}</>
}
function Paper({x,i,a,report}){
 return <section><small>Q{i+1} · {report?(a===x.key?x.marks:0)+'/':''}{x.marks} MARKS</small><h3>{x.question}</h3>
 {x.options.map((o,n)=><p key={n} className={'ABCD'[n]===x.key?'good':''}>{'ABCD'[n]}. {o} {'ABCD'[n]===x.key&&<CheckCircle2 size={16}/>}</p>)}
 {report&&<b className={a===x.key?'good':'danger'}>Selected {a||'— (skipped)'} · Correct {x.key}</b>}</section>
}
function Report({r,path}){
 return <><div className="banner"><div><small>{r.title}</small><h2>{r.student}</h2><strong>{r.score}/{r.total} marks · {percent(r)}%</strong></div>
 {r.finished&&<a href={'/api/'+path+'?pdf=1'}><Download/>PDF report</a>}</div>
 <section><b>{r.answered}/{r.paper.length} attempted</b><p>{r.correct} correct · {r.wrong} wrong · {r.skipped} skipped</p><p>#{r.id.slice(0,8)} · Started {date(r.started)}<br/>{r.finished?'Ended '+date(r.finished):'In progress · reopen for latest answers'}</p><button className="light" onClick={()=>window.print()}>Print / Save as PDF</button></section>
 {r.paper.map((x,i)=><Paper key={i} x={x} i={i} a={r.answers[i]} report/>)}</>
}
function OverallReport({r,path,go}){
 const [filter,F]=useState('all'),[search,S]=useState('')
 const s=r.stats
 const shown=r.results.filter(x=>(filter==='all'||(filter==='completed'?!!x.finished:!x.finished))&&(x.student+' '+x.id).toLowerCase().includes(search.toLowerCase()))
 return <><div className="banner"><div><small>OVERALL REPORT · {r.state} · {r.minutes} MIN · {r.questions} QUESTIONS</small><h2>{r.title}</h2>
 <p>{s.completed} completed · {s.active} active · {r.totalMarks} total marks{r.state==='live'?' · Updates every 10s':''}</p></div>
 <div className="actions"><a href={'/api/'+path+'?pdf=1'}><Download/>PDF report</a><a href={'/api/'+path+'?xlsx=1'}><FileSpreadsheet/>Excel report</a></div></div>
 <div className="stats stats-4">{[
  [Users,s.completed+'/'+s.totalAttempts,'Completed'],
  [TrendingUp,s.completed?s.averagePercent+'%':'—',s.completed?'Avg ('+s.averageScore+'/'+r.totalMarks+')':'Average'],
  [Trophy,s.completed?s.highestPercent+'%':'—',s.completed?'High ('+s.highestScore+'/'+r.totalMarks+')':'Highest'],
  [TrendingDown,s.completed?s.lowestPercent+'%':'—',s.completed?'Low ('+s.lowestScore+'/'+r.totalMarks+')':'Lowest']
 ].map(([Icon,n,label])=><section key={label}><Icon/><h2>{n}</h2>{label}</section>)}</div>
 <div className="row wrap controls"><div className="actions"><select aria-label="Attempt status" value={filter} onChange={e=>F(e.target.value)}><option value="all">All ({r.results.length})</option><option value="completed">Completed ({s.completed})</option><option value="active">Active ({s.active})</option></select>
 <button className="light" onClick={()=>window.print()}>Print / Save as PDF</button></div></div>
 <input className="controls" type="search" placeholder="Search name or receipt" value={search} onChange={e=>S(e.target.value)}/>
 <section className="table-card">{!shown.length?<p>{r.results.length?'No matching attempts.':'No student attempts recorded yet.'}</p>:<div className="table-wrap"><table className="report-table">
 <thead><tr><th>Rank</th><th>Student</th><th>Receipt</th><th>Status</th><th>Attempted</th><th>C / W / S</th><th>Score</th><th>%</th><th>Started</th><th>Ended</th></tr></thead>
 <tbody>{shown.map(x=><tr key={x.id}>
  <td>{x.rank??'—'}</td>
  <td><button className="link-btn" onClick={()=>go(base+'/'+r.id+'/results/'+x.id)}>{x.student}</button></td>
  <td>#{x.id.slice(0,8)}</td>
  <td><span className={x.finished?'badge done':'badge live'}>{x.finished?'Completed':'Active'}</span></td>
  <td>{x.answered}/{r.questions}</td>
  <td>{x.correct}/{x.wrong}/{x.skipped}</td>
  <td>{x.score}/{r.totalMarks}</td>
  <td>{x.finished?x.percent+'%':'—'}</td>
  <td>{date(x.started)}</td>
  <td>{x.finished?date(x.finished):'—'}</td>
 </tr>)}</tbody></table></div>}</section></>
}
