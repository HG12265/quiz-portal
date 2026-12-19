import {connect} from './db.js'
import {password,check} from './core.js'
const email=process.env.ADMIN_EMAIL?.trim().toLowerCase(), pass=process.env.ADMIN_PASSWORD
check(email?.includes('@')&&pass?.length>=14&&pass.length<=128,'Set ADMIN_EMAIL and a 14–128 character ADMIN_PASSWORD in .env')
const db=await connect()
try{
 await db.tx(async run=>{
  const digest=await password(pass)
  await run('INSERT INTO admins(email,password_hash) VALUES(?,?) ON DUPLICATE KEY UPDATE password_hash=?',email,digest,digest)
  await run('DELETE FROM sessions WHERE email=?',email)
 })
 console.log('Administrator saved. Clear ADMIN_PASSWORD in .env now.')
}finally{await db.close()}
