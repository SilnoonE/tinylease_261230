/* TinyLease architectural model. Coordinates and all finish dimensions in cm. */
function makeShell(room) {
  const T=THREE, shell=new T.Group(), {w,d,door}=room, H=245, thick=10;
  const mats=new Map(), unit=new T.BoxGeometry(1,1,1);
  let seed=21875;
  function rand(){ seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296 }
  function mat(c){
    if(typeof c!=='string')return c;
    if(!mats.has(c)) mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.86}));
    return mats.get(c);
  }
  function mesh(g,geo,c,x,y,z,shadow=true){
    const o=new T.Mesh(geo,mat(c));
    o.position.set(x,y,z); o.castShadow=shadow; o.receiveShadow=true;
    g.add(o);return o;
  }
  function box(g,c,x,y,z,a,b,e,shadow=true){
    if(Math.min(a,b,e)<=.0001)return;
    const o=mesh(g,unit,c,x,y,z,shadow);o.scale.set(a,b,e);return o;
  }
  function texture(n,m,draw){
    const el=document.createElement('canvas');el.width=n;el.height=m;
    draw(el.getContext('2d'),n,m);
    const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace; tex.anisotropy=4;return tex;
  }
  // One tiled mesh keeps even the largest layouts inexpensive to rotate.
  const floorTex=texture(1536,1024,(c,W,H)=>{
    c.fillStyle='#996e49';c.fillRect(0,0,W,H);
    const tones=['#d9ae81','#dfb88e','#deb186','#e6be92','#e3bb94','#d6aa80','#e4b789','#dfb48c'];
    for(let row=0;row<16;row++){
      let y=row*64, offset=((row*173)%512), first=rand();
      for(let i=-1;i<3;i++){
        const x=i*512+offset;
        c.fillStyle=tones[Math.floor((i===2?first:rand())*tones.length)];
        c.fillRect(x+.8,y+.9,510.6,62.9);
        const ripple=rand()*6;
        for(let j=0;j<44;j++){
          const yy=y+rand()*57+3, start=x+rand()*250, len=rand()*240;
          c.beginPath();c.moveTo(start,yy);
          c.bezierCurveTo(start+len*.35,yy-ripple*.5,start+len*.7,yy+ripple*.5,start+len,yy);
          c.strokeStyle=rand()>.55?'rgba(113,64,28,.12)':'rgba(255,243,221,.22)';
          c.lineWidth=.6+rand()*1.6;c.stroke();
        }
        c.fillStyle='rgba(255,245,210,.40)';c.fillRect(x+1,y+1,510,1.25);
      }
    }
  });
  floorTex.wrapS=floorTex.wrapT=T.RepeatWrapping;
  floorTex.repeat.set(w/456,d/304);
  box(shell,'#99816b',(w-thick)/2,-12,(d-thick)/2,w+thick-3,6,d+thick-3);
  box(shell,'#d3ac85',(w-thick)/2,-5,(d-thick)/2,w+thick,10,d+thick);
  box(shell,'#e9c99f',(w-thick)/2,-1,(d-thick)/2,w+thick,1.9,d+thick);
  const boards=mesh(shell,new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({map:floorTex,roughness:.82}),w/2,.025,d/2,false);
  boards.rotation.x=-Math.PI/2;

  function art(g,x,y,size){
    const print=texture(384,512,(c,W,H)=>{
      c.fillStyle='#fff6df';c.fillRect(0,0,W,H);
      c.fillStyle='#e9d5af';c.fillRect(26,28,332,456);
      c.beginPath();c.arc(229,151,72,0,Math.PI*2);c.fillStyle='#d4643e';c.fill();
      c.fillStyle='#8da487';c.beginPath();c.moveTo(26,225);c.bezierCurveTo(170,224,186,410,358,386);c.lineTo(358,484);c.lineTo(26,484);c.fill();
      c.fillStyle='#38594f';c.beginPath();c.moveTo(26,464);c.bezierCurveTo(180,451,165,280,358,249);c.lineTo(358,484);c.lineTo(26,484);c.fill();
      c.fillStyle='#d99e52';c.beginPath();c.moveTo(26,347);c.bezierCurveTo(174,366,136,436,285,484);c.lineTo(26,484);c.fill();
    });
    box(g,'#815330',x,y,2,size+4,size*4/3+4,4);
    mesh(g,new T.PlaneGeometry(size,size*4/3),new T.MeshStandardMaterial({map:print}),x,y,4.1,false);
  }
  function curtain(g,x,side,width){
    const geo=new T.PlaneGeometry(width,202,40,5);
    const p=geo.attributes.position;
    for(let i=0;i<p.count;i++){
      const a=p.getX(i)/width+.5, t=.5-p.getY(i)/202;
      const wave=Math.sin(a*7*Math.PI);
      p.setXYZ(i,side*a*width*(.84+.2*t-.1*Math.sin(t*Math.PI)),p.getY(i)+t*wave*.9,wave*2.6+Math.cos(3*t)*.6);
    }
    p.needsUpdate=true;geo.computeVertexNormals();
    mesh(g,geo,new T.MeshStandardMaterial({color:'#eee4ce',roughness:.93,side:T.DoubleSide}),x,119,10);
  }
  function windowBay(g,l,r){
    const a=r-l, cx=(l+r)/2;
    const sky=texture(512,256,(c,W,H)=>{
      const grad=c.createLinearGradient(0,0,0,H);grad.addColorStop(0,'#aed7ef');grad.addColorStop(1,'#fcf9e7');
      c.fillStyle=grad;c.fillRect(0,0,W,H);
      for(let i=0;i<2;i++){
        c.fillStyle=i?'#bbd3d0':'#ccdde1';
        c.beginPath();c.moveTo(0,H);
        for(let j=0;j<=W;j++)c.lineTo(j,169+33*i+15*Math.cos(.025*j+i)+8*Math.sin(.05*j-i));
        c.lineTo(W,H);c.fill();
      }
    });
    mesh(g,new T.PlaneGeometry(a,131),new T.MeshBasicMaterial({map:sky,side:T.DoubleSide,toneMapped:false}),cx,141.5,-5,false);
    for(const t of [l,r])box(g,'#fffbef',t,141,0,6,138,12);
    for(const y of [76,207])box(g,'#fffbef',cx,y,0,a+6,6,12);
    for(let i=1;i<3;i++)box(g,'#fff9e8',l+i*a/3,141,-1.4,3.7,128,6);
    box(g,'#fff9e8',cx,166,-1.6,a,3,6);
    box(g,'#bf9061',cx,72,2,a+17,4,21);
    box(g,'#886447',cx,224,9,a+32,2,2.2);
    for(const [x,dir] of [[l-12,1],[r+12,-1]]){
      curtain(g,x,dir,Math.min(47,a*.22+6));
      for(let i=0;i<5;i++)box(g,'#d1b996',x+i*dir*(a*.036+1),222,9,1.4,6,1.4);
    }
  }
  function wall(name,length){
    const g=new T.Group();shell.add(g);g.userData.wall=name;
    // Local X runs toward the corner for the left wall; both interior faces are +Z.
    if(name==='left'){g.rotation.y=Math.PI/2;g.position.z=d;}
    let spans=[[0,length]];
    function panel(l,r,b,t){
      box(g,name==='left'?'#f6f1e7':'#ece9de',(l+r)/2,(b+t)/2,-thick/2,r-l,t-b,thick);
    }
    if(door.wall===name){
      const l=name==='left'?length-door.offset-door.width:door.offset,r=l+door.width;
      spans=[[0,l],[r,length]];
      panel(l,r,208,H);
      const trimL=Math.max(0,l-4),trimR=Math.min(length,r+4); box(g,'#c8a277',(trimL+trimR)/2,211,1,trimR-trimL,6,4);
      if(l>=4)box(g,'#c8a277',l-2,104,1,4,208,4);
      if(r+4<=length)box(g,'#c8a277',r+2,104,1,4,208,4);
    }
    const biggest=spans.reduce((a,b)=>a[1]-a[0]>b[1]-b[0]?a:b);
    for(const span of spans){
      const [l,r]=span,len=r-l,x=(l+r)/2;
      if(len<=0)continue;
      if(span===biggest&&name==='back'&&len>=138){
        const a=Math.min(250,len-50,len*.68);
        panel(l,x-a/2,0,H);panel(x+a/2,r,0,H);
        panel(x-a/2,x+a/2,0,76);panel(x-a/2,x+a/2,207,H);
        windowBay(g,x-a/2,x+a/2);
      }else{
        panel(l,r,0,H);
        if(span===biggest&&len>68) art(g,x,153,Math.min(64,len*.62));
      }
      box(g,'#ede0cb',x,5,1,len,10,2);
      box(g,'#fffbef',x,10.5,1,len,1,2.6);
    }
    box(g,'#f8f4ec',length/2,H+.6,-5,length,1.2,10);
    if(name==='left')box(g,'#f6f1e7',length+5,(H+1.2)/2,-5,10,H+1.2,10);
  }
  wall('back',w);wall('left',d);
  return shell;
}

