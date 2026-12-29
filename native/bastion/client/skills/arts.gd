# Contact tools for the last nine casts. Changing a trail never moves the weapon, its target or a ground deposit.
extends "res://skills/sequence.gd"
const EXTRA=["mirage","glaive","riposte","brand","miasma","salvo","banner","rewind","phoenix"]
const BRASS=Color(2.41,.96,.193)
const TEAL=Color(.089,1.89,2.12)
const SCARLET=Color(3.18,.173,.033)
const VIOLET=Color(1.41,.167,2.94)
const ACID=Color(.654,2.12,.093)
const STEEL=Color(.391,1.29,2.91)
const Fracture=preload("res://skills/debris.gd")

static func common(b)->void:
 b.layer("arcstroke",b.bands(14,54,4),preload("res://skills/arcstroke.gdshader"),132,4,b.bands(6,25,2))
 b.layer("slag",b.parts(274),preload("res://skills/slag.gdshader"),80,5,b.parts(64))
 b.layer("crosslight",QuadMesh.new(),preload("res://skills/crosslight.gdshader"),120,6)
 surface(b,"imprint",preload("res://skills/imprint.gdshader"),134,-4)

static func prop(b,layer:String,id:String,shader:Shader,n:int,order:=0,shadow:=true)->void:
 var key:="skill-"+id
 if not b.world.meshes.has(key):b.world.meshes.merge(b.world.read_json("skill-props"))
 var image:=Image.load_from_file(b.world.folder+key+".webp")
 image.generate_mipmaps()
 var mat:=ShaderMaterial.new()
 mat.shader=shader
 mat.render_priority=order
 mat.set_shader_parameter("paint",ImageTexture.create_from_image(image))
 mat.set_shader_parameter("fibre",b.fibre)
 b.add_layer(layer,b.world.mesh_for(key),mat,n,shadow)

static func colour(b,key:String,p:Vector3,frame:Basis,info:Color,dye:Color)->void:
 var keep:Color=b.tint
 b.tint*=dye
 b.emit(key,p,frame,info)
 b.tint=keep

static func spark(b,p:Vector3,size:float,k:float,dye:Color,roll:=.0)->void:
 if k<.004:return
 colour(b,"crosslight",p,scale_of(size),Color(roll,k,b.salt%211,1.),dye)

# The swept edge lies in the XY plane. Put X through the exact contact and Y along its instantaneous velocity.
static func sweep(b,p:Vector3,x:Vector3,y:Vector3,r:float,t:float,dye:Color,span:=1.,width:=1.)->void:
 if t<-.241 or t>.491:return
 var n:=x.cross(y).normalized()
 if n.length_squared()<.01:return
 var right:=x.normalized()
 var frame:=Basis(right,n.cross(right),n).scaled_local(Vector3(r,r,r*width))
 colour(b,"arcstroke",p,frame,Color(t,span,b.salt%199,width),dye)

static func filings(b,p:Vector3,r:float,h:float,age:float,dye:Color,seed:int,life:=1.1,angle:=.0)->void:
 if age<0. or age>=life:return
 var frame:=Basis(UP,angle).scaled_local(Vector3(r,h,r))
 colour(b,"slag",p,frame,Color(age,age/life,seed%613,angle),dye)

static func print_at(b,p:Vector3,r:float,t:float,life:float,dye:Color,k:=1.,style:=0)->void:
 if t<0. or t>=life or k<.003:return
 var mat:=Basis.from_scale(Vector3(r,1.,r))
 colour(b,"imprint",b.on_ground(p),mat,Color(t,t/life,k,style),dye)

static func arch(start:Vector3,end:Vector3,h:float,u:float)->Vector3:
 var v:=clampf(u,.0,1.)
 return start.lerp(end,v)+UP*(4.*h*v*(1.-v))

static func sleeve(direction:Vector3)->Basis:
 var n:=direction.normalized()
 if n==Vector3.ZERO:n=UP
 var v:=n.cross(UP if absf(n.y)<.94 else Vector3.RIGHT).normalized()
 return Basis(v,n,v.cross(n))

static func cut(b,point:Vector3,axis:Vector3,age:float,r:float,i:int,dye:Color,trail:=true)->void:
 if age<-.21 or age>1.04:return
 var tilt:=.963+.411*sin(1.7*i)
 var y:=axis.cross(UP)*(-1. if i%2 else 1.)+UP*tilt
 if trail:sweep(b,point-axis*r,axis,y,r,age,dye,1.17,.73)
 if age<0.:return
 var k:=exp(-age*10.74)
 spark(b,point,r*1.09,1.62*k,dye,tilt*(1. if i%2 else -1.))
 Glow.shine(b,point,r*.51,k*1.36,dye)
 filings(b,point,r*.97,r*.54,age,dye,b.salt+13*i,.93)
 print_at(b,point,r*.68,age,.941,dye,.72)
 b.lamp(point,dye*b.tint,r*1.76,k*1.41)
