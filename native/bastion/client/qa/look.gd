# Fixed steps and cameras for visual review. The same seed and orders give comparable frames before and after a change.
extends "res://qa.gd"
var w
var picks:=PackedStringArray()

func wants(id:String)->bool:
 return picks.is_empty() or picks.has(id)

func enter(id:String)->bool:
 for i in 200:
  await frames(1)
  if game.mode=="battle":break
 if game.mode!="battle":
  check(false,"enter "+id)
  return false
 w=game.world
 game.paused=true
 key(KEY_F10)
 return true

func key(code:Key)->void:
 var e:=InputEventKey.new()
 e.pressed=true
 e.keycode=code
 game._input(e)

func step(n:int)->void:
 for i in n:
  game.sim.advance(1)
  if i%4==3 or i==n-1:game.refresh(true)
 await frames(2)

func view(id:String,p:Vector2,z:float)->void:
 game.hud.follow=-1
 w.focus=p
 w.zoom=z
 game.controls.aim()
 await frames(3)
 await shot(id)

func leave()->void:
 key(KEY_F10)
 game.menu()
 await frames()

func mass()->void:
 action("siege")
 await frames()
 action("mass")
 if not await enter("mass"):return
 await step(320)
 await view("mass-wide",Vector2(.5,0.),115.)
 await view("mass-front",Vector2(-57.,-3.),34.)
 await view("mass-near",Vector2(55.,-8.),19.)
 await leave()

# The camera waits at the line before the first blow, so every wound, shot and footstep of the fight is on the picture.
func fray()->void:
 action("siege")
 await frames()
 action("mass")
 if not await enter("fray"):return
 for tour in [["fray-far",Vector2(-45.,-2.),48.,280],["fray-line",Vector2(-45.,-2.),17.,24],["fray-close",Vector2(-45.,-2.),9.,24]]:
  w.focus=tour[1]
  w.zoom=tour[2]
  game.hud.follow=-1
  game.controls.aim()
  await step(tour[3])
  for i in 2:
   await step(3)
   await shot("%s%d"%[tour[0],i])
 for i in 5:
  await step(150)
  if i>1:await view("fray-after%d"%i,Vector2(-47.,-2.),15.)
 print("MEASURE marks drops=",w.impacts.next[0]," pools=",w.impacts.next[1]," rays=",w.impacts.next[2]," prints=",w.impacts.next[3])
 await leave()

# Every one-shot effect of heroes and items side by side on open ground, early and at its height.
const CASTS=[
 ["flare",3.2,2.2],["pierce",.9,.52],["pierceBoom",2.6,.58],["dawn",5.,1.6],["windwalk",3.,.7],["meteor",3.,.85],
 ["stomp",4.,.9],["cleave",3.,.33],["thorns",3.,.5],["echo",3.,.8],["dash",1.2,.5],["slash",2.8,.5],
 ["bladeWave",2.6,.6],["stormEnd",3.,1.],["frostnova",4.,1.2],["frostwyrm",4.4,1.4],["frostTip",2.,.48],["frostmourne",2.4,.68],
 ["raiseghoul",1.6,.9],["summon",.74,.8],["ghoulBurst",2.4,.82],["soul",1.65,1.],["burst",2.2,.53],["windNova",2.6,.55],
 ["level",1.75,1.5],["rise",1.8,1.15],["promotion",1.15,.92],["drink",1.44,.64],["haste",1.6,.82],["recall",2.25,.9],
 ["taken",3.,2.],["overrun",3.,2.],["treasure",20.,1.9],["rockfall",3.,1.65],["acid",.86,1.3],["chain",1.,.28],
 ["mirror",1.2,.31],["bloodFront",2.,.8],["snowFront",2.,.8],["ironFront",2.,.8],["rime",2.5,1.],["fault",2.5,1.]]
