extends "res://city/research.gd"
var vertical:=false
var laying:=false
var start_wall:=Vector2.ZERO

func rank_title(u:Dictionary)->String:
 var name:=""
 for row in rules.studies.ranks:
  if row.kills>u.score:break
  name=row.name
 return name

func outline(p:Vector2,size2:Vector2,col:Color)->void:
 var pts:=PackedVector2Array()
 for v in [Vector2(-1,-1),Vector2(1,-1),Vector2(1,1),Vector2(-1,1),Vector2(-1,-1)]:
  pts.append(map_view.pixel(p+v*size2*.5,.04))
 draw_polyline(pts,col,2.,true)

func dims(d:Dictionary,rot:bool)->Vector2:
 return Vector2(d.depth,d.width) if rot else Vector2(d.width,d.depth)

func preview_wall(p:Vector2,k:int,denied:String)->String:
 var d:Dictionary=rules.buildings[k]
 var delta:=p-start_wall
 if k in Ids.walls and laying:
  var along:bool=absf(delta.y)>absf(delta.x)
  var n:=roundi(absf(delta.y if along else delta.x))+1
  var axis:=Vector2(0,signf(delta.y)) if along else Vector2(signf(delta.x),0)
  var length:=0
  for j in n:
   var m:=start_wall+axis*j
   if length==j and state.gold>=d.gold*(j+1) and state.wood>=d.wood*(j+1):
    if game.sim.check_site(k,m.x,m.y,along).is_empty():length+=1
   outline(m,Vector2.ONE,UP if j<length else EMBER)
  return "%d 段    %d 金币   %d 木材"%[length,d.gold*length,d.wood*length]
 outline(p,dims(d,vertical),UP if denied.is_empty() else EMBER)
 if not denied.is_empty():return denied
 if k==Ids.site("gate"):return "城门    R 旋转    按住拖动定向"
 if k in Ids.walls:return d.name+"    左键拖拽成排"
 return d.name+"    右键取消"
