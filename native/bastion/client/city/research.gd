# One simulation query provides both a forecast and the exact availability reason for each project.
extends "res://city/projects.gd"

func tree_node(n:Dictionary,x:float,y:float)->void:
 var c:=Vector2(px(x),py(y))
 var r:=py(27.)
 var box:=Rect2(c-Vector2(r,r),Vector2(r,r)*2.)
 var look:=node_look(n)
 var area:=Rect2(c.x-r-9,box.position.y,r*2.+18,r*2.+py(30.))
 var hot:=area.has_point(pointer)
 var on:bool=study_id==n.id
 if on or hot:
  for i in 4:draw_rect(box.grow(3.+i*2.5),Color(GOLD,.1))
  draw_rect(box.grow(3.),GOLD)
  draw_rect(box.grow(2.),WELL)
 draw_rect(box,Color.BLACK)
 var tint:=Color.WHITE
 if look in ["locked","lost"]:tint=Color(.36,.36,.36)
 elif look=="poor":tint=Color(.62,.6,.56)
 tile(n.art[0],int(n.art[1]),int(n.art[2]),int(n.art[3]),box.grow(-1.),tint)
 rim(box,LIGHT if on or hot else GOLD)
 var corner:=box.end
 match look:
  "working":
   var left:float=1.-(state.step-n.job.begin)/(n.job.end-n.job.begin)
   draw_rect(Rect2(box.position+Vector2(1,1),Vector2(box.size.x-2,(box.size.y-2)*left)),Color(0,0,0,.75))
   draw_rect(Rect2(box.position.x+1,box.position.y+(box.size.y-2)*left,box.size.x-2,2),GOLD)
  "done":
   draw_rect(Rect2(corner-Vector2(17,17),Vector2(17,17)),WELL)
   draw_polyline(PackedVector2Array([corner+Vector2(-14,-8),corner+Vector2(-10,-4),corner+Vector2(-3,-13)]),LIGHT,2.,
    true)
  "locked":
   var lock:=Rect2(corner-Vector2(14.5,13),Vector2(14,12.5))
   draw_rect(lock,WELL)
   rim(lock,BONE_DIM)
   draw_arc(Vector2(lock.get_center().x,lock.position.y),4.8,PI,TAU,14,BONE_DIM,1.1,true)
 tx(n.name,c.x,py(y+42.),15,LIGHT if on or hot else (BONE_DIM if look in ["locked","poor","lost"] else INK),body,true)
 rich("study:"+n.id,area,node_tip.bind(n))

func node_tip(n:Dictionary)->Dictionary:
 var lines:=[[n.effect,Color.WHITE]]
 var s:=node_state(n)
 if s!="":lines.append([s,BONE_DIM])
 var d:={"title":n.name,"lines":lines}
 if not n.cost.is_empty():d.cost=[["gold",int(n.cost[0]),state.gold>=n.cost[0]],["wood",int(n.cost[1]),
  state.wood>=n.cost[1]]]
 return d

func source_mark(place:int,x:float,y:float,r:=27.)->void:
 var half:=py(r)
 var box:=Rect2(px(x)-half,py(y)-half,half*2.,half*2.)
 var a:=place_art(place)
 draw_rect(box,Color.BLACK)
 tile(a[0],int(a[1]),int(a[2]),int(a[3]),box.grow(-1.),Color.WHITE)
 rim(box,GOLD)
 tx(rules.buildings[place].name,px(x),py(y+r+15.5),14,LIGHT,title,true)
 rich("block",box.grow_individual(8,0,8,24),func():return {"title":rules.buildings[place].name, \
  "lines":[tr("这一行的科技在这座建筑里研发，需要它已建成")]})

func thread(x:float,y:float,to:float)->void:
 draw_rect(Rect2(px(x),py(y),px(to-x),1),TRIM_DIM)

func track_row(list:Array,y:float,from:float)->void:
 thread(from,y+12.5,1050.)
 var fork:=Rect2(px(631),py(y-35.),px(329),py(95.5))
 draw_rect(fork,WELL)
 rim(fork,TRIM_DIM)
 tx(tr("或"),px(796),py(y+13.),15,BONE_DIM,body,true)
 for i in 5:tree_node(list[i],[329.,516.,710.5,881.,1076.][i],y)

