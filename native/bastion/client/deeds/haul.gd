# The grip comes from the clip. Only a confirmed displacement toward it can pull a submitted actor.
extends RefCounted
const Body=preload("res://deeds/drawn_body.gd")
const Chains=preload("res://skills/chains.gd")
const Pace=preload("res://skills/pace.gd")
const STEP=.05
const DETAIL=41.
const MAXIMUM=6
const FULL=2
const LINKS=32
const FEW=11
const RADIUS=.92
const CHEST=.57
const CATCH=.10
const PULL=.69
const COOL=1.21
const HEAT=Color(.83,.041,.011)
const Barb=preload("res://deeds/harpoon.gd")
const STILL=.09
const DRIFT=.28
var actor:=Body.new()
var beats:=[.0,.0,.0]
var owner:=-1
var seen:=-1
var active:=false
var bound:=false
var moves:=false
var old:=Vector2.ZERO
var last:=.0
var high:=.0
var hand:=Vector3.ZERO
var tip:=Vector3.ZERO
var burst:=-INF
var cheap:=false

func start(id:int,hit:float,stop:float)->void:
 owner=id
 actor.clear()
 seen=-1
 bound=false
 moves=false
 burst=-INF
 beats[0]=hit
 beats[1]=hit+CATCH
 beats[2]=hit+PULL*stop

static func fraction(t:float,times:Array)->float:
 var row:Dictionary=Pace.Book.ROWS.chains
 var u:float=Pace.fit("chains",t,times)-row.hit
 return smoothstep(row.after[0],row.after[1],u)

static func hauled(p:Vector2,q:Vector2,root:Vector2,keep:float)->bool:
 var d:=p.distance_to(root)
 var slide:=p.distance_to(q)
 return slide>STILL and slide<=d-keep+DRIFT and q.distance_to(root)<d and (
  q.distance_to(p.move_toward(root,slide))<DRIFT)

# Keep the real target under the hook while the hand swings. Never choose a substitute after the blow.
func search(b,aim:Vector2,reach:float)->void:
 var w=b.world
 if seen==w.current.step:return
 seen=w.current.step
 var eye:=Vector3(aim.x,w.elevation(aim)+Body.EYE,aim.y)
 var id:=absi(w.sim.hit_actor(eye,Vector3.DOWN,reach/Body.EYE,false))
 if not id:
  actor.clear()
  return
 var p:Vector2=w.sim.whereabouts(id)
 if not p.is_finite():return
 if id!=actor.who:
  actor.clear()
  actor.who=id
 if actor.kind<0 and not b.find_body(actor,p):return
 actor.pos=p
 high=actor.pose.w+w.rules.units[actor.kind].height*actor.pose.y*CHEST

func latch(b,root:Vector2,keep:float,t:float)->void:
 var w=b.world
 if actor.kind<0:return
 var landing:=actor.pos if bound else root.move_toward(actor.pos,keep)
 var actual:=actor.destination(b,landing,not bound)
 if not actual.is_finite():
  actor.clear()
  return
 if not bound:
  bound=true
  old=actor.pos
  moves=hauled(old,actual,root,keep)
  if not moves and old.distance_to(actual)>DRIFT:
   actor.clear()
   return
 var at:=actual
 if t<beats[2]:
  b.prepare_marks()
  actor.attach(b,actual)
  if moves:
   if t>beats[1]:actual+=actor.delta*w.rewind
   at=old.lerp(actual,fraction(t,beats))
  actor.move(w,at,b.rings,.0,true)
 var grip:=high
 if actor.fallen:grip*=1.-.84*smoothstep(.0,.68,t-beats[0])
 tip=b.on_ground(Vector3(at.x,0.,at.y))+Vector3.UP*grip

func draw(b,rows:PackedFloat32Array,j:int,low:bool,now:float)->void:
 var t:=rows[j+9]
 var id:=int(rows[j+1])
 if owner!=id or t<last-STEP:start(id,rows[j+11],rows[j+12])
 active=true
 last=t
 if is_finite(burst):return
 hand=Vector3(rows[j+2],rows[j+3],rows[j+4])
 var aim:=Vector2(rows[j+5],rows[j+6])
 var root:=Vector2(rows[j+7],rows[j+8])
 cheap=low or b.world.cam.position.distance_squared_to(hand)>DETAIL*DETAIL
 var flying:=rows[j+15]==0.
 if flying:search(b,aim,rows[j+13])
 if actor.kind>=0 and flying:aim=actor.pos
 tip=b.on_ground(Vector3(aim.x,0.,aim.y))+Vector3.UP*(high if actor.kind>=0 else RADIUS)
 if not flying:latch(b,root,rows[j+14],t)
 var hit:float=beats[0]
 if t>=beats[2] or (not flying and actor.kind<0):
  actor.release(b)
  burst=now
  return
 var row:Dictionary=Pace.Book.ROWS.chains
 var fly:=clampf(inverse_lerp(rows[j+10],hit,t),0.,1.)
 var due:float=lerpf(row.launch,.0,fly) if t<hit else Pace.fit("chains",t,beats)-row.hit
 tip=hand.lerp(tip,fly)+Vector3.UP*RADIUS*sin(fly*PI)*.57
 cast(b,due,fly,smoothstep(hit-.044,hit+.019,t),-1.)

func cast(b,t:float,fly:float,taut:float,end:float)->void:
 b.salt=owner
 b.tint=HEAT*(1.-smoothstep(.0,.42,end))*(1.-.78*smoothstep(.0,.54,last-beats[0]))
 Chains.tether(b,hand,tip,RADIUS,t,fly,taut,end,FEW if cheap else LINKS)
 if end<0.:Barb.show(b,hand,tip,fly,last-beats[0],cheap)

func scatter(b,now:float)->bool:
 if not is_finite(burst):
  if not active:owner=-1
  return false
 var age:=now-burst
 if age<0. or age>=COOL:
  owner=-1
  return false
 if not outside(b,hand,tip):cast(b,Pace.Book.ROWS.chains.after[-1],1.,1.,age+.034)
 return true

static func outside(b,p:Vector3,q:Vector3)->bool:
 var radius:=p.distance_to(q)*.5+3.
 return b.culled(p.lerp(q,.5),radius)
