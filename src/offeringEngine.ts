import type {Conversation,OfferingRecommendation,Product,Prospect,ResearchLead} from './db'

type EvidenceItem={text:string;urls:string[];kind:'relevance'|'recent activity'|'prospect note'}
const STOP=new Set('about above after again also among and any are around been before being between business could does each from have into just more most other over their there these they this those through under until very what when where which while with your will would that them then than such some into help helps based'.split(' '))
function words(value:string){return (value.toLowerCase().match(/[a-z0-9]{3,}/g)||[]).filter(x=>!STOP.has(x))}
function unique<T>(items:T[]){return [...new Set(items)]}
function safeHttpUrls(items:string[]){return unique(items.filter(value=>{try{return ['http:','https:'].includes(new URL(value).protocol)}catch{return false}}))}
export function normalizeSavedRecommendations(value:unknown):OfferingRecommendation[]{
 if(!Array.isArray(value))return []
 const text=(x:unknown)=>typeof x==='string'?x:''
 const list=(x:unknown)=>Array.isArray(x)?x.filter((v):v is string=>typeof v==='string'):[]
 return value.filter((x):x is Record<string,unknown>=>!!x&&typeof x==='object').map(x=>({offeringId:text(x.offeringId),offeringName:text(x.offeringName),score:Number.isFinite(x.score)?Number(x.score):0,relevanceExplanation:text(x.relevanceExplanation),problemOrNeed:text(x.problemOrNeed),supportingEvidence:list(x.supportingEvidence),sourceUrls:safeHttpUrls(list(x.sourceUrls)),confidence:x.confidence==='Strong'?'Strong' as const:'Possible' as const,uncertainties:list(x.uncertainties),suggestedApproach:text(x.suggestedApproach),matchTerms:list(x.matchTerms),campaignId:text(x.campaignId)||undefined})).filter(x=>Boolean(x.offeringId&&x.offeringName&&x.supportingEvidence.length&&x.sourceUrls.length))
}
function evidenceFor(prospect:Prospect,leads:ResearchLead[]):EvidenceItem[]{
 const selected=leads.filter(x=>x.approvedProspectId===prospect.id)
 const out:EvidenceItem[]=[]
 for(const lead of selected){
  if(lead.relevanceEvidence?.trim())out.push({text:lead.relevanceEvidence.trim(),urls:safeHttpUrls(lead.relevanceSources||[]),kind:'relevance'})
  if(lead.recentActivityEvidence?.trim())out.push({text:lead.recentActivityEvidence.trim(),urls:safeHttpUrls(lead.recentActivitySources||[]),kind:'recent activity'})
 }
 if(prospect.evidence?.trim())out.push({text:prospect.evidence.trim(),urls:safeHttpUrls(selected.flatMap(l=>l.relevanceSources||[])),kind:'prospect note'})
 return out.filter(x=>x.urls.length)
}
export function recommendOfferings(prospect:Prospect,offerings:Product[],leads:ResearchLead[]):OfferingRecommendation[]{
 const evidence=evidenceFor(prospect,leads)
 if(!evidence.length)return []
 const evidenceText=evidence.map(x=>x.text).join(' '),evidenceTokens=new Set(words(evidenceText))
 if(!evidenceTokens.size)return []
 const recommendations=offerings.filter(x=>!x.archived).map(offer=>{
  const audienceFields=[offer.audience,offer.characteristics].filter(Boolean).join(' ')
  const problemFields=[offer.problem,offer.description,offer.featuresBenefits].filter(Boolean).join(' ')
  const targetFields=[audienceFields,problemFields].filter(Boolean).join(' ')
  const audienceMatches=unique(words(audienceFields)).filter(token=>evidenceTokens.has(token))
  const problemMatches=unique(words(problemFields)).filter(token=>evidenceTokens.has(token))
  const matched=unique([...audienceMatches,...problemMatches])
  const score=matched.length
  const matchedEvidence=evidence.filter(item=>words(item.text).filter(token=>matched.includes(token)).length>=2)
  return {offer,score,matched,matchedEvidence,audienceMatches,problemMatches}
 }).filter(x=>x.score>=4&&x.audienceMatches.length>0&&x.problemMatches.length>0&&x.matchedEvidence.length>0).sort((a,b)=>b.score-a.score).slice(0,3)
 return recommendations.map(({offer,score,matchedEvidence})=>{
  const sourceUrls=unique(matchedEvidence.flatMap(e=>e.urls))
  const strongest=matchedEvidence.map(e=>e.text).sort((a,b)=>b.length-a.length)[0]
  const confidence:OfferingRecommendation['confidence']=score>=5&&sourceUrls.length>=2?'Strong':'Possible'
  return {offeringId:offer.id,offeringName:offer.name,score,relevanceExplanation:`Recorded public evidence overlaps with the offering’s audience or description (${matchedEvidence.map(e=>e.kind).join(', ')}). This is a relevance signal, not proof of need or buying intent.`,problemOrNeed:`Possible area to explore: ${offer.problem?.trim()||'the situation described in the offering details'}. The available evidence does not establish that the prospect experiences this problem.`,supportingEvidence:matchedEvidence.map(e=>e.text),sourceUrls,confidence,uncertainties:unique(['No evidence establishes a current need or purchase intention.',...(evidence.length<2?['Only one recorded evidence item is available.']:[]),...(sourceUrls.length<2?['Evidence is linked to fewer than two source URLs.']:[])]),suggestedApproach:`Ask whether ${offer.audience?.trim()||'the stated use case'} is relevant to their current priorities before describing the offering in detail.`,matchTerms:matchedEvidence.length?words(strongest).filter(t=>targetFieldsHas(offer,t)).slice(0,8):[]}
 })
}
function targetFieldsHas(offer:Product,term:string){return [offer.audience,offer.problem,offer.characteristics,offer.description,offer.featuresBenefits].some(x=>x?.toLowerCase().includes(term))}

