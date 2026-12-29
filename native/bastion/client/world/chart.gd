# Map selection, founding sites and the deployment chart.
extends "res://world/options.gd"

const CHART=Rect2(388.3,257.5,475,475)
# 900p, 1080p, 1440p and the original cap. Resizing must not rebuild a texture for every pixel.
const CHART_SIDES=[475,570,760,900]
# Cards in the order of the web's strip, then the three plain lands. -1 is the player's own, -2 the drill ground.
const CARDS=[1,4,3,0,2,5,-1,6,7,8,-2]
const BASE_INK=Color("#a6e6ff")
const ALLY_INK=Color("#aff099")
@onready var LEGEND:=[[tr("出生点"),Color("#e8a85a")],[tr("森林"),Color8(28,76,52),Color8(47,83,79)],[tr("空地"),
 Color8(132,111,78),
 Color8(149,162,177)],
 [tr("水域"),Color8(38,108,151)],[tr("高地"),Color8(172,163,145),Color8(95,98,120)],[tr("道路"),Color8(215,169,102)]]
var allowed:=PackedByteArray()
var chart:=ImageTexture.new()
var thumbs:={}
var boards:={}
# What the loading page is about.
var loading_as:="found"
var opened_at:=0

# Prepare the initial board alongside the launcher's image reads, before input or the first draw.
func prepare_lobby(verify:=false)->void:
 super(verify)
 if verify or front<0 or wanted_text()!="":return
 var pixels:=get_window().size
 if not game.qa and Prefs.of("full"):pixels=DisplayServer.screen_get_size(get_window().current_screen)
 board(front,CHART_SIDES[-1] if get_window().borderless else chart_pixels(pixels))

# Shows one drawn map, or the finished land of the player's own at index 9.
func show_region(index:int,reopen:=false)->void:
 var d:Dictionary=sheet_maps[index]
 var own:=index==CUSTOM
 var bytes:PackedByteArray=game.sim.sketch_cells() if own else game.sim.preview(index)
 if bytes.size()!=int(d.n*d.n*4):
  say(tr("地图数据不完整"))
  return
 var moved:=region!=index or own
 region=index
 allowed=bytes
 editing=-1
 paint_chart(own)
 if towns.is_empty() or moved or not reopen:move_table()
 elif not valid_home(home):default_home()
 sheet_open=true

# Match the chart to the window. The full board already has mipmaps for the map strip.
func chart_pixels(pixels:Vector2i=get_window().size)->int:
 var target:=CHART.size.x*minf(pixels.x/1600.,pixels.y/900.)
 for side in CHART_SIDES:
  if side>=target:return side
 return CHART_SIDES[-1]

func paint_chart(own:bool)->void:
 var side:=chart_pixels()
 if own:
  chart=picture_of(game.sim.sketch_chart(side),side)
  return
 chart=board(region,side)
 thumbs[region]=chart

func board(index:int,side:int)->ImageTexture:
 if not boards.has(index) or boards[index].get_width()<side:
  boards[index]=picture_of(game.sim.map_chart(index,side),side)
 return boards[index]

func picture_of(bytes:PackedByteArray,n:int)->ImageTexture:
 if bytes.size()!=n*n*4:return ImageTexture.new()
 var img:=Image.create_from_data(n,n,false,Image.FORMAT_RGBA8,bytes)
 img.generate_mipmaps()
 return ImageTexture.create_from_image(img)

func region_select(i:int)->void:
 # Ignore any unfinished sketch once a different map has been picked.
 asked=""
 front=i
 front_size=int(sheet_maps[i].n)
 front_trees=sheet_maps[i].map.trees
 sky=WEATHER_KEYS.find(sheet_maps[i].map.weather)
 fog_enabled=true
 show_region(i)

# Lays out what the options ask for. The page stays usable while a thread works on it.
func land_changed()->void:
 var text:=wanted_text()
 if text=="":
  asked=""
  if region!=front:show_region(front)
 elif text==laid:
  asked=""
  if region!=CUSTOM:show_region(CUSTOM)
 elif text!=asked and text!=spoiled:
  asked=text
  if not game.sim.sketch(text):
   spoiled=text
   asked=""
   say(tr("地图选项无效"))

func settled()->bool:
 var text:=wanted_text()
 return region==front if text=="" else region==CUSTOM and text==laid

func watch_sketch()->void:
 if asked=="":return
 var line_text:String=game.sim.sketched()
 if line_text=="":
  again()
  return
 var made:Dictionary=JSON.parse_string(line_text)
 var text:=asked
 asked=""
 if made.has("error"):
  spoiled=text
  say(made.error)
  return
 laid=text
 land_row=made.row
 if front>=0:land_row.name=sheet_maps[front].name
 if sheet_maps.size()>CUSTOM:sheet_maps[CUSTOM]=land_row
 else:sheet_maps.append(land_row)
 show_region(CUSTOM)

