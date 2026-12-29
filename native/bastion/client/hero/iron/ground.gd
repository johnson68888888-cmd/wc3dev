# Ground that breaks under a blow. Thin pieces lift along the cracks one after another, rock, settle and sink back flush.
extends RefCounted
const UP=Vector3.UP
const G=9.8
## What is hurled up in a great blow falls faster than in life, or it would float at the size of a battle.
const FALL=17.
const EDGE=28
# Places along the cracks of the shared crack mesh: where, which way is away from the crack, its half width.
static var places:=[]
# Where the pieces of a cast lie. The same for its whole life, so it is worked out once.
static var laid:={}
static var paint:ShaderMaterial
static var painted_from:=[]

static func setup(b,faults)->void:
 paint=ShaderMaterial.new()
 paint.shader=preload("res://hero/iron/turned.gdshader")
 paint.set_shader_parameter("fibre",b.fibre)
 painted_from=[]
 laid.clear()
 b.add_layer("turned",piece(),paint,360,true)
 b.layer("pit",disc(),preload("res://hero/iron/pit.gdshader"),180,-6)
 places.clear()
 for i in range(0,faults.verts.size(),2):
  var f:float=faults.tex[i].y
  var a:=Vector2(faults.verts[i].x,faults.verts[i].z)
  var z:=Vector2(faults.verts[i+1].x,faults.verts[i+1].z)
  var half:=a.distance_to(z)*.5
  if f<.08 or f>.9 or half<.011:continue
  places.append([(a+z)*.5,(z-a).normalized(),half])
 places.sort_custom(func(x,y):return x[0].length_squared()<y[0].length_squared())

static func piece()->ArrayMesh:
 return turned([Vector2(.45,0.),Vector2(.8,0.),Vector2(.97,0.),Vector2(1.,.06),Vector2(.98,.35),Vector2(.94,.7),Vector2(.85,1.)],true)

static func disc()->ArrayMesh:
 return turned([Vector2(.4,0.),Vector2(.75,0.),Vector2(1.,0.)],false)

## A body turned from its profile: share of the outline, share of the thickness below the top.
static func turned(rows:Array,closed:bool)->ArrayMesh:
 var tool:=SurfaceTool.new()
 tool.begin(Mesh.PRIMITIVE_TRIANGLES)
 tool.set_normal(UP)
 tool.add_vertex(Vector3.ZERO)
 for row in rows:
  for i in EDGE:
   var a:=TAU*i/EDGE
   tool.add_vertex(Vector3(sin(a)*row.x,-row.y,cos(a)*row.x))
 for i in EDGE:
  var j:=(i+1)%EDGE
  for v in [0,1+j,1+i]:tool.add_index(v)
  for k in rows.size()-1:
   var one:=1+k*EDGE
   var two:=one+EDGE
   for v in [one+i,one+j,two+i,two+i,one+j,two+j]:tool.add_index(v)
 if closed:
  tool.add_vertex(Vector3(0.,-1.,0.))
  var last:=1+rows.size()*EDGE
  for i in EDGE:
   for v in [last,last-EDGE+i,last-EDGE+(i+1)%EDGE]:tool.add_index(v)
 return tool.commit()

## The pieces take the land's own layers and weights. Maps change under a running client, and so does the keep's square.
static func borrow(b)->void:
 var field=b.world.field
 if field==null:return
 var land:ShaderMaterial=field.land
 var drill:=land==null
 var keep:=Vector2.ZERO
 if not drill:
  var set_at=land.get_shader_parameter("keep")
  if set_at!=null:keep=set_at
 if painted_from==[field.get_instance_id(),keep]:return
 if drill:
  for node in field.get_children():
   if node is MeshInstance3D and node.material_override is ShaderMaterial and node.material_override.shader==field.DRILL:land=node.material_override
 if land==null:return
 painted_from=[field.get_instance_id(),keep]
 for key in ["fine_alb","fine_nrm","coarse_alb","coarse_nrm"]:paint.set_shader_parameter(key,land.get_shader_parameter(key))
 paint.set_shader_parameter("weights",land.get_shader_parameter("weights" if drill else "paths"))
 paint.set_shader_parameter("wide",256. if drill else float(land.get_shader_parameter("paths_width")))
 paint.set_shader_parameter("square",Vector2.ZERO if drill else keep-Vector2(land.get_shader_parameter("plaza")))
 paint.set_shader_parameter("span",0. if drill else float(field.span))
 if drill:return
 for key in ["realm","tundra","rainy"]:paint.set_shader_parameter(key,land.get_shader_parameter(key))

