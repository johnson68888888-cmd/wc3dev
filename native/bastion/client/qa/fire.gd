# Everything that can burn, side by side on open ground: a patch, a line, trees, houses, bowls, bodies. Then the price.
extends RefCounted
var look
var w
var home:Vector2

func cell(p:Vector2)->String:
 return str(int(floorf(p.x)+256.)+512*int(floorf(p.y)+256.))

func light(s:Dictionary,p:Vector2,tree:=false,fuel:=60000)->void:
 s.land.flame[cell(p)]={"fuel":fuel,"safe":true,"tree":tree}

func site(s:Dictionary,stock:Dictionary,key:String,p:Vector2,share:float,burning:bool)->void:
 var k:int=w.Ids.site(key)
 var d:Dictionary=w.rules.buildings[k]
 var b:=stock.duplicate(true)
 b.k="core:"+key if stock.k is String else k
 s.next_id+=1
 b.id=s.next_id
 b.p=[floorf(p.x)+fmod(d.width,2.)*.5,floorf(p.y)+fmod(d.depth,2.)*.5]
 b.hp=d.hp*share
 b.left=0
 b.duration=0
 b.crew=[]
 s.sites.append(b)
 if not burning:return
 for x in int(d.width):
  for z in int(d.depth):light(s,Vector2(b.p[0]-d.width*.5+x+.5,b.p[1]-d.depth*.5+z+.5))

func field(s:Dictionary,crowd:int)->void:
 var own:Dictionary=s.sites.filter(func(b):return b.seat==look.game.s.seat).front()
 for tree in s.trees:
  if Vector2(tree.p[0],tree.p[1]).distance_to(home)<44.:tree.stock=0
 for x in range(-6,7):
  for z in range(-5,6):
   if Vector2(x,z*1.15).length()+1.3*sin(x*1.7+z*.9)<4.6:light(s,home+Vector2(x-13.,z+12.))
 for i in 9:light(s,home+Vector2(-20.+i,19.+floorf(sin(i*.8)*1.4)))
 light(s,home+Vector2(-5.,18.))
 site(s,own,"house",home+Vector2(3.,10.),.8,true)
 site(s,own,"tower",home+Vector2(8.,10.),.8,true)
 site(s,own,"barracks",home+Vector2(13.,10.),.8,true)
 for i in 4:site(s,own,"wall",home+Vector2(3.+i,15.),.8,true)
 site(s,own,"house",home+Vector2(9.,15.),.2,false)
 site(s,own,"warehouse",home+Vector2(13.,16.),.2,false)
 site(s,own,"brazier",home+Vector2(-2.,9.),1.,false)
 site(s,own,"gate",home+Vector2(3.,20.),1.,false)
 site(s,own,"mercenaryCamp",home+Vector2(9.,21.),1.,false)
 if crowd:
  for x in 30:
   for z in 18:
    if sin(x*.9)+cos(z*1.1+x*.3)>-.9:light(s,home+Vector2(x-15.,z+24.))

# Groves and the walking dead on fire, away from the town.
func grove(s:Dictionary)->Vector2:
 var best:=Vector2.ZERO
 var most:=-1
 var spots:=[]
 for tree in s.trees:if tree.stock>0:spots.append(Vector2(tree.p[0],tree.p[1]))
 for i in range(0,spots.size(),maxi(1,spots.size()/40)):
  var n:=spots.filter(func(p):return p.distance_to(spots[i])<7.).size()
  if n>most and spots[i].distance_to(home)<70.:
   most=n
   best=spots[i]
 for p in spots:if p.distance_to(best)<4.5:light(s,p,true)
 return best

func dead(s:Dictionary)->void:
 var foe:Dictionary=s.units.filter(func(u):return u.seat!=look.game.s.seat).front()
 s.units=s.units.filter(func(u):return u.seat==look.game.s.seat)
 var kinds:=["walker-a","walker-a","ram","champion","walker-a","bloat","walker-a","walker-a"]
 for i in 8:
  var u:=foe.duplicate(true)
  s.next_id+=1
  u.id=s.next_id
  u.k="core:"+kinds[i] if foe.k is String else w.rules.units.find_custom(func(d):return d.key==kinds[i])
  u.camp=0
  u.hp=90000.
  u.max=90000.
  u.burn=60000
  u.pos=[home.x-6.+i%4*2.2,home.y+25.+floorf(i/4.)*2.6]
  u.prev=u.pos.duplicate()
  s.units.append(u)

