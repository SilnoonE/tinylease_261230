const test = require('node:test');
const assert = require('node:assert/strict');
const Geo = require('./geometry.js');

const room = { w: 600, d: 400 };
const prop = (id, x, z, options) => ({ id, type: 'chair', x, z, w: 10, d: 10, rot: 0, ...options });
const obstacle = (x, z) => prop('B', x, z);
const withDoor = (wall, flip = false) => ({ ...room, door: { wall, offset: 150, width: 100, flip } });

test('occupiedArea counts overlaps once, excluding rugs and open drawer space', () => {
  const a = prop('A', 10, 10, { pull: 8 });
  const b = prop('B', 15, 14);
  const rug = prop('R', 50, 50, { type: 'rug', w: 100, d: 100 });
  const nested = prop('C', 10, 10, { w: 5, d: 5 });
  assert.equal(Geo.occupiedArea(room, []), 0);
  assert.equal(Geo.occupiedArea(room, [rug]), 0);
  assert.equal(Geo.occupiedArea(room, [a, b, rug, nested, a]), 200 - 5 * 6);
  assert.equal(Geo.occupiedArea(room, [b, a, prop('D', 10, 40)]), 270);
});

test('occupiedArea clips rotated and fractional footprints on all sides', () => {
  const r = { w: 100, d: 50 };
  const a = prop('A', 0, 10, { w: 30, d: 10.5, rot: 90 });
  const b = prop('B', 100, 50);
  assert.equal(Geo.occupiedArea(r, [a,b,prop('C',-15,30)]), 5.25 * 25 + 25);
  assert.equal(Geo.occupiedArea(r, [a,b,prop('D',0,0,{w:300,d:200})]), 5000);
});

test('occupiedArea agrees with seeded 1 cm cell counts on integer-edged layouts', () => {
  let seed = 97253;
  const rand = n => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed * n / 4294967296);
  };
  for (let trial = 0; trial < 100; ++trial) {
    const r = { w: 15 + rand(35), d: 15 + rand(35) };
    const cells = new Set(), items = [];
    const count = trial % 10 === 0 ? 60 : rand(15);
    for (let id = 0; id < count; ++id) {
      const w = 5 + rand(16), d = 5 + rand(16), rot = 90 * rand(4);
      const width = rot % 180 ? d : w, depth = rot % 180 ? w : d;
      const left = rand(r.w + 20) - 10, top = rand(r.d + 20) - 10;
      const type = rand(5) === 0 ? 'rug' : 'desk';
      items.push(prop(id, left + width/2, top + depth/2, { w,d,rot,type,pull:5 }));
      if (type === 'rug') continue;
      for (let x = left; x < left + width; ++x)
        for (let z = top; z < top + depth; ++z)
          if (x >= 0 && x < r.w && z >= 0 && z < r.d) cells.add(z * r.w + x);
    }
    assert.equal(Geo.occupiedArea(r, items), cells.size, 'trial ' + trial);
  }
});

test('crossesInterior clips diagonal and axial segments in either direction', () => {
  const item = obstacle(15, 15);
  for (const [x1, z1, x2, z2, blocked] of [
    [0, 0, 30, 30, true], [15, 5, 15, 25, true], [10, 15, 20, 15, true],
    [12, 12, 18, 18, true], [15, 15, 30, 16, true], [0, 20, 20, 0, false],
    [0, 0, 10, 10, false], [0, 10, 24, 10, false], [20, 5, 20, 22, false],
    [1, 15, 9, 15, false], [15, 15, 15, 15, false], [0, 0, 0, 0, false],
    [0, 10 + 1e-9, 30, 10 + 1e-9, false], [0, 10.001, 30, 10.001, true]
  ]) {
    const start = { x: x1, z: z1 }, end = { x: x2, z: z2 };
    assert.equal(Geo.crossesInterior(start, end, item), blocked);
    assert.equal(Geo.crossesInterior(end, start, item), blocked);
  }
});

