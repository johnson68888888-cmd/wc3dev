# Review audio, courts and hired fighters.
extends "res://qa/landscape.gd"

# Plays for real and reads the buses, so a silent track or a missing recording shows up without anybody listening.
func listen(id:String,seconds:float)->Dictionary:
 var top:={"Units":-200.,"Nature":-200.,"Music":-200.}
 game.paused=false
 var before:int=w.scape.played
 var until:=Time.get_ticks_msec()+int(seconds*1000.)
 while Time.get_ticks_msec()<until:
  await frames(1)
  for bus in top:top[bus]=maxf(top[bus],AudioServer.get_bus_peak_volume_left_db(AudioServer.get_bus_index(bus),0))
 game.paused=true
 var beds:Array=w.scape.beds.keys().filter(func(k):return w.scape.beds[k].playing)
 print("MEASURE sound ",id," played=",w.scape.played-before," mood=",w.scape.mood," beds=",beds," peaks=",top)
 return top

func sounds()->void:
 action("siege")
 await frames()
 action("mass")
 if not await enter("mass"):return
 check(is_equal_approx(w.voices.clip("cast-rewind-rise",0).get_length(),1.55),"rewind lead-in")
 check(is_equal_approx(w.voices.clip("cast-rewind",0).get_length(),1.2),"native rewind stroke")
 check(w.voices.clip("sky:coil",0).get_length()>0.,"sky tower recording")
 for k in w.scape.book.units.size():
  var u=w.scape.book.units[k]
  if not w.rules.units[k].uid.begins_with("core:"):continue
  check(u!=null and u.uid==w.rules.units[k].uid,"sound row "+w.rules.units[k].uid)
  if u==null:continue
  for act in w.scape.ACTS+["impact"]:check(w.scape.clip(u[act]).get_length()>.05,"recording "+u[act])
 for id in w.scape.book.clips:check(w.scape.clip(id).get_length()>.02,"cut "+id)
 w.focus=Vector2.ZERO
 w.zoom=40.
 var began:=Time.get_ticks_usec()
 for i in 100:w.scape.bodies()
 var a:=Time.get_ticks_usec()
 for i in 20:w.scape.survey(game.s)
 print("MEASURE sound cost bodies us=",(a-began)/100," survey us=",(Time.get_ticks_usec()-a)/20)
 var loud:=await listen("mass",7.)
 check(loud.Units>-24. and w.scape.mood=="tense","fighters are heard over tense music")
 await leave()
 check(w.scape.beds.values().all(func(s):return not s.playing),"menu is silent")
 for map in [0,2,3]:
  action("new")
  await frames()
  action("plot"+str(map))
  await frames()
  if map>1:action("weather"+str(map-1))
  await frames()
  action("found")
  if not await enter("land"):return
  game.order({"op":"select","lo":[w.focus.x-30.,w.focus.y-30.],"hi":[w.focus.x+30.,w.focus.y+30.],"add":false})
  await frames(4)
  game.refresh(true)
  await frames(2)
  check(game.s.count>0 and w.scape.mouth.playing,"selection reply")
  var heard:=await listen("map"+str(map),5.)
  check(heard.Nature>-50. and heard.Music>-50.,"landscape and music")
  check(w.scape.mood=="calm","calm by day")
  if game.s.count>0:
   w.scape.mouth.stop()
   game.order({"op":"move","p":[w.focus.x+6.,w.focus.y],"kind":"move","queued":false})
   check(w.scape.mouth.playing,"order reply")
  await leave()

