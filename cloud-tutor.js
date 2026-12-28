import {canonicalCloudTopic} from './cloud-topics.js';
import {courseSettings,validCard,validVocabulary} from './learning-generation.js';
const ENDPOINT='https://sia-tutor.chirayu-arya.workers.dev';
const PREFIX='sia-cloud-v1:';
const key=(topic,age,index)=>PREFIX+age+':'+topic+':'+index;
function cached(topic,age,index){try{const card=JSON.parse(localStorage.getItem(key(topic,age,index)));return validCard(card)?card:null;}catch{return null;}}
export function cloudHasCourse(topic,age){topic=canonicalCloudTopic(topic);return !!topic&&!!courseSettings[age]&&Array.from({length:courseSettings[age].lessons},(_,i)=>cached(topic,age,i)).every(Boolean);}
async function request(path,body,signal){
 const controller=new AbortController(),abort=()=>controller.abort();
 if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
 signal?.addEventListener('abort',abort,{once:true});
 const timeout=setTimeout(abort,body?30000:5000);
 try{
  const res=await fetch(ENDPOINT+path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined,signal:controller.signal,credentials:'omit',cache:'no-store'});
  const data=await res.json().catch(()=>({error:'The free AI tutor is unavailable.'}));
  if(!res.ok)throw Error(data.error||'The free AI tutor is busy. Try again.');
  return data;
 }catch(e){if(signal?.aborted)throw new DOMException('Cancelled','AbortError');if(e.name==='AbortError')throw Error('The free AI tutor took too long. Try a saved lesson or retry.');if(e instanceof TypeError)throw Error('The free AI tutor is offline. Try a saved lesson.');throw e;}
 finally{clearTimeout(timeout);signal?.removeEventListener('abort',abort);}
}
export async function inspectCloudTutor(){try{return (await request('/health')).ready===true;}catch{return false;}}
export async function cloudCard({topic,age,index},signal){
 topic=canonicalCloudTopic(topic);
 if(!topic||!courseSettings[age]||!Number.isInteger(index)||index<0||index>=courseSettings[age].lessons)throw Error('Choose an approved learning object.');
 if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
 const hit=cached(topic,age,index);if(hit)return hit;
 const card=await request('/card',{topic,age,index},signal);
 if(!validCard(card))throw Error('The tutor returned an incomplete card. Please retry.');
 try{localStorage.setItem(key(topic,age,index),JSON.stringify(card));}catch{}
 return card;
}
export async function cloudWords({topic,age,index,words,card}){
 topic=canonicalCloudTopic(topic);
 if(!topic||!validCard(card))throw Error('Choose a word from your current lesson.');
 const corpus=[card.title,card.text,card.simpler,card.question,...card.choices,card.explanation,card.word.word,card.word.definition,card.word.example].join(' ');
 // Send only terms already present in the generated educational material.
 const accepted=words.map(w=>String(w).trim()).filter(w=>w.length<=48&&/^\p{L}[\p{L} '\-]*$/u.test(w)).map(w=>corpus.match(new RegExp('(?:^|[^\\p{L}])('+w+')(?=$|[^\\p{L}])','iu'))?.[1]).filter(Boolean).slice(0,4);
 if(!accepted.length)throw Error('Ask about a word shown in the lesson or quiz, not personal information.');
 const data=await request('/words',{topic,age,index,words:[...new Set(accepted)]});
 if(!validVocabulary(data))throw Error('Choose a highlighted word or try again.');
 return data;
}
