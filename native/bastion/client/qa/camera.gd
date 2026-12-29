# Select review scenes and control the camera and clock.
extends "res://qa.gd"

var w
var picks:=PackedStringArray()
var live_views:=[]

# Starting the worker consumes the local simulator. Finish preparing every snapshot before handing it over.
func queue_view(id:String,show:Callable)->void:
 var path:=out+id+".v9"
 if save_fixture(path,game.sim.snapshot()):live_views.append([path,game.adopted,show])

func run_views()->void:
 for job in live_views:
  if not game.adopt(job[1]):
   check(false,"rules for "+job[0])
   return
  if not await load_fixture(job[0]):return
  if not game.hud.clear_view:hotkey(KEY_F10)
  await job[2].call()
  await leave()


func wants(id:String)->bool:
 return picks.is_empty() or picks.has(id)

func enter(id:String)->bool:
 if not await battle():
  check(false,"enter "+id)
  return false
 w=game.world
 game.paused=true
 hotkey(KEY_F10)
 return true

func step(n:int)->void:
 for i in n:
  if game.sim.advance(1)!=1:
   check(false,"advance review by %d steps, stopped at %d"%[n,i])
   return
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
 hotkey(KEY_F10)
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
 for tour in [["fray-far",Vector2(-45.,-2.),48.,280],["fray-line",Vector2(-45.,-2.),17.,24],["fray-close",
  Vector2(-45.,-2.),9.,24]]:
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
 print("MEASURE marks drops=",w.impacts.next[0]," pools=",w.impacts.next[1]," rays=",w.impacts.next[2]," prints=",
  w.impacts.next[3])
 await leave()

# Every one-shot effect of heroes and items side by side on open ground, early and at its height.
const CASTS=[
 ["flare",3.2,2.2],["pierce",.9,.52],["pierceBoom",2.6,.58],["dawn",5.,1.6],["windwalk",3.,.7],["meteor",3.,.85],
 ["stomp",4.,.9],["cleave",3.,.33],["thorns",3.,.5],["echo",3.,.8],["dash",1.2,.5],["slash",2.8,.5],
 ["bladeWave",2.6,.6],["stormEnd",3.,1.],["frostnova",4.,1.2],["frostwyrm",4.4,1.4],["frostTip",2.,
  .48],["frostmourne",2.4,.68],
 ["raiseghoul",1.6,.9],["summon",.74,.8],["ghoulBurst",2.4,.82],["soul",1.65,1.],["burst",2.2,.53],["windNova",2.6,.55],
 ["level",1.75,1.5],["rise",1.8,1.15],["promotion",1.15,.92],["drink",1.44,.64],["haste",1.6,.82],["recall",2.25,.9],
 ["taken",3.,2.],["overrun",3.,2.],["treasure",20.,1.9],["rockfall",3.,1.65],["acid",.86,1.3],["chain",1.,.28],
 ["mirror",1.2,.31],["bloodFront",2.,.8],["snowFront",2.,.8],["ironFront",2.,.8],["rime",2.5,1.],["fault",2.5,1.]]
func cast_page(page:int,phase:float)->Array:
 var rows:=[]
 for i in 12:
  var n:int=page*12+i
  if n>=CASTS.size():break
  var c:Array=CASTS[n]
  var p:=Vector2(-15.+i%4*10.,-9.+floorf(i/4.)*9.)
  var life:int=ceili(c[2]*20.)
  rows.append({"id":n+1,"key":c[0],"p":[p.x-1.5,p.y],"q":[p.x+1.5,p.y],"radius":c[1],
   "start":int(game.s.step)-int(life*phase),"life":life,"seat":0})
 return rows

func casts()->void:
 action("siege")
 await frames()
 action("mass")
 if not await enter("casts"):return
 await step(2)
 for page in ceili(CASTS.size()/12.):
  for phase in [.22,.6]:
   var rows:=cast_page(page,phase)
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
 print("MEASURE ",id," zoom=",z," fps=",roundi(300e6/(Time.get_ticks_usec()-t))," draws=",
  RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)," triangles=",
  RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME)," nodes=",
  get_node_count_of(w)," video MB=",
  roundi(RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED)/1e6))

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
 if game.s.items.ground.is_empty():
  check(false,"loot at step 320")
  await leave()
  return
 var p:Array=game.s.items.ground[0].p
 await view("loot",Vector2(p[0],p[1]),9.)
 await leave()

func review_map(tag:String,plot:="plot0")->bool:
 action("new")
 await frames()
 action(plot)
 await frames()
 if game.hud.fog_enabled:action("fog_1")
 await frames()
 action("found")
 if not await enter(tag):return false
 await step(8)
 return true
