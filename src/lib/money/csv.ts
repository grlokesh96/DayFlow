import { isValidDateKey } from "../task-utils";
import { parseAmountToMinor, newMoneyId } from "./config";
import type { MoneyTransaction, TransactionKind } from "../../types/money";

export function transactionsToCsv(txns:MoneyTransaction[]):string{
  const head=["id","kind","title","amount","currency","category","date","payment_method","source","merchant","description","notes","tags"];
  const esc=(v:string)=>/["\n,]/.test(v)?`"${v.replace(/"/g,'""')}"`:v;
  const rows=txns.map(t=>[t.id,t.kind,t.title,(t.amountMinor/100).toFixed(2),t.currency,t.category,t.date,t.paymentMethod,t.source,t.merchant,t.description,t.notes,t.tags.join(";")].map(x=>esc(String(x))).join(","));
  return [head.join(","),...rows].join("\n");
}
export function downloadText(content:string,filename:string,mime="text/csv"){
  const blob=new Blob([content],{type:mime});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);
}
function splitCsvLine(line:string):string[]{
  const out:string[]=[];let cur="";let quoted=false;
  for(let i=0;i<line.length;i++){const ch=line[i];
    if(quoted){ if(ch==='"'){ if(line[i+1]==='"'){cur+='"';i++;} else quoted=false; } else cur+=ch; }
    else if(ch==='"')quoted=true;
    else if(ch===","){out.push(cur.trim());cur="";}
    else cur+=ch;
  }
  out.push(cur.trim());return out;
}
export interface CsvCandidate{row:number;title:string;kind:TransactionKind;amountMinor:number;currency:string;category:string;date:string;paymentMethod:string;merchant:string;source:string;duplicate:boolean;valid:boolean;error:string;}
function pick(headers:string[],row:string[],names:string[]):string{
  for(const n of names){const idx=headers.findIndex(h=>h===n);if(idx>=0)return row[idx]??"";}
  return "";
}
export function parseTransactionsCsv(text:string,existing:MoneyTransaction[],defaultCurrency:string,expenseCategoryIds:Set<string>):CsvCandidate[]{
  const lines=text.replace(/\r\n/g,"\n").split("\n").filter(l=>l.trim().length>0);
  if(lines.length<2)return[];
  const headers=splitCsvLine(lines[0]).map(h=>h.toLowerCase().replace(/[^a-z_]/g,""));
  const hasHeader=headers.some(h=>["title","amount","date","kind"].includes(h));
  const body=hasHeader?lines.slice(1):lines;
  const hdrs=hasHeader?headers:["kind","title","amount","date","currency","category"];
  const out:CsvCandidate[]=[];
  body.forEach((line,idx)=>{
    const row=splitCsvLine(line);
    const title=pick(hdrs,row,["title","name","description","merchant"])||pick(hdrs,row,["source"]);
    const kindRaw=(pick(hdrs,row,["kind","type"])||"expense").toLowerCase();
    const kind:TransactionKind=(["income","expense","refund","transfer"].includes(kindRaw)?kindRaw:"expense") as TransactionKind;
    const amtRaw=pick(hdrs,row,["amount","value","amount_minor","total"]);
    const amountMinor=amtRaw.startsWith('"')?null:parseAmountToMinor(amtRaw.replace(/"/g,""));
    let date=pick(hdrs,row,["date","transaction_date"]);
    if(/^\d{4}-\d{2}-\d{2}/.test(date))date=date.slice(0,10);
    else if(/^\d{2}\/\d{2}\/\d{4}$/.test(date)){const[p1,p2,y]=date.split("/"); date=`${y}-${p2}-${p1}`;} // dd/mm/yyyy assumed when ambiguous
    const currency=(pick(hdrs,row,["currency"])||defaultCurrency).toUpperCase();
    let category=pick(hdrs,row,["category"]).toLowerCase().replace(/\s+/g,"-");
    if(kind==="income"&&!category)category="other-income";
    if(kind==="expense"&&!expenseCategoryIds.has(category))category="other-expense";
    const duplicate=existing.some(t=>t.title.toLowerCase()===title.toLowerCase()&&t.amountMinor===amountMinor&&t.date===date&&t.currency===currency);
    const valid=Boolean(title&&amountMinor&&isValidDateKey(date));
    out.push({row:idx+(hasHeader?2:1),title:title||"(missing title)",kind,amountMinor:amountMinor??0,currency:/^[A-Z]{3}$/.test(currency)?currency:defaultCurrency,category:category||(kind==="income"?"other-income":"other-expense"),date,paymentMethod:pick(hdrs,row,["payment_method","paymentmethod","method"]),merchant:pick(hdrs,row,["merchant","recipient"]),source:pick(hdrs,row,["source"]),duplicate,valid,error:valid?"":(!title?"Missing title":!amountMinor?"Invalid amount":"Invalid date")});
  });
  return out;
}
export function candidatesToTransactions(cands:CsvCandidate[],selected:Set<number>):MoneyTransaction[]{
  const stamp=new Date().toISOString();
  return cands.filter(c=>c.valid&&selected.has(c.row)).map(c=>({id:newMoneyId("txn"),kind:c.kind,title:c.title,amountMinor:c.amountMinor,currency:c.currency,category:c.category,date:c.date,paymentMethod:c.paymentMethod,source:c.source,merchant:c.merchant,description:"Imported from CSV",notes:"",tags:["imported-csv"],recurringId:null,occurrenceDate:null,savingsGoalId:null,goalId:null,debtId:null,createdAt:stamp,updatedAt:stamp}));
}
