const languagePicker=document.querySelector('#languagePicker');
const messages={...uiLang,...baseLang,...slotLang};
const pattern=new RegExp(Object.keys(messages).filter(Boolean).sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'g');
const originalLabels=new WeakMap();
const translatableAttrs=['title','aria-label','placeholder','alt'];
const languageCodes=['en','ja','zh-Hans'];
function localizeText(s){
 const i=languageCodes.indexOf(languagePicker.value);
 return i<0||typeof s!=='string'?s:s.replace(pattern,k=>messages[k][i]);
}
function translateNode(n){
 if(!n)return;
 const host=n.nodeType===1?n:n.ownerElement||n.parentElement;
 if(host?.closest?.('[translate="no"]'))return;
 if(n.nodeType===3||n.nodeType===2){
  const old=originalLabels.get(n);
  const raw=old&&old.out===n.nodeValue?old.raw:n.nodeValue;
  if(!/[가-힣]/.test(raw)){originalLabels.delete(n);return}
  const out=localizeText(raw);
  originalLabels.set(n,{raw,out});
  if(out!==n.nodeValue)n.nodeValue=out;
 }else if(n.nodeType===1&&n!==languagePicker&&!['SCRIPT','STYLE','TEXTAREA'].includes(n.tagName)){
  for(const key of translatableAttrs)translateNode(n.getAttributeNode(key));
  for(const child of n.childNodes)translateNode(child);
 }
}
try{const pref=localStorage.getItem('TinyLease.locale');if(pref==='ko'||languageCodes.includes(pref))languagePicker.value=pref}catch{}
function languageChanged(){
 document.documentElement.lang=languagePicker.value;
 translateNode(document.body);
 schedule();
}
languagePicker.onchange=()=>{
 try{localStorage.setItem('TinyLease.locale',languagePicker.value)}catch{}
 languageChanged();
 // Return keyboard shortcuts to the planner after a selection.
 languagePicker.blur();
};
new MutationObserver(records=>{
 for(const record of records){
 if(record.target.closest?.('script,style,textarea,#languagePicker')||record.target.parentElement?.closest?.('script,style,textarea,#languagePicker'))continue;
 if(record.type==='childList')record.addedNodes.forEach(translateNode);
 else if(record.type==='attributes')translateNode(record.target.getAttributeNode(record.attributeName));
 else translateNode(record.target);
 }
}).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:translatableAttrs});
languageChanged();

