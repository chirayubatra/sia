// The classifier is optional: the sketch pad and instant library never wait for it.
export class BrowserSketch {
  constructor(onStatus) {
    this.onStatus=onStatus;
    this.worker=null;
    this.status='idle';
    this.pending=new Map();
    this.nextId=0;
  }
  setStatus(status){this.status=status;this.onStatus(status);}
  stop(message='Browser sketch model unavailable.'){
    clearTimeout(this.timer);
    this.worker?.terminate();this.worker=null;
    for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(new Error(message));}
    this.pending.clear();this.setStatus('unavailable');
  }
  start(){
    if(this.status==='loading'||this.status==='ready')return;
    if(!globalThis.Worker||!globalThis.crypto?.subtle){this.setStatus('unavailable');return;}
    this.setStatus('loading');
    try {
      const worker=this.worker=new Worker(new URL('./browser-sketch-worker.js',import.meta.url),{type:'module'});
      this.timer=setTimeout(()=>this.stop(),30000);
      worker.onerror=()=>{if(this.worker===worker)this.stop();};
      worker.onmessage=({data})=>{
        if(this.worker!==worker)return;
        if(data.type==='ready'){clearTimeout(this.timer);this.setStatus('ready');}
        else if(data.type==='unavailable')this.stop();
        else if(data.type==='prediction'){
          const p=this.pending.get(data.id);if(!p)return;
          clearTimeout(p.timer);this.pending.delete(data.id);
          if(data.result)p.resolve(data.result);else p.reject(new Error('Sketch recognition failed.'));
        }
      };
    }catch{this.stop();}
  }
  classify(pixels){
    if(this.status!=='ready'||pixels.length!==784)return Promise.reject(new Error('Browser classifier unavailable.'));
    return new Promise((resolve,reject)=>{
      const id=++this.nextId;
      const timer=setTimeout(()=>this.stop('Sketch recognition timed out.'),15000);
      this.pending.set(id,{resolve,reject,timer});
      try{this.worker.postMessage({id,pixels});}catch{this.stop();}
    });
  }
}
