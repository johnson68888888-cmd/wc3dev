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
   if k==w.Ids.site("cc"):continue
   var d:Dictionary=w.rules.buildings[k]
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
 for u in w.scape.book.units:
  for act in w.scape.ACTS:check(w.scape.clip(u[act]).get_length()>.05,"recording "+u[act])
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

func run(host,path:String)->void:
 game=host
 out=path+"/"
 for a in OS.get_cmdline_user_args():
  if a.begins_with("only="):picks=a.trim_prefix("only=").split(",")
 await frames(4)
 if wants("mass"):await mass()
 if wants("five"):await calamities()
 if picks.has("moves"):await moves()
 if picks.has("pace"):await pace()
 if picks.has("sound"):await sounds()
 if picks.has("country"):await country()
 if picks.has("loot"):await loot()
 if picks.has("town"):await town()
 if wants("ring"):await land(0,"ring")
 if wants("lake"):await land(2,"lake",1)
 if wants("snow"):await land(3,"snow",2)
 print("LOOK failures=",failed)
 game.shutdown(0 if not failed else 1)