func casts()->void:
 action("siege")
 await frames()
 action("mass")
 if not await enter("casts"):return
 await step(2)
 for page in ceili(CASTS.size()/12.):
  for phase in [.22,.6]:
   var rows:=[]
   for i in 12:
    var n:int=page*12+i
    if n>=CASTS.size():break
    var c:Array=CASTS[n]
    var p:=Vector2(-15.+i%4*10.,-9.+floorf(i/4.)*9.)
    var life:int=ceili(c[2]*20.)
    rows.append({"id":n+1,"key":c[0],"p":[p.x-1.5,p.y],"q":[p.x+1.5,p.y],"radius":c[1],"start":int(game.s.step)-int(life*phase),"life":life,"seat":0})
   game.s.effects=rows
   w.current.effects=rows
   await view("casts-%d-%s"%[page,"early" if phase<.5 else "late"],Vector2(0.,1.),33.)
   if picks.has("cost") and page<2 and phase<.5:await clocked("twelve casts",Vector2(0.,1.),33.)
 if picks.has("cost"):
  game.s.effects=[]
  w.current.effects=[]
  await clocked("no casts",Vector2(0.,1.),33.)
 await leave()

func calamities()->void:
 action("siege")
 await frames()
 action("five")
 if not await enter("five"):return
 var order:=[[49,2],[53,1],[53,0],[59,3],[66,4]]
 for item in order:
  if item[0]>game.s.step:await step(item[0]-int(game.s.step))
  game.siege_camera(item[1])
  await frames(3)
  await shot("five-%d"%item[1])
 game.siege_camera(-1)
 await shot("five-wide")
 await leave()

# One contact strip per ultimate: the whole move at a fixed stride.
func moves()->void:
 action("siege")
 await frames()
 action("five")
 if not await enter("moves"):return
 for n in 13:
  await step(28 if n==0 else 6)
  for i in 5:
   game.siege_camera(i)
   await frames(2)
   await shot("move-%d-%02d"%[i,n])
 await leave()

func get_node_count_of(n:Node)->int:
 var total:=0
 for c in n.find_children("*","GeometryInstance3D",true,false):total+=int(c.is_visible_in_tree())
 return total

func clocked(id:String,p:Vector2,z:float)->void:
 w.focus=p
 w.zoom=z
 game.controls.aim()
 await frames(20)
 var t:=Time.get_ticks_usec()
 await frames(300)
 print("MEASURE ",id," zoom=",z," fps=",roundi(300e6/(Time.get_ticks_usec()-t))," draws=",RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)," triangles=",RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME)," nodes=",get_node_count_of(w)," video MB=",roundi(RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED)/1e6))

# A real map: how long the land takes to build, then its frame rate from the ground up.
func country()->void:
 action("new")
 await frames()
 action("plot0")
 await frames()
 if game.hud.fog_enabled:action("fog_1")
 await frames()
 var t:=Time.get_ticks_msec()
 action("found")
 if not await enter("country"):return
 print("MEASURE country built ms=",Time.get_ticks_msec()-t)
 await step(20)
 var home:Vector2=w.focus
 for z in [25.,52.,110.]:await clocked("country",home,z)
 await leave()

# Frames per second with the camera down in the line, where the detailed bodies are drawn.
func pace()->void:
 action("siege")
 await frames()
 action("mass")
 if not await enter("pace"):return
 await step(320)
 for z in [14.,22.,29.5,31.,41.,43.]:
  await clocked("line",Vector2(-57.,-3.),z)
 await leave()

func loot()->void:
 action("siege")
 await frames()
 action("mass")
 if not await enter("loot"):return
 await step(320)
 var p:Array=game.s.items.ground[0].p
 await view("loot",Vector2(p[0],p[1]),9.)
 await leave()

