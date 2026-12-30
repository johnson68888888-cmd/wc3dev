# A time cut arrests dust and blade together. The lightning pursuit always ends at the fourth contact.
extends "res://skills/retinue/craft.gd"
const Edge=preload("res://skills/edge_track.gd")
const TARNISH=Color(.051,.19,.253)
const SPARK=Color(1.113,1.528,2.17)
const SUNSET=Color(2.29,.517,.151)

static func still(t:float)->float:
 return minf(.0,t)+maxf(.0,t-Book.ROWS.stillness.after[0])

static func blink(p:Vector3,q:Vector3,t:float)->Vector3:
 var d:=Motion.direction(p,q)
 var run:=smoothstep(-.104,.0,still(t))
 var brake:=1.-exp(-maxf(.0,still(t)-.01)*13.4)
 var side:=UP.cross(d)
 var end:=q+d*.616+side*1.253
 return p.lerp(end,run)+d*1.489*brake-side*.687*brake

static func arrest(b,p:Vector3,q:Vector3,r:float,t:float,h:Vector3,tip:Vector3,marks:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.stillness
 var target:=chest(q,marks)
 var d:=Motion.direction(p,q)
 var at:=still(t)
 var u:=clampf((.104+at)*9.61,.0,1.)
 var field:=window(t,-.19,-.026,.267,.48)
 var end:float=t-row.after[1]
 var frozen:=window(t,-.057,-.002,.253,.442)
 var line:=target-p-UP*.879
 var through:=p+UP*.879+line*1.381
 var attack:=blink(p,q,t)
 var grip:=h if h.is_finite() else attack+UP*.81
 var edge:=tip if tip.is_finite() else grip+d*1.47
 if field>.001:
  portal(b,target,d,r*.813,at,field*.71,MOON,1)
  colour(b,"arrest",target,scale_of(r),Color(at,frozen,b.salt%109,field),MOON)
  jets(b,p+UP*.879,through,.224,at,u,SPARK,field*.77)
  Edge.trail(b,grip,edge,d,at,field*1.12,MOON,b.blade_path)
  Glow.shine(b,edge,.81,field,SPARK)
  glow_slice(b,target,d,r,at,frozen)
  Edge.scuff(b,p,d,r*.56,at+.072,.46,MOON)
 if end<-.057:return
 for i in maxi(1,marks.size()):
  var point:=chest(q,marks,i)
  Edge.puncture(b,point,d,r*.62,end,IVORY)
  contact_mark(b,point,d,r*.73,end,IVORY)
  gust(b,point,d,r*.81,end,PEARL)
  print_at(b,point,r*.64,end,1.31,BRASS,.72)
 Edge.scuff(b,attack,d,r*.66,at-.04,.73,MOON)

static func glow_slice(b,at:Vector3,d:Vector3,r:float,t:float,k:float)->void:
 var line:=d+UP*.132
 jets(b,at-line*r*.74,at+line*r*.94,.147,t,.963,IVORY,.976*k)
 filings(b,at,r*.64,r*.51,t+.047,MOON,b.salt,.78)
 spark(b,at,r*.52,.81*k,MOON,.13)

static func nodes(p:Vector3,q:Vector3,marks:PackedVector3Array)->PackedVector3Array:
 var d:=Motion.direction(p,q)
 var side:=d.cross(UP)
 var out:=PackedVector3Array([p+UP*.95])
 for j in 3:
  var foot:Vector3=p.lerp(q,[.382,.741,1.][j])+side*[-.83,1.61,-.713][j]
  out.append(chest(foot,marks,j))
 out.append(out[2])
 return out

static func flash_position(pathway:PackedVector3Array,t:float)->Vector3:
 var row:Dictionary=Book.ROWS.flashstep
 var p:=pathway[0]
 for j in 4:
  var time:=t-beat(row,j)
  var target:=pathway[j+1]
  var d:=Motion.direction(pathway[j],target)
  var amount:=smoothstep(-.082,.0,time)
  var before:=1.-smoothstep(-.068,.0,time)
  var end:=target-d*1.673 if j==3 else target+d*.729+UP.cross(d)*1.193
  p=p.lerp(end,amount)+d.cross(UP)*.154*sin(PI*amount)*before
 return p

static func blitz(b,p:Vector3,q:Vector3,r:float,t:float,h:Vector3,e:Vector3,marks:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.flashstep
 var line:=nodes(p,q,marks)
 var spot:=flash_position(line,t)
 var grip:=h if h.is_finite() else spot
 var tip:=e if e.is_finite() else spot+UP
 for j in 4:
  var time:=t-beat(row,j)
  var start:=flash_position(line,beat(row,j)-.093)
  var end:=line[j+1]
  var axis:=Motion.direction(start,end)
  var phase:=window(time,-.087,-.014,.023,.23)
  var u:=clampf((time+.082)/.092,.0,1.)
  var scale:=1.36 if j==3 else .86
  var accent:=MOON if j<3 else IVORY
  if phase>.001:
   jets(b,start,end+axis,.624,time,u,MOON,phase*1.43,1)
   jets(b,start,end+axis*.91,.49,time,u,SPARK,phase*.94)
   Edge.trail(b,grip,tip,axis,time,phase*.91,accent,b.blade_path)
  if time<-.067 or time>.991:continue
  sweep(b,end-axis*r*.45,axis,UP+axis.cross(UP)*(-1. if j%2 else 1.),r*.513,time,accent,1.084,.83)
  contact_mark(b,end,axis,r*.73*scale,time,accent)
  gust(b,end,axis,r*.95,time,MOON,scale)
  if j==3:Impact.surge(b,b.on_ground(end),r*1.23,r*.413,time,Impact.ARC,.513,b.salt)

static func reach(p:Vector3,q:Vector3,t:float)->Vector3:
 var d:=Motion.direction(p,q)
 var step:=smoothstep(-1.06,-.828,t)
 var follow:=(smoothstep(-.498,-.046,t)-smoothstep(.146,.746,t))*.341
 return p.lerp(q-d*1.021,step)+d*follow

static func heave_point(p:Vector3,q:Vector3,t:float)->Vector3:
 var d:=Motion.direction(p,q)
 var up:=window(t,-.776,-.337,-.227,.0)
 var carry:=smoothstep(-.813,-.429,t)
 var side:=d.cross(UP)*sin(PI*smoothstep(-.713,-.023,t))
 return q+d*(.15*carry-.61*up)+UP*(1.28+1.501*up-1.049*smoothstep(-.201,.0,t))+side*.496

static func grapple(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3)->void:
 var d:=Motion.direction(p,q)
 var contact:=grip if grip.is_finite() else heave_point(p,q,t)
 var at:=heave_point(p,q,.0)
 var age:float=t-Book.ROWS.grapple.launch
 var up:=window(t,-.891,-.804,-.057,.014)
 if up>.0:
  flash(b,contact,1.06,AMBER,up*.56)
  Glow.fireflies(b,contact,.59,.617,age,.772,AMBER,1,b.salt)
  jets(b,contact,contact+UP*(.414+up),.81,t,.83,BRASS,.382*up,3)
 contact_mark(b,heave_point(p,q,-.831),d,r*.364,age,AMBER)
 Edge.scuff(b,reach(p,q,-.813),d,r*.61,age,.68,BRASS)
 if t<0.:return
 var floor_point:Vector3=b.on_ground(at)
 Impact.contact(b,floor_point,r,t,Impact.SUN,1.71,b.salt,.784,1.2)
 Impact.surge(b,floor_point,r,r*.42,t,Impact.SUN,.432,b.salt)
 gust(b,at,d+UP*.52,r,t,AMBER)
 ground_dust(b,floor_point,r,t-.175)
