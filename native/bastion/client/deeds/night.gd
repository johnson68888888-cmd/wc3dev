# Draw glass, darkness and eclipse fire in the order defined by deeds/show/doom/night.rs.
extends RefCounted
const HEART=[Vector3(.975,-.2,0.),Vector3(.3,1.75,0.),.4,3]
const EYE=[Vector3(.9,.773,.235),Vector3(-.55,.75,1.15),.13,2]

static func build(forge)->void:
 var world=forge.world
 forge.blaze(forge.CORONA,2)
 await forge.onward
 forge.layer(forge.ball(.17),forge.ink(preload("res://deeds/sundrop.gdshader"),2))
 await forge.onward
 var glass:=ShaderMaterial.new()
 glass.shader=preload("res://deeds/obsidian.gdshader")
 for key in ["iceShard","iceSpire","starCrystal"]:forge.layer(world.mesh_for(key),glass,true)
 await forge.onward
 forge.layer(crescent(forge),forge.ink(preload("res://deeds/crescent.gdshader"),5))
 await forge.onward
 forge.layer(arc(forge),forge.ink(preload("res://deeds/leap.gdshader"),2))
 await forge.onward
 var brand:ShaderMaterial=forge.ink(preload("res://deeds/brand.gdshader"),0)
 brand.set_shader_parameter("paint",world.picture("W03"))
 brand.set_shader_parameter("orm",world.picture("W03-orm"))
 forge.layer(world.mesh_for("W03-still"),brand,true)
 await forge.onward
 forge.layer(sheath(forge),forge.ink(preload("res://deeds/sheath.gdshader"),5))
 await forge.onward
 forge.layer(QuadMesh.new(),forge.ink(preload("res://deeds/nightcut.gdshader"),6))
 await forge.onward
 var shade:ShaderMaterial=world.material_for("N02-shade",true,Vector3.ONE)
 shade.shader=preload("res://deeds/phantom.gdshader")
 forge.clocks.append(shade)
 forge.layer(world.mesh_for("N02-shade"),shade)
 await forge.onward
 # It copies what stands there already, so everything else that shines through is drawn after it.
 for row in [[preload("res://deeds/slip.gdshader"),-100],[preload("res://deeds/maw.gdshader"),8]]:
  var plane:=QuadMesh.new()
  plane.size=Vector2(2.,2.)
  forge.layer(plane,forge.ink(row[0],row[1]))
  await forge.onward
 for row in [[HEART,1.,0.],[EYE,2.,7.]]:
  var soul:ShaderMaterial=forge.ink(preload("res://deeds/soul.gdshader"),3)
  soul.set_shader_parameter("grain",row[1])
  soul.set_shader_parameter("seed",row[2])
  forge.layer(flame(forge,row[0]),soul)
  await forge.onward

# A grid of `n` by `m` cells whose points `at` tells from their two shares 0..1, both sides of it to be seen.
static func grid(n:int,m:int,at:Callable,forge,way:=Callable())->ArrayMesh:
 var p:=PackedVector3Array()
 var up:=PackedVector3Array()
 var uv:=PackedVector2Array()
 var ix:=PackedInt32Array()
 for j in m+1:
  for i in n+1:
   var u:=float(i)/n
   var v:=float(j)/m
   p.append(at.call(u,v))
   up.append(way.call(u,v) if way.is_valid() else Vector3.UP)
   uv.append(Vector2(u,v))
   if i<n and j<m:
    var k:=j*(n+1)+i
    ix.append_array([k,k+1,k+n+2,k+n+2,k+n+1,k])
 return forge.made(p,up,uv,ix)

# Its edge an arc of 1 m radius whose foremost point is the origin, looking along z; domed,
# so it is seen from the side too.
static func crescent(forge)->ArrayMesh:
 return grid(48,8,func(u:float,v:float)->Vector3:
  var x:=u*2.-1.
  var bow:=1.-x*x
  var r:=1.-.46*(1.-v)*bow
  return Vector3(sin(x*1.25)*r,.16*(1.-v)*v*4.*bow,cos(x*1.25)*r-1.),forge)

# Half a ring of 1 m radius, standing. UV.x runs through it from +x to -x.
static func arc(forge)->ArrayMesh:
 var out:=func(u:float,v:float)->Vector3:
  var turn:=v*TAU
  return Vector3(cos(turn)*cos(u*PI),cos(turn)*sin(u*PI),sin(turn))
 return grid(72,12,func(u:float,v:float)->Vector3:
  return Vector3(cos(u*PI),sin(u*PI),0.)+out.call(u,v)*.13,forge,out)

static func joined(parts:Array)->ArrayMesh:
 var tool:=SurfaceTool.new()
 for m in parts:tool.append_from(m,0,Transform3D.IDENTITY)
 return tool.commit()

# Sheets that stand on the edges of a sword, three to a side. UV: along the blade, and
# outwards. Normals: the way they grow.
static func sheath(forge)->ArrayMesh:
 var parts:=[]
 for side in [-1.,1.]:
  for lean in [-.75,0.,.75]:
   var way:=func(u:float,_w:float)->Vector3:
    return Vector3(cos(lean)*side*(1.-.75*pow(u,5.)),.4,sin(lean)*(1.-.6*pow(u,5.)))
   parts.append(grid(56,9,func(u:float,w:float)->Vector3:
    var wide:=.42*(1.-u*u*u)
    # Short at the hilt, long where the blade ends.
    var long:=.75+.95*u+2.*pow(u,6.)
    var d:Vector3=way.call(u,w)
    return Vector3(d.x*(wide+w*long*.62),2.9+7.6*u+w*w*long*1.15,d.z*(.1+w*long*.5)),forge,way))
 return joined(parts)

# Curved flaps round an axis: foot, way of the end, half width at the foot, how many.
static func flame(forge,row:Array)->ArrayMesh:
 var parts:=[]
 var up:Vector3=row[1].normalized()
 var side:=(Vector3(0.,0.,1.)-up*up.z).normalized()
 var other:=up.cross(side)
 for f in row[3]:
  var turn:float=float(f)/row[3]*PI
  var over:=side*cos(turn)+other*sin(turn)
  parts.append(grid(8,14,func(u:float,v:float)->Vector3:
   return row[0]+row[1]*v+over*(u-.5)*2.*row[2]*(1.-.75*v),forge))
 return joined(parts)
