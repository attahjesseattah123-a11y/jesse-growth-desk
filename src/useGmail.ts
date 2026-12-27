import {useCallback,useEffect,useRef,useState} from 'react'
import {GMAIL_READONLY_SCOPE,GMAIL_SEND_SCOPE,type GmailConnectionStatus,type GmailThread} from './gmailApi'

type Connection={status:GmailConnectionStatus;message:string;configured:boolean;ready:boolean;accountEmail?:string}
type ReadStatus='Needs reconnection'|'Not enabled'|'Connecting'|'Enabled'|'Permission denied'|'Session expired'|'Connection error'
type BackendSession={csrf:string;configured:boolean;missing:string[];connected:boolean;send:boolean;read:boolean;authorizationError?:string}
type ApiError=Error&{httpStatus?:number;uncertain?:boolean}

async function request<T>(path:string,options:RequestInit={},csrf?:string):Promise<T>{
 let response:Response
 try{response=await fetch(path,{...options,credentials:'same-origin',headers:{...(options.body?{'Content-Type':'application/json'}:{}),...(csrf?{'X-JGD-CSRF':csrf}:{}),...options.headers}})}catch{throw Object.assign(new Error('The local Gmail service could not be reached. Start Jesse Growth Desk with npm run dev and try again.'),{httpStatus:0,uncertain:path==='/api/gmail/send'})}
 const body=await response.json().catch(()=>({})) as Record<string,unknown>
 if(!response.ok)throw Object.assign(new Error(typeof body.message==='string'?body.message:`Local Gmail service failed (HTTP ${response.status}).`),{httpStatus:Number(body.httpStatus)||response.status,uncertain:body.uncertain===true})
 return body as T
}