# The horde's camps in the wild, guarded and cleared. Then the towers of the arcane court by the keep, half built and at
# work, with their page of the menu.
func court(kind:="spire-",tag:="court",page:="奥术",plot:="plot5")->void:
 if not await review_map(tag,plot):return
 var seen:={}
 for d in game.s.dens:
  if seen.has(d[2]) or tag!="court":continue
  seen[d[2]]=Vector2(d[0],d[1])
  await view("den%d"%int(d[2]),seen[d[2]],12.)
 var data:Dictionary=JSON.parse_string(game.sim.snapshot())
 var home:Array=game.s.home
 for tour in 2:
  var fixture:=data.duplicate(true)
  var s:Dictionary=fixture.state
  s.units=s.units.filter(func(u):return u.seat==game.s.seat)
  for c in s.camps:c.left=0
  s.wilderness=[]
  for tree in s.trees:
   if Vector2(tree.p[0]-home[0],tree.p[1]-home[1]).length()<40.:tree.stock=0
  court_sites(s,kind,tag,home,tour)
  court_attackers(s,data,home,tour)
  if not renewed(fixture):
   check(false,tag+" %d"%tour)
   continue
  await step(30)
  await view(tag+"%d"%tour,Vector2(home[0],home[1])-Vector2(0.,4.),46.)
  if tour and tag=="court" and picks.has("dome"):
   # One more blow and it bursts.
   await step(40)
   fixture=JSON.parse_string(game.sim.snapshot())
   check(fixture.state.realm.wards.size()>0,"dome up")
   for u in fixture.state.realm.wards:u.held=1e6
   if not renewed(fixture):check(false,"dome")
  if tour:
   await court_fight(home,tag,kind,seen,page)
 await leave()

func court_sites(s:Dictionary,kind:String,tag:String,home:Array,tour:int)->void:
 var stock:Dictionary=s.sites.filter(func(b):return b.seat==game.s.seat).front()
 var i:=0
 for k in w.rules.buildings.size():
  var d:Dictionary=w.rules.buildings[k]
  if not d.model.begins_with(kind):continue
  var b:=stock.duplicate(true)
  b.k=k if not stock.k is String else d.uid
  s.next_id+=1
  b.id=s.next_id
  var turn:=TAU*i/(7. if tag=="court" else 8.)+(PI/8. if i>7 else 0.)
  var far:=15. if i<8 else 25.
  b.p=[floorf(home[0]+sin(turn)*far)+fmod(d.width,2.)*.5,floorf(home[1]+cos(turn)*far)+fmod(d.depth,2.)*.5]
  b.hp=d.hp
  b.left=0 if tour else int(d.seconds*10.)
  b.duration=0 if tour else int(d.seconds*20.)
  b.crew=[]
  s.sites.append(b)
  i+=1

func court_attackers(s:Dictionary,data:Dictionary,home:Array,tour:int)->void:
 if tour:
  var foe=data.state.units.filter(func(u):return u.seat!=game.s.seat).front()
  for j in 60:
   var u:Dictionary=foe.duplicate(true)
   s.next_id+=1
   u.id=s.next_id
   u.k=w.rules.units.find_custom(func(d):return d.key=="walker-a") if not foe.k is String else "core:walker-a"
   u.camp=0
   u.hp=400.
   u.pos=[home[0]-9.+j%20,home[1]-27.-floorf(j/20.)*1.5]
   u.prev=u.pos.duplicate()
   s.units.append(u)

func court_fight(home:Array,tag:String,kind:String,seen:Dictionary,page:String)->void:
 # Spells are drawn from the running game only.
 check(game.sim.start_stream(),"stream")
 game.threaded=true
 game.live_qa=true
 game.set_pause(false)
 for j in 8:
  await get_tree().create_timer(.12 if picks.has("dome") else .9).timeout
  await view(tag+"-fight%d"%j,Vector2(home[0],home[1])-Vector2(0.,8.),44.)
 if picks.has("dome"):
  # Every house of this kind in the hand, over a free place and over a taken one.
  game.set_pause(true)
  for k in w.rules.buildings.size():
   if not w.rules.buildings[k].model.begins_with(kind):continue
   game.hud.placing=k
   for at:Vector2 in [Vector2(-14.,-24.),Vector2(0.,0.)]:
    var p:=Vector2(home[0],home[1])+at
    await view("away",p,18.)
    var e:=InputEventMouseMotion.new()
    e.position=w.pixel(p)
    e.global_position=e.position
    Input.parse_input_event(e)
    await frames(20)
    await view("ghost%d-%d"%[k,int(at.y!=0.)],p,18.)
  game.hud.placing=-1
 for t in seen:await view("den%d-cold"%int(t),seen[t],12.)
 game.hud.build_tab=page
 game.controls.action("tab0")
 await view(tag+"-page",Vector2(home[0],home[1]),30.)
 var well:Array=game.s.sites.filter(func(b):return w.rules.buildings[b.k].model in ["spire-T07","mech-P04"])
 game.order({"op":"pick","id":int(well[0].id)})
 await get_tree().create_timer(.5).timeout
 await view(tag+"-card",Vector2(well[0].x,well[0].z),24.)

