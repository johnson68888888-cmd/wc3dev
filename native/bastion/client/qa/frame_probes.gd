# First-use probes that exercise real render and audio pools without sending any orders.
extends "res://qa/frame_scenes.gd"

var point:=Vector2.ZERO
var event:=""

const Structure=preload("res://colony/structure.gd")

func colonies()->void:
 var catalog:Dictionary=Structure.table
 var props:Dictionary=Structure.goods.props
 var shown:=0
 for key in catalog.keys()+props.keys():
  event="building:"+key
  var structure:=Structure.new()
  w.add_child(structure)
  structure.raise(w,key,point)
  await finish_site(key)
  if not structure.bodies.is_empty():shown+=1
  structure.queue_free()
 check(shown==catalog.size()+props.size(),"presented %d colony and prop models"%shown)
 trace.props=shown

func batch_coverage()->void:
 var shades:=0
 for k in w.roster.size():
  if k in Ids.lords or k in Ids.woken:continue
  for level in w.roster[k]:
   for id in level:
    if not w.meshes[id.get_slice("|",1)].poses:continue
    var node:MultiMeshInstance3D=w.prepared.get(id)
    if not node or not node.multimesh.mesh or not node.material_override.get_shader_parameter("paint"):
     check(false,"unprepared batch "+id)
     continue
    if (w.opening_army.has(k) or w.first_wave.has(k)) and not node.material_override.get_shader_parameter("rows"):
     check(false,"opening animation "+id)
    if id.ends_with("|shade"):
     shades+=1
     if node.cast_shadow!=GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY:check(false,id)
 check(shades>0,"prepared %d shadow batches"%shades)

func gear(buf:PackedFloat32Array)->void:
 var key:="R23"
 event="unit:"+key
 for layer in w.forge.layers:
  var ink:ShaderMaterial=layer.material_override
  if ink.shader!=preload("res://deeds/ware.gdshader") or ink.get_shader_parameter("paint")!=w.picture(key):continue
  var item:MultiMeshInstance3D=w.batch(layer.multimesh.mesh,ink,true)
  w.upload(item,buf)
  await frames(2)
  item.queue_free()
  return
 check(false,"static coffin layer")

func shelter_cost()->void:
 var saved:Dictionary=w.current
 w.current=saved.duplicate()
 var plot:Dictionary=saved.sites[0].duplicate()
 plot.x=w.focus.x
 plot.z=w.focus.y
 w.current.sites=saved.sites+[plot]
 var grass=w.field.extras
 var original:=hash(grass.packed) if "packed" in grass else 0
 var start:=Time.get_ticks_usec()
 grass.update(w,0.)
 var us:=Time.get_ticks_usec()-start
 w.current=saved
 grass.update(w,0.)
 if "packed" in grass:check(hash(grass.packed)==original,"removing plot restores ground cover")
 print("PLOT ",us," us")

func sounds_first()->void:
 for key in w.scape.book.clips:
  if not (key.begins_with("air-") or key.begins_with("music:")):continue
  event="sound:"+key
  var music:bool=key.begins_with("music:")
  var players:Dictionary=w.scape.score if music else w.scape.beds
  w.scape.aim(players,key,.001,"Music" if music else "Nature")
  w.scape.fade()
  await frames(2)
  var stream:AudioStreamWAV=players[key].stream
  if not stream.loop_end or stream!=w.scape.clip(key,0,true):check(false,"loop "+key)
  players[key].set_meta("level",0.)
 var banks:={}
 for key in w.scape.book.clips:
  var bank:String=w.scape.book.clips[key].file
  if banks.has(bank) or key.begins_with("air-") or key.begins_with("music:"):continue
  banks[bank]=true
  event="sound:"+bank+"/"+key
  w.scape.cue(key,w.visual.ground([point.x,point.y]),"shot")
  await frames(2)
 for prefix in ["lord:","calamity:","cast-"]:
  for key in w.voices.atlas:
   if not key.begins_with(prefix):continue
   event="sound:"+key
   w.voices.play_clip(key,w.visual.ground([point.x,point.y]),"spell",0)
   await frames(2)
   break

