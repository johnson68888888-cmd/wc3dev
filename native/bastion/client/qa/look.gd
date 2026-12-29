# Fixed steps and cameras for visual review. The same seed and orders give comparable frames before and after a change.
extends "res://qa/courts.gd"
# The dead who break walls, and the giants, let loose on a row of plain houses.
func breach()->void:
 if not await review_map("breach"):return
 var seen:={}
 for d in game.s.dens:
  if seen.has(d[2]):continue
  seen[d[2]]=true
  await view("den%d"%int(d[2]),Vector2(d[0],d[1]),12.)
 var fixture:Dictionary=JSON.parse_string(game.sim.snapshot())
 var s:Dictionary=fixture.state
 var home:Array=game.s.home
 var foe:Dictionary=s.units.filter(func(u):return u.seat!=game.s.seat).front()
 var stock:Dictionary=s.sites.filter(func(b):return b.seat==game.s.seat).front()
 s.units=s.units.filter(func(u):return u.seat==game.s.seat)
 s.wilderness=[]
 for c in s.camps:c.left=0
 for tree in s.trees:
  if Vector2(tree.p[0]-home[0],tree.p[1]-home[1]).length()<45.:tree.stock=0
 breach_line(stock,foe,s,home)
 if not renewed(fixture):
  check(false,"breach")
  return
 check(game.sim.start_stream(),"stream")
 game.threaded=true
 game.live_qa=true
 game.set_pause(false)
 hotkey(KEY_F10)
 for j in 12:
  await get_tree().create_timer(.55).timeout
  await view("breach%02d"%j,Vector2(home[0]-5.,home[1]+15.),20.)
 await leave()

func breach_line(stock:Dictionary,foe:Dictionary,s:Dictionary,home:Array)->void:
 var key_of:=func(list:Array,key:String,like):return "core:"+key if like is String else list.find_custom( \
  func(d):return d.key==key)
 var house:int=w.rules.buildings.find_custom(func(d):return d.uid=="core:house")
 for i in 6:
  var x:float=home[0]-15.+i*6.
  var b:=stock.duplicate(true)
  b.k="core:house" if stock.k is String else house
  s.next_id+=1
  b.id=s.next_id
  b.p=[floorf(x)+fmod(w.rules.buildings[house].width,2.)*.5,floorf(home[1]+12.)+fmod(w.rules.buildings[house].depth,
   2.)*.5]
  b.hp=w.rules.buildings[house].hp
  b.left=0
  b.duration=0
  b.crew=[]
  s.sites.append(b)
  for j in 1 if i>3 else 3:
   var u:=foe.duplicate(true)
   s.next_id+=1
   u.id=s.next_id
   u.k=key_of.call(w.rules.units,["ram","breaker","bloat","witch","champion","visitor-chief1"][i],foe.k)
   u.camp=0
   u.hp=900.
   u.max=900.
   u.pos=[x-1.5+j*1.5,home[1]+18.]
   u.prev=u.pos.duplicate()
   s.units.append(u)

# Where the most of the horde stands together now.
func thickest()->Vector2:
 var cells:={}
 for u in JSON.parse_string(game.sim.snapshot()).state.units:
  if u.seat==game.s.seat:continue
  var c:=Vector2i(roundi(u.pos[0]/12.),roundi(u.pos[1]/12.))
  cells[c]=cells.get(c,0)+1
 var best:=Vector2i.ZERO
 for c in cells:
  if cells[c]>cells.get(best,0):best=c
 print("MEASURE thickest ",cells.get(best,0)," of ",cells.values().reduce(func(a,b):return a+b,0))
 return Vector2(best)*12.

# A real ninth wave on nightmare, as it walks in: who comes, how it looks and what it costs.
func ninth()->void:
 if not await review_map("ninth"):return
 var fixture:Dictionary=JSON.parse_string(game.sim.snapshot())
 var s:Dictionary=fixture.state
 s.difficulty=2.2
 s.waves[0].number=8
 s.waves[0].next=s.step+20
 s.units=s.units.filter(func(u):return u.seat==game.s.seat)
 s.wilderness=[]
 for c in s.camps:c.left=0
 for b in s.sites:b.hp=1e7
 if not renewed(fixture):
  check(false,"ninth")
  return
 await step(420)
 var told:={}
 var n:=0
 var horde:Array=JSON.parse_string(game.sim.snapshot()).state.units
 for u in horde:
  var key:String=(u.k if u.k is String else w.rules.units[int(u.k)].uid).trim_prefix("core:")
  u.k=key
  told[key]=told.get(key,0)+1
  if key in ["breaker","ram","bloat","witch"]:
   n+=1
 print("MEASURE ninth ",told)
 check(n>0,"specials in the ninth")
 for u in horde:
  var key:String=u.k
  if key in ["breaker","witch","bloat","ram"] and told.has(key):
   told.erase(key)
   await view("ninth-"+key,Vector2(u.pos[0],u.pos[1]),13.)
 await time_ninth()
 await leave()

func time_ninth()->void:
 # Now it runs by itself: what counts is the rate while it fights.
 var held:bool=game.live_qa
 game.live_qa=true
 game.set_pause(false)
 for z in [40.,24.]:
  var from:=int(game.s.step)
  await clocked("ninth",thickest(),z)
  check(int(game.s.step)>from,"the ninth moves while it is timed")
  check(int(game.s.status)==0,"the ninth is still being fought")
  await shot("ninth-wide" if z>30. else "ninth-near")
 game.set_pause(true)
 game.live_qa=held

func run(host,path:String)->void:
 game=host
 out=path+"/"
 for a in OS.get_cmdline_user_args():
  if a.begins_with("only="):picks=a.trim_prefix("only=").split(",")
 await frames(4)
 if picks.has("strip"):await preload("res://qa/strip.gd").run(self)
 if picks.has("fire"):
  await preload("res://qa/fire.gd").new().tour(self)
  print("LOOK failures=",failed)
  game.shutdown(0 if not failed else 1)
  return
 if wants("mass"):await mass()
 if wants("onslaught"):await onslaught()
 if wants("casts"):await casts()
 if wants("fray"):await fray()
 if wants("five"):await calamities()
 if picks.has("moves"):await moves()
 if picks.has("knight"):await preload("res://qa/knight.gd").new().run(self)
 if picks.has("pace"):await pace()
 if picks.has("sound"):await sounds()
 if picks.has("country"):await country()
 if picks.has("loot"):await loot()
 if picks.has("town"):await town()
 if picks.has("court"):await court()
 if picks.has("realms"):await realms()
 if picks.has("ninth"):await ninth()
 if picks.has("breach"):await breach()
 if picks.has("hired"):await hired()
 if picks.has("forge"):await court("mech-","forge","机械")
 if wants("ring"):await land(0,"ring")
 if wants("lake"):await land(2,"lake",1)
 if wants("snow"):await land(3,"snow",2)
 print("LOOK failures=",failed)
 game.shutdown(0 if not failed else 1)
