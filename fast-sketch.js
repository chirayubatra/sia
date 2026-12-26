// Original geometric sketch prototypes. This small, transparent matcher is NOT
// the 345-class QuickDraw neural model; it provides a fast, offline starter.
const N=32, SIDE=128;
const P=(...xy)=>Array.from({length:xy.length/2},(_,i)=>[xy[i*2],xy[i*2+1]]);
const E=(x,y,rx,ry=rx,a=0,b=360)=>Array.from({length:49},(_,i)=>{const t=(a+(b-a)*i/48)*Math.PI/180;return [x+rx*Math.cos(t),y+ry*Math.sin(t)]});
const F=(x,y,r)=>P(x-r,y,x+r,y); const V=(x,y,r)=>P(x,y-r,x,y+r);
const star=(x,y,r)=>Array.from({length:11},(_,i)=>{const a=i*Math.PI/5-Math.PI/2,k=i%2?r*.42:r;return [x+k*Math.cos(a),y+k*Math.sin(a)]});
const petals=(x,y,r,n=5)=>Array.from({length:n},(_,i)=>{const a=i*2*Math.PI/n;return E(x+r*.75*Math.cos(a),y+r*.75*Math.sin(a),r*.62)});

const shapes={
  'human face':[
    [E(50,49,35,41),E(37,39,2,4),E(63,39,2,4),P(50,42,46,54,53,54),E(50,52,19,15,12,168)],
    [E(50,50,43,33),E(33,43,3),E(67,43,3),P(49,44,48,54),E(50,52,21,17,18,162)],
    [E(50,50,36),E(36,40,2),E(64,40,2),E(50,50,18,17,10,170)],
    [E(50,50,45,24),E(28,43,2,2),E(64,43,2,2),P(48,43,51,50,53,55),E(53,53,20,10,12,175)],
    [E(50,50,47,25),P(26,42,30,42),P(65,42,70,42),P(49,43,51,51,54,55),P(33,58,43,60,55,64,68,61,72,54)]],
  car:[
    [P(8,67,8,50,23,47,37,29,69,29,83,47,92,50,92,67,8,67),E(27,68,10),E(73,68,10),P(42,33,32,46,69,46,62,33)],
    [P(9,65,10,48,28,47,38,33,65,33,79,47,91,49,92,65,9,65),E(28,66,9),E(72,66,9)]],
  bicycle:[
    [E(23,66,16),E(77,66,16),P(23,66,42,39,57,66,23,66,57,66,72,37,77,66),P(36,39,49,39),P(72,37,68,29,80,29),E(57,66,5)],
    [E(22,67,15),E(78,67,15),P(22,67,41,40,57,67,22,67),P(41,40,69,43,57,67),P(78,67,69,30,77,29),F(41,38,8)]],
  airplane:[
    [P(45,8,55,8,60,37,92,55,90,64,59,54,58,77,76,88,75,93,50,85,25,93,24,88,42,77,41,54,10,64,8,55,40,37,45,8)],
    [P(5,48,28,42,44,18,51,19,45,41,74,40,89,29,94,30,88,49,96,55,94,61,73,53,47,54,57,82,50,83,34,55,9,57,5,48)]],
  tree:[
    [P(43,88,43,59,57,59,57,88,43,88),E(50,34,26,29),P(50,62,50,39,40,30),P(50,45,65,31)],
    [P(43,90,43,70,57,70,57,90,43,90),P(50,5,73,40,64,40,84,66,16,66,36,40,27,40,50,5)],
    [P(44,91,44,62,56,62,56,91,44,91),E(32,40,20,21),E(65,40,20,21),E(49,22,23,19)]],
  flower:[
    [E(50,33,9),...petals(50,33,16),P(50,43,50,91),E(38,67,13,6),E(63,75,13,6)],
    [E(50,30,8),...petals(50,30,18,6),P(50,47,50,89),P(50,75,31,58,33,71,50,75),P(50,78,71,62,66,76,50,78)]],
  apple:[
    [P(50,28,37,23,22,26,15,39,18,60,30,76,40,80,50,74,62,80,74,74,84,55,85,38,76,26,63,23,50,28),P(50,27,53,12),E(64,16,12,6)],
    [E(49,53,30,29),P(49,27,51,12),E(62,17,11,5)]],
  cat:[
    [P(20,37,18,10,42,28,58,28,82,10,80,37),E(50,50,32,24,0,180),P(18,50,20,37),P(80,37,82,50),E(37,45,3),E(63,45,3),P(47,54,53,54,50,59,47,54),P(50,59,50,64,43,68),P(50,64,57,68),P(30,57,5,52),P(29,63,5,67),P(70,57,95,52),P(71,63,95,67)],
    [E(49,51,31,30),P(23,32,23,9,41,24),P(58,24,78,9,77,32),E(37,43,3),E(63,43,3),P(47,55,53,55,50,59,47,55),P(28,57,9,54),P(28,63,8,68),P(72,57,91,54),P(72,63,92,68)]],
  dog:[
    [E(50,49,27,34),E(17,44,10,24),E(83,44,10,24),E(38,43,3),E(62,43,3),E(50,58,8,5),E(50,66,12,6)],
    [E(50,48,31,28),E(19,38,10,22),E(81,38,10,22),E(37,43,3),E(63,43,3),E(50,54,7,5),P(50,59,50,64,42,67),P(50,64,58,67)]],
  fish:[
    [E(43,50,33,19),P(75,50,94,30,94,70,75,50),E(24,44,3),E(32,50,7,16,-60,60),P(40,31,54,19,61,32)],
    [P(5,50,26,28,52,25,75,48,93,28,93,72,75,52,52,75,26,72,5,50),E(25,43,3),P(36,31,43,18,55,25)]],
  bird:[
    [E(54,58,29,21),E(25,33,15),P(10,31,1,39,12,41),E(22,28,2),E(56,58,18,11,0,180),P(80,52,96,40,88,63),P(45,78,44,90,36,92),P(61,78,62,90,71,92)],
    [P(7,46,30,33,49,48,69,33,93,46),P(30,33,36,59,49,70,64,59,69,33),P(49,48,49,70)]],
  butterfly:[
    [E(50,54,5,25),E(31,35,22,22),E(69,35,22,22),E(33,68,17,19),E(67,68,17,19),P(49,29,43,14,36,10),P(51,29,57,14,64,10)],
    [E(50,52,4,29),P(45,40,29,12,9,11,10,39,20,53,45,56,23,61,19,80,36,86,46,67),P(55,40,71,12,91,11,90,39,80,53,55,56,77,61,81,80,64,86,54,67),P(48,24,39,11),P(52,24,61,11)]],
  house:[
    [P(11,45,50,13,89,45,11,45),P(20,45,20,85,80,85,80,45),P(43,85,43,61,59,61,59,85),P(27,52,36,52,36,63,27,63,27,52),P(65,52,73,52,73,63,65,63,65,52)],
    [P(10,46,50,11,90,46,83,46,83,86,17,86,17,46,10,46),P(42,86,42,61,59,61,59,86),P(66,21,66,10,76,10,76,34)]],
  sun:[
    [E(50,50,25),...Array.from({length:12},(_,i)=>{const a=i*Math.PI/6;return [[50+32*Math.cos(a),50+32*Math.sin(a)],[50+44*Math.cos(a),50+44*Math.sin(a)]]})],
    [E(50,50,28),...Array.from({length:8},(_,i)=>{const a=i*Math.PI/4;return [[50+33*Math.cos(a),50+33*Math.sin(a)],[50+45*Math.cos(a),50+45*Math.sin(a)]]})]],
  moon:[
    [E(50,50,31,39,55,305),E(64,50,21,40,120,240)],
    [P(64,9,42,15,23,34,18,57,29,77,49,89,73,83,85,69,61,70,44,60,39,42,45,23,64,9)]],
  boat:[
    [P(9,67,93,67,77,84,23,84,9,67),P(49,67,49,12,15,62,49,62),P(51,22,82,61,51,61)],
    [P(7,62,94,62,77,82,23,82,7,62),P(31,62,31,42,72,42,72,62),P(45,42,45,27,57,27,57,42),P(14,90,27,87,41,91,56,87,70,91,87,87)]],
  clock:[
    [E(50,50,39),P(50,50,50,23),P(50,50,69,58),V(50,15,4),V(50,85,4),F(15,50,4),F(85,50,4)],
    [E(50,50,40),P(50,50,32,31),P(50,50,66,25),...Array.from({length:12},(_,i)=>{const a=i*Math.PI/6;return [[50+33*Math.cos(a),50+33*Math.sin(a)],[50+37*Math.cos(a),50+37*Math.sin(a)]]})]],
  rocket:[
    [P(50,5,37,25,35,65,65,65,63,25,50,5),E(50,36,8),P(35,51,22,75,35,68),P(65,51,78,75,65,68),P(40,68,45,91,50,78,55,91,60,68)],
    [P(50,7,33,30,33,67,67,67,67,30,50,7),E(50,37,9),P(33,53,18,80,33,69),P(67,53,82,80,67,69),P(40,70,50,96,60,70)]],
  volcano:[
    [P(6,87,40,29,59,29,94,87,6,87),P(42,29,48,41,57,29),P(45,24,35,13,26,9),P(52,25,56,10,69,5),P(47,23,50,7)],
    [P(6,84,30,56,41,27,59,27,70,56,94,84),P(41,27,59,27),P(42,26,31,18,39,10),P(55,26,64,16,58,6),P(48,26,49,5)]],
  umbrella:[[E(50,47,42,35,180,360),P(8,47,92,47),P(50,12,50,82,56,90,64,89,67,81)],[E(50,47,42,35,180,360),P(8,47,26,42,50,47,74,42,92,47),P(50,47,50,82,58,89,66,83)]],
  book:[[P(8,20,42,16,50,24,58,16,92,20,92,82,58,79,50,87,42,79,8,82,8,20),V(50,55,31),F(28,38,12),F(28,52,12),F(72,38,12),F(72,52,12)],[P(20,12,80,12,85,16,85,88,20,88,20,12),V(29,50,35),F(54,39,14),F(54,52,14)]],
  star:[[star(50,50,43)]],
  heart:[[P(50,24,38,10,20,12,10,26,11,43,25,61,50,88,75,61,89,43,90,26,80,12,62,10,50,24)]],
  mountain:[[P(7,84,43,15,73,84,7,84),P(54,45,69,20,94,84,73,84),P(32,36,43,45,53,36)],[P(8,83,48,10,92,83,8,83),P(31,41,41,47,48,41,55,47,65,41)]],
  rain_cloud:[[P(15,51,8,41,15,31,28,28,33,15,46,9,61,15,69,28,83,27,93,36,91,50,77,57,26,57,15,51),P(30,65,25,81),P(50,65,45,84),P(70,65,65,81)],[E(30,40,20),E(52,30,21),E(72,42,19),P(10,55,90,55),P(32,66,28,80),P(52,66,48,82),P(72,66,68,80)]]
};