# The five domains of the endless plains as they are dressed.
func realms()->void:
 action("new")
 await frames()
 action("plot5")
 await frames()
 if game.hud.fog_enabled:action("fog_1")
 await frames()
 action("found")
 if not await enter("realms"):return
 for d in w.rules.maps[5].layer.domains:
  await view("realm-"+str(d.id),Vector2(d.x,d.z),52.)
 await leave()

# Everybody the lodge and the altar sell, each with a crowd of its own to fight, by house.
func hired()->void:
 if not await review_map("hired"):return
 var home:Array=game.s.home
 var data:Dictionary=JSON.parse_string(game.sim.snapshot())
 var own=data.state.units.filter(func(u):return u.seat==game.s.seat).front()
 var foe=data.state.units.filter(func(u):return u.seat!=game.s.seat).front()
 var houses:={"tide":[],"sky":[],"court":[],"land":[]}
 var known:={"tide":["tide-priest","ray-hunter","scarlet-veil","reef-pincer","drowned-guard","abyss-empress"],
  "sky":["steel-guard","sky-falcon","storm-wolf","sky-mender","rift-scorpion","sky-arbiter","mountain-titan",
   "star-drake","sky-emperor"],
  "land":["hammer-guard","dwarf-gunner","dwarf-mortar","woodland-pikeman","net-hunter","ivory-priestess","colossus",
   "caldera","tomb-oak","crown-stag"]}
 for d in w.rules.units:
  if not d.key.begins_with("hire-"):continue
  var name_of:String=d.key.trim_prefix("hire-")
  var home_of:="court"
  for id in known:if name_of in known[id]:home_of=id
  houses[home_of].append(d)
 for house in houses:
  if picks.size()>1 and not picks.has(house):continue
  var fixture:=data.duplicate(true)
  var s:Dictionary=fixture.state
  s.units=[]
  for c in s.camps:c.left=0
  s.wilderness=[]
  s.waves[0].next=80000
  for tree in s.trees:tree.stock=0
  var i:=hire_group(houses,house,s,home,own,foe)
  if not renewed(fixture):
   check(false,"hired "+house)
   continue
  # Spells are drawn from the running game only, and that takes one house at a time.
  if picks.has(house):
   check(game.sim.start_stream(),"stream")
   game.threaded=true
   game.live_qa=true
   game.set_pause(false)
   hotkey(KEY_F10)
  for j in 9 if picks.has(house) else 5:
   if picks.has(house):await get_tree().create_timer(.75).timeout
   else:await step(23)
   await view("hired-%s%d"%[house,j],Vector2(home[0],home[1]+19.+floorf((i-1)/5.)*7.),38. if i<6 else 46.)
 await leave()

func hire_group(houses:Dictionary,house:String,s:Dictionary,home:Array,own:Dictionary,foe:Dictionary)->int:
 var i:=0
 for d in houses[house]:
  var spot:=Vector2(home[0]-20.+i%5*10.,home[1]+17.+floorf(i/5.)*14.)
  for j in 9:
   var u:Dictionary=(own if j==0 else foe).duplicate(true)
   s.next_id+=1
   u.id=s.next_id
   var key:String="core:"+str(d.key) if j==0 else "core:walker-a"
   u.k=key if own.k is String else w.rules.units.find(d) if j==0 else w.rules.units.find_custom(
    func(q):return q.key=="walker-a")
   if j:u.camp=0
   u.hp=d.hp if j==0 else 900.
   u.max=u.hp
   u.pos=[spot.x,spot.y] if j==0 else [spot.x-1.5+(j-1)%4,spot.y+4.+floorf((j-1)/4.)]
   u.prev=u.pos.duplicate()
   s.units.append(u)
  i+=1
 return i
