// Run only on a disposable test instance. Creates a quiz and two attempts.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const url='http://127.0.0.1:3000/'
const browser=await chromium.launch()
async function phone(width){
 const page=await browser.newPage({viewport:{width,height:790},isMobile:true,hasTouch:true})
 page.setDefaultTimeout(8000)
 page.on('pageerror',e=>console.error(e))
 return page
}
async function fits(p){
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Horizontal overflow')
}
try{
 const admin=await phone(375)
 assert.equal((await admin.request.get(url+'api/admin/quizzes')).status(),401)
 await admin.goto(url+'#admin')
 await admin.getByLabel('Email').fill(process.env.ADMIN_EMAIL)
 await admin.getByLabel('Password').fill(process.env.ADMIN_PASSWORD)
 await admin.getByRole('button',{name:'Sign in'}).click()
 await admin.getByText('New quiz').click()
 const xlsx=await admin.request.get(url+'api/admin/template')
 assert(xlsx.ok())
 await admin.getByLabel('Quiz title').fill('Department test')
 await admin.locator('input[type=file]').setInputFiles({name:'test.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:await xlsx.body()})
 await admin.getByText('Create draft & preview').click()
 await admin.getByText('Generate code & open').click()
 const code=await admin.locator('.code').innerText()
 await fits(admin)
 for(const width of [320,412]){
  const p=await phone(width)
  await p.goto(url)
  await p.getByLabel('Full name').fill('Student '+width)
  await fits(p)
  await p.getByText('Continue').click()
  await p.getByLabel('Quiz code').fill(code)
  await p.getByText('Start quiz').click()
  await p.getByText('Queue',{exact:false}).click()
  await p.getByText(/1\/2 answered · Saved/).waitFor()
  await fits(p)
  await p.reload()
  await p.getByText(/1\/2 answered · Saved/).waitFor()
  await p.getByText('Next').click()
  p.once('dialog',d=>d.accept())
  await p.getByText('Submit quiz').click()
  await p.getByText('Quiz submitted').waitFor()
 }
 await admin.getByRole('button',{name:'Back',exact:true}).click()
 await admin.getByText('Department test').first().click()
 await admin.getByText('Student 320',{exact:false}).click()
 await admin.getByText('1/2 attempted').waitFor()
 await fits(admin)
 const href=await admin.getByText('PDF report').getAttribute('href')
 const pdf=await admin.request.get(new URL(href,url).href)
 assert.equal((await pdf.body()).subarray(0,5).toString(),'%PDF-')
 console.log('Mobile flow passed')
}finally{await browser.close()}
