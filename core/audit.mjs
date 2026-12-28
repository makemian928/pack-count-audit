// Pack-count arithmetic uses only an operator's independent offer facts and label evidence.
// Suggestions are review aids. This module has no marketplace access.
const integer=value=>{
  const s=String(value??"").trim();
  if(!/^[1-9]\d{0,6}$/.test(s))return null;
  const n=Number(s);
  return Number.isSafeInteger(n)&&n<=1000000?n:null;
};
const result=(status,reason,expected=null)=>({status,reason,expected});
export function audit(offer,evidence) {
  if(!offer || !["retailer","manufacturer"].includes(offer.grouping))
    return result("review",offer?.grouping==="mixed"?"mixed":"unknown_group");
  const pieces=integer(offer.offer_units);
  if(!pieces)return result("review","invalid_total");
  if(!evidence || evidence.state!=="read" || typeof evidence.count!=="number" || !integer(evidence.count))
    return result("review",evidence?.reason||"missing_label");
  const count=evidence.count;
  if(pieces%count!==0)return result("review","uneven");
  const packages=pieces/count;
  const current=String(offer.multipack??"").trim();
  if(offer.grouping==="manufacturer"){
    if(packages!==1)return result("review","manufacturer_total");
    return current===""?result("match","single_blank",""):result("change","omit_field","");
  }
  if(packages<2)return result("review","one_package");
  if(!current)return result("change","missing_field",packages);
  if(!integer(current))return result("review","invalid_field");
  return integer(current)===packages?result("match","agrees",packages):result("change","wrong_count",packages);
}
export const reasons=Object.freeze({
  mixed:"Different products need a separate bundle review.",
  unknown_group:"Confirm who combined the items and whether they are identical.",
  invalid_total:"Supply a positive whole number of pieces in one offer.",
  missing_label:"No readable count on the supplied package.",
  weak:"The readers did not confirm a quantity clearly enough.",
  conflict:"The label contains competing quantities.",
  compound:"Check the nested, promotional or mixed quantity by hand.",
  uneven:"The total is not divisible by the number of pieces in one package.",
  manufacturer_total:"The total differs from the single manufacturer package.",
  single_blank:"A single manufacturer package has no retailer multipack value.",
  omit_field:"Omit the multipack field when selling one original manufacturer package.",
  one_package:"Only one package fits the total. Check the grouping.",
  missing_field:"The grouping contains multiple identical packages. Supply the package count.",
  invalid_field:"The current field is not a valid positive integer.",
  agrees:"The declared retailer pack count matches the evidence.",
  wrong_count:"Use the number of identical packages combined by the retailer.",
  bad_file:"That image could not be read. Use a clear PNG or JPEG.",
  no_file:"Attach a package image for this row."
});
