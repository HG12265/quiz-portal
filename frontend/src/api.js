export async function api(path,body){
 const file=body instanceof File
 const response=await fetch('/api/'+path,{method:body?'POST':'GET',headers:{'X-Quizora':'1',...(body?{'Content-Type':file?'application/octet-stream':'application/json'}:{})},body:file?body:JSON.stringify(body),signal:AbortSignal.timeout(15000)})
 const data=await response.json()
 if(!response.ok)throw Object.assign(new Error(data.error||'Please retry.'),{status:response.status})
 return data
}
export const base='admin/quizzes'
