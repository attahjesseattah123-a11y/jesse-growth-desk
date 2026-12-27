import {useMemo,useState} from 'react'
import {AlertTriangle,Check,Mail,Send} from 'lucide-react'
import type {Draft,Product,Prospect} from './db'
import type {GmailConnectionStatus} from './gmailApi'

type Props={form:any;set:(key:string,value:any)=>void;prospects:Prospect[];products:Product[];drafts:Draft[];gmail:{connection:{status:GmailConnectionStatus;message:string;configured:boolean;ready:boolean};connect:()=>void};onSendEmail:(payload:any)=>Promise<{ok:boolean;error?:string;uncertain?:boolean;warning?:string}>;onClose:()=>void}
function Field({label,children}:any){return <label className="field"><span className="field-label">{label}</span>{children}</label>}
const sendableStage=(stage:string)=>['Qualified','Interested','Buyer'].includes(stage)
const validRecipient=(value:string)=>value.trim().length<=254&&!/[\r\n,;<>]/.test(value)&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

export function EmailEditor({form,set,prospects,products,drafts,gmail,onSendEmail,onClose}:Props){
 const [confirming,setConfirming]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[checkedRecipient,setCheckedRecipient]=useState(false),[checkedAfterUncertain,setCheckedAfterUncertain]=useState(false)
 const prospect=prospects.find(p=>p.id===form.prospectId)
 const product=products.find(p=>p.id===prospect?.productId)
 const history=useMemo(()=>drafts.filter(d=>d.prospectId===form.prospectId&&d.id!==form.id).sort((a,b)=>(b.sentAt||b.createdAt).localeCompare(a.sentAt||a.createdAt)),[drafts,form.prospectId,form.id])
 const latestSent=history.find(d=>d.status==='Sent')
 const recipient=String(form.recipient??prospect?.email??'')
 const recipientChanged=!!prospect?.email&&recipient.trim().toLowerCase()!==prospect.email.trim().toLowerCase()
 const uncertain=form.gmailSendState==='uncertain'||form.gmailSendState==='sending'
 const canUseVerifiedProspect=!!prospect&&!!product&&sendableStage(prospect.stage)&&!!prospect.email?.trim()&&!!prospect.emailSource?.trim()&&!!prospect.evidence?.trim()
 function prepare(kind:'intro'|'followup'){
  if(!prospect){set('assistantMessage','Choose a prospect before preparing an email.');return}
  if(kind==='followup'&&!latestSent){set('assistantMessage','A follow-up needs a previously sent email in this prospect’s outreach history.');return}
  const greeting=`Hello ${prospect.name||prospect.company||'there'},`
  if(kind==='intro'){
   const name=product?.name||'this resource'
   const description=product?.description?.trim()
   const link=product?.url?.trim()
   set('subject',`A resource to share: ${name}`)
   const lines=[greeting,'',`I’m reaching out to share ${name}.`]
   if(description)lines.push(description)
   if(link)lines.push(`You can find the details here: ${link}`)
   lines.push('','If this is relevant to your work, would you like me to send more information?','','Best,','Jesse')
   set('message',lines.join('\n'))
  }else{
   const sentDate=latestSent?.sentAt?new Date(latestSent.sentAt).toLocaleDateString():''
   const productName=product?.name||'my earlier email'
   set('subject',latestSent?.subject?.toLowerCase().startsWith('re:')?latestSent.subject:`Re: ${latestSent?.subject||productName}`)
   set('message',[greeting,'',`I’m following up on the email I sent${sentDate?` on ${sentDate}`:''} about ${productName}.`,'If you have any questions, I’m happy to help. If it isn’t relevant, no reply is needed.','','Best,','Jesse'].join('\n'))
  }
  set('assistantMessage','');set('recipient',prospect.email||'')
 }
 async function confirmAndSend(){
  setError('')
  if(!validRecipient(recipient)){setError('Enter exactly one valid recipient email address.');return}
  if(!canUseVerifiedProspect){setError('Sending requires a linked product and a qualified prospect with saved public email, source URL, and reviewed relevance evidence.');return}
  if(gmail.connection.status!=='Connected'){setError('Connect Gmail before sending.');return}
  if(recipientChanged&&!checkedRecipient){setError('Confirm that the edited recipient address is correct before sending.');return}
  if(uncertain&&!checkedAfterUncertain){setError('Check Gmail Sent before retrying an email with an uncertain result.');return}
  setBusy(true)
  try{
   const result=await onSendEmail({draftId:form.id,prospectId:form.prospectId,recipient:recipient.trim(),subject:form.subject,message:form.message,draftRecord:form,confirmed:true,checkedRecipient,checkedAfterUncertain})
   if(result.ok){if(result.warning)setError(result.warning);onClose();return}
   setError(result.error||'Gmail could not send this message.')
   if(result.uncertain){set('gmailSendState','uncertain');setCheckedAfterUncertain(false)}else set('gmailSendState',undefined)
  }catch{setError('The send could not be completed. Check Gmail before trying again.');set('gmailSendState','uncertain');setCheckedAfterUncertain(false)}
  finally{setBusy(false)}
 }
 return <>
  {!confirming&&<>
  <Field label="Prospect" required><select required className="input" value={form.prospectId} onChange={e=>{set('prospectId',e.target.value);set('recipient',prospects.find(p=>p.id===e.target.value)?.email||'');set('assistantMessage','');setCheckedRecipient(false)}}><option value="">Choose prospect…</option>{prospects.map(p=><option key={p.id} value={p.id}>{p.name} · {p.company}</option>)}</select></Field>
  <Field label="Recipient email"><input className="input" type="email" value={recipient} onChange={e=>{set('recipient',e.target.value);setCheckedRecipient(false)}} placeholder="Public email saved on the prospect"/></Field>
  {prospect&&<div className="campaign-context"><b>{prospect.name} · {product?.name||'No linked product'}</b><span>{product?.description||'Product details are not saved.'}</span>{prospect.evidence&&<small>Saved relevance evidence: {prospect.evidence}</small>}</div>}
  <div className="email-assistant-actions"><b>Email Assistant</b><span>Uses saved prospect and product details only. Review and edit every line.</span><div className="form-pair"><button type="button" className="button secondary" onClick={()=>prepare('intro')}>Prepare new outreach</button><button type="button" className="button secondary" onClick={()=>prepare('followup')} disabled={!latestSent}>Prepare follow-up</button></div>{form.assistantMessage&&<p className="field-hint">{form.assistantMessage}</p>}</div>
  <Field label="Email subject"><input className="input" value={form.subject} onChange={e=>set('subject',e.target.value)} placeholder="Subject"/></Field>
  <Field label="Message"><textarea className="input message-input" value={form.message} onChange={e=>set('message',e.target.value)} placeholder="Write or prepare an email using saved information."/></Field>
  {product&&<div className="field-hint">Product in this outreach: {product.name}</div>}
  {!!history.length&&<details className="outreach-history"><summary>Outreach history for {prospect?.name||'this prospect'} ({history.length})</summary>{history.map(d=><article key={d.id}><b>{d.subject||'No subject'}</b><span>{d.status}{d.sentAt?` · ${new Date(d.sentAt).toLocaleString()}`:''} · To {d.recipient||prospect?.email||'Unknown recipient'}</span>{d.message&&<pre>{d.message}</pre>}{d.response&&<small>Recorded response: {d.response}</small>}{d.gmailMessageId&&<small>Gmail message ID: {d.gmailMessageId}</small>}</article>)}</details>}
  <div className="form-pair"><Field label="Status"><select className="input" value={form.status} onChange={e=>set('status',e.target.value)}>{['Draft','Approved','Sent'].map(x=><option key={x}>{x}</option>)}</select></Field><Field label="Sent date"><input className="input" type="date" value={String(form.sentAt||'').slice(0,10)} onChange={e=>set('sentAt',e.target.value)}/></Field></div>
  <Field label="Prospect response"><textarea className="input" value={form.response} onChange={e=>set('response',e.target.value)}/></Field>
  <Field label="Follow-up due"><input className="input" type="date" value={form.followUpDue} onChange={e=>set('followUpDue',e.target.value)}/></Field>
  </>}
  {!confirming&&(form.status==='Sent'?<div className="validation good"><Check size={16}/>This draft is already recorded as sent{form.gmailMessageId?` · Gmail ID ${form.gmailMessageId}`:''}.</div>:<section className="gmail-send-panel"><div className="panel-head"><div><h3>Send with Gmail</h3><p>{gmail.connection.status}{form.gmailSendState==='uncertain'||form.gmailSendState==='sending'?' · Previous send result needs checking':''}</p></div><Mail size={18}/></div>{gmail.connection.message&&<p className="field-hint">{gmail.connection.message}</p>}{gmail.connection.status!=='Connected'&&<button type="button" className="button secondary" onClick={gmail.connect} disabled={gmail.connection.status==='Connecting'}>{gmail.connection.status==='Connecting'?'Connecting…':'Connect Gmail'}</button>}<button type="button" className="button primary" onClick={()=>{setError('');setConfirming(true)}} disabled={gmail.connection.status!=='Connected'||busy}>Review before send</button>{error&&<p className="field-hint">{error}</p>}</section>)}
  {confirming&&<div className="send-confirmation" role="dialog" aria-modal="true" aria-label="Confirm email send"><div className="confirmation-heading"><AlertTriangle size={18}/><div><b>Review this email before sending</b><span>Only this one message will be sent after you confirm.</span></div></div><dl><dt>Recipient</dt><dd>{recipient||'Missing recipient'}</dd><dt>Subject</dt><dd>{form.subject||'No subject'}</dd><dt>Product</dt><dd>{product?.name||'No product linked'}</dd><dt>Prospect</dt><dd>{prospect?.name||'No prospect selected'}</dd></dl><div className="confirmation-body"><b>Complete message</b><pre>{form.message||'No message body'}</pre></div>{recipientChanged&&<label className="check-field"><input type="checkbox" checked={checkedRecipient} onChange={e=>setCheckedRecipient(e.target.checked)}/><span>This recipient differs from the prospect’s saved public email. I checked the address and approve this change.</span></label>}{uncertain&&<label className="check-field"><input type="checkbox" checked={checkedAfterUncertain} onChange={e=>setCheckedAfterUncertain(e.target.checked)}/><span>I checked Gmail Sent and confirmed the earlier attempt is not there. Allow one retry.</span></label>}{error&&<div className="notice-strip caution"><AlertTriangle size={16}/><span>{error}</span></div>}<div className="verification-actions"><button type="button" className="button secondary" onClick={()=>{setConfirming(false);setError('')}} disabled={busy}>Edit email</button><button type="button" className="button primary" onClick={confirmAndSend} disabled={busy||gmail.connection.status!=='Connected'||!validRecipient(recipient)||!form.subject?.trim()||!form.message?.trim()||(recipientChanged&&!checkedRecipient)||(uncertain&&!checkedAfterUncertain)}><Send size={15}/>{busy?'Sending…':'Send Email'}</button></div></div>}
 </>
}
