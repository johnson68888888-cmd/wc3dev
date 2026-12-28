# The watcher's own effects: a rain of burning stones, an arrow of light, the wings of dawn. Rites hands the keys over.
extends RefCounted
const Rain=preload("res://hero/watcher/rain.gd")
const Shot=preload("res://hero/watcher/shot.gd")
const Dawn=preload("res://hero/watcher/dawn.gd")
const Marks=preload("res://hero/watcher/marks.gd")
const UP=Vector3.UP
const GOLD=Color(2.3,1.5,.62)

static func setup(b)->void:
 var noise:=FastNoiseLite.new()
 noise.seed=911
 noise.noise_type=FastNoiseLite.TYPE_SIMPLEX_SMOOTH
 noise.frequency=.075
 noise.fractal_octaves=3
 var block:=ImageTexture3D.new()
 block.create(Image.FORMAT_L8,48,48,48,false,noise.get_image_3d(48,48,48))
 var box:=BoxMesh.new()
 box.size=Vector3.ONE*2.
 var part:=func(name_of:String,mesh:Mesh,n:int,order:int,low:Mesh=null)->void:
  b.layer(name_of,mesh,load("res://hero/watcher/%s.gdshader"%name_of),n,order,low)
  b.batches[name_of].material_override.set_shader_parameter("eddies",block)
 part.call("char",b.sheet(40,40),56,-7)
 part.call("furrow",b.sheet(9,72),48,-6)
 part.call("sunlit",b.sheet(36,36),40,-4)
 part.call("pyre",box,64,0)
 part.call("blast",box,96,1)
 part.call("tail",box,72,2)
 part.call("gleam",box,32,3)
 part.call("arrow",broadhead(),32,4)
 part.call("motes",b.parts(130),40,5,b.parts(70))
 part.call("daybreak",b.sheet(72,72),8,-4)
 part.call("morning",preload("res://fire/hearth.gd").strips(260,5),12,4)
 part.call("pinion",plumage(),4,4)
 for i in 4:
  var mat:=ShaderMaterial.new()
  mat.shader=preload("res://hero/watcher/stone.gdshader")
  mat.set_shader_parameter("eddies",block)
  b.add_layer(["rock0","rock1","shard0","shard1"][i],boulder(i,3 if i<2 else 2),mat,48 if i<2 else 220,true)
 var iron:=ShaderMaterial.new()
 iron.shader=preload("res://hero/watcher/barbs.gdshader")
 iron.set_shader_parameter("fibre",b.fibre)
 iron.set_shader_parameter("terrain",b.height_field)
 b.add_layer("barbs",briars(),iron,6,true)

static func draw(b,e:Dictionary,p:Vector3,q:Vector3,r:float,t:float,life:float)->bool:
 match e.key:
  "focus":
   match int(r):
    0:Shot.nock(b,p,q,t,life)
    1:
     Shot.gather(b,p,q,t,life)
     Rain.star(b,q,b.ranked(1),t-life)
    4:Dawn.gather(b,p,t,life)
    _:return false
  "pierce":Shot.pierce(b,p,q,r,t)
  "pierceBoom":Shot.shatter(b,q,r,t)
  "flare":Rain.rain(b,q,r,t,life)
  "meteor":Rain.crash(b,q,r,t)
  "dawn":Dawn.dawn(b,q,r,t)
  "level":Dawn.ascend(b,q,r,t,life)
  "rise":Dawn.ascend(b,q,r,t,life,true)
  "thorns":Marks.thorns(b,q,r,t)
  "burst":Marks.corpse(b,q,r,t)
  _:return false
 b.tint=Color.WHITE
 return true

static func put(b,key:String,p:Vector3,axis:Basis,data:Color,tint:=Color.WHITE)->void:
 b.tint=tint
 b.emit(key,p,axis,data)
 b.tint=Color.WHITE

static func dice(b,i:int)->Vector4:
 return b.randoms[posmod(b.salt+i,b.randoms.size())]

static func window(t:float,a:float,z:float)->float:
 return 1.-smoothstep(a,z,t)

## Flat on the ground, z along `way`. Heights stay in metres.
static func strip(way:Vector3,wide:float,long:float)->Basis:
 return Basis(way.cross(UP).normalized()*wide,UP,way*long)

## Axes with z along `way`, its two sides `wide` metres and `long` metres deep.
static func along(way:Vector3,wide:float,long:float)->Basis:
 var side:=way.cross(UP if absf(way.y)<.96 else Vector3.RIGHT).normalized()
 return Basis(side*wide,side.cross(way)*-wide,way*long)

