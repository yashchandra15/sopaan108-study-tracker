// A refreshed JWT's iat is not evidence of a recent interactive authentication.
// Only an authentication-method timestamp in verified claims qualifies.
export function recentlyAuthenticated(claims:unknown,userId:string,now=Math.floor(Date.now()/1000)){
 if(!claims||typeof claims!=='object')return false
 const c=claims as {sub?:unknown,amr?:unknown}
 if(c.sub!==userId||!Array.isArray(c.amr))return false
 return c.amr.some(a=>{
  if(!a||typeof a!=='object')return false
  const {method,timestamp}=a as {method?:unknown,timestamp?:unknown}
  return typeof method==='string'&&!['anonymous','token_refresh','refresh_token'].includes(method)&&typeof timestamp==='number'&&Number.isFinite(timestamp)&&timestamp<=now+30&&timestamp>=now-900
 })
}
