import { formatMoney } from "../money/config";
import { compareValues } from "./ranges";
export interface ReportMetric{module:string;metric:string;value:number|null;unit:string;previous:number|null;}
export function metricsToCsv(metrics:ReportMetric[],periodLabel:string,start:string,end:string):string{
  const esc=(v:string)=>/["\n,]/.test(v)?`"${v.replace(/"/g,'""')}"`:v;
  const head=["period","start","end","module","metric","value","unit","previous","change"];
  const rows=metrics.map(m=>{
    const c=compareValues(m.value,m.previous);
    const change=c.direction==="na"?"no baseline":c.percent!==null?`${c.percent}%`:(c.delta!==null?`${c.delta}`:"");
    return [periodLabel,start,end,m.module,m.metric,m.value??"",m.unit,m.previous??"",change].map(x=>esc(String(x))).join(",");
  });
  return [head.join(","),...rows].join("\n");
}
export function formatMetricValue(m:ReportMetric):string{
  if(m.value===null)return "—";
  if(m.unit&&m.unit.length===3&&/^[A-Z]{3}$/.test(m.unit))return formatMoney(Math.round(m.value),m.unit);
  return `${m.value}`;
}
export function downloadText(content:string,filename:string,mime="text/csv"){
  const blob=new Blob([content],{type:mime});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);
}
