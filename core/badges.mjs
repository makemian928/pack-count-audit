// Locate broad, dark, text-bearing rectangles from pixels without a label template.
// The detector returns coordinates in the original image. It never rewrites the asset.
export function badges({width:w,height:h,data}){
  if(w<100||h<50||w*h>12000000||data.length!==4*w*h)return [];
  const runs=[], results=[];
  const dark=(x,y)=>{
    const i=4*(y*w+x);
    return data[i+3]>160 && (2*data[i]+5*data[i+1]+data[i+2])<8*102;
  };
  const stride=Math.max(1,Math.floor(w/500));
  for(let y=0;y<h;y+=stride){
    let left=-1;
    for(let x=0;x<=w+stride;x+=stride){
      if(x<w&&dark(x,y)){
        if(left<0)left=x;
      }else if(left>=0){
        if(x-left>w*.24&&x-left<w*.975)runs.push({left,right:Math.min(w,x),y});
        left=-1;
      }
    }
  }
  for(let i=0;i<runs.length;i++){
    const a=runs[i];
    if(results.some(r=>a.y>=r.top-3*stride&&a.y<=r.top+r.height+3*stride&&a.left>=r.left-4*stride&&a.right<=r.left+r.width+4*stride))continue;
    let end=null;
    for(let j=i+1;j<runs.length;j++){
      const b=runs[j];
      if(b.y-a.y>h*.33)break;
      if(Math.abs(b.left-a.left)+Math.abs(b.right-a.right)<.04*w)end=b;
    }
    if(!end)continue;
    const width=a.right-a.left,height=end.y-a.y+1;
    if(height<16||width/height<1.9||width/height>13)continue;
    let ink=0,total=0;
    for(let y=a.y;y<=end.y;y+=stride)for(let x=a.left;x<a.right;x+=stride){
      if(dark(x,y))ink++;
      total++;
    }
    if(ink/total<.54||ink/total>.975)continue;
    results.push({left:a.left+2,top:a.y+1,width:width-4,height:height-2});
    if(results.length===3)break;
  }
  return results;
}
