// make.fun tiny-spreadsheet-01-run-20261201 entry by RizqiSeijuuro (main.ts; Node 22, no deps)
// Compact: see SPEC.md for semantics. See kit's sheet.mjs for reference, but this code is original. Repo <=8192 bytes.
const fs=require('fs'),path=require('path');

// UTIL: parse cell ref
const ref2 = r => { let m=/^\$?([A-Z])\$?([1-9][0-9]{0,2})$/.exec(r); return m?[m[1],+m[2]]:null};
// UTIL: ref to col,row numbers
const refnum=(r)=>([r.charCodeAt(0)-65+1,+r.slice(1)]);
// UTIL: string as col/row num to "A1"
const toref=(c,r)=>String.fromCharCode(64+c)+r;

// Read env or default dirs
const indir=process.env.MAKEFUN_INPUT_DIR||'/input', outdir=process.env.MAKEFUN_OUTPUT_DIR||'/output';
const ids=fs.readdirSync(indir).filter(f=>/^i\d+/.test(f));

// Coercion/util from SPEC
const NUM_TEXT_RE = /^\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s*(%?)\s*$/;
function numText(n){if(n===0)return'0';return String(Number(Number(n).toPrecision(15)))}
function toText(v){ if(typeof v=='string')return v; if(v==null)return''; if(isError(v))return v;if(typeof v=='boolean')return v?'TRUE':'FALSE'; return numText(v) }
function toNum(v){if(typeof v=='number')return v;if(v==null)return 0;if(isError(v))return v;if(typeof v=='boolean')return v?1:0;let m=NUM_TEXT_RE.exec(v);if(!m)return E['#VALUE!'];return m[2]=='%'?Number(m[1])/100:Number(m[1]);}
function toBool(v){if(typeof v=='boolean')return v;if(isError(v))return v;if(v==null)return false;if(typeof v=='number')return v!==0;let u=String(v).toUpperCase();if(u=='TRUE')return true;if(u=='FALSE')return false;return E['#VALUE!'];}
const NUMMIN=61,NUMMAX=2958465,EPOCH=(function daysFromCivil(y,m,d){y-=m<=2?1:0;let era=Math.floor(y/400),yoe=y-era*400;let doy=Math.floor((153*(m+(m>2?-3:9))+2)/5)+d-1;let doe=yoe*365+Math.floor(yoe/4)-Math.floor(yoe/100)+doy;return era*146097+doe-719468;})(1899,12,30);

// Error codes
const EC=['#DIV/0!','#VALUE!','#REF!','#NAME?','#N/A','#NUM!','#CIRC!'];
const E=Object.fromEntries(EC.map(c=>[c,{e:c}]));
function isError(v){return v&&typeof v==='object'&&typeof v.e==='string';}

// Value type ordering: number < text < boolean
function rank(v){return typeof v==='number'?0:typeof v==='string'?1:2;}
function typeOrder(a,b){if(a==null||b==null){if(a==null&&b==null)return 0; if(a==null)return rank(b)-1; if(b==null)return rank(a)-1;} let ra=rank(a),rb=rank(b);if(ra!==rb)return ra-rb;if(ra==1){let la=a.toLowerCase(),lb=b.toLowerCase();return la<lb?-1:la>lb?1:0;}return a<b?-1:a>b?1:0;}
function sameType(a,b){return a!=null&&b!=null&&!isError(a)&&!isError(b)&&rank(a)===rank(b);}
// Error propagation: left first, then right

// Cell parsing: parse each workbook.txt to list of {ref, c:int, r:int, content}
function parseWorkbook(text){
 let out=[]; for(const line of text.split('\n')){
  if(!line)continue;
  let tab=line.indexOf('\t'); let ref=line.slice(0,tab),cont=line.slice(tab+1);
  let m=/^([A-Z])([1-9][0-9]{0,2})$/.exec(ref); out.push({ref, c:ref.charCodeAt(0)-64, r:+ref.slice(1), content:cont})
 }
 return out;
}

