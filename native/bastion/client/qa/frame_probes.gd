# First-use probes that exercise real render and audio pools without sending any orders.
extends "res://qa/frame_scenes.gd"

var point:=Vector2.ZERO
var event:=""

func colonies()->void:
 var catalog:Dictionary=w.read_json("colony")
 var props:Dictionary=w.read_json("props").props
 var shown:=0
 for key in catalog.keys()+props.keys():
  event="building:"+key
  var structure:=preload("res://colony/structure.gd").new()
  w.add_child(structure)
  structure.raise(w,key,point)
  await frames(2)
  if not structure.bodies.is_empty():shown+=1
  structure.queue_free()
 check(shown==catalog.size()+props.size(),"presented %d colony and prop models"%shown)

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
 if not "poses" in w:return
 var first:ShaderMaterial=w.material_for("frost-wyrm",true,Vector3.ONE)
 var second:ShaderMaterial=w.material_for("frost-wyrm",false,Vector3.ZERO)
 check(first.get_shader_parameter("poses")==second.get_shader_parameter("poses"),"shared poses")
 check(first.get_shader_parameter("single") and not second.get_shader_parameter("single"),"independent actor state")
 print("QUEUED ",w.assets.next,"/",w.assets.waiting.size())
