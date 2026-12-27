# The preview is generated from the same cell masks that accept the command centre in Rust.
extends "res://world/participants.gd"
const CHART=Rect2(300,196,492,492)
const FORECAST=["晴朗","降雨","降雪","浓雾"]
const WEATHER_KEYS=["clear","rain","snow","fog"]
const WEATHER_LINES=[
 ["视野清晰，林木容易起火。","尸群按常速行进。"],
 ["尸群移速降至 92%，视野缩小。","降雨减缓林火蔓延。"],
 ["尸群移速降至 85%。","寒夜里未燃烧的僵尸更慢。"],
 ["双方视距降至 60%。","在城外布置照明，守住隘口。"]]
const RELIEF={"flat":"平原","citadel":"中央孤城","ridge":"峡谷山脊","highland":"环谷高地"}
const WATER={"sea":"海岸","none":"内陆","lakes":"湖泊"}
var allowed:=PackedByteArray()
var chart:=ImageTexture.new()

func region_select(index:int,reopen:=false)->void:
 var d:Dictionary=sheet_maps[index]
 var bytes:PackedByteArray=game.sim.preview(index)
 if bytes.size()!=int(d.n*d.n*4):
  say("地图数据不完整")
  return
 region=index
 allowed=bytes
 editing=-1
 if not reopen or towns.is_empty():
  sky=WEATHER_KEYS.find(d.map.weather)
  move_table()
 elif not valid_home(home):default_home()
 var img:=Image.create_from_data(d.n,d.n,false,Image.FORMAT_RGBA8,bytes)
 chart.set_image(img)
 sheet_open=true

func point_at(x:Vector2)->Vector2:
 var n:float=sheet_maps[region].n
 return ((x-CHART.position)*n/CHART.size).floor()+Vector2.ONE*(.5-n*.5)

func valid_home(x:Vector2)->bool:
 var n:int=sheet_maps[region].n
 if not x.is_finite() or maxf(absf(x.x),absf(x.y))>=n*.5:return false
 var i:=int(x.x+n*.5)+n*int(x.y+n*.5)
 return i>=0 and i<n*n and allowed[4*i+3]==254

func map_act(id:String)->bool:
 if id=="new":
  if not game.sim and not game.load_catalog():return true
  region_select(region,true)
 elif not sheet_open:return false
 elif roster_act(id):pass
 elif id=="single" or id=="double":
  split_columns=with_horde and id=="double"
  if not split_columns:rival_columns=false
 elif id=="joint" or id=="rivals":rival_columns=split_columns and id=="rivals"
 elif id=="back":sheet_open=false
 elif id=="arena" or id=="found":
  if id=="found":
   if not allowed_to_start():return true
   if participants().size()>1:home=location(towns[local_town()].spot)
   remember_table()
  sheet_open=false
  game.open_game(id)
 elif id=="chart":
  var j:=pin_at()
  if local_town()<0:say("请先指定一名玩家")
  elif j!=-1:deploy_at(selected_town,j)
  elif participants().size()>1:say("请点选带名称的城址")
  elif valid_home(point_at(pointer)):home=point_at(pointer)
  else:say("需要平整的 5 × 5 地块，请避开水面、地标与边缘")
 elif id=="recommend":
  if participants().size()<=1:default_home()
  else:
   for j in towns.size():towns[j].spot=j
 elif id=="uncover":fog_enabled=not fog_enabled
 elif id.begins_with("plot"):region_select(int(id.substr(4)))
 elif id.begins_with("weather"):sky=int(id.right(1))
 else:return false
 return true

func on_chart(p:Vector2)->Vector2:
 return CHART.get_center()+p*CHART.size/float(sheet_maps[region].n)

func pin_at()->int:
 for i in points().size():
  var c:=on_chart(location(i))
  if c.distance_to(pointer)<17. or (participants().size()>1 and Rect2(c.x-23,c.y+12,46,25).has_point(pointer)):return i
 return -1

func pin(p:Vector2,tint:Color,chosen:bool)->void:
 var c:=on_chart(p)
 if chosen:
  draw_arc(c,13.,0.,TAU,30,BASE,5.,true)
  draw_arc(c,13.,0.,TAU,30,LIGHT,2.,true)
  for u in [Vector2.LEFT,Vector2.RIGHT,Vector2.UP,Vector2.DOWN]:
   draw_line(c+u*9.,c+u*17.,GOLD,1.6)
 var w:=maxf(7.,2.5*CHART.size.x/sheet_maps[region].n)
 draw_rect(Rect2(c-Vector2.ONE*w,Vector2.ONE*w*2),BASE)
 draw_rect(Rect2(c-Vector2.ONE*(w-1),Vector2.ONE*(w-1)*2),tint)
 jewel(c.x,c.y,w*.52,BASE)

