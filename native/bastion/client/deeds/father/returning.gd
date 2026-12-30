# One pinned wind mark per victim. Stop following an empty place as soon as its real occupant is lost.
extends RefCounted
const Body=preload("res://deeds/drawn_body.gd")
const Route=preload("res://deeds/father/route.gd")
const STEP=.05
const MINIMUM=.045
const STRIDE=1.2
const SHORT=.7
const HALFWAY=.8
const LONG=2.*HALFWAY
const PULSE=.08
const SMOKE=.11
const COPIES=2
var stops:=Vector2i(-1,-1)
var heights:=Vector2.ZERO
var fallback:=-1
var showing:=0
var submitted:=0
var dirty:=false
var road:=Route.new()
var actor:=Body.new()
var origin:=Vector2.INF
var joined:=false
var missed:=false
var at:=Vector2.INF

func start(p:Vector2)->void:
 origin=p
 actor.clear()
 road.reset()
 stops=Vector2i(-1,-1)
 fallback=-1
 showing=0
 submitted=0
 dirty=false
 joined=false
 missed=false

func sample(b,p:Vector2,near_hit:bool)->void:
 if road.count and actor.who and not near_hit and p==actor.pos:return
 var away:=p.distance_squared_to(origin)+Route.EPS
 var half:=fallback<0 and away>=HALFWAY*HALFWAY
 var full:=stops.y<0 and away>=STRIDE*STRIDE
 if actor.kind<0:
  if not b.find_body(actor,p):return
  road.add(origin,actor.pose)
 elif near_hit or not actor.who or half or full:
  var rows:PackedFloat32Array=b.batch(actor.kind)
  var j:=Body.locate(rows,p)
  if j<0 or not Body.alive(rows[j+12]):return
  actor.capture(b.world,actor.kind,p,rows,j)
 else:
  # Positions are sampled every step. Only the two imprints and the contact pose use the atlas.
  actor.pos=p
 road.add(p,actor.pose)
 if stops.x<0:
  stops.x=road.first
  heights.x=b.world.elevation(origin)+road.frames[stops.x].w
 if half:fallback=road.slot(road.count-1)
 if full:
  stops.y=road.slot(road.count-1)
  heights.y=b.world.elevation(p)+actor.pose.w
 var count:=int(away>=SHORT*SHORT)
 if count and stops.y>=0 and road.length>LONG+Route.EPS and far_enough(p,stops.y):count+=1
 if count!=showing:
  dirty=true
  showing=count

func far_enough(p:Vector2,j:int)->bool:
 return p.distance_squared_to(road.places[j])+Route.EPS>=SHORT*SHORT

# A folded path may end beside its origin. A short rewind still moves the actor but leaves no ink.
func pin(w)->void:
 if showing!=1 or road.length<=LONG+Route.EPS or fallback<0 or not far_enough(actor.pos,fallback):return
 var point:=road.places[fallback]
 stops.y=fallback
 heights.y=w.elevation(point)+road.frames[fallback].w
 showing=COPIES

func drag(b,t:float,share:float,freeze:float,fresh:bool,note:int)->void:
 var w=b.world
 if missed or actor.kind<0 or not actor.who or road.count<2:return
 if not fresh and share==0. and actor.bar<0 and b.rings.is_empty():return
 if fresh and not actor.fallen:
  var actual:=actor.destination(b,actor.pos if joined else origin)
  if not actual.is_finite():
   missed=true
   dirty=true
   return
  if not joined:
   # A wall or immunity can leave a struck fighter where he stood. A hit alone is not evidence of motion.
   joined=returned(origin,actor.pos,actual)
   missed=not joined
   if missed:return
   pin(w)
  actor.pos=actual
 if fresh:actor.attach(b,actor.pos)
 if share==0.:
  at=road.at(.0)
  actor.move(w,at,b.rings,1.,false,fresh)
  return
 # Carry later pushes along, with their own interpolation. Only the clock's displacement is delayed.
 var shift:=actor.pos-origin
 if actor.delta!=Vector2.ZERO and t>STEP:shift+=actor.delta*w.rewind
 at=road.at(share)+shift*share
 actor.move(w,at,b.rings,freeze,false,fresh,note)

static func returned(home:Vector2,last:Vector2,actual:Vector2)->bool:
 var moved:=last.distance_to(actual)
 return moved>MINIMUM and actual.distance_to(home)<minf(Body.MARGIN,moved)

func arrival(slot:int,duration:float)->float:
 var portion:=1.-road.lengths[stops[slot]]/road.length
 return Route.PAUSE+duration*pow(maxf(.0,portion),1./Route.Rewind.POWER)

func stamp(b,slot:int,duration:float,append:bool)->void:
 if showing<=slot or missed or actor.kind<0 or not actor.who:return
 if append and slot<submitted:return
 var j:=stops[slot]
 var frame:=road.frames[j]
 var point:=road.places[j]
 var p:=Vector3(point.x,heights[slot],point.y)
 var due:=arrival(slot,duration) if joined else .0
 var code:=Color(frame.z,due,b.smoke.index+1,PULSE)
 b.smoke.show(b,actor.kind,p,frame,Color.WHITE,code)
 submitted=slot+1