# Every building of the city on open ground: finished, half built, and at its highest level.
func town()->void:
 action("new")
 await frames()
 action("plot0")
 await frames()
 if game.hud.fog_enabled:action("fog_1")
 await frames()
 action("found")
 if not await enter("town"):return
 await step(8)
 var home:Array=game.s.home
 var data:Dictionary=JSON.parse_string(game.sim.snapshot())
 for tour in 3:
  var fixture:=data.duplicate(true)
  var s:Dictionary=fixture.state
  s.units=s.units.filter(func(u):return u.seat==game.s.seat)
  s.waves[0].next=80000
  for c in s.camps:c.left=0
  s.wilderness=[]
  for tree in s.trees:
   if Vector2(tree.p[0]-home[0],tree.p[1]-home[1]).length()<40.:tree.stock=0
  var owner:Dictionary=s.seats[int(game.s.seat)]
  if tour==2:for i in 7:owner.tech.levels[12+i]=[2,1,2,2,2,1,1][i]
  var stock:Dictionary=s.sites.filter(func(b):return b.seat==game.s.seat).front()
  var x:=-15.
  var z:=-24.
  var list:=[]
  for k in w.rules.buildings.size():
   var d:Dictionary=w.rules.buildings[k]
   if k==w.Ids.site("cc") or d.model.begins_with("spire-") or d.model.begins_with("mech-"):continue
   if x+d.width>16.:
    x=-15.
    z+=6.5
   var b:=stock.duplicate(true)
   b.k=k if not stock.k is String else d.uid
   s.next_id+=1
   b.id=s.next_id
   b.p=[floorf(home[0]+x)+fmod(d.width,2.)*.5+floorf(d.width*.5),floorf(home[1]+z)+fmod(d.depth,2.)*.5]
   b.hp=d.hp*(.45 if tour==1 else 1.)
   b.left=int(d.seconds*20*.5) if tour==1 else 0
   b.duration=int(d.seconds*20) if tour==1 else 0
   b.crew=[]
   list.append(b)
   x+=d.width+1.5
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
  var exp:=RegEx.new()
  exp.compile("\\.0(?=[,}\\]])")
  if not game.sim.restore(exp.sub(JSON.stringify(fixture,"",false,true),"",true)):
   check(false,"fixture %d"%tour)
   continue
  game.enter()
  game.paused=true
  if not game.hud.visible==false:key(KEY_F10)
  await step(1)
  await get_tree().create_timer(1.2).timeout
  var c:=Vector2(home[0],home[1])
  await view("town%d-wide"%tour,c+Vector2(0,-14.),40.)
  await view("town%d-keep"%tour,c+Vector2(0,1.),17.)
  if tour==0:await view("town-curtain",c+Vector2(0,8.),12.)
  for b in game.s.sites if not picks.has("brief") else []:
   if int(b.id)<int(list[0].id):continue
   var d:Dictionary=w.rules.buildings[b.k]
   await view("town%d-%s"%[tour,d.model],Vector2(b.x,b.z-.3),7.+d.width)
 await leave()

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
  await view("night-near",home,25.)
  await view("night-mid",home,52.)
 await leave()

# A town under attack: engines and guns at work, a gate with friends in it, buildings close to ruin, and the same by night.
func onslaught()->void:
 action("new")
 await frames()
 action("plot0")
 await frames()
 if game.hud.fog_enabled:action("fog_1")
 await frames()
 action("found")
 if not await enter("onslaught"):return
 await step(8)
 var home:=Vector2(game.s.home[0],game.s.home[1])
 var data:Dictionary=JSON.parse_string(game.sim.snapshot())
 for night in 2:
  var fixture:=data.duplicate(true)
  var s:Dictionary=fixture.state
  s.units=s.units.filter(func(u):return u.seat==game.s.seat)
  s.waves[0].next=60 if night else 80000
  for c in s.camps:c.left=0
  s.wilderness=[]
  for tree in s.trees:
   if Vector2(tree.p[0],tree.p[1]).distance_to(home)<40.:tree.stock=0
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
  var exp:=RegEx.new()
  exp.compile("\\.0(?=[,}\\]])")
  if not game.sim.restore(exp.sub(JSON.stringify(fixture,"",false,true),"",true)):
   check(false,"onslaught fixture %d"%night)
   continue
  game.enter()
  game.paused=true
  if not game.hud.visible==false:key(KEY_F10)
  await step(1)
  await get_tree().create_timer(1.2).timeout
  for i in 5:
   w.focus=home+Vector2(0.,13.)
   w.zoom=26.
   game.controls.aim()
   await step(16)
   if i==1:await view("onslaught%d-gate"%night,home+Vector2(-10.5,9.),9.)
   await view("onslaught%d-%d"%[night,i],home+Vector2(0.,13.),26. if i%2==0 else 15.)
 await leave()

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

func renewed(fixture:Dictionary)->bool:
 var exp:=RegEx.new()
 exp.compile("\\.0(?=[,}\\]])")
 if not game.sim.restore(exp.sub(JSON.stringify(fixture,"",false,true),"",true)):return false
 game.enter()
 game.paused=true
 return true

