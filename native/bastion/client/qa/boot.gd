# Time what a player waits for: the menu, the first battle and the second one. Record every menu frame in between.
extends "res://qa/driver.gd"

const LATE_US=20000
# These outlive the change of language, which loads the scene anew.
static var row:={}
static var left:=[]
var spans:=PackedInt64Array()
var last:=0
var recording:=""

func run(host,path:String)->void:
 game=host
 out=path+"/"
 game.Prefs.put("gfx","ultra")
 game.live_qa=true
 # A picture lasts from the start of one turn of the engine to the next. This listener comes before all others.
 get_tree().process_frame.connect(tick)
 game.controls.action("new")
 await wait_for(func():return over("found").x>0. and game.hud.pictures.active.is_empty(),"menu ready",60.)
 await frames(1)
 if row.is_empty():
  row={"menuAt":Time.get_ticks_msec(),"menuUnix":Time.get_unix_time_from_system()}
  left=steps()
 while not left.is_empty():
  var step:Array=left.pop_front()
  await call("do_"+step[0],step[1])
 row.failures=failed
 var file:=FileAccess.open(out+"boot.json",FileAccess.WRITE)
 file.store_string(JSON.stringify(row))
 file.close()
 print("BOOT failures=",failed," ",JSON.stringify(row))
 game.shutdown(1 if failed else 0)

# "idle=4 start back start" by default. Each word is one thing a player does.
func steps()->Array:
 var list:=[]
 for arg in OS.get_cmdline_user_args().slice(3):
  if has_method("do_"+arg.get_slice("=",0)):list.append([arg.get_slice("=",0),arg.get_slice("=",1)])
 return list if not list.is_empty() else [["idle","4"],["start",""],["back",""],["start",""]]

func tick()->void:
 var now:=Time.get_ticks_usec()
 if recording!="":
  spans.append(now-last)
  if now-last>LATE_US:
   var at:int=Time.get_ticks_msec()-int(row.menuAt)
   print("LATE ",recording," ms=",(now-last)*.001," at=",at," after ",stage())
 last=now

func stage()->String:
 var view=game.world if game.world else game.coming
 if not view:return "nothing"
 if view.primed:return "the end"
 return str(view.phases.keys().back()) if view.phases else "the first files"

func note(key:String,value)->void:
 if not row.has(key):row[key]=[]
 row[key].append(value)

func record(name_key:String)->void:
 spans.clear()
 recording=name_key

func finish(extra:={})->void:
 var sorted:=spans.duplicate()
 sorted.sort()
 var late:=0
 for us in sorted:late+=int(us>LATE_US)
 extra.merge({"frames":sorted.size(),"late":late,"worstMs":sorted[-1]*.001 if sorted.size() else 0.,
  "p95Ms":sorted[int(sorted.size()*.95)]*.001 if sorted.size() else 0.,
  "ready":bool(game.world and game.world.get("primed")),"share":game.world.share if game.world else 0.})
 note(recording,extra)
 recording=""

func do_idle(seconds:String)->void:
 record("idle")
 var until:=Time.get_ticks_msec()+int(float(seconds)*1000.)
 while Time.get_ticks_msec()<until:await frames(1)
 finish()

func do_start(_arg:String)->void:
 await enter_battle("found")

func enter_battle(id:String)->void:
 record("start")
 var began:=Time.get_ticks_usec()
 action(id)
 await wait_for(func():return game.mode=="battle" and not game.s.is_empty(),"battle",90.)
 await frames(1)
 var ms:=(Time.get_ticks_usec()-began)*.001
 check(not game.behind,"the start left the short turns of the menu")
 finish({"ms":ms,"rules":game.adopted.preset,"step":int(game.s.step),"foes":game.s.foes,"map":game.place_name()})
 record("play")
 await frames(90)
 finish()

func do_back(_arg:String)->void:
 game.menu()
 game.controls.action("new")
 await wait_for(func():return over("found").x>0.,"menu again")
 await frames(5)

func do_save(_arg:String)->void:
 check(game.save_game(),"save")
 await wait_for(func():return not game.writing,"save written")

func do_load(_arg:String)->void:
 game.scan_slots()
 game.reading=game.newest()
 game.hud.loading_as="load"
 record("start")
 var began:=Time.get_ticks_usec()
 game.controls.action("load")
 await wait_for(func():return game.mode=="battle","loaded battle",90.)
 await frames(1)
 finish({"ms":(Time.get_ticks_usec()-began)*.001,"step":int(game.s.step),"map":game.place_name()})

func do_language(key:String)->void:
 game.Prefs.put("lang",key)
 game.hud.queue_redraw()
 # The new scene brings a new driver, which goes on with what is left.
 await wait_for(func():return false,"new scene",30.)

func do_rules(preset:String)->void:
 game.Prefs.rules={"preset":"core:"+preset,"options":{}}
 await frames(3)

func do_map(index:String)->void:
 game.controls.action("plot"+index)
 await frames(3)

# What a finished battlefield draws with, in the order it was made, and what it had to stop for: world/needs.json.
var seen:={}
func do_needs(_arg:String)->void:
 for node in game.world.find_children("*","GeometryInstance3D",true,false):
  var body:Mesh=node.get("mesh")
  if node is MultiMeshInstance3D and node.multimesh:body=node.multimesh.mesh
  var inks:=[node.material_override,node.material_overlay]
  if body:inks.append_array(range(body.get_surface_count()).map(func(i):return body.surface_get_material(i)))
  for ink in inks:
   while ink:
    if ink is ShaderMaterial and ink.shader:seen[ink.shader.resource_path]=true
    ink=ink.next_pass
 seen.erase("")
 var file:=FileAccess.open(out+"needs.json",FileAccess.WRITE)
 var needs:Dictionary=game.world.Ahead.needs()
 for path in seen:
  if path not in needs.shaders:needs.shaders.append(path)
 for kind in game.world.images.waited:
  for key in game.world.images.waited[kind]:
   if key not in needs[kind]:needs[kind].append(key)
 file.store_string(JSON.stringify(needs,"  ",false)+"\n")
 print("NEEDS ",needs.keys().map(func(kind):return [kind,needs[kind].size()]))

func do_picture(key:String)->void:
 save_picture(key)
