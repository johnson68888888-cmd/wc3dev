# The berth is assigned by the rules. Cache its actual occupant on arrival, including pose and equipment.
extends RefCounted
const Body=preload("res://deeds/drawn_body.gd")
const Lent=preload("res://deeds/lent.gd")
const MANY=14
const FEW=4
const NEAR=49.
const HOLD=.19
const SILVER=Color(.74,.52,1.36)
var waiting:=PackedFloat32Array()
var travellers:Array[Body]=[]
var homes:=PackedVector2Array()
var last:=PackedFloat32Array()

func _init()->void:
 homes.resize(MANY)
 last.resize(MANY)
 for i in MANY:travellers.append(Body.new())

static func flight(t:float)->float:
 var u:=clampf(inverse_lerp(HOLD,1.,t),0.,1.)
 return u*u

func draw(b)->void:
 var slot:=0
 var far:=0
 for i in range(0,waiting.size(),Lent.SIZE):
  if int(waiting[i])!=Lent.HOME:continue
  if slot>=MANY:break
  var sent:=slot
  slot+=1
  var q:=Vector2(waiting[i+4],waiting[i+5])
  var p:=Vector2(waiting[i+2],waiting[i+3])
  var t:=waiting[i+7]/waiting[i+8]
  var mid:=p.lerp(q,.5)
  var size:=p.distance_to(q)*.5+3.
  var place:Vector3=b.on_ground(Vector3(mid.x,0.,mid.y))
  if b.culled(place,size):continue
  b.distant=b.world.cam.position.distance_squared_to(place)>NEAR*NEAR
  if b.distant:
   if far>=FEW:continue
   far+=1
  var actor:=travellers[sent]
  if t<last[sent] or homes[sent]!=q or actor.kind<0:
   actor.clear()
   homes[sent]=q
   if not b.find_body(actor,q):continue
  last[sent]=t
  draw_one(b,actor,p,t)
 waiting=b.none

func draw_one(b,actor:Body,p:Vector2,t:float)->void:
 if actor.who:
  actor.pos=b.world.sim.whereabouts(actor.who)
  if not actor.pos.is_finite():return
 var u:=flight(t)
 var at:=p.lerp(actor.pos,u)
 var pos:Vector3=b.on_ground(Vector3(at.x,0.,at.y))
 var dye:=SILVER
 dye.a=1.-smoothstep(HOLD,.94,t)*.93
 var weight:=.89*(1.-smoothstep(.74,1.,t))
 pos.y+=actor.pose.w+.42*sin(u*PI)
 b.echoes.show(b,actor.kind,pos,actor.pose,dye,Color(actor.pose.z,maxf(0.,t),weight,1.))
