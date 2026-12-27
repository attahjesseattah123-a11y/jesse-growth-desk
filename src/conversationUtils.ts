import type {Conversation,ConversationMessage,ConversationStatus,Draft,Prospect} from './db'
import {gmailHeader,gmailMessageBody,parseGmailAddresses,type GmailThread,type GmailThreadMessage} from './gmailApi'

export async function sendAndRecordConfirmedDraft(send:()=>Promise<{id?:string;threadId?:string}>,draft:Draft,prospect:Prospect,conversations:Conversation[],sentAt=new Date().toISOString()):Promise<{sentDraft:Draft;conversations:Conversation[]}>{
 const result=await send()
 const sentDraft:Draft={...draft,status:'Sent',sentAt,gmailMessageId:result.id,gmailThreadId:result.threadId,gmailSendState:'sent'}
 return {sentDraft,conversations:upsertSentDraftConversation(conversations,sentDraft,prospect,sentAt)}
}

export function sortConversationMessages(messages:ConversationMessage[]):ConversationMessage[]{
 return [...messages].sort((a,b)=>a.messageDate.localeCompare(b.messageDate)||a.id.localeCompare(b.id))
}

export function latestConversationMessage(conversation:Conversation):ConversationMessage|undefined{
 const messages=sortConversationMessages(conversation.messages)
 return messages[messages.length-1]
}

export function makeOutgoingHistoryMessage(draft:Draft,prospect?:Prospect):ConversationMessage{
 return {id:`draft-${draft.id}`,gmailMessageId:draft.gmailMessageId,direction:'outgoing',senderName:'Jesse',senderEmail:'',recipients:[draft.recipient||prospect?.email||''].filter(Boolean),subject:draft.subject||'',messageDate:draft.sentAt||draft.createdAt,content:draft.message||'',contentType:'text/plain',source:draft.gmailMessageId?'gmail-sent':'manually-recorded',linkedDraftId:draft.id}
}

export function upsertSentDraftConversation(conversations:Conversation[],draft:Draft,prospect:Prospect,updatedAt:string):Conversation[]{
 if(draft.status!=='Sent'||draft.prospectId!==prospect.id)throw new Error('Only a confirmed sent draft can be added to its prospect conversation.')
 const matching=conversations.find(c=>c.prospectId===prospect.id&&(
  (!!draft.gmailThreadId&&c.gmailThreadId===draft.gmailThreadId)||
  c.linkedDraftIds.includes(draft.id)||
  (!!draft.gmailMessageId&&c.messages.some(m=>m.gmailMessageId===draft.gmailMessageId))
 ))
 const outgoing=makeOutgoingHistoryMessage(draft,prospect)
 if(!matching){
  const messages=[outgoing]
  const conversation:Conversation={id:`gmail-thread-${draft.gmailThreadId||draft.gmailMessageId||draft.id}-${prospect.id}`,gmailThreadId:draft.gmailThreadId,prospectId:prospect.id,linkedDraftIds:[draft.id],matchState:'matched',status:'Waiting',createdAt:updatedAt,updatedAt,lastMessageAt:outgoing.messageDate,messages}
  return [conversation,...conversations]
 }
 const hasMessage=matching.messages.some(m=>m.gmailMessageId&&m.gmailMessageId===draft.gmailMessageId||m.linkedDraftId===draft.id)
 const messages=sortConversationMessages(hasMessage?matching.messages:[...matching.messages,outgoing])
 const updated:Conversation={...matching,gmailThreadId:matching.gmailThreadId||draft.gmailThreadId,linkedDraftIds:matching.linkedDraftIds.includes(draft.id)?matching.linkedDraftIds:[...matching.linkedDraftIds,draft.id],matchState:'matched',status:'Waiting',messages,updatedAt,lastMessageAt:messages[messages.length-1]?.messageDate||updatedAt}
 return conversations.map(c=>c.id===matching.id?updated:c)
}

