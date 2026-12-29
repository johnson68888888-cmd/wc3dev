# What both wild lords are drawn with: cracks and trenches, soaked and molten soil, fire in a body, specks without end,
# and the memory of the ground they walked over. The heroes' pool carries the lists, so stone breaks here as it does there.
extends RefCounted
const Hero=preload("res://hero/watcher/kit.gd")
const Rain=preload("res://hero/watcher/rain.gd")
const Ground=preload("res://hero/iron/ground.gd")
const Hearth=preload("res://fire/hearth.gd")
const UP=Vector3.UP
const MELT=0.
const BLOOD=1.
## Metres between the spots of the soil that answer to them, and seconds a spot takes to rise and to die away.
const CELL=1.35
const WAKES=.7
const DIES=5.2
## Edge of the map of the soil, in spots.
const EDGE=64
# What each of them has done to the ground: id -> spots, footprints, where he was, since when he stands there.
static var past:={}
static var marks:=PackedByteArray()
static var map:ImageTexture

static func setup(b)->void:
 past.clear()
 marks.resize(EDGE*EDGE*4)
 map=ImageTexture.create_from_image(Image.create_empty(EDGE,EDGE,false,Image.FORMAT_RGBA8))
 b.layer("scorch",b.sheet(56,56),preload("res://wild/scorch.gdshader"),6,-8)
 b.layer("thirst",b.sheet(56,56),preload("res://wild/thirst.gdshader"),6,-8)
 for key in ["scorch","thirst"]:b.batches[key].material_override.set_shader_parameter("marks",map)
 b.layer("seam",b.batches.fissure.multimesh.mesh,preload("res://wild/seam.gdshader"),24,-5)
 b.layer("melt",b.sheet(16,16),preload("res://wild/melt.gdshader"),150,-7)
 b.layer("field",b.sheet(48,48),preload("res://wild/melt.gdshader"),6,-7)
 b.layer("mire",b.sheet(16,16),preload("res://wild/mire.gdshader"),150,-7)
 b.layer("swamp",b.sheet(48,48),preload("res://wild/mire.gdshader"),6,-7)
 b.layer("rent",b.sheet(12,72),preload("res://wild/rent.gdshader"),6,-4)
 b.layer("vent",Hearth.strips(14,6),preload("res://wild/vent.gdshader"),90,2)
 b.batches.vent.material_override.set_shader_parameter("fibre",Hearth.weave())
 b.layer("lahar",wall(192,12),preload("res://wild/surge.gdshader"),12,1)
 b.layer("halo",QuadMesh.new(),preload("res://wild/halo.gdshader"),6,4)
 b.layer("bead",b.parts(60),preload("res://wild/bead.gdshader"),18,3)
 b.layer("gob",b.parts(1),preload("res://wild/bead.gdshader"),60,3)
 b.layer("drift",b.parts(48),preload("res://wild/drift.gdshader"),72,3)
 b.layer("shimmer",QuadMesh.new(),preload("res://wild/shimmer.gdshader"),6,-10)

static func dice(b,i:int)->Vector4:return b.randoms[posmod(i*7+3,b.randoms.size())]

static func put(b,key:String,p:Vector3,size:Vector3,data:Color,dye:=Color.WHITE,yaw:=0.)->void:
 b.tint=dye
 b.emit(key,p,Basis(UP,yaw).scaled_local(size),data)
 b.tint=Color.WHITE

## The map is written anew for every picture, so it is right after a rewind as well.
static func wipe()->void:marks.fill(0)
static func write()->void:map.update(Image.create_from_data(EDGE,EDGE,false,Image.FORMAT_RGBA8,marks))
## `first`: 0 for heat and char, 2 for blood and broken earth.
static func mark(key:Vector2i,first:int,a:float,c:float)->void:
 var i:=(posmod(key.y,EDGE)*EDGE+posmod(key.x,EDGE))*4+first
 marks[i]=maxi(marks[i],int(clampf(a,0.,1.)*255.))
 marks[i+1]=maxi(marks[i+1],int(clampf(c,0.,1.)*255.))

