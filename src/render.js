const sceneCanvas=$('#scene'),V=THREE.Vector3,world=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,1,12000),ray=new THREE.Raycaster(),models=new Map(),thumbs={};
let renderer,house,houseKey='',sun,doorLeaf,ww,hh,dpr,scale,ox,oy,co,si,se,ce,floorY=0;
function light(s){s.add(new THREE.HemisphereLight(0xffffff,0xffe1c2,1.85));let l=new THREE.DirectionalLight(0xffedd4,2.05);l.position.set(350,700,500);s.add(l,l.target);return l}
function dispose3(o){let resources=new Set;o.traverse(c=>{if(c.geometry)resources.add(c.geometry);if(c.material)for(let m of [c.material].flat()){resources.add(m);if(m.map)resources.add(m.map)}});resources.forEach(x=>x.dispose());o.removeFromParent()}
function init3(){
 try{
 renderer=new THREE.WebGLRenderer({canvas:sceneCanvas,antialias:true,alpha:true,preserveDrawingBuffer:true});renderer.setClearColor(0,0);
 sun=light(world);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.9;sun.shadow.bias=-.00015;
 let t=new THREE.Scene();light(t);renderer.setSize(384,220,false);
 for(let type of Object.keys(catalog)){
 let a=piece(type,0,0),model=makeModel(a);serial--;t.add(model);let cam=new THREE.OrthographicCamera(-1,1,1,-1,1,3000);
 let target=new V(0,a.h*.48,0);cam.position.set(330,275,650).add(target);cam.lookAt(target);let h=Math.max((a.w+.42*a.d)*.64,(a.h+.38*a.d+.16*a.w)*1.03);
 Object.assign(cam,{left:-h*.875,right:h*.875,top:h/2,bottom:-h/2});cam.updateProjectionMatrix();renderer.render(t,cam);thumbs[type]=sceneCanvas.toDataURL();dispose3(model)}
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 }catch(e){console.warn(e);flat=true;renderer=null}
}
function doorPose(){let q=Geo.door(state.room);return {...q,dx:doorOpen?q.bx:q.ax,dz:doorOpen?q.bz:q.az}}
function render3(){
 let r=state.room,k=JSON.stringify(r);if(k!==houseKey){if(house)dispose3(house);house=makeShell(r);world.add(house);houseKey=k;
 if(doorLeaf)dispose3(doorLeaf);doorLeaf=new THREE.Group();world.add(doorLeaf);
 for(let [w,h,d,c,x,y,z] of [[r.door.width,198,3,0xc99160,r.door.width/2,99,0],[4,5,11,0x805330,r.door.width-9,96,0]]){let m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color:c}));m.position.set(x,y,z);doorLeaf.add(m)}
 let span=Math.max(r.w,r.d,350);sun.target.position.set(r.w/2,0,r.d/2);sun.position.copy(sun.target.position).add(new V(.48,1,.46).multiplyScalar(span*1.5));let sc=sun.shadow.camera;Object.assign(sc,{left:-span,right:span,top:span,bottom:-span,near:1,far:span*4});sc.updateProjectionMatrix()
 }
 house.children.forEach(c=>{if(c.userData.wall)c.visible=c.userData.wall==='left'?si>-.04:co>-.04});
 let q=doorPose();doorLeaf.position.set(q.x,0,q.z);doorLeaf.rotation.y=-Math.atan2(q.dz,q.dx);doorLeaf.traverse(c=>{if(!c.material)return;c.material.transparent=true;c.material.opacity=doorOpen?.7:.18;c.material.depthWrite=false});
 for(let [id,m] of models)if(!state.items.some(a=>a.id===id)){dispose3(m);models.delete(id)}
 for(let a of state.items){let m=models.get(a.id),key=[a.type,a.w,a.h,a.d,a.color,a.pull].join();if(!m||m.userData.key!==key){if(m)dispose3(m);m=makeModel(a);m.userData.key=key;models.set(a.id,m);world.add(m);m.traverse(c=>{c.userData.itemId=a.id})}
 m.position.set(a.x,a.type==='rug'?0:0.4,a.z);m.rotation.y=rad(a.rot);m.traverse(c=>{if(c.userData.drawer)c.position.z=selected===a.id&&openDrawer?c.userData.pull:0})
 }
 let mid=new V(r.w/2,floorY,r.d/2);camera.position.copy(mid).add(new V(si*ce,se,co*ce).multiplyScalar(4000));camera.lookAt(mid);
 Object.assign(camera,{left:(-ww/2-panX)/scale,right:(ww/2-panX)/scale,top:(hh/2+panY)/scale,bottom:(-hh/2+panY)/scale});camera.updateProjectionMatrix();
 renderer.render(world,camera)
}
function point(x,z,h=0){return [ox+(x*co-z*si)*scale,oy+((x*si+z*co)*se-h*ce)*scale]}
function unpoint(x,y){let a=(x-ox)/scale,b=(y-oy)/(scale*se);return {x:a*co+b*si,z:b*co-a*si}}
function shape(pts,fill,stroke,width=1.6,close=true){ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));if(close)ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke()}}
function box2(b,fill,line,width=1.6,h=0){shape([point(b.x1,b.z1,h),point(b.x2,b.z1,h),point(b.x2,b.z2,h),point(b.x1,b.z2,h)],fill,line,width)}
const labelFont='600 12px "Segoe UI","Malgun Gothic"';
function canvasText(s){return typeof localizeText==='function'?localizeText(s):s}
function labelWidth(s){ctx.font=labelFont;return ctx.measureText(canvasText(s)).width+16}
let occupiedLabels=[];
function label(x,y,s,bg='#193747e8',fg='white'){
 const w=labelWidth(s);ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillStyle=bg;ctx.beginPath();ctx.roundRect(x-w/2,y-11,w,22,7);ctx.fill();
 ctx.fillStyle=fg;ctx.fillText(canvasText(s),x,y);
 occupiedLabels.push({x,y,w})
}
function labelSpot(x,y,w,priority,occupied,width,height){
 if(w+4>width||height<26||x<0||x>width||y<0||y>height)return null;
 const cx=clamp(x,w/2+2,width-w/2-2),cy=clamp(y,13,height-13);
 const offsets=priority?[0,-27,27,-54,54,-81,81]:[0];
 for(const offset of offsets){
  const ty=cy+offset;
  if(ty<13||ty>height-13)continue;
  if(!occupied.some(b=>Math.abs(b.x-cx)<(b.w+w)/2+4&&Math.abs(b.y-ty)<25))return {x:cx,y:ty};
 }
 return null
}
function drawItemLabels(labels){
 labels.sort((a,b)=>b.priority-a.priority);
 for(const {x,y,text,bg,priority} of labels){
  const pos=labelSpot(x,y,labelWidth(text),priority>1,occupiedLabels,ww,hh);
  if(!pos)continue;
  if(Math.abs(pos.y-y)>12)shape([[x,y],[pos.x,pos.y-Math.sign(pos.y-y)*11]],null,bg,1.5,false);
  label(pos.x,pos.y,text,bg)
 }
}
function dimension(a,b,text,color='#fff',offset=0){let dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,u=-dy/l,v=dx/l;let p=a=>[a[0]+offset*u,a[1]+offset*v];a=p(a);b=p(b);shape([a,b],null,color,2,false);for(let [x,y] of [a,b])shape([[x-5*u,y-5*v],[x+5*u,y+5*v]],null,color,2,false);label((a[0]+b[0])/2,(a[1]+b[1])/2,text)}
function projected(a){return point(a.x,a.z)}
function draw(){
 occupiedLabels=[];const labels=[];dirty=false;ww=view.clientWidth;hh=view.clientHeight;if(ww<=1||hh<=1)return;dpr=Math.min(devicePixelRatio,2);
 if(canvas.width!==Math.round(ww*dpr)||canvas.height!==Math.round(hh*dpr)){canvas.width=Math.round(ww*dpr);canvas.height=Math.round(hh*dpr);if(renderer){renderer.setPixelRatio(dpr);renderer.setSize(ww,hh,false)}}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,ww,hh);let r=state.room,w=r.w,d=r.d;
 si=flat?0:Math.sin(rad(angle));co=flat?1:Math.cos(rad(angle));se=flat?1:Math.sin(rad(elevation));ce=flat?0:Math.cos(rad(elevation));floorY=flat?0:114;
 scale=zoom*Math.min((ww-72)/(Math.abs(co)*w+Math.abs(si)*d+22),(hh-82)/((Math.abs(si)*w+Math.abs(co)*d+22)*se+265*ce));scale=Math.max(scale,.025);
 ox=ww/2+panX-(w*co-d*si)*scale/2;oy=hh/2+panY+floorY*ce*scale-(w*si+d*co)*se*scale/2;
 sceneCanvas.hidden=flat;sceneCanvas.style.display=flat?'none':'block';
 if(!flat)render3();else{
 ctx.shadowColor='#1b364855';ctx.shadowBlur=25;box2({x1:0,z1:0,x2:w,z2:d},'#fbf7ec','#514a42',6);ctx.shadowBlur=0;
 for(let i=50;i<w;i+=50)shape([point(i,0),point(i,d)],null,'#7772',1,false);
 for(let j=50;j<d;j+=50)shape([point(0,j),point(w,j)],null,'#7772',1,false)
 }
 let q=doorPose(),arc=[point(q.x,q.z)],danger=issues.some(e=>e.kind==='door'),doorColor=danger?badColor:'#206980';
 for(let t=0;t<=40;t++){let a=t*Math.PI/80;arc.push(point(q.x+q.r*(q.ax*Math.cos(a)+q.bx*Math.sin(a)),q.z+q.r*(q.az*Math.cos(a)+q.bz*Math.sin(a))))}
 shape(arc,doorColor+'29',doorColor,2);shape([arc[0],point(q.x+q.r*q.dx,q.z+q.r*q.dz)],null,doorColor,5,false);
 for(let a of [...state.items].sort((a,b)=>(b.type==='rug')-(a.type==='rug'))){
 let b=Geo.rect(a),sel=a.id===selected,errs=issuesFor(a.id),bad=errs.length>0,dr=Geo.drawer(a),dc=errs.some(e=>e.kind==='drawer'&&e.ids[0]===a.id)?badColor:'#167181';
 if(flat){box2(b,a.color+(a.type==='rug'?'55':'ee'),'#604e3e',1.3);let l=Math.min(a.w,a.d)*.33;shape([point(a.x,a.z),point(a.x+Math.sin(rad(a.rot))*l,a.z+Math.cos(rad(a.rot))*l)],null,'#fff9',3,false)}
 if(dr&&(sel||dc===badColor||flat)){ctx.setLineDash([5,4]);box2(dr,dc+'33',dc,2);ctx.setLineDash([])}
 if(sel||bad)box2(b,bad?'#ff34273f':'#d8faff32',bad?badColor:'#fff',3);
 if(bad||sel||flat&&Math.min(a.w,a.d)*scale>40){
  const [x,y]=point(a.x,a.z,flat?0:Math.min(68,a.h*.55));
  labels.push({x,y,text:(bad?'! ':'')+(a.locked?'◆ ':'')+catalog[a.type][0]+(sel?'  '+a.w+' × '+a.d:''),bg:bad?'#bd2b22':sel?'#b9500c':'#233a46c9',priority:sel?3:bad?2:a.type==='rug'?0:1})
 }
 }
 dimension(point(0,d),point(w,d),(w/100).toFixed(2)+' m','#fff',24);dimension(point(w,0),point(w,d),(d/100).toFixed(2)+' m','#fff',-24);
 if(mode==='measure'){for(let p of measures){ctx.fillStyle='#f3781e';ctx.beginPath();ctx.arc(...projected(p),5,0,7);ctx.fill()}if(measures.length===2){let [a,b]=measures;dimension(projected(a),projected(b),Math.hypot(a.x-b.x,a.z-b.z).toFixed(1)+' cm','#ef701c')}}
 if(mode==='measureFurniture'){
  const [a,b]=measuredPair();
  for(const item of [a,b])if(item)box2(Geo.rect(item),'#ff8e242c','#b9500c',3);
  if(b){
   const gap=Geo.distanceBetween(a,b),blockers=measuredBlockers();
   for(const o of blockers)box2(Geo.rect(o),'#ff352b40',badColor,2);
   const stroke=blockers.length||gap.overlap?'#ae2820':'#b9500c';
   const u=projected(gap.start),v=projected(gap.end);
   shape([u,v],null,'#fff',6,false);shape([u,v],null,stroke,3,false);
   for(const [x,y] of [u,v]){ctx.fillStyle=stroke;ctx.beginPath();ctx.arc(x,y,5,0,7);ctx.fill()}
   label(clamp((u[0]+v[0])/2,55,ww-55),clamp((u[1]+v[1])/2-20,13,hh-13),gap.overlap?'바닥 면적 겹침':gap.distance.toFixed(1)+' cm',stroke)
  }
 }
 drawItemLabels(labels)
}
function schedule(){if(!dirty){dirty=true;requestAnimationFrame(draw)}}
function hit(x,y){
 if(!flat){ray.setFromCamera({x:x/ww*2-1,y:1-y/hh*2},camera);let found=ray.intersectObjects([...models.values()],true)[0];if(found)return found.object.userData.itemId}
 let p=unpoint(x,y);return [...state.items].reverse().sort((a,b)=>(a.type==='rug')-(b.type==='rug')).find(a=>{let b=Geo.rect(a);return p.x>=b.x1&&p.x<=b.x2&&p.z>=b.z1&&p.z<=b.z2})?.id||0
}
