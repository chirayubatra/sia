// Minimal, read-only FlatBuffer reader for the bundled TFLite graph.
export function readTFLite(bytes) {
  const u8=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
  const v=new DataView(u8.buffer,u8.byteOffset,u8.byteLength);
  const u32=p=>v.getUint32(p,true),i32=p=>v.getInt32(p,true);
  const i8=p=>v.getInt8(p), f32=p=>v.getFloat32(p,true);
  const usize=p=>v.getUint16(p,true);
  const field=(table,index)=>{const vt=table-i32(table),p=4+2*index;return p<usize(vt)&&usize(vt+p)?table+usize(vt+p):0};
  const scalar=(p,i,read,def=0)=>{const at=field(p,i);return at?read(at):def};
  const ref=p=>p+u32(p);
  const table=(p,i)=>{const a=field(p,i);return a?ref(a):0};
  const vec=(p,i,width,read)=>{const a=table(p,i);return a?Array.from({length:u32(a)},(_,j)=>read(a+4+width*j)):[]};
  const str=(p,i)=>{const a=table(p,i);return a?new TextDecoder().decode(u8.subarray(a+4,a+4+u32(a))):''};
  const buf=(p,i)=>{const a=table(p,i);return a?u8.subarray(a+4,a+4+u32(a)):new Uint8Array(0)};
  if(String.fromCharCode(...u8.slice(4,8))!=='TFL3')throw Error('Not a TFLite model');
  const m=u32(0), sg=vec(m,2,4,ref);
  if(sg.length!==1)throw Error('Expected one subgraph');
  const g=sg[0], buffers=vec(m,4,4,ref).map(p=>buf(p,0));
  const codes=vec(m,1,4,ref).map(p=>({code:scalar(p,3,i32,scalar(p,0,i8)),version:scalar(p,2,i32,1)}));
  const tensors=vec(g,0,4,ref).map((p,id)=>{
    const q=table(p,4);
    return {id,name:str(p,3),shape:vec(p,0,4,i32),type:scalar(p,1,i8),buffer:buffers[scalar(p,2,u32)],scale:q?vec(q,2,4,f32):[],zero:q?vec(q,3,8,p=>Number(v.getBigInt64(p,true))):[],axis:q?scalar(q,6,i32):0};
  });
  const ops=vec(g,3,4,ref).map((p,id)=>{
    const opt=table(p,4);
    return {id,...codes[scalar(p,0,u32)],inputs:vec(p,1,4,i32),outputs:vec(p,2,4,i32),optionType:scalar(p,3,i8),
      int:(i,d=0)=>opt?scalar(opt,i,i32,d):d, byte:(i,d=0)=>opt?scalar(opt,i,i8,d):d,float:(i,d=0)=>opt?scalar(opt,i,f32,d):d, vector:i=>opt?vec(opt,i,4,i32):[]};
  });
  return {version:scalar(m,0,u32),inputs:vec(g,1,4,i32),outputs:vec(g,2,4,i32),tensors,ops};
}
