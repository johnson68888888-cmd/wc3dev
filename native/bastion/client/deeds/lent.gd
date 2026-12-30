# The great moves of the arcane court that the skill library paints. The rules say where and when each of them stands
# (src/deeds/show/arcane/lent.rs), this says how the library's cast is fitted to it.
extends RefCounted
const Pace=preload("res://skills/pace.gd")
const Gravity=preload("res://skills/gravity.gd")
const Glow=preload("res://skills/filament.gd")
const Impact=preload("res://skills/impact.gd")
const KEYS=["tempest","firestorm","gravity"]
const SIZE=19
const HOME=3
## The arbiter's lightning is violet, as all of his court's.
const VIOLET=Color(1.9,.62,1.3)
## The arbiter's clip: the seals drawn up one by one, then the bolt.
const SEALS=[.75,.94,1.13,1.6]
## The magister's: the whirl leaves her staff, is half way, is there.
const WHIRL=[.72,.83,.98]
const WHIRL_WIDE=2.6
const EMBER=Color(.74,.7,.66)
## The empress's: her sun drops, and lands.
const DROPS=2.24
const LAND=2.5

static func draw(b,rows:PackedFloat32Array)->void:
 for i in range(0,rows.size(),SIZE):
  if int(rows[i])==HOME:
   b.world.horde.borrowed.muster.waiting=rows
   continue
  var p:=on_ground(b,rows[i+2],rows[i+3])
  var q:=on_ground(b,rows[i+4],rows[i+5])
  if not near(b,q):continue
  var points:=PackedVector3Array()
  for k in int(rows[i+9]):
   var j:=i+10+k*3
   points.append(on_ground(b,rows[j],rows[j+2])+Vector3.UP*rows[j+1])
  var t:=rows[i+7]
  var left:=rows[i+8]
  var id:=int(rows[i+1])
  match int(rows[i]):
   0:tempest(b,p,q,rows[i+6],t,id,VIOLET*left,points)
   1:b.cast("firestorm",p,q,WHIRL_WIDE,Pace.fit("firestorm",t,WHIRL),id,EMBER)
   2:eclipse(b,q,points[0],t,left,id)
 b.tint=Color.WHITE

static func on_ground(b,x:float,z:float)->Vector3:
 return b.on_ground(Vector3(x,0.,z))

static func near(b,p:Vector3)->bool:
 return b.world.focus.distance_squared_to(Vector2(p.x,p.z))<=pow(b.world.zoom*1.23+21.,2.)

static func tempest(b,p:Vector3,q:Vector3,r:float,t:float,id:int,dye:Color,points:PackedVector3Array)->void:
 var due:=Pace.fit("tempest",t,SEALS)
 if points.is_empty():
  # Nobody carries a seal: nothing is struck before the bolt itself.
  var hit:float=Pace.Book.ROWS.tempest.hit
  due=minf(t/SEALS[-1],1.)*(hit-.02) if t<SEALS[-1] else due
 b.cast("tempest",p,q,r,due,id,dye,-1.,Vector3.INF,Vector3.INF,points)

## The black sun is a well that bends the light round it. It drinks what lies under it, shrinks as it falls and bursts.
static func eclipse(b,q:Vector3,heart:Vector3,t:float,left:float,id:int)->void:
 b.salt=id
 b.distant=b.world.cam.position.distance_to(q)>52.
 b.tint=Color.WHITE
 if t>=LAND:burst(b,q,heart,t-LAND)
 var open:=smoothstep(.35,1.5,t)*(1.-smoothstep(LAND+.05,LAND+.2,t))*left
 if open<.01:return
 var crush:=smoothstep(DROPS-.35,LAND,t)
 var size:=9.6*open*(1.-.4*crush)
 var spin:=Basis(Vector3.BACK,.2+.1*sin(1.9*t))*Basis(Vector3.RIGHT,.16+.08*cos(2.8*t))
 var code:=Color(crush,t,id%257,open)
 b.emit("well",heart,spin.scaled_local(Vector3.ONE*size),code)
 b.emit("accretion",heart,spin.scaled_local(Vector3.ONE*size),code)
 b.emit("sweep",q,Basis.from_scale(Vector3.ONE*6.2),Color(crush,t,id%113,open*.8))
 Glow.fireflies(b,q,7.4,heart.y-q.y,t,LAND+.2,Color(.47,.78,1.91),4,id)
 b.lamp(q+Vector3.UP*2.,Gravity.BLUE,9.,open*(2.2+1.6*crush))

## All it has drunk comes out again at once.
static func burst(b,q:Vector3,heart:Vector3,t:float)->void:
 var r:=8.
 b.lamp(heart,Gravity.MAUVE,r*2.2,17.*exp(-t*6.))
 Glow.shine(b,heart+Vector3.UP*1.4,r,2.6*exp(-t*8.),Color(.62,.7,1.98),2.6)
 Impact.surge(b,q,r*1.3,r*.42,t,Impact.ARC,.7,b.salt)
 Impact.spray(b,heart,r*1.4,r*.8,t,Impact.ARC,1.4,b.salt)