export function linkSentDraft(conversation:Conversation,draft:Draft,prospect:Prospect|undefined,updatedAt:string):Conversation{
 if(draft.status!=='Sent')throw new Error('Only sent outreach drafts can be linked to a conversation.')
 if(!conversation.prospectId||conversation.prospectId!==draft.prospectId)throw new Error('Match this conversation to the same prospect as the sent outreach before linking it.')
 if(conversation.gmailThreadId&&draft.gmailThreadId&&conversation.gmailThreadId!==draft.gmailThreadId)throw new Error('This draft belongs to a different Gmail thread.')
 if(conversation.linkedDraftIds.includes(draft.id))return conversation
 const message=makeOutgoingHistoryMessage(draft,prospect)
 const messages=sortConversationMessages([...conversation.messages,message])
 return {...conversation,gmailThreadId:conversation.gmailThreadId||draft.gmailThreadId,linkedDraftIds:[...conversation.linkedDraftIds,draft.id],messages,updatedAt,lastMessageAt:messages[messages.length-1]?.messageDate||conversation.lastMessageAt}
}

export function appendConversationMessage(conversation:Conversation,message:ConversationMessage,updatedAt:string):Conversation{
 if(conversation.messages.some(existing=>existing.id===message.id||message.gmailMessageId&&existing.gmailMessageId===message.gmailMessageId))return conversation
 const messages=sortConversationMessages([...conversation.messages,message])
 return {...conversation,messages,updatedAt,lastMessageAt:messages[messages.length-1]?.messageDate||conversation.lastMessageAt,status:conversation.prospectId?'Needs review':'Unmatched',matchState:conversation.prospectId?'matched':'unmatched'}
}

export function createManualConversation(id:string,now:string,incoming:ConversationMessage,prospectId?:string,draft?:Draft,prospect?:Prospect):Conversation{
 if(draft&&(draft.status!=='Sent'||!prospectId||draft.prospectId!==prospectId))throw new Error('Link only a sent outreach draft for the selected prospect.')
 const messages=sortConversationMessages([...(draft?[makeOutgoingHistoryMessage(draft,prospect)]:[]),incoming])
 return {id,gmailThreadId:draft?.gmailThreadId,prospectId,linkedDraftIds:draft?[draft.id]:[],matchState:prospectId?'matched':'unmatched',status:prospectId?'Needs review':'Unmatched',createdAt:now,updatedAt:now,lastMessageAt:messages[messages.length-1]?.messageDate||incoming.messageDate,messages}
}

export function updateConversationMatch(conversation:Conversation,prospectId:string|undefined,updatedAt:string):Conversation{
 return {...conversation,prospectId,matchState:prospectId?'matched':'unmatched',status:prospectId?(conversation.status==='Unmatched'?'Needs review':conversation.status):'Unmatched',updatedAt}
}

export function updateConversationStatus(conversation:Conversation,status:ConversationStatus,updatedAt:string):Conversation{
 return {...conversation,status,updatedAt}
}

