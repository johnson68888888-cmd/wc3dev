# A lob of acid breaks at the impact. Effervescence, fumes and contact burns cannot outrun the pool.
extends "res://skills/arts.gd"

static func setup(b)->void:
 prop(b,"glob","acid",preload("res://skills/glob.gdshader"),34)
 surface(b,"vitriol",preload("res://skills/vitriol.gdshader"),36,-3)
 b.layer("spume",b.bands(147,18,6),preload("res://skills/spume.gdshader"),38,1,b.bands(48,11,4))
 b.layer("blisters",b.bands(139,14,8),preload("res://skills/blisters.gdshader"),44,2,b.bands(51,9,5))
 b.layer("vapors",b.parts(124),preload("res://skills/vapors.gdshader"),47,4,b.parts(45))

static func splash_time(q:Vector3,point:Vector3,r:float)->float:
 var d:=Vector2(point.x-q.x,point.z-q.z).length()/r
 if d>1.:return INF
 return Book.ROWS.miasma.after[0]*(1.-sqrt(maxf(0.,1.-d)))

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3,tip:Vector3,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.miasma
 var life:float=row.life-row.hit
 var release:float=row.launch
 if t<0.:
  var hand:=(palm(grip,p,q)+palm(tip,p,q,true))*.5
  var u:=clampf(inverse_lerp(release,.0,t),.0,1.)
  var at:=arch(hand,q+UP*.061,r*.47,u)
  var size:=smoothstep(-row.hit,release,t)*r*.167
  b.emit("glob",at,Basis(UP,t*7.1).scaled_local(Vector3.ONE*size),Color(t,b.salt%91,u,1.))
  Glow.line(b,hand,q+UP*.061,.47,t,u,ACID,r*.47,.48)
  Glow.shine(b,at,r*.212,.674,ACID)
  b.lamp(at,Color("#a6ff53")*b.tint,size*3.1,1.731)
  return
 var v:=clampf(t/row.after[0],0.,1.)
 var edge:=1.-(1.-v)*(1.-v)
 var strength:=1.-smoothstep(row.after[2]+.11,life,t)
 var info:=Color(t,edge,strength,b.salt%197)
 var frame:=Basis.from_scale(Vector3(r,1.,r))
 b.emit("vitriol",q,frame,info)
 if t<1.61:b.emit("spume",q,scale_of(r),info)
 if strength>.014:
  b.emit("blisters",q,scale_of(r),info)
  b.emit("vapors",q,scale_of(r),info)
  b.lamp(q,Color("#a8f34b")*b.tint,r*1.37,strength*(1.381+.34*sin(5.37*t)))
 for j in count(points):
  var point:=receiver(points,q,j)
  var age:=t-splash_time(q,point,r)
  if age>=0.:
   var root_at:Vector3=b.on_ground(point)
   Glow.fireflies(b,root_at,r*.113,r*.41,age,life,ACID,2,b.salt+13*j)
   spark(b,root_at+UP*.29,r*.39,exp(-6.*age),ACID,.23)
   Glow.shine(b,root_at+UP*.42,r*.19,strength*(.21+.181*sin(8.3*age)),ACID)