# The horde's camps in the wild, guarded and cleared. Then the towers of the arcane court by the keep, half built and at
# work, with their page of the menu.
func court(kind:="spire-",tag:="court",page:="奥术",plot:="plot5")->void:
 action("new")
 await frames()
 action(plot)
 await frames()
 if game.hud.fog_enabled:action("fog_1")
 await frames()
 action("found")
 if not await enter(tag):return
 await step(8)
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
 await leave()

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
 action("new")
 await frames()
 action("plot0")
 await frames()
 if game.hud.fog_enabled:action("fog_1")
 await frames()
 action("found")
 if not await enter("hired"):return
 await step(8)
 var home:Array=game.s.home
 var data:Dictionary=JSON.parse_string(game.sim.snapshot())
 var own=data.state.units.filter(func(u):return u.seat==game.s.seat).front()
 var foe=data.state.units.filter(func(u):return u.seat!=game.s.seat).front()
 var houses:={"tide":[],"sky":[],"court":[],"land":[]}
 var known:={"tide":["tide-priest","ray-hunter","scarlet-veil","reef-pincer","drowned-guard","abyss-empress"],
  "sky":["steel-guard","sky-falcon","storm-wolf","sky-mender","rift-scorpion","sky-arbiter","mountain-titan","star-drake","sky-emperor"],
  "land":["hammer-guard","dwarf-gunner","dwarf-mortar","woodland-pikeman","net-hunter","ivory-priestess","colossus","caldera","tomb-oak","crown-stag"]}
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
  var i:=0
  for d in houses[house]:
   var spot:=Vector2(home[0]-20.+i%5*10.,home[1]+17.+floorf(i/5.)*14.)
   for j in 9:
    var u:Dictionary=(own if j==0 else foe).duplicate(true)
    s.next_id+=1
    u.id=s.next_id
    var key:String="core:"+str(d.key) if j==0 else "core:walker-a"
    u.k=key if own.k is String else w.rules.units.find(d) if j==0 else w.rules.units.find_custom(func(q):return q.key=="walker-a")
    if j:u.camp=0
    u.hp=d.hp if j==0 else 900.
    u.max=u.hp
    u.pos=[spot.x,spot.y] if j==0 else [spot.x-1.5+(j-1)%4,spot.y+4.+floorf((j-1)/4.)]
    u.prev=u.pos.duplicate()
    s.units.append(u)
   i+=1
  if not renewed(fixture):
   check(false,"hired "+house)
   continue
  # Spells are drawn from the running game only, and that takes one house at a time.
  if picks.has(house):
   check(game.sim.start_stream(),"stream")
   game.threaded=true
   game.live_qa=true
   game.set_pause(false)
   key(KEY_F10)
  for j in 9 if picks.has(house) else 5:
   if picks.has(house):await get_tree().create_timer(.75).timeout
   else:await step(23)
   await view("hired-%s%d"%[house,j],Vector2(home[0],home[1]+19.+floorf((i-1)/5.)*7.),38. if i<6 else 46.)
 await leave()

# The dead who break walls, and the giants, let loose on a row of plain houses.
func breach()->void:
 action("new")
 await frames()
 action("plot0")
 await frames()
 if game.hud.fog_enabled:action("fog_1")
 await frames()
 action("found")
 if not await enter("breach"):return
 await step(8)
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
 var key_of:=func(list:Array,key:String,like):return "core:"+key if like is String else list.find_custom(func(d):return d.key==key)
 var house:int=w.rules.buildings.find_custom(func(d):return d.uid=="core:house")
 for i in 6:
  var x:float=home[0]-15.+i*6.
  var b:=stock.duplicate(true)
  b.k="core:house" if stock.k is String else house
  s.next_id+=1
  b.id=s.next_id
  b.p=[floorf(x)+fmod(w.rules.buildings[house].width,2.)*.5,floorf(home[1]+12.)+fmod(w.rules.buildings[house].depth,2.)*.5]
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
 if not renewed(fixture):
  check(false,"breach")
  return
 check(game.sim.start_stream(),"stream")
 game.threaded=true
 game.live_qa=true
 game.set_pause(false)
 key(KEY_F10)
 for j in 12:
  await get_tree().create_timer(.55).timeout
  await view("breach%02d"%j,Vector2(home[0]-5.,home[1]+15.),20.)
 await leave()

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
 action("new")
 await frames()
 action("plot0")
 await frames()
 if game.hud.fog_enabled:action("fog_1")
 await frames()
 action("found")
 if not await enter("ninth"):return
 await step(8)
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
 await leave()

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
