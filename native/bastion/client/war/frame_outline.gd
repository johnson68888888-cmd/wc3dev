# Assemble placement previews from the decoded vertices before the renderer packs them.
extends RefCounted

const Source=preload("res://war/frame_mesh.gd")
var key:String
var pieces:Array[Source]=[]
var places:Array[Transform3D]=[]
var faces:Array[Array]=[]
var mesh:=ArrayMesh.new()

func _init(model:String,forms,sources:Dictionary)->void:
 key=model
 var rows:Array=forms.table[key]
 var first:Dictionary=rows[0]
 if first.has("spire"):
  pieces.append(sources[first.mesh])
  places.append(Transform3D.IDENTITY)
  if first.spire.has("loose"):
   var other:Dictionary=forms.table[first.spire.loose][0]
   pieces.append(sources[other.mesh])
   places.append(Transform3D(Basis(),forms.seat(other)))
  return
 for joint in forms.hung(key):
  var local:=Transform3D(Basis.from_euler(joint.turn,EULER_ORDER_XYZ),joint.at)
  places.append(local if joint.up<0 else places[joint.up]*local)
 for row in rows:pieces.append(sources[row.mesh])

func assemble()->void:
 for i in pieces.size():
  var data:=pieces[i]
  var fields:=data.arrays.duplicate()
  fields[Mesh.ARRAY_INDEX]=data.distant
  var t:=places[i]
  fields[Mesh.ARRAY_VERTEX]=t*fields[Mesh.ARRAY_VERTEX]
  if t.basis!=Basis.IDENTITY:rotate(fields,t.basis)
  if i==0 or data.row.has("spire"):faces.append(fields)
  else:join(faces[0],fields)
 for fields in faces:mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,fields)

# Only the folded wings rotate. Tangent handedness stays unchanged.
func rotate(fields:Array,basis:Basis)->void:
 fields[Mesh.ARRAY_NORMAL]=Transform3D(basis,Vector3.ZERO)*fields[Mesh.ARRAY_NORMAL]
 var tangents:PackedFloat32Array=fields[Mesh.ARRAY_TANGENT]
 for i in range(0,tangents.size(),4):
  var v:=basis*Vector3(tangents[i],tangents[i+1],tangents[i+2])
  tangents[i]=v.x
  tangents[i+1]=v.y
  tangents[i+2]=v.z
 fields[Mesh.ARRAY_TANGENT]=tangents

func join(base:Array,fields:Array)->void:
 var offset:int=base[Mesh.ARRAY_VERTEX].size()
 var indices:PackedInt32Array=fields[Mesh.ARRAY_INDEX]
 for i in indices.size():indices[i]+=offset
 base[Mesh.ARRAY_INDEX]=base[Mesh.ARRAY_INDEX]+indices
 for attr in [Mesh.ARRAY_VERTEX,Mesh.ARRAY_NORMAL,Mesh.ARRAY_TANGENT,Mesh.ARRAY_TEX_UV,Mesh.ARRAY_TEX_UV2]:
  base[attr]=base[attr]+fields[attr]

func publish(forms)->void:
 for i in faces.size():
  mesh.surface_set_material(i,forms.skin(pieces[i].row,"",false))
 forms.ghosts[key]=mesh
