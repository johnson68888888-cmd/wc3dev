# A world-space bank of low cloud between the rock spines, and a thinner layer of backlit grit.
extends RefCounted
var focus:=ShaderMaterial.new()
var banks:=ShaderMaterial.new()
var air:=ShaderMaterial.new()
var mist:=MultiMeshInstance3D.new()
var flecks:=MultiMeshInstance3D.new()

func build(stage,fibre:Texture2D)->void:
 horizon(stage,fibre)
 var glass:=MeshInstance3D.new()
 var quad:=QuadMesh.new()
 quad.size=Vector2.ONE*2.
 glass.mesh=quad
 glass.layers=stage.SET
 glass.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 glass.extra_cull_margin=512.
 focus.shader=preload("res://lab/depth.gdshader")
 focus.render_priority=-125
 glass.material_override=focus
 stage.add_child(glass)
 banks.shader=preload("res://lab/banks.gdshader")
 air.shader=preload("res://lab/moon_dust.gdshader")
 layer(stage,mist,banks,49,fibre)
 layer(stage,flecks,air,1237,fibre)

func horizon(stage,fibre:Texture2D)->void:
 var host=stage.host
 var cliffs:Node3D=stage.cliffs
 # Broken spines and scree are dressed with the game's existing volcanic rock.
 var random:=RandomNumberGenerator.new()
 random.seed=91245
 preload("res://lab/range.gd").new().build(cliffs,host.tex("cliff"),fibre,stage.SET)
 for id in ["wild-granite","schist","basalt"]:
  var rock:=ShaderMaterial.new()
  rock.shader=preload("res://lab/crag.gdshader")
  rock.set_shader_parameter("mineral",host.tex("cliff"))
  rock.set_shader_parameter("fibre",fibre)
  var layer:=MultiMeshInstance3D.new()
  layer.layers=stage.SET
  layer.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
  cliffs.add_child(layer)
  layer.material_override=rock
  var mesh:=MultiMesh.new()
  mesh.transform_format=MultiMesh.TRANSFORM_3D
  mesh.mesh=host.mesh_for(id)
  mesh.instance_count=218
  layer.multimesh=mesh
  for j in mesh.instance_count:
   var a:=random.randf()*TAU
   var r:=random.randf_range(24.,62.)
   var h:float=(.93+.53*sin(a*5.)+.28*sin(a*11.))*random.randf_range(.68,1.49)
   var v:=random.randf_range(4.67,13.71)
   var b:=Basis(Vector3.UP,a+random.randf())*Basis(Vector3.FORWARD,.91*random.randf()-.48)
   var m:=clampf((r-16.)*.09,.19,1.5)
   var s:=Vector3(v,(5.233 if id!="basalt" else 3.951)*h*m,v*.83)
   mesh.set_instance_transform(j,Transform3D(b.scaled_local(s),Vector3(r*sin(a),0.,r*cos(a))))

func layer(stage,node:MultiMeshInstance3D,material:ShaderMaterial,count:int,fibre:Texture2D)->void:
 var quads:=MultiMesh.new()
 quads.transform_format=MultiMesh.TRANSFORM_3D
 quads.mesh=QuadMesh.new()
 quads.instance_count=count
 quads.custom_aabb=AABB(Vector3(-57.,-4.,-57.),Vector3(114.,31.,114.))
 for i in count:quads.set_instance_transform(i,Transform3D.IDENTITY)
 node.multimesh=quads
 node.layers=stage.SET
 node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 node.material_override=material
 material.set_shader_parameter("fibre",fibre)
 stage.add_child(node)

func light(stage,fog:Color,plain:bool)->void:
 var tone:=fog.srgb_to_linear()
 var colour:=Vector3(tone.r,tone.g,tone.b)
 var day:bool=not stage.night
 var foglight:=colour*(1.26 if day else .506)
 var cool:=Vector3(.036,.053,.094)*(2.38 if day else .671)
 var sun:=colour*2.7+Vector3(.149,.196,.314)
 if stage.key=="riposte":sun=Vector3(.94,.549,.261)
 if stage.key=="mirage":sun=Vector3(.19,.624,.96)
 banks.set_shader_parameter("tint",foglight+cool*.641)
 banks.set_shader_parameter("sun",sun)
 banks.set_shader_parameter("density",.326 if plain else .503)
 air.set_shader_parameter("radiance",sun*(1.62 if day else 1.086))
 stage.sky_ink.set_shader_parameter("shaft",sun)
 var quietly:bool=stage.key in ["tide","current","storm","rain","ink","dash"]
 flecks.multimesh.visible_instance_count=358 if quietly else 1237

func sync(time:float,force:float,distance:float)->void:
 focus.set_shader_parameter("focus",distance+maxf(4.8,distance*.62))
 banks.set_shader_parameter("age",time)
 air.set_shader_parameter("age",time)
 air.set_shader_parameter("glare",force)
