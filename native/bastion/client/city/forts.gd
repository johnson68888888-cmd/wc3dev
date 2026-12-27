extends "res://city/research.gd"
var vertical:=false
# The sixteenth place of the card turns the page.
const PAGE=15
var build_page:=0
var laying:=false
var start_wall:=Vector2.ZERO

# [action, title, help] of the building's next improvement, empty when there is none.
func fort_upgrade(b:Dictionary)->Array:
 var k:int=b.k
 var title_text:=""
 var help:=[]
 var key:=project_for(k)
 var action:="upgrade"
 if key>=0:
  action="project%d"%key
  var job:=study_job(key)
  if job.is_empty():
   if b.tier>=rules.designs[k].size():return []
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
   if b.tier:return []
   c=rules.designs[k][0]
   title_text="凛冬 %d"%ceili(b.winter/20.) if b.winter else "凛冬"
   detail="需要祭坛，耗时 %d 秒，永久升级本塔"%rules.studies.winter
  help=[title_text,detail,"%d 金币    %d 木材"%[c.gold,c.wood]]
 return [] if title_text.is_empty() else [action,title_text,help]

# Upgrade, repair, release the garrison, take down. The last row of the card belongs to the building itself.
func site_ops(b:Dictionary)->void:
 if b.progress<1.:
  order_cell(15,"remove","demolish","",["取消施工","停止建造并退还资源"])
  return
 var next:=fort_upgrade(b)
 if not next.is_empty():
  order_cell(12,next[0],"upgrade","",next[2],b.winter==0)
  if next[1].contains("秒") or next[1].contains("凛冬 "):tx(next[1],cell(12).get_center().x,cell(12).end.y-8,11,LIGHT,body,true)
 var hurt:bool=b.hp<b.max
 order_cell(13,"repair","repair","",["修理","正在修理" if b.repair else ("消耗资源逐步恢复耐久" if hurt else "建筑完好")],hurt and not b.repair,b.repair)
 if not b.crew.is_empty():order_cell(14,"unload","unload","",["全部出城","驻军离开这座建筑"])
 if b.k!=Ids.site("cc"):order_cell(15,"remove","demolish","",["拆除","拆掉这座建筑，退还部分资源"])

func site_card(b:Dictionary)->void:
 var k:int=b.k
 var d:=plan_for(k,b.tier)
 big_portrait(true,k,str(int(b.tier)+1) if b.progress>=1. else "")
 var kind:="防御建筑" if d.damage>0 or b.seats>0 and k!=Ids.site("cc") else "城防中枢" if k==Ids.site("cc") else "城墙" if k in Ids.walls or k==Ids.site("gate") else "生产建筑" if not d.train.is_empty() else "城建设施"
 heading(d.name,kind)
 var about:String=d.get("note","")
 note("block",Rect2(341,650,140,140),[d.name]+split_words(about if about!="" else d.get("help","")))
 hp_line(682,b.hp,b.max,HP)
 var y:=722.
 if b.progress<1.:
  tx("建造中",495,y,14,WARM,title)
  gauge(Rect2(495,y+14,247,14),b.progress,[WARM,WARM.darkened(.5)],"%d%%"%floori(100*b.progress))
 elif not b.queue.is_empty():
  tx("训练队列",495,y,13,DIM)
  chip("cancel","取消末项",Rect2(676,y-11,66,22))
  for i in mini(5,b.queue.size()):
   portrait(false,int(b.queue[i]),Rect2(495+i*50,y+18,44,44))
   if i==0:sweep(Rect2(495,y+18,44,44),1.-b.train)
  gauge(Rect2(495,y+70,247,10),b.train,[WARM,WARM.darkened(.5)])
 var states:=[]
 if b.busy:states.append(["研究中",WARM])
 if b.repair:states.append(["修理中",UP])
 if b.burning:states.append(["燃烧",EMBER])
 if b.winter:states.append(["凛冬升级  %d 秒"%ceili(b.winter/20.),BLUE])
 var x:=495.
 for v in states:
  tx(v[0],x,866,13,v[1],title)
  x+=width_of(v[0],13,title)+18.
 columns()
 var row:=0
 if d.damage>0:
  var atk:=kind_of(d.attack,ATTACKS)
  figure(0,"atk:"+atk,"攻击",str(roundi(d.damage*state.bonus.damage)),"",["攻击 · "+ATTACKS[atk]])
  row=1
 var arm:=kind_of(d.shield,ARMOURS)
 figure(row,"arm:"+arm,"护甲",ARMOURS[arm]+("  %d"%d.armor if d.armor else ""))
 var facts:=[]
 if d.damage>0:
  facts.append(["射程",measure(snappedf(d.range+state.bonus.range,.1))])
  facts.append(["攻速","%.2fs"%(d.rate*state.bonus.rate)])
 if d.get("multi",1)>1:facts.append(["目标数",str(int(d.multi))])
 if d.has("sight"):facts.append(["视野",str(int(d.sight))])
 if d.pop:facts.append(["人口","+%d"%d.pop])
 if d.income[0]:facts.append(["金币收入","+%d"%d.income[0]])
 if d.income[1]:facts.append(["木材收入","+%d"%d.income[1]])
 if k==Ids.site("saw"):
  facts.append(["采伐半径",str(d.saw[0])])
  facts.append(["可采树木",str(int(b.trees))])
 if k not in Ids.halls:table(facts,719. if row==1 else 686.)
 if b.seats>0:garrison(b)

func garrison(b:Dictionary)->void:
 var members:Array=b.crew
 var help:=["驻军","选中士兵，右键点击这座建筑让他们进驻","驻军受到保护，并从建筑里射击"]
 tx("驻军",1082,656,14,TITLE,title)
 rtx("%d / %d"%[members.size(),b.seats],1260,656,14,INK,numbers)
 var side:=50. if b.seats<=6 else 40.
 var per:=3 if b.seats<=6 else 4
 for j in int(b.seats):
  var box:=Rect2(1082+(j%per)*(side+6),672+floori(float(j)/per)*(side+6),side,side)
  if j<members.size():
   var u:Array=members[j]
   portrait(false,u[0],box)
   bar(Rect2(box.position.x+3,box.end.y-6,side-6,3),u[1]/u[2])
   note("unload%d"%j,box,[rules.units[u[0]].name,"生命  %d / %d    击杀 %d"%[u[1],u[2],u[3]],"点击出城"])
   if box.has_point(pointer):rim(box,LIGHT)
  else:
   sock(box)
   note("block",box,help)
 if not members.is_empty():chip("unload","全部撤出",Rect2(1082,850,84,26))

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
