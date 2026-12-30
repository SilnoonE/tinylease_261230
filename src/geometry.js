// All coordinates are cm in the floor plane. Positive yaw turns +z toward +x.
const Geo = (() => {
  'use strict';
  // A shared edge is not a collision. Ignore round-off at flush boundaries.
  const EPS = 1e-7;
  const turns = item => ((item.rot || 0) % 360 + 360) % 360;

  function rect(item) {
    const sideways = turns(item) % 180 !== 0;
    const dx = (sideways ? item.d : item.w) / 2;
    const dz = (sideways ? item.w : item.d) / 2;
    return {
      x1: item.x - dx, x2: item.x + dx,
      z1: item.z - dz, z2: item.z + dz
    };
  }

  // Union of closed footprints inside the room (cm²). Between consecutive x
  // edges the covered z intervals are constant, so merge them once per strip.
  function occupiedArea(room, items) {
    const edges = new Set(), boxes = [];
    for (const item of items) {
      if (item.type === 'rug') continue;
      const b = rect(item);
      b.x1 = Math.max(0, b.x1);
      b.x2 = Math.min(room.w, b.x2);
      b.z1 = Math.max(0, b.z1);
      b.z2 = Math.min(room.d, b.z2);
      if (b.x2 <= b.x1 || b.z2 <= b.z1) continue;
      boxes.push(b);
      edges.add(b.x1);
      edges.add(b.x2);
    }
    boxes.sort((a,b) => a.z1 - b.z1);
    const xs = [...edges].sort((a,b) => a-b);
    let area = 0;
    for (let i = 1; i < xs.length; ++i) {
      const left = xs[i-1], right = xs[i];
      let covered = 0, end = 0;
      for (const b of boxes) {
        if (b.x2 <= left || b.x1 >= right || b.z2 <= end) continue;
        covered += b.z2 - Math.max(end, b.z1);
        end = b.z2;
      }
      area += (right - left) * covered;
    }
    return Math.min(area, room.w * room.d);
  }

  // Project the shortest segment onto each axis. If the intervals share a
  // span, its midpoint gives a stable, symmetric location for the dimension.
  function closestAxis(a1, a2, b1, b2) {
    if (a2 < b1) return [a2, b1];
    if (b2 < a1) return [a1, b2];
    const mid = (Math.max(a1, b1) + Math.min(a2, b2)) / 2;
    return [mid, mid];
  }

  // Measure closed furniture footprints only. Components are unsigned gaps;
  // endpoints keep the input order. Touching edges have zero gap, no overlap.
  function distanceBetween(a, b) {
    const A = rect(a), B = rect(b);
    const [x0, x1] = closestAxis(A.x1, A.x2, B.x1, B.x2);
    const [z0, z1] = closestAxis(A.z1, A.z2, B.z1, B.z2);
    const dx = Math.abs(x1 - x0), dz = Math.abs(z1 - z0);
    return {
      distance: Math.hypot(dx, dz), dx, dz,
      start: { x: x0, z: z0 }, end: { x: x1, z: z1 },
      overlap: overlaps(A, B)
    };
  }

  // Clip the finite measurement segment to the open interior of a footprint.
  // Distances use cm, so apply EPS in world space, not to a parameter in [0, 1].
  function crossesInterior(start, end, item) {
    if (item.type === 'rug') return false;
    const dx = end.x - start.x, dz = end.z - start.z;
    if (Math.hypot(dx, dz) <= EPS) return false;
    const box = rect(item);
    let enter = 0, exit = 1;
    function clip(origin, delta, low, high) {
      low += EPS;
      high -= EPS;
      if (low >= high) return false;
      if (delta === 0) return origin > low && origin < high;
      const a = (low - origin) / delta, b = (high - origin) / delta;
      enter = Math.max(enter, Math.min(a, b));
      exit = Math.min(exit, Math.max(a, b));
      return enter < exit;
    }
    return clip(start.x, dx, box.x1, box.x2) && clip(start.z, dz, box.z1, box.z2);
  }

  // Full-width clearance from the closed front to the fully extended face.
  function drawer(item) {
    if (!(item.pull > 0)) return null;
    const r = rect(item);
    switch (turns(item)) {
      case 90: return { ...r, x1: r.x2, x2: r.x2 + item.pull };
      case 180: return { ...r, z1: r.z1 - item.pull, z2: r.z1 };
      case 270: return { ...r, x1: r.x1 - item.pull, x2: r.x1 };
      default: return { ...r, z1: r.z2, z2: r.z2 + item.pull };
    }
  }

  function door(room) {
    const d = room.door;
    if (!d || !(d.width > 0)) return null;
    const h = d.offset + (d.flip ? d.width : 0);
    const a = d.flip ? -1 : 1;
    const r = d.width;
    switch (d.wall) {
      case 'front': return { x: h, z: room.d, ax: a, az: 0, bx: 0, bz: -1, r };
      case 'back': return { x: h, z: 0, ax: a, az: 0, bx: 0, bz: 1, r };
      case 'left': return { x: 0, z: h, ax: 0, az: a, bx: 1, bz: 0, r };
      case 'right': return { x: room.w, z: h, ax: 0, az: a, bx: -1, bz: 0, r };
      default: return null;
    }
  }

  // Axis-aligned door sweep = disk clipped to the quadrant spanned by a and b.
  // Mirror both axes so the quadrant is positive, clip the rectangle to it,
  // then compare its closest point to the radius. No angle sampling or arc gaps.
  function inSweep(d, box) {
    const px = d.ax + d.bx, pz = d.az + d.bz;
    const xNear = px > 0 ? box.x1 - d.x : d.x - box.x2;
    const xFar = px > 0 ? box.x2 - d.x : d.x - box.x1;
    const zNear = pz > 0 ? box.z1 - d.z : d.z - box.z2;
    const zFar = pz > 0 ? box.z2 - d.z : d.z - box.z1;
    if (xFar <= EPS || zFar <= EPS) return false;
    const x = Math.max(0, xNear), z = Math.max(0, zNear);
    return x * x + z * z < (d.r - EPS) ** 2;
  }

  function overlaps(a, b) {
    return Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1) > EPS &&
      Math.min(a.z2, b.z2) - Math.max(a.z1, b.z1) > EPS;
  }

  function outside(room, box) {
    return box.x1 < -EPS || box.x2 > room.w + EPS ||
      box.z1 < -EPS || box.z2 > room.d + EPS;
  }

  // Each door or drawer must be usable with all the others closed.
  // A drawer issue always has the drawer owner first; one ID means a wall.
  function check(room, items) {
    const issues = [];
    const d = door(room);
    const solids = [];
    for (const item of items) {
      const box = rect(item);
      const id = item.id;
      if (outside(room, box)) issues.push({ kind: 'wall', ids: [id] });
      if (item.type === 'rug') continue;
      if (d && inSweep(d, box)) issues.push({ kind: 'door', ids: [id] });
      const pull = drawer(item);
      if (pull && outside(room, pull)) issues.push({ kind: 'drawer', ids: [id] });
      for (const other of solids) {
        if (overlaps(box, other.box)) issues.push({ kind: 'overlap', ids: [other.id, id] });
        if (other.pull && overlaps(other.pull, box))
          issues.push({ kind: 'drawer', ids: [other.id, id] });
        if (pull && overlaps(pull, other.box))
          issues.push({ kind: 'drawer', ids: [id, other.id] });
      }
      solids.push({ id, box, pull });
    }
    return issues;
  }

  // Search in center coordinates. An overlap excludes an open rectangle of
  // centers, so its edges remain candidates even in an exact-width gap.
  function nearestSpot(room, items, item, x = item.x, z = item.z) {
    const origin = { ...item, x: 0, z: 0 };
    const body = rect(origin);
    const rug = item.type === 'rug';
    const pull = rug ? null : drawer(origin);
    const lowX = -Math.min(body.x1, pull?.x1 ?? Infinity);
    const highX = room.w - Math.max(body.x2, pull?.x2 ?? -Infinity);
    const lowZ = -Math.min(body.z1, pull?.z1 ?? Infinity);
    const highZ = room.d - Math.max(body.z2, pull?.z2 ?? -Infinity);
    if (highX < lowX - EPS || highZ < lowZ - EPS) return null;
    const xs = new Set([lowX, highX, x]), zs = new Set([lowZ, highZ, z]);
    const blocks = [];
    function exclude(fixed, moving) {
      const x1 = fixed.x1 - moving.x2, x2 = fixed.x2 - moving.x1;
      const z1 = fixed.z1 - moving.z2, z2 = fixed.z2 - moving.z1;
      if (x2 <= lowX || x1 >= highX || z2 <= lowZ || z1 >= highZ) return;
      xs.add(x1); xs.add(x2); zs.add(z1); zs.add(z2);
      blocks.push({ x1, x2, z1, z2 });
    }
    if (!rug) for (const other of items) {
      if (other === item || (item.id != null && other.id === item.id) || other.type === 'rug') continue;
      const box = rect(other), ext = drawer(other);
      exclude(box, body);
      if (pull) exclude(box, pull);
      if (ext) exclude(ext, body);
    }
    // A swept door expands by the footprint half-sizes. The curved edge
    // keeps its radius. Check its radial projection and all intersections
    // with horizontal/vertical boundaries, not just the sector's corners.
    const d = rug ? null : door(room);
    if (d) {
      const px = d.ax + d.bx, pz = d.az + d.bz;
      const cx = d.x + px * body.x2, cz = d.z + pz * body.z2;
      xs.add(d.x - px * body.x2); xs.add(cx); xs.add(cx + px * d.r);
      zs.add(d.z - pz * body.z2); zs.add(cz); zs.add(cz + pz * d.r);
      const dx = (x - cx) * px, dz = (z - cz) * pz, length = Math.hypot(dx, dz);
      if (dx > 0 && dz > 0) {
        xs.add(cx + px * d.r * dx / length);
        zs.add(cz + pz * d.r * dz / length);
      }
      const boundaries = [...zs];
      for (const u of xs) {
        const a = (u - cx) * px;
        if (a > 0 && a < d.r) zs.add(cz + pz * Math.sqrt(d.r ** 2 - a ** 2));
      }
      for (const v of boundaries) {
        const b = (v - cz) * pz;
        if (b > 0 && b < d.r) xs.add(cx + px * Math.sqrt(d.r ** 2 - b ** 2));
      }
    }
    const ordered = (values, lo, hi, target) => [...values]
      .filter(n => n >= lo - EPS && n <= hi + EPS)
      .sort((a, b) => Math.abs(a - target) - Math.abs(b - target) || a - b);
    const rows = ordered(zs, lowZ, highZ, z);
    let spot = null, best = Infinity;
    for (const u of ordered(xs, lowX, highX, x)) {
      const distanceX = (u - x) ** 2;
      if (distanceX >= best) break;
      const active = blocks.filter(b => u > b.x1 + EPS && u < b.x2 - EPS);
      for (const v of rows) {
        const distance = distanceX + (v - z) ** 2;
        if (distance >= best) break;
        if (active.some(b => v > b.z1 + EPS && v < b.z2 - EPS)) continue;
        if (d && inSweep(d, { x1:u + body.x1, x2:u + body.x2, z1:v + body.z1, z2:v + body.z2 })) continue;
        best = distance;
        spot = { x:u, z:v };
        break;
      }
    }
    return spot;
  }

  // A maximal axis-aligned opening ends at a wall or a footprint edge.
  // Reserve the entire door bounding square, including the curved corner.
  function clearZone(room, items, target=null, visit=null) {
    if(target && (![target.w,target.d].every(v=>Number.isFinite(v)&&v>0))) throw new RangeError('dimensions');
    const front=target?.front??0;
    if (!Number.isFinite(front)||front<0) throw new RangeError('front clearance');
    const boxes=[], edges=new Set([0,room.w]);
    function add(b) {
      if (!b) return;
      const x1=Math.max(0,b.x1), x2=Math.min(room.w,b.x2);
      const z1=Math.max(0,b.z1), z2=Math.min(room.d,b.z2);
      if (x2<=x1 || z2<=z1) return;
      boxes.push({x1,x2,z1,z2});
      edges.add(x1); edges.add(x2);
    }
    for (const it of items) if (it.type!=='rug') {
      add(rect(it)); add(drawer(it));
    }
    const h=door(room);
    if (h) {
      const x=h.x+h.r*(h.ax+h.bx), z=h.z+h.r*(h.az+h.bz);
      add({x1:Math.min(h.x,x),x2:Math.max(h.x,x),z1:Math.min(h.z,z),z2:Math.max(h.z,z)});
    }
    boxes.sort((a,b)=>a.z1-b.z1);
    const xs=[...edges].sort((a,b)=>a-b);
    let best={x:0,z:0,w:0,d:0,area:0};
    for (let i=0;i<xs.length;i++) for(let j=i+1;j<xs.length;j++) {
      const x=xs[i],w=xs[j]-x;
      if (w*room.d<best.area) continue;
      let z=0;
      function gap(end) {
        const d=end-z, area=w*d;
        if (target) {
          // Test every opening. The largest area might be long and narrow.
          const straight=w>=target.w && d>=target.d+front;
          if (!straight && !(w>=target.d+front && d>=target.w)) return;
          if(visit){
            if(straight)visit(x,z,xs[j],end,false);
            if(w>=target.d+front && d>=target.w && (target.walk||front||target.w!==target.d))visit(x,z,xs[j],end,true);
          }
          if (best.area && (!best.rotated || !straight)) return;
          best={x,z,w:straight?target.w:target.d,d:straight?target.d:target.w,
            area:target.w*target.d,rotated:!straight};
          if(front) best.clearance=straight
            ? {x,z:z+target.d,w:target.w,d:front}
            : {x:x+target.d,z,w:front,d:target.w};
          return;
        }
        if (area>best.area || (area===best.area && Math.min(w,d)>Math.min(best.w,best.d)))
          best={x,z,w,d,area};
      }
      for (const b of boxes) {
        if (b.x1>=xs[j] || b.x2<=x || b.z2<=z) continue;
        if (b.z1>z) gap(b.z1);
        z=b.z2;
      }
      gap(room.d);
    }
    return best;
  }

  // With a fixed footprint, any smaller front gap also fits.
  // Return an integer bound for the form, never round clearance upwards.
  function fitReport(room,items,target) {
    const zone=clearZone(room,items,target);
    if(zone.area || !target?.front) return {zone};
    if(!clearZone(room,items,{...target,front:0}).area) return {zone};
    let low=0, high=target.front;
    while(high-low>1){
      const mid=Math.floor((low+high)/2);
      if(clearZone(room,items,{...target,front:mid}).area) low=mid;
      else high=mid;
    }
    return {zone,available:low,shortfall:target.front-low};
  }
  function fitChoices(room,items,target){
    const candidates=new Map(),front=target.front||0,doorway=door(room);
    const mx=doorway?doorway.x+doorway.ax*doorway.r/2:room.w/2;
    const mz=doorway?doorway.z+doorway.az*doorway.r/2:room.d/2;
    clearZone(room,items,target,(left,top,right,bottom,rotated)=>{
      const w=rotated?target.d:target.w,d=rotated?target.w:target.d;
      const W=w+(rotated?front:0),D=d+(rotated?0:front);
      for(const x of [left,right-W])for(const z of [top,bottom-D]){
        const id=[x,z,rotated].join(':');
        if(candidates.has(id))continue;
        const gap=Math.hypot(Math.max(0,x-mx,mx-x-W),Math.max(0,z-mz,mz-z-D));
        const area=w*d;
        const zone={x,z,w,d,rotated,area,gap};
        if(front)zone.clearance=rotated?{x:x+w,z,w:front,d}:{x,z:z+d,w,d:front};
        zone.rot=rotated?90:0;
        candidates.set(id,zone);
        const reverse={...zone,rot:zone.rot+180};
        if(front){
          if(rotated)reverse.x+=front;else reverse.z+=front;
          reverse.clearance={...zone.clearance,x,z};
        }
        candidates.set(id+':reverse',reverse);
      }
    });
    // A front edge against the wall cannot be approached. Avoid filling
    // all six suggestions with corners that face out of the room.
    // Prefer a clear landing in front, including intermediate partitions.
    const obstacles=items.filter(i=>i.type!=='rug').map(rect);
    const facesWall=a=>{
      if(!target.walk)return 0;
      if(a.penalty!==undefined)return a.penalty;
      const half=target.walk/2;
      const x=a.x+(a.rotated?(a.rot===270?-half:a.w+half):a.w/2);
      const z=a.z+(a.rotated?a.d/2:a.rot===180?-half:a.d+half);
      const box={x1:x-half,x2:x+half,z1:z-half,z2:z+half};
      a.penalty=Number(box.x1<0||box.x2>room.w||box.z1<0||box.z2>room.d||obstacles.some(b=>overlaps(b,box)));
      return a.penalty;
    };
    const sorted=[...candidates.values()].sort((a,b)=>facesWall(a)-facesWall(b)||Number(a.rotated)-Number(b.rotated)||b.gap-a.gap||a.z-b.z||a.x-b.x);
    const result=[];
    const quadrants=new Set(),diverse=[];
    if(target.walk){
      for(const a of sorted){
        const key=(a.x+a.w/2<room.w/2?0:1)+(a.z+a.d/2<room.d/2?0:2);
        if(!quadrants.has(key)){quadrants.add(key);diverse.push(a)}
        if(diverse.length===4)break;
      }
    }
    for(const a of [...diverse,...sorted]){
      if(result.some(b=>a.rot===b.rot&&Math.hypot(a.x-b.x,a.z-b.z)<Math.min(a.w,a.d)/2))continue;
      result.push(a);
      if(result.length===6)break;
    }
    if(target.walk){
      for(const a of result)a.route=approach(room,items,a,target.walk);
      // If the six visually distinct suggestions are all isolated, also
      // inspect near-door choices. Bound work on heavily furnished plans.
      if(result.length&&!result.some(a=>a.route)&&doorway&&doorway.r>=target.walk&&
          !obstacles.some(b=>inSweep(doorway,b))){
        const pool=sorted.filter(a=>!facesWall(a)&&!result.includes(a));
        const near=[...pool].sort((a,b)=>a.gap-b.gap);
        const tested=new Set();
        for(let i=0;i<pool.length&&tested.size<48;i++){
          for(const a of [near[i],pool[i]]){
            if(tested.has(a)||tested.size>=48)continue;
            tested.add(a);
            a.route=approach(room,items,a,target.walk);
            if(a.route){if(result.length===6)result.pop();result.push(a);break}
          }
          if(result.some(a=>a.route))break;
        }
      }
      result.sort((a,b)=>Number(!!b.route)-Number(!!a.route));
    }
    return result;
  }

  // Axis-aligned square moving from just inside the door to the front centre.
  // Inflate obstacles by half its width. Touching a boundary is allowed.
  function approach(room,items,zone,width=50){
    const h=door(room),r=width/2;
    if(!h||h.r<width||!zone.area||!(width>0))return null;
    const sx=h.x+h.ax*h.r/2+h.bx*r,sz=h.z+h.az*h.r/2+h.bz*r;
    const ex=zone.x+(zone.rotated?(zone.rot===270?-r:zone.w+r):zone.w/2);
    const ez=zone.z+(zone.rotated?zone.d/2:zone.rot===180?-r:zone.d+r);
    const inside=(x,z)=>x>=r&&x<=room.w-r&&z>=r&&z<=room.d-r;
    if(!inside(sx,sz)||!inside(ex,ez))return null;
    const boxes=items.filter(it=>it.type!=='rug').map(rect);
    // A clear path with the door already open is meaningless if it cannot swing open.
    if(boxes.some(b=>inSweep(h,b))||inSweep(h,{x1:zone.x,x2:zone.x+zone.w,z1:zone.z,z2:zone.z+zone.d}))return null;
    // The fully opened door leaf is a segment perpendicular to the wall.
    const tipX=h.x+h.bx*h.r,tipZ=h.z+h.bz*h.r;
    boxes.push({x1:Math.min(h.x,tipX),x2:Math.max(h.x,tipX),z1:Math.min(h.z,tipZ),z2:Math.max(h.z,tipZ)});
    boxes.push({x1:zone.x,x2:zone.x+zone.w,z1:zone.z,z2:zone.z+zone.d});
    const X=new Set([sx,ex,r,room.w-r]),Z=new Set([sz,ez,r,room.d-r]);
    for(const b of boxes){
      b.x1-=r;b.x2+=r;b.z1-=r;b.z2+=r;
      for(const x of [b.x1,b.x2])if(inside(x,r))X.add(x);
      for(const z of [b.z1,b.z2])if(inside(r,z))Z.add(z);
    }
    const xs=[...X].sort((a,b)=>a-b),zs=[...Z].sort((a,b)=>a-b);
    const n=xs.length,size=n*zs.length;
    const index=(x,z)=>zs.indexOf(z)*n+xs.indexOf(x);
    const start=index(sx,sz),end=index(ex,ez);
    // Check midpoints too: a thin barrier may lie between two clear nodes.
    // Even indices represent endpoints, odd indices their intervening edges.
    const doubleGrid=values=>values.flatMap((v,i)=>i?[.5*(values[i-1]+v),v]:[v]);
    const gx=doubleGrid(xs),gz=doubleGrid(zs),stride=gx.length;
    const mask=new Uint8Array(stride*gz.length);
    for(const box of boxes){
      let a=0,b=stride;
      while(a<b&&gx[a]<=box.x1+EPS)a++;
      while(b>a&&gx[b-1]>=box.x2-EPS)b--;
      if(a===b)continue;
      for(let j=0;j<gz.length;j++)if(gz[j]>box.z1+EPS&&gz[j]<box.z2-EPS)
        mask.fill(1,j*stride+a,j*stride+b);
    }
    const prev=new Int32Array(size).fill(-1),queue=new Int32Array(size);
    let tail=1;
    queue[0]=start;prev[start]=start;
    if(mask[2*(start%n+Math.floor(start/n)*stride)])return null;
    function visit(u,v,mid,last){
      if(prev[v]!==-1||mask[mid]||mask[last])return;
      prev[v]=u;queue[tail++]=v;
    }
    for(let q=0;q<tail&&prev[end]<0;q++){
      const u=queue[q],i=u%n,j=Math.floor(u/n),k=2*(j*stride+i);
      if(i+1<n)visit(u,u+1,k+1,k+2);
      if(i>0)visit(u,u-1,k-1,k-2);
      if(j+1<zs.length)visit(u,u+n,k+stride,k+2*stride);
      if(j>0)visit(u,u-n,k-stride,k-2*stride);
    }
    if(prev[end]<0)return null;
    const path=[];
    for(let k=end;;k=prev[k]){
      const x=xs[k%n],z=zs[Math.floor(k/n)];
      const a=path.at(-1),b=path.at(-2);
      if(b&&((a[0]===b[0]&&x===a[0])||(a[1]===b[1]&&z===a[1])))path.pop();
      path.push([x,z]);if(k===start)break;
    }
    return path.reverse();
  }

  return Object.freeze({ approach, fitChoices, fitReport, clearZone, rect, drawer, door, check, nearestSpot, distanceBetween, crossesInterior, occupiedArea });
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Geo;