export function gmailIncomingMessage(raw:GmailThreadMessage):ConversationMessage|undefined{
 if(!raw.id||raw.labelIds?.includes('SENT'))return undefined
 const from=gmailHeader(raw,'From'),address=parseGmailAddresses(from)[0]||''
 const display=from.replace(/<[^>]*>/g,'').replace(/"/g,'').trim()
 const internal=raw.internalDate?new Date(Number(raw.internalDate)):new Date(gmailHeader(raw,'Date')||Date.now())
 const timestamp=Number.isNaN(internal.valueOf())?new Date().toISOString():internal.toISOString()
 const body=gmailMessageBody(raw)
 return {id:`gmail-${raw.id}`,gmailMessageId:raw.id,direction:'incoming',senderEmail:address,senderName:display&&display!==address?display:undefined,recipients:[...parseGmailAddresses(gmailHeader(raw,'To')),...parseGmailAddresses(gmailHeader(raw,'Cc'))],subject:gmailHeader(raw,'Subject'),messageDate:timestamp,content:body.content,contentType:body.contentType,source:'gmail-received'}
}

export function findDraftForThread(threadId:string,drafts:Draft[],messageThreadIds:Record<string,string>):Draft|undefined{
 const matches=drafts.filter(d=>d.status==='Sent'&&(d.gmailThreadId===threadId||d.gmailMessageId&&messageThreadIds[d.gmailMessageId]===threadId))
 return matches.length===1?matches[0]:undefined
}

export function mergeGmailThread(conversations:Conversation[],thread:GmailThread,drafts:Draft[],prospects:Prospect[],messageThreadIds:Record<string,string>,now:string):{created:Conversation[];updated:Conversation[];imported:number}{
 const draft=findDraftForThread(thread.id,drafts,messageThreadIds)
 const allIds=new Set(conversations.flatMap(c=>c.messages.map(m=>m.gmailMessageId).filter((id):id is string=>!!id)))
 const created:Conversation[]=[],updated:Conversation[]=[]
 const belongsToThread=(conversation:Conversation)=>conversation.gmailThreadId===thread.id||conversation.messages.some(message=>!!message.gmailMessageId&&messageThreadIds[message.gmailMessageId]===thread.id)
 let imported=0
 for(const raw of [...thread.messages].sort((a,b)=>Number(a.internalDate||0)-Number(b.internalDate||0))){
  const incoming=gmailIncomingMessage(raw)
  if(!incoming||allIds.has(incoming.gmailMessageId!))continue
  allIds.add(incoming.gmailMessageId!)
  const sender=incoming.senderEmail.toLowerCase()
  const threadDrafts=drafts.filter(d=>d.status==='Sent'&&(d.gmailThreadId===thread.id||d.gmailMessageId&&messageThreadIds[d.gmailMessageId]===thread.id))
  const senderDrafts=threadDrafts.filter(d=>(d.recipient||prospects.find(p=>p.id===d.prospectId)?.email||'').toLowerCase()===sender)
  const senderDraft=senderDrafts.length===1?senderDrafts[0]:undefined
  const candidates=[...conversations.filter(belongsToThread),...created.filter(belongsToThread)].filter(c=>{
   const prospect=prospects.find(p=>p.id===c.prospectId)
   const linked=c.linkedDraftIds.map(id=>drafts.find(d=>d.id===id)).filter((d):d is Draft=>!!d)
   return (!!prospect?.email&&prospect.email.toLowerCase()===sender)||linked.some(d=>(d.recipient||prospects.find(p=>p.id===d.prospectId)?.email||'').toLowerCase()===sender)||c.messages.some(m=>m.senderEmail.toLowerCase()===sender)||!!senderDraft&&senderDraft.prospectId===c.prospectId
  })
  const candidate=candidates.length===1?candidates[0]:undefined
  if(candidate){
   if(created.some(c=>c.id===candidate.id)){const idx=created.findIndex(c=>c.id===candidate.id);created[idx]={...appendConversationMessage(candidate,incoming,now),gmailThreadId:candidate.gmailThreadId||thread.id};imported++;continue}
   const prior=updated.find(c=>c.id===candidate.id)||candidate
   const next={...appendConversationMessage(prior,incoming,now),gmailThreadId:prior.gmailThreadId||thread.id}
   if(next!==prior){if(updated.some(c=>c.id===prior.id))updated[updated.findIndex(c=>c.id===prior.id)]=next;else updated.push(next)}
   imported++
   continue
  }
  const hasPriorConversation=conversations.some(belongsToThread)
  const associatedDraft=!hasPriorConversation?(senderDraft||draft&&!threadDrafts.some(d=>d.id!==draft.id)?draft:undefined):undefined
  const prospective=associatedDraft?prospects.find(p=>p.id===associatedDraft.prospectId):undefined
  const senderMatches=!!prospective&&(!!prospective.email&&prospective.email.toLowerCase()===sender||senderDraft?.prospectId===prospective.id)
  const out=associatedDraft?makeOutgoingHistoryMessage(associatedDraft,prospective):undefined
  const messages=sortConversationMessages([...(out?[out]:[]),incoming])
  const unmatchedId=`gmail-thread-${thread.id}-unmatched-${sender.replace(/[^a-z0-9]/g,'-')||incoming.gmailMessageId}`
  const previousCreated=created.find(c=>c.id===unmatchedId)
  if(previousCreated)created[created.indexOf(previousCreated)]=appendConversationMessage(previousCreated,incoming,now)
  else created.push({id:senderMatches?`gmail-thread-${thread.id}`:unmatchedId,gmailThreadId:thread.id,prospectId:senderMatches?prospective?.id:undefined,linkedDraftIds:associatedDraft?[associatedDraft.id]:[],matchState:senderMatches?'matched':'unmatched',status:senderMatches?'Needs review':'Unmatched',createdAt:now,updatedAt:now,lastMessageAt:messages[messages.length-1]?.messageDate||now,messages})
  imported++
 }
 return {created,updated,imported}
}