export type WritingApproach='Consultative'|'Problem-solving'|'Informational'|'Direct offer'|'Follow-up'
export function preparePersonalizedEmail(prospect:Prospect,offer:Product,recommendation:OfferingRecommendation,leads:ResearchLead[],conversations:Conversation[],approach:WritingApproach):{subject:string;message:string;evidence:EvidenceItem[];warning?:string}{
 const evidence=evidenceFor(prospect,leads).filter(item=>item.text&&item.urls.length)
 if(!evidence.length)return {subject:'',message:'',evidence:[],warning:'There is no prospect relevance evidence linked to a saved source URL. Add and review public evidence before preparing personalized outreach.'}
 const fact=evidence[0],firstUrl=fact.urls[0]
 const prior=conversations.filter(c=>c.prospectId===prospect.id).flatMap(c=>c.messages).sort((a,b)=>b.messageDate.localeCompare(a.messageDate))[0]
 const priorText=prior?.content?.replace(/\s+/g,' ').trim().slice(0,220)
 const greeting=prospect.name?.trim()?`Hi ${prospect.name.trim().split(/\s+/)[0]},`:`Hello ${prospect.company||'there'},`
 const intro=approach==='Follow-up'&&prior?prior.direction==='incoming'&&priorText?`Thanks for your note${prior.subject?` about “${prior.subject}”`:''}. You mentioned: “${priorText}”.`:`I’m following up on our earlier conversation${prior.subject?` about “${prior.subject}”`:''}.`:`My notes from the public source at ${firstUrl} say: “${fact.text}” (${fact.kind}).`
 const value=offer.problem?.trim()?` ${offer.name} is designed for ${offer.audience?.trim()||'people in this situation'} and may be relevant to explore because it addresses ${offer.problem.trim()}. I don’t know whether that is a current priority for you.`:` ${offer.name} may be relevant to explore based on its description: ${offer.description||offer.audience}.`
 const ask=approach==='Informational'?'Would a short overview be useful?':approach==='Direct offer'?'Would you be open to reviewing the details?':approach==='Follow-up'?'Would you like me to send any additional information?':'Would this be relevant to your current plans?'
 const message=`${greeting}\n\n${intro}${value}\n\n${ask}\n\nBest,\nJesse`
 const subject=approach==='Follow-up'&&prior?.subject?`Re: ${prior.subject.replace(/^re:\s*/i,'')}`:`A question about ${offer.name}`
 return {subject,message,evidence:fact? [fact]:[],warning:recommendation.confidence==='Possible'?'This is a possible fit only. Review the evidence and soften or remove the offer if it does not match the prospect.':undefined}
}
