import {audit} from "./audit.mjs";
const header=["sku","grouping","offer_units","multipack"];
const flags=/^[\s\u0000-\u001f\u200b\ufeff]*[=+\-@\uff1d\uff0b\uff0d\uff20]/u;
const cell=value=>{
  const raw=String(value??"");
  const escaped=(flags.test(raw)?"'":"")+raw.replaceAll('"','""');
  return '"'+escaped+'"';
};
const encode=table=>table.map(row=>row.map(cell).join(",")).join("\r\n")+"\r\n";
export const exampleCSV=()=>encode([header,["INK-04","retailer",12,"12"],["ART-08","manufacturer",8,""],["MIX-20","mixed",20,""]]);
export function reportCSV(items){
  const report=[...header,"label_count","visible_words","decision","proposed_multipack","reason"];
  return encode([report,...items.map(row=>{
    const d=audit(row,row.evidence);
    const action=d.status==="change"&&d.expected===""?"omit":d.status;
    return [...header.map(k=>row[k]),row.evidence?.count,row.evidence?.quote,action,d.expected,d.reason];
  })]);
}
export function readCSV(text){
  if(typeof text!=="string"||text.length>262144)throw Error("Use a UTF-8 CSV under 256 KB.");
  const src=text.replace(/^\ufeff/,"").replace(/\r\n?/g,"\n");
  const table=[];
  let row=[],v="",mode="start";
  for(let i=0;i<=src.length;i++){
    const c=src[i]??"\n";
    if(mode==="quoted"){
      if(c==='"'){
        if(src[i+1]==='"'){v+='"';i++;}
        else mode="end";
      }else v+=c;
    }else if(c===","||c==="\n"){
      row.push(v);v="";mode="start";
      if(row.length>4)throw Error("Expected four columns. Use the template.");
      if(c==="\n"){
        if(row.length!==1||row[0]!=="")table.push(row);
        row=[];
      }
    }else if(c==='"'&&mode==="start")mode="quoted";
    else if(mode==="end"||c==='"')throw Error("Check the CSV quotes.");
    else{v+=c;mode="text";}
  }
  if(mode==="quoted")throw Error("The last CSV quote is missing.");
  if(!table.length||table[0].length!==4||!header.every((k,i)=>table[0][i].trim()===k))
    throw Error("Use the exact header from the template, in order.");
  if(table.length<2||table.length>201)throw Error("Import 1–200 offers at a time.");
  const seen=new Set();
  return table.slice(1).map((fields,i)=>{
    const [sku,grouping,offer_units,multipack]=fields.map(s=>s.trim());
    if(fields.length!==4||fields.some(f=>f.length>110||/[\u0000-\u001f\u007f]/u.test(f))||!sku)
      throw Error("Check the four fields in record "+(i+1)+".");
    if(seen.has(sku))throw Error("Duplicate SKU in record "+(i+1)+".");
    seen.add(sku);
    if(!["retailer","manufacturer","mixed","unknown"].includes(grouping))throw Error("Unknown grouping in record "+(i+1)+".");
    return {sku,grouping,offer_units,multipack,evidence:{state:"review",reason:"no_file",count:null}};
  });
}
