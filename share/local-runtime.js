/* Offline runtime: a small localStorage-backed stand-in for the claude.ai database API the app uses. */
(function(){
"use strict";
var KEY="finance-share-v1";
var COLS=["days","loans","payments","goals","settings"];
var data=null;
try{ data=JSON.parse(localStorage.getItem(KEY)||"null") }catch(e){ data=null }
if(!data||typeof data!=="object") data={};
COLS.forEach(function(c){ if(!data[c]||typeof data[c]!=="object") data[c]={} });
var subs=[], saveFailed=false;
function clone(v){ return JSON.parse(JSON.stringify(v)) }
function persist(){
  try{ localStorage.setItem(KEY,JSON.stringify(data)); saveFailed=false }
  catch(e){ saveFailed=true; try{ window.dispatchEvent(new Event("finance-save-failed")) }catch(x){} }
}
function docSnap(col,id){
  var v=data[col][id];
  return {id:id,exists:v!==undefined,data:function(){return v===undefined?undefined:clone(v)}};
}
function colSnap(col){
  return {docs:Object.keys(data[col]).map(function(id){return docSnap(col,id)})};
}
function notify(col){
  subs.slice().forEach(function(s){
    if(s.col!==col) return;
    setTimeout(function(){ if(s.dead) return; s.fn(s.id===null?colSnap(col):docSnap(col,s.id)) },0);
  });
}
function listen(col,id,fn){
  var s={col:col,id:id,fn:fn,dead:false}; subs.push(s);
  setTimeout(function(){ if(!s.dead) fn(id===null?colSnap(col):docSnap(col,id)) },0);
  return function(){ s.dead=true; subs=subs.filter(function(x){return x!==s}) };
}
function docRef(col,id){
  return {
    id:id,
    get:function(){ return Promise.resolve(docSnap(col,id)) },
    onSnapshot:function(fn){ return listen(col,id,fn) },
    set:function(v){ data[col][id]=clone(v); persist(); notify(col); return Promise.resolve() },
    update:function(v){ data[col][id]=Object.assign({},data[col][id]||{},clone(v)); persist(); notify(col); return Promise.resolve() },
    delete:function(){ delete data[col][id]; persist(); notify(col); return Promise.resolve() }
  };
}
function rid(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,10) }
var db={
  collection:function(col){
    if(COLS.indexOf(col)<0) throw new Error("unknown collection "+col);
    return {
      onSnapshot:function(fn){ return listen(col,null,fn) },
      doc:function(id){ return docRef(col,id) },
      add:function(v){ var id=rid(); data[col][id]=clone(v); persist(); notify(col); return Promise.resolve({id:id}) },
      get:function(){ return Promise.resolve(colSnap(col)) }
    };
  },
  doc:function(path){ var p=path.split("/"); if(COLS.indexOf(p[0])<0) throw new Error("unknown path "+path); return docRef(p[0],p[1]) }
};
function download(blob,filename){
  var a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=filename;
  document.body.appendChild(a); a.click();
  setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove() },1500);
}
var downloads={ save:function(o){ var b=o.data instanceof Blob?o.data:new Blob([o.data]); download(b,o.filename); return Promise.resolve() } };

window.__LOCAL=true;
window.claude={ use:function(name){ return Promise.resolve(name==="db"?db:(name==="downloads"?downloads:null)) } };
window.__localBackup=function(){
  var d=new Date(), p=function(n){return (n<10?"0":"")+n};
  var json=JSON.stringify({app:"finance",v:1,savedAt:d.toISOString(),data:data},null,1);
  download(new Blob([json],{type:"application/json"}),"finance-backup-"+d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())+".json");
};
window.__localRestore=function(text){
  var o=JSON.parse(text);
  if(!o||o.app!=="finance"||!o.data) throw new Error("not a finance backup");
  var n={}; COLS.forEach(function(c){ n[c]=(o.data[c]&&typeof o.data[c]==="object")?o.data[c]:{} });
  data=n; persist(); COLS.forEach(notify);
};
window.__localHasData=function(){ return Object.keys(data.days).length+Object.keys(data.loans).length>0 };
})();