func deployment_marks()->void:
 var multi:=participants().size()>1
 var pointed:=pin_at() if CHART.has_point(pointer) else -1
 for i in points().size():
  var p:=location(i)
  var spot:=on_chart(p)
  if multi:
   var who:=towns.find_custom(func(t):return t.kind!=0 and t.spot==i)
   var color:Color=FLAGS[towns[who].flag] if who!=-1 else DIM
   pin(p,color,selected_town==who or pointed==i)
   draw_rect(Rect2(spot.x-24,spot.y+15,48,22),Color("#0e0b09ef"))
   tx(PLACES[i],spot.x,spot.y+26,15,LIGHT if pointed==i else INK if who>=0 else DIM,body,true)
  else:
   draw_circle(spot,7,BASE)
   jewel(spot.x,spot.y,6.,GOLD)
 if multi:return
 pin(home,LIGHT,true)
 if pointed>=0:pin(location(pointed),UP,true)
 elif CHART.has_point(pointer):
  var aim:=point_at(pointer)
  pin(aim,UP if valid_home(aim) else EMBER,false)

func map_list()->void:
 frame(Rect2(42,182,226,550))
 for i in sheet_maps.size():
  var d:Dictionary=sheet_maps[i]
  var y:=199+i*52
  var box:=Rect2(54,y,202,46)
  note("plot"+str(i),box)
  if i==region or box.has_point(pointer):draw_rect(box,Color("#423120") if i==region else WELL)
  if i==region:draw_rect(Rect2(54,y,3,46),GOLD)
  tx(d.name,70,y+23,19,LIGHT if i==region else INK,title)
  tx("%d 米"%d.n,185,y+23,15,GOLD if i==region else DIM)
  line(63,y+49,184)
 btn("arena","中央练习场",Rect2(59,677,192,39),false,["中央练习场","单人演练，使用原练习地形并关闭迷雾。"])

func chart_panel()->void:
 draw_texture_rect(photos.splash,Rect2(0,0,1600,900),false)
 draw_rect(Rect2(0,0,1600,900),Color("#07080adb"))
 tx("战前部署",47,51,45,TITLE,brush)
 tx("选择战场与城主",263,56,20,GOLD,title)
 btn("back","返回主菜单",Rect2(1389,30,166,44))
 if with_horde:
  tx("来袭尸潮",504,52,19,GOLD,title)
  btn("single","一股",Rect2(600,30,91,44),not split_columns,["一股尸潮","按战场地形选择来袭方向。"])
  btn("double","两股",Rect2(699,30,91,44),split_columns,["两股尸潮","南北两路各占一半，错开十五秒来袭。"])
  if split_columns:
   tx("双方关系",854,52,19,GOLD,title)
   btn("joint","同队",Rect2(951,30,90,44),not rival_columns)
   btn("rivals","互相敌对",Rect2(1049,30,124,44),rival_columns,["互相敌对","两股尸潮相遇时也会互相攻击。"])
 format_row()
 map_list()
 frame(Rect2(286,182,520,550))
 draw_texture_rect(chart,CHART,false)
 note("chart",CHART)
 deployment_marks()
 var desc:Dictionary=sheet_maps[region].map
 tx("  ·  ".join([RELIEF[desc.relief],WATER[desc.water],"雪原" if desc.biome=="snow" else "温带"]),302,709,15,DIM)
 btn("recommend","推荐城址" if participants().size()==1 else "重置城址",Rect2(669,693,123,28))
 table_rows()
 region_panel()
 popup_values()

func region_panel()->void:
 frame(Rect2(42,751,1229,114))
 tx("城防难度",63,779,18,LIGHT,title)
 tx("天候",422,779,18,LIGHT,title)
 for i in game.levels.size():btn("level"+str(i),game.levels[i].name,Rect2(63+i*83,803,76,41),game.level==i)
 for j in 4:btn("weather"+str(j),FORECAST[j],Rect2(422+78*j,803,71,41),sky==j,weather_help(j))
 tx("战争迷雾",761,779,18,LIGHT,title)
 btn("uncover","开启" if fog_enabled else "关闭",Rect2(761,803,109,41),fog_enabled,["战争迷雾","需要派人探索未知区域" if fog_enabled else "开局即可查看全境"])
 line(899,770,0,74)
 tx("胜利条件",925,779,18,LIGHT,title)
 var goal:="守住指挥中心，消灭最后一波来敌"
 if active_format()>=2:goal="摧毁所有对手的指挥中心"
 elif participants().size()>1:goal="守住至少一座城，击退全部尸潮"
 tx(goal,925,821,17,INK)
 var ok:=allowed_to_start()
 btn("found","开始战役" if ok else "请调整部署",Rect2(1291,751,265,114),false,[],true,ok)

func weather_help(j:int)->Array:
 return [FORECAST[j]]+WEATHER_LINES[j]