test('crossesInterior uses the rotated footprint and ignores rugs and drawer extensions', () => {
  const start = { x: 0, z: 60 }, end = { x: 100, z: 60 };
  const desk = prop('desk', 50, 50, { w: 40, d: 10, pull: 10 });
  assert.equal(Geo.crossesInterior(start, end, desk), false);
  assert.equal(Geo.crossesInterior(start, end, { ...desk, rot: 270 }), true);
  assert.equal(Geo.crossesInterior(start, end, { ...desk, rot: 270, type: 'rug' }), false);
});

test('distanceBetween measures the shared face midpoint after rotation, excluding drawers', () => {
  const a = prop('A', 60, 40, { w: 40, d: 20, rot: 90, pull: 18 });
  const b = prop('B', 100, 58, { w: 20, d: 12 });
  const gap = Geo.distanceBetween(a, b);
  assert.deepEqual(gap, {
    start: { x: 70, z: 56 }, end: { x: 90, z: 56 },
    dx: 20, dz: 0, distance: 20, overlap: false
  });
  assert.deepEqual(Geo.distanceBetween(b, a), { ...gap, start: gap.end, end: gap.start });
  assert.equal(Geo.distanceBetween({ ...a, rot: 270 }, b).distance, 20);
  assert.equal(Geo.distanceBetween({ ...a, rot: 180 }, b).distance, Math.hypot(10, 2));
});

test('distanceBetween resolves a diagonal between corners and a fractional vertical gap', () => {
  const a = prop('A', 50, 50);
  assert.deepEqual(Geo.distanceBetween(a, obstacle(37, 64)), {
    start: { x: 45, z: 55 }, end: { x: 42, z: 59 },
    dx: 3, dz: 4, distance: 5, overlap: false
  });
  assert.deepEqual(Geo.distanceBetween(a, obstacle(54, 39.5)), {
    start: { x: 52, z: 45 }, end: { x: 52, z: 44.5 },
    dx: 0, dz: 0.5, distance: 0.5, overlap: false
  });
});

test('zero gap distinguishes flush edges, corner contact and containment', () => {
  const a = prop('A', 25, 25, { w: 30, d: 30 });
  for (const [x, z, overlap, mid] of [
    [45, 25, false, { x: 40, z: 25 }],
    [45, 45, false, { x: 40, z: 40 }],
    [44, 25, true, { x: 39.5, z: 25 }],
    [22, 30, true, { x: 22, z: 30 }]
  ]) {
    assert.deepEqual(Geo.distanceBetween(a, obstacle(x, z)), {
      start: mid, end: mid, dx: 0, dz: 0, distance: 0, overlap
    });
  }
});

test('rotation and drawer directions agree with positive Three.js yaw', () => {
  const cabinet = prop('A', 100, 150, { w: 60, d: 40, pull: 30 });
  const closed = { x1: 70, x2: 130, z1: 130, z2: 170 };
  const sideways = { x1: 80, x2: 120, z1: 120, z2: 180 };
  for (const [rot, base, extension] of [
    [0, closed, { ...closed, z1: 170, z2: 200 }],
    [90, sideways, { ...sideways, x1: 120, x2: 150 }],
    [180, closed, { ...closed, z1: 100, z2: 130 }],
    [270, sideways, { ...sideways, x1: 50, x2: 80 }],
    [-90, sideways, { ...sideways, x1: 50, x2: 80 }]
  ]) {
    const item = { ...cabinet, rot };
    assert.deepEqual(Geo.rect(item), base);
    assert.deepEqual(Geo.drawer(item), extension);
  }
  assert.equal(Geo.drawer(obstacle(5, 5)), null);
});

test('flush wall and touching edges allowed, partial intersections detected', () => {
  const a = prop('A', 5, 5);
  assert.deepEqual(Geo.check(room, [a, obstacle(15, 5)]), []);
  assert.deepEqual(Geo.check(room, [a, obstacle(14.99, 5)]), [{ kind: 'overlap', ids: ['A', 'B'] }]);
  for (const b of [obstacle(4.99, 5), obstacle(595.01, 5), obstacle(5, 4.99), obstacle(5, 395.01)])
    assert.deepEqual(Geo.check(room, [b]), [{ kind: 'wall', ids: ['B'] }]);
});

