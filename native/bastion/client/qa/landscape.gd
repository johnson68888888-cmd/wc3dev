# Review town construction, terrain and mass attacks.
extends "res://qa/camera.gd"

func clear_wild(s:Dictionary,radius:=0.)->void:
 s.units=s.units.filter(func(u):return u.seat==game.s.seat)
 s.wilderness=[]
 for c in s.camps:c.left=0
 if radius<=0.:return
 var home:=Vector2(game.s.home[0],game.s.home[1])
 for tree in s.trees:
  if Vector2(tree.p[0],tree.p[1]).distance_to(home)<radius:tree.stock=0

# Every building of the city on open ground: finished, half built, and at its highest level.
func town()->void:
 if not await review_map("town"):return
 var home:Array=game.s.home
 var data:Dictionary=JSON.parse_string(game.sim.snapshot())
 for tour in 3:
  var fixture:=data.duplicate(true)
  var s:Dictionary=fixture.state
  clear_wild(s,40.)
  s.waves[0].next=80000
  var owner:Dictionary=s.seats[int(game.s.seat)]
  if tour==2:for i in 7:owner.tech.levels[12+i]=[2,1,2,2,2,1,1][i]
  var list:=town_sites(s,home,tour)
  if not write_fixture(fixture):
   check(false,"fixture %d"%tour)
   continue
  if not game.hud.clear_view:hotkey(KEY_F10)
  await step(1)
  await wait_for(sites_shown,"all building models in place")
  var c:=Vector2(home[0],home[1])
  await view("town%d-wide"%tour,c+Vector2(0,-14.),40.)
  await view("town%d-keep"%tour,c+Vector2(0,1.),17.)
  if tour==0:await view("town-curtain",c+Vector2(0,8.),12.)
  for b in game.s.sites if not picks.has("brief") else []:
   if int(b.id)<int(list[0].id):continue
   var d:Dictionary=w.rules.buildings[b.k]
   await view("town%d-%s"%[tour,d.model],Vector2(b.x,b.z-.3),7.+d.width)
 await leave()

func sites_shown()->bool:
 var works:Dictionary=w.works.sites
 if game.s.sites.is_empty() or works.is_empty():return false
 for b in game.s.sites:
  if not works.has(b.id):return false
  var model:Dictionary=works[b.id]
  if not model.done and absf(model.shown-b.progress)>.01:return false
 return true

# Rows of buildings on open ground, finished or half built.
func rows_of(s:Dictionary,stock:Dictionary,kinds:Array,from:Vector2,wide:float,half:bool)->Array:
 var at:=Vector2.ZERO
 var deep:=0.
 var list:=[]
 for k in kinds:
  var d:Dictionary=w.rules.buildings[k]
  if at.x+d.width>wide:
   at=Vector2(0.,at.y+maxf(6.5,deep+1.5))
   deep=0.
  var b:=stock.duplicate(true)
  b.k=k if not stock.k is String else d.uid
  s.next_id+=1
  b.id=s.next_id
  b.p=[floorf(from.x+at.x)+fmod(d.width,2.)*.5+floorf(d.width*.5),floorf(from.y+at.y)+fmod(d.depth,2.)*.5]
  b.hp=d.hp*(.45 if half else 1.)
  b.left=int(d.seconds*20*.5) if half else 0
  b.duration=int(d.seconds*20) if half else 0
  b.crew=[]
  list.append(b)
  at.x+=d.width+1.5
  deep=maxf(deep,d.depth)
 return list

func town_sites(s:Dictionary,home:Array,tour:int)->Array:
 var stock:Dictionary=s.sites.filter(func(b):return b.seat==game.s.seat).front()
 var kinds:=Ids.plans.filter(func(k):
  var key:String=w.rules.buildings[k].model
  return not key.begins_with("spire-") and not key.begins_with("mech-"))
 var list:=rows_of(s,stock,kinds,Vector2(home[0]-15.,home[1]-24.),31.,tour==1)
 if tour==0:
  var line:=[]
  for i in 9:line.append(Vector2(-4+i,6))
  for i in 4:line.append_array([Vector2(-4,7+i),Vector2(0,7+i)])
  for i in line.size():
   var b:=stock.duplicate(true)
   b.k=w.Ids.site("swall" if i<9 else "wall") if not stock.k is String else ("core:swall" if i<9 else "core:wall")
   s.next_id+=1
   b.id=s.next_id
   b.p=[floorf(home[0])+line[i].x+.5,floorf(home[1])+line[i].y+.5]
   b.hp=(900. if i<9 else 250.)*[1.,.6,.3][i%3]
   b.crew=[]
   list.append(b)
 s.sites.append_array(list)
 return list

# Every building of the horde camp as a match draws it: finished, half built, and worn down with a wall that turns.
func camp()->void:
 if not await review_map("camp"):return
 var data:Dictionary=JSON.parse_string(game.sim.snapshot())
 var home:=Vector2(game.s.home[0],game.s.home[1])
 for tour in 3:
  var fixture:=data.duplicate(true)
  var s:Dictionary=fixture.state
  clear_wild(s,60.)
  s.waves[0].next=80000
  var list:=camp_sites(s,home,tour)
  if not write_fixture(fixture):
   check(false,"camp fixture %d"%tour)
   continue
  if not game.hud.clear_view:hotkey(KEY_F10)
  await step(1)
  await wait_for(sites_shown,"all camp models in place")
  await view("camp%d-wide"%tour,home+Vector2(0.,-24.),62.)
  for b in game.s.sites:
   if int(b.id)<int(list[0].id):continue
   var d:Dictionary=w.rules.buildings[b.k]
   check(w.works.sites[b.id].key==d.model,"own model "+d.model)
   if not d.model=="D01":await view("camp%d-%s"%[tour,d.model],Vector2(b.x,b.z-.3),7.+d.width)
  if tour!=1:await view("camp%d-wall"%tour,home+Vector2(-13.,8.),12.)
 await leave()

