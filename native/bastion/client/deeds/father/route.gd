# Recorded horizontal distance is the independent variable so even a turn or a pause cannot slow a return.
extends RefCounted
const Pace=preload("res://skills/pace.gd")
const Rewind=preload("res://skills/rewind.gd")
const PAUSE=.2
const CLOSE=.15
# 31 steps between the two blows, plus the origin and a skipped packet boundary.
const SIZE=34
const EPS=.00001
var places:=PackedVector2Array()
var lengths:=PackedFloat64Array()
# Angle, scale, pose and height above the sampled terrain.
var frames:=PackedVector4Array()
var first:=0
var count:=0
var length:=.0

func _init()->void:
 places.resize(SIZE)
 lengths.resize(SIZE)
 lengths.fill(INF)
 frames.resize(SIZE)

func reset()->void:
 first=0
 count=0
 lengths.fill(INF)
 length=.0

func slot(i:int)->int:
 return (first+i)%SIZE

func add(p:Vector2,frame:Vector4)->void:
 if count>0:
  var d:=p.distance_to(places[slot(count-1)])
  if d<EPS:return
  length+=d
 if count==SIZE:
  first=slot(1)
  count-=1
 var i:=slot(count)
 places[i]=p
 lengths[i]=length
 frames[i]=frame
 count+=1

static func field(stroke:float)->float:
 if stroke< -EPS or stroke>=PAUSE+CLOSE-EPS:return .0
 return 1.-smoothstep(PAUSE,PAUSE+CLOSE,stroke)

static func fraction(t:float,beats:Array)->float:
 if t<=beats[1]:return 0.
 if t>=beats[2]:return 1.
 return Rewind.travel(Pace.fit("rewind",t,beats)-Pace.Book.ROWS.rewind.hit)

func distance_left(share:float)->float:
 return lerpf(length,lengths[first],share)

func wrapped(d:float)->int:
 var lo:=0
 var hi:=count-1
 while hi-lo>1:
  var mid:=(lo+hi)>>1
  if lengths[(first+mid)%SIZE]<d:lo=mid
  else:hi=mid
 return slot(hi)

func at(share:float)->Vector2:
 if count==0:return Vector2.INF
 if count==1:return places[first]
 if share<=0.:return places[slot(count-1)]
 if share>=1.:return places[first]
 var d:=distance_left(share)
 var b:=lengths.bsearch(d) if first==0 else wrapped(d)
 var a:=(b+SIZE-1)%SIZE
 return places[a].lerp(places[b],inverse_lerp(lengths[a],lengths[b],d))
