extends "res://city/research.gd"
var vertical:=false
var build_page:=0
var laying:=false
var start_wall:=Vector2.ZERO

func fort_upgrade(b:Dictionary)->void:
 var k:int=b.k
 var title_text:=""
 var help:=[]
 var key:=project_for(k)
 var action:="upgrade"
 if key>=0:
  action="project%d"%key
  var job:=study_job(key)
  if job.is_empty():
   if b.tier>=rules.designs[k].size():return
   title_text="扩建" if k==Ids.site("cc") else "升级"
   var d:Dictionary=rules.studies.subjects[key]
   help=[d.name,"全城升级    %d 金   %d 木    %d 秒"%d.fees[b.tier]]
  else:
   title_text=remaining(job)
   help=["查看升级进度","可中止并退还全部消耗"]
 elif k in Ids.walls or k==Ids.site("frost"):
  var c:Dictionary=rules.studies.wall
  var detail:="相连木栅栏逐段升级，每段"
  title_text="升级石墙"
  if k==Ids.site("swall"):
   c=rules.studies.gate
   title_text="改建城门"
   detail="连续三段完好石墙，选中间一段"
  elif k==Ids.site("frost"):
   if b.tier:return
   c=rules.designs[k][0]
   title_text="凛冬 %d"%ceili(b.winter/20.) if b.winter else "凛冬"
   detail="需要祭坛，耗时 %d 秒，永久升级本塔"%rules.studies.winter
  help=[title_text,detail,"%d 金币    %d 木材"%[c.gold,c.wood]]
 if not title_text.is_empty():btn(action,title_text,Rect2(399,842,107,35),false,help,false,b.winter==0)

func crew_card(b:Dictionary,d:Dictionary)->void:
 var x:=519
 var msg:="修理中" if b.repair else ("研究中" if b.busy else "已建成")
 if b.seats>0:
  var members:Array=b.crew
  msg="驻军  %d / %d"%[members.size(),b.seats]
  var help:=["驻军","选中士兵，右键点击指挥中心或箭塔","驻军可独立射击，点击头像单独出城"]
  note("block",Rect2(x,809,88,26),help)
  for j in b.seats:
   var box:=Rect2(612+j*32,808,28,28)
   draw_rect(box,GOLD,false,1.)
   if j<members.size():
    var u:Array=members[j]
    portrait(false,u[0],box)
    note("unload%d"%j,box,[rules.units[u[0]].name,"生命  %d / %d    击杀 %d"%[u[1],u[2],u[3]],"点击出城"])
   else:note("block",box,help)
  if not members.is_empty():btn("unload","全出",Rect2(517,842,67,35))
 elif d.damage:
  msg="攻击 %d    射程 %s 米"%[d.damage*state.bonus.damage,measure(d.range+state.bonus.range)]
 elif b.k==Ids.site("saw"):msg="采伐半径 %s 米"%str(d.saw[0])
 elif d.pop:msg="人口 +%d     收入 %d 金   %d 木"%[d.pop,d.income[0],d.income[1]]
 tx(msg,x,822,14,WARM if b.busy else DIM)
 fort_upgrade(b)
 btn("repair","修理",Rect2(594,842,78,35),b.repair,[],false,b.hp<b.max and not b.repair)
 btn("remove","拆除",Rect2(680,842,77,35),false,[],false,b.k!=Ids.site("cc"))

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