test('rug exemption applies to door, furniture and drawer but not walls', () => {
  const rug = prop('R', 170, 20, { type: 'rug', w: 100, d: 50 });
  assert.deepEqual(Geo.check(withDoor('back'), [rug, prop('A', 145, 15, { pull: 30 })]),
    [{ kind: 'wall', ids: ['R'] }]);
});

test('drawer flags wall, another item, or both, and keeps owner first', () => {
  const a = prop('A', 50, 375, { type: 'desk', pull: 25 });
  const b = obstacle(50, 395);
  for (const list of [[a, b], [b, a]])
    assert.deepEqual(Geo.check(room, list), [
      { kind: 'drawer', ids: ['A'] }, { kind: 'drawer', ids: ['A', 'B'] }
    ]);
  assert.deepEqual(Geo.check(room, [{ ...a, pull: 10 }, b]), []);
  assert.deepEqual(Geo.check(room, [{ ...a, pull: 6 }, { ...b, rot: 180, pull: 6 }]), []);
});

for (const [wall, x, z, ax, az, bx, bz] of [
  ['front', 150, 400, 1, 0, 0, -1],
  ['back', 150, 0, 1, 0, 0, 1],
  ['left', 0, 150, 0, 1, 1, 0],
  ['right', 600, 150, 0, 1, -1, 0]
]) {
  for (const flip of [false, true]) test('exact swept sector ' + wall + ', flipped=' + flip, () => {
    const r = withDoor(wall, flip);
    const sign = flip ? -1 : 1;
    const hx = x + (flip ? ax * 100 : 0), hz = z + (flip ? az * 100 : 0);
    assert.deepEqual(Geo.door(r), { x: hx, z: hz, ax: sign * ax || 0, az: sign * az || 0, bx, bz, r: 100 });
    const issue = (a, b) => Geo.check(r, [obstacle(hx + sign * ax * a + bx * b, hz + sign * az * a + bz * b)]);
    const blocked = [{ kind: 'door', ids: ['B'] }];
    assert.deepEqual(issue(65, 85), []); // (60,80) is tangent
    assert.deepEqual(issue(65, 84.99), blocked);
    assert.deepEqual(issue(95, 95), []);
    assert.deepEqual(issue(-5, 15), []);
    assert.deepEqual(issue(-4.99, 15), blocked);
    assert.deepEqual(issue(0, 5), blocked);
    assert.deepEqual(issue(55, 55), blocked);
  });
}

test('nearestSpot finds a single fractional center between flush obstacles', () => {
  const item = prop('A', 10, 70, { w:31, d:60 });
  const walls = [
    prop('B', 51, 200, { w:102, d:400 }),
    prop('C', 366.5, 200, { w:467, d:400 })
  ];
  const before = JSON.stringify([walls, item]);
  assert.deepEqual(Geo.nearestSpot(room, [...walls, item], item), { x:117.5, z:70 });
  assert.equal(Geo.nearestSpot(room, walls, { ...item, w:31.5 }), null);
  assert.equal(JSON.stringify([walls, item]), before);
});

test('nearestSpot accounts for moving and stationary drawers independently', () => {
  const item = prop('A', 50, 395, { pull:20 });
  assert.deepEqual(Geo.nearestSpot(room, [], item), { x:50, z:375 });
  assert.equal(Geo.nearestSpot(room, [], { ...item, d:390 }), null);
  const obstacle = prop('B', 100, 340, { w:200, pull:20 });
  assert.deepEqual(Geo.nearestSpot(room, [obstacle], item, 50, 365), { x:50, z:370 });
  const rug = { ...item, type:'rug', pull:0 };
  assert.deepEqual(Geo.nearestSpot(room, [obstacle], rug, 50, 350), { x:50, z:350 });
});