func point_at(x:Vector2)->Vector2:
 var n:float=sheet_maps[region].n
 return ((x-CHART.position)*n/CHART.size).floor()+Vector2.ONE*(.5-n*.5)

func valid_home(x:Vector2)->bool:
 var n:int=sheet_maps[region].n
 if not x.is_finite() or maxf(absf(x.x),absf(x.y))>=n*.5:return false
 var i:=int(x.x+n*.5)+n*int(x.y+n*.5)
 return i>=0 and i<n*n and allowed[4*i+3]==254

func fixed_home()->bool:
 return front<0 and own_land.spawn!="pick"

func lay_chart()->void:
 if not allowed.is_empty() and settled():return
 if allowed.is_empty() and wanted_text()!="":show_region(maxi(front,0),true)
 if wanted_text()=="":show_region(front,true)
 else:land_changed()

func chart_click()->void:
 if not settled():return
 pointer-=page_shift()
 var j:=pin_at()
 if local_town()<0:say(tr("请先指定一名玩家"))
 elif participants().size()==1 and fixed_home():say(tr("出生点由种子决定，把“出生”改为开局自选就能自己挑"))
 elif j!=-1:deploy_at(selected_town,j)
 elif participants().size()>1:say(tr("请点选带名称的城址"))
 elif valid_home(point_at(pointer)):home=point_at(pointer)
 else:say(tr("需要平整的 5 × 5 地块，请避开水面、地标与边缘"))
 pointer+=page_shift()

func on_chart(p:Vector2)->Vector2:
 return CHART.get_center()+p*CHART.size/float(sheet_maps[region].n)

func pin_at()->int:
 if participants().size()==1 and fixed_home():return -1
 for i in points().size():
  var c:=on_chart(location(i))
  if c.distance_to(pointer)<17. or Rect2(c.x-20,c.y+15,40,17).has_point(pointer):return i
 return -1

# A round marker with the keep in it and its place name under it.
func base_pin(p:Vector2,ink:Color,on:bool,label:="",faint:=false)->void:
 var r:=15.
 draw_circle(p+Vector2(0,1),r+2.,Color(0,0,0,.7),true,-1.,true)
 draw_circle(p,r,WELL,true,-1.,true)
 roundel("site:cc",p,r-.8)
 if faint:draw_circle(p,r,Color(0,0,0,.42),true,-1.,true)
 draw_arc(p,r,0.,TAU,40,Color(ink,.6) if faint else ink,1.7,true)
 if on:draw_arc(p,r+3.6,0.,TAU,40,ink,1.7,true)
 if label=="":return
 var w:=width_of(label,11)+6.
 draw_rect(Rect2(p.x-w*.5,p.y+r+3,w,15),WELL)
 tx(label,p.x,p.y+r+10.5,11,DIM if faint else ink,body,true)

func home_mark(p:Vector2,ink:Color)->void:
 var c:=on_chart(p)
 var r:=maxf(8.,3.*CHART.size.x/sheet_maps[region].n)
 draw_rect(Rect2(c-Vector2.ONE*(r+2.6),Vector2.ONE*(r+2.6)*2.),Color(0,0,0,.85))
 draw_rect(Rect2(c-Vector2.ONE*r,Vector2.ONE*r*2.),ink)

func deployment_marks()->void:
 var multi:=participants().size()>1
 var pointed:=pin_at() if CHART.has_point(pointer) else -1
 if not multi and fixed_home():
  home_mark(home,WARM)
  return
 var free:=true
 for i in points().size():
  var spot:=on_chart(location(i))
  var label:="%s %s"%["ABCDEFGH"[i],PLACES[i]]
  if multi:
   var who:=towns.find_custom(func(t):return t.kind!=0 and t.spot==i)
   base_pin(spot,FLAGS[towns[who].flag] if who>=0 else BASE_INK,selected_town==who and who>=0 or pointed==i,label,who<0)
  else:
   var on:=home==location(i)
   if on:free=false
   base_pin(spot,BASE_INK,on or pointed==i,label)
 if multi:return
 if free:home_mark(home,WARM)
 if pointed<0 and CHART.has_point(pointer):
  var aim:=point_at(pointer)
  home_mark(aim,Color(UP if valid_home(aim) else EMBER,.8))

func card_picture(i:int)->ImageTexture:
 if not thumbs.has(i):thumbs[i]=picture_of(game.sim.map_chart(i,240),240)
 return thumbs[i]

