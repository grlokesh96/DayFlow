import { BOOK_STATUSES, type Book, type BookStatus, type ReadingGoal, type ReadingNote, type ReadingSession } from "../../types/books";
import { newBookId } from "./config";
import { sessionDateKey, sessionDurationMs } from "./analytics";
function esc(v:string){return /["\n,]/.test(v)?`"${v.replace(/"/g,'""')}"`:v;}
export function booksToCsv(books:Book[]):string{
  const head=["title","author","isbn","genre","publisher","publication_year","pages","current_page","status","priority","rating","favourite","date_added","start_date","completion_date"];
  const rows=books.map(b=>[b.title,b.author,b.isbn,b.genre,b.publisher,b.publicationYear??"",b.pages,b.currentPage,b.status,b.priority,b.rating??"",b.favourite?"yes":"no",b.dateAdded,b.startDate??"",b.completionDate??""].map(x=>esc(String(x))).join(","));
  return [head.join(","),...rows].join("\n");
}
export function sessionsToCsv(sessions:ReadingSession[],books:Book[]):string{
  const titleOf=(id:string|null)=>books.find(b=>b.id===id)?.title??"";
  const head=["book","date","started_at","ended_at","duration_minutes","status","pages_read","start_page","end_page","notes"];
  const rows=sessions.map(s=>[titleOf(s.bookId),sessionDateKey(s),s.startedAt,s.endedAt??"",Math.round(sessionDurationMs(s)/60000),s.status,s.pagesRead,s.startPage??"",s.endPage??"",s.notes].map(x=>esc(String(x))).join(","));
  return [head.join(","),...rows].join("\n");
}
export function notesToCsv(notes:ReadingNote[],books:Book[]):string{
  const titleOf=(id:string|null)=>books.find(b=>b.id===id)?.title??"";
  const head=["kind","book","title","chapter","date","tags","content","learned","ideas","takeaways","questions","reflections"];
  const rows=notes.map(n=>[n.kind,titleOf(n.bookId),n.title,n.chapter,n.date,n.tags.join(";"),n.content,n.learned,n.ideas,n.takeaways,n.questions,n.reflections].map(x=>esc(String(x))).join(","));
  return [head.join(","),...rows].join("\n");
}
export function goalsToCsv(goals:ReadingGoal[]):string{
  const head=["name","kind","target","unit","period_start","period_end","status"];
  const rows=goals.map(g=>[g.name,g.kind,g.targetValue,g.unit,g.periodStart,g.periodEnd??"",g.status].map(x=>esc(String(x))).join(","));
  return [head.join(","),...rows].join("\n");
}
export function downloadText(content:string,filename:string,mime="text/csv"){
  const blob=new Blob([content],{type:mime});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);
}
function splitLine(line:string):string[]{
  const out:string[]=[];let cur="";let q=false;
  for(let i=0;i<line.length;i++){const ch=line[i];if(q){if(ch==='"'){if(line[i+1]==='"'){cur+='"';i++;}else q=false;}else cur+=ch;}else if(ch==='"')q=true;else if(ch===","){out.push(cur.trim());cur="";}else cur+=ch;}
  out.push(cur.trim());return out;
}
export interface BookCsvCandidate{row:number;title:string;author:string;pages:number;status:BookStatus;genre:string;valid:boolean;duplicate:boolean;error:string;}
export function parseBooksCsv(text:string,existing:Book[]):BookCsvCandidate[]{
  const lines=text.replace(/\r\n/g,"\n").split("\n").filter(l=>l.trim().length>0);
  if(lines.length<1)return[];
  const first=splitLine(lines[0]).map(h=>h.toLowerCase().replace(/[^a-z_]/g,""));
  const hasHeader=first.includes("title");
  const headers=hasHeader?first:["title","author","pages","status","genre"];
  const body=hasHeader?lines.slice(1):lines;
  const pick=(row:string[],names:string[])=>{for(const n of names){const i=headers.indexOf(n);if(i>=0)return row[i]??"";}return "";};
  return body.map((line,idx)=>{
    const row=splitLine(line);
    const title=pick(row,["title","name"]);
    const author=pick(row,["author"]);
    const pagesRaw=pick(row,["pages","page_count","total_pages"]);
    const pages=pagesRaw?Math.round(Number(pagesRaw.replace(/,/g,"")))||0:0;
    const st=pick(row,["status"]).toLowerCase().replace(/\s+/g,"-");
    const status:BookStatus=(BOOK_STATUSES as readonly string[]).includes(st)?st as BookStatus:"not-started";
    const genre=pick(row,["genre","category"])||"Other";
    const duplicate=existing.some(b=>b.title.toLowerCase()===title.toLowerCase()&&b.author.toLowerCase()===author.toLowerCase());
    const valid=Boolean(title)&&pages>=0;
    return{row:idx+(hasHeader?2:1),title:title||"(missing title)",author,pages,status,genre,valid,duplicate,error:title?"":"Missing title"};
  });
}
export function candidatesToBooks(cands:BookCsvCandidate[],selected:Set<number>):Book[]{
  const stamp=new Date().toISOString();const today=stamp.slice(0,10);
  return cands.filter(c=>c.valid&&selected.has(c.row)).map(c=>({id:newBookId("book"),title:c.title,author:c.author,isbn:"",genre:c.genre,description:"Imported from CSV",publisher:"",publicationYear:null,pages:c.pages,currentPage:c.status==="completed"?c.pages:0,coverImage:null,status:c.status,priority:"medium",dateAdded:today,startDate:c.status==="currently-reading"?today:null,completionDate:c.status==="completed"?today:null,rating:null,review:"",favourite:false,recommended:false,collectionIds:[],tags:["imported-csv"],createdAt:stamp,updatedAt:stamp}));
}