export function useGmail(){
 const [connection,setConnection]=useState<Connection>({status:'Session needs reconnection',message:'Checking the local Gmail service…',configured:false,ready:false})
 const [readStatus,setReadStatus]=useState<ReadStatus>('Needs reconnection'),[readMessage,setReadMessage]=useState('Checking saved reply-sync permission…')
 const csrf=useRef(''),popupRef=useRef<Window|null>(null),expectedFeature=useRef<'send'|'read'>('send'),listeners=useRef(new Set<(ok:boolean)=>void>())
 const refreshStatus=useCallback(async()=>{
  try{
   const state=await request<BackendSession>('/api/session')
   csrf.current=state.csrf
   const ready=true
   const status:Connection['status']=!state.configured?'Connection error':state.connected&&state.send?'Connected':state.authorizationError?.includes('no longer accepts')?'Connection error':state.authorizationError?'Session needs reconnection':'Not connected'
   setConnection({status,message:!state.configured?`OAuth setup is not configured. Add ${state.missing.join(', ')} to the project-root .env.local and restart the app.`:state.authorizationError||'',configured:state.configured,ready})
   setReadStatus(state.read&&state.connected?'Enabled':state.connected?'Not enabled':state.authorizationError?'Needs reconnection':'Not enabled')
   setReadMessage(state.read&&state.connected?'Gmail reply synchronization is authorized.':state.authorizationError||'Reply synchronization has not been enabled for this Gmail connection.')
   return state
  }catch(error){setConnection({status:'Connection error',message:(error as Error).message,configured:false,ready:false});setReadStatus('Connection error');setReadMessage((error as Error).message);return undefined}
 },[])
 useEffect(()=>{void refreshStatus();const focus=()=>void refreshStatus();window.addEventListener('focus',focus);return()=>{window.removeEventListener('focus',focus);for(const fn of listeners.current)fn(false)}},[refreshStatus])
 useEffect(()=>{
  function onMessage(event:MessageEvent){const popup=popupRef.current;if(!popup||event.origin!==window.location.origin||event.source!==popup||event.data?.type!=='jgd-gmail-oauth')return;popupRef.current=null;const ok=String(event.data.message||'').includes('connected');void refreshStatus().then(state=>{const granted=!!state?.[expectedFeature.current];for(const fn of listeners.current)fn(ok&&granted)});}
  window.addEventListener('message',onMessage);return()=>window.removeEventListener('message',onMessage)
 },[refreshStatus])
 const authorize=useCallback(async(feature:'send'|'read')=>{
  if(!connection.configured){setConnection(s=>({...s,status:'Connection error'}));return false}
  expectedFeature.current=feature
  const popup=window.open('about:blank','jgd-google-oauth','popup,width=520,height=680')
  if(!popup){const message='Allow pop-ups for this local app, then reconnect Gmail.';if(feature==='send')setConnection(s=>({...s,status:'Connection error',message}));else{setReadStatus('Connection error');setReadMessage(message)}return false}
  popupRef.current=popup
  return new Promise<boolean>(async resolve=>{
   let finished=false
   const done=(ok:boolean)=>{if(finished)return;finished=true;clearInterval(watch);clearTimeout(timeout);listeners.current.delete(done);resolve(ok)}
   listeners.current.add(done)
   const watch=window.setInterval(()=>{if(popup.closed&&popupRef.current===popup){popupRef.current=null;done(false)}},500)
   const timeout=window.setTimeout(()=>{try{popup.close()}catch{};done(false)},10*60*1000)
   try{const result=await request<{authorizationUrl:string}>('/api/gmail/auth/start',{method:'POST',body:JSON.stringify({feature})},csrf.current);popup.location.href=result.authorizationUrl}
   catch(error){try{popup.close()}catch{};popupRef.current=null;const message=(error as Error).message;if(feature==='send')setConnection(s=>({...s,status:'Connection error',message}));else{setReadStatus('Connection error');setReadMessage(message)}done(false)}
  })
 },[connection.configured])
 const connect=useCallback(()=>{
  if(connection.status!=='Connected')setConnection(s=>({...s,status:'Connecting',message:'Opening Google authorization…'}))
  void authorize('send').then(ok=>{if(!ok)void refreshStatus()})
 },[authorize,connection.status,refreshStatus])
 const requestReadAccess=useCallback(async()=>{
  setReadStatus('Connecting');setReadMessage('Opening Google authorization for Gmail read-only reply sync…')
  const state=await refreshStatus()
  if(!state?.connected||!state.send){setReadStatus('Needs reconnection');setReadMessage('Connect Gmail sending first. Reply-sync authorization remains separate.');return false}
  const ok=await authorize('read');if(!ok){await refreshStatus();return false}return true
 },[authorize,refreshStatus])
 const disconnect=useCallback(async()=>{try{await request('/api/gmail/disconnect',{method:'POST',body:'{}'},csrf.current);setConnection(s=>({...s,status:'Not connected',message:'Gmail was disconnected. Your IndexedDB conversations and CRM records are unchanged.'}));setReadStatus('Not enabled');setReadMessage('')}catch(error){setConnection(s=>({...s,message:(error as Error).message}))}},[])
 const send=useCallback(async(recipient:string,subject:string,message:string)=>request<{id?:string;threadId?:string}>('/api/gmail/send',{method:'POST',body:JSON.stringify({recipient,subject,message})},csrf.current),[])
 const registerKnownThreads=useCallback(async(threadIds:string[],messageIds:string[])=>request<{registeredThreads:number;registeredMessages:number}>('/api/gmail/known-threads',{method:'POST',body:JSON.stringify({threadIds,messageIds})},csrf.current),[])
 const getThread=useCallback((threadId:string)=>request<GmailThread>(`/api/gmail/threads/${encodeURIComponent(threadId)}`),[])
 const getMessageThreadId=useCallback((messageId:string)=>request<{id:string;threadId?:string}>(`/api/gmail/messages/${encodeURIComponent(messageId)}`),[])
 return {connection,connect,disconnect,send,readStatus,readMessage,requestReadAccess,getThread,getMessageThreadId,registerKnownThreads,refreshStatus,sendScope:GMAIL_SEND_SCOPE,readScope:GMAIL_READONLY_SCOPE}
}