func weather_wash()->void:
 var c:=CHART
 if sky==1:
  draw_rect(c,Color("#19345455"))
  for i in range(-19,48):
   var x:=c.position.x+i*14.
   var a:=Vector2(x,c.position.y)
   var b:=a+Vector2(192.,475.)
   # Cut the slanted lines at the frame.
   var t0:=maxf(0.,(c.position.x-a.x)/192.)
   var t1:=minf(1.,(c.end.x-a.x)/192.)
   if t0<t1:draw_line(a.lerp(b,t0),a.lerp(b,t1),Color("#7cb6e82b"),1.)
 elif sky==2:
  draw_rect(c,Color("#e6f6ff2b"))
  for z in 21:
   for x in 27:draw_circle(c.position+Vector2(8.7+x*17.5,11.+z*22.5),1.,Color(1,1,1,.55))
 elif sky==3:
  var q:=c.end
  draw_polygon(PackedVector2Array([c.position,Vector2(q.x,c.position.y),q,Vector2(c.position.x,q.y)]),
   PackedColorArray([Color("#cddfe933"),Color("#c1d7e696"),Color("#cddfe933"),Color("#d8e7f180")]))
 if fog_enabled:
  for i in 4:
   var w:=60.-i*13.
   var ink:=Color(0,0,0,.17)
   var none:=Color(0,0,0,0)
   grad(Rect2(c.position,Vector2(c.size.x,w)),ink,none)
   grad(Rect2(c.position.x,c.end.y-w,c.size.x,w),none,ink)
   across(Rect2(c.position,Vector2(w,c.size.y)),ink,none)
   across(Rect2(c.end.x-w,c.position.y,w,c.size.y),none,ink)

func compass(p:Vector2)->void:
 tx("N",p.x,p.y,11,INK,title,true)
 draw_colored_polygon(PackedVector2Array([p+Vector2(0,8),p+Vector2(6,23),p+Vector2(0,20)]),INK)
 draw_colored_polygon(PackedVector2Array([p+Vector2(0,8),p+Vector2(0,20),p+Vector2(-6,23)]),INK)

func chart_board()->void:
 var ready_now:=settled()
 if ready_now and chart.get_width()<chart_pixels():paint_chart(region==CUSTOM)
 var n:int=front_size if front>=0 else int(own_land.n)
 var remark:String=STORY[sheet_maps[front].id][0] if front>=0 else RELIEF_WORDS[RELIEF_KEYS.find(own_land.relief)]
 head(388.3,475,front_name(),remark,tr("{0} × {1} 米").format([int(n),int(n)]))
 var fixed:=fixed_home()
 draw_texture_rect(chart,CHART,false,Color.WHITE if ready_now else Color(.45,.45,.45))
 if ready_now:weather_wash()
 rim(CHART.grow(1.),Color.BLACK)
 rim(CHART,Color(GOLD,.7))
 note("chart",CHART)
 if ready_now:
  deployment_marks()
  compass(Vector2(CHART.end.x-20,CHART.position.y+17))
  # The scale bar moves along the foot when a town stands in its corner.
  var spots:=[] if fixed and participants().size()==1 else range(points().size())
  var at_x:=CHART.position.x+14.
  for x in [CHART.position.x+14.,CHART.end.x-73.4,CHART.get_center().x-30.,CHART.position.x+130.]:
   if not spots.any(func(i):return Rect2(x-28,CHART.end.y-75,115,75).has_point(on_chart(location(i)))):
    at_x=x
    break
  var low:=CHART.end.y-15.
  draw_rect(Rect2(at_x,low,59.4,1.7),INK)
  tx("%d m"%roundi(n/8.),at_x+29.7,low-9,10,INK,body,true)
 else:tx(tr("正在绘制地图…") if asked!="" else tr("这组选项生成不了地图，请换一个种子"),CHART.get_center().x,CHART.get_center().y,
  16,LIGHT,title,true)
 var x:=388.3
 var cold:bool=(own_land.biome if front<0 else sheet_maps[front].map.biome)=="snow"
 for i in LEGEND.size():
  if not fixed and i in [0,5]:continue
  var row:Array=LEGEND[i]
  draw_rect(Rect2(x,745,9,9),row[row.size()-1] if cold else row[1])
  rim(Rect2(x,745,9,9),Color(1,1,1,.22))
  tx(row[0],x+14,749.5,12,DIM)
  x+=14+width_of(row[0],12)+15
 if not fixed or participants().size()>1:pick("recommend",tr("推荐城址") if participants().size()==1 else tr("重置城址"),
  Rect2(784.3,738,79,24))
