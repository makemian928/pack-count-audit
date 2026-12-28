import {badges} from "./badges.mjs";
import {linesOf} from "./lines.mjs";
export async function readLabel(worker,image,pixels) {
  const lines=[];
  async function run(mode,threshold,rectangle){
    await worker.setParameters({tessedit_pageseg_mode:mode,user_defined_dpi:"150",thresholding_method:threshold});
    const options=rectangle?{rectangle}:{};
    const result=await worker.recognize(image,options,{text:true,tsv:true});
    const name=(rectangle?"badge":"page")+"-"+mode+"-"+threshold;
    lines.push(...linesOf(result.data.tsv).map(line=>({...line,mode:name})));
  }
  await run("11","0");
  await run("11","2");
  await run("3","2");
  for(const rec of badges(pixels)){
    await run("7","0",rec);
    await run("7","2",rec);
  }
  return lines;
}
