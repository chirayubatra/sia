import {demoLesson,demoQuiz} from './demo.js';
import {recognizeStrokes,supportedSketches,sampleStrokes,quickDrawPixels,neuralSketchPixels} from './fast-sketch.js';
import {instantLesson,instantQuiz,libraryTopics,resolveTopic,localDefinition,glossarySize} from './learning-library.js';
import {BrowserSketch} from './browser-sketch.js';
import {courseSettings,safeTopic,validCard,cardToLesson,quizFromCards} from './learning-generation.js';
import {inspectBrowserTutor,enableBrowserTutor,browserCard,browserWords} from './browser-tutor.js';
import {canonicalCloudTopic} from './cloud-topics.js';
import {inspectCloudTutor,cloudHasCourse,cloudCard,cloudWords} from './cloud-tutor.js';

const $=id=>document.getElementById(id);
const canvas=$('canvas'),ctx=canvas.getContext('2d');
const staticHost=document.documentElement.dataset.hosting==='static';
let lastDrawSize={width:400,height:400};
const state={
  age:'9-10',phase:'empty',ready:true,aiReady:false,onlineReady:false,quickdrawReady:false,browserAI:'checking',source:'library',course:null,pendingTopic:null,busy:false,wordBusy:false,controller:null,returnPhase:'empty',operation:0,
  drawing:[],activeStroke:null,tool:'pen',color:'#172b27',
  recognition:null,topic:null,demo:false,lesson:null,lessonIndex:0,quiz:null,run:[],questionIndex:0,
  score:0,missed:[],answered:false,practice:false,vocabulary:new Map()
};
const phases=['empty','recognition','unavailable','loading','lesson','quiz','result'];
const cap=s=>s?s.charAt(0).toUpperCase()+s.slice(1):'';
const normalize=s=>s.toLowerCase().trim().replace(/^[\W_]+|[\W_]+$/g,'');
const safeText=(node,text)=>{node.textContent=String(text||'')};
const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
const backendLabel=source=>source==='browser'?'Browser AI':source==='online'?(staticHost?'Cloud AI':'Online AI'):source==='local'?'On-device AI':'Instant learning';
const defaultTutor=()=>staticHost?(state.onlineReady?'online':'library'):state.browserAI==='available'?'browser':state.onlineReady?'online':state.aiReady?'local':'library';
function tutorStatus(){
  const source=defaultTutor();
  safeText($('tutor-status'),source==='library'?(staticHost?'Free AI tutor offline - instant and saved lessons available':'Live AI tutor unavailable — instant lessons available'):source==='local'?'Live AI tutor ready — existing on-device model':source==='browser'?'Live AI tutor ready — browser-native AI':(staticHost?'Free online AI tutor ready - no installation':'Live AI tutor ready — configured online service'));
  $('enable-browser-ai').hidden=staticHost||!['downloadable','downloading'].includes(state.browserAI);
  $('enable-browser-ai').disabled=state.browserAI==='downloading';
}
async function checkBrowserAI(){state.browserAI=await inspectBrowserTutor();tutorStatus();updateControls();}
function stopCourse(){
  if(state.course){state.course.controller.abort();state.course=null;}
}
function mobilePane(pane){
  const workspace=$('workspace'),changed=workspace.dataset.mobileView!==pane;
  workspace.dataset.mobileView=pane;
  for(const name of ['draw','learn']){
    const b=$('mobile-'+name);b.classList.toggle('selected',pane===name);b.setAttribute('aria-pressed',String(pane===name));
  }
  if(changed&&window.matchMedia('(max-width: 850px)').matches)window.scrollTo({top:0,behavior:'auto'});
  if(pane==='draw')requestAnimationFrame(paint);
}
$('mobile-draw').addEventListener('click',()=>mobilePane('draw'));
$('mobile-learn').addEventListener('click',()=>mobilePane('learn'));
function show(phase){
  state.phase=phase;
  mobilePane(phase==='empty'?'draw':'learn');
  for(const name of phases)$('view-'+name).hidden=name!==phase;
  $('word-panel').hidden=phase!=='lesson'&&phase!=='quiz';
  safeText($('mini-step'),({empty:'Draw',recognition:'Recognize',unavailable:'Choose',loading:'Thinking',lesson:'Learn',quiz:'Quiz',result:'Review'})[phase]);
  safeText($('learning-label'),state.demo?'Interface demo':state.topic?backendLabel(state.source)+' · '+cap(state.topic):'Draw, discover, and learn');
  updateControls();
}
function notify(message=''){
  const el=$('notice');
  el.hidden=!message;safeText(el,message);
}
async function api(route,body,signal){
  if(staticHost)throw new Error('The hosted MVP has no text-model server. Try a ready-made lesson.');
  const response=await fetch('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal,credentials:'same-origin',cache:'no-store'});
  const data=await response.json().catch(()=>({error:'The local app returned an unreadable answer.'}));
  if(!response.ok)throw new Error(data.error||'The local AI model could not finish.');
  return data;
}
const browserSketch=new BrowserSketch(updateRecognizerStatus);
function updateRecognizerStatus(){
  const neural=browserSketch.status==='ready'||state.quickdrawReady;
  const loading=browserSketch.status==='loading';
  safeText($('status-label'),neural?'Neural sketch AI ready':loading?'Fast mode ready · Loading model':'Fast mode ready');
  safeText($('recognizer-description'),neural?'Quick Draw neural recognition: 345 categories. Always confirm or correct the guess.':'Fast starter recognition: '+supportedSketches.length+' common sketch shapes. Always confirm or correct the guess.');
  safeText($('recognizer-setup-message'),neural?'The full 345-category neural model is ready. Recognition stays in this browser without internet or installation.':loading?'Loading the bundled neural model in the background. No software installation or remote download is needed.':'The browser model could not load. The 25-shape starter matcher still works. You can retry.');
  $('check-recognizer').disabled=loading;
  $('check-recognizer').hidden=neural;
}
async function checkStatus(){
  if(staticHost){state.onlineReady=await inspectCloudTutor();tutorStatus();updateControls();return;}
  const status=$('local-status');
  status.classList.add('ready');
  $('check-status').disabled=true;
  $('check-recognizer').disabled=true;
  try{
    const response=await fetch('/api/status',{credentials:'same-origin',cache:'no-store'});
    const data=await response.json();state.aiReady=!!data.ready;state.onlineReady=!!data.onlineReady;state.quickdrawReady=!!data.quickdrawReady;
    $('setup-notice').hidden=true;
  }catch{
    state.aiReady=false;state.onlineReady=false;state.quickdrawReady=false;
  }finally{$('check-status').disabled=false;updateRecognizerStatus();tutorStatus();updateControls();}
}
function busy(){return state.busy||state.wordBusy}
function hasInk(){return state.drawing.some(s=>s.tool!=='eraser'&&s.points.length);}
function updateControls(){
  $('recognize').disabled=!hasInk()||!state.ready||busy();
  $('undo').disabled=!state.drawing.length||busy();
  $('clear').disabled=!state.drawing.length||busy();
  $('sample-button').disabled=busy();
  $('manual-go').disabled=!state.ready||busy();
  $('confirm-recognition').disabled=busy()||!state.ready;
  $('try-vision-ai').hidden=!state.aiReady;$('try-vision-ai').disabled=busy();
  $('fallback-local').hidden=!state.aiReady;$('fallback-online').hidden=!state.onlineReady||(staticHost&&!canonicalCloudTopic(state.pendingTopic));$('fallback-browser').hidden=(staticHost||state.browserAI!=='available');
  $('next-question').disabled=busy()||!state.answered;
  for(const id of ['pen','eraser','select','yes','no','word-button','review-lesson','retry-quiz','new-quiz','practice-missed']){
    const node=$(id);if(node)node.disabled=busy()||(id==='new-quiz'&&state.demo);
  }
  for(const btn of $('age-options').querySelectorAll('button')){
    btn.disabled=busy();btn.classList.toggle('selected',btn.dataset.age===state.age);btn.setAttribute('aria-pressed',String(btn.dataset.age===state.age));
  }
}
function updateDrawingStatus(){
  const any=hasInk();$('canvas-hint').hidden=any||!!state.activeStroke;
  canvas.classList.toggle('select-mode',state.tool==='select');
  safeText($('drawing-status'),state.tool==='select'?'Tap the drawing to recognize it.':any?'Ready? Recognize your drawing when you are done.':'Draw an object, not personal information.');
  for(const id of ['pen','eraser','select']){
    $(id).classList.toggle('selected',state.tool===id);$(id).setAttribute('aria-pressed',String(state.tool===id));
  }
  for(const btn of $('colors').querySelectorAll('button')){btn.classList.toggle('selected',btn.dataset.color===state.color);btn.setAttribute('aria-pressed',String(btn.dataset.color===state.color));}
  updateControls();
}
function renderStrokes(context,width,height,strokes,scale=1){
  context.fillStyle='#ffffff';context.fillRect(0,0,width,height);
  context.lineCap='round';context.lineJoin='round';
  for(const stroke of strokes){
    if(!stroke.points.length)continue;
    context.strokeStyle=stroke.tool==='eraser'?'#ffffff':stroke.color;
    context.lineWidth=(stroke.tool==='eraser'?24:4)*scale;
    context.beginPath();context.moveTo(stroke.points[0][0]*width,stroke.points[0][1]*height);
    for(let i=1;i<stroke.points.length;i++)context.lineTo(stroke.points[i][0]*width,stroke.points[i][1]*height);
    if(stroke.points.length===1)context.lineTo(stroke.points[0][0]*width+.1,stroke.points[0][1]*height+.1);
    context.stroke();
  }
}
function paint(){
  if(!ctx)return;
  const r=canvas.getBoundingClientRect(),width=r.width,height=r.height,d=window.devicePixelRatio||1;
  if(!width||!height)return;
  lastDrawSize={width,height};
  const pxw=Math.round(width*d),pxh=Math.round(height*d);
  if(canvas.width!==pxw||canvas.height!==pxh){canvas.width=pxw;canvas.height=pxh;}
  ctx.setTransform(d,0,0,d,0,0);
  renderStrokes(ctx,width,height,state.activeStroke?state.drawing.concat([state.activeStroke]):state.drawing);
}
function point(event){
  const r=canvas.getBoundingClientRect();
  return [Math.max(0,Math.min(1,(event.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(event.clientY-r.top)/r.height))];
}
canvas.addEventListener('pointerdown',event=>{
  if(!ctx||busy()||event.pointerType==='mouse'&&event.button!==0)return;
  if(state.tool==='select'){if(hasInk())recognize();return;}
  state.activeStroke={tool:state.tool,color:state.color,points:[point(event)],pointer:event.pointerId};
  try{canvas.setPointerCapture(event.pointerId)}catch{}
  updateDrawingStatus();paint();
});
canvas.addEventListener('pointermove',event=>{
  const s=state.activeStroke;if(!s||s.pointer!==event.pointerId)return;
  if(s.points.length<12000)s.points.push(point(event));paint();
});
canvas.addEventListener('pointerup',event=>{
  const s=state.activeStroke;if(!s||s.pointer!==event.pointerId)return;
  state.drawing.push(s);state.activeStroke=null;updateDrawingStatus();paint();
});
canvas.addEventListener('pointercancel',()=>{state.activeStroke=null;updateDrawingStatus();paint();});
if(typeof ResizeObserver==='function')new ResizeObserver(paint).observe(canvas);else window.addEventListener('resize',paint);
for(const id of ['pen','eraser','select'])$(id).addEventListener('click',()=>{state.tool=id;updateDrawingStatus();});
$('colors').addEventListener('click',event=>{const btn=event.target.closest('button[data-color]');if(!btn)return;state.color=btn.dataset.color;state.tool='pen';updateDrawingStatus();});
$('undo').addEventListener('click',()=>{state.drawing.pop();updateDrawingStatus();paint();});
$('clear').addEventListener('click',()=>{
  stopCourse();
  state.drawing=[];state.activeStroke=null;state.tool='pen';state.topic=null;state.lesson=null;state.quiz=null;state.demo=false;state.source='library';state.vocabulary.clear();
  show('empty');notify();updateDrawingStatus();paint();
});
let sampleIndex=0;
function sampleDrawing(){
  stopCourse();
  const labels=['human face','car','bicycle','fish','house','rocket','tree','clock'];const label=labels[sampleIndex++%labels.length];
  const w=canvas.clientWidth||600,h=canvas.clientHeight||350,sx=Math.min(1,h/w),sy=Math.min(1,w/h);
  state.drawing=sampleStrokes(label).map(stroke=>({...stroke,points:stroke.points.map(([x,y])=>[.5+(x-.5)*sx,.5+(y-.5)*sy])}));
  state.activeStroke=null;state.tool='select';state.topic=null;state.lesson=null;state.quiz=null;state.source='library';state.demo=false;show('empty');notify();updateDrawingStatus();paint();
}
$('sample-button').addEventListener('click',sampleDrawing);
function imageForAI(){
  const rect=canvas.getBoundingClientRect(),r=rect.width&&rect.height?rect:lastDrawSize,scale=Math.min(1,320/Math.max(r.width,r.height)),offscreen=document.createElement('canvas');
  offscreen.width=Math.max(1,Math.round(r.width*scale));offscreen.height=Math.max(1,Math.round(r.height*scale));
  const out=offscreen.getContext('2d');
  if(!out)throw new Error('The scratch pad is unavailable.');
  renderStrokes(out,offscreen.width,offscreen.height,state.drawing,Math.max(.7,scale));
  return offscreen.toDataURL('image/png');
}
async function operation(title,subtitle,task,success,{back=state.phase,onFailure}={}){
  if(busy())return;
  if(!state.ready){notify('The optional AI tutor is not ready. Try an instant lesson.');return;}
  const ticket=++state.operation;
  state.busy=true;state.returnPhase=back;state.controller=new AbortController();
  safeText($('loading-title'),title);safeText($('loading-subtitle'),subtitle);
  notify();show('loading');
  try{
    const data=await task(state.controller.signal);
    if(ticket!==state.operation)return;
    state.busy=false;state.controller=null;
    success(data);
  }catch(error){
    if(ticket!==state.operation)return;
    state.busy=false;state.controller=null;
    if(onFailure&&onFailure(error)===true)return;
    show(back);
    notify(error.name==='AbortError'?'Local AI request cancelled.':error.message||'The model could not finish. Try again.');
  }finally{if(ticket===state.operation)updateControls();}
}
$('cancel').addEventListener('click',()=>{
  if(!state.busy)return;
  ++state.operation;state.controller?.abort();state.controller=null;state.busy=false;
  if(state.course&&!state.course.cards.length)stopCourse();
  show(state.returnPhase);notify('Cancelled. You can try again.');
});
function displayRecognition(data){
    stopCourse();
    state.recognition=data;state.demo=false;state.topic=null;state.source='library';state.lesson=null;state.quiz=null;
    const label=String(data.label||'').trim();
    safeText($('recognition-engine'),(data.engine==='quickdraw'||data.engine==='quickdraw-browser')?'Neural sketch recognition · 345 categories':data.engine==='vision AI'?'Local vision AI':'Instant shape matching · '+supportedSketches.length+' starter shapes');
    safeText($('recognized-title'),!data.safeForLesson?'Let’s learn about something safe.':!label?'What did you draw?':'Could it be '+label+'?');
    safeText($('recognized-reason'),!data.safeForLesson?'Choose an ordinary object or science topic.':data.reason);
    $('confirm-recognition').hidden=!label||!data.safeForLesson;
    $('instant-recognition').hidden=!data.safeForLesson||!resolveTopic(label)||defaultTutor()==='library';
    $('correction-name').value=label&&data.safeForLesson?label:'';
    const alternatives=$('alternatives');alternatives.replaceChildren();
    if(data.safeForLesson)for(const name of data.alternatives||[]){
      if(name.toLowerCase()===label.toLowerCase())continue;
      const b=make('button','',cap(name));b.type='button';b.addEventListener('click',()=>{$('correction-name').value=name;$('correction-name').focus();});alternatives.appendChild(b);
    }
    show('recognition');notify();
}
function recognize(){
  if(!hasInk()){notify('Draw something first, or type the name of an object.');return;}
  const rect=canvas.getBoundingClientRect(),r=rect.width&&rect.height?rect:lastDrawSize;
  if(browserSketch.status==='ready'){
    operation('Recognizing your sketch.','The browser model is making a guess on this device.',async signal=>{
      try{
        const result=await browserSketch.classify(neuralSketchPixels(state.drawing,r.width,r.height));
        const starter=recognizeStrokes(state.drawing,r.width,r.height);
        if(starter.confidence==='medium'&&starter.label&&starter.label!==result.label&&!result.alternatives.includes(starter.label))result.alternatives=[...result.alternatives.slice(0,2),starter.label];
        return result;
      }
      catch(error){if(signal.aborted)throw error;return {...recognizeStrokes(state.drawing,r.width,r.height),reason:'The neural model could not finish. Choose a starter suggestion or type the object name.'};}
    },displayRecognition);return;
  }
  if(state.quickdrawReady){operation('Recognizing your sketch…','The dedicated on-device sketch classifier is making a guess.',async signal=>{try{return await api('fast-recognize',{pixels:quickDrawPixels(state.drawing,r.width,r.height)},signal);}catch(error){if(signal.aborted)throw error;state.quickdrawReady=false;safeText($('status-label'),'Fast mode ready');const result=recognizeStrokes(state.drawing,r.width,r.height);return {...result,reason:'The neural model was unavailable. '+result.reason};}},displayRecognition);return;}
  displayRecognition(recognizeStrokes(state.drawing,r.width,r.height));
}
$('try-vision-ai').addEventListener('click',()=>{if(!state.aiReady||!hasInk())return;operation('Looking at your drawing…','Using the optional local vision AI. This can take some time.',signal=>api('recognize',{image:imageForAI(),age:state.age},signal),data=>displayRecognition({...data,engine:'vision AI'}));});
$('recognize').addEventListener('click',recognize);
$('instant-recognition').addEventListener('click',()=>{if(state.recognition?.label)startLearning(state.recognition.label,{source:'library'});});
$('confirm-recognition').addEventListener('click',()=>{if(state.recognition?.safeForLesson&&state.recognition.label)startLearning(state.recognition.label)});
$('correction-form').addEventListener('submit',event=>{event.preventDefault();startLearning($('correction-name').value)});
$('manual-form').addEventListener('submit',event=>{event.preventDefault();startLearning($('manual-name').value)});
$('check-status').addEventListener('click',checkStatus);
$('check-recognizer').addEventListener('click',()=>browserSketch.start());
function rememberTerms(lesson){
  state.vocabulary.clear();
  for(const item of lesson.lessons)for(const word of item.words)state.vocabulary.set(normalize(word.word),word);
}
function chooseInstantTopics(container,topics){container.replaceChildren();for(const topic of topics){const b=make('button','',cap(topic));b.type='button';b.addEventListener('click',()=>startLearning(topic,{source:'library'}));container.appendChild(b);}}
function unavailable(topic){
  state.pendingTopic=topic;state.topic=null;state.lesson=null;state.quiz=null;state.demo=false;state.source='library';
  safeText($('fallback-title'),'Let’s explore '+topic+'!');safeText($('fallback-text'),'There isn’t an instant lesson for this topic yet. Try the AI tutor when available or choose a ready-made topic below.');
  safeText($('fallback-privacy'),staticHost?(!canonicalCloudTopic(topic)?'The free AI tutor accepts approved objects and science topics only. Try another object.': 'Online AI receives only approved object names, age groups and lesson words, not drawings or personal text.'):state.onlineReady?'Online AI receives your chosen topic, age group and learning questions only, not the drawing. Ask a grown-up first.':state.aiReady?'Local AI runs on this device and may take a minute or more. No drawing or topic is sent online.':'No optional AI tutor is configured. Instant topics still work offline.');
  chooseInstantTopics($('fallback-topics'),libraryTopics.slice(0,8));show('unavailable');notify();
}
function startLearning(name,{demo=false,source='auto'}={}){
  let topic=String(name||'').trim();
  if(!topic){notify('Type the name of an object or choose a suggested object.');return;}
  if(!safeTopic(topic)){notify('Choose a safe object or science topic.');return;}
  stopCourse();
  if(source==='auto')source=staticHost&&cloudHasCourse(topic,state.age)?'online':defaultTutor();
  if(staticHost&&source==='online'){const approved=canonicalCloudTopic(topic);if(!approved){source='library';}else topic=approved;}
  if(demo){
    state.demo=true;state.source='demo';state.topic='human face';state.lesson=demoLesson(state.age);state.quiz=null;state.lessonIndex=0;
    rememberTerms(state.lesson);renderLesson();notify('Interface demonstration only. Start the local AI to generate a completely new lesson.');
    return;
  }
  if(source==='library'){
    const data=instantLesson(topic,state.age);if(!data){unavailable(topic);return;}
    state.demo=false;state.source='library';state.topic=data.topic;state.lesson=data;state.quiz=null;state.lessonIndex=0;
    rememberTerms(data);renderLesson();notify();return;
  }
  if(source==='local'&&!state.aiReady||source==='online'&&!state.onlineReady&&!(staticHost&&cloudHasCourse(topic,state.age))||source==='browser'&&state.browserAI!=='available'){unavailable(topic);return;}
  const course={topic,age:state.age,source,cards:[],pending:null,controller:new AbortController()};
  state.course=course;
  operation('Creating your first learning card.',backendLabel(source)+' is writing a new lesson and quiz for '+topic+'. The next card will be prepared while you read.',async signal=>{
    const abort=()=>course.controller.abort();signal.addEventListener('abort',abort,{once:true});
    try{return await prepareCard(course);}finally{signal.removeEventListener('abort',abort);}
  },()=>{
    if(state.course!==course)return;
    state.demo=false;state.source=source;state.topic=topic;state.lesson={title:'Discover '+topic,lessons:course.cards.map(cardToLesson)};state.quiz=null;state.lessonIndex=0;
    rememberTerms(state.lesson);renderLesson();prefetchCourse();
  },{onFailure:error=>{if(state.course===course)stopCourse();if(staticHost&&source==='online'){if(instantLesson(topic,state.age))startLearning(topic,{source:'library'});else unavailable(topic);notify((error.message||'The free AI tutor is unavailable.')+' '+(state.phase==='lesson'?'Here is an instant lesson instead.':'Choose an instant topic or retry later.'));return true;}}});
}
function prepareCard(course){
  if(course.pending)return course.pending;
  const index=course.cards.length;
  if(index>=courseSettings[course.age].lessons)return Promise.resolve();
  const body={topic:course.topic,age:course.age,index,prior:course.cards.map(x=>(x.title+' — '+x.text).slice(0,400)),backend:course.source};
  course.pending=(async()=>{
    const card=course.source==='browser'?await browserCard(body,course.controller.signal):course.source==='online'&&staticHost?await cloudCard(body,course.controller.signal):await api('card',body,course.controller.signal);
    if(!validCard(card))throw Error('The tutor returned an incomplete card. Try again.');
    if(course.controller.signal.aborted)throw new DOMException('Cancelled','AbortError');
    course.cards.push(card);
    return card;
  })().finally(()=>{course.pending=null;});
  return course.pending;
}
function prefetchCourse(){
  const course=state.course;
  if(!course||course.cards.length>state.lessonIndex+1||course.cards.length>=courseSettings[course.age].lessons)return;
  safeText($('card-status'),'Preparing the next AI learning card…');
  prepareCard(course).then(()=>{if(state.course===course)safeText($('card-status'),'Next learning card is ready.');}).catch(()=>{if(state.course===course&&!course.controller.signal.aborted)safeText($('card-status'),'The next card needs a retry.');});
}
async function nextGeneratedCard(){
  const course=state.course;if(!course)return;
  const total=courseSettings[course.age].lessons,next=state.lessonIndex+1;
  if(next>=total){requestQuiz();return;}
  if(course.cards[next]){appendGeneratedCard(course,next);return;}
  state.busy=true;updateControls();safeText($('card-status'),'Waiting for the next AI card…');
  try{await prepareCard(course);if(state.course===course)appendGeneratedCard(course,next);}
  catch(error){if(state.course===course){notify(error.message||'Try the next card again.');if(staticHost&&course.source==='online'&&instantLesson(course.topic,course.age)){const b=make('button','quiet-button','Continue with an instant lesson');b.type='button';b.addEventListener('click',()=>startLearning(course.topic,{source:'library'}));$('notice').appendChild(b);}}}
  finally{if(state.course===course){state.busy=false;updateControls();}}
}
function appendGeneratedCard(course,index){
  if(state.course!==course)return;
  state.lesson.lessons=course.cards.slice(0,index+1).map(cardToLesson);state.lessonIndex=index;
  for(const item of state.lesson.lessons)for(const word of item.words)state.vocabulary.set(normalize(word.word),word);
  renderLesson();prefetchCourse();
}
$('fallback-browser').addEventListener('click',()=>startLearning(state.pendingTopic,{source:'browser'}));
$('stop-learning').addEventListener('click',()=>{
  stopCourse();state.busy=false;state.topic=null;state.lesson=null;state.quiz=null;state.source='library';state.vocabulary.clear();show('empty');notify('Learning stopped. Draw or choose another object.');
});
$('enable-browser-ai').addEventListener('click',async()=>{
  try{state.browserAI='downloading';tutorStatus();state.browserAI=await enableBrowserTutor(p=>safeText($('tutor-status'),'Browser AI model loading '+p+'%'));}catch{state.browserAI='unavailable';}
  tutorStatus();updateControls();
});
$('fallback-local').addEventListener('click',()=>startLearning(state.pendingTopic,{source:'local'}));
$('fallback-online').addEventListener('click',()=>startLearning(state.pendingTopic,{source:'online'}));
$('fallback-back').addEventListener('click',()=>{show('empty');notify();});
$('demo-button').addEventListener('click',()=>{sampleDrawing();startLearning('human face',{demo:true});});
$('age-options').addEventListener('click',event=>{
  const button=event.target.closest('button[data-age]');if(!button||busy()||state.age===button.dataset.age)return;
  const previous=state.age,topic=state.topic,demo=state.demo,source=state.source,hadLesson=!!state.lesson&&['lesson','quiz','result'].includes(state.phase);
  state.age=button.dataset.age;updateControls();
  if(hadLesson&&topic){
    // Keep the drawing, but regenerate the curriculum and reset its progress.
    if(!demo){
      state.lesson=null;state.quiz=null;state.topic=null;state.vocabulary.clear();$('manual-name').value=topic;show('empty');
    }
    startLearning(topic,{demo,source});
  }else if(state.phase==='recognition'){
    notify('Age group updated. Confirm or correct the object to generate a new lesson.');
  }
});
function progress(id,value,total){
  const bar=$(id);bar.setAttribute('aria-valuenow',String(Math.round(value/total*100)));
  bar.querySelector('.progress-fill').style.width=(value/total*100)+'%';
}
function highlight(node,text,words){
  node.replaceChildren();
  const terms=words.map(w=>w.word).filter(Boolean).sort((a,b)=>b.length-a.length);
  if(!terms.length){safeText(node,text);return;}
  const escaped=terms.map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
  const re=new RegExp('('+escaped.join('|')+')','gi');
  for(const piece of String(text).split(re)){
    if(!piece)continue;
    if(terms.some(t=>t.toLowerCase()===piece.toLowerCase()))node.appendChild(make('strong','',piece));
    else node.appendChild(document.createTextNode(piece));
  }
}
function currentLesson(){return state.lesson?.lessons[state.lessonIndex];}
function resetWordHelp(){
  $('word-result').hidden=true;$('word-result').replaceChildren();$('word-input').value='';$('word-chips').replaceChildren();
}
function chips(words){
  const el=$('word-chips');el.replaceChildren();
  for(const word of words.slice(0,5)){
    const b=make('button','',word.word);b.type='button';b.addEventListener('click',()=>showDefinitions([word]));el.appendChild(b);
  }
}
function renderLesson(){
  const row=currentLesson();if(!row)return;
  show('lesson');
  if(window.matchMedia('(max-width: 850px)').matches)window.scrollTo({top:0,behavior:'auto'});
  safeText($('lesson-topic'),cap(state.topic)+(state.demo?' · Demo':' · Ages '+state.age.replace('-','–')+(state.source==='library'?' · Instant':state.source==='online'&&staticHost?' · AI-generated':'')));
  const total=state.course?courseSettings[state.age].lessons:state.lesson.lessons.length;
  safeText($('lesson-count'),'Text '+(state.lessonIndex+1)+' of '+total);
  progress('lesson-progress',state.lessonIndex+1,total);safeText($('lesson-title'),row.title);
  safeText($('card-status'),state.course?(state.lessonIndex+1>=total?'Your quiz is ready.':state.course.cards.length>state.lessonIndex+1?'Next learning card is ready.':'Preparing the next AI learning card…'):'');
  highlight($('lesson-fact'),row.text,row.words);
  $('simpler').hidden=true;$('understanding-text').value='';safeText($('reply-message'),'');
  resetWordHelp();chips(row.words);
}
function respond(answer,words=''){
  if(busy())return;
  if(answer==='no'){
    $('simpler').hidden=false;safeText($('simpler'),'In simpler words: '+currentLesson().simpler);
    safeText($('reply-message'),'Take your time. Ask about words, or say yes when you are ready.');
  }
  if(words.trim()){
    explain(words);safeText($('reply-message'),'Did that help? Tell me when you understand.');return;
  }
  if(answer==='yes'){
    if(state.course){nextGeneratedCard();return;}
    if(state.lessonIndex+1>=state.lesson.lessons.length){requestQuiz();return;}
    state.lessonIndex++;renderLesson();
  }
}
$('yes').addEventListener('click',()=>respond('yes'));
$('no').addEventListener('click',()=>respond('no'));
$('reply-form').addEventListener('submit',event=>{
  event.preventDefault();if(busy())return;
  const text=$('understanding-text').value.trim(),match=text.match(/^(yes|no)\b/i);
  $('understanding-text').value='';
  if(!match){if(text){explain(text);safeText($('reply-message'),'Here is your word help. Say yes or no when ready.');}else safeText($('reply-message'),'Type yes, no, or a word you want explained.');return;}
  respond(match[1].toLowerCase(),text.slice(match[0].length).replace(/^[\s,.:;]+/,''));
});
function showDefinitions(items,extra=''){
  const result=$('word-result');result.replaceChildren();result.hidden=false;
  for(const word of items){
    const p=make('p'),strong=make('strong','',cap(word.word)+': ');
    p.append(strong,document.createTextNode(word.definition));result.appendChild(p);
    if(word.example){const example=make('p','', 'Example: '+word.example);result.appendChild(example);}
  }
  if(extra)result.appendChild(make('p','',extra));
}
async function explain(raw){
  const text=raw.trim();if(!text||busy())return;
  const pieces=text.split(/[,;]|\band\b/i).map(normalize).filter(Boolean).slice(0,4);
  const known=[],unknown=[];
  for(const piece of pieces){
    let word=state.vocabulary.get(piece);
    if(!word)word=localDefinition(piece);
    if(!word)for(const [term,value] of state.vocabulary)if((' '+piece+' ').includes(' '+term+' ')){word=value;break;}
    if(word)known.push(word);else unknown.push(piece);
  }
  if(!unknown.length&&known.length){showDefinitions(known);return;}
  if(state.demo){showDefinitions(known,'This example contains a limited word library.');return;}
  if(state.source==='library'){
    showDefinitions(known,'I don’t have '+unknown.join(', ')+' in the offline vocabulary yet.');
    if(!staticHost&&(state.aiReady||state.onlineReady||state.browserAI==='available')){for(const [backend,label,ready] of [['browser','Ask browser AI',state.browserAI==='available'],['local','Ask on-device AI (slower)',state.aiReady],['online','Ask online AI',state.onlineReady]])if(ready){const b=make('button','quiet-button',label);b.type='button';b.addEventListener('click',()=>explainWithAI(known,unknown,text,backend));$('word-result').appendChild(b);}}
    return;
  }
  await explainWithAI(known,unknown,text,state.source);
}
async function explainWithAI(known,unknown,text,backend){
  if(busy())return;
  state.wordBusy=true;updateControls();showDefinitions(known,(backend==='online'?'Online':'Local')+' AI is explaining your word…');
  const context=state.phase==='quiz'?state.quiz.questions[state.run[state.questionIndex]].question:currentLesson()?.text||'';
  try{
    const request={topic:state.topic,age:state.age,words:(unknown.length?unknown.join(', '):text).slice(0,160),context,backend};
    const index=state.phase==='quiz'?state.quiz.questions[state.run[state.questionIndex]].lessonIndex:state.lessonIndex;
    const data=backend==='online'&&staticHost?await cloudWords({topic:state.topic,age:state.age,index,words:unknown,card:state.course?.cards[index]}):backend==='browser'?await browserWords(request):await api('explain',request);
    for(const word of data.definitions)state.vocabulary.set(normalize(word.word),word);
    showDefinitions(known.concat(data.definitions));
  }catch(error){showDefinitions(known,error.message||'I could not explain that word. Try again.');}
  finally{state.wordBusy=false;updateControls();}
}
$('word-form').addEventListener('submit',event=>{event.preventDefault();const text=$('word-input').value;$('word-input').value='';explain(text);});
function requestQuiz(force=false){
  if(busy()||!state.lesson)return;
  if(!force&&state.quiz){beginQuiz();return;}
  if(state.demo){state.quiz=demoQuiz(state.age);beginQuiz();return;}
  if(state.source==='library'){state.quiz=instantQuiz(state.lesson,state.age);beginQuiz();return;}
  if(state.course){
    if(state.course.cards.length!==courseSettings[state.age].lessons){notify('Finish all learning cards before taking the quiz.');return;}
    state.quiz=quizFromCards(state.course.cards,state.age);beginQuiz();return;
  }
  operation('Preparing your quiz…','The selected AI tutor is writing five-choice questions based on what you just learned.',signal=>api('quiz',{topic:state.topic,age:state.age,backend:state.source,lessons:state.lesson.lessons.map(l=>({title:l.title,text:l.text}))},signal),data=>{state.quiz=data;beginQuiz();});
}
function beginQuiz(indices=null){
  state.practice=!!indices;state.run=indices?indices.slice():state.quiz.questions.map((_,i)=>i);
  state.questionIndex=0;state.score=0;state.missed=[];state.answered=false;renderQuestion();
}
function shuffled(array){
  const out=array.slice();
  for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}
  return out;
}
function renderQuestion(){
  const q=state.quiz.questions[state.run[state.questionIndex]];
  state.answered=false;show('quiz');
  if(window.matchMedia('(max-width: 850px)').matches)window.scrollTo({top:0,behavior:'auto'});
  safeText($('quiz-topic'),cap(state.topic)+(state.practice?' · Practice':' · Quiz'));
  safeText($('question-count'),'Question '+(state.questionIndex+1)+' of '+state.run.length);
  progress('quiz-progress',state.questionIndex+1,state.run.length);safeText($('quiz-question'),q.question);
  const options=$('quiz-options');options.replaceChildren();
  $('quiz-feedback').hidden=true;$('next-question').disabled=true;
  safeText($('next-question'),state.questionIndex===state.run.length-1?'See my result':'Next question');
  resetWordHelp();chips(state.lesson.lessons[q.lessonIndex]?.words||[]);
  for(const option of shuffled(q.choices.map((text,index)=>({text,index})))){
    const b=make('button','',option.text);b.type='button';b.dataset.index=String(option.index);
    b.addEventListener('click',()=>choose(q,option.index));options.appendChild(b);
  }
}
function choose(q,index){
  if(state.answered||busy())return;
  state.answered=true;
  const right=index===q.correct;
  if(right)state.score++;else state.missed.push(state.run[state.questionIndex]);
  for(const b of $('quiz-options').querySelectorAll('button')){
    b.disabled=true;
    if(Number(b.dataset.index)===q.correct)b.classList.add('correct');
    else if(Number(b.dataset.index)===index)b.classList.add('wrong');
  }
  const feedback=$('quiz-feedback');feedback.hidden=false;feedback.classList.toggle('warn',!right);
  safeText(feedback,(right?'Correct! Great work. ':'Not quite — the correct answer is '+q.choices[q.correct]+'. ')+q.explanation);
  $('next-question').disabled=false;
}
$('next-question').addEventListener('click',()=>{
  if(!state.answered||busy())return;
  state.questionIndex++;if(state.questionIndex===state.run.length)finish();else renderQuestion();
});
function finish(){
  show('result');
  const total=state.run.length;
  safeText($('result-title'),state.score===total?'Fantastic work!':state.score/total>=.7?'Well done!':'Keep going!');
  safeText($('score'),state.score+' / '+total);
  safeText($('result-text'),state.score===total?(state.practice?'You mastered these practice questions. Try the full quiz next.':'You answered every question correctly!'):'Every mistake helps you learn. Let’s practise the '+state.missed.length+' question'+(state.missed.length===1?'':'s')+' you missed.');
  const review=$('review-list');review.replaceChildren();
  const indices=[...new Set(state.missed.map(i=>state.quiz.questions[i].lessonIndex))];
  for(const index of indices){const l=state.lesson.lessons[index],div=make('div','review-item');div.append(make('strong','',l.title),make('p','',l.simpler));review.appendChild(div);}
  $('practice-missed').hidden=!state.missed.length;
  $('new-quiz').hidden=state.demo;updateControls();
}
$('practice-missed').addEventListener('click',()=>{if(state.missed.length)beginQuiz(state.missed)});
$('retry-quiz').addEventListener('click',()=>beginQuiz());
$('new-quiz').addEventListener('click',()=>requestQuiz(true));
$('review-lesson').addEventListener('click',()=>{state.lessonIndex=0;renderLesson();});
chooseInstantTopics($('topic-shortlist'),['human face','car','bicycle','airplane','tree','fish']);chooseInstantTopics($('all-topics'),libraryTopics);
safeText($('all-topics-label'),'All '+libraryTopics.length+' instant topics');
updateDrawingStatus();paint();show('empty');browserSketch.start();checkStatus();if(!staticHost)checkBrowserAI();
if(staticHost&&'serviceWorker' in navigator&&globalThis.isSecureContext){
  navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
