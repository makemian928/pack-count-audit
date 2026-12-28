// A number on its own could be a model, unit size or price. Require an explicit count.
const label = /(?:\bPACK\s*OF\s*([0-9]{1,6})(?![\d.,A-Z])|(?<![\dA-Z.,+\-/])([0-9]{1,6})\s*[-–]?\s*(?:PACKS?|COUNT|CT|PCS?|PIECES?|UNITS?|PENS?|PENCILS?|ERASERS?|MARKERS?|SHEETS?|ROLLS?|BAGS?|BARS?|BOTTLES?|CANS?|BOXES?)\b)/giu;
const complex = /[0-9]\s*[x×✕*+]\s*[0-9]|[0-9]\s*(?:PACKS?|BOXES?|BAGS?)\s+OF\s+\d|\b(?:BONUS|EXTRA|FREE|MIXED|ASSORTED|VARIETY|TWIN|REFILLS?|BUNDLE)\b/i;
const blocked=reason=>({state:"review",reason,count:null});
const clean=text=>String(text).normalize("NFKC").replace(/[_|]/g," ").replace(/\s+/g," ").trim();
export function extract(lines) {
  if(!Array.isArray(lines) || lines.length===0)return blocked("missing_label");
  const values=new Map();
  for(const row of lines){
    if(typeof row?.text!=="string")continue;
    const text=clean(row.text);
    if(complex.test(text))return blocked("compound");
    for(const match of text.matchAll(label)){
      const count=Number(match[1]||match[2]);
      if(!count)return blocked("weak");
      if(!values.has(count))values.set(count,[]);
      if(typeof row.confidence!=="number" || row.confidence<80 || row.confidence>100 || !Number.isFinite(row.confidence))continue;
      values.get(count).push({...row,quote:match[0]});
    }
  }
  if(values.size===0)return blocked("missing_label");
  if(values.size>1)return blocked("conflict");
  const [[count,hits]]=values;
  const modes=new Set(hits.map(h=>h.mode).filter(Boolean));
  if(modes.size<2)return blocked("weak");
  const best=hits.sort((a,b)=>b.confidence-a.confidence)[0];
  return {state:"read",count,quote:best.quote,box:best.box,confidence:best.confidence,passes:modes.size};
}