func verify_pool()->void:
 var pool=w.visual.rites
 var p:Vector3=w.visual.ground([point.x,point.y])
 pool.begin()
 pool.emit("blast",p,Basis.IDENTITY,Color(1.,.4,0.,1.))
 pool.emit("blast",p,Basis.IDENTITY,Color(1.,.99,0.,1.))
 pool.emit("blast",p+Vector3.RIGHT*500.,Basis.IDENTITY,Color(1.,.4,0.,1.))
 pool.finish()
 print("BLAST submitted ",pool.live.blast)
 if pool.has_method("outside"):
  check(pool.live.blast==1,"one visible cloud")
  var eye:Camera3D=w.cam
  var edge:Vector3=eye.project_position(Vector2(0.,get_viewport().size.y*.5),25.)
  check(not pool.outside(edge-eye.global_basis.x*.5,Basis.IDENTITY),"partially visible volume")
 pool.begin()
 pool.finish()
 check(pool.lists.blast.visible_instance_count==0 and not pool.batches.blast.visible,"empty pool")
 var first:ShaderMaterial=w.material_for("frost-wyrm",true,Vector3.ONE)
 var second:ShaderMaterial=w.material_for("frost-wyrm",false,Vector3.ZERO)
 check(first.get_shader_parameter("poses")==second.get_shader_parameter("poses"),"shared poses")
 check(first.get_shader_parameter("single") and not second.get_shader_parameter("single"),"independent actor state")
 print("QUEUE reads=",w.assets.read_count," evictions=",w.assets.evicted)

func finish_site(key:String)->void:
 var group:Array=w.assets.sites[key]
 await frames(1)
 await ready_group(group)

var previews:=0
func ready_rig(k:int,node:GeometryInstance3D)->void:
 var group:Array=w.assets.groups[k]
 # The animation pass places the boss after the troop refresh.
 await frames(1)
 var ink:ShaderMaterial=node.material_override
 if not node.is_visible_in_tree() or not ink.get_shader_parameter("poses") or not ink.get_shader_parameter("paint"):
  check(false,"missing first pose "+event)
 for job in group:
  if not job.done and not job.urgent:check(false,"visible rig not promoted "+event)
  if job.motion and not job.motion.ready:previews+=1
 await ready_group(group)
 for job in group:
  if job.motion and not job.motion.ready:check(false,"missing animation "+event)

func ready_group(group:Array)->void:
 if w.assets.request(group):
  await wait_for(func():return not w.assets.request(group),"full detail "+event)
 await frames(2)

# Reuse the actual world across two starts. A warm compact pack may never need a natural eviction.
func return_match()->void:
 event="fixture:retire"
 game.menu()
 await frames(2)
 var assets=w.assets
 check(not w.is_processing(),"paused stream at menu")
 for job in assets.cached:
  if job.active!=0:check(false,"visible after menu "+job.key)
 var coat=await retire_skin(w)
 var index:int=assets.victim()
 if index<0:
  check(false,"cached animation to evict")
  return
 var old=assets.cached[index]
 if not await wait_for(func():
  assets.begin_frame()
  return assets.evict(w),"evict inactive animation"):return
 await frames(2)
 check(not old.done and not old.motion.ready and not old.motion.sheet.target.is_valid(),"released "+old.key)
 event="load:second"
 game.controls.action("new")
 await frames()
 game.controls.action("plot0")
 await frames()
 game.controls.action("found")
 if not await battle():return
 check(game.world==w and game.s.step==0,"second match reuses view")
 event="fixture:reload"
 var group:Array=assets.groups[old.rigs[0]]
 await ready_group(group+[coat] if coat else group)
 if coat:check(coat.done and coat.sheet.bound and coat.sheet.target.is_valid(),"reloaded skin "+coat.key)
 check(old.done and old.motion.ready and not assets.failures,"reloaded "+old.key)
 trace.evicted=assets.evicted
 await frames(3)

const PIPELINES=[
 RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_CANVAS,
 RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_MESH,
 RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_SURFACE,
 RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_DRAW,
 RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_SPECIALIZATION]
