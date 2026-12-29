# A shared skinned actor and weapon set for real mirror strikes and recorded afterimages.
extends RefCounted
const GHOST=preload("res://skills/double.gdshader")

# Local sword tip at the actual hit frame of the default set.
const TIP=Vector3(1.203125,1.056641,1.84668)
const STRIKE=8./19.

static func bind_parts(b,tag:String,parts:Array,attack:Vector2,run:Vector2,turn:float,
 edge:Vector3,contact:float)->void:
 if b.doubles.has(tag) or parts.is_empty():return
 var names:=PackedStringArray()
 var highest:=maxf(maxf(attack.x,attack.y),maxf(run.x,run.y))
 assert(minf(minf(attack.x,attack.y),minf(run.x,run.y))>=0. and contact>0. and contact<1.)
 for key:String in parts:assert(b.world.meshes[key].poses-1>=highest)
 for key:String in parts:
  var mesh:Dictionary=b.world.meshes[key]
  var skin:ShaderMaterial=b.world.material_for(key,true,Vector3.ONE)
  var layer:="copy/"+tag+"/"+key
  var mat:=ShaderMaterial.new()
  mat.shader=b.world.pose_shader(key,GHOST)
  mat.render_priority=1
  for field in ["paint","poses","width","rows"]:mat.set_shader_parameter(field,skin.get_shader_parameter(field))
  mat.set_shader_parameter("fibre",b.fibre)
  mat.set_shader_parameter("last",int(mesh.poses)-1)
  mat.set_shader_parameter("curved",tag.is_empty())
  b.add_layer(layer,b.world.mesh_for(key),mat,192 if tag.is_empty() else 96,false)
  names.append(layer)
 var tip:=Vector2(edge.x,edge.z)
 b.doubles[tag]={"parts":names,"attack":attack,"run":run,"turn":turn,"phase":contact,
  "reach":Vector2(tip.length(),edge.y),"angle":atan2(tip.x,tip.y)}

static func prepare(b)->void:
 if not b.doubles.has(""):
  bind_parts(b,"",["blademaster","blade-sword"],Vector2(20.,39.),Vector2(.0,19.),.0,TIP,STRIKE)

static func run_phase(actor:Dictionary,time:float,period:float)->float:
 if actor.has("interval"):return inverse_lerp(actor.interval.x,actor.interval.y,time)
 return fposmod(time/period,1.)

static func duplicate_at(b,at:Vector3,yaw:float,phase:float,time:float,weight:float,style:int,dye:Color,
 lean:=Basis.IDENTITY)->void:
 if weight<.003:return
 var skin_set:Dictionary=b.doubles[b.image_set]
 var moving:=style==1 or style>=3
 var clip:Vector2=skin_set.run if moving else skin_set.attack
 var pose:=lerpf(clip.x,clip.y,clampf(phase,0.,1.))
 # Leading-edge coordinates already include the local facing of an attack. Only turn free-running echoes.
 var axis:=lean*Basis(Vector3.UP,yaw+(skin_set.turn if moving else .0))
 var keep:Color=b.tint
 b.tint*=dye
 for name in skin_set.parts:b.emit(name,at,axis,Color(pose,time,weight,style))
 b.tint=keep