test('nearestSpot projects a chair onto the door arc and intersects a wall of furniture', () => {
  const r = withDoor('back');
  const item = prop('A', 209, 77);
  assert.deepEqual(Geo.nearestSpot(r, [], item), { x:215, z:85 });
  const block = prop('B', 360, 100, { w:290, d:200 });
  const p = Geo.nearestSpot(r, [block], item);
  assert.equal(p.x, 210);
  assert.ok(Math.abs(p.z - (5 + Math.sqrt(10000 - 55 ** 2))) < 1e-7);
  assert.deepEqual(Geo.check(r, [block, {...item,...p}]).filter(e=>e.ids.includes('A')), []);
});

function seededLayout(seed, count, w, d) {
  let next = seed;
  const int = (min, max) => {
    next = (Math.imul(next, 1664525) + 1013904223) >>> 0;
    return min + Math.floor((max - min + 1) * next / 4294967296);
  };
  const wall = ['front', 'back', 'left', 'right'][seed % 4];
  const width = int(40, Math.min(w, d, 120));
  const offset = int(0, (seed % 4 < 2 ? w : d) - width);
  const door = { width, offset, wall, flip:Boolean(seed & 4) };
  const items = Array.from({ length:count }, (_,i) => {
    const depth = int(6, 60);
    const type = ['rug','chair','desk','dresser'][int(0, 3)];
    return prop(i + 1, int(0, 2 * w)/2, int(0, 2 * d)/2, {
      type, rot:90 * int(0,3), w:int(6, 62), d:depth,
      pull:type === 'desk' || type === 'dresser' ? int(1, depth) : 0
    });
  });
  const item = items[int(0, count - 1)];
  return { room:{ w, d, door }, items, item };
}

function trial(seed, layout) {
  const { room:r, items, item } = layout;
  const start = performance.now();
  const spot = Geo.nearestSpot(r, items, item);
  const elapsed = performance.now() - start;
  if (spot) {
    assert.ok(Number.isFinite(spot.x) && Number.isFinite(spot.z), 'seed ' + seed);
    const placed = items.map(a => a === item ? { ...item, ...spot } : a);
    assert.deepEqual(Geo.check(r, placed).filter(e => e.ids.includes(item.id)), [], 'seed ' + seed);
  }
  return { spot, elapsed };
}

test('60 items: seeded placements agree with Geo.check for all door directions', t => {
  const timings = [];
  let success = 0;
  for (let seed = 41000; seed < 41160; ++seed) {
    const [w,d] = [[120,124],[280,250],[600,400],[1600,1300]][(seed >> 3) % 4];
    const { spot, elapsed } = trial(seed, seededLayout(seed, 60, w, d));
    timings.push(elapsed);
    if (spot) ++success;
  }
  assert.ok(success > 0 && success < timings.length, 'exercise both occupied and available rooms');
  timings.sort((a,b) => a-b);
  t.diagnostic('60 items, ' + timings.length + ' queries, ' + success + ' placements. Median ' +
    timings[80].toFixed(3) + ' ms, p95 ' + timings[151].toFixed(3) + ' ms, max ' +
    timings.at(-1).toFixed(3) + ' ms');
});

