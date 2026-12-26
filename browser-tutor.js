import {TUTOR_RULES,cardPrompt,cardSchema,distinctCard,vocabularySchema,validVocabulary} from './learning-generation.js';
const options={expectedInputs:[{type:'text',languages:['en']}],expectedOutputs:[{type:'text',languages:['en']}]};
export async function inspectBrowserTutor(){
  try{return typeof globalThis.LanguageModel?.availability==='function'?await LanguageModel.availability(options):'unavailable';}
  catch{return 'unavailable';}
}
// Only use a browser-native model if the browser reports it's already available.
// Enabling/downloadable models is an explicit user action, never an unsolicited download.
export async function enableBrowserTutor(onProgress){
  if(typeof globalThis.LanguageModel?.create!=='function')throw Error('This browser does not support built-in AI.');
  const session=await LanguageModel.create({...options,monitor(m){m.addEventListener('downloadprogress',e=>onProgress(Math.round(e.loaded*100)));}});
  session.destroy();
  return inspectBrowserTutor();
}
async function ask(prompt,schema,validate,signal){
  if(await inspectBrowserTutor()!=='available')throw Error('The browser-native AI tutor is not ready.');
  const session=await LanguageModel.create({...options,initialPrompts:[{role:'system',content:TUTOR_RULES}],signal});
  try{
    const raw=await session.prompt(prompt,{responseConstraint:schema,signal});
    const value=JSON.parse(raw);
    if(!validate(value))throw Error('The browser AI returned an incomplete lesson. Try again.');
    return value;
  }finally{session.destroy();}
}
export function browserCard({topic,age,index,prior},signal){return ask(cardPrompt(topic,age,index,prior),cardSchema,c=>distinctCard(c,prior),signal);}
export function browserWords({topic,age,words,context},signal){return ask('Explain up to four requested words in one short definition and a concrete example for the age group. Data: '+JSON.stringify({topic,age,words,context})+'.',vocabularySchema,validVocabulary,signal);}