func camp_sites(s:Dictionary,home:Vector2,tour:int)->Array:
 var stock:Dictionary=s.sites.filter(func(b):return b.seat!=game.s.seat).front()
 var kinds:=[]
 for k in w.rules.buildings.size():
  var d:Dictionary=w.rules.buildings[k]
  if d.icon[0]=="colony" and d.model!="D01":kinds.append(k)
 var list:=rows_of(s,stock,kinds,home+Vector2(-30.,-58.),60.,tour==1)
 # Three stretches, a corner and three more down from it.
 for i in 7:
  var row:=rows_of(s,stock,[Ids.site("D01")],home+Vector2(minf(i,3.)-16.,maxf(i-3.,0.)+6.),9.,false)
  row[0].hp*=[1.,.6,.3][i%3]
  list.append_array(row)
 if tour==2:for b in list:b.hp*=.4
 s.sites.append_array(list)
 return list

func land(map:int,id:String,sky:=0)->void:
 action("new")
 await frames()
 action("plot"+str(map))
 await frames()
 if sky:action("weather"+str(sky))
 if game.hud.fog_enabled:action("fog_1")
 await frames()
 action("found")
 if not await enter(id):return
 await step(20)
 var home:Vector2=w.focus
 await view(id+"-near",home,25.)
 await view(id+"-mid",home+Vector2(10.,-14.),52.)
 await view(id+"-far",home,110.)
 if id=="ring":
  for i in 9000:
   if game.s.night and w.watch.level>=1.:break
   if i==0:game.order({"op":"skip"})
   game.sim.advance(10)
   game.refresh(true)
   if game.s.status!=0:break
  check(game.s.night and w.watch.level>=1.,"fully dark before night captures")
  await view("night-near",home,25.)
  await view("night-mid",home,52.)
 await leave()

# A town under attack: engines and guns at work, a gate with friends in it, buildings close
# to ruin, and the same by night.
func onslaught()->void:
 if not await review_map("onslaught"):return
 var home:=Vector2(game.s.home[0],game.s.home[1])
 var data:Dictionary=JSON.parse_string(game.sim.snapshot())
 for night in 2:
  var fixture:=data.duplicate(true)
  machine_line(fixture.state,home,night==1)
  if not write_fixture(fixture):
   check(false,"onslaught fixture %d"%night)
   continue
  if not game.hud.clear_view:hotkey(KEY_F10)
  await step(1)
  await wait_for(sites_shown,"all building models in place")
  for i in 5:
   w.focus=home+Vector2(0.,13.)
   w.zoom=26.
   game.controls.aim()
   await step(16)
   if i==1:await view("onslaught%d-gate"%night,home+Vector2(-10.5,9.),9.)
   await view("onslaught%d-%d"%[night,i],home+Vector2(0.,13.),26. if i%2==0 else 15.)
 await leave()

func machine_line(s:Dictionary,home:Vector2,night:bool)->void:
 clear_wild(s,40.)
 s.waves[0].next=60 if night else 80000
 siege_line(s,home)
 attackers(s,home)

func siege_line(s:Dictionary,home:Vector2)->void:
 var stock:Dictionary=s.sites.filter(func(b):return b.seat==game.s.seat).front()
 var x:=-12.
 for key in ["gate","tower","catapult","ballista","frost","ballista","house","barracks","saw"]:
  var d:Dictionary=w.rules.buildings[w.Ids.site(key)]
  var b:=stock.duplicate(true)
  b.k=w.Ids.site(key) if not stock.k is String else d.uid
  s.next_id+=1
  b.id=s.next_id
  b.p=[floorf(home.x+x)+fmod(d.width,2.)*.5+floorf(d.width*.5),floorf(home.y+9.)+fmod(d.depth,2.)*.5]
  b.hp=d.hp*(.2 if key in ["house","barracks","saw"] else 1.)
  b.crew=[]
  s.sites.append(b)
  x+=d.width+(1. if key!="gate" else 2.)

func attackers(s:Dictionary,home:Vector2)->void:
 var own:Dictionary=s.units.filter(func(u):return u.seat==game.s.seat).front()
 # One of the player's own walks up to the gate.
 own.pos=[home.x-10.4,home.y+7.6]
 own.prev=own.pos
 own.goal=null
 for i in 60:
  var u:=own.duplicate(true)
  s.next_id+=1
  u.id=s.next_id
  var kind:="fatty" if i%9==0 else ("walker-a" if i%2 else "runner")
  u.k="core:"+kind if own.k is String else w.Ids.unit(kind)
  u.hp=320. if i%9==0 else 40.
  u.max=u.hp
  u.seat=1
  u.pos=[home.x-14.+i%20*1.5,home.y+26.+floorf(i/20.)*1.6]
  u.prev=u.pos
  u.goal=null
  s.units.append(u)
