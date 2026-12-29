import {getChatGPTUser} from "./chatgpt-auth"
export async function identity(){
 const user=await getChatGPTUser()
 return user?.userId || (process.env.NODE_ENV==='development'?'preview-user':null)
}