func tree_rows(city:bool)->Array:
 if not city:
  var out:=[track_nodes(0),track_nodes(1),range(3,8).map(doctrine_node)]
  for t in 2:out.append(range(1,rules.stores.legion.costs.size()+1).map(func(s):return legion_node(t,s)))
  return out
 return [track_nodes(2),[doctrine_node(8),doctrine_node(9),project_node(12,1),doctrine_node(10),doctrine_node(11),
  project_node(12,2)],
  [project_node(13,1)],[project_node(17,1)],[project_node(14,1),project_node(14,2)],[project_node(18,1)],
  [project_node(15,1),project_node(15,2)],[project_node(16,1),project_node(16,2)]]

func forge_box()->void:
 var box:=Rect2(px(48),py(494),px(188),py(86.5))
 draw_rect(box,WELL)
 var o:=legion()
 var d:Dictionary=rules.stores.legion
 tx(tr("军团锻造"),px(142),py(510),20,LIGHT,title,true)
 tx(tr("锻造值　{0}").format([int(o.points)]),px(142),py(539.5),15,INK,body,true)
 var due:=0
 for t in 2:
  for i in range(int(o.track[t]),d.costs.size()):due+=int(d.costs[i])
 var can:bool=has_barracks() and state.items.mats[0]>=d.batch.scrap and o.points<due
 var b:=Rect2(px(142)-47,py(554),94,py(26))
 page_btn("smelt",tr("熔炼 {0} → 1").format([int(d.batch.scrap)]),b,can,14)
 rich("smelt" if can else "block",b,func():return {"title":tr("熔炼"),"lines":[tr("铁料 {0}，每 {1} 份换 1 点锻造值").format([
  int(state.items.mats[0]),int(\
  d.batch.scrap)])]})

func page_btn(id:String,s:String,box:Rect2,live:=true,n:=17)->void:
 note(id if live else "block",box)
 draw_rect(box,WELL)
 rim(box,(LIGHT if box.has_point(pointer) else GOLD) if live else TRIM_DIM)
 caption(s,box,n,LIGHT if live else BONE_DIM,body)

func coins(x:float,y:float,gold:float,wood:float,check:bool)->float:
 for row in [["gold",gold,state.gold,tr("金币")],["wood",wood,state.wood,tr("木材")]]:
  icon(row[0],Rect2(x,y-10,20,20))
  var s:=str(int(row[1]))
  tx(s,x+26,y,16,EMBER if check and row[2]<row[1] else INK)
  var w:=26.+width_of(s,16)
  rich("block",Rect2(x,y-12,w,24),func():return {"title":row[3],"lines":[tr("现有 {0}").format([int(row[2])])]})
  x+=w+px(24.)
 return x-px(24.)

func study_detail(n:Dictionary)->void:
 var box:=Rect2(px(1191),py(96),px(360),py(703))
 well(box)
 var x:=px(1213)
 var w:=px(316)
 var pic:=Rect2(x,py(118),py(81),py(81))
 draw_rect(pic,Color.BLACK)
 tile(n.art[0],int(n.art[1]),int(n.art[2]),int(n.art[3]),pic.grow(-1.),Color.WHITE)
 rim(pic,GOLD)
 tx(n.name,pic.end.x+px(19),py(146),22,LIGHT,title)
 tx(rules.buildings[n.source].name,pic.end.x+px(19),py(178),14,BONE_DIM)
 draw_rect(Rect2(x,py(217),w,1),TRIM_DIM)
 var y:=py(250)
 for part in [n.effect] if Words.english else n.effect.replace("。","，").split("，",false):
  for s in fold(part,w,16):
   tx(s,x,y,16,INK)
   y+=25.5
  y+=4.
 var busy:bool=not n.job.is_empty()
 var low:=py(776)
 if busy:
  tx(tr("{0} · 取消返还全部资源").format([node_state(n)]),x+w*.5,low-8,13,BONE_DIM,body,true)
  low-=py(32)
 var button:=Rect2(x,low-py(45),w,py(45))
 if not n.done and not n.lost and not n.cost.is_empty():
  var end_x:=coins(x,button.position.y-py(29),n.cost[0],n.cost[1],not busy)
  tx(tr("{0} 秒").format([int((ceili((n.job.end-state.step)/20.) if busy else n.seconds))]),end_x+px(16),
   button.position.y-py(27),16,INK)
 if busy:gauge(Rect2(x,button.position.y-py(62),w,9),(state.step-n.job.begin)/(n.job.end-n.job.begin),
  [WARM,WARM.darkened(.5)])
 var shut:bool=not busy and (n.done or n.lost or n.need!="")
 study_go=n
 page_btn("abandon" if busy else "study_go",tr("取消研发") if busy else (node_state(n) if shut else (tr("锻造") if n.topic<0
  else tr("研发"))),button,not shut)

