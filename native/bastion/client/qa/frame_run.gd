# Restore the same private starts for each pass and refuse partial or inactive runs.
extends "res://qa/frame_first.gd"

var sample:=preload("res://qa/frame_sample.gd").new()
var results:=[]
var device:=""

func run(host,path:String)->void:
 game=host
 out=path+"/"
 add_child(sample)
 game.Prefs.put("gfx","ultra")
 game.Prefs.put("shake",false)
 await frames(3)
 if headless():print("NO VERDICT headless, exercising scenarios only")
 else:device=RenderingServer.get_video_adapter_name()
 var first:=OS.get_cmdline_user_args().has("first")
 if first:
  await appearances()
  if not headless():display_ready()
  results.append(trace)
 elif await stage():
  for scene in scenes:
   if not game.adopt(scene.rules):
    check(false,"rules for "+scene.id)
    break
   for i in REPEATS:
    if not await pass_scene(scene,i):break
 else:check(false,"stage seven starts, found %d"%scenes.size())
 var file:=FileAccess.open(out+"samples.json",FileAccess.WRITE)
 if file:
  file.store_string(JSON.stringify({"device":device,"headless":headless(),"failures":failed,"runs":results}))
  file.close()
 else:check(false,"write samples.json")
 print("FRAMES failures=",failed," samples=",results.size()," device=",device)
 game.shutdown(1 if failed or headless() and not first else 0)

func pass_scene(scene:Dictionary,index:int)->bool:
 print("SCENE ",scene.id," pass ",index+1)
 w.grid=[]
 if not await load_fixture(scene.path):return false
 var s:Dictionary=game.s
 if not headless() and not display_ready():return false
 if s.step!=scene.from or s.status!=0 or s.clock.paused or game.rate()!=1. or not game.threaded:
  check(false,"expected unpaused 1x snapshot at %d, clock=%s"%[scene.from,s.clock])
  return false
 w.stand(scene.focus,scene.zoom,0.)
 game.controls.aim()
 if not w.focus.is_equal_approx(scene.focus) or w.zoom!=scene.zoom:
  check(false,"camera %s/%s, found %s/%s"%[scene.focus,scene.zoom,w.focus,w.zoom])
  return false
 if scene.id=="twelve":w.grid=cast_page(0,.22)
 if not game.hud.clear_view:hotkey(KEY_F10)
 await frames(5)
 game.debt=0.
 game.beat=0.
 game.drift=0.
 game.reset_window()
 game.paused=false
 var row:=await sample.record(game,scene.from+WARM,LENGTH)
 row.id=scene.id
 row.camera=[scene.focus.x,scene.focus.y,scene.zoom]
 row.minimum=scene.min
 row.snapshot=scene.snapshot
 row.passIndex=index
 row.workload=workload(scene.id) and w.focus.is_equal_approx(scene.focus) and w.zoom==scene.zoom
 results.append(row)
 var ok:bool=row.issue=="" and row.workload and row.bodies>=scene.min
 ok=ok and row.steps==LENGTH and row.last==row.first+LENGTH
 check(ok,"%s expected %d steps, >=%d bodies and active scene, found %d, %d, %s"%[
  scene.id,LENGTH,scene.min,row.steps,row.bodies,row.workload])
 return ok

func workload(id:String)->bool:
 var s:Dictionary=game.s
 match id:
  "ninth-wide","ninth-close":return s.wave==9 and s.foes>0
  "twelve":
   var emitted:bool=w.visual.rites.live.values().any(func(n):return n>0)
   return emitted and s.effects.size()==12 and s.effects.all(func(e):return w.visual.mine.has(e.id))
  "machines":
   return s.sites.any(func(b):return b.k==Ids.site("catapult")) and \
    s.sites.any(func(b):return b.k==Ids.site("ballista"))
  "camp":
   var nests:Array=s.sites.filter(func(b):return b.k==Ids.site("nest"))
   return s.night and w.watch.level>=.99 and nests.size()>=2 and s.sites.any(func(b):return b.k==Ids.site("hive"))
  "five":return s.war.actors.size()==5 and all_hit()
  "awakened":return s.risen.size()==4
 return false

func display_ready()->bool:
 var vp=get_viewport()
 var size:=DisplayServer.window_get_size()
 var vsync:=DisplayServer.window_get_vsync_mode()
 var target:=drawn_size()
 var ok:bool=size==Vector2i(3840,2160) and target==size and vp.scaling_3d_scale==1. and vp.msaa_3d==Viewport.MSAA_4X
 ok=ok and Engine.max_fps==0 and vsync==DisplayServer.VSYNC_DISABLED and game.Prefs.now.gfx=="ultra"
 if not ok:
  check(false,"expected uncapped 4K ultra, found window=%s viewport=%s scale=%s msaa=%s max_fps=%d vsync=%d"%[
   size,target,vp.scaling_3d_scale,vp.msaa_3d,Engine.max_fps,vsync])
 return ok