static func seam(b,p:Vector3,r:float,front:float,heat:float,cover:float,now:float,seed:int,blood:=MELT)->void:
 if cover>.01 and front>.05:put(b,"seam",p,Vector3(r,1.,r),Color(front,heat,cover,seed%97),Color(blood,fposmod(now,600.),0.,1.),seed*.69)

static func soft(b,p:Vector3,r:float,heat:float,spread:float,now:float,seed:int,wide:=false,stone:=1.,line:=0.,pool:=0.)->void:
 if spread>.05:put(b,"field" if wide else "melt",p,Vector3(r,1.,r),Color(heat,spread*1.3,seed%97,fposmod(now,600.)),Color(stone,line,pool,1.))

static func soak(b,p:Vector3,r:float,full:float,spread:float,now:float,seed:int,beat:=.5,wide:=false)->void:
 if spread>.05:put(b,"swamp" if wide else "mire",p,Vector3(r,1.,r),Color(full,spread*1.4,seed%97,fposmod(now,600.)),Color(beat,0.,0.,1.))

static func vent(b,p:Vector3,wide:float,high:float,k:float,now:float,seed:int,way:=Vector3.ZERO)->void:
 if k>.03:put(b,"vent",p,Vector3(wide,high,wide),Color(k,fposmod(now,600.),seed%97,0.),Color(way.x,way.z,0.,1.))

## Round once and up once. The shader gives it its shape.
static func wall(round_:int,up:int)->ArrayMesh:
 var tool:=SurfaceTool.new()
 tool.begin(Mesh.PRIMITIVE_TRIANGLES)
 for j in up+1:
  for i in round_+1:
   tool.set_uv(Vector2(float(i)/round_,float(j)/up))
   tool.add_vertex(Vector3(sin(TAU*i/round_),float(j)/up,cos(TAU*i/round_)))
 for j in up:
  for i in round_:
   var a:=j*(round_+1)+i
   for v in [a,a+1,a+round_+1,a+round_+1,a+1,a+round_+2]:tool.add_index(v)
 return tool.commit()

## A wall of melt `r` metres round `p`, `high` metres tall. `life`: seconds it rises, hangs and falls.
static func surge(b,p:Vector3,r:float,high:float,out:float,age:float,life:Vector3,now:float,seed:int)->void:
 if age>0. and age<life.x+life.y+life.z:put(b,"lahar",p,Vector3(r,high,r),Color(age,life.x,life.y,life.z),Color(out,seed%97,fposmod(now,600.),1.))

enum {EMBER,ASH=2,DRAWN,LEAF,BURST}
static func drift(b,kind:int,p:Vector3,wide:float,high:float,k:float,clock:float,seed:int,way:=Vector3.ZERO,blood:=MELT)->void:
 if k>.03 and clock>0.:put(b,"drift",p,Vector3(wide,high,wide),Color(kind,k,clock if kind==BURST else fposmod(clock,600.)+1.,seed%97),Color(way.x,way.z,blood,1.))

## Smoke without end out of one point: a few clouds, each a while behind the one before.
static func fume(b,p:Vector3,r:float,climb:float,life:float,n:int,now:float,seed:int,tone:Color,way:=Vector3.ZERO)->void:
 for i in n:
  var at:=now/life+float(i)/n+seed*.37
  var u:=fposmod(at,1.)
  var v:=dice(b,seed+i*5+floori(at)*11)
  var t:=u*life
  var c:=tone
  c.a*=smoothstep(0.,.2,u)
  Hero.blast(b,p+Vector3(v.x*.3*r*(.4+u),climb*u,v.y*.3*r*(.4+u))-way.limit_length(3.)*t*.8,r*(.55+.6*u),0.,t+.08,life+.1,seed+i*5+floori(at)*11,c)

