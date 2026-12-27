import {useState} from 'react'
import {AlertTriangle,CheckCircle2,Mail,Send} from 'lucide-react'
import {GMAIL_TEST_BODY,GMAIL_TEST_SUBJECT,isValidGmailRecipient,type GmailConnectionStatus} from './gmailApi'

type Props={gmail:{connection:{status:GmailConnectionStatus;message:string};connect:()=>void;send:(recipient:string,subject:string,body:string)=>Promise<{id?:string}>}}

export function GmailTestSettings({gmail}:Props){
 const [recipient,setRecipient]=useState('')
 const [confirming,setConfirming]=useState(false)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [success,setSuccess]=useState('')
 const [uncertain,setUncertain]=useState(false)
 const [checkedAfterUncertain,setCheckedAfterUncertain]=useState(false)
 const connected=gmail.connection.status==='Connected'
 const canSend=connected&&isValidGmailRecipient(recipient)

 async function sendTest(){
  setBusy(true);setError('');setSuccess('')
  try{
   const response=await gmail.send(recipient.trim(),GMAIL_TEST_SUBJECT,GMAIL_TEST_BODY)
   setSuccess(`Gmail accepted the test message${response.id?` (message ID ${response.id})`:''}. This confirms submission, not delivery to the recipient’s inbox.`)
   setConfirming(false)
  }catch(error){
   const reason=(error as Error).message||'Gmail could not submit the test message.'
   const resultMayBeUncertain=(error as Error&{uncertain?:boolean}).uncertain===true
   setUncertain(resultMayBeUncertain);setCheckedAfterUncertain(false)
   if(resultMayBeUncertain)setError(`${reason} Check Gmail Sent before attempting another test.`)
   else setError(reason)
  }finally{setBusy(false)}
 }

 return <section className="panel settings-card gmail-test-card">
  <div className="settings-title"><div className="stat-icon"><Mail size={18}/></div><div><h3>Test Gmail Connection</h3><p>Send one clearly labelled technical test, separately from prospect outreach.</p></div><span className={`stage ${gmail.connection.status.toLowerCase().replace(/\s+/g,'-')}`}>{gmail.connection.status}</span></div>
  <div className="gmail-test-account"><b>Connected account</b><span>{connected?'Google account connected; its email address is unavailable with the send-only permission.':'No connected Gmail account.'}</span></div>
  <p className="setting-hint">This test sends one email to the address you enter. It does not create or change prospects, outreach records, qualification status, campaigns, or sales. The message says it is a technical test and requires no action.</p>
  {!connected&&<div className="notice-strip caution"><AlertTriangle size={16}/><span>{gmail.connection.status==='Session expired'?'The Gmail access token expired. Reconnect before testing; this alone does not establish that Google revoked consent.':gmail.connection.status==='Session needs reconnection'?'This page has no active Gmail token. Reconnect before testing; Google may still have your authorization grant.':'Connect Gmail before sending a test email.'} {gmail.connection.message}</span><button type="button" className="button secondary" onClick={gmail.connect} disabled={gmail.connection.status==='Connecting'}>{gmail.connection.status==='Connecting'?'Connecting…':gmail.connection.status==='Session expired'||gmail.connection.status==='Session needs reconnection'?'Reconnect Gmail':'Connect Gmail'}</button></div>}
  <label className="field-label" htmlFor="gmail-test-recipient">Destination email address</label>
  <input id="gmail-test-recipient" className="input" type="email" autoComplete="email" value={recipient} onChange={e=>{setRecipient(e.target.value);setError('');setSuccess('');setConfirming(false);setCheckedAfterUncertain(false)}} placeholder="you@example.com" disabled={!connected||busy}/>
  {recipient.trim()&&!isValidGmailRecipient(recipient)&&<p className="field-hint">Enter exactly one valid email address.</p>}
  {success&&<div className="notice-strip gmail-test-success"><CheckCircle2 size={16}/><span>{success}</span></div>}
  {error&&<div className="notice-strip caution gmail-test-error"><AlertTriangle size={16}/><span>{error}{error.toLowerCase().includes('expired')?' Reconnect Gmail and retry only after checking whether Gmail accepted this test.':''}</span></div>}
  {confirming?<div className="gmail-test-confirm" role="group" aria-label="Confirm test email">
   <b>Confirm one test email</b>
   <p>Send to <strong>{recipient.trim()}</strong> with subject “{GMAIL_TEST_SUBJECT}”. The message will state that this is a technical test and no action is required.</p>
   {uncertain&&<label className="check-field"><input type="checkbox" checked={checkedAfterUncertain} onChange={e=>setCheckedAfterUncertain(e.target.checked)}/><span>I checked Gmail Sent and confirmed this test message is not there. Allow one retry.</span></label>}
   <div className="verification-actions"><button type="button" className="button secondary" onClick={()=>setConfirming(false)} disabled={busy}>Cancel</button><button type="button" className="button primary" onClick={sendTest} disabled={!canSend||busy||(uncertain&&!checkedAfterUncertain)}><Send size={15}/>{busy?'Sending test…':'Confirm and send test'}</button></div>
  </div>:<button type="button" className="button primary gmail-test-trigger" onClick={()=>{setError('');setSuccess('');if(!isValidGmailRecipient(recipient)){setError('Enter one valid destination email address before continuing.');return}setConfirming(true)}} disabled={!connected||busy}><Mail size={15}/>Review test email</button>}
 </section>
}
