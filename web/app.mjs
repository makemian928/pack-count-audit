import {audit,reasons} from "/core/audit.mjs";
import {extract} from "/core/extract.mjs";
import {readLabel} from "/core/read.mjs";
import {exampleCSV,readCSV,reportCSV} from "/core/csv.mjs";
const $=id=>document.getElementById(id);
const listen=(id,cb)=>$(id).addEventListener("click",cb);
const write=(id,text)=>{$(id).textContent=text;};
const fields=["grouping","offer_units","multipack"];
const filters=[...document.querySelectorAll("[data-filter]")];
const names={review:"Review",match:"Match",change:"Change"};
let rows=[],samples=[],selected=null,filter="all",dirty=false,busy=false,isDemo=true,worker;
function message(text=""){
  write("note",text);
  $("note").hidden=!text;
}
function node(tag,cls,text){
  const e=document.createElement(tag);
  if(cls)e.className=cls;
  if(text!==undefined)e.textContent=text;
  return e;
}
function badge(status){return node("span","pill "+status,names[status]);}
function setBusy(value){
  busy=value;
  for(const id of ["attach","again","import","restore","export","choose","use-text"])$(id).disabled=busy;
}
function showDecision(){
  const row=selected;
  if(!row)return;
  const {status,reason,expected}=audit(row,row.evidence);
  $("state").replaceChildren(badge(status));
  $("decision").className=status;
  write("tag",{review:"Human review",match:"Consistent",change:"Suggested edit"}[status]);
  const original=row.multipack.trim();
  const omit=expected==="";
  let verdict=status==="review"?"Check this offer":status==="match"?
    (omit?"Keep multipack blank":"Keep multipack at "+expected):
    omit?"Remove the multipack field":original?"Change multipack from "+original+" to "+expected:"Set multipack to "+expected;
  write("verdict",verdict);
  write("explain",reasons[reason]||"Review the evidence before editing this offer.");
  let math="";
  if(row.evidence.count && status!=="review"){
    const packs=Number(row.offer_units)/row.evidence.count;
    math=Number(row.offer_units)+" pieces ÷ "+row.evidence.count+" per pack = "+packs+(packs===1?" pack":" packs");
  }
  write("math",math);
}
function renderQueue(){
  const box=$("queue");
  const marked=rows.map(r=>[r,audit(r,r.evidence).status]);
  const visible=marked.filter(([,s])=>filter==="all"||s===filter);
  for(const el of filters){
    const f=el.dataset.filter;
    el.setAttribute("aria-pressed",String(f===filter));
    el.querySelector("b").textContent=f==="all"?rows.length:marked.filter(([,s])=>s===f).length;
  }
  const fragment=document.createDocumentFragment();
  for(const [row,status] of visible){
    const item=node("button","item");
    item.setAttribute("aria-current",String(row===selected));
    const product=node("span","product");
    const thumb=node("span","thumb");
    if(row.src){
      const im=node("img");
      im.alt="";im.src=row.src;im.loading="lazy";
      thumb.append(im);
    }else thumb.textContent="+";
    const title=node("span");
    title.append(node("strong","",row.name||row.sku),node("small","",row.name?row.sku:row.grouping));
    product.append(thumb,title);
    item.append(product,node("span","pieces",row.offer_units||"–"),badge(status));
    item.onclick=()=>{
      selected=row;
      showLabel();
      for(const b of box.children)b.setAttribute("aria-current",String(item===b));
    };
    fragment.append(item);
  }
  if(!visible.length)fragment.append(node("p","", "No offers in this view."));
  const y=box.scrollTop;
  box.replaceChildren(fragment);
  box.scrollTop=y;
  write("tally",visible.length+" of "+rows.length+" offers"+(dirty?" · Edited":""));
}
function showLabel(){
  const row=selected;
  $("detail").hidden=!row;
  if(!row)return;
  write("sku",row.name?row.sku:"Imported offer");
  write("name",row.name||row.sku);
  const image=$("label");
  image.hidden=!row.src;
  if(row.src)image.src=row.src;
  else image.removeAttribute("src");
  $("empty").hidden=!!row.src;
  const e=row.evidence;
  write("quote",e?.quote?"Read “"+e.quote+"” · "+e.passes+" modes":row.src?"No reliable single count":"PNG or JPEG · Up to 5 MB");
  write("attach",row.src?"Replace image":"Add image");
  $("again").hidden=!row.src;
  for(const k of fields)$(k).value=row[k];
  showDecision();
}
for(const k of fields)$(k).addEventListener("input",()=>{
  if(!selected)return;
  selected[k]=$(k).value;
  dirty=true;
  showDecision();
  renderQueue();
});
for(const b of filters)b.onclick=()=>{
  filter=b.dataset.filter;
  const matches=rows.filter(r=>filter==="all"||audit(r,r.evidence).status===filter);
  if(!matches.includes(selected))selected=matches[0]||null;
  showLabel();renderQueue();$("queue").scrollTop=0;
};
function release(row){if(row.src?.startsWith("blob:"))URL.revokeObjectURL(row.src);}
function replaceQueue(items,demo){
  for(const row of rows)release(row);
  filter="all";rows=items;selected=rows[0];dirty=!demo;isDemo=demo;
  write("source",demo?"Sample catalog":"Imported catalog");
  write("hint",demo?"Synthetic samples · Saved OCR until replaced":"Local session · Verify suggestions before use");
  showLabel();renderQueue();$("queue").scrollTop=0;message();
}
async function confirmReplacement(){
  if(!dirty)return true;
  const dlg=$("replace");
  dlg.returnValue="cancel";
  return new Promise(resolve=>{
    dlg.addEventListener("close",()=>resolve(dlg.returnValue==="ok"),{once:true});
    dlg.showModal();
  });
}
function download(name,contents){
  const url=URL.createObjectURL(new Blob(["\ufeff",contents],{type:"text/csv;charset=utf-8"}));
  const a=node("a");a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
listen("how",()=>$("guide").showModal());
listen("example",()=>download("offer-template.csv",exampleCSV()));
listen("import",()=>{
  $("problem").hidden=true;
  $("pastecsv").value="";
  $("importer").showModal();
});
listen("choose",()=>$("csv").click());
listen("load-example",()=>{$("pastecsv").value=exampleCSV();$("problem").hidden=true;});
listen("stop-import",()=>$("importer").close());
$("importer").addEventListener("close",()=>{$("pastecsv").value="";});
async function acceptText(value){
  const data=readCSV(value);
  if(!await confirmReplacement())return;
  $("importer").close();
  replaceQueue(data,false);
}
function problem(e){
  write("problem",e instanceof TypeError?"Use UTF-8 text for your CSV.":e.message);
  $("problem").hidden=false;
}
listen("use-text",async()=>{
  if(busy)return;
  try{await acceptText($("pastecsv").value);}
  catch(e){problem(e);}
});
listen("export",()=>download(isDemo?"sample-review.csv":"catalog-review.csv",reportCSV(rows)));
listen("restore",async()=>{if(await confirmReplacement())replaceQueue(structuredClone(samples),true);});
$("csv").onchange=async event=>{
  const file=event.target.files[0];event.target.value="";
  if(!file||busy)return;
  try{
    if(file.size>262144)throw Error("Import a CSV of 256 KB or less.");
    setBusy(true);
    const text=new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer());
    if($("importer").open)await acceptText(text);
  }catch(e){problem(e);}
  finally{setBusy(false);}
};
async function readFile(file){
  if(!["image/png","image/jpeg"].includes(file.type)||file.size>5242880)throw Error("Use a PNG or JPEG of 5 MB or less.");
  const bitmap=await createImageBitmap(file);
  const {width,height}=bitmap;
  const canvas=document.createElement("canvas");
  try{
    if(width<100||height<50||width>6500||height>6500||width*height>12000000)
      throw Error("Use an image at least 100 × 50, up to 12 megapixels and 6,500 pixels per side.");
    canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    ctx.fillStyle="white";ctx.fillRect(0,0,width,height);
    ctx.drawImage(bitmap,0,0);
    const pixels=ctx.getImageData(0,0,width,height);
    if(!worker){
      worker=await window.Tesseract.createWorker("eng",1,{
        workerPath:location.origin+"/vendor/worker.min.js",corePath:location.origin+"/vendor",
        langPath:location.origin+"/vendor",cacheMethod:"none",workerBlobURL:false,gzip:true
      });
    }
    const lines=await readLabel(worker,canvas,pixels);
    return extract(lines);
  }finally{bitmap.close();canvas.width=0;}
}
listen("attach",()=>$("file").click());
$("file").onchange=async event=>{
  const file=event.target.files[0];event.target.value="";
  if(!file||!selected||busy)return;
  await runOCR(selected,file);
};
listen("again",async()=>{
  if(!selected?.src||busy)return;
  await runOCR(selected);
});
async function runOCR(target,file=null){
  setBusy(true);
  message("Reading "+target.sku+" on this device…");
  let timer;
  try{
    const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("Reading timed out. Use a smaller clear image.")),45000);});
    const input=file??await fetch(target.src).then(res=>res.blob());
    const evidence=await Promise.race([readFile(input),timeout]);
    if(file){
      const src=URL.createObjectURL(file);
      release(target);
      target.src=src;
    }
    target.evidence=evidence;
    dirty=true;
    if(target===selected)showLabel();
    renderQueue();
    message("Image read for "+target.sku+". Verify the label before using a suggestion.");
  }catch(e){
    if(worker){worker.terminate().catch(()=>{});worker=null;}
    const issue=/^(Use a|Reading timed out)/.test(e.message)?e.message:reasons.bad_file;
    message(issue+" The previous evidence was kept.");
  }finally{clearTimeout(timer);setBusy(false);}
}
try{
  setBusy(true);
  const response=await fetch("/examples.json");
  if(!response.ok)throw Error();
  samples=await response.json();
  replaceQueue(structuredClone(samples),true);
}catch{message("Examples unavailable. Start the local server from the project folder and reload.");}
finally{setBusy(false);}
