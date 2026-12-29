# The optional showcase retains the same world, actors, effects and clock. Its lights and reflection stay in the lab.
extends Node3D
const CAST:=1<<16
const SET:=1<<17
const Prefs=preload("res://ui/prefs.gd")
const Book=preload("res://skills/book.gd")
var host
var lens:Camera3D
var film:=Environment.new()
var sky_ink:=ShaderMaterial.new()
var floor_ink:=ShaderMaterial.new()
var pool:=SubViewport.new()
var reflection:=Camera3D.new()
var grade:=ColorRect.new()
var finish:=ShaderMaterial.new()
var key_light:=DirectionalLight3D.new()
var rim:=DirectionalLight3D.new()
var cliffs:=Node3D.new()
var was_on:=false
var previous_mask:=0
var previous_env:Environment
var field_shown:=false
var key:=""
var night:=true

func setup(world,fibre:Texture2D)->void:
 host=world
 lens=world.cam
 configure_sky(fibre)
 configure_ground(fibre)
 add_child(cliffs)
 horizon(fibre)
 key_light.light_specular=.58
 key_light.shadow_enabled=true
 key_light.directional_shadow_max_distance=46.
 key_light.shadow_bias=.032
 key_light.shadow_normal_bias=.71
 key_light.basis=Basis.looking_at(Vector3(-.49,-.84,-.38).normalized())
 key_light.light_color=Color("#d0deff")
 rim.light_color=Color("#adcaff")
 rim.basis=Basis.looking_at(Vector3(.51,-.39,.88).normalized())
 for light in [key_light,rim]:
  light.layers=CAST|SET
  light.sky_mode=DirectionalLight3D.SKY_MODE_LIGHT_ONLY
  light.light_cull_mask=CAST|SET
  add_child(light)
 rim.light_cull_mask=CAST
 grade.mouse_filter=Control.MOUSE_FILTER_IGNORE
 grade.material=finish
 finish.shader=preload("res://lab/grade.gdshader")
 add_child(grade)
 grade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
 grade.hide()
 hide()

func configure_sky(fibre:Texture2D)->void:
 film.background_mode=Environment.BG_SKY
 var sky:=Sky.new()
 sky.process_mode=Sky.PROCESS_MODE_QUALITY
 sky.radiance_size=Sky.RADIANCE_SIZE_128
 sky_ink.shader=preload("res://lab/horizon.gdshader")
 sky_ink.set_shader_parameter("fibre",fibre)
 sky.sky_material=sky_ink
 film.sky=sky
 film.ambient_light_source=Environment.AMBIENT_SOURCE_SKY
 film.ambient_light_color=Color("#92aace")
 film.ambient_light_energy=.48
 film.ambient_light_sky_contribution=.63
 film.reflected_light_source=Environment.REFLECTION_SOURCE_SKY
 film.tonemap_mode=Environment.TONE_MAPPER_ACES
 film.tonemap_white=10.
 film.tonemap_exposure=.97
 film.glow_enabled=true
 film.glow_blend_mode=Environment.GLOW_BLEND_MODE_ADDITIVE
 film.glow_intensity=.61
 film.glow_hdr_threshold=1.19
 film.glow_bloom=0.
 film.ssao_enabled=true
 film.ssao_radius=1.1
 film.ssao_intensity=2.1
 film.fog_enabled=true
 film.fog_mode=Environment.FOG_MODE_DEPTH
 film.fog_depth_begin=8.
 film.fog_depth_end=68.
 film.fog_depth_curve=1.55
 film.fog_density=1.
 film.fog_sky_affect=.43

func configure_ground(fibre:Texture2D)->void:
 pool.render_target_update_mode=SubViewport.UPDATE_DISABLED
 pool.handle_input_locally=false
 pool.own_world_3d=false
 pool.disable_3d=false
 pool.gui_disable_input=true
 pool.size=Vector2i(640,360)
 add_child(pool)
 reflection.cull_mask=CAST
 reflection.near=.08
 reflection.far=80.
 var env:=Environment.new()
 env.background_mode=Environment.BG_COLOR
 env.background_color=Color("#060914")
 env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
 env.ambient_light_color=Color("#44556a")
 env.tonemap_mode=Environment.TONE_MAPPER_ACES
 reflection.environment=env
 pool.add_child(reflection)
 var plane:=PlaneMesh.new()
 plane.size=Vector2.ONE*238.
 var rock:=MeshInstance3D.new()
 rock.mesh=plane
 rock.layers=SET
 rock.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 rock.material_override=floor_ink
 floor_ink.shader=preload("res://lab/stage_floor.gdshader")
 floor_ink.set_shader_parameter("mineral",host.tex("cliff"))
 floor_ink.set_shader_parameter("relief",host.tex("cliff-relief"))
 floor_ink.set_shader_parameter("fibre",fibre)
 floor_ink.set_shader_parameter("reflected",pool.get_texture())
 add_child(rock)

