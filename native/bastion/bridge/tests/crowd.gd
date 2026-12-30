# Count submitted geometry on fixed frame fixtures and isolate GPU time only on the bench.
extends SceneTree

class Host extends "res://main.gd":
 func start_checks(args:PackedStringArray)->void:
  get_window().size=Vector2i(3840,2160)
  if DisplayServer.get_name()=="headless":get_tree().process_frame.connect(RenderingServer.force_draw.bind(false))
  var test:=Crowd.new()
  add_child(test)
  test.run.call_deferred(self,args[1])

class Crowd extends "res://qa/frame_run.gd":
 func run(host,path:String)->void:
  game=host
  out=path+"/"
  add_child(sample)
  game.Prefs.put("gfx","ultra")
  game.Prefs.put("shake",false)
  await frames(3)
  if await stage():
   for scene in scenes:
    if scene.id in ["ninth-wide","ninth-close","twelve","five"]:await compare(scene)
  else:check(false,"frame fixtures")
  print("CROWD failures=",failed)
  game.shutdown(1 if failed else 0)

 func remember(id:String,focus:Vector2,zoom:float,minimum:int)->void:
  if id in ["twelve","ninth-close","five"]:
   game.sim.advance(WARM+LENGTH if id=="five" else WARM+LENGTH/2)
   game.refresh(true)
  super.remember(id,focus,zoom,minimum)

 func compare(scene:Dictionary)->void:
  w.grid=[]
  if not game.adopt(scene.rules) or not await load_fixture(scene.path):
   check(false,"restore "+scene.id)
   return
  w.stand(scene.focus,scene.zoom,0.)
  game.controls.aim()
  if scene.id=="twelve":w.grid=cast_page(0,.22)
  if not game.hud.clear_view:hotkey(KEY_F10)
  await frames(15)
  var valid:bool=game.paused and int(game.s.step)==scene.from and game.s.allies+game.s.foes>=scene.min
  check(valid and workload(scene.id),scene.id+" paused with the expected workload")
  count_rows(scene.id)
  if not headless() and display_ready():await measure_bodies(scene.id)

 func count_rows(id:String)->void:
  w.troops()
  var drawn:=0
  var casters:=0
  var surface:=0
  var shade:=0
  var batches:=0
  for key in w.squads:
   var node:MultiMeshInstance3D=w.squads[key]
   if not node.visible:continue
   batches+=1
   var n:=node.multimesh.visible_instance_count
   if n<0:n=node.multimesh.instance_count
   var faces:int=node.multimesh.mesh.surface_get_array_index_len(0)/3
   if n<=0 or n>node.multimesh.instance_count:check(false,"instance count "+key)
   if node.cast_shadow!=GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY:
    drawn+=n
    surface+=faces*n
   if node.cast_shadow!=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF:
    casters+=n
    shade+=faces*n
  check(drawn>0 and casters>=drawn,"nonempty draws and matching casters")
  print("headless " if headless() else "GPU ",id," step=",game.s.step," batches=",batches,
   " parts=",drawn," casters=",casters," triangles=",surface,"+",shade,
   " shadow mode=",w.field.sun.directional_shadow_mode)
  if not headless():return
  var start:=Time.get_ticks_usec()
  for i in 150:w.troops()
  print("headless ",id," mean troops() us=",float(Time.get_ticks_usec()-start)/150.)
  if not w.sim.has_method("split_crowd"):
   print("SKIP ",id," per-row check on the old bridge")
   return
  for k in w.sim.active_batches():
   if not verify_rows(k):
    check(false,"view coverage "+id+" "+str(k))
    return
  check(true,"headless "+id+" camera coverage and unique draws")

 # Each lane keeps source order. Match their heads against the next source position, without sorting.
 func verify_rows(k:int)->bool:
  var all:PackedFloat32Array=w.sim.batch(k)
  var tall:float=w.rules.units[k].height
  var sizes:PackedInt32Array=w.sim.split_crowd(k,tall,w.roster[k].size())
  var lists:Array[PackedFloat32Array]=[]
  var at:=PackedInt32Array()
  at.resize(sizes.size())
  for band in sizes.size():
   lists.append(w.sim.crowd_rows(band) if sizes[band] else PackedFloat32Array())
  for i in range(0,all.size(),16):
   var p:=position(all,i)
   var visible:bool=w.cam.is_position_in_frustum(p) or w.cam.is_position_in_frustum(p+Vector3.UP*all[i+5]*tall)
   var color:=-1
   var shadows:=0
   for band in sizes.size():
    if at[band]>=sizes[band] or position(lists[band],at[band]*16)!=p:continue
    at[band]+=1
    if band!=3:
     if color>=0:return false
     color=band
    if band in [1,2,3] or w.roster[k].size()==3:shadows+=1
   if visible and color<0 or shadows>1:return false
   if color>=0 and shadows!=1:return false
   if color in [1,2] and p.distance_to(w.cam.position)<=w.FINE:return false
  return at==sizes

 func position(rows:PackedFloat32Array,index:int)->Vector3:
  return Vector3(rows[index+3],rows[index+7],rows[index+11])

 func measure_bodies(id:String)->void:
  var viewport:=get_viewport().get_viewport_rid()
  RenderingServer.viewport_set_measure_render_time(viewport,true)
  var bodies:Array[MultiMeshInstance3D]=[]
  for key in w.squads:
   if w.squads[key].visible:bodies.append(w.squads[key])
  await frames(30)
  check(get_viewport().get_texture().get_image().save_png(out+id+".png")==OK,"lossless comparison "+id)
  var before:=await gpu_time(viewport)
  for node in bodies:node.hide()
  var rest:=await gpu_time(viewport)
  for node in bodies:
   if node.visible:check(false,"body returned during "+id)
   node.show()
  var after:=await gpu_time(viewport)
  var total:=(before+after)*.5
  check(minf(minf(before,after),rest)>0.,"viewport GPU samples "+id)
  print("GPU ",id," ms on=",before," off=",rest," on=",after," total=",total," bodies=",total-rest)

 func gpu_time(viewport:RID)->float:
  await frames(20)
  var total:=0.
  for i in 90:
   await frames(1)
   total+=RenderingServer.viewport_get_measured_render_time_gpu(viewport)
  return total/90.

func _initialize()->void:
 var args:=OS.get_cmdline_user_args()
 if args.size()<2 or args[0]!="qa":
  quit(1)
  return
 root.add_child.call_deferred(Host.new())
