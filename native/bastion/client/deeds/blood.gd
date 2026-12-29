# The widow's bats, petals, crystal, threads and cuts, in the order of the lists in deeds/show/doom/blood.rs.
extends RefCounted

static func build(forge)->void:
 var world=forge.world
 for row in [["bloodBat",preload("res://deeds/bat.gdshader")],["rosePetal",preload("res://deeds/petal.gdshader")]]:
  var m:ShaderMaterial=forge.ink(row[1],0)
  m.set_shader_parameter("paint",world.picture(row[0]))
  forge.layer(world.mesh_for(row[0]),m,row[0]=="rosePetal")
  await forge.onward
 for row in [["bloodLance",.8],["thornSpire",.7]]:
  var gem:=ShaderMaterial.new()
  gem.shader=preload("res://deeds/gem.gdshader")
  gem.set_shader_parameter("paint",world.picture(row[0]))
  gem.set_shader_parameter("clear",row[1])
  forge.layer(world.mesh_for(row[0]),gem,true)
  await forge.onward
 var red:=ShaderMaterial.new()
 red.shader=preload("res://deeds/garnet.gdshader")
 for key in ["iceShard","iceSpire"]:forge.layer(world.mesh_for(key),red,true)
 forge.layer(preload("res://deeds/night.gd").crescent(forge),forge.ink(preload("res://deeds/claw.gdshader"),5))
 await forge.onward
 for hair in [false,true]:
  var line:ShaderMaterial=forge.ink(preload("res://deeds/strand.gdshader"),7 if hair else 6)
  line.set_shader_parameter("hair",hair)
  forge.layer(QuadMesh.new(),line)
  await forge.onward
 for key in ["R23","C23"]:
  var box:=ShaderMaterial.new()
  box.shader=preload("res://deeds/ware.gdshader")
  for slot in [["paint",""],["surface_map","-orm"],["bumps","-n"]]:box.set_shader_parameter(slot[0],
   world.picture(key+slot[1]))
  forge.layer(world.mesh_for(key),box,true)
  await forge.onward
 var sword:=ShaderMaterial.new()
 sword.shader=preload("res://deeds/bloodsword.gdshader")
 sword.set_shader_parameter("paint",world.picture("W15"))
 var blade:Mesh=world.mesh_for("W15")
 var box_:=blade.get_aabb()
 sword.set_shader_parameter("ends",Vector2(box_.position.y,box_.end.y))
 forge.layer(blade,sword,true)
 await forge.onward
 # It copies what stands there already, before the cuts in the air do.
 forge.layer(QuadMesh.new(),forge.ink(preload("res://deeds/hush.gdshader"),-101))
 await forge.onward
