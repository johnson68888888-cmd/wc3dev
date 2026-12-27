# The preview is generated from the same cell masks that accept the command centre in Rust.
extends "res://world/participants.gd"
const CHART=Rect2(389,260,474,474)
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
var thumbs:={}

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
 thumbs[index]=ImageTexture.create_from_image(img)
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
  game.choosing=false
  game.apocalypse=false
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
  pointer-=page_shift()
  var j:=pin_at()
  if local_town()<0:say("请先指定一名玩家")
  elif j!=-1:deploy_at(selected_town,j)
  elif participants().size()>1:say("请点选带名称的城址")
  elif valid_home(point_at(pointer)):home=point_at(pointer)
  else:say("需要平整的 5 × 5 地块，请避开水面、地标与边缘")
  pointer+=page_shift()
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
   draw_rect(Rect2(spot.x-22,spot.y+16,44,20),Color("#0e0b09d8"))
   tx(PLACES[i],spot.x,spot.y+26,13,LIGHT if pointed==i else INK if who>=0 else DIM,body,true)
  else:
   draw_circle(spot,7,BASE)
   jewel(spot.x,spot.y,6.,GOLD)
 if multi:return
 pin(home,LIGHT,true)
 if pointed>=0:pin(location(pointed),UP,true)
 elif CHART.has_point(pointer):
  var aim:=point_at(pointer)
  pin(aim,UP if valid_home(aim) else EMBER,false)

# One missing picture per frame, so the page opens at once.
func map_list()->void:
 var n:=sheet_maps.size()+1
 var step:=1138./n
 var pending:=true
 for i in n:
  var box:=Rect2(389+step*i,102,step-7.,98)
  var practice:=i==n-1
  var on:=i==region and not practice
  note("arena" if practice else "plot"+str(i),box,["中央练习场","单人演练，使用原练习地形并关闭迷雾。"] if practice else [])
  var hot:=box.has_point(pointer)
  if practice:
   plate(box,hot)
   icon("hammer" if glyphs.has("hammer") else "build",Rect2(box.get_center()-Vector2(19,34),Vector2(38,38)),true,GOLD)
  else:
   if not thumbs.has(i) and pending:
    pending=false
    var d:Dictionary=sheet_maps[i]
    var bytes:PackedByteArray=game.sim.preview(i)
    if bytes.size()==int(d.n*d.n*4):
     var img:=Image.create_from_data(d.n,d.n,false,Image.FORMAT_RGBA8,bytes)
     img.generate_mipmaps()
     thumbs[i]=ImageTexture.create_from_image(img)
    queue_redraw.call_deferred()
   draw_rect(box,WELL)
   if thumbs.has(i):
    var side:float=thumbs[i].get_width()
    var h:=side*box.size.y/box.size.x
    draw_texture_rect_region(thumbs[i],box,Rect2(0,(side-h)*.5,side,h),Color(1,1,1) if on or hot else Color(.68,.68,.68))
   grad(Rect2(box.position+Vector2(0,48),Vector2(box.size.x,50)),Color(0,0,0,0),Color(0,0,0,.88))
  rim(box,LIGHT if on or hot else Color(GOLD,.34),2. if on else 1.)
  tx("中央练习场" if practice else sheet_maps[i].name,box.get_center().x,182,14,LIGHT if on or hot else INK,title,true)

func chart_panel()->void:
 seat(0,0)
 backdrop()
 page()
 column("new")
 frame(Rect2(359,34,1198,832))
 sheet_title("战役出征","地图、城主与难度")
 format_row()
 map_list()
 var desc:Dictionary=sheet_maps[region].map
 section(389,228,474,sheet_maps[region].name,"%d × %d 米"%[sheet_maps[region].n,sheet_maps[region].n])
 draw_texture_rect(chart,CHART,false)
 draw_texture_rect(vignette,CHART,false,Color(1,1,1,.55))
 rim(CHART.grow(1.),Color.BLACK)
 rim(CHART,Color(GOLD,.5))
 note("chart",CHART)
 deployment_marks()
 tx("  ·  ".join([RELIEF[desc.relief],WATER[desc.water],"雪原" if desc.biome=="snow" else "温带"]),389,755,12,DIM)
 btn("recommend","推荐城址" if participants().size()==1 else "重置城址",Rect2(773,742,90,27))
 table_rows()
 region_panel()
 popup_values()

func option_label(y:float,s:String)->void:
 tx(s,891,y+15,13,DIM)

func region_panel()->void:
 option_label(594,"难度")
 var n:int=game.levels.size()
 for i in n:btn("level"+str(i),game.levels[i].name,Rect2(955+i*572./n,594,572./n-6,30),game.level==i)
 option_label(630,"天气")
 for j in 4:btn("weather"+str(j),FORECAST[j],Rect2(955+143*j,630,137,30),sky==j,weather_help(j))
 option_label(666,"战争迷雾")
 btn("uncover","开启" if fog_enabled else "关闭",Rect2(955,666,280,30),fog_enabled,["战争迷雾","需要派人探索未知区域" if fog_enabled else "开局即可查看全境"])
 if with_horde:
  option_label(702,"尸潮")
  btn("single","一股",Rect2(955,702,137,30),not split_columns,["一股尸潮","按战场地形选择来袭方向。"])
  btn("double","两股",Rect2(1098,702,137,30),split_columns,["两股尸潮","南北两路各占一半，错开十五秒来袭。"])
  if split_columns:
   btn("joint","两股同队",Rect2(1241,702,137,30),not rival_columns)
   btn("rivals","互相敌对",Rect2(1384,702,137,30),rival_columns,["互相敌对","两股尸潮相遇时也会互相攻击。"])
 rule(360,778,1196)
 var goal:="守住指挥中心，消灭最后一波来敌"
 if active_format()>=2:goal="摧毁所有对手的指挥中心"
 elif participants().size()>1:goal="守住至少一座城，击退全部尸潮"
 var facts:=[["地图",sheet_maps[region].name],["难度",game.levels[game.level].name],["天气",FORECAST[sky]],["胜利条件",goal]]
 var x:=389.
 for i in facts.size():
  if i:rule(x-18,794,0,54)
  tx(facts[i][0],x,804,12,DIM)
  tx(facts[i][1],x,830,16,INK,title)
  x+=maxf(56.,width_of(facts[i][1],16,title))+38.
 var hint:="点选城主，再点地图上的城址即可调换位置" if participants().size()>1 else "点击地图上的平地可自选城址"
 rtx(hint,1527,755,12,FAINT)
 var ok:=allowed_to_start()
 btn("found","开始战役" if ok else "请调整部署",Rect2(1290,792,235,58),false,[],true,ok)

func weather_help(j:int)->Array:
 return [FORECAST[j]]+WEATHER_LINES[j]