test('small rooms: nearestSpot is no farther than exhaustive 1 cm search', () => {
  for (let seed = 42000; seed < 42024; ++seed) {
    const layout = seededLayout(seed, 3 + (seed % 5), 120, 124);
    const { room:r, items, item } = layout;
    const { spot } = trial(seed, layout);
    const dist = p => Math.hypot(p.x - item.x, p.z - item.z);
    const moving = { ...item };
    const all = items.map(a => a === item ? moving : a);
    let best = Infinity;
    for (moving.x=0; moving.x<=r.w; moving.x++) {
      for (moving.z=0; moving.z<=r.d; moving.z++) {
        const distance = dist(moving);
        if (distance >= best) continue;
        if (!Geo.check(r, all).some(e => e.ids.includes(item.id))) best = distance;
      }
    }
    // The continuous answer can be closer, or fit where no integer center fits.
    if (best < Infinity) assert.ok(spot && dist(spot) <= best + 1e-7, 'seed ' + seed);
  }
});
test('open zone reserves drawers and ignores rugs',()=>{
 const r={w:100,d:100},cab=prop(1,50,10,{w:100,d:20,pull:30});
 assert.deepEqual(Geo.clearZone(r,[cab,prop(2,50,70,{type:'rug'})]),{x:0,z:50,w:100,d:50,area:5000});
 assert.equal(Geo.clearZone(r,[prop(1,50,50,{w:100,d:100})]).area,0);
});
test('all hinge directions reserve the full door square',()=>{
 for(const wall of ['front','back','left','right'])for(const flip of [true,false]){
  const r={w:100,d:100,door:{wall,flip,width:40,offset:30}};
  const zone=Geo.clearZone(r,[]);
  assert.equal(zone.area,6000);
  assert.equal(zone.x,wall==='left'?40:0);
  assert.equal(zone.z,wall==='back'?40:0);
 }
});
test('clear rectangle matches an exhaustive grid search on 100 layouts',()=>{
 let seed=73;const rand=n=>(seed=seed*16807%2147483647)%n;
 for(let k=0;k<100;k++){
  const r={w:9,d:7},items=Array.from({length:6},(_,id)=>prop(id,rand(11),rand(9),{w:2,d:4,rot:90*rand(4),pull:rand(3)}));
  const boxes=items.flatMap(it=>[Geo.rect(it),Geo.drawer(it)]).filter(Boolean);
  const fits=(x,z,w,d)=>!boxes.some(b=>b.x1<x+w&&b.x2>x&&b.z1<z+d&&b.z2>z);
  let max=0;
  for(let x=0;x<9;x++)for(let z=0;z<7;z++)for(let w=1;w<=9-x;w++)for(let d=1;d<=7-z;d++)
   if(w*d>max&&fits(x,z,w,d))max=w*d;
  const a=Geo.clearZone(r,items);
  assert.equal(a.area,max);if(max)assert.ok(fits(a.x,a.z,a.w,a.d));
 }
});
test('custom fit checks smaller openings, respects exact contact and prefers no rotation',()=>{
 const r={w:180,d:200}, items=[prop(1,85,100,{w:10,d:200}),prop(2,135,150,{w:90,d:100})];
 assert.equal(Geo.clearZone(r,items).w,80);
 assert.equal(Geo.clearZone(r,items,{w:90,d:100}).x,90);
 assert.equal(Geo.clearZone(r,items,{w:90,d:100}).rotated,false);
 assert.equal(Geo.clearZone(r,items,{w:170,d:70}).rotated,true);
 assert.equal(Geo.clearZone(r,items,{w:91,d:101}).area,0);
 assert.throws(()=>Geo.clearZone(r,[],{w:0,d:1}));
});
test('front clearance rotates with furniture and includes exact boundaries',()=>{
 const a={w:90,d:50,front:30};
 assert.deepEqual(Geo.clearZone({w:90,d:80},[],a).clearance,{x:0,z:50,w:90,d:30});
 assert.deepEqual(Geo.clearZone({w:80,d:90},[],a).clearance,{x:50,z:0,w:30,d:90});
 assert.equal(Geo.clearZone({w:90,d:79},[],a).area,0);
 assert.throws(()=>Geo.clearZone(room,[],{...a,front:-1}));
});
test('front gap advice distinguishes zero clearance, rotated fit and impossible footprint',()=>{
 const check=(w,d)=>Geo.fitReport({w,d},[],{w:110,d:50,front:80});
 assert.equal(check(110,50).available,0);
 assert.equal(check(79.5,110).available,29);
 assert.equal(check(79.5,110).shortfall,51);
 assert.equal(check(109,109).available,undefined);
 assert.equal(check(110,130).zone.area,5500);
});
test('ranked choices keep door and extension clear, first unrotated offer farthest from doorway',()=>{
 const r=withDoor('front'),target={w:120,d:60,front:50};
 const choices=Geo.fitChoices(r,[],target);
 assert.equal(choices[0].z,0);assert.equal(choices[0].x,480);
 assert.ok(choices.length>1&&choices.length<=6);
 for(const z of choices){
  const a=prop(1,z.x+z.w/2,z.z+z.d/2,{w:120,d:60,pull:50,rot:z.rot});
  assert.deepEqual(Geo.check(r,[a]),[]);
 }
});
test('access route distinguishes flush 50 cm and 49 cm passages, rugs are ignored',()=>{
 const r={w:300,d:300,door:{wall:'front',width:80,offset:100}},z={x:100,z:0,w:80,d:50,area:4000};
 const wall=gap=>prop(1,(300-gap)/2,150,{w:300-gap,d:5});
 assert.equal(Geo.approach(r,[wall(49)],z),null);
 const path=Geo.approach(r,[wall(50),prop(2,275,150,{type:'rug'})],z);
 assert.deepEqual(path[0],[140,275]);assert.deepEqual(path.at(-1),[140,75]);
 assert.ok(path.some(([x])=>x===275));
 assert.equal(Geo.approach(r,[wall(0)],z),null);
 assert.equal(Geo.approach(r,[],{...z,z:240}),null);
});
test('rotated approach uses right edge and a narrow doorway fails',()=>{
 const r=withDoor('left',true),z={x:250,z:50,w:50,d:100,area:5000,rotated:true};
 assert.deepEqual(Geo.approach(r,[],z).at(-1),[325,100]);
 r.door.width=40;assert.equal(Geo.approach(r,[],z),null);
});
test('candidate route ranking uses the requested width and retains inaccessible alternatives',()=>{
 const r=withDoor('back');
 const options=Geo.fitChoices(r,[prop(1,300,200,{w:600,d:10})],{w:100,d:60,front:0,walk:60});
 assert.ok(options[0].route);
 assert.ok(options.some(a=>a.route===null));
 const narrow={...r,door:{...r.door,width:45}};
 assert.ok(Geo.fitChoices(narrow,[],{w:100,d:60,walk:60}).every(a=>a.route===null));
 assert.ok(Geo.fitChoices(narrow,[],{w:100,d:60,walk:40})[0].route);
});

