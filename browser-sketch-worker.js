/* Locally bundled 345-category model: KashifKhn/quickdraw-345-classifier (Apache 2.0).
   This worker performs real quantized neural inference using the retrieved trained weights.
   No remote network requests or software installation. */
import {createQuickDrawModel} from './quickdraw-inference.js';
const HASH='aa58c3f7b710dee642db88ef7d30b7a4feea9c25bbed24e75c66fe4cd53fb701';
let model,labels;
async function digest(buffer){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),b=>b.toString(16).padStart(2,'0')).join('');}
const safe=x=>!/^(gun|rifle|pistol|axe|knife|sword|cannon|machine gun|bomb|grenade|syringe)$/i.test(x);
function prediction(values){
  const ranked=values.map((p,i)=>({p,name:labels[i]})).sort((a,b)=>b.p-a.p);
  const allowed=ranked.filter(x=>safe(x.name)&&x.p>0);
  if(!allowed.length)return {label:'',confidence:'low',reason:'The neural model did not find a clear object. Try another sketch or type the name.',alternatives:[],safeForLesson:true,engine:'quickdraw-browser'};
  const best=allowed[0],certain=ranked[0]===best&&best.p>=.18;
  return {label:certain?best.name:'',confidence:certain&&best.p>=.55&&best.p-ranked[1].p>=.15?'medium':'low',reason:'The neural model compared your sketch with 345 learned drawing categories. Please confirm or correct the guess.',alternatives:allowed.slice(certain?1:0,certain?4:3).map(x=>x.name),safeForLesson:true,engine:'quickdraw-browser'};
}
async function init(){
  try{
    const [weights,names]=await Promise.all([fetch(new URL('./model-data/quickdraw_model_int8.tflite',import.meta.url)),fetch(new URL('./model-data/labels.txt',import.meta.url))]);
    if(!weights.ok||!names.ok)throw Error('Bundled model asset unavailable.');
    const bytes=await weights.arrayBuffer();
    if(bytes.byteLength!==4546504||await digest(bytes)!==HASH)throw Error('Model checksum mismatch.');
    labels=(await names.text()).trim().split(/\r?\n/).map(x=>x.trim());
    if(labels.length!==345||new Set(labels).size!==345)throw Error('Unexpected labels.');
    model=createQuickDrawModel(bytes);
    const started=performance.now();model.predict(new Array(784).fill(0));
    postMessage({type:'ready',ms:Math.round(performance.now()-started)});
  }catch(error){postMessage({type:'unavailable',message:error.message});}
}
self.onmessage=({data})=>{
  if(!model||!labels||!Array.isArray(data.pixels)||data.pixels.length!==784)return;
  try{const t=performance.now(),result=prediction(model.predict(data.pixels));postMessage({type:'prediction',id:data.id,result:{...result,elapsedMs:Math.round(performance.now()-t)}});}
  catch{postMessage({type:'prediction',id:data.id});}
};
init();
