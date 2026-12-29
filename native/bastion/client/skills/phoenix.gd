# Rebirth follows the joints of a living sky falcon. Its plumage burns at the pinions and leaves a trailing train.
extends "res://skills/arts.gd"
const BIRD="visitor-U02"
const HOT=Color(2.431,.472,.037)
const RISE=Color("#ffa54a")
const CENTRE=Vector3(.0,4.123,.165)
const FEATHERS=preload("res://skills/plumage.gdshader")

static func setup(b)->void:
 vapour(b)
 b.layer("rekindle",b.bands(137,28,6),preload("res://skills/rekindle.gdshader"),28,2,b.bands(43,16,3))
 var source:ShaderMaterial=b.world.material_for(BIRD,true,Vector3.ONE)
 var bird:Mesh=b.world.mesh_for(BIRD)
 var skin:=ShaderMaterial.new()
 skin.shader=b.world.pose_shader(BIRD,preload("res://skills/firebird.gdshader"))
 dress(b,source,skin)
 b.add_layer("firebird",bird,skin,20,true)
 var glow:=ShaderMaterial.new()
 glow.render_priority=2
 glow.shader=preload("res://skills/wingfire.gdshader")
 dress(b,source,glow)
 # Compact packs remap vertex columns. Follow the actual position of each sampled wing and tail vertex.
 var columns:PackedFloat32Array
 if b.world.tracks.has(BIRD):columns=bird.surface_get_arrays(0)[Mesh.ARRAY_CUSTOM0]
 var ids:=PackedFloat32Array()
 var n:=int(b.world.meshes[BIRD].n)
 for i in 331:
  var idx:=(i*853+997)%n
  ids.append(columns[idx] if columns.size() else float(idx))
 var im:=Image.create_from_data(ids.size(),1,false,Image.FORMAT_RF,ids.to_byte_array())
 glow.set_shader_parameter("sources",ImageTexture.create_from_image(im))
 b.add_layer("wingfire",b.bands(331,14,4),glow,21,false)
 b.reduced["wingfire"]="far-wingfire"
 b.add_layer("far-wingfire",b.bands(103,9,3),glow,21,false)
 b.layer("pinions",b.bands(69,21,5),FEATHERS,46,1,b.bands(33,13,3))
 b.layer("train",b.bands(47,53,6),preload("res://skills/train.gdshader"),27,2,b.bands(17,27,3))
 b.layer("firefeathers",b.bands(113,13,4),preload("res://skills/firefeathers.gdshader"),26,2,b.bands(47,8,2))
 b.layer("pyre_cinders",b.parts(1354),preload("res://skills/char.gdshader"),48,4,b.parts(413))

static func dress(b,source:ShaderMaterial,mat:ShaderMaterial)->void:
 for k in ["poses","width","rows","paint"]:mat.set_shader_parameter(k,source.get_shader_parameter(k))
 mat.set_shader_parameter("fibre",b.fibre)
 mat.set_shader_parameter("centre",CENTRE)

static func pose(t:float)->float:
 var data:Array=Book.ROWS.phoenix.after
 var rise:=smoothstep(.08,data[1],t)
 var fall:=smoothstep(data[1],data[2],t)
 return 60.+8.91*rise+9.83*fall

static func scale_at(r:float,t:float)->float:
 var data:Array=Book.ROWS.phoenix.after
 return r*.291*smoothstep(.11,data[0]+.63,t)*(1.-smoothstep(data[2]-.41,data[2]+.137,t))

static func centre(p:Vector3,q:Vector3,r:float,t:float)->Vector3:
 var data:Array=Book.ROWS.phoenix.after
 var u:=smoothstep(.0,data[1]-.11,t)
 var fall:=smoothstep(data[2]-.798,data[2]+.084,t)
 var height:=.096+(.938+.073*sin(4.11*t))*u
 var side:=Motion.direction(p,q)
 var offset:=side.cross(UP)*(-.417+.37*fall)+side*.231*sin(3.13*t+.37)
 return p+UP*(r*height*(1.-fall)+.24)+offset*r*u*(1.-fall)