# Pots and shells in flight, where they burst, what they set alight, and how it goes out.
func shots(s:Dictionary)->void:
 var foe:Dictionary=s.units.filter(func(u):return u.seat!=look.game.s.seat).front()
 var own:Dictionary=s.units.filter(func(u):return u.seat==look.game.s.seat).front()
 s.units=[]
 for i in 18:
  var ours:bool=i<6
  var u:Dictionary=(own if ours else foe).duplicate(true)
  s.next_id+=1
  u.id=s.next_id
  var key:String=("mortar" if i%2 else "firebearer") if ours else "walker-a"
  u.k="core:"+key if own.k is String else w.rules.units.find_custom(func(d):return d.key==key)
  if not ours:u.camp=0
  u.hp=500.
  u.max=500.
  u.pos=[home.x-3.+i*1.3,home.y+24.] if ours else [home.x-3.+i%6*1.4,home.y+32.+floorf(i/6.)*1.2]
  u.prev=u.pos.duplicate()
  s.units.append(u)

func game_aim()->void:
 w.focus=Vector2(-45.,-2.)
 look.game.hud.follow=-1
 look.game.controls.aim()

# What the script side costs: a step in which the fires changed, and one in which they did not.
func script_time(id:String)->void:
 for fresh in [true,false]:
  var t:=Time.get_ticks_usec()
  for i in 50:
   if fresh:w.watch.last_marks=PackedFloat32Array()
   w.watch.tend(look.game.s)
  print("MEASURE ",id," script ms=",(Time.get_ticks_usec()-t)/50e3," changed=",fresh," fires=",
   w.sim.batch(-4).size()>>4)

func tour(host)->void:
 look=host
 look.action("new")
 await look.frames()
 look.action("plot0")
 await look.frames()
 if look.game.hud.fog_enabled:look.action("fog_1")
 await look.frames()
 look.action("found")
 if not await look.enter("fire"):return
 w=look.w
 await look.step(8)
 home=Vector2(look.game.s.home[0],look.game.s.home[1])
 var data:Dictionary=JSON.parse_string(look.game.sim.snapshot())
 if look.picks.has("mass"):
  await mass_fire()
  return
 for part in ["day","night","crowd","shots"]:
  if look.picks.size()>1 and not look.picks.has(part):continue
  var fixture:=data.duplicate(true)
  var s:Dictionary=fixture.state
  s.wilderness=[]
  for c in s.camps:c.left=0
  s.waves[0].next=int(s.step)+(260 if part=="night" else 80000)
  if part=="shots":shots(s)
  else:
   dead(s)
   field(s,int(part=="crowd"))
  var wood:=grove(s) if part!="shots" else home
  if not look.renewed(fixture):
   look.check(false,"fire "+part)
   return
  if look.game.hud.visible:look.hotkey(KEY_F10)
  await look.step(150 if part=="night" else 7)
  if part=="shots":
   for i in 14:
    await look.step(2 if i<10 else 8)
    await look.view("fire-shots-%02d"%i,home+Vector2(0.,30.),15.)
   continue
  if part=="crowd":
   await crowd_fire(s,fixture)
   continue
  await look.view("fire-%s-field"%part,home+Vector2(-2.,14.),30.)
  if look.picks.has("brief"):continue
  await hearths(part,wood)
 await look.leave()

func mass_fire()->void:
 await look.leave()
 look.action("siege")
 await look.frames()
 look.action("mass")
 if not await look.enter("mass"):return
 w=look.w
 await look.step(101)
 for z in [20.,45.,90.]:
  w.zoom=z
  game_aim()
  await look.frames(3)
  script_time("mass %d"%z)
 await look.leave()

func crowd_fire(s:Dictionary,fixture:Dictionary)->void:
 await look.view("fire-crowd",home+Vector2(0.,30.),46.)
 script_time("crowd")
 for z in [26.,46.,90.]:await look.clocked("crowd",home+Vector2(0.,30.),z)
 # The same field with its fires put out.
 s.land.flame={}
 for u in s.units:u.burn=0
 if look.renewed(fixture):
  await look.step(6)
  for z in [26.,46.,90.]:await look.clocked("cold",home+Vector2(0.,30.),z)

func hearths(part:String,wood:Vector2)->void:
 await look.view("fire-%s-wood"%part,wood,24.)
 for i in 4 if part=="day" else 1:
  await look.step(3)
  await look.view("fire-%s-patch%d"%[part,i],home+Vector2(-13.,13.),12.)
  await look.view("fire-%s-body%d"%[part,i],home+Vector2(-2.7,26.),9.)
 await look.view("fire-%s-house"%part,home+Vector2(8.,12.),15.)
 await look.view("fire-%s-bowls"%part,home+Vector2(7.,19.5),13.)
 await look.view("fire-%s-tree"%part,wood,13.)
 await look.view("fire-%s-brazier"%part,home+Vector2(-2.,9.),7.)
 await look.view("fire-%s-wide"%part,home+Vector2(-2.,14.),70.)
