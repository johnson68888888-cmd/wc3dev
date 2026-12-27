# The preview is generated from the same cell masks that accept the command centre in Rust.
extends "res://skin.gd"
const CHART=Rect2(483,158,583,583)
const FORECAST=["晴朗","降雨","降雪","浓雾"]
const WEATHER_KEYS=["clear","rain","snow","fog"]
const WEATHER_LINES=[
 ["视野清晰，林木容易起火。","尸群按常速行进。"],
 ["尸群移速降至 92%，视野缩小。","降雨减缓林火蔓延。"],
 ["尸群移速降至 85%。","寒夜里未燃烧的僵尸更慢。"],
 ["双方视距降至 60%。","在城外布置照明，守住隘口。"]]
const RELIEF={"flat":"平原","citadel":"中央孤城","ridge":"峡谷山脊","highland":"环谷高地"}
const WATER={"sea":"海岸","none":"内陆","lakes":"湖泊"}
var sheet_open:=false
var sheet_maps:Array
var region:=0
var sky:=0
var fog_enabled:=true
var allowed:=PackedByteArray()
var home:=Vector2.ZERO
var chart:=ImageTexture.new()

func region_select(index:int)->void:
 var d:Dictionary=sheet_maps[index]
 var bytes:PackedByteArray=game.sim.preview(index)
 if bytes.size()!=int(d.n*d.n*4):
  say("地图数据不完整")
  return
 region=index
 allowed=bytes
 sky=WEATHER_KEYS.find(d.map.weather)
 home=Vector2(d.home[0],d.home[1])
 var img:=Image.create_from_data(d.n,d.n,false,Image.FORMAT_RGBA8,bytes)
 chart.set_image(img)
 sheet_open=true

func point_at(x:Vector2)->Vector2:
 var n:float=sheet_maps[region].n
 return ((x-CHART.position)*n/CHART.size).floor()+Vector2.ONE*(.5-n*.5)

func valid_home(x:Vector2)->bool:
 var n:int=sheet_maps[region].n
 var i:=int(x.x+n*.5)+n*int(x.y+n*.5)
 return i>=0 and i<n*n and allowed[4*i+3]==254

func map_act(id:String)->bool:
 if id=="new":
  if not game.sim:
   game.sim=ClassDB.instantiate("BastionSim")
   game.sim.configure(FileAccess.get_file_as_string(root+"rules.json"),PackedFloat32Array(),PackedFloat32Array(),root)
  region_select(region)
 elif not sheet_open:return false
 elif id=="back":sheet_open=false
 elif id=="arena" or id=="found":
  sheet_open=false
  game.open_game(id)
 elif id=="chart":
  var x:=point_at(pointer)
  if valid_home(x):home=x
  else:say("需要平整的 5 × 5 地块，请避开水面、地标与边缘")
 elif id=="recommend":
  var a:Array=sheet_maps[region].home
  home=Vector2(a[0],a[1])
 elif id=="uncover":fog_enabled=not fog_enabled
 elif id.begins_with("plot"):region_select(int(id.substr(4)))
 elif id.begins_with("weather"):sky=int(id.right(1))
 else:return false
 return true

func pin(p:Vector2,tint:Color,chosen:bool)->void:
 var c:=CHART.get_center()+p*CHART.size/float(sheet_maps[region].n)
 if chosen:
  draw_arc(c,12.,0.,TAU,30,BASE,5.,true)
  draw_arc(c,12.,0.,TAU,30,LIGHT,2.,true)
  for u in [Vector2.LEFT,Vector2.RIGHT,Vector2.UP,Vector2.DOWN]:
   draw_line(c+u*9.,c+u*18.,GOLD,1.6)
 var w:=maxf(6.,2.5*CHART.size.x/sheet_maps[region].n)
 draw_rect(Rect2(c-Vector2.ONE*w,Vector2.ONE*w*2),BASE)
 draw_rect(Rect2(c-Vector2.ONE*(w-1),Vector2.ONE*(w-1)*2),tint)
 jewel(c.x,c.y,w*.52,BASE)

func chart_panel()->void:
 draw_texture_rect(photos.splash,Rect2(0,0,1600,900),false)
 draw_rect(Rect2(0,0,1600,900),Color("#07080adc"))
 tx("城址勘选",97,84,48,TITLE,brush)
 tx("点击地图选择指挥中心的位置，建城时会清理附近林木。",476,89,18,INK)
 btn("back","返回主菜单",Rect2(1334,59,166,46))
 frame(Rect2(96,143,329,614))
 for i in sheet_maps.size():
  var d:Dictionary=sheet_maps[i]
  var y:=163+i*60
  var box:=Rect2(113,y,295,53)
  note("plot"+str(i),box)
  if i==region or box.has_point(pointer):draw_rect(box,Color("#423120") if i==region else WELL)
  if i==region:draw_rect(Rect2(113,y,3,53),GOLD)
  tx(d.name,143,y+26,21,LIGHT if i==region else INK,title)
  tx("%d 米"%d.n,325,y+26,16,GOLD if i==region else DIM)
  line(122,y+57,276)
 tx("预设战场    /    自选城址",259,728,16,DIM,body,true)
 frame(CHART.grow(15))
 draw_texture_rect(chart,CHART,false)
 var m:Dictionary=sheet_maps[region]
 note("chart",CHART)
 pin(home,LIGHT,true)
 if CHART.has_point(pointer):
  var aim:=point_at(pointer)
  pin(aim,UP if valid_home(aim) else EMBER,false)
 tx("城址    X  %d     Z  %d"%[floori(home.x),floori(home.y)],480,809,18,GOLD)
 btn("recommend","回到推荐位置",Rect2(874,785,193,47))
 btn("arena","中央练习场",Rect2(97,786,184,45),false,["中央练习场","使用原演练地形开局，不启用战争迷雾。"])
 region_panel(m)

func region_panel(m:Dictionary)->void:
 frame(Rect2(1128,143,372,614))
 tx(m.name,1159,201,30,TITLE,title)
 var desc:Dictionary=m.map
 tx("  /  ".join([RELIEF[desc.relief],WATER[desc.water],"雪原" if desc.biome=="snow" else "温带"]),1160,251,17,DIM)
 line(1158,283,314)
 tx("城防难度",1160,321,18,GOLD,title)
 for i in game.levels.size():btn("level"+str(i),game.levels[i].name,Rect2(1159+i*106,354,99,39),game.level==i)
 tx("天候",1160,434,18,GOLD,title)
 for j in 4:btn("weather"+str(j),FORECAST[j],Rect2(1159+80*j,465,73,39),sky==j)
 for j in 2:tx(WEATHER_LINES[sky][j],1161,539+j*27,16,DIM)
 line(1158,599,315)
 tx("战争迷雾",1160,648,18,GOLD,title)
 btn("uncover","开启" if fog_enabled else "关闭",Rect2(1363,628,106,40),fog_enabled)
 tx("需要派人探索未知区域" if fog_enabled else "开局即可查看全境",1160,704,16,DIM)
 btn("found","在此建城",Rect2(1128,782,372,61),false,[],true)
