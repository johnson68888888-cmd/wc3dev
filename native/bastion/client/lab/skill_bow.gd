# Flex only the string in a private copy of the ranger's attack frames. Both limb tips stay on the original bow.
extends RefCounted

static func string_bow(view,bow:MeshInstance3D,nock:PackedVector3Array)->void:
 var spec:Dictionary=view.world.meshes["ranger-bow"]
 var pixels:=FileAccess.get_file_as_bytes(view.world.folder+"ranger-bow.vat")
 var atlas:=Image.create_from_data(int(spec.width),int(spec.poses*spec.rows),false,Image.FORMAT_RGBAH,pixels)
 # String anchors and the middle strand on the equipped bow.
 for i in range(7,14):
  var shift:=(20+i)*int(spec.rows)
  var bottom:=point(atlas,shift,7133)
  var top:=point(atlas,shift,7150)
  var mid:=point(atlas,shift,7146)
  var difference:=nock[i]-mid
  for id in range(7131,7213):
   var p:=point(atlas,shift,id)
   var along:=clampf((p-bottom).dot(top-bottom)/bottom.distance_squared_to(top),0.,1.)
   var influence:=(1.-absf(2.*along-1.))*smoothstep(6.,9.,i)
   var finger:=p+difference*influence
   var uv:=texel(atlas,shift,id)
   var packed:=atlas.get_pixelv(uv)
   atlas.set_pixelv(uv,Color(finger.x,finger.y,finger.z,packed.a))
 bow.material_override.set_shader_parameter("poses",ImageTexture.create_from_image(atlas))

static func texel(image:Image,shift:int,id:int)->Vector2i:
 return Vector2i(id%image.get_width(),shift+floori(id/float(image.get_width())))

static func point(image:Image,shift:int,id:int)->Vector3:
 var v:=image.get_pixelv(texel(image,shift,id))
 return Vector3(v.r,v.g,v.b)