// Constant parse (non-formula)
function constOf(content){if(content.startsWith("'"))return content.slice(1);
 if(content==='TRUE')return true;
 if(content==='FALSE')return false;
 if(/^[-]?\d+(\.\d+)?$/.test(content))return Number(content);
 return content;
}

// Formula grammar parser -- recursive descent (left-to-right precedence per SPEC)
function tokenize(s){
 let re=/\s*(?:(\d+(?:\.\d+)?)|("(?:[^"]|"")*")|(\$?[A-Z]\$?[1-9]\d{0,2}(?::\$?[A-Z]\$?[1-9]\d{0,2})?)|([A-Za-z_][A-Za-z0-9_.]*)|(<>|<=|>=|[-+*/^&=<>%(),%]))/y;
 let tokens=[],at=0;
 while(at<s.length){re.lastIndex=at;let m=re.exec(s);if(!m)throw'no token at '+at+':'+s;
  at=re.lastIndex;
  if(m[1])tokens.push({t:'num',v:Number(m[1])});
  else if(m[2])tokens.push({t:'str',v:m[2].slice(1,-1).replace(/""/g,'"')});
  else if(m[3])tokens.push({t:'ref',v:m[3].replace(/\$/g,'')});
  else if(m[4])tokens.push({t:'word',v:m[4].toUpperCase()});
  else tokens.push({t:'op',v:m[5]});
 }
 return tokens;
}

function parseFormula(s){
 let t=tokenize(s),i=0;
 const peek=()=>t[i];
 const op=(v)=>t[i]&&t[i].t==='op'&&t[i].v===v;
 const expect=v=>{if(!op(v))throw'Expected '+v;s[i++]};
 function binary(next,ops){return()=>{let a=next();while(t[i]&&t[i].t==='op'&&ops.includes(t[i].v)){let op=t[i++].v;a={k:'bin',op,a,b:next()}}return a}};
 const primary=()=>{let tk=t[i++];if(!tk)throw'EOF';if(tk.t==='num')return{ k:'lit',v:tk.v };
  if(tk.t==='str')return{ k:'lit',v:tk.v };
  if(tk.t==='ref'){let [p,q]=tk.v.split(':');if(!q)return{k:'ref',...cellOf(p)}; let a=cellOf(p),b=cellOf(q);return{k:'range',c1:Math.min(a.c,b.c),r1:Math.min(a.r,b.r),c2:Math.max(a.c,b.c),r2:Math.max(a.r,b.r)}};
  if(tk.t==='word'){if(op('(')){i++;let args=[];if(!op(')')){args.push(comparison());while(op(',')){i++;args.push(comparison())}}expect(')');return{k:'fn',name:tk.v,args}} if(tk.v==='TRUE'||tk.v==='FALSE')return {k:'lit',v:tk.v==='TRUE'};return {k:'name',v:tk.v}};
  if(tk.v==='('){let e=comparison();expect(')');return e}
  throw'Unexpected '+tk.v;};
 const unary=()=>{if(op('-')||op('+')){let oo=t[i++].v;return{k:'neg',op:oo,a:unary()}};return primary()};
 const percent=()=>{let a=unary();while(op('%')){i++;a={k:'pct',a}}return a};
 const power=binary(percent,['^']);
 const product=binary(power,['*','/']);
 const sum=binary(product,['+','-']);
 const concat=binary(sum,['&']);
 const comparison=binary(concat,['=','<>','<','>','<=','>=']);
 let tree=comparison(); if(peek())throw'trailing token'; return tree;
}
function cellOf(s){return{c:s.charCodeAt(0)-64,r:+s.slice(1)}}