## Fire that stands on the slope it burns on.
static func pyre(b,p:Vector3,r:float,h:float,k:float,t:float,seed:int)->void:
 if k<.03:return
 var x:float=(b.floor_at(p+Vector3(r,0.,0.))-b.floor_at(p-Vector3(r,0.,0.)))*.5
 var z:float=(b.floor_at(p+Vector3(0.,0.,r))-b.floor_at(p-Vector3(0.,0.,r)))*.5
 put(b,"pyre",p+UP*(h*.5-.04),Basis(Vector3(r,x,0.),UP*h*.5,Vector3(0.,z,r)),Color(k,t,posmod(seed,97),0.))

## A burst of fire (`heat` above 0) or of dust in the colour of `tone`.
static func blast(b,p:Vector3,r:float,heat:float,t:float,life:float,seed:int,tone:=Color(.1,.082,.072,1.),flat:=1.)->void:
 if t<=0. or t>=life:return
 put(b,"blast",p+UP*r*.6*flat,Basis(UP,seed*.7).scaled_local(Vector3(1.,flat,1.)*r),Color(heat,t,posmod(seed,97),life),tone)

## Low dust driven outwards from `from` to `to` metres, no two clouds alike and none on a ring.
static func skirt(b,q:Vector3,from:float,to:float,t:float,life:float,n:int,size:float,tone:Color,seed:int)->void:
 for i in ceili(n*.5) if b.distant else n:
  var v:=dice(b,i*37+seed%7)
  var turn:=TAU*(i+1.3*v.w)/n
  var a:=t-.07*v.w
  if a<=0.:continue
  var far:=lerpf(from,lerpf(from,to,.35+.65*v.z),1.-exp(-7.*a))
  var at:Vector3=b.on_ground(q+Vector3(sin(turn),0.,cos(turn))*far)
  blast(b,at,size*(.55+.9*v.w*v.w+.3*v.z),0.,a,life*(.6+.5*v.z),seed+i*11,tone,.58)

static func sunlit(b,p:Vector3,r:float,k:float,t:float,spread:float,seed:int,tint:=Color(1.12,.76,.4))->void:
 if k>.01:put(b,"sunlit",p,Basis.from_scale(Vector3(r,1.,r)),Color(k,t,posmod(seed,97),spread),tint)

static func motes(b,kind:int,p:Vector3,r:float,h:float,t:float,life:float,seed:int,tint:Color)->void:
 if t>0. and t<life:put(b,"motes",p,Basis.from_scale(Vector3(r,h,r)),Color(kind,t,posmod(seed,97),life),tint)

# A long hunting head with swept ears, a thin shaft and three vanes. It flies along z, the point at 1.
static func broadhead()->ArrayMesh:
 var s:=SurfaceTool.new()
 s.begin(Mesh.PRIMITIVE_TRIANGLES)
 var face:=func(a:Vector3,c:Vector3,d:Vector3,light:float)->void:
  var n:=(c-a).cross(d-a).normalized()
  for v in [a,c,d]:
   s.set_normal(n)
   s.set_uv(Vector2(light,v.z))
   s.add_vertex(v)
 var tip:=Vector3(0.,0.,1.)
 for i in 4:
  var turn:=Basis(Vector3.BACK,i*PI*.5)
  var wide:=.13 if i%2==0 else .045
  var ear:=turn*Vector3(wide,0.,.7)
  var notch:=turn*Vector3(wide*.32,0.,.765)
  var ridge:=turn*Vector3(.017,.017,.8)
  var ridge2:=turn*Vector3(.017,-.017,.8)
  for side in [ridge,ridge2]:
   face.call(tip,side,ear,.95)
   face.call(ear,side,notch,.45)
 for i in 6:
  var a:=Vector3(cos(i*TAU/6.),sin(i*TAU/6.),0.)*.011
  var c:=Vector3(cos((i+1)*TAU/6.),sin((i+1)*TAU/6.),0.)*.011
  var up:=Vector3(0.,0.,.8)
  face.call(a,c,c+up,.5)
  face.call(a,c+up,a+up,.5)
 for i in 3:
  var d:=Vector3(cos(i*TAU/3.+.5),sin(i*TAU/3.+.5),0.)
  for j in 5:
   var u:=j/5.
   var w:=(j+1)/5.
   var a:=d*(.012+.062*sin(PI*pow(u,.6)))+Vector3(0.,0.,.015+.21*u-.05*(1.-u))
   var c:=d*(.012+.062*sin(PI*pow(w,.6)))+Vector3(0.,0.,.015+.21*w-.05*(1.-w))
   var e:=d*.01+Vector3(0.,0.,.03+.21*u)
   var f:=d*.01+Vector3(0.,0.,.03+.21*w)
   face.call(a,c,f,.75)
   face.call(a,f,e,.75)
 return s.commit()

