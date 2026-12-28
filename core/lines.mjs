// Group TSV words into their original lines. Keep confidence and the bounding rectangle.
export function linesOf(tsv){
  const byLine=new Map();
  for(const row of tsv.split(/\r?\n/)){
    const cols=row.split("\t");
    if(cols[0]!=="5" || cols.length<12) continue;
    const key=cols.slice(1,5).join(":");
    const [x,y,w,h,confidence]=cols.slice(6,11).map(Number);
    const text=cols.slice(11).join(" ").trim();
    if(!text||![x,y,w,h,confidence].every(Number.isFinite))continue;
    if(!byLine.has(key))byLine.set(key,[]);
    byLine.get(key).push({text,x,y,w,h,confidence:Math.round(confidence)});
  }
  return [...byLine.values()].map(words=>{
    const x=Math.min(...words.map(w=>w.x)),y=Math.min(...words.map(w=>w.y));
    const right=Math.max(...words.map(w=>w.x+w.w)),bottom=Math.max(...words.map(w=>w.y+w.h));
    return {text:words.map(w=>w.text).join(" "),confidence:Math.min(...words.map(w=>w.confidence)),box:[x,y,right-x,bottom-y]};
  });
}
