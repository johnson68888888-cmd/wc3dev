# Points spread over the outside of a building where fire can sit: read once from its baked shape.
extends RefCounted
static var known:={}

static func points(forms,part:Dictionary)->Array:
 var row:Dictionary=part.row
 if known.has(row.mesh):return known[row.mesh]
 var out:=[]
 known[row.mesh]=out
 var n:=int(row.n)
 var f:=FileAccess.open(forms.host.folder+row.mesh+".bin",FileAccess.READ)
 if f==null:return out
 var at:=f.get_buffer(n*12).to_vector3_array()
 f.seek(n*(12+12+16+8+4+(4 if row.get("masked",false) else 0)))
 var ix:=f.get_buffer(int(row.near)*4).to_int32_array()
 var dice:=RandomNumberGenerator.new()
 dice.seed=hash(row.mesh)
 var top:float=part.top
 var pool:=[]
 for i in 900:
  var t:=dice.randi_range(0,ix.size()/3-1)*3
  var a:=at[ix[t]]
  var b:=at[ix[t+1]]
  var c:=at[ix[t+2]]
  var way:=(c-a).cross(b-a)
  var size:=way.length()
  # Broad faces are likelier, and what looks down does not carry a flame.
  if size<dice.randf()*.02:continue
  way/=maxf(size,1e-6)
  var p:=(a+b+c)/3.
  if p.y<top*.28 or way.y<-.05:continue
  pool.append([p,way])
 # Each next one lies as far as possible from those before it, and rather high than low.
 while out.size()<14 and out.size()<pool.size():
  var best:=-1.
  var pick:Array=pool[0]
  for q in pool:
   var gap:=1e9
   for o in out:gap=minf(gap,q[0].distance_squared_to(o[0]))
   if out.is_empty():gap=1.
   var worth:float=gap*(.35+q[0].y/top)*(.6+.4*q[1].y)
   if worth>best:
    best=worth
    pick=q
  out.append(pick)
 return out
