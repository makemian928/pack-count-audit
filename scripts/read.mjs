import fs from "node:fs/promises";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { createWorker, OEM } from "tesseract.js";
import { PNG } from "pngjs";
import { readLabel } from "../core/read.mjs";
const split=process.argv[2];
if (!["dev","holdout"].includes(split)) throw Error("Use dev or holdout");
const root = new URL("../bench/"+split+"/", import.meta.url);
const files=(await fs.readdir(new URL("images/",root))).filter(n=>/^[a-f0-9]{12}\.png$/.test(n)).sort();
if(files.length!==64) throw Error("Missing images");
const langPath=fileURLToPath(new URL("../node_modules/@tesseract.js-data/eng/4.0.0_best_int",import.meta.url));
const ocr=await createWorker("eng",OEM.LSTM_ONLY,{langPath,cacheMethod:"none",gzip:true});
const start=performance.now(), rows=[];
try {
  for(const filename of files){
    const data=await fs.readFile(new URL("images/"+filename,root));
    const hash=crypto.createHash("sha256").update(data).digest("hex");
    const lines=await readLabel(ocr,data,PNG.sync.read(data));
    rows.push({image_id:filename.slice(0,12),sha256:hash,lines});
  }
} finally {
  await ocr.terminate();
}
const encoded=rows.map(r=>JSON.stringify(r)+"\n").join("");
await fs.writeFile(new URL("readings.jsonl",root),encoded);
console.log(split, rows.length, Math.round(performance.now()-start), "ms",crypto.createHash("sha256").update(encoded).digest("hex"));
