const trackingParameters=new Set([
 'gclid','dclid','gclsrc','gbraid','wbraid','msclkid','fbclid','igshid','ttclid','twclid','yclid',
 'gad_source','gad_campaignid','srsltid','mc_cid','mc_eid','mkt_tok','_hsenc','_hsmi',
 'vero_id','vero_conv','oly_anon_id','oly_enc_id','epik','_gl','_ga','ref_src','li_fat_id',
 'sccid','irclickid','rdt_cid'
])
const attributionParameters=new Set(['ref','referrer','source','via'])
const aiReferrers=/\b(?:chatgpt|openai|perplexity|claude|anthropic|gemini|copilot|you\.com)(?:\.com|\.ai)?\b/i

function isTrackingParameter(key:string,value:string){
 const normalized=key.toLowerCase()
 if(normalized.startsWith('utm_')||trackingParameters.has(normalized))return true
 return attributionParameters.has(normalized)&&aiReferrers.test(value)
}

/** Remove known tracking parameters while preserving the destination URL's other parts. */
export function normalizeResearchUrl(value:string):string{
 const original=value.trim().replace(/&amp;/gi,'&').replace(/\\&/g,'&')
 if(!original)return value
 try{
  const url=new URL(original)
  if(url.protocol!=='http:'&&url.protocol!=='https:')return value
  const remove:string[]=[]
  url.searchParams.forEach((paramValue,key)=>{if(isTrackingParameter(key,paramValue))remove.push(key)})
  if(!remove.length)return original
  remove.forEach(key=>url.searchParams.delete(key))
  return url.toString()
 }catch{return value}
}

/** Clean URLs embedded in a source field without rewriting surrounding text. */
export function normalizeUrlsInText(value:string):string{
 return value.replace(/https?:\/\/[^\s<>"']+/gi,raw=>{
  let url=raw,trailing=''
  while(/[.,;!?]$/.test(url)){trailing=url.slice(-1)+trailing;url=url.slice(0,-1)}
  while(url.endsWith(')')&&(url.match(/\)/g)||[]).length>(url.match(/\(/g)||[]).length){trailing=')'+trailing;url=url.slice(0,-1)}
  return normalizeResearchUrl(url)+trailing
 })
}

export function normalizeUrlList(values:string[]):string[]{
 return [...new Set(values.map(value=>normalizeUrlsInText(value.trim())).filter(Boolean))]
}