func study_action(id:String)->bool:
 if id.begins_with("study:"):
  study_id=id.substr(6)
  if not study_id.begins_with("L"):
   topic=int(study_id.get_slice("_",0))
   study_topic=topic
 elif id in ["army-tab","city-tab"]:
  study_city=id=="city-tab"
  topic=2 if study_city else 0
  study_topic=topic
  study_id="%d_1"%topic
 elif id=="smelt":game.controls.submit("smelt")
 elif id=="study_go":
  if study_go.topic<0:game.controls.submit("boost",{"track":int(study_go.id[1])})
  else:
   var cmd:={"op":"study","key":study_go.topic}
   if study_go.id.count("_")==2:cmd.pick=int(study_go.id.right(1))
   game.order(cmd)
  queried=-1
 else:return false
 return true

func school_panel()->void:
 if not academy:return
 if queried<0 or state.step>=queried+4:
  school=JSON.parse_string(game.sim.academy())
  queried=int(state.step)
 if topic!=study_topic:
  # Sent here by a building or a shortcut: open its page on the next step.
  study_topic=topic
  study_city=topic==2 or topic>7
  study_id="%d_%d"%[topic,mini(int(state.tech.levels[topic])+1,1 if topic in range(3,12) else maxi(1,
   rules.studies.subjects[topic].fees.size()))]
  if topic<3 and int(state.tech.levels[topic])>=3:study_id="%d_+"%topic
  elif topic<3 and int(state.tech.levels[topic])==2:study_id="%d_3_0"%topic
 school_header()
 var rows:=tree_rows(study_city)
 if not study_city:
  draw_rect(Rect2(px(142),py(212),1,py(228)),TRIM_DIM)
  track_row(rows[0],152.,178.)
  track_row(rows[1],291.,142.)
  thread(142.,426.,1050.)
  for i in 5:tree_node(rows[2][i],[329.,516.,703.,889.5,1076.][i],414.)
  thread(48.,479.,1169.)
  thread(236.,538.,677.)
  thread(142.,652.,677.)
  for t in 2:
   for i in rows[3+t].size():tree_node(rows[3+t][i],329.+187.*i,525.+115.*t)
  source_mark(Ids.site("barracks"),142.,152.,35.)
  forge_box()
 else:
  draw_rect(Rect2(px(142),py(208),1,py(84)),TRIM_DIM)
  track_row(rows[0],148.,178.)
  thread(142.,291.5,1065.)
  for i in 6:tree_node(rows[1][i],313.5+155.6*i,279.)
  source_mark(Ids.site("cc"),142.,148.,35.)
  thread(48.,357.,601.)
  thread(617.,357.,1169.)
  for i in 6:
   var list:Array=rows[2+i]
   var x:=141.+568.*(i%2)
   var y:=391.+92.*floori(i/2.)
   thread(x+27.,y+12.,x+184.3*list.size()-27.)
   for j in list.size():tree_node(list[j],x+184.3*(j+1),y)
   source_mark(list[0].source,x,y)
 var chosen:Dictionary=rows[0][0]
 for row in rows:
  for n in row:
   if n.id==study_id:chosen=n
 study_detail(chosen)

func school_header()->void:
 seat(0,0)
 var cover:=Rect2(0,0,wide,tall)
 draw_rect(cover,Color(0,0,0,.77))
 note("block",cover)
 var box:=Rect2(wide*.016,tall*.026,wide*.968,tall*.948)
 frame(box)
 tx(tr("科技"),px(49),py(59),29,LIGHT,title)
 for row in [["army-tab",tr("军队"),127.,not study_city],["city-tab",tr("城池"),216.,study_city]]:
  var tab_box:=Rect2(px(row[2]),py(41),px(68),py(32))
  note(row[0],tab_box)
  if row[3] or tab_box.has_point(pointer):
   draw_rect(tab_box,WELL)
   rim(tab_box,GOLD)
  tx(row[1],tab_box.get_center().x,tab_box.get_center().y,16,LIGHT if row[3] or tab_box.has_point(pointer) else INK,
   body,true)
 coins(px(1304),py(58),state.gold,state.wood,false)
 var close:=Rect2(px(1458),py(41),px(93),py(32))
 page_btn("academy","",close)
 tx(tr("收起"),close.position.x+px(10 if Words.english else 19),close.get_center().y,16,LIGHT)
 cap("Esc",close.position.x+px(19)+(39 if Words.english else 37),close.get_center().y-5,8)
 draw_rect(Rect2(px(49),py(84),px(1502),1),TRIM_DIM)
