# A narrow annulus with cut teeth and six real spokes, mounted behind a fixed jewelled bridge.
extends "res://skills/lathe.gd"

func cog(teeth:int,low:bool)->Mesh:
 far=low
 var mid:=.0246*teeth/TAU
 var edge:=mid-.004
 turn([Vector3(.006,-.016,BRASS),Vector3(edge,-.016,BRASS),Vector3(edge,-.002,EDGE),
  Vector3(edge-.003,.0,GILT),Vector3(edge-.019,.0,BRASS),Vector3(edge-.023,-.004,BRASS),
  Vector3(edge-.023,-.016,.0)],teeth*2)
 for i in teeth:
  angle=i*TAU/teeth
  spoke(edge-.004,mid+.004,.0071,.0043,-.0008,GILT,.015)
 for i in 6:
  angle=TAU*i/6.
  spoke(.012,edge-.015,.012,.009,-.003,GILT,.013)
  if not far:spoke(.037,edge-.027,.002,.003,-.002,BRASS,.002)
 rim(.023,.009,-.006,GILT,22)
 turn([Vector3(.0,.004,GILT),Vector3(.023,.004,BRASS),Vector3(.023,-.011,.0)],24)
 return mesh()

func bridge(low:bool,mounts:Array)->Mesh:
 far=low
 for i in mounts.size():
  var p:Vector2=mounts[i]
  offset=p
  rim(.025,.011,.024,EDGE,32)
  turn([Vector3(.0,.04,RUBY),Vector3(.019,.029,GILT),Vector3(.018,-.042,.0)],18)
  offset=Vector2.ZERO
  var foot:=p.normalized()*.449
  stroke(p,foot,.02,.051,.028,BRASS,.016)
  stroke(p,foot,.005,.033,.03,GILT,.008)
  var other:Vector2=mounts[(i+1)%mounts.size()]
  stroke(p,other,.012,.012,.019,GILT,.013)
 return mesh()

func hand(which:int,low:bool)->Mesh:
 far=low
 var extent:float=[.576,.79,.874][which]
 if which==2:
  spoke(-.236,extent,.008,.003,.007,LUME)
  offset.y=-.178
  rim(.039,.009,.007,LUME,32)
  return mesh()
 var w:=.048 if not which else .027
 var s:=extent*.71
 var c:=Vector2(.0,s)
 spoke(-.157,s,w*.74,w,.0,BLACK,.023)
 spoke(s,extent,w,.002,.0,BLACK,.023)
 for side in [-1.,1.]:
  var peak:=c+Vector2(side*w*1.54,.0)
  stroke(Vector2(side*w*.41,.034),peak,w*.36,.011,.007,EDGE,.018)
  stroke(peak,Vector2(.0,extent),.011,.004,.008,EDGE,.021)
 spoke(-.21,-.09,.002,w,.009,GILT)
 spoke(.0,s,w*.42,.007,.012,LUME if which else SILVER)
 offset=c
 rim(w*.67,.009,.013,GILT,32)
 turn([Vector3(.0,.027,LUME),Vector3(w*.54,.014,.0)],18)
 return mesh()

func button(low:bool)->Mesh:
 far=low
 turn([Vector3(.0,-.132,BRASS),Vector3(.062,-.132,BLACK),Vector3(.062,-.02,GILT),
  Vector3(.083,-.019,GILT),Vector3(.074,.002,EDGE),Vector3(.067,.007,BRASS),
  Vector3(.049,.008,GILT),Vector3(.043,.0,RUBY),Vector3(.037,.019,RUBY),Vector3(.018,.029,RUBY),Vector3(.0,.031,.0)],14)
 rim(.044,.006,.011,EDGE,32)
 return mesh()
