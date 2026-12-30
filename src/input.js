canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointerdown=e=>{
 if(drag)return;document.activeElement?.blur?.();let x=e.offsetX,y=e.offsetY,p=unpoint(x,y);
 if(mode==='measureFurniture'&&e.button===0){measureItem(hit(x,y));return}
 if(mode==='measure'&&e.button===0){if(measures.length===2)measures=[];measures.push({x:clamp(Math.round(p.x),0,state.room.w),z:clamp(Math.round(p.z),0,state.room.d)});refresh();return}
 let id=mode!=='room'&&e.button===0?hit(x,y):0;
 if(id&&id!==selected)select(id);
 let a=id&&current();
 if(a?.locked)return;
 drag={pointer:e.pointerId,x,y,p,a,ix:a?.x,iz:a?.z,angle,elevation,panX,panY,pan:e.button!==0||flat,old:str(),moved:false};
 canvas.setPointerCapture(e.pointerId)
};
canvas.onpointermove=e=>{
 let b=drag;if(!b||e.pointerId!==b.pointer)return;
 let dx=e.offsetX-b.x,dy=e.offsetY-b.y;if(!b.moved&&Math.hypot(dx,dy)<3)return;b.moved=true;
 if(b.a){let p=unpoint(e.offsetX,e.offsetY),a=b.a,g=e.shiftKey?1:snap;a.x=Math.round((b.ix+p.x-b.p.x)/g)*g;a.z=Math.round((b.iz+p.z-b.p.z)/g)*g;limit(a);issues=Geo.check(state.room,state.items);updateStatus()}
 else if(b.pan){panX=b.panX+dx;panY=b.panY+dy}else{angle=b.angle-dx*.39;elevation=clamp(b.elevation+dy*.28,18,83)}
 schedule()
};
function cancelDrag(){
 const b=drag;if(!b)return;
 drag=null;
 if(b.a){b.a.x=b.ix;b.a.z=b.iz}
 angle=b.angle;elevation=b.elevation;panX=b.panX;panY=b.panY;
 if(canvas.hasPointerCapture?.(b.pointer))canvas.releasePointerCapture(b.pointer);
 refresh()
}
window.onblur=cancelDrag;
canvas.onlostpointercapture=canvas.onpointercancel=e=>{if(drag?.pointer===e.pointerId)cancelDrag()};
canvas.onpointerup=e=>{let b=drag;if(!b||e.pointerId!==b.pointer)return;drag=null;if(b.a&&b.moved)finish(b.old);else if(!b.moved&&!b.a&&mode==='edit')select(0)};
canvas.onwheel=e=>{e.preventDefault();if(drag)return;let z=clamp(zoom*Math.exp(-e.deltaY*.0013),.5,4);let x=e.offsetX-ww/2,y=e.offsetY-hh/2;panX=x-(x-panX)*z/zoom;panY=y-(y-panY)*z/zoom;zoom=z;schedule()};
window.onkeydown=e=>{
 if(drag){
  if(e.key==='Escape'){e.preventDefault();cancelDrag()}
  else if((e.ctrlKey||e.metaKey)&&['s','d','z','y'].includes(e.key.toLowerCase()))e.preventDefault();
  return
 }
 const ctrl=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
 if(ctrl&&k==='s'){
  e.preventDefault();
  if(!modal.open)command('json');
  return
 }
 if(modal.open||/INPUT|SELECT/.test(e.target.tagName))return;
 let cmd=(ctrl?{z:e.shiftKey?'redo':'undo',y:'redo',d:'copy'}:{r:'rotate',delete:'remove',escape:'catalog'})[k];
 if(cmd){e.preventDefault();command(cmd);return}
 let a=current(),off={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
 if(a&&off){e.preventDefault();if(a.locked)return toast('먼저 가구 잠금을 풀어 줘.');let g=e.shiftKey?1:snap;change(()=>{a.x+=off[0]*g;a.z+=off[1]*g;limit(a)})}
};
init3();refresh();new ResizeObserver(schedule).observe(view);
if(!renderer)toast('이 환경에서는 평면도로 시작해');else if(restoreError)toast('이전 파일을 열 수 없어 샘플로 시작해');