test('reversed fronts use the same geometry as the installed drawer',()=>{
 for(const [w,d,angle] of [[120,90,180],[90,120,270]]){
  const zone=Geo.fitChoices({w,d},[],{w:120,d:60,front:30,walk:40}).find(a=>a.rot===angle);
  assert.ok(zone);
  const a=prop(1,zone.x+zone.w/2,zone.z+zone.d/2,{w:120,d:60,pull:30,rot:angle});
  const c=zone.clearance;
  assert.deepEqual(Geo.drawer(a),{x1:c.x,x2:c.x+c.w,z1:c.z,z2:c.z+c.d});
 }
});
test('a clear centre line cannot bypass a blocked door swing',()=>{
 const r={w:300,d:300,door:{wall:'back',offset:0,width:100,flip:false}};
 const obstacle=prop(1,10,60),z={x:25,z:200,w:50,d:50,rot:180,area:2500};
 assert.ok(Geo.approach(r,[],z,50));
 assert.equal(Geo.approach(r,[obstacle],z,50),null);
 assert.ok(Geo.approach(r,[{...obstacle,type:'rug'}],z,50));
 const options=Geo.fitChoices(r,[obstacle],{w:50,d:50,walk:50});
 assert.ok(options.length>0&&options.every(a=>a.route===null));
});
test('a reachable candidate beyond the first six is surfaced across a partition',()=>{
 const r={w:300,d:300,door:{wall:'back',offset:0,width:80,flip:false}};
 const items=[prop(1,150,110,{w:300,d:10})];
 const list=Geo.fitChoices(r,items,{w:50,d:50,front:0,walk:50});
 assert.ok(list.length<=6&&list[0].route&&list[0].z<110)
});
