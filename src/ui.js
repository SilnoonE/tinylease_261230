let snapOptions=()=>'<label>이동 간격<select id="snap">'+[1,5,10].map(n=>'<option '+(snap===n?'selected':'')+' value="'+n+'">'+n+' cm</option>').join('')+'</select></label>';
const act=(a,t,c='wide')=>'<button type="button" class="'+c+'" data-act="'+a+'">'+t+'</button>';
const field=(n,title,val,min,max)=>'<label>'+title+'<input type=number required step=any min="'+min+'" max="'+max+'" name="'+n+'" value="'+val+'"></label>';
const row=(...children)=>'<div class=row>'+children.join('')+'</div>';
function wallDistances(a){
 const b=Geo.rect(a),r=state.room;
 return [b.x1,r.w-b.x2,b.z1,r.d-b.z2].map(n=>Math.round(n*100)/100)
}
function liveDistances(){
 const output=$('#wallReadout');
 output.hidden=!(drag?.a&&drag.moved);
 if(output.hidden)return;
 const names=['왼쪽','오른쪽','위쪽','아래쪽'];
 const a=drag.a,values=wallDistances(a),errors=issuesFor(a.id);
 output.innerHTML='<strong>'+catalog[a.type][0]+' 이동 중 · cm</strong><div><span>중심 X <b>'+a.x+'</b></span><span>중심 Y <b>'+a.z+'</b></span></div>'+
 '<strong>벽까지 거리 · 평면도</strong><div>'+values.map((n,i)=>'<span>'+names[i]+' <b>'+n+'</b></span>').join('')+'</div>'+
 '<hr>'+(errors.length?'<b>'+explain(errors[0])+(errors.length>1?' 외 '+(errors.length-1)+'건':'')+'</b>':'✓ 이 가구는 간섭 없음');
}
function saveNotice(){
 if(restoreError&&lastSaved!==null)return '<p class="bad alert">자동 저장을 읽지 못해 원본을 보호 중이야. 편집 내용은 아직 저장되지 않았어.</p>'+act('repairAsk','원본 보관 후 저장 재개','hot wide')+act('rawExport','읽지 못한 원본 내려받기','glass wide');
 if(saveIssue==='conflict')return '<p class="bad alert">다른 창에서 배치가 바뀌었어. 현재 작업은 JSON으로 먼저 저장해.</p>'+act('readLatest','다른 창의 배치 확인','hot wide');
 if(saveIssue)return '<p class="bad alert">자동 저장 불가 · 파일로 저장해 줘</p>'+act('retrySave','다시 저장','hot wide');
 return '<p>현재 배치는 이 기기에 자동 저장돼. 여러 안을 비교하려면 각각 파일로 저장해 둬.</p>'
}
function updateStatus(){
 const fileButton=$('[data-act=files]');
 fileButton.classList.toggle('bad',!!saveIssue);
 fileButton.textContent=saveIssue?'⚠ 저장 확인':'저장 · 열기';
 liveDistances();
 let s=$('#status');s.className='status '+(issues.length?'bad':'ok');s.textContent=issues.length?'⚠ 간섭 '+issues.length+'건 · 확인':'✓ 간섭 없음';
 $('#area').textContent=+(state.room.w*state.room.d/10000).toFixed(2)+' m²';
 $('#context').textContent=mode==='measureFurniture'?'간격을 잴 가구 두 개를 선택해.':mode==='measure'?'바닥의 두 점을 선택해 거리를 측정해 봐':flat?'가구 드래그 · 빈 곳 드래그로 이동 · 휠 확대':'가구 드래그 · 빈 곳 회전 · 우클릭 이동 · 휠 확대';
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.act===(mode==='edit'?'catalog':mode==='measureFurniture'?'measure':mode)));
 for(let [a,on] of [['three',!flat],['plan',flat]])$('[data-act='+a+']').classList.toggle('active',on);
 for(let b of document.querySelectorAll('.tools button'))b.disabled=b.dataset.act==='undo'?!undo.length:b.dataset.act==='redo'?!redo.length:!current()||!!current().locked&&b.dataset.act!=='copy'
}
function options(obj,val){return Object.entries(obj).map(([k,v])=>'<option value="'+k+'" '+(val===k?'selected':'')+'>'+v+'</option>').join('')}
// Only changed fields survive panel redraws. A drag supersedes an old center
// coordinate without discarding an unfinished dimension or finish color.
const drafts=new WeakMap();
function draftOwner(){return mode==='room'?state.room:mode==='edit'?current():null}
function baseValue(owner,name){
 if(owner===state.room&&Object.hasOwn(owner.door,name)){
  const v=owner.door[name];return name==='flip'?String(+v):String(v)
 }
 return String(owner[name])
}
function rememberField(owner,name,value){
 if(!owner||!name)return;
 const fields=drafts.get(owner)||new Map(),base=baseValue(owner,name);
 if(value===base)fields.delete(name);else fields.set(name,{base,value});
 if(fields.size)drafts.set(owner,fields);else drafts.delete(owner)
}
function restoreFields(owner,form){
 const fields=drafts.get(owner);
 if(!fields||!form)return;
 for(const [name,entry] of fields){
  if(entry.base!==baseValue(owner,name)){fields.delete(name);continue}
  const input=form.elements.namedItem(name);
  if(input)input.value=entry.value
 }
 if(!fields.size)drafts.delete(owner)
}
function showDraft(owner){
 const notice=panel.querySelector?.('[data-draft]');
 if(notice)notice.hidden=!drafts.has(owner)
}
const gapNames=['왼쪽','오른쪽','위쪽','아래쪽'];
function gapInputs(){
 const input=i=>'<label>'+gapNames[i]+'<input type=number min=0 step=any data-gap="'+i+'"></label>';
 return '<details class="gapEditor"><summary>벽에서 거리 설정 · cm</summary>'+row(input(0),input(1))+row(input(2),input(3))+'<small>평면도 기준 · 가구 설정 적용으로 저장</small></details>'
}
function gapAxis(a,i,r){
 const horizontal=i<2,axis=horizontal?'x':'z',span=horizontal?r.w:r.d;
 const size=horizontal!==(a.rot%180!==0)?a.w:a.d;
 return {axis,span,size,max:span-size}
}
function centerAtGap(a,i,g,r=state.room){
 const {span,size,max}=gapAxis(a,i,r);
 if(!Number.isFinite(g)||g<0||g>max||!Number.isFinite(size)||size<=0)return null;
 return i%2?span-size/2-g:size/2+g
}
function syncGaps(form,a,target=null){
 if(!form||!a)return;
 const values={...a};
 for(const name of ['w','d','x','z'])values[name]=form.elements.namedItem(name).valueAsNumber;
 const inputs=form.querySelectorAll('[data-gap]');
 if(target?.dataset?.gap!=null){
  const i=Number(target.dataset.gap),axis=gapAxis(values,i,state.room).axis;
  const next=centerAtGap(values,i,target.valueAsNumber);
  if(next==null)return;
  const center=form.elements.namedItem(axis);
  center.value=String(next);values[axis]=next;
  rememberField(a,axis,center.value)
 }
 for(const input of inputs){
  const i=Number(input.dataset.gap),{axis,max,size,span}=gapAxis(values,i,state.room);
  input.disabled=!Number.isFinite(max)||max<0||size<=0;
  if(input.disabled){input.value='';continue}
  input.max=String(max);
  if(input===target)continue;
  const gap=(i%2?span-values[axis]:values[axis])-size/2;
  input.value=Number.isFinite(gap)&&gap>=0&&gap<=max?String(Math.min(max,Math.round(gap*10000)/10000)):''
 }
}
panel.oninput=e=>{
 const owner=draftOwner();
 if(!owner)return;
 if(e.target.name)rememberField(owner,e.target.name,e.target.value);
 if(mode==="edit")syncGaps(e.target.form,owner,e.target);
 showDraft(owner)
};
function updatePanel(){
 let a=current(),r=state.room,d=r.door;updateStatus();
 let out='';
 if(mode==='catalog'){
 out='<div class="row space"><h2>가구 배치</h2>'+act('list','목록 '+state.items.length,'mini')+'</div>'+act('slotQuick','구매 전 자리 확인','solid wide')+Object.entries(catalog).map(([t,[name,w,d,h,c]])=>'<button class="card" data-type="'+t+'">'+(thumbs[t]?'<img alt="" src="'+thumbs[t]+'">':'<div style="margin:14px auto;width:50%;height:40px;border-radius:10px;background:'+c+'"></div>')+'<span>＋ '+name+'<small>'+w+' × '+d+' cm</small></span></button>').join('')
 }else if(mode==='room'){
 out='<h2>방과 출입문</h2><form id=roomForm><h3>방 크기 · cm</h3>'+row(field('w','가로',r.w,120,1600),field('d','세로',r.d,120,1600))+'<label>문이 있는 벽<select name=wall>'+options({front:'아래쪽',back:'위쪽',left:'왼쪽',right:'오른쪽'},d.wall)+'</select></label>'+row(field('width','문 너비',d.width,40,200),field('offset','시작 위치',d.offset,0,1600))+'<label>경첩 위치<select name=flip>'+options({'0':'시작점 쪽','1':'끝점 쪽'},+d.flip+'')+'</select></label><small>평면도 기준 가로 벽은 왼쪽부터, 세로 벽은 위쪽부터 문까지의 거리야.</small></form>'+act('door',doorOpen?'문 닫아 보기':'문 열어 보기','wide hot')+'<hr>'+snapOptions()+act('clear','가구 모두 비우기')+act('demo','샘플 방 복원')
 }else if(mode==='edit'&&a?.locked){
  out='<h2>'+catalog[a.type][0]+' '+a.id+'</h2>'+act('lock','가구 잠금 해제','solid wide')+
  '<p>'+a.w+' × '+a.d+' × '+a.h+' cm</p><small>위치와 치수를 고정했어. 복제하면 잠금이 풀린 사본이 생겨.</small>'+
  issuesFor(a.id).map(e=>act('issues',explain(e),'wide alert bad')).join('')+
  (a.pull?act('drawer',openDrawer?'서랍 닫기':'서랍 열어 보기','wide hot'):'')+
  act('copy','복제','glass wide')+act('catalog','배치로 돌아가기')
 }else if(mode==='edit'&&a){
 let name=catalog[a.type][0];let gaps=wallDistances(a);
 out='<div class="row space"><h2>'+name+' '+a.id+'</h2>'+act('catalog','＋ 가구','mini')+'</div>'+act('lock','가구 잠금','glass wide')+(thumbs[a.type]?'<img class=hero alt="" src="'+thumbs[a.type]+'">':'')+(canUndoTurn(a)?act('undoTurn','새 간섭 '+rotationAlert.count+'건 · 회전 취소','wide hot'):'')+issuesFor(a.id).map(e=>act('issues',explain(e),'wide alert bad')).join('')+(oversize(a)?.turn?act('rotate','90° 회전하기','wide hot'):!oversize(a)&&issuesFor(a.id).length?act('solve','가까운 빈자리로 이동','wide hot'):'')+'<form id=editForm><h3>실제 치수 · cm</h3>'+row(field('w','가로',a.w,5,800),field('d','깊이',a.d,5,800),field('h','높이',a.h,1,245))+
 (catalog[a.type][5]?field('pull','서랍 앞으로 열리는 길이',a.pull,0,200):'')+row(field('x','중심 X',a.x,-1600,3200),field('z','중심 Y',a.z,-1600,3200))+gapInputs()+'<label>마감 색상<input name=color type=color value="'+a.color+'"></label><div class="row palette">'+['#ece2ce','#cd9659','#734534','#747d49','#d67236','#456d80','#363935'].map(c=>'<button type=button data-color="'+c+'" aria-label="'+c+'" style="background:'+c+'"></button>').join('')+'</div></form><p class="hint">벽까지 거리 · cm<br>왼쪽 '+gaps[0]+'　오른쪽 '+gaps[1]+'<br>위쪽 '+gaps[2]+'　아래쪽 '+gaps[3]+'</p>'+
 (a.pull?act('drawer',openDrawer?'서랍 닫기':'서랍 열어 보기','wide hot'):'')+row(act('rotate','회전 '+a.rot+'°'),act('copy','복제'))+snapOptions()+act('remove','가구 삭제','bad wide')
 }else if(mode==='measureFurniture'){
 const [a,b]=measuredPair(),gap=b&&Geo.distanceBetween(a,b),blockers=measuredBlockers();
 out='<h2>가구 사이 간격</h2>'+act('measure','두 점 사이 거리','wide glass')+
 '<p>'+(gap?'새로 측정하려면 다른 가구를 눌러.':'간격을 잴 가구 두 개를 선택해.')+'</p>'+
 (gap?'<div class="gapResult"><strong>'+(gap.overlap?'바닥 면적 겹침':gap.distance.toFixed(1)+' cm')+'</strong><br>가로 '+gap.dx.toFixed(1)+' cm · 세로 '+gap.dz.toFixed(1)+' cm</div>':'')+
 (blockers.length?'<p class="bad alert">측정선 위에 가구가 있어.<br>'+blockers.map(o=>catalog[o.type][0]+' '+o.id).join(', ')+'</p>':'')+
 '<small>가구 외곽 기준이며 서랍이 열리는 공간은 제외해.</small>'+
 act('resetMeasure','다시 측정','wide hot')+'<hr>'+
 state.items.map(o=>'<button class="wide glass" data-measure="'+o.id+'" aria-pressed="'+measureIds.includes(o.id)+'">'+(measureIds.includes(o.id)?'✓ ':'')+catalog[o.type][0]+' '+o.id+'</button>').join('')+
 act('catalog','배치로 돌아가기')
 }else if(mode==='measure'){
 let [u,v]=measures;
 out='<h2>거리 측정</h2>'+act('slotRoutes','우리 방 통로 검사','wide solid')+act('measureFurniture','가구 사이 간격','wide hot')+'<p>바닥 위의 시작점과 끝점을 차례로 눌러 줘.</p>'+(v?'<h2>'+Math.hypot(v.x-u.x,v.z-u.z).toFixed(1)+' cm</h2><p>가로 '+Math.abs(v.x-u.x)+' cm<br>세로 '+Math.abs(v.z-u.z)+' cm</p>':u?'<b>끝점을 선택해 줘.</b>':'')+act('resetMeasure','다시 측정','hot wide')+'<hr>'+act('door',doorOpen?'문 닫기':'문 열기')+act('issues','간섭 검사 결과')+act('catalog','배치로 돌아가기')
 }
 let scroll=panel.scrollTop;const keepGap=panel.dataset.id===mode+selected&&panel.querySelector?.('.gapEditor')?.open;
 const actions=$('#applyBar');
 actions.hidden=!(mode==='room'||mode==='edit'&&a&&!a.locked);
 actions.innerHTML=actions.hidden?'':'<button class="wide solid" type="submit" form="'+(mode==='room'?'roomForm':'editForm')+'">'+(mode==='room'?'치수 적용':'가구 설정 적용')+'</button>';
 panel.innerHTML=out.replace('</form>','<div data-draft hidden><small>미적용 값이 있어. 적용해야 저장돼.</small>'+act('discardDraft','입력 취소','mini')+'</div></form>');
 const owner=draftOwner();
 if(owner){restoreFields(owner,panel.querySelector?.('form'));showDraft(owner)}
 if(mode==='edit'&&a){const form=panel.querySelector?.('#editForm');if(form){syncGaps(form,a);if(keepGap)form.querySelector('.gapEditor').open=true}}
 panel.scrollTop=panel.dataset.id===mode+selected?scroll:0;panel.dataset.id=mode+selected
}
function popup(title,html){$('#toast').hidden=true;$('#modalTitle').textContent=title;$('#modalContent').innerHTML=html;if(!modal.open)modal.showModal()}
function exportFailed(){toast('파일을 저장할 수 없어. 다시 시도해 줘.')}
function download(blob,name){
 let link,url;
 try{
  if(!blob)return exportFailed();
  link=document.createElement('a');url=URL.createObjectURL(blob);
  link.href=url;link.download=name;document.body.append(link);link.click()
 }catch{exportFailed()}
 finally{
  link?.remove?.();
  if(url)setTimeout(()=>URL.revokeObjectURL(url),30000)
 }
}
function capture(){try{draw();let c=document.createElement('canvas');c.width=canvas.width;c.height=canvas.height;let g=c.getContext('2d');g.fillStyle='#afcbd8';g.fillRect(0,0,c.width,c.height);if(!flat)g.drawImage(sceneCanvas,0,0,c.width,c.height);g.drawImage(canvas,0,0);g.fillStyle='#16364b';g.font='bold '+16*dpr+'px Segoe UI';g.fillText('TinyLease    /    '+$('#area').textContent+'    /    Y Labs',17*dpr,25*dpr);c.toBlob(b=>download(b,'TinyLease.png'))}catch{exportFailed()}}
let pendingRoom=null,pendingEdit=null;
function previewEdit(a,edit){
 const next={...edit};limit(next);
 const before=issuesFor(a.id).map(e=>JSON.stringify(e));
 const added=Geo.check(state.room,state.items.map(i=>i===a?next:i))
  .filter(e=>e.ids.includes(a.id)&&!before.includes(JSON.stringify(e)));
 return {a,next,added,moved:next.x!==edit.x||next.z!==edit.z,original:str()}
}
function applyEdit(plan){
 if(!plan||plan.a.locked||plan.a!==current()||plan.original!==str())return;
 drafts.delete(plan.a);change(()=>Object.assign(plan.a,plan.next));toast('가구 설정을 적용했어')
}
function crossesLockedItem(room){
 return state.items.some(a=>{
  if(!a.locked)return false;
  const b=Geo.rect(a);
  return b.x2>room.w+1e-7||b.z2>room.d+1e-7||b.x1< -1e-7||b.z1< -1e-7
 })
}
function applyRoom(room){
 if(crossesLockedItem(room))return toast('잠긴 가구가 벽에 걸려. 먼저 잠금을 풀어 줘.');
 change(()=>{state.room=room;for(let a of state.items)if(!a.locked)limit(a);fit()});
 toast('방 설정 적용 · 간섭 '+issues.length+'건')
}
let rotationAlert=null;
function rotateSelected(a){
 if(a.locked)return;
 const keyOf=e=>e.kind+'-'+e.ids.join('-');
 const previous=new Set(issuesFor(a.id).map(keyOf));
 const old=str();
 a.rot=(a.rot+90)%360;limit(a);
 const added=Geo.check(state.room,state.items).filter(e=>e.ids.includes(a.id)&&!previous.has(keyOf(e)));
 rotationAlert=added.length?{item:a,old,after:str(),count:added.length}:null;
 finish(old);
 if(added.length){panel.scrollTop=0;toast('회전 후 새 간섭 '+added.length+'건')}
}
function canUndoTurn(a){
 return !!rotationAlert&&rotationAlert.item===a&&undo.at(-1)?.json===rotationAlert.old&&str()===rotationAlert.after
}
function exportWarning(){
 const room=drafts.has(state.room),count=state.items.filter(item=>drafts.has(item)).length;
 if(!room&&!count)return '';
 const names=[room?'방 설정':'',count?'가구 '+count+'개':''].filter(Boolean).join(' · ');
 return '<p class="bad alert">'+names+'에 미적용 값이 있어. JSON과 PNG에는 적용한 배치만 담겨.</p>'
}
let pendingImport=null,importRequest=0;
function importDrafts(){
 return JSON.stringify([state.room,...state.items].map(item=>Array.from(drafts.get(item)||[])))
}
function importChanged(plan){
 return drag||plan.source!==state||plan.original!==str()||plan.fields!==importDrafts()
}
function importSnapshot(){
 return {source:state,original:str(),fields:importDrafts()}
}
function previewImport(data,recovery=false){
 pendingImport=null;
 if(drag)return;
 // Validation can advance the ID counter. Reserve IDs only on confirmation.
 const previousSerial=serial;
 try{data=validate({...data,items:Array.isArray(data?.items)?data.items.map(a=>({...a})):null})}finally{serial=previousSerial}
 const plan=importSnapshot();
 if(JSON.stringify(data)===plan.original){toast('이미 같은 배치야');return}
 const {room,items}=data;
 const conflicts=Geo.check(room,items).length;
 pendingImport={...plan,data,conflicts};
 popup(recovery?'이전 배치 복구':'저장한 배치로 바꿀까?',
  '<h3>'+room.w+' × '+room.d+' cm</h3><p>가구 수: '+items.length+' · 간섭 수: '+conflicts+'</p>'+
  (state.items.some(o=>o.locked)?'<p>잠긴 가구도 함께 교체돼.</p>':'')+'<p>현재 배치가 교체돼. Ctrl+Z로 이전 배치를 복구할 수 있어.</p>'+
  (exportWarning()?'<p class="bad alert">미적용 값은 사라지고 실행 취소로도 복구할 수 없어.</p>':'')+
  (restoreError?'<p class="bad alert">원본 보호 중 · 저장 확인을 열어 줘.</p>':'')+
  act('close','취소')+act('applyImport','불러오기','solid wide'));
 return pendingImport
}
modal.oncancel=()=>{repairSnapshot=null;pendingImport=null;if(typeof slotAction!=='undefined')slotAction=null};
let repairSnapshot=null;
function command(cmd){
 const confirmedRepair=repairSnapshot;repairSnapshot=null;
 if(!cmd.startsWith('slot')&&typeof slotAction!=='undefined')slotAction=null;
 const importPlan=pendingImport;pendingImport=null;importRequest++;
 const editPlan=pendingEdit;pendingEdit=null;
 const planned=pendingRoom;pendingRoom=null;
 let a=current();
 if(modal.open&&cmd!=='slotFit'&&cmd!=='slotSheet')modal.close();
 if(cmd.startsWith('slot'))return slotCommand(cmd);
 if(a?.locked&&['rotate','remove','solve','applyEdit'].includes(cmd))return toast('먼저 가구 잠금을 풀어 줘.');
 switch(cmd){
 case 'lock':
  if(!a||drag)return;
  if(!a.locked&&drafts.has(a))return toast('먼저 입력값을 적용하거나 취소해 줘.');
  change(()=>{if(a.locked)delete a.locked;else a.locked=true});return;
 case 'applyEdit':applyEdit(editPlan);return;
 case 'applyRoom':if(planned)applyRoom(planned);return;
 case 'discardDraft':drafts.delete(draftOwner());break;
 case 'catalog':select(0);return;
 case 'measureFurniture':measureIds=[];
 case 'room':case 'measure':mode=cmd;selected=0;openDrawer=false;measures=[];flat=true;fit();break;
 case 'plan':case 'three':if(cmd==='three'&&mode==='measureFurniture'&&renderer){mode='catalog';measureIds=[]}if(cmd==='three'&&!renderer)return toast('3D 그래픽을 사용할 수 없어 · 2D 모드 유지');flat=cmd==='plan';fit();break;
 case 'fit':fit();break;
 case 'plus':case 'minus':zoom=clamp(zoom*(cmd==='plus'?1.15:1/1.15),.5,4);break;
 case 'undo':historyStep(undo,redo);return;
 case 'redo':historyStep(redo,undo);return;
 case 'rotate':if(a)rotateSelected(a);return;
 case 'undoTurn':
  if(canUndoTurn(a)){
   const id=a.id;rotationAlert=null;historyStep(undo,redo);select(id)
  }
  return;
 case 'remove':if(a)change(()=>{state.items=state.items.filter(b=>b!==a);selected=0;mode='catalog';openDrawer=false});return;
 case 'solve':if(a)suggestSpot(a);return;
 case 'copy':if(a)add(a.type,a);return;
 case 'drawer':openDrawer=!openDrawer;break;
 case 'door':doorOpen=!doorOpen;break;
 case 'resetMeasure':measureIds=[];measures=[];break;
 case 'list':popup('배치한 가구',state.items.map(a=>'<button class="wide glass" data-id="'+a.id+'">'+(a.locked?'◆ ':'')+catalog[a.type][0]+' '+a.id+'　'+a.w+' × '+a.d+'</button>').join('')||'<p>아직 가구가 없어.</p>');return;
 case 'issues':popup('간섭 검사',issues.map(e=>'<button class="bad alert wide" data-id="'+e.ids[0]+'">'+explain(e)+'</button>').join('')+'<p>'+(issues.length?'항목을 누르면 해당 가구를 선택해.':'겹치거나 문·서랍을 가로막는 가구가 없어.')+'</p><small>바닥 직사각형과 90° 문 회전 범위, 서랍의 전체 폭을 기준으로 계산해. 러그는 방 경계만 검사해. 높이 차이와 문·서랍의 동시 열림은 반영하지 않아.</small>');return;
 case 'clear':case 'demo':popup('현재 배치를 바꿀까?',(cmd==='clear'&&state.items.some(o=>o.locked)?act('keepLocked','잠긴 가구만 남기기','wide hot'):'')+(state.items.some(o=>o.locked)?'<p>잠긴 가구도 함께 교체돼.</p>':'')+(exportWarning()?'<p class="bad alert">미적용 값은 사라지고 실행 취소로도 복구할 수 없어.</p>':'')+act(cmd+'Yes',cmd==='clear'?'모든 가구 비우기':'샘플 방으로 변경','wide solid')+act('close','취소'));return;
 case 'keepLocked':if(!replaceLayout({room:state.room,items:state.items.filter(o=>o.locked)}))updateStatus();return;
 case 'clearYes':case 'demoYes':
  if(!replaceLayout(cmd==='clearYes'?{room:state.room,items:[]}:demo()))updateStatus();return;
 case 'recover':
  try{
   const raw=localStorage.getItem(recoveryKey);
   if(!raw)throw Error();
   const recoveryPlan=previewImport(JSON.parse(raw),true);
   if(recoveryPlan)recoveryPlan.storageSource={key:recoveryKey,raw};
  }catch{toast('복구본을 읽을 수 없어.')}
  return;
 case 'rawExport':
  if(restoreError&&lastSaved!==null)download(new Blob([lastSaved],{type:'text/plain'}),'TinyLease-original.txt');
  return;
 case 'repairAsk':
  if(!restoreError||lastSaved===null||drag)return;
  repairSnapshot=str();
  return popup('저장 재개','<p>읽지 못한 원본을 기기에 따로 보관하고 지금 화면의 배치를 저장해. 이전 복구본은 유지돼.</p>'+row(act('files','취소','glass'),act('repairConfirm','저장 재개','solid')));
 case 'repairConfirm':
  if(!confirmedRepair||confirmedRepair!==str()||drag)return;
  repairPrimary(state);updateStatus();return command('files');
 case 'retrySave':save();updateStatus();command('files');return;
 case 'readLatest':
  try{
   const raw=localStorage.getItem(key);
   if(!raw)throw Error();
   if(raw===str()){lastSaved=raw;saveIssue='';updateStatus();return}
   const plan=previewImport(JSON.parse(raw));
   if(plan)plan.latest=raw
  }catch{toast('복구본을 읽을 수 없어.')}
  return;
 case 'files':popup('내 방 저장 · 열기',exportWarning()+saveNotice()+act('slots','내 배치 보관함','wide hot')+act('json','편집용 파일 저장 (.json)','wide solid')+act('load','저장한 배치 열기')+act('png','현재 화면을 PNG로 저장','wide hot')+(recoveryAvailable()?'<hr>'+act('recover','이전 배치 복구')+'<small>전체 비우기, 샘플 복원, 불러오기 직전의 배치 한 개를 보관해.</small>':''));return;
 case 'load':if(!drag)$('#loadFile').click();return;
 case 'applyImport':
  if(!importPlan)return;
  if(importPlan.storageSource){
   const source=importPlan.storageSource;
   try{
    if(localStorage.getItem(source.key)!==source.raw)return toast('배치가 변경됐어. 파일을 다시 열어 줘.')
   }catch{return toast('복구본을 읽을 수 없어.')}
  }
  if(importChanged(importPlan))return toast('배치가 변경됐어. 파일을 다시 열어 줘.');
  if(restoreError){
   const before=str();
   state=validate(importPlan.data);selected=0;mode='catalog';fit();doorOpen=false;openDrawer=false;measures=[];
   finish(before,true);
   return toast('원본 보호 중 · 저장 확인을 열어 줘.')
  }
  if(!replaceLayout(validate(importPlan.data),importPlan.latest)){updateStatus();return}
  toast('배치를 불러왔어 · Ctrl+Z로 복구 가능');return;
 case 'confirmed-json':download(new Blob([str()],{type:'application/json'}),'TinyLease.json');return;
 case 'png':case 'json':
 if(exportWarning())return popup('적용한 배치만 저장할까?',exportWarning()+act('confirmed-'+cmd,'그대로 저장','wide solid')+act('close','돌아가기'));
 return command('confirmed-'+cmd);
 case 'confirmed-png':capture();return;
 case 'help':popup('TinyLease 사용법','<p>① 방 설정에서 가로와 세로, 문 위치를 입력해. 단위는 cm야.</p><p>② 가구를 누르면 추가돼. 놓인 가구를 선택해 크기를 바꾸고 드래그로 옮겨 봐.</p><p>③ 빨간 경고를 누르면 간섭 원인이 표시돼. 가구 앞쪽의 점선은 서랍을 끝까지 빼는 공간이야.</p><p>R 회전 · Delete 삭제 · 방향키는 평면도 기준 이동 · Esc 드래그 취소 · Shift + 방향키 1cm · Ctrl+D 복제 · Ctrl+Z 취소 · Ctrl+Y 다시 실행</p><p>빈 곳 드래그로 회전, 우클릭 드래그로 이동, 휠로 확대. ⌂ 버튼으로 시점을 초기화해.</p><small>Y Labs · TinyLease 0.27 · 배치는 참고용이며 구매 전 실측이 필요해.</small>');return;
 default:return
 }
 refresh()
}
document.addEventListener('click',e=>{
 let b=e.target.closest('button');if(!b)return;let v=b.dataset;
 if(v.measure&&mode==='measureFurniture'){measureItem(+v.measure);if(measureIds.length===2)panel.scrollTop=0;return}if(v.act)command(v.act);if(v.type)add(v.type);if(v.id){modal.close();select(+v.id)}
 if(v.color&&!current()?.locked){let f=$('#editForm');f.elements.color.value=v.color;rememberField(current(),"color",v.color);showDraft(current());f.requestSubmit()}
});
panel.onchange=e=>{if(e.target.id==='snap')snap=+e.target.value};
panel.onsubmit=e=>{
 e.preventDefault();let f=e.target,v=Object.fromEntries(new FormData(f));
 if(f.id==='roomForm'){
 let r={w:+v.w,d:+v.d,door:{width:+v.width,offset:+v.offset,wall:v.wall,flip:v.flip==='1'}};
 try{validate({room:r,items:[]})}catch{return toast('문 너비와 시작 위치를 방 크기에 맞춰 줘')}
 const {moved,problems}=previewRoom(r);
 if(crossesLockedItem(r))return toast('잠긴 가구가 벽에 걸려. 먼저 잠금을 풀어 줘.');
 if(!moved.length&&!problems.length){applyRoom(r);return}
 pendingRoom=r;
 const names=moved.map(a=>catalog[a.type][0]+' '+a.id).join(', ');
 popup('방 설정 변경 미리보기','<p>'+r.w+' × '+r.d+' cm · 자동 이동 '+moved.length+'개</p>'+
 (names?'<small>'+names+'</small>':'')+'<h3>간섭 '+issues.length+'건 → '+problems.length+'건</h3>'+
 problems.slice(0,4).map(e=>'<p class="bad alert">'+explain(e,r)+'</p>').join('')+
 (problems.length>4?'<p>외 '+(problems.length-4)+'건</p>':'')+
 act('applyRoom','변경 적용','solid wide')+act('close','돌아가기'))
 }else{let a=current();if(!a)return;let edit={...a};for(let [k,s] of Object.entries(v))edit[k]=k==='color'?s:+s;
 if(edit.pull>edit.d)return toast('서랍 길이는 가구 깊이 이하여야 해');
 const plan=previewEdit(a,edit);
 if(!plan.moved&&!plan.added.length)return applyEdit(plan);
 pendingEdit=plan;
 const {next,added}=plan;
 popup('가구 변경 미리보기','<p>'+catalog[a.type][0]+' · '+next.w+' × '+next.d+' × '+next.h+' cm</p>'+
 (plan.moved?'<p>벽에 맞춰 중심을 X '+next.x+', Y '+next.z+' cm로 옮겨.</p>':'')+
 '<h3>새 간섭 '+added.length+'건</h3>'+added.map(e=>'<p class="bad alert">'+(e.kind==='wall'&&oversize(next)?oversize(next).text:explain(e))+'</p>').join('')+
 act('applyEdit','변경 적용','solid wide')+act('close','돌아가기'))}
};
$('#loadFile').onchange=async e=>{
 const request=++importRequest,f=e.target.files[0];e.target.value='';pendingImport=null;
 if(!f||drag||modal.open)return;
 const before=importSnapshot();
 try{
  if(f.size>150000)throw Error();
  const text=await f.text();
  if(request!==importRequest||modal.open)return;
  if(importChanged(before))return toast('배치가 변경됐어. 파일을 다시 열어 줘.');
  previewImport(JSON.parse(text))
 }catch{if(request===importRequest)toast('올바른 TinyLease 배치 파일인지 확인해 줘')}
};