static func direction(p:Vector3,q:Vector3,t:float)->Basis:
 var front:=Motion.direction(p,q).cross(UP)
 var row:Dictionary=Book.ROWS.phoenix
 var lean:=smoothstep(.0,row.after[1],t)
 var plunge:=smoothstep(row.after[2]-.84,row.after[2]+.035,t)
 var yaw:=.813-1.349*lean+.865*plunge+.143*sin(t*3.92)
 var v:=front.rotated(UP,yaw)
 var flap:=Basis(Vector3.BACK,.611-.28*lean-1.475*plunge)
 return Basis(v,UP,v.cross(UP))*flap*Basis(Vector3.RIGHT,.135*sin(4.21*t))

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3,tip:Vector3,_points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.phoenix
 var d:float=t-row.after[2]
 var rise:float=t-row.after[3]
 var pt:=centre(p,q,r,t)
 var size:=scale_at(r,t)
 var life:float=row.life-row.hit
 var fade:=1.-smoothstep(.17,life-row.after[3],rise)
 var power:=smoothstep(-.71,.238,t)*fade
 var hit:=exp(-absf(d)*5.69)
 var k:=smoothstep(-.861,-.113,t)*(1.-smoothstep(.0,.74,t))
 for palm_at in [palm(grip,p,q),palm(tip,p,q,true)]:
  Glow.shine(b,palm_at,r*.127,k*.63+1.17*exp(-absf(rise)*6.86),BRASS)
 var ash:=smoothstep(-.794,.11,t)*(1.-smoothstep(2.497,life,t))
 if ash>.001:
  b.emit("pyre_cinders",p,scale_of(r),Color(t,d,b.salt%189,ash))
  var behind:=p-Motion.direction(p,q).cross(UP)*r*1.23
  cloud(b,behind+UP*r*1.51,r*1.283,t,Color(.76,.087,.023),ash*.52,.37+hit*.73)
 if size>.006:
  fly(b,pt,direction(p,q,t),size,t)
  b.lamp(pt,RISE*b.tint,size*5.38,2.247)
  Glow.shine(b,pt,size*3.68,.461*power,HOT,1.56)
 if power>.002:
  var body:=.47*k+.534*power+.44*hit+.13*exp(-absf(rise)*4.6)
  body*=1.-.567*smoothstep(.219,1.243,d)
  b.emit("rekindle",p,Motion.along(pt-p,r),Color(t,body,b.salt%169,d))
  b.lamp(p,RISE*b.tint,r*1.97,2.93*body+4.37*hit)
  print_at(b,p,r*.69,t+.54,life+.54,SCARLET,.612*power,1)
 if d>=0.:landing(b,p,r,d,rise,life-row.after[2])

static func fly(b,root:Vector3,frame:Basis,size:float,t:float)->void:
 var index:=pose(t)
 var mat:=frame.scaled_local(Vector3.ONE*size)
 var info:=Color(index,t,b.salt%149,1.)
 b.emit("firebird",root,mat,info)
 b.emit("wingfire",root,mat,info)
 b.emit("train",root,mat,info)
 var keys:Array=b.world.meshes[BIRD].anchors
 for i in 3:
  var a:Array=keys[int(index)][i]
  var c:Array=keys[int(index)+1][i]
  var point:=Vector3(a[0],a[1],a[2]).lerp(Vector3(c[0],c[1],c[2]),fposmod(index,1.))-CENTRE
  if i==2:
   spark(b,root+mat*point,size*.514,.83,BRASS,.07)
  else:b.emit("pinions",root,mat,Color(point.x,point.y,point.z,t))

static func landing(b,p:Vector3,r:float,t:float,rise:float,life:float)->void:
 b.emit("firefeathers",p,scale_of(r),Color(t,t/life,b.salt%187,rise))
 filings(b,p,r*1.13,r*.984,t,BRASS,b.salt,1.864)
 var hit:=exp(-t*6.17)
 Impact.scorch(b,p,r,t,Impact.SUN,life,b.salt)
 Impact.surge(b,p,r,.57*r,t,Impact.SUN,1.21,b.salt)
 Impact.radial(b,p,r*1.237,r*.872,t,Impact.SUN,.806,b.salt)
 Glow.shine(b,p+UP*.87,r*.93,hit+.57*exp(-absf(rise)*7.8),BRASS,1.71)
 spark(b,p+UP*1.36,r*.76,exp(-absf(rise)*5.77),BRASS,.014)