static func dice(b,i:int)->Vector4:return b.randoms[posmod(b.salt+i*7,b.randoms.size())]

## One piece with its middle at `rest`, opened by `tip` radians round its edge on the side `away`.
static func lift(b,rest:Vector3,away:Vector2,size:Vector2,thick:float,tip:float,hop:float,seed:int,heat:float,drag:=Vector3.ZERO)->void:
 var yaw:=atan2(away.x,away.y)
 var out:=Vector3(away.x,0.,away.y)
 var arm:=size.y*.6
 # On a slope the piece lies with the slope.
 var rise:=clampf((b.on_ground(rest+out*.5).y-b.on_ground(rest-out*.5).y),-.7,.7)
 var turn:=Basis(UP,yaw)*Basis(Vector3.RIGHT,tip-atan(rise))
 var at:Vector3=rest+drag+out*arm+UP*(rise*arm+hop)+turn*Vector3(0.,0.,-arm)
 b.tint=Color(rest.x-at.x,rest.z-at.z,0.,1.)
 b.emit("turned",at,turn.scaled_local(Vector3(size.x,thick,size.y)),Color(yaw,seed%53,heat,0.))
 var open:=smoothstep(.03,.22,tip)
 if open<.01:return
 b.tint=Color.WHITE
 b.emit("pit",rest,Basis.from_scale(Vector3(size.x,1.,size.y)),Color(yaw,seed%53,open*.92,0.))

## A slab torn right out: it spins up, hangs near the top, comes down on its underside again and sinks. `drift`: m/s outwards.
static func fling(b,rest:Vector3,way:Vector3,size:Vector2,thick:float,climb:float,drift:float,own:float,seed:int,heat:float,sink:float)->void:
 if own<=0. or sink>=1.:return
 var v:=dice(b,seed*3+1)
 var flight:=2.*climb/FALL
 var t:=minf(aloft(own),flight)
 var u:=t/flight
 var at:Vector3=b.on_ground(rest+way*drift*t)
 at.y+=climb*t-.5*FALL*t*t+.07-sink*(thick+.12)
 var yaw:=atan2(way.x,way.z)
 var turn:=Basis(UP,yaw)*Basis(Vector3.RIGHT,TAU*u+.16*(v.w-.5)*u)*Basis(Vector3.BACK,(v.z-.5)*(1.5*sin(PI*u)+.24*u))
 b.tint=Color(rest.x-at.x,rest.z-at.z,0.,1.)
 b.emit("turned",at,turn.scaled_local(Vector3(size.x,thick,size.y)),Color(yaw,seed%53,heat,0.))
 b.tint=Color.WHITE

## Seconds of a throw that are shown `a` seconds after it: quick up, nearly still at the top, then down.
static func aloft(a:float)->float:
 if a<.36:return a*1.25
 if a<.56:return .45+(a-.36)*.12
 return .474+(a-.56)*1.2

## How far a piece stands open `own` seconds after the wave has reached it: thrown up, rocking, resting, sinking back.
static func swing(own:float,hold:float,sink:float)->float:
 if own<=0.:return 0.
 var up:=1.-pow(1.-minf(own/.13,1.),2.)
 var rock:=.24*exp(-6.5*own)*cos(own*19.)
 return maxf(0.,(up*.84+up*rock)*(1.-smoothstep(hold,hold+sink,own)))