function line(mask,w,h,a,b,r,erase=false){
  const steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*1.5));
  for(let i=0;i<=steps;i++){const x=a[0]+(b[0]-a[0])*i/steps,y=a[1]+(b[1]-a[1])*i/steps;
    for(let yy=Math.max(0,Math.floor(y-r));yy<=Math.min(h-1,Math.ceil(y+r));yy++)for(let xx=Math.max(0,Math.floor(x-r));xx<=Math.min(w-1,Math.ceil(x+r));xx++)
      if((xx-x)**2+(yy-y)**2<=(r+.25)**2)mask[yy*w+xx]=erase?0:1;
  }
}
function pathsRaster(paths,angle=0,stretch=1,mirror=false){
  const mask=new Uint8Array(SIDE*SIDE),cos=Math.cos(angle),sin=Math.sin(angle);
  const tr=([x,y])=>{x=(x-50)*stretch*(mirror?-1:1);y-=50;return [64+(x*cos-y*sin)*1.1,64+(x*sin+y*cos)*1.1]};
  for(const path of paths){const p=path.map(tr);for(let i=0;i<p.length;i++)line(mask,SIDE,SIDE,p[Math.max(0,i-1)],p[i],1);}
  return normalize(mask,SIDE,SIDE);
}
function normalize(raw,w,h){
  let l=w,r=-1,t=h,b=-1,count=0;
  for(let i=0;i<raw.length;i++)if(raw[i]){const x=i%w,y=Math.floor(i/w);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);count++;}
  if(!count||r-l<2||b-t<2)return null;
  const width=r-l+1,height=b-t+1,s=(N-6)/Math.max(width,height),dx=(N-width*s)/2,dy=(N-height*s)/2;
  const mask=new Uint8Array(N*N);
  for(let y=t;y<=b;y++)for(let x=l;x<=r;x++)if(raw[y*w+x]){const xx=Math.min(N-1,Math.floor(dx+(x-l)*s)),yy=Math.min(N-1,Math.floor(dy+(y-t)*s));mask[yy*N+xx]=1;}
  return describe(mask,Math.log(width/height));
}
function describe(mask,aspect){
  const d=new Float32Array(N*N),points=[];for(let i=0;i<d.length;i++){d[i]=mask[i]?0:100;if(mask[i])points.push(i);}
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x;if(x)d[i]=Math.min(d[i],d[i-1]+1);if(y){d[i]=Math.min(d[i],d[i-N]+1);if(x)d[i]=Math.min(d[i],d[i-N-1]+1.414);if(x<N-1)d[i]=Math.min(d[i],d[i-N+1]+1.414);}}
  for(let y=N-1;y>=0;y--)for(let x=N-1;x>=0;x--){const i=y*N+x;if(x<N-1)d[i]=Math.min(d[i],d[i+1]+1);if(y<N-1){d[i]=Math.min(d[i],d[i+N]+1);if(x)d[i]=Math.min(d[i],d[i+N-1]+1.414);if(x<N-1)d[i]=Math.min(d[i],d[i+N+1]+1.414);}}
  return {mask,d,points,aspect};
}
let cache;
function prototypes(){if(!cache){cache=[];for(const [label,variants] of Object.entries(shapes))for(const variant of variants)for(const [angle,stretch,mirror] of [[0,1,false],[.12,1,false],[-.12,1,false],[0,.8,false],[0,1.22,true]]){const desc=pathsRaster(variant,angle,stretch,mirror);if(desc)cache.push({label,desc});}}return cache;}
function distance(a,b){let ab=0,ba=0;for(const i of a.points)ab+=b.d[i];for(const i of b.points)ba+=a.d[i];return .5*(ab/a.points.length+ba/b.points.length)+.7*Math.abs(a.aspect-b.aspect)+.55*Math.abs(Math.log(a.points.length/b.points.length));}
function classify(desc){
  if(!desc)return {label:'',confidence:'low',reason:'I need a few more strokes before I can suggest an object.',alternatives:[],safeForLesson:true,engine:'geometric matcher'};
  const scores=new Map();for(const {label,desc:b} of prototypes()){const score=distance(desc,b);scores.set(label,Math.min(scores.get(label)??Infinity,score));}
  const sorted=[...scores].sort((a,b)=>a[1]-b[1]);const [best,score]=sorted[0],gap=sorted[1][1]-score;
  const isMatch=score<2.9,confidence=isMatch&&score<1.6&&gap>.22?'medium':'low';
  const nice=s=>s.replaceAll('_',' ');
  return {label:isMatch?nice(best):'',confidence,reason:isMatch?'This is a fast shape-based suggestion, not a certainty. Pick the closest match or type your own object.':'I do not have a close match in my starter collection. Choose a suggestion or type what you drew.',alternatives:sorted.slice(isMatch?1:0,isMatch?4:3).map(([label])=>nice(label)),safeForLesson:true,engine:'geometric matcher',score:Number(score.toFixed(2))};
}
export const supportedSketches=Object.keys(shapes).map(s=>s.replaceAll('_',' '));
function fromStrokes(strokes,width,height){
  const s=SIDE/Math.max(1,width,height),w=Math.max(8,Math.round(width*s)),h=Math.max(8,Math.round(height*s)),mask=new Uint8Array(w*h);
  for(const stroke of strokes){if(!stroke?.points?.length)continue;const p=stroke.points.map(([x,y])=>[x*(w-1),y*(h-1)]);const erase=stroke.tool==='eraser';
    for(let i=0;i<p.length;i++)line(mask,w,h,p[Math.max(0,i-1)],p[i],erase?Math.max(2,12*s):Math.max(.7,2*s),erase);
  }return normalize(mask,w,h);
}
export function recognizeStrokes(strokes,width,height){return classify(fromStrokes(strokes,width,height));}
// Dedicated neural model input: normalized black-on-white 28 x 28 raster.
export function quickDrawPixels(strokes,width,height){const desc=fromStrokes(strokes,width,height);if(!desc)return [];const values=[];for(let y=0;y<28;y++)for(let x=0;x<28;x++){const xx=Math.min(31,Math.floor((x+.5)*32/28)),yy=Math.min(31,Math.floor((y+.5)*32/28));values.push(desc.mask[yy*32+xx]?0:1);}return values;}
// Preserve continuous curves and gray antialiasing like the model's training
// bitmaps. Google Quick Draw .npy files use bright ink on a dark background.
export function neuralSketchPixels(strokes,width,height,{inkWidth=1.6,target=23}={}){
  const points=strokes.filter(s=>s.tool!=='eraser').flatMap(s=>s.points);
  if(!points.length)return [];
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
  for(const [x,y] of points){l=Math.min(l,x*width);r=Math.max(r,x*width);t=Math.min(t,y*height);b=Math.max(b,y*height);}
  if(Math.max(r-l,b-t)<2)return [];
  const SS=4,N=28*SS,s=target*SS/Math.max(r-l,b-t),dx=(N-(r-l)*s)/2,dy=(N-(b-t)*s)/2;
  const raster=new Uint8Array(N*N);
  for(const stroke of strokes){
    if(!stroke.points?.length)continue;
    const erase=stroke.tool==='eraser',p=stroke.points.map(([x,y])=>[dx+(x*width-l)*s,dy+(y*height-t)*s]);
    for(let i=0;i<p.length;i++)line(raster,N,N,p[Math.max(0,i-1)],p[i],erase?Math.max(inkWidth*SS,12*s):inkWidth*SS/2,erase);
  }
  const result=[];
  for(let y=0;y<28;y++)for(let x=0;x<28;x++){let v=0;for(let j=0;j<SS;j++)for(let i=0;i<SS;i++)v+=raster[(y*SS+j)*N+x*SS+i];result.push(v/(SS*SS));}
  return result.some(x=>x>0)?result:[];
}
export function recognizeRaster(raw,width,height){return classify(normalize(raw,width,height));}
export function sampleStrokes(label){const paths=shapes[label.replaceAll(' ','_')]||shapes[label];return paths?.[0]?.map(path=>({tool:'pen',color:'#172b27',points:path.map(([x,y])=>[(x+10)/120,(y+10)/120])}))||[];}