// Extract references (single + ranges) from AST for dep graph
function namesOf(tree,singles,rects){if(tree.k==='ref')singles.push(tree);else if(tree.k==='range')rects.push(tree);else if(tree.k==='bin'){namesOf(tree.a,singles,rects);namesOf(tree.b,singles,rects);}else if(tree.k==='neg'||tree.k==='pct')namesOf(tree.a,singles,rects);else if(tree.k==='fn')for(const a of tree.args)namesOf(a,singles,rects);}
// Sheet object construction
function makeSheet(cells){
 let at=new Map();
 for(const cell of cells){
  const formula=cell.content.startsWith('=');
  let ast=null;
  if(formula) ast=parseFormula(cell.content.slice(1));
  at.set(cell.c+','+cell.r,{...cell,formula,ast,value:formula?undefined:constOf(cell.content)});
 }
 let formulas=[...at.values()].filter(x=>x.formula);
 // Build dependency graph
 let deps=new Map();
 for(const f of formulas){
  let singles=[],rects=[];namesOf(f.ast,singles,rects);let out=new Set();
  for(const s of singles){let g=at.get(s.c+','+s.r);if(g&&g.formula)out.add(g);}
  for(const q of rects)for(const g of formulas)if(g.c>=q.c1&&g.c<=q.c2&&g.r>=q.r1&&g.r<=q.r2)out.add(g);
  deps.set(f,[...out])
 }
 // Detect cycles (Tarjan)
 let circular=new Set();{
  let n=0,index=new Map(),low=new Map(),stack=[],on=new Set();
  function visit(v){index.set(v,n);low.set(v,n);n++;stack.push(v);on.add(v);for(const w of deps.get(v)){if(!index.has(w)){visit(w);low.set(v,Math.min(low.get(v),low.get(w)))}else if(on.has(w))low.set(v,Math.min(low.get(v),index.get(w)))}if(low.get(v)==index.get(v)){let comp=[],w;do{w=stack.pop();on.delete(w);comp.push(w)}while(w!==v);if(comp.length>1||deps.get(v).includes(v))for(const x of comp)circular.add(x)}}
  for(const f of formulas)if(!index.has(f))visit(f);
 }

 // VALUE RESOLUTION + Memoization
 let resolving=new Set();
 function cellValue(c,r){let x=at.get(c+','+r);if(!x)return null;if(!x.formula)return x.value;if(circular.has(x))return E['#CIRC!'];if(x.value===undefined){if(resolving.has(x))return E['#CIRC!'];resolving.add(x);x.value=result(ev(x.ast));resolving.delete(x);}return x.value;}
 function result(v){return v===null?0:v===undefined?E['#VALUE!']:v}
 // The main evaluator (mirrors baked logic from SPEC): AST -> value
 function ev(n){
  switch(n.k){
   case'lit':return n.v;
   case'ref':return cellValue(n.c,n.r);
   case'range':return E['#VALUE!'];
   case'name':return E['#NAME?'];
   case'neg':{let v=ev(n.a);if(n.op==='+')return v;let x=toNum(v);return isError(x)?x:x===0?0:-x;}
   case'pct':{let x=toNum(ev(n.a));return isError(x)?x:x/100}
   case'fn':{
    const f=FUNCTIONS[n.name];return !f?E['#NAME?']:f(n.args)
   }
   case'bin':return binary(n.op,ev(n.a),ev(n.b));
  }}
 function binary(op,a,b){
  if(op==='&'){let s=toText(a);if(isError(s))return s;let t=toText(b);return isError(t)?t:s+t;}
  if(['=','<>','<','>','<=','>='].includes(op)){
    if(isError(a))return a;if(isError(b))return b;let o=typeOrder(a,b);
    switch(op){case'=':return o===0;case'<>' :return o!==0;case'<':return o<0;case'>':return o>0;case'<=':return o<=0;case'>=':return o>=0;}}
  let x=toNum(a);if(isError(x))return x;let y=toNum(b);if(isError(y))return y;
  if(op==='+')return x+y;
  if(op==='-')return x-y;
  if(op==='*')return x*y;
  if(op==='/')return y===0?E['#DIV/0!']:x/y;
  if(op==='^'){if(x===0&&y===0)return E['#NUM!'];if(x===0&&y<0)return E['#DIV/0!'];let p=Math.pow(x,y);return Number.isFinite(p)?p:E['#NUM!']}
 }
 // Helper: range to array of values (row-major)
 function cellsOf(q){let out=[];for(let r=q.r1;r<=q.r2;r++)for(let c=q.c1;c<=q.c2;c++)out.push(cellValue(c,r));return out;}
 // Helper: check arg counts
 function count(args,lo,hi){return args.length>=lo&&args.length<=hi}
 // FUNCTION impl (spec)
 const FUNCTIONS={
  SUM(args){let xs=numbers(args);if(isError(xs))return xs;let s=0;for(let x of xs)s+=x;return Number.isFinite(s)?s:E['#NUM!']},
  AVERAGE(args){let xs=numbers(args);if(isError(xs))return xs;if(xs.length==0)return E['#DIV/0!'];let s=0;for(let x of xs)s+=x;return s/xs.length;},
  MIN(args){let xs=numbers(args);if(isError(xs))return xs;let m=xs.length===0?0:xs[0];for(let x of xs)if(x<m)m=x;return m;},
  MAX(args){let xs=numbers(args);if(isError(xs))return xs;let m=xs.length===0?0:xs[0];for(let x of xs)if(x>m)m=x;return m;},
  COUNT(args){let n=0;for(let a of args){let q=qrect(a);if(q){for(let v of cellsOf(q))if(typeof v=='number')n++;continue;}let v=ev(a);if(typeof v=='number')n++;else if(typeof v=='boolean'||(typeof v=='string'&&!isError(toNum(v))))n++;}return n;},
  IF(args){if(!count(args,2,3))return E['#VALUE!'];let c=toBool(ev(args[0]));if(isError(c))return c;if(c)return ev(args[1]);return args.length===3?ev(args[2]):false;},
  VLOOKUP(args){if(!count(args,3,4))return E['#VALUE!'];let v=ev(args[0]);if(isError(v))return v;if(v==null)return E['#N/A'];let q=qrect(args[1]);if(!q)return E['#VALUE!'];let col=Math.trunc(toNum(ev(args[2])));if(isError(col))return col;let approx=args.length===4?toBool(ev(args[3])):true;if(isError(approx))return approx;if(col<1)return E['#VALUE!'];if(col>q.c2-q.c1+1)return E['#REF!'];let keys=cellsOf({c1:q.c1,r1:q.r1,c2:q.c1,r2:q.r2});let k=lookup(v,keys,approx?1:0);if(k<0)return E['#N/A'];return cellValue(q.c1+col-1,q.r1+k);},
  INDEX(args){if(!count(args,2,3))return E['#VALUE!'];let q=qrect(args[0]);if(!q)return E['#VALUE!'];let row=Math.trunc(toNum(ev(args[1])));if(isError(row))return row;let col=1;if(args.length===3){col=Math.trunc(toNum(ev(args[2])));if(isError(col))return col;}else if(q.r1===q.r2&&q.c2>q.c1){col=row;row=1;}if(row<1||col<1)return E['#VALUE!'];if(row>q.r2-q.r1+1||col>q.c2-q.c1+1)return E['#REF!'];return cellValue(q.c1+col-1,q.r1+row-1);},
  MATCH(args){if(!count(args,2,3))return E['#VALUE!'];let v=ev(args[0]);if(isError(v))return v;if(v==null)return E['#N/A'];let q=qrect(args[1]);if(!q)return E['#VALUE!'];let t=1;if(args.length===3){t=Math.sign(Math.trunc(toNum(ev(args[2]))));if(isError(t))return t;}if(q.r1!==q.r2&&q.c1!==q.c2)return E['#N/A'];let k=lookup(v,cellsOf(q),t);return k<0?E['#N/A']:k+1;},
  CONCAT(args){let s='';for(let a of args){let q=qrect(a);for(let v of q?cellsOf(q):[ev(a)]){let t=toText(v);if(isError(t))return t;s+=t;}}return s;},
  LEFT(args){return lrSide(args,1)},
  RIGHT(args){return lrSide(args,0)},
  LEN(args){if(!count(args,1,1))return E['#VALUE!'];let t=toText(ev(args[0]));return isError(t)?t:t.length;},
  DATE(args){if(!count(args,3,3))return E['#VALUE!'];let y=Math.trunc(toNum(ev(args[0]))),m=Math.trunc(toNum(ev(args[1]))),d=Math.trunc(toNum(ev(args[2])));if([y,m,d].some(x=>isError(x)))return y;if(y<1900||y>9999)return E['#NUM!'];let months=y*12+(m-1),yy=Math.floor(months/12),serial=daysFromCivil(yy,months-yy*12+1,1)+(d-1)-EPOCH;if(serial<NUMMIN||serial>NUMMAX)return E['#NUM!'];return serial;},
  YEAR(args){return datePart(args,0)},MONTH(args){return datePart(args,1)},DAY(args){return datePart(args,2)},
};
function lrSide(args,l) {if(!count(args,1,2))return E['#VALUE!'];let t=toText(ev(args[0]));if(isError(t))return t;let n=args.length===2?Math.trunc(toNum(ev(args[1]))):1;if(isError(n))return n;if(n<0)return E['#VALUE!'];return l?t.slice(0,n):n===0?'':t.slice(-n);}
function datePart(args,k){if(!count(args,1,1))return E['#VALUE!'];let n=Math.floor(toNum(ev(args[0])));if(isError(n))return n;if(n<NUMMIN||n>NUMMAX)return E['#NUM!'];return civilFromDays(n+EPOCH)[k];}
function numbers(args){let out=[];for(let a of args){let q=qrect(a);if(q){for(let v of cellsOf(q)){if(isError(v))return v;if(typeof v==='number')out.push(v);}}else{let v=toNum(ev(a));if(isError(v))return v;out.push(v);}}return out;}
function qrect(a){return a&&a.k==='range'?a:a&&a.k==='ref'?{c1:a.c,r1:a.r,c2:a.c,r2:a.r}:null}
function lookup(v,list,type){let found=-1;for(let k=0;k<list.length;k++){let x=list[k];if(!sameType(x,v))continue;let o=typeOrder(x,v);if(type===0){if(o===0)return k;}else if(type===1?o<=0:o>=0)found=k;else break;}return found;}
// Days since 1970-01-01. Copied for Excel date epoch
function daysFromCivil(y,m,d){y-=m<=2?1:0;let era=Math.floor(y/400),yoe=y-era*400;let doy=Math.floor((153*(m+(m>2?-3:9))+2)/5)+d-1;let doe=yoe*365+Math.floor(yoe/4)-Math.floor(yoe/100)+doy;return era*146097+doe-719468;}
function civilFromDays(z){z+=719468;let era=Math.floor(z/146097),doe=z-era*146097,yoe=Math.floor((doe-Math.floor(doe/1460)+Math.floor(doe/36524)-Math.floor(doe/146096))/365);let doy=doe-(365*yoe+Math.floor(yoe/4)-Math.floor(yoe/100)),mp=Math.floor((5*doy+2)/153),dd=doy-Math.floor((153*mp+2)/5)+1,mm=mp+(mp<10?3:-9);return[yoe+era*400+(mm<=2?1:0),mm,dd];}
function formatValue(v){if(isError(v))return v.e;if(typeof v==='boolean')return v?'TRUE':'FALSE';if(typeof v==='string')return JSON.stringify(v);if(v===null)return'0';return String(v===0?0:v);}
return { parseWorkbook,makeSheet,formatValue }
}
// MAIN
for(const id of ids){
 let ipath=path.join(indir,id,'workbook.txt');
 let workbook=fs.readFileSync(ipath,'utf8');
 let cells=parseWorkbook(workbook);
 let sheet=makeSheet(cells);
 let lines=[];
 for(const x of cells)if(x.content.startsWith('='))lines.push(x.ref+'\t'+formatValue(sheet[x.ref]?sheet[x.ref]:sheet.valueOf?sheet.valueOf(x.ref):sheet[x.ref]));
 // fallback: valueOf API
 if(!lines.length&&sheet.valueOf)for(const x of cells)if(x.content.startsWith('='))lines.push(x.ref+'\t'+formatValue(sheet.valueOf(x.ref)));
 let odir=path.join(outdir,id);if(!fs.existsSync(odir))fs.mkdirSync(odir,{recursive:true});fs.writeFileSync(path.join(odir,'values.txt'),lines.join('\n')+'\n');
}