func horizon(fibre:Texture2D)->void:
 # Broken spines and scree are dressed with the game's existing volcanic rock.
 var random:=RandomNumberGenerator.new()
 random.seed=91245
 preload("res://lab/range.gd").new().build(cliffs,host.tex("cliff"),fibre,SET)
 for id in ["wild-granite","schist","basalt"]:
  var rock:=ShaderMaterial.new()
  rock.shader=preload("res://lab/crag.gdshader")
  rock.set_shader_parameter("mineral",host.tex("cliff"))
  rock.set_shader_parameter("fibre",fibre)
  var layer:=MultiMeshInstance3D.new()
  layer.layers=SET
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

func enable(on:bool,id:String,dark:bool)->void:
 if was_on and not on:
  lens.environment=previous_env
  lens.cull_mask=previous_mask
  host.field.visible=field_shown
  lens.fov=40.
  lens.near=.45
  lens.h_offset=0.
  lens.v_offset=0.
  pool.render_target_update_mode=SubViewport.UPDATE_DISABLED
  grade.hide()
  hide()
  was_on=false
 if not on:return
 if not was_on:
  previous_mask=lens.cull_mask
  previous_env=lens.environment
  field_shown=host.field.visible
  was_on=true
 show()
 grade.show()
 host.field.hide()
 lens.environment=film
 lens.cull_mask=CAST|SET
 lens.near=.083
 key=id
 night=dark
 set_lighting()
 set_floor()
 pool.render_target_update_mode=SubViewport.UPDATE_ALWAYS

func set_lighting()->void:
 var plain:=key in ["dash","ink","tide","current","rain","gravity","bloom","sunshot","gate","seraph"]
 plain=plain or key in ["brand","rewind","phoenix","riposte","mirage"] or key in Book.Flight.rows
 cliffs.visible=not plain
 cliffs.scale.y=1.946 if key=="storm" else 1.537
 if key=="bloodmoon":cliffs.scale.y=.731
 var blue:=key=="tide" or key=="current"
 var fog:=Color("#565e67") if blue else Color("#4f4b66")
 if key=="rain":fog=Color("#2a2e36")
 if key=="storm":fog=Color("#5d6381")
 if key in ["dash","ink"]:fog=Color("#232839" if key=="dash" else "#2a2833")
 var contrast:={"gravity":"#251d41","bloom":"#173e35","sunshot":"#463337",
  "aegis":"#343e55","chains":"#482736","quake":"#52423b"}
 contrast.merge({"tempest":"#3b5b79","glacier":"#40677a","firestorm":"#724036","gate":"#0d413c",
  "briar":"#425037","rift":"#332157","seraph":"#364a72","bloodmoon":"#5d1623"})
 contrast.merge({"mirage":"#21445e","glaive":"#234457","riposte":"#673223","brand":"#421538","miasma":"#384630",
  "salvo":"#645146","banner":"#744736","rewind":"#0f3753","phoenix":"#541629"})
 if contrast.has(key):fog=Color(contrast[key])
 if key in Book.AURAS:
  fog=Color(Book.AURAS[key].tone)
  cliffs.scale.y=.94
 if key in Book.Flight.rows:fog=Color(Book.Flight.rows[key].mist)
 film.fog_sky_affect=.0 if plain else .32
 film.fog_light_color=fog
 film.fog_light_energy=(.46 if plain else .28) if night else 1.28
 film.tonemap_exposure=.567 if key=="storm" else .97
 film.glow_intensity=.371 if key=="storm" else .61
 if night:
  const NIGHT={"storm":.343,"pillar":.154,"tide":.355,"dash":.329,"ink":.329,"rain":.297,
   "gravity":.361,"sunshot":.361,"bloom":.361,"gate":.371,"bloodmoon":.371,"rift":.371,"seraph":.371}
  film.fog_light_energy=NIGHT.get(key,film.fog_light_energy)
 if key in ["tempest","firestorm","salvo","phoenix"]:film.tonemap_exposure=.82
 film.fog_depth_begin=8. if plain else 15.
 film.fog_depth_end=45. if plain else 81.
 film.ambient_light_energy=.49 if night else 1.54
 key_light.light_energy=1.42 if night else 2.14
 rim.light_energy=2.35 if night else 2.56
 if key in ["dash","ink","tide","current","sunshot","chains"]:
  key_light.light_energy*=1.46
  rim.light_energy*=1.52
 sky_ink.set_shader_parameter("plain",plain)
 sky_ink.set_shader_parameter("marine",key=="tide")
 var linear:=fog.srgb_to_linear()
 sky_ink.set_shader_parameter("backdrop",Vector3(linear.r,linear.g,linear.b)*film.fog_light_energy)
 sky_ink.set_shader_parameter("mist",((.61 if key=="pillar" else 1.19) if night else 1.52)*(.32 if plain else 1.))

