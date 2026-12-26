// Dependency-free executor for the bundled, fixed Quick Draw 345-class INT8 graph.
// Implements only this model's operations; not a general TFLite runtime.
// Quantized convolutions use integer accumulation and per-channel rescaling.
import {readTFLite} from './tflite-flatbuffer.js';
const size=shape=>shape.reduce((a,b)=>a*b,1);
const real=(q,t,i=0)=>(q-(t.zero[i]??t.zero[0]))*(t.scale[i]??t.scale[0]);
function quant(x,t,relu=false){if(relu)x=Math.max(0,x);return Math.max(t.type===3?0:-128,Math.min(t.type===3?255:127,Math.round(x/t.scale[0]+t.zero[0])));}
function dataFor(t){
  if(t.type===9)return new Int8Array(t.buffer.buffer,t.buffer.byteOffset,t.buffer.byteLength);
  if(t.type===3)return t.buffer;
  if(t.type===2){const view=new DataView(t.buffer.buffer,t.buffer.byteOffset,t.buffer.byteLength);return Int32Array.from({length:t.buffer.length/4},(_,i)=>view.getInt32(i*4,true));}
  throw Error('Unsupported constant tensor type '+t.type);
}
function arrayFor(t){return t.type===3?new Uint8Array(size(t.shape)):t.type===9?new Int8Array(size(t.shape)):new Int32Array(size(t.shape));}
// Unrolled integer dot product. Centered activations are precomputed in im2col.
function dot(a,b,offset,n){
  let s0=0,s1=0,s2=0,s3=0,i=0;
  for(;i+7<n;i+=8){
    s0+=a[i]*b[offset+i]+a[i+4]*b[offset+i+4];
    s1+=a[i+1]*b[offset+i+1]+a[i+5]*b[offset+i+5];
    s2+=a[i+2]*b[offset+i+2]+a[i+6]*b[offset+i+6];
    s3+=a[i+3]*b[offset+i+3]+a[i+7]*b[offset+i+7];
  }
  for(;i<n;i++)s0+=a[i]*b[offset+i];
  return s0+s1+s2+s3;
}
function convolution(a,w,b,ta,tw,tb,to,op){
  const [,H,W,C]=ta.shape,[K,FH,FW,WC]=tw.shape,[,OH,OW,OC]=to.shape;
  const sw=op.int(1,1),sh=op.int(2,1),padding=op.byte(0),relu=op.byte(3)===1;
  const dw=op.int(4,1),dh=op.int(5,1);
  if(C!==WC||K!==OC||dw!==1||dh!==1||tw.zero.some(x=>x!==0)||!([0,1].includes(op.byte(3))))throw Error('Unsupported convolution');
  const ph=padding===0?Math.floor(Math.max(0,(OH-1)*sh+FH-H)/2):0;
  const pw=padding===0?Math.floor(Math.max(0,(OW-1)*sw+FW-W)/2):0;
  const n=FH*FW*C,col=new Int16Array(n),out=arrayFor(to),z=ta.zero[0];
  const bias=Float64Array.from({length:K},(_,k)=>real(b[k],tb,k)/to.scale[0]);
  const mul=Float64Array.from({length:K},(_,k)=>ta.scale[0]*(tw.scale[k]??tw.scale[0])/to.scale[0]);
  const lo=relu?Math.max(-128,to.zero[0]):-128,hi=127,oz=to.zero[0];
  for(let y=0;y<OH;y++)for(let x=0;x<OW;x++){
    let c=0;
    for(let fy=0;fy<FH;fy++)for(let fx=0;fx<FW;fx++){
      const iy=y*sh+fy-ph,ix=x*sw+fx-pw;
      if(iy<0||iy>=H||ix<0||ix>=W){col.fill(0,c,c+C);c+=C;}
      else {let start=(iy*W+ix)*C;for(let j=0;j<C;j++)col[c++]=a[start+j]-z;}
    }
    const start=(y*OW+x)*K;
    for(let k=0;k<K;k++)out[start+k]=Math.max(lo,Math.min(hi,Math.round(dot(col,w,k*n,n)*mul[k]+bias[k]+oz)));
  }
  return out;
}
function fullyConnected(a,w,b,ta,tw,tb,to,op){
  const [K,N]=tw.shape,out=arrayFor(to),center=Int16Array.from(a,x=>x-ta.zero[0]);
  if(center.length!==N||tw.zero.some(x=>x!==0)||![0,1].includes(op.byte(0)))throw Error('Unsupported dense layer');
  for(let k=0;k<K;k++)out[k]=quant(dot(center,w,k*N,N)*ta.scale[0]*(tw.scale[k]??tw.scale[0])+real(b[k],tb,k),to,op.byte(0)===1);
  return out;
}
export function createQuickDrawModel(bytes){
  const g=readTFLite(bytes),{ops,tensors}=g;
  if(g.version!==3||ops.length!==60||g.inputs.length!==1||g.outputs.length!==1||
    tensors[g.inputs[0]].shape.join(',')!=='1,28,28,1'||size(tensors[g.outputs[0]].shape)!==345)throw Error('Unexpected Quick Draw graph');
  const constants=tensors.map(t=>t.buffer?.length?dataFor(t):null);
  function predict(pixels) {
    if(pixels.length!==784||Array.from(pixels).some(x=>!Number.isFinite(x)||x<0||x>1))throw Error('Invalid 28×28 sketch');
    const data=constants.slice(),input=tensors[g.inputs[0]];
    data[g.inputs[0]]=Uint8Array.from(pixels,x=>quant(x,input));
    for(const op of ops){
      if(op.outputs.length!==1)throw Error('Unexpected outputs');
      const ins=op.inputs.map(i=>data[i]),ts=op.inputs.map(i=>tensors[i]),to=tensors[op.outputs[0]];
      const [a,b,c]=ins,[ta,tb,tc]=ts;
      let out;
      switch(op.code){
      case 3:out=convolution(a,b,c,ta,tb,tc,to,op);break;
      case 9:out=fullyConnected(a,b,c,ta,tb,tc,to,op);break;
      case 114:out=arrayFor(to);for(let i=0;i<a.length;i++)out[i]=quant(real(a[i],ta),to);break;
      case 0:
      case 18:{
        out=arrayFor(to);
        if(a.length!==out.length||!(b.length===out.length||b.length===to.shape.at(-1)))throw Error('Unsupported broadcast');
        for(let i=0;i<out.length;i++){const x=real(a[i],ta),y=real(b[i%b.length],tb);out[i]=quant(op.code===0?x+y:x*y,to,op.byte(0)===1);}
        break;
      }
      case 40:{
        // The fixed model takes spatial global means over height and width.
        if(ta.shape.length!==4||b.length!==2||b[0]!==1||b[1]!==2)throw Error('Unexpected mean axes');
        const n=ta.shape[1]*ta.shape[2],ch=ta.shape[3],sum=new Int32Array(ch);out=arrayFor(to);
        for(let i=0;i<a.length;i++)sum[i%ch]+=a[i];
        for(let i=0;i<ch;i++)out[i]=quant(real(sum[i]/n,ta),to);
        break;
      }
      case 14:out=arrayFor(to);for(let i=0;i<a.length;i++)out[i]=quant(1/(1+Math.exp(-real(a[i],ta))),to);break;
      case 77:out=Int32Array.from(ta.shape);break;
      case 45:{
        // Shape subgraph: one scalar batch dimension extracted from a 1-D shape.
        if(b.length!==1||c.length!==1||ins[3].length!==1||ins[3][0]!==1||op.byte(4)!==1)throw Error('Unexpected shape slice');
        out=Int32Array.of(a[b[0]]);break;
      }
      case 83:out=Int32Array.from(ins.map(x=>x[0]));break;
      case 22:{
        if(size(to.shape)!==a.length||ta.scale[0]!==to.scale[0]||ta.zero[0]!==to.zero[0]||b.length!==to.shape.length||b.some((n,i)=>n!==to.shape[i]&&n!==-1))throw Error('Unexpected reshape');
        out=a;break;
      }
      case 25:{
        const beta=op.float(0,1),values=Array.from(a,x=>real(x,ta)*beta),max=Math.max(...values),exp=values.map(x=>Math.exp(x-max)),sum=exp.reduce((x,y)=>x+y,0);
        out=arrayFor(to);for(let i=0;i<out.length;i++)out[i]=quant(exp[i]/sum,to);break;
      }
      default:throw Error('Unsupported model operation '+op.code);
      }
      data[op.outputs[0]]=out;
    }
    const t=tensors[g.outputs[0]],raw=data[g.outputs[0]];
    const scores=Array.from(raw,q=>real(q,t));
    if(scores.length!==345||scores.some(x=>!Number.isFinite(x)))throw Error('Invalid neural output');
    return scores;
  }
  return {predict,categories:345};
}