# A piece broken off a cliff: a ball cut by random planes, so it has flats and sharp edges, then chipped. Radius 1.
static func boulder(seed:int,fine:int)->ArrayMesh:
 var dice_of:=RandomNumberGenerator.new()
 dice_of.seed=4177+seed*31
 var planes:Array[Plane]=[]
 for i in 15:
  var d:=Vector3(dice_of.randfn(),dice_of.randfn(),dice_of.randfn()).normalized()
  planes.append(Plane(d,dice_of.randf_range(.5,.9)))
 var chip:=FastNoiseLite.new()
 chip.seed=seed
 chip.frequency=1.4
 var g:=(1.+sqrt(5.))*.5
 var tops:=[Vector3(-1,g,0),Vector3(1,g,0),Vector3(-1,-g,0),Vector3(1,-g,0),Vector3(0,-1,g),Vector3(0,1,g),Vector3(0,-1,-g),Vector3(0,1,-g),Vector3(g,0,-1),Vector3(g,0,1),Vector3(-g,0,-1),Vector3(-g,0,1)]
 var faces:=[]
 for f in [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]]:
  faces.append([tops[f[0]].normalized(),tops[f[1]].normalized(),tops[f[2]].normalized()])
 for i in fine:
  var next:=[]
  for f in faces:
   var a:Vector3=(f[0]+f[1]).normalized()
   var c:Vector3=(f[1]+f[2]).normalized()
   var d:Vector3=(f[2]+f[0]).normalized()
   next.append_array([[f[0],a,d],[a,f[1],c],[d,c,f[2]],[a,c,d]])
  faces=next
 var shape:=func(d:Vector3)->Vector3:
  var r:=1.
  for p in planes:
   var k:=d.dot(p.normal)
   if k>.05:r=minf(r,p.d/k)
  return d*(r+.16*chip.get_noise_3dv(d*1.3)+.05*chip.get_noise_3dv(d*4.))
 var s:=SurfaceTool.new()
 s.begin(Mesh.PRIMITIVE_TRIANGLES)
 for f in faces:
  var a:Vector3=shape.call(f[0])
  var c:Vector3=shape.call(f[1])
  var d:Vector3=shape.call(f[2])
  var n:=(c-a).cross(d-a).normalized()
  # Godot takes the clockwise side for the front.
  for v in [a,d,c]:
   s.set_normal(n)
   s.add_vertex(v)
 return s.commit()

# The feathers of both wings, the uppermost first: three rows of coverts, then secondaries and primaries in one row.
static func plumage()->ArrayMesh:
 var s:=SurfaceTool.new()
 s.begin(Mesh.PRIMITIVE_TRIANGLES)
 for side in [-1.,1.]:
  var id:=0
  for row in [3,2,1,0]:
   var n:int=[24,20,20,18][row]
   for i in n:
    # A feather lies over its outer neighbour.
    var u:=(i+.5)/n if row else i/(n-1.)
    var place:=Vector3(side,id,-id)
    id+=1
    var along:=12 if row==0 else 5
    for j in along:
     for k in 4:
      for corner in [[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]]:
       s.set_uv(Vector2((k+corner[0])/4.,(j+corner[1])/float(along)))
       s.set_uv2(Vector2(u,row))
       s.add_vertex(place)
 return s.commit()

# Nine crooked stems with thorns all round. The shader lays them along their ways.
static func briars()->ArrayMesh:
 var s:=SurfaceTool.new()
 s.begin(Mesh.PRIMITIVE_TRIANGLES)
 var put_in:=func(v:Vector3,n:Vector3,place:Vector2,id:int)->void:
  s.set_normal(n)
  s.set_uv(place)
  s.set_uv2(Vector2(id,0.))
  s.add_vertex(v)
 for id in 9:
  for j in 30:
   for k in 5:
    for corner in [[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]]:
     var a:float=(k+corner[0])*TAU/5.
     var n:=Vector3(cos(a),sin(a),0.)
     put_in.call(n*.05,n,Vector2((j+corner[1])/30.,0.),id)
  for j in 26:
   var a:=j*2.4+id
   var n:=Vector3(cos(a),sin(a),0.)
   var side:=Vector3(-n.y,n.x,0.)*.032
   var at:=(j+1.5)/28.
   var tip:=n*(.23+.1*sin(j*5.1+id))+Vector3(0.,0.,.1)
   var foot:=[n*.02+side-Vector3(0.,0.,.03),n*.02-side-Vector3(0.,0.,.03),n*.02+Vector3(0.,0.,.06)]
   for k in 3:
    var norm:Vector3=((foot[k]+foot[(k+1)%3])*.5-n*.02).normalized()
    put_in.call(foot[k],norm,Vector2(at,.1),id)
    put_in.call(foot[(k+1)%3],norm,Vector2(at,.1),id)
    put_in.call(tip,norm,Vector2(at,1.),id)
 return s.commit()