const LIMIT=8192
const COLUMNS=["action","intervalUs","tick","scriptUs","refreshUs","wave","uploadBytes","files","mainFiles",
 "canvas","mesh","surface","draw","specialization","videoBytes","streamBytes","evictions","assetUs"]
var stride:=COLUMNS.size()-1
var names:Array[String]=[]
var values:=PackedInt64Array()
var recorded:=0
var previous:=0
var pipes:=PackedInt64Array()
var script_start:=0
var script_us:=0
var work_start:=0
var work_us:=0
var refresh_us:=0
var last_reads:=0
var last_main:=0
var last_bytes:=0
var last_evictions:=0
var trace:={"id":"first","columns":COLUMNS,"frames":[]}
var rendered:=false

func begin_trace()->void:
 rendered=not headless()
 names.resize(LIMIT)
 values.resize(LIMIT*stride)
 for source in PIPELINES:pipes.append(RenderingServer.get_rendering_info(source))
 process_priority=1000
 var boundary:=get_tree().process_frame if headless() else RenderingServer.frame_post_draw
 boundary.connect(capture)
 get_tree().process_frame.connect(before_process)
 previous=Time.get_ticks_usec()
 work_start=previous

func before_process()->void:
 script_start=Time.get_ticks_usec()
 game.refresh_us=0
 work_start=0

# Run after the battlefield and its streaming queue, including while the simulation clock is paused.
func _process(_delta:float)->void:
 if not script_start:return
 script_us=Time.get_ticks_usec()-script_start
 refresh_us+=game.refresh_us
 script_start=0

func capture()->void:
 if recorded>=LIMIT:return
 var now:=Time.get_ticks_usec()
 var slot:=recorded*stride
 names[recorded]=event
 values[slot]=now-previous
 values[slot+1]=game.s.get("step",0)
 values[slot+2]=script_us+work_us
 values[slot+3]=refresh_us
 values[slot+4]=game.s.get("wave",0)
 if w:
  var assets=w.assets
  if rendered:values[slot+5]=w.texture_bytes-last_bytes
  values[slot+7]=w.file_reads-last_main
  values[slot+6]=assets.read_count+w.worker_reads-last_reads+values[slot+7]
  last_reads=assets.read_count+w.worker_reads
  last_main=w.file_reads
  last_bytes=w.texture_bytes
  values[slot+14]=assets.sent if assets.frame!=last_stream_frame else 0
  last_stream_frame=assets.frame
  values[slot+15]=assets.evicted-last_evictions
  last_evictions=assets.evicted
  values[slot+16]=w.asset_us
 for i in PIPELINES.size():
  var count:=RenderingServer.get_rendering_info(PIPELINES[i])
  values[slot+8+i]=count-pipes[i]
  pipes[i]=count
 values[slot+13]=RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED)
 recorded+=1
 previous=now
 script_us=0
 refresh_us=0
 work_us=0

var last_stream_frame:=-1
func collect()->void:
 var boundary:=get_tree().process_frame if headless() else RenderingServer.frame_post_draw
 boundary.disconnect(capture)
 get_tree().process_frame.disconnect(before_process)
 check(recorded<LIMIT,"complete frame capture")
 var ticks:=0
 var main_reads:=0
 var peak:=0
 var video:=0
 for i in recorded:
  var at:=i*stride
  var row:Array=[names[i]]
  for j in stride:row.append(values[at+j])
  trace.frames.append(row)
  if values[at+3]>0:ticks+=1
  peak=maxi(peak,values[at+14])
  video=maxi(video,values[at+13])
  if names[i].begins_with("load:") or names[i].begins_with("fixture:"):continue
  main_reads+=values[at+7]
 trace.peakVideoBytes=video
 trace.peakStreamBytes=peak
 trace.previewParts=previews
 trace.mainFiles=main_reads
 trace.streamBudget=w.assets.BUDGET
 print("FIRST reads on main=",main_reads," max stream bytes=",peak," video=",video," refresh frames=",ticks)
 check(ticks>0 and main_reads==0,"measured refresh and no main-thread asset reads in play")
 check(peak<=trace.streamBudget and not w.assets.failures,"bounded texture submissions")
 if rendered:check(video>0 and video<=6200000000,"measured video memory within 6.2 GB")