static func memory(id:int,p:Vector3,now:float)->Dictionary:
 var m=past.get(id)
 # Another match, a rewind or a leap: the ground there has always known him.
 if m==null or now<m.now-.01 or now-m.now>1.5 or p.distance_squared_to(m.p)>16.:
  m={"p":p,"now":now,"since":now-9.,"spots":{},"feet":[],"last":p,"left":false,"fresh":true}
  past[id]=m
 if m.last.distance_squared_to(p)>.01 and now>m.now:m.since=now
 return m

## Brings the ground round him up to `now`: which spots wake within `reach`, and where he set a foot.
static func walk(b,id:int,p:Vector3,way:Vector3,reach:float,stride:float,now:float)->Dictionary:
 var m:=memory(id,p,now)
 var spots:Dictionary=m.spots
 var n:=ceili(reach/CELL)
 var mid:=Vector2i(roundi(p.x/CELL),roundi(p.z/CELL))
 for i in range(-n,n+1):
  for j in range(-n,n+1):
   var key:=mid+Vector2i(i,j)
   var v:=dice(b,key.x*31+key.y*17)
   var at:=Vector3((key.x+v.x*.42)*CELL,0.,(key.y+v.y*.42)*CELL)
   var far:=Vector2(at.x-p.x,at.z-p.z).length()
   if far>reach*(.84+.16*v.z):continue
   if spots.has(key):
    # Somewhere he comes back to goes on from what is left there.
    var row:Array=spots[key]
    if now-row[2]>.12:row[1]=now-WAKES*(1.-smoothstep(0.,DIES,now-row[2]))
    row[2]=now
    row[3]=far/reach
   else:spots[key]=[b.on_ground(at),now-9. if m.fresh else now-.02,now,far/reach]
 for key in spots.keys():
  if now-spots[key][2]>DIES+.2:spots.erase(key)
 var feet:Array=m.feet
 if way.length_squared()>.2 and p.distance_to(m.last if feet.is_empty() else feet[-1][2])>stride:
  m.left=not m.left
  var side:=way.normalized().cross(UP)*(.11 if m.left else -.11)*stride*2.6
  feet.append([b.on_ground(p+side+way.normalized()*stride*.2),now,p])
 while not feet.is_empty() and now-feet[0][1]>6.:feet.pop_front()
 m.last=p
 m.p=p
 m.now=now
 m.fresh=false
 return m

## 0..1: how much of a spot is there.
static func alive(row:Array,now:float)->float:
 return smoothstep(0.,WAKES,now-row[1])*(1.-smoothstep(.15,DIES,now-row[2]))

## Lumps thrown out of `p` that fall, lie and go dark. Hot ones are melt with a crust.
static func lumps(b,p:Vector3,r:float,high:float,a:float,n:int,rho:float,seed:int,heat:=1.,stay:=1.2)->void:
 if a<=0. or a>stay+2.6:return
 for i in ceili(n*.5) if b.distant else n:
  var v:=dice(b,seed+i*29)
  var w:=dice(b,seed*3+i*53+7)
  var climb:=sqrt(2.*9.8*high)*(.45+.55*w.w)
  var flight:=2.*climb/9.8
  var air:=minf(a,flight)
  var sunk:=smoothstep(flight+stay*(.5+.5*w.z),flight+stay*(.5+.5*w.z)+.5,a)
  if sunk>=1.:continue
  var size:=rho*(.35+.65*v.w*v.w*v.w+.25*w.z)
  var out:=Vector3(v.x,0.,v.y)*r*(.25+.75*v.z)*(air/flight+.08*(1.-exp(-6.*maxf(0.,a-flight))))
  var at:=p+out
  at.y=lerpf(p.y,b.floor_at(at),air/flight)+climb*air-4.9*air*air+size*(.45-1.6*sunk)
  Rain.rock(b,at,UP,size,air*(5.+7.*v.w)+seed,heat*(.25+.35*v.w)*exp(-a*.9),0.,seed+i*3,i%5!=0)
