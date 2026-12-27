import type {Prospect,ResearchLead,Store} from './db'
import {normalizeResearchUrl,normalizeUrlsInText,normalizeUrlList} from './urlUtils'

export type ExtractedCandidate=Omit<ResearchLead,'id'|'batchId'|'campaignId'|'productId'|'status'|'createdAt'|'duplicateAction'|'duplicateProspectId'|'approvedProspectId'> & {duplicateAction?:'keep'|'update'|'merge';duplicateProspectId?:string}

const fieldAliases:Record<string,string[]>={
 name:['name','prospect name','business name','professional name'],prospectType:['type','prospect type'],country:['country'],city:['city'],website:['website','website/profile','profile','website or profile','website/profile url'],email:['email','published email','public email','contact email','email address'],emailSource:['email source url','exact email source url','email source','source url for email'],relevanceEvidence:['relevance evidence','evidence of relevance','relevant services','services','professional activity','business relevance'],relevanceSources:['relevance source urls','relevance sources','source urls for relevance'],recentActivityEvidence:['recent activity evidence','recent activity','recent activity evidence (what and source)'],recentActivityDate:['recent activity date','activity date','date of activity'],recentActivitySources:['recent activity source urls','recent activity sources'],suitability:['suitability','product suitability','suitability for product'],uncertainty:['uncertainty','uncertainties','missing information','uncertainty and missing information']
}
type CandidateFields=Omit<ExtractedCandidate,'duplicateAction'|'duplicateProspectId'>
export type FailedResearchSection={index:number;heading:string}
export type ResearchExtraction={detectedSections:number;candidates:ExtractedCandidate[];failedSections:FailedResearchSection[];usedFallback:boolean}
export function normalizeCandidateUrls(candidate:ExtractedCandidate):ExtractedCandidate{return {...candidate,website:normalizeUrlsInText(candidate.website),emailSource:normalizeUrlsInText(candidate.emailSource),relevanceSources:normalizeUrlList(candidate.relevanceSources),recentActivitySources:normalizeUrlList(candidate.recentActivitySources)}}
export function normalizeResearchLeadUrls(lead:ResearchLead):ResearchLead{return {...lead,website:normalizeUrlsInText(lead.website),emailSource:normalizeUrlsInText(lead.emailSource),relevanceSources:normalizeUrlList(lead.relevanceSources),recentActivitySources:normalizeUrlList(lead.recentActivitySources)}}
export function normalizeProspectUrls(prospect:Prospect):Prospect{return {...prospect,website:prospect.website?normalizeUrlsInText(prospect.website):prospect.website,emailSource:normalizeUrlsInText(prospect.emailSource)}}
const emptyFields=():CandidateFields=>({name:'',prospectType:'',country:'',city:'',website:'',email:'',emailSource:'',sourceChecked:false,emailVisible:false,emailVerificationNotes:'',relevanceEvidence:'',relevanceSources:[],relevanceChecked:false,recentActivityEvidence:'',recentActivityDate:'',recentActivitySources:[],recentActivityChecked:false,suitability:'',uncertainty:''})
function cleanFormatting(value:string){return value.replace(/\\([@&])/g,'$1').replace(/&#x20;/gi,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/<br\s*\/?>/gi,' ').replace(/\s+$/,'').trim().replace(/^\*\*(.*?)\*\*$/,'$1').replace(/^__(.*?)__$/,'$1')}
function normalizeLabel(value:string){return cleanFormatting(value).toLocaleLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim()}
const aliasLookup=new Map(Object.entries(fieldAliases).flatMap(([key,names])=>names.map(name=>[normalizeLabel(name),key] as const)))
function headingInfo(line:string):{name:string;label:string}|null{
 let text=line.trim().replace(/^#{1,6}\s*/,'').trim()
 text=text.replace(/^(?:\*\*?|__?)/,'').replace(/(?:\*\*?|__?)\s*$/,'').trim()
 const match=text.match(/^Prospect\s*#?\s*(\d+)\s*(?:[—–:-]\s*(.+?))?\s*$/i)
 if(!match)return null
 return {name:cleanFormatting(match[2]||''),label:`Prospect ${match[1]}${match[2]?` — ${cleanFormatting(match[2])}`:''}`}
}
function headingAt(line:string){return /^\s*#{1,6}\s+/.test(line)&&headingInfo(line)!==null}
function extractUrls(value:string){
 const cleaned=cleanFormatting(value).replace(/\\&/g,'&')
 const markdown=[...cleaned.matchAll(/\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/gi)].map(m=>m[1])
 const withoutMarkdown=cleaned.replace(/\[[^\]]*\]\(https?:\/\/[^)\s]+\)/gi,'')
 const plain=[...withoutMarkdown.matchAll(/https?:\/\/[^\s<>\])]+/gi)].map(m=>m[0].replace(/[.,;]+$/,''))
 return [...new Set([...markdown,...plain].map(url=>normalizeResearchUrl(url.replace(/\\&/g,'&'))))].filter(url=>!/(?:google\.com\/s2\/favicons|favicon)/i.test(url))
}
function parseFieldLine(line:string):{key:string;value:string}|null{
 const match=line.match(/^\s*(?:[-*+]\s*)?(?:\*\*|__)?([^:*]{1,90}?)(?:\*\*|__)?\s*:\s*(?:\*\*|__)?(.*?)(?:\*\*|__)?\s*$/)
 if(!match)return null
 const key=aliasLookup.get(normalizeLabel(match[1]))
 return key?{key,value:cleanFormatting(match[2])}:null
}
function isImageOrSearchArtifact(line:string){const x=line.trim();return /^!?\[image\]\(/i.test(x)||/^<img\b/i.test(x)||/google\.com\/s2\/favicons/i.test(x)||/^[-*]?\s*(?:portfolio|behance|freelance web developer|software developer|design & data analysis|let.s work together!?)(?:\s*\+\d+)?$/i.test(x)}
function isEmptyValue(value:string){return /^(?:n\/?a|none|unknown|not (?:found|specified|provided|available|listed|applicable)|unavailable|no (?:public )?(?:email|source)|[-—])\.?$/i.test(cleanFormatting(value))}
function extractSection(block:string,headingName=''):CandidateFields{
 const fields=emptyFields(), collected:Record<string,string[]>={}, urls:Record<string,string[]>={}
 let activeKey=''
 for(const rawLine of block.split(/\r?\n/)){
  const line=rawLine.replace(/\\$/,'').trim()
  if(!line)continue
  if(/^#{1,6}\s+/.test(line)&&!headingAt(line))break
  if(isImageOrSearchArtifact(line)){activeKey='';continue}
  const field=parseFieldLine(line)
  if(field){activeKey=field.key;if(!isEmptyValue(field.value))(collected[activeKey]??=[]).push(field.value);continue}
  if(!activeKey)continue
  const value=cleanFormatting(line.replace(/^[-*+]\s*/,'').replace(/^\\-/,'-'))
  if(!value)continue
  if(activeKey==='relevanceSources'||activeKey==='recentActivitySources'){
   urls[activeKey]=[...(urls[activeKey]||[]),...extractUrls(value)]
  }else (collected[activeKey]??=[]).push(value)
 }
 for(const [key,values] of Object.entries(collected)){
  const value=values.join('\n').trim()
  if(key==='relevanceSources'||key==='recentActivitySources')continue
  if(key==='website'||key==='emailSource'){
   const found=values.flatMap(extractUrls)
   ;(fields as any)[key]=found[0]||normalizeUrlsInText(cleanFormatting(value))
  }else (fields as any)[key]=cleanFormatting(value)
 }
 for(const key of ['relevanceSources','recentActivitySources'] as const){
  const found=[...(urls[key]||[]),...(collected[key]||[]).flatMap(extractUrls)]
  ;(fields as any)[key]=normalizeUrlList([...new Set(found)])
 }
 fields.name=cleanFormatting(headingName)||cleanFormatting(fields.name)
 if(fields.email)fields.email=fields.email.replace(/\\([@.])/g,'$1').replace(/\s*@\s*/g,'@').trim()
 return fields
}
function finishCandidate(fields:CandidateFields):ExtractedCandidate{return {...fields,duplicateAction:undefined}}
/** Counts only numbered prospect headings; summaries and ranked name lists remain part of the source response. */
export function parseResearchReport(response:string):ResearchExtraction{
 const lines=response.split(/\r?\n/), headings:Array<{line:number;info:{name:string;label:string}}>=[]
 lines.forEach((line,index)=>{const info=headingInfo(line);if(info)headings.push({line:index,info})})
 if(!headings.length)return {detectedSections:0,candidates:[finishCandidate(extractSection(response))],failedSections:[],usedFallback:true}
 const candidates:ExtractedCandidate[]=[],failedSections:FailedResearchSection[]=[]
 headings.forEach((heading,index)=>{
  const section=lines.slice(heading.line+1,headings[index+1]?.line??lines.length).join('\n')
  const candidate=finishCandidate(extractSection(section,heading.info.name))
  if(!candidate.name)failedSections.push({index:index+1,heading:heading.info.label})
  else candidates.push(candidate)
 })
 return {detectedSections:headings.length,candidates,failedSections,usedFallback:false}
}
/** Backward-compatible candidate-only API used by existing callers. */
export function parseResearchResponse(response:string):ExtractedCandidate[]{return parseResearchReport(response).candidates}
export function missingCandidateFields(candidate:ExtractedCandidate){
 const fields:Array<[string,unknown]>=[['Name',candidate.name],['Prospect type',candidate.prospectType],['Country',candidate.country],['City',candidate.city],['Website/profile',candidate.website],['Published email',candidate.email],['Email-source URL',candidate.emailSource],['Relevance evidence',candidate.relevanceEvidence],['Relevance source URLs',candidate.relevanceSources],['Recent-activity evidence',candidate.recentActivityEvidence],['Recent-activity date',candidate.recentActivityDate],['Recent-activity source URLs',candidate.recentActivitySources],['Suitability',candidate.suitability],['Uncertainty',candidate.uncertainty]]
 return fields.filter(([,value])=>Array.isArray(value)?value.length===0:!String(value||'').trim()).map(([name])=>name)
}
export function normalizeIdentity(value:string){return value.toLocaleLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ')}
export function domainOf(value:string){try{return new URL(value.startsWith('http')?value:`https://${value}`).hostname.toLowerCase().replace(/^www\./,'')}catch{return ''}}
export function findPossibleDuplicates(candidate:Pick<ExtractedCandidate,'name'|'email'|'website'>,prospects:Prospect[]){const name=normalizeIdentity(candidate.name),email=candidate.email.trim().toLocaleLowerCase(),domain=domainOf(candidate.website);return prospects.filter(p=>{const pName=normalizeIdentity(p.company||p.name),pEmail=p.email.trim().toLocaleLowerCase(),pDomain=domainOf(p.website||'');return (!!name&&name===pName)||(!!email&&email===pEmail)||(!!domain&&domain===pDomain)})}
export function qualifyResearchLead(lead:ResearchLead,batchName:string,existing:Prospect[]):{prospects:Prospect[];approved:Prospect}{
 lead=normalizeResearchLeadUrls(lead)
 if(!lead.email.trim()||!lead.emailSource.trim()||!lead.sourceChecked||!lead.emailVisible||!lead.relevanceEvidence.trim()||!lead.relevanceChecked)throw new Error('To qualify, record a published email and exact source URL, check that the page is open and the email is visibly present, and verify the relevance evidence.')
 const linked=lead.duplicateProspectId?existing.find(p=>p.id===lead.duplicateProspectId):undefined
 if(lead.duplicateAction&&lead.duplicateAction!=='keep'&&!linked)throw new Error('The selected duplicate record is no longer available. Review the duplicate choice before qualifying.')
 if(lead.duplicateAction==='merge'&&linked?.email&&linked.email.trim().toLocaleLowerCase()!==lead.email.trim().toLocaleLowerCase())throw new Error('The existing record has a different email. Choose Update existing or Keep separate so the verified email is not confused with the old address.')
 const newId=linked?.id||crypto.randomUUID()
 const previousEmail=linked?.email&&linked.email.trim()!==lead.email.trim()?`Previous email kept for reference: ${linked.email}`:''
 const previousEmailSource=linked?.emailSource&&linked.emailSource.trim()!==lead.emailSource.trim()?`Previous email source kept for reference: ${linked.emailSource}`:''
 const context=[lead.city&&`City: ${lead.city}`,lead.website&&`Website/profile: ${lead.website}`,lead.relevanceEvidence&&`Relevance: ${lead.relevanceEvidence}`,lead.relevanceSources.length&&`Relevance sources: ${lead.relevanceSources.join(', ')}`,`Relevance evidence checked by user: Yes`,lead.recentActivityEvidence&&`Recent activity: ${lead.recentActivityEvidence}`,lead.recentActivityDate&&`Activity date: ${lead.recentActivityDate}`,lead.recentActivitySources.length&&`Activity sources: ${lead.recentActivitySources.join(', ')}`,`Recent activity evidence checked by user: ${lead.recentActivityChecked?'Yes':'No'}`,lead.suitability&&`Product suitability: ${lead.suitability}`,lead.uncertainty&&`Uncertainty: ${lead.uncertainty}`,`Research-reported email: ${lead.email}`,`Research-reported email source: ${lead.emailSource}`,previousEmail,previousEmailSource,`Email source checked by user: Yes`,`Email visibly found by user: Yes`,lead.emailVerificationNotes&&`Email verification notes: ${lead.emailVerificationNotes}`,`Research batch: ${batchName}`].filter(Boolean).join('\n')
 const base=linked?{...linked}:{} as Partial<Prospect>
 const useNew=lead.duplicateAction==='update'
 const approved:Prospect={id:newId,name:useNew||!linked?.name?lead.name:linked.name,company:useNew||!linked?.company?lead.name:linked.company,country:useNew||!linked?.country?lead.country:linked.country,email:lead.email,emailSource:lead.emailSource,evidence:useNew||!linked?.evidence?lead.relevanceEvidence:linked.evidence,productId:lead.productId,offeringIds:lead.offeringIds?.length?lead.offeringIds:[lead.productId],stage:'Qualified',notes:[base.notes,context].filter(Boolean).join('\n\n'),createdAt:linked?.createdAt||lead.createdAt,website:useNew||!linked?.website?lead.website:linked.website,city:useNew||!linked?.city?lead.city:linked.city,prospectType:useNew||!linked?.prospectType?lead.prospectType:linked.prospectType}
 return {approved,prospects:linked?existing.map(p=>p.id===linked.id?approved:p):[...existing,approved]}
}
