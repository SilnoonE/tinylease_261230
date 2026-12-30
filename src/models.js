// TinyLease furniture. Coordinates within each design are centimetres at its
// nominal size. A single transform scales the complete design to the user's
// measurements, including the front panel and its travel.
function makeModel(item) {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  root.name = item.type;
  const sizes = {
    bed:[150,205,95], sofa:[185,85,85], desk:[120,60,75], chair:[50,50,84],
    dresser:[90,48,82], wardrobe:[110,60,190], table:[80,80,42],
    plant:[60,60,125], rug:[190,140,1], lamp:[52,52,153], shelf:[90,30,155], tv:[125,30,80]
  };
  const [W,D,H] = sizes[item.type] || [100,100,100];
  body.scale.set(item.w/W,item.h/H,item.d/D);
  const ink=0x2d3032, walnut=0x795037, cream=0xfff5df, brass=0xc79c55;
  const base=item.color || 0xd4a77e;
  const mix=(a,b,t)=>new THREE.Color(a).lerp(new THREE.Color(b),t);
  const dark=mix(base,0x180f0a,.30), light=mix(base,0xfff7e4,.11);
  const materials=new Map();
  function put(g,c,x,y,z,parent=body) {
    const key=new THREE.Color(c).getHexString();
    if(!materials.has(key)) materials.set(key,new THREE.MeshStandardMaterial({
      color:c,roughness:c===brass ? .39 : .84,metalness:c===brass ? .55 : 0
    }));
    const mesh=new THREE.Mesh(g,materials.get(key));
    mesh.position.set(x,y,z);
    mesh.castShadow=mesh.receiveShadow=true;
    parent.add(mesh);
    return mesh;
  }
  // A rounded box is the constant-distance surface around a smaller box.
  // Keep the panels planar and give only the bevels curved normals.
  function box(x,y,z,w,h,d,c,r=0,parent=body) {
    r=Math.min(r,w*.49,h*.49,d*.49);
    const n=r>3?5:r>0?3:1;
    const g=new THREE.BoxGeometry(w,h,d,n,n,n);
    if(r>0) {
      const p=g.attributes.position, norm=g.attributes.normal;
      const inner=new THREE.Vector3(w/2-r,h/2-r,d/2-r),lo=inner.clone().negate();
      const a=new THREE.Vector3(),b=new THREE.Vector3();
      for(let i=0;i<p.count;i++){
        a.fromBufferAttribute(p,i);
        b.copy(a).clamp(lo,inner);
        a.sub(b).normalize();
        norm.setXYZ(i,a.x,a.y,a.z);
        b.addScaledVector(a,r);
        p.setXYZ(i,b.x,b.y,b.z);
      }
    }
    return put(g,c,x,y,z,parent);
  }
  const tube=(x,y,z,t,b,h,c,n=24)=>put(new THREE.CylinderGeometry(t,b,h,n),c,x,y,z);
  function rod(start,end,r,c,tip=r){
    const a=new THREE.Vector3(...start),b=new THREE.Vector3(...end);
    const center=a.clone().lerp(b,.5);
    const m=tube(center.x,center.y,center.z,tip,r,a.distanceTo(b),c,10);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.sub(a).normalize());
    return m;
  }
  function oval(x,y,z,w,h,d,c){
    const m=put(new THREE.SphereGeometry(1,16,10),c,x,y,z);
    m.scale.set(w/2,h/2,d/2);return m;
  }
  const both=[-1,1];
  function feet(x,z,h,r,c=walnut) {
    for(const i of both)for(const j of both)tube(x*i,h/2,z*j,r+1,r,h,c,10);
  }
  function drawer(y,w,h,front) {
    const slide=new THREE.Group();
    body.add(slide);
    slide.userData.drawer=true;
    slide.userData.pull=Math.max(0,Number(item.pull)||0)*D/item.d;
    slide.position.z=slide.userData.pull*Math.min(1,Math.max(0,+item.open||0));
    const extent=Math.min(D-4,Math.max(D*.80,slide.userData.pull));
    const inner=mix(base,walnut,.45);
    box(0,y,front-4,w,h,3,base,.65,slide);
    box(0,y,front-1.3,w*.24,1.6,2.6,ink,.6,slide);
    box(0,y-h*.39,front-4-extent/2,w-2,1.5,extent,inner,0,slide);
    for(const i of both)box(i*(w/2-1.8),y,front-4-extent/2,1.6,h*.82,extent,inner,0,slide);
    box(0,y,front-3-extent,w-2,h*.82,1.6,inner,0,slide);
  }
  function books(x,y,z,s=1){
    [0xb24a30,0x526458,cream].forEach((c,i)=>{
      const b=box(x,y+(1.55+i*3.1)*s,z,(22-i)*s,3*s,(16-i)*s,c,.35);
      b.rotation.y=(i-1)*.16;
    });
  }
  function pot(x,y,z,s=1,bloom=base){
    const C=mix(bloom,0x748246,.46);
    tube(x,y+12*s,z,16*s,12*s,24*s,0xc78964);
    tube(x,y+23*s,z,17*s,17*s,4*s,0xde9e77);
    tube(x,y+25*s,z,15*s,15*s,s,0x513c2d);
    for(let i=0;i<11;i++){
      const a=i*2.4, l=(18-i*.99)*s;
      const p=[x+Math.cos(a)*l,y+(45+i*6.25)*s,z+Math.sin(a)*l];
      rod([x,y+24*s,z],p,.67*s,0x547344);
      const leaf=oval(...p,(16-i*.45)*s,33*s,5*s,mix(C,0x15391c,.20+i%4*.14));
      leaf.rotation.order='YXZ';
      leaf.rotation.y=Math.PI/2-a;
      leaf.rotation.x=1.2-i*.082;
    }
  }
  switch(item.type){
    case 'bed':
      feet(65,91,12,3);
      box(0,19,0,150,19,205,dark,4);
      box(0,51,-96,150,88,13,base,5);
      box(0,35,5,145,17,193,0xfff6e5,6);
      box(0,45,26,149,14,152,mix(base,cream,.60),6);
      box(0,52,-40,148,7,22,cream,3);
      for(const i of both){
        const p=box(i*35,55,-68,65,21,37,cream,10);
        p.rotation.set(.29,i*.055,-i*.04);
      }
      // Rust-coloured woven runner drapes down both sides.
      box(0,53.8,55,150,4,49,0xc56b39,1.9);
      for(const i of both){
        box(i*73.6,42,55,2.8,24,49,0xb85e36,1.3);
        box(0,55.9,55+i*21,146,.32,1,0xf3c7a1);
      }
      break;
    case 'sofa':
      feet(82,32,13,2.2);
      box(0,20,0,183,19,84,dark,4);
      box(0,50,-36,182,64,13,base,5);
      for(const i of both){
        box(84*i,37,0,17,48,85,base,5);
        box(37.8*i,35,6,75,17,71,base,6);
        box(37.8*i,62,-23,75,45,19,base,7).rotation.x=-.15;
        const p=box(i*54,55,1,34,33,14,i<0?cream:0xd67539,6);
        p.rotation.set(-.29,-i*.38,-i*.18);
      }
      break;
    case 'desk':
      for(const i of both){
        for(const j of both)box(i*54,36,j*24,4,72,4,ink,.45);
        box(i*54,2,0,4,4,48,ink,.4);
      }
      box(0,73,0,120,4,60,base,1.4);
      box(0,65.5,-2,89,11,52,dark,1);
      drawer(65.5,88,10.5,30);
      books(-40,75,-8);
      box(8,75.6,-7,37,1.2,25,0x54595f,.55);
      box(8,76.3,-7,29,.3,12,0x252e36,.1);
      box(8,76.4,2,11,.25,5,0x8d9497,.1);
      const lid=box(8,86.2,-21.9,37,21,1.2,ink,.6);
      lid.rotation.x=-.23;
      box(8,86.3,-21.22,35,19,.25,0x41617a).rotation.x=-.23;
      tube(43,79,0,4,3.7,8,cream);
      tube(43,83,0,3.35,3.35,.16,0x653a20);
      put(new THREE.TorusGeometry(2.45,.65,6,14),cream,47.2,79,0);
      break;
    case 'chair':
      for(const i of both)for(const j of both){
        rod([20*i,.25,20*j],[15*i,43,14*j],1.4,ink,2.1);
      }
      box(0,44,1,50,10,47,base,4.8);
      box(0,64,-20,50,40,7,base,3.4).rotation.x=-.065;
      for(const i of both)box(i*22,51,-7,6,22,31,base,2.8).rotation.x=.31;
      break;
    case 'dresser':
      feet(37,18,10,2.4);
      box(0,44,-2.8,90,70,42.4,dark,1);
      box(0,80,0,90,4,48,base,1);
      for(const i of both)box(i*44,44,0,2,70,48,base,.5);
      for(let i=0;i<3;i++)drawer(21+i*22.6,85,21.4,24);
      break;
    case 'wardrobe':
      box(0,5,0,103,10,54,dark,.5);
      box(0,99,-3,110,182,54,dark,1);
      for(const i of both){
        box(i*27.45,122,25.7,54.1,135,4,base,.75);
        box(i*4,110,28.85,1.85,28,2.3,walnut,.72);
      }
      drawer(19.5,109,21,30);drawer(42,109,21,30);
      break;
    case 'table':
      for(let i=0;i<3;i++){
        const a=i*2*Math.PI/3+.3;
        rod([29*Math.cos(a),.57,29*Math.sin(a)],[18*Math.cos(a),38,18*Math.sin(a)],2,walnut,3.3);
      }
      tube(0,39.5,0,40,38,5,base,48);
      books(-12,42,6,.87);
      pot(14,42,-5,.21,0x769747);
      break;
    case 'plant':
      pot(0,0,0,1); body.scale.x*=.856; body.scale.z*=.965;
      break;
    case 'rug':
      box(0,.35,0,190,.7,140,base,.3).castShadow=false;
      for(const i of both){
        box(i*85,.75,0,2,.1,134,dark).castShadow=false;
        box(i*81,.75,0,1,.1,134,dark).castShadow=false;
        box(0,.75,i*65,171,.1,2,dark).castShadow=false;
        box(0,.75,i*61,162,.1,1,dark).castShadow=false;
      }
      break;
    case 'lamp':
      tube(0,2,0,15,17,4,brass);
      tube(0,66,0,1.45,1.45,127,brass);
      tube(0,137,0,15,26,32,base,40);
      tube(0,121,0,25,25,1,cream,40);
      oval(0,121,0,14,12,14,0xffe1a0);
      break;
    case 'shelf': {
      box(0,77.5,-14,90,155,2,dark);
      for(const i of both)box(i*43.5,77.5,0,3,155,30,base,.6);
      const tones=[0x344452,0xb75836,0xe2b77b,0xfce5c8,0x626a4d,0xbe9071];
      for(let i=0;i<=4;i++){
        const floor=3+38*i;
        box(0,floor-1.5,0,90,3,30,base,.5);
        if(i===4)break;
        const k=i%2?1:-1;
        for(let j=0;j<6;j++){
          const h=21+(j*7+i*3)%11;
          box(k*(38-j*6.8),floor+h/2,-1,6.4,h,21,tones[(j+i)%6],.6);
        }
        if(i===2)pot(21,floor,0,.27,0x78964a);
        else if(i===0)box(23,floor+13,0,35,26,26,cream,1);
        else books(-k*20,floor,0,1.3);
      }
      break;
    }
    case 'tv':
      box(0,45,0,125,70,5,base,1.6);
      box(0,45,2.6,122,67,.35,0x1d2b38);
      for(const i of both)for(const j of both)rod([i*48,.75,j*14],[i*44,13,0],1,ink);
      break;
    default: box(0,H/2,0,W,H,D,base,2);
  }
  return root;
}