static func layout(b,r:float,turn:float,n:int,size:float)->Array:
 var key:=[b.salt,n,r]
 if laid.has(key):return laid[key]
 if laid.size()>24:laid.clear()
 var out:=[]
 for i in n*4:
  if out.size()>=n:break
  var v:=dice(b,i*3+1)
  var w:=dice(b,i*5+2)
  var share:=fposmod((i+.5)/n+.37*(i/n),1.)
  var spot:Array=places[clampi(int(share*places.size()),0,places.size()-1)]
  var far:float=spot[0].length()
  if far<.13 or far>.94:continue
  var side:=1. if v.z<.5 else -1.
  # Large pieces come up near the foot, splinters at the rim.
  var own:=size*lerpf(1.,.52,smoothstep(.2,.75,far))*(.72+.5*w.w)
  var away:Vector2=spot[1].rotated(-turn)*side
  var mid:Vector2=spot[0].rotated(-turn)*r+away*(spot[2]*r*.6+own*.6)
  var free:=mid.length()>.75
  for other in out:
   if other[0].distance_to(mid)<(other[2].x+own)*.62:free=false
  if free:out.append([mid,away,Vector2(own*(1.+.5*v.w),own*(.75+.3*w.z)),far*r,.3+.38*w.z+.12*(1.-far)])
 laid[key]=out
 return out

## Pieces along the cracks of a blow whose crack mesh was turned by `turn`. `pace`: metres a second the wave runs.
static func heave(b,p:Vector3,r:float,turn:float,t:float,n:int,size:float,pace:float,hold:float,sink:float,heat:float)->void:
 if t<=0.:return
 borrow(b)
 var list:=layout(b,r,turn,n,size)
 for i in list.size():
  if b.distant and i%4==3:continue
  var row:Array=list[i]
  var v:=dice(b,i*11+3)
  var own:float=t-row[3]/pace-.04*v.w
  var open:=swing(own,hold*(.8+.4*v.z),sink)
  if open<.004:continue
  var rest:Vector3=b.on_ground(p+Vector3(row[0].x,0.,row[0].y))
  var hop:float=.55*own*(1.-own/.22)*row[2].y if own<.22 else 0.
  lift(b,rest,row[1],row[2],minf(.24,.1+.15*row[2].y),row[4]*open,hop-.012,b.salt+i*7,heat*exp(-2.6*own))
 b.tint=Color.WHITE

## Crumbs of the same ground thrown out low. They fall, lie for a while and go under.
static func crumbs(b,p:Vector3,r:float,t:float,n:int,power:float,stay:float)->void:
 if t<=0. or t>stay+1.3:return
 borrow(b)
 if b.distant:n=n/2
 for i in n:
  var v:=dice(b,i*13+4)
  var w:=dice(b,i*17+9)
  var way:=Vector3(v.x,0.,v.y)
  var from:=p+way*r*(.08+.5*v.z)
  var own:=t-.012-from.distance_to(p)/26.
  if own<=0.:continue
  var climb:=(1.7+2.6*w.z*w.z)*power
  var flight:=2.*climb/G
  var u:=minf(own,flight)
  var at:Vector3=b.on_ground(from+way*(1.1+1.9*w.w)*power*u)
  var gone:=smoothstep(stay*(.7+.3*v.w),stay*(.7+.3*v.w)+.4,own)
  var big:=(.045+.12*v.w*v.w*v.w)*(1.-gone)
  if gone>=1.:continue
  var roll:=Basis(way.cross(UP).normalized(),-u*(5.+8.*w.w))*Basis(UP,w.z*TAU)
  b.tint=Color(from.x-at.x,from.z-at.z,0.,1.)
  at.y+=climb*u-G*.5*u*u+big*.35
  b.emit("turned",at,roll.scaled_local(Vector3(big*1.3,big*1.1,big)),Color(w.z*TAU,(b.salt+i)%53,0.,0.))
 b.tint=Color.WHITE
