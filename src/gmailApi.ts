export const GMAIL_SEND_SCOPE='https://www.googleapis.com/auth/gmail.send'
export const GMAIL_READONLY_SCOPE='https://www.googleapis.com/auth/gmail.readonly'
export const GMAIL_TEST_SUBJECT='Jesse Growth Desk — Gmail Integration Test'
export const GMAIL_TEST_BODY='This is a technical test of the Gmail integration in Jesse Growth Desk. No action is required from you.'
export type GmailConnectionStatus='Not connected'|'Session needs reconnection'|'Connecting'|'Connected'|'Session expired'|'Connection error'
export type GmailThreadMessage={id:string;threadId?:string;labelIds?:string[];internalDate?:string;snippet?:string;payload?:GmailMessagePart}
export type GmailMessagePart={mimeType?:string;filename?:string;headers?:Array<{name:string;value:string}>;body?:{data?:string;size?:number};parts?:GmailMessagePart[]}
export type GmailThread={id:string;messages:GmailThreadMessage[]}

export function gmailGrantedScopes(scope:string|undefined):string[]{return (scope||'').split(/\s+/).filter(Boolean)}
export function hasGmailScope(scope:string|undefined,required:string):boolean{return gmailGrantedScopes(scope).includes(required)}
export function decodeGmailBody(data:string):string{
 const normalized=data.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-data.length%4)%4)
 const binary=atob(normalized),bytes=new Uint8Array(binary.length)
 for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i)
 return new TextDecoder('utf-8',{fatal:false}).decode(bytes)
}
export function gmailHeader(message:GmailThreadMessage,name:string):string{return message.payload?.headers?.find(h=>h.name.toLowerCase()===name.toLowerCase())?.value||''}
export function gmailMessageBody(message:GmailThreadMessage):{content:string;contentType:string}{
 const parts:GmailMessagePart[]=[]
 const visit=(part:GmailMessagePart)=>{parts.push(part);part.parts?.forEach(visit)}
 if(message.payload)visit(message.payload)
 const plain=parts.find(p=>p.mimeType==='text/plain'&&p.body?.data)
 if(plain?.body?.data)return {content:decodeGmailBody(plain.body.data),contentType:'text/plain'}
 const html=parts.find(p=>p.mimeType==='text/html'&&p.body?.data)
 if(html?.body?.data)return {content:decodeGmailBody(html.body.data),contentType:'text/html'}
 return {content:'',contentType:'text/plain'}
}
export function parseGmailAddresses(value:string):string[]{return Array.from(value.matchAll(/[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi),m=>m[0])}
export function isValidGmailRecipient(value:string){const recipient=value.trim();return recipient.length<=254&&!/[\r\n,;<>]/.test(recipient)&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)}
