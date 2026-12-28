# Dress the exhibition horizon with a continuous eroded ridge behind the loose foreground stones.
extends RefCounted
const SECTORS=532
const STEPS=34
var noise:=FastNoiseLite.new()

func flank(d:Vector2,t:float)->float:
 var ridge:=noise.get_noise_2dv(d*3.17+Vector2(14.,21.))
 var other:=noise.get_noise_2dv(d*6.313+Vector2(18.,1.))
 var summit:=.45+.127*ridge+.087*other
 var distance_to_top:=absf(t-summit)
 var edge:=1.-smoothstep(.0,.481,distance_to_top)
 var saddle:=noise.get_noise_2dv(d*5.16+Vector2(5.41,7.3))
 var range_height:=3.796+2.31*saddle+1.623*ridge
 var p:=d*(33.+4.31*t)
 var ravine:=absf(noise.get_noise_2dv(p*.46+Vector2(.61,.81)*t*2.17))
 var stone:=absf(noise.get_noise_2dv(p*1.21+Vector2(.13,.2)*t*8.213))
 var shelf:=range_height+.29*other-1.769*ravine-.931*stone
 var skirt:=smoothstep(.483,.729,t)*(1.-smoothstep(.79,1.,t))
 var distant:=skirt*(3.496+1.29*other+1.83*saddle-1.18*stone)
 return maxf((shelf+.74)*edge,distant)-.234

func build(parent:Node3D,mineral:Texture2D,fibre:Texture2D,mask:int)->void:
 noise.seed=98153
 noise.frequency=1.
 noise.fractal_octaves=4
 noise.fractal_gain=.47
 var points:=PackedVector3Array()
 var indices:=PackedInt32Array()
 for i in SECTORS+1:
  for j in STEPS+1:
   var t:=j/float(STEPS)
   var radial:=TAU*(i%SECTORS)/SECTORS
   var angle:=radial+.021*sin(t*5.+3.*radial)
   var d:=Vector2(cos(angle),sin(angle))
   var pos:=d*(21.+t*43.)
   var here:=points.size()
   points.append(Vector3(pos.x,flank(d,t),pos.y))
   if i<SECTORS and j<STEPS:
    for step in [0,STEPS+1,STEPS+2,0,STEPS+2,1]:indices.append(here+step)
 var arrays:=[]
 arrays.resize(Mesh.ARRAY_MAX)
 arrays[Mesh.ARRAY_VERTEX]=points
 arrays[Mesh.ARRAY_INDEX]=indices
 var mesh:=ArrayMesh.new()
 mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
 var ridge:=MeshInstance3D.new()
 ridge.layers=mask
 ridge.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 ridge.mesh=mesh
 var rock:=ShaderMaterial.new()
 rock.shader=preload("res://lab/range.gdshader")
 rock.set_shader_parameter("mineral",mineral)
 rock.set_shader_parameter("fibre",fibre)
 ridge.material_override=rock
 parent.add_child(ridge)
