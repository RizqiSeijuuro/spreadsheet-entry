const fs=require('fs');let u,ty=v=>typeof v;let T=Math.trunc,L=Math.floor,F=Number.isFinite;let[D,V,X,Y,Z,W,Q]=['#DIV/0!','#VALUE!','#REF!','#NAME?','#N/A','#NUM!','#CIRC!'].map(c=>({e:c}));let ie=v=>v!==null&&ty(v)==='object'&&ty(v.e)==='string';let NUM_RE=/^\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s*(%?)\s*$/;let tn=v=>{if(rk(v)===0)return v;if(v===null)return 0;if(ty(v)==='boolean')return v?1:0;let m=NUM_RE.exec(v);if(m===null)throw V;return m[2]==='%'?Number(m[1])/100:Number(m[1]);};let tx=v=>{if(rk(v)===1)return v;if(v===null)return '';if(ie(v))throw v;if(ty(v)==='boolean')return v?'TRUE':'FALSE';return v===0?'0':String(Number(v.toPrecision(15)));};let tb=v=>{if(ty(v)==='boolean')return v;if(v===null)return false;if(rk(v)===0)return v!==0;let w=v.toUpperCase();if(w==='TRUE')return true;if(w==='FALSE')return false;throw V;};let rk=v=>ty(v)==='number'?0:ty(v)==='string'?1:2;let cmp=(a,b)=>{if(a===null||b===null){if(a===null&&b===null)return 0;if(a===null)a=rk(b)===0?0:rk(b)===1?'':false;else b=rk(a)===0?0:rk(a)===1?'':false;}let ra=rk(a),rb=rk(b);if(ra!==rb)return ra<rb?-1:1;if(ra===1){let la=a.toLowerCase(),lb=b.toLowerCase();return la<lb?-1:la>lb?1:0;}return a<b?-1:a>b?1:0;};let sk=(a,b)=>a!==null&&b!==null&&!ie(a)&&!ie(b)&&rk(a)===rk(b);let SMIN=61,SMAX=2958465,EPM=Date.UTC(1899,11,30);let pwb=t=>{let out=[];for(let l of t.split('\n')){if(l==='')continue;let tab=l.indexOf('\t'),z=l.slice(0,tab),d=l.slice(tab+1);out.push({ref:z,c:z.charCodeAt(0)-64,r:Number(z.slice(1)),d});}return out;};let co=d=>{if(d[0]==="'")return d.slice(1);if(d==='TRUE')return true;if(d==='FALSE')return false;if(/^-?\d+(\.\d+)?$/.test(d))return Number(d);return d;};let PR={'^':5,'*':4,'/':4,'+':3,'-':3,'&':2,'=':1,'<>':1,'<':1,'>':1,'<=':1,'>=':1};let cl=s=>({c:s.charCodeAt(0)-64,r:Number(s.slice(1))});
let pf=src=>{let re=/\s*(?:(\d+(?:\.\d+)?)|("(?:[^"]|"")*")|(\$?[A-Z]\$?[1-9]\d{0,2}(?::\$?[A-Z]\$?[1-9]\d{0,2})?)|([A-Za-z_][A-Za-z0-9_.]*)|(<>|<=|>=|[-+*/^&=<>%(),]))/y;let pos=0,cur;let adv=()=>{if(pos>=src.length){cur=u;return;}re.lastIndex=pos;let m=re.exec(src);if(m===null)throw 0;pos=re.lastIndex;cur=m[1]!==u?{t:'n',v:Number(m[1])}:m[2]!==u?{t:'s',v:m[2].slice(1,-1).replace(/""/g,'"')}:m[3]!==u?{t:'r',v:m[3].replace(/\$/g,'')}:m[4]!==u?{t:'w',v:m[4].toUpperCase()}:{t:'o',v:m[5]};};adv();let isOp=v=>cur!==u&&cur.t==='o'&&cur.v===v;let expect=v=>{if(!isOp(v))throw 0;adv();};let primary=()=>{let t=cur;adv();if(t.t==='n'||t.t==='s')return{k:'L',v:t.v};if(t.t==='r'){let [p,q]=t.v.split(':');let a=cl(p),b=q===u?a:cl(q);return{k:'G',c1:Math.min(a.c,b.c),r1:Math.min(a.r,b.r),c2:Math.max(a.c,b.c),r2:Math.max(a.r,b.r)};}if(t.t==='w'){if(isOp('(')){adv();let g=[];while(!isOp(')')){g.push(expr(1));if(!isOp(','))break;adv();}expect(')');return{k:'F',name:t.v,args:g};}if(t.v==='TRUE'||t.v==='FALSE')return{k:'L',v:t.v==='TRUE'};return{k:'N'};}if(t.v==='('){let e=expr(1);expect(')');return e;}throw 0;};let term=()=>{if(isOp('-')||isOp('+')){let op=cur.v;adv();return{k:'E',op,a:term()};}let a=primary();while(isOp('%')){adv();a={k:'P',a};}return a;};let expr=mp=>{let a=term();while(cur!==u&&cur.t==='o'&&PR[cur.v]>=mp){let op=cur.v;adv();a={k:'B',op,a,b:expr(PR[op]+1)};}return a;};return expr(1);};
let no=(t,rc)=>{if(t.k==='G')rc.push(t);else if(t.k==='B'){no(t.a,rc);no(t.b,rc);}else if(t.k==='E'||t.k==='P')no(t.a,rc);else if(t.k==='F')for(let a of t.args)no(a,rc);};
let ms=c2=>{let at=new Map();for(let e of c2){let f=e.d[0]==='=',ast=f?pf(e.d.slice(1)):null;at.set(e.c+','+e.r,{...e,f,ast,v:f?u:co(e.d)});}let fl=[...at.values()].filter(x=>x.f);
let ci=new Set();let rch=(v,t,sn)=>{if(sn.has(v))return false;sn.add(v);let rc=[];no(v.ast,rc);for(let q of rc)for(let g of fl)if(g.c>=q.c1&&g.c<=q.c2&&g.r>=q.r1&&g.r<=q.r2&&(g===t||rch(g,t,sn)))return true;return false;};for(let f of fl)if(rch(f,f,new Set()))ci.add(f);
let cv=(c,r)=>{let x=at.get(c+','+r);if(x===u)return null;if(!x.f)return x.v;if(ci.has(x))return Q;if(x.v===u){try{let v=ev(x.ast);x.v=v===null?0:v;}catch(e){x.v=e;}}return x.v;};
let qr=q=>q.k==='G'?q:null;let cs=q=>{let out=[];for(let r=q.r1;r<=q.r2;r++)for(let c=q.c1;c<=q.c2;c++)out.push(cv(c,r));return out;};let ac=(g,lo,hi)=>g.length>=lo&&g.length<=hi;let ta=x=>T(tn(ev(x)));
let nums=g=>{let out=[];for(let a of g){let q=qr(a);if(q!==null){for(let v of cs(q)){if(ie(v))return v;if(rk(v)===0)out.push(v);}}else out.push(tn(ev(a)));}return out;};
let agg=(g,fn)=>{let xs=nums(g);return ie(xs)?xs:fn(xs);};
let la=(v,ls,ty)=>{let fd=-1;for(let k=0;k<ls.length;k++){let x=ls[k];if(!sk(x,v))continue;let o=cmp(x,v);if(ty===0){if(o===0)return k;}else if(ty===1?o<=0:o>=0)fd=k;else break;}return fd;};
let vq=(g,lo,hi)=>{if(!ac(g,lo,hi))throw V;let v=ev(g[0]);if(v===null)throw Z;let q=qr(g[1]);if(q===null)throw V;return[v,q];};
let sd=(g,l)=>{if(!ac(g,1,2))return V;let t=tx(ev(g[0]));let n=g.length===2?ta(g[1]):1;if(n<0)return V;return l?t.slice(0,n):n===0?'':t.slice(-n);};
let dp=(g,k)=>{if(!ac(g,1,1))return V;let n=L(tn(ev(g[0])));if(n<SMIN||n>SMAX)return W;let dt=new Date(EPM+n*86400000);return k===0?dt.getUTCFullYear():k===1?dt.getUTCMonth()+1:dt.getUTCDate();};
let FN={
SUM:g=>agg(g,xs=>{let s=0;for(let x of xs)s+=x;return F(s)?s:W;}),
AVERAGE:g=>agg(g,xs=>{if(!xs.length)return D;let s=0;for(let x of xs)s+=x;let r=s/xs.length;return F(r)?r:W;}),
MIN:g=>agg(g,xs=>xs.length?Math.min(...xs):0),
MAX:g=>agg(g,xs=>xs.length?Math.max(...xs):0),
COUNT(g){let n=0;for(let a of g){let q=qr(a);if(q!==null){for(let v of cs(q))if(rk(v)===0)n++;continue;}let v=ev(a);if(rk(v)===0||ty(v)==='boolean')n++;else if(rk(v)===1){try{tn(v);n++;}catch(e){}}}return n;},
IF(g){if(!ac(g,2,3))return V;if(tb(ev(g[0])))return ev(g[1]);return g.length===3?ev(g[2]):false;},
VLOOKUP(g){let[v,q]=vq(g,3,4);let col=ta(g[2]);let ap=g.length===4?tb(ev(g[3])):true;if(col<1)return V;if(col>q.c2-q.c1+1)return X;let ks=cs({c1:q.c1,r1:q.r1,c2:q.c1,r2:q.r2});let k=la(v,ks,ap?1:0);return k<0?Z:cv(q.c1+col-1,q.r1+k);},
INDEX(g){if(!ac(g,2,3))return V;let q=qr(g[0]);if(q===null)return V;let row=ta(g[1]);let col=1;if(g.length===3)col=ta(g[2]);else if(q.r1===q.r2&&q.c2>q.c1){col=row;row=1;}if(row<1||col<1)return V;if(row>q.r2-q.r1+1||col>q.c2-q.c1+1)return X;return cv(q.c1+col-1,q.r1+row-1);},
MATCH(g){let[v,q]=vq(g,2,3);let t=g.length===3?Math.sign(ta(g[2])):1;if(q.r1!==q.r2&&q.c1!==q.c2)return Z;let k=la(v,cs(q),t);return k<0?Z:k+1;},
CONCAT(g){let s='';for(let a of g){let q=qr(a);for(let v of q!==null?cs(q):[ev(a)])s+=tx(v);}return s;},
LEFT:g=>sd(g,1),
RIGHT:g=>sd(g,0),
LEN(g){if(!ac(g,1,1))return V;return tx(ev(g[0])).length;},
DATE(g){if(!ac(g,3,3))return V;let p=[];for(let a of g)p.push(ta(a));let [y,m,d]=p;if(y<1900||y>9999)return W;let sr=Math.round((Date.UTC(y,m-1,d)-EPM)/86400000);return (sr<SMIN||sr>SMAX)?W:sr;},
YEAR:g=>dp(g,0),
MONTH:g=>dp(g,1),
DAY:g=>dp(g,2),
};
let ev=n=>{switch(n.k){
case'L':return n.v;
case'G':{if(n.c1!==n.c2||n.r1!==n.r2)throw V;let v=cv(n.c1,n.r1);if(ie(v))throw v;return v;}
case'N':throw Y;
case'E':{let v=ev(n.a);if(n.op==='+')return v;let x=tn(v);return x===0?0:-x;}
case'P':return tn(ev(n.a))/100;
case'F':{let h=n.name in FN?FN[n.name]:u;if(h===u)throw Y;let v=h(n.args);if(ie(v))throw v;return v;}
case'B':{let v=bo(n.op,ev(n.a),ev(n.b));if(ie(v))throw v;return v;}
}};
let bo=(op,a,b)=>{if(op==='&')return tx(a)+tx(b);if(PR[op]===1){let o=cmp(a,b);return op==='='?o===0:op==='<>'?o!==0:op==='<'?o<0:op==='>'?o>0:op==='<='?o<=0:o>=0;}let x=tn(a),y=tn(b);if(op==='+')return F(x+y)?x+y:W;if(op==='-')return F(x-y)?x-y:W;if(op==='*')return F(x*y)?x*y:W;if(op==='/')return y===0?D:(F(x/y)?x/y:W);if(x===0&&y===0)return W;if(x===0&&y<0)return D;let p=Math.pow(x,y);return F(p)?p:W;};
return {valueOf:ref=>cv(cl(ref).c,cl(ref).r)};};
let fv=v=>{if(ie(v))return v.e;if(ty(v)==='boolean')return v?'TRUE':'FALSE';if(rk(v)===1)return JSON.stringify(v);if(v===null)return '0';return String(v===0?0:v);};
let ID=process.env.MAKEFUN_INPUT_DIR||'/input';let OD=process.env.MAKEFUN_OUTPUT_DIR||'/output';let ids=fs.readdirSync(ID).filter(f=>/^i\d+/.test(f)).sort();
for(let id of ids){let tt=fs.readFileSync(ID+'/'+id+'/workbook.txt','utf8');let c2=pwb(tt);let sh=ms(c2);let ls=[];for(let x of c2)if(x.d[0]==='=')ls.push(x.ref+'\t'+fv(sh.valueOf(x.ref)));let od=OD+'/'+id;fs.mkdirSync(od,{recursive:true});fs.writeFileSync(od+'/values.txt',ls.join('\n')+'\n');}
