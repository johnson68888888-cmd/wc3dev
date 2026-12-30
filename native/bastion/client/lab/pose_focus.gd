# Offline close-ups only. Aim at the visible body even when a leap leaves the range ring on the
# ground or a fallen fighter has left the live units. Neither battle nor manual cameras use this.
extends RefCounted

var key:=""
var centres:={}
var frame:=-1.
var base:=Transform3D.IDENTITY

func locate(lab,state:Dictionary)->Vector3:
 var unit:Dictionary=lab.unit()
 var w=lab.game.world
 var art:String=unit.get("model",unit.key)
 var rows:PackedFloat32Array=lab.game.sim.batch(int(lab.index_of[unit.uid]))
 frame=-1.
 var at:=Vector2.ZERO
 if state.has("p"):at=lab.spot(state)
 if rows.size()>=16:formation(rows,at)
 elif w.curses!=null and w.curses.gait.known.has(state.get("id")):
  var item:Dictionary=w.curses.gait.known[state.id]
  art=w.rules.war.forms[item.form].id
  frame=item.frame
  base=w.curses.rigs[art][0].transform
 var g:Dictionary=w.meshes.get(art,{})
 if frame<0. or frame>=g.get("poses",0):
  return Vector3(at.x,lab.centre_height(),at.y)
 if art!=key:
  centres.clear()
  key=art
 var lo:=int(frame)
 var hi:=mini(lo+1,int(g.poses)-1)
 var layout:Dictionary=w.tracks.get(art,g)
 var size:=int(layout.get("count",g.n))
 var pivot:=centre(lab.root,layout,size,lo).lerp(centre(lab.root,layout,size,hi),frame-lo)
 return base*pivot

func formation(rows:PackedFloat32Array,at:Vector2)->void:
 var i:=0
 var best:=INF
 for j in range(0,rows.size(),16):
  var distance:=Vector2(rows[j+3],rows[j+11]).distance_squared_to(at)
  if distance<best:
   i=j
   best=distance
 var x:=Vector3(rows[i],rows[i+4],rows[i+8])
 var y:=Vector3(rows[i+1],rows[i+5],rows[i+9])
 var z:=Vector3(rows[i+2],rows[i+6],rows[i+10])
 base=Transform3D(Basis(x,y,z),Vector3(rows[i+3],rows[i+7],rows[i+11]))
 frame=rows[i+12]

# Packed files store unique tracks. Their stride and vertex count differ from the render mesh.
func centre(root:String,g:Dictionary,count:int,index:int)->Vector3:
 if centres.has(index):return centres[index]
 var f:=FileAccess.open(root+key+".vat",FileAccess.READ)
 f.seek(index*int(g.width)*int(g.rows)*8)
 var points:=f.get_buffer(count*8)
 var box:=AABB()
 var step:=maxi(1,int(count/384.))
 for j in range(0,count,step):
  var i:int=j*8
  var p:=Vector3(points.decode_half(i),points.decode_half(i+2),points.decode_half(i+4))
  if not j:box.position=p
  else:box=box.expand(p)
 centres[index]=box.get_center()
 return centres[index]
