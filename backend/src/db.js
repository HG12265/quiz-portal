import {readFileSync} from 'node:fs'
export const schema=readFileSync(new URL('../schema.sql',import.meta.url),'utf8')
export async function connect(){
 const {default:mysql}=await import('mysql2/promise')
 const e=process.env
 const allowPublicKeyRetrieval=['127.0.0.1','localhost','::1'].includes(e.DB_HOST?.trim().toLowerCase())
 const pool=mysql.createPool({host:e.DB_HOST,port:Number(e.DB_PORT),database:e.DB_NAME,user:e.DB_USER,password:e.DB_PASSWORD,charset:'utf8mb4',connectionLimit:16,queueLimit:300,allowPublicKeyRetrieval})
 for(const sql of schema.split(';').filter(x=>x.trim())) await pool.query(sql)
 const query=c=>async(sql,...params)=>(await c.execute(sql,params))[0]
 return {run:query(pool),close:()=>pool.end(),async tx(fn){
  const c=await pool.getConnection()
  try{await c.beginTransaction();const result=await fn(query(c));await c.commit();return result}
  catch(e){await c.rollback();throw e}finally{c.release()}
 }}
}
