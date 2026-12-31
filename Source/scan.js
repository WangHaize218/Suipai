// The 16 x 10 checked payload is surrounded by a one-cell white gap
// and a one-cell black frame. Detect the outer contour anywhere in the frame.
const Scan07=(()=>{
 function project([a,b,c,d]){
  const i=b[0]-c[0],j=d[0]-c[0],k=a[0]-b[0]+c[0]-d[0];
  const l=b[1]-c[1],m=d[1]-c[1],n=a[1]-b[1]+c[1]-d[1];
  const det=i*m-j*l;
  if(Math.abs(det)<100)return null;
  const g=(k*m-j*n)/det,h=(i*n-k*l)/det;
  return (u,v)=>{
   const s=1+u*g+v*h;
   return [0,1].map(t=>(a[t]+(b[t]*(1+g)-a[t])*u+(d[t]*(1+h)-a[t])*v)/s)
  }
 }
 function contours(gray,w,h,level){
  const mark=new Uint8Array(w*h),q=new Int32Array(w*h),result=[];
  for(let i=0;i<gray.length;i++)mark[i]=gray[i]<level?1:0;
  for(let start=0;start<mark.length;start++){
   if(!mark[start])continue;
   let head=0,tail=1,min=1e9,max=-1e9,lo=1e9,hi=-1e9,a,b,c,d;
   q[0]=start;mark[start]=0;
   while(head<tail){
    const p=q[head++],x=p%w,y=(p/w)|0,t=x+y,u=x-y;
    if(t<min){min=t;a=[x,y]}if(t>max){max=t;c=[x,y]}
    if(u<lo){lo=u;d=[x,y]}if(u>hi){hi=u;b=[x,y]}
    if(x&&mark[p-1]){mark[p-1]=0;q[tail++]=p-1}
    if(x+1<w&&mark[p+1]){mark[p+1]=0;q[tail++]=p+1}
    if(mark[p-w]){mark[p-w]=0;q[tail++]=p-w}
    if(mark[p+w]){mark[p+w]=0;q[tail++]=p+w}
   }
   if(tail<350)continue;
   const dist=(x,y)=>Math.hypot(x[0]-y[0],x[1]-y[1]);
   const top=dist(a,b),left=dist(a,d),bottom=dist(c,d),right=dist(b,c);
   const width=(top+bottom)/2,height=(left+right)/2;
   if(Math.max(width,height)<78||Math.min(width,height)<48||
      Math.abs(top-bottom)>width*.45||Math.abs(left-right)>height*.45||
      Math.max(width,height)>Math.min(width,height)*2.1||tail<width*height*.07||tail>width*height*.54)continue;
   result.push({area:width*height,pts:width>=height?[a,b,c,d]:[b,c,d,a]})
  }
  return result.sort((x,y)=>y.area-x.area).slice(0,5)
 }
 async function read(gray,w,h){
  let lo=255,hi=0;
  for(let i=0;i<gray.length;i+=3){lo=Math.min(lo,gray[i]);hi=Math.max(hi,gray[i])}
  if(hi-lo<50)return {hint:'请对准电脑上的黑框配对图'};
  let found=false;
  for(const rate of [.48,.67,.31]){
   for(const {pts} of contours(gray,w,h,lo+(hi-lo)*rate)){
    const map=project(pts);if(!map)continue;
    function pixel(u,v){
     const [x,y]=map(u/20,v/14);
     return gray[Math.round(y)*w+Math.round(x)]??128
    }
    let light=0,dark=0;
    for(let i=2.5;i<18;i++){
     light+=pixel(i,1.5)+pixel(i,12.5);dark+=pixel(i,.5)+pixel(i,13.5)
    }
    light/=32;dark/=32;
    if(light-dark<45)continue;
    found=true;
    const pixels=[];
    for(let j=0;j<10;j++)for(let i=0;i<16;i++){
     const x=i+2.5,y=j+2.5;
     const v=(2*pixel(x,y)+pixel(x-.16,y)+pixel(x+.16,y)+pixel(x,y-.16)+pixel(x,y+.16))/6;
     pixels.push(Math.max(0,Math.min(255,255*(v-dark)/(light-dark))))
    }
    for(const orientation of [0,1,2,3]){
     const ordered=pixels.map((_,i)=>pixels[((orientation&2)?9-(i>>4):i>>4)*16+((orientation&1)?15-i%16:i%16)]);
     const key=await decodeGrid(ordered);
     if(key)return {key}
    }
   }
  }
  return {hint:found?'已找到黑框，请稳住手机或稍微靠近':'让整个黑框进入画面，无需贴着边线'}
 }
 return {read}
})();