func set_floor()->void:
 var blue:=key in ["current","tide"]
 floor_ink.set_shader_parameter("slate",key in ["current","storm","quake","chains","aegis"])
 floor_ink.set_shader_parameter("court",key=="current")
 floor_ink.set_shader_parameter("runner",key in ["dash","ink","sunshot"])
 floor_ink.set_shader_parameter("seabed",key=="tide")
 var levels:={"current":.16,"storm":.714,"pillar":.32,"rain":.21,"tide":.82}
 levels.merge({"gravity":.54,"sunshot":.31,"aegis":.37,"chains":.49,"quake":.12,"bloom":.43})
 levels.merge({"tempest":.79,"glacier":.59,"firestorm":.22,"gate":.41,"briar":.18,"rift":.63,
  "seraph":.68,"bloodmoon":.62})
 levels.merge({"mirage":.76,"glaive":.43,"riposte":.283,"brand":.46,"miasma":.69,"salvo":.18,
  "banner":.218,"rewind":.76,"phoenix":.531})
 if key in Book.Flight.rows:levels[key]=.63
 floor_ink.set_shader_parameter("wetness",levels.get(key,.41 if key in Book.AURAS else .26))
 floor_ink.set_shader_parameter("lightness",(1.23 if blue else (.52 if key=="pillar" else .91)) if night else 1.5)
 const LIFT={"ink":.059,"dash":.056,"storm":.029,"tide":.027,"current":.017}
 var lift:float=LIFT.get(key,.024)
 if key=="pillar":lift=.012
 if key=="rain":lift=.034
 finish.set_shader_parameter("toe",Vector3(.94,.97,1.18)*lift)

func sync(point:Vector3,punch:float,white:float,time:float)->void:
 var xf:=lens.global_transform
 xf.origin.y=-xf.origin.y
 xf.basis=Basis(xf.basis.x.bounce(Vector3.UP),-xf.basis.y.bounce(Vector3.UP),xf.basis.z.bounce(Vector3.UP))
 reflection.transform=xf
 reflection.fov=lens.fov
 var size:=get_viewport().get_visible_rect().size
 var width:=clampi(roundi(360.*size.x/size.y),360,1180)
 if pool.size.x!=width:pool.size=Vector2i(width,360)
 finish.set_shader_parameter("centre",lens.unproject_position(point)/size)
 finish.set_shader_parameter("pulse",punch)
 finish.set_shader_parameter("ink",white)
 finish.set_shader_parameter("age",time)
 if key=="storm":
  var dip:=exp(-pow((time-.812)*11.6,2.))
  var sweep:=smoothstep(.0,.064,time)*(1.-smoothstep(.087,.143,time))
  var charge:=smoothstep(.307,.491,time)*(1.-smoothstep(1.747,1.839,time))
  var dip2:=exp(-pow((time-1.238)*15.437,2.))
  var end:=.29*smoothstep(1.831,1.927,time)+.212*exp(-pow((time-2.184)*8.62,2.))
  end-=.104*exp(-pow((time-2.124)*28.,2.))
  end+=.089*smoothstep(2.247,2.434,time)*(1.-smoothstep(2.45,2.698,time))
  end-=.284*exp(-pow((time-2.035)*39.6,2.))
  var flicker:=.496*dip-.416*sweep-.253*charge+.461*dip2+.131*exp(-pow((time-.968)*17.22,2.))
  var arc:=.231*exp(-pow((time-.211)*13.61,2.))-.449*exp(-pow((time-1.514)*19.27,2.))
  end-=.051*exp(-pow((time-2.293)*11.4,2.))
  finish.set_shader_parameter("dimming",flicker+end+arc-.121*exp(-pow((time-1.675)*9.,2.)))
 elif key=="current":
  var sweep:=smoothstep(.0,.113,time)*(1.-smoothstep(.544,.971,time))
  var entry:=smoothstep(-.174,-.047,time)*(1.-smoothstep(.07,.414,time))
  finish.set_shader_parameter("dimming",-.024-.054*sweep-.141*entry)
 elif key=="rain":
  var flare:=smoothstep(.317,.638,time)*(1.-smoothstep(1.42,1.91,time))
  finish.set_shader_parameter("dimming",.084*flare-.058*smoothstep(.96,1.38,time)*(1.-smoothstep(1.398,1.54,time)))
 elif key=="tide":
  var glow:=smoothstep(-.57,-.296,time)*(1.-smoothstep(.43,.984,time))
  var spray:=smoothstep(.017,.126,time)*(1.-smoothstep(.271,.426,time))
  finish.set_shader_parameter("dimming",.076-.117*glow-.166*spray-.086*exp(-pow((time-.714)*3.067,2.)))
 else:finish.set_shader_parameter("dimming",.0)
 var lift:=.0
 if key=="storm":
  var hot:=smoothstep(.31,.53,time)*(1.-smoothstep(.64,.78,time))
  var burn:=smoothstep(.26,.42,time)*(1.-smoothstep(1.96,2.21,time))
  lift=.041*hot-.091*exp(-pow((time-.197)*10.11,2.))-.068*burn
  lift-=.033*smoothstep(1.97,2.005,time)*(1.-smoothstep(2.15,2.235,time))
 if key=="pillar":
  lift=.022+.045*smoothstep(.91,1.62,time)-.063*smoothstep(1.78,2.21,time)
  lift+=.049*smoothstep(2.62,3.24,time)
 if key=="rain":lift=.074*smoothstep(1.94,2.63,time)*(1.-smoothstep(3.51,3.6,time))
 finish.set_shader_parameter("shoulder",lift)
