# The campaign page: the strip of maps, the deployment chart and the bar that starts the battle.
# The chart is generated from the same cell masks that accept the command centre in Rust.
extends "res://world/options.gd"
const CHART=Rect2(388.3,257.5,475,475)
# Cards in the order of the web's strip, then the three plain lands. -1 is the player's own, -2 the drill ground.
const CARDS=[1,4,3,0,2,5,-1,6,7,8,-2]
const BASE_INK=Color("#a6e6ff")
const ALLY_INK=Color("#aff099")
const LEGEND=[["出生点",Color("#e8a85a")],["森林",Color8(28,76,52),Color8(47,83,79)],["空地",Color8(132,111,78),Color8(149,162,177)],
 ["水域",Color8(38,108,151)],["高地",Color8(172,163,145),Color8(95,98,120)],["道路",Color8(215,169,102)]]
var allowed:=PackedByteArray()
var chart:=ImageTexture.new()
var thumbs:={}
var boards:={}
# What the loading page is about.
var loading_as:="found"
var opened_at:=0

# Shows one drawn map, or the finished land of the player's own at index 9.
func show_region(index:int,reopen:=false)->void:
 var d:Dictionary=sheet_maps[index]
 var own:=index==CUSTOM
 var bytes:PackedByteArray=game.sim.sketch_cells() if own else game.sim.preview(index)
 if bytes.size()!=int(d.n*d.n*4):
  say("地图数据不完整")
  return
 var moved:=region!=index or own
 region=index
 allowed=bytes
 editing=-1
 if own:chart=picture_of(game.sim.sketch_chart(900),900)
 else:
  if not boards.has(index):boards[index]=picture_of(game.sim.map_chart(index,900),900)
  chart=boards[index]
 if towns.is_empty() or moved or not reopen:move_table()
 elif not valid_home(home):default_home()
 sheet_open=true

func picture_of(bytes:PackedByteArray,n:int)->ImageTexture:
 if bytes.size()!=n*n*4:return ImageTexture.new()
 var img:=Image.create_from_data(n,n,false,Image.FORMAT_RGBA8,bytes)
 img.generate_mipmaps()
 return ImageTexture.create_from_image(img)

func region_select(i:int)->void:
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
   say("地图选项无效")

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

func page_foot()->void:
 if allowed.is_empty():lay_chart()
 watch_sketch()
 launch_bar()

func map_act(id:String)->bool:
 if typing and id!="seed":leave_seed()
 if id in ["new","back"]:
  if id=="back" and sheet_open:
   roster_act(id)
   return true
  if not game.sim and not game.load_catalog():return true
  game.choosing=false
  game.apocalypse=false
  opponent=0
  sheet_open=true
  lay_chart()
  return true
 opened_at=0
 if id=="load" or id=="found":loading_as=id
 if id in ["five","invasion","mass","arena"] or id.begins_with("drill"):
  loading_as=id
  if id!="arena":return false
  sheet_open=false
  game.open_game(id)
  return true
 if not sheet_open and (id!="found" or page_open==""):return false
 if roster_act(id):
  if id.begins_with("format"):lords_page=id!="format0"
 elif option_act(id):land_changed()
 elif id=="single" or id=="double":
  split_columns=with_horde and id=="double"
  if not split_columns:rival_columns=false
 elif id=="joint" or id=="rivals":rival_columns=split_columns and id=="rivals"
 elif id=="standard_map":
  if front<0:
   var kept:int=own_land.seed
   own_land=FIRST_LAND.duplicate()
   own_land.seed=kept
   sky=0
   fog_enabled=true
   land_changed()
  else:region_select(front)
 elif id=="found":
  if not allowed_to_start() or not settled():return true
  if participants().size()>1:home=location(towns[local_town()].spot)
  if front<0:own_sky=sky
  remember_table()
  sheet_open=false
  page_open=""
  game.open_game(id)
 elif id=="chart":chart_click()
 elif id=="recommend":
  if participants().size()<=1:default_home()
  else:
   for j in towns.size():towns[j].spot=j
 elif id=="own_map":
  if front>=0:
   front=-1
   sky=own_sky
   land_changed()
 elif id.begins_with("plot"):
  if front<0:own_sky=sky
  region_select(int(id.substr(4)))
 elif id.begins_with("weather"):sky=int(id.right(1))
 else:return false
 return true

func chart_click()->void:
 if not settled():return
 pointer-=page_shift()
 var j:=pin_at()
 if local_town()<0:say("请先指定一名玩家")
 elif participants().size()==1 and fixed_home():say("出生点由种子决定，把“出生”改为开局自选就能自己挑")
 elif j!=-1:deploy_at(selected_town,j)
 elif participants().size()>1:say("请点选带名称的城址")
 elif valid_home(point_at(pointer)):home=point_at(pointer)
 else:say("需要平整的 5 × 5 地块，请避开水面、地标与边缘")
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

# One missing picture per frame, so the page opens at once.
func map_list()->void:
 var side:=97.5
 var pending:=true
 for j in CARDS.size():
  var i:int=CARDS[j]
  var box:=Rect2(388.3+(side+6.75)*j,103.5,side,side)
  var hot:=box.has_point(pointer)
  var on:=i==front and i>-2
  var name_text:String="自定义" if i==-1 else "中央练习场" if i==-2 else sheet_maps[i].name
  if i==-1:note("own_map",box,explain("自定义地图","用种子和选项生成一张新地图，记住上次的设置"))
  elif i==-2:note("arena",box,["中央练习场","单人演练，使用原练习地形并关闭迷雾"])
  else:note("plot"+str(i),box,explain(name_text,STORY[sheet_maps[i].id][1]))
  if i<0:
   plate(box,hot)
   mark("build" if i==-1 else "attack",Rect2(box.position+Vector2(26,18),Vector2(45,45)),GOLD)
  else:
   if not thumbs.has(i) and pending:
    pending=false
    card_picture(i)
    again()
   draw_rect(box,WELL)
   if thumbs.has(i):
    draw_texture_rect(thumbs[i],box,false,Color(1,1,1,1. if on or hot else .78))
    for p in sheet_maps[i].starts:
     var c:=box.get_center()+Vector2(p[0],p[1])*side/float(sheet_maps[i].n)
     draw_circle(c,4.6,Color(0,0,0,.9),true,-1.,true)
     draw_arc(c,3.8,0.,TAU,20,BASE_INK,1.1,true)
     draw_circle(c,1.5,GOLD,true,-1.,true)
  grad(Rect2(box.position+Vector2(0,side-34),Vector2(side,34)),Color(.02,.01,0.,0.),Color(.02,.01,0.,.91))
  if i==5:
   draw_rect(Rect2(box.position,Vector2(43,17)),WELL)
   tx("全中立",box.position.x+21.5,box.position.y+8.5,11,LIGHT,title,true)
  rim(box.grow(1.),Color.BLACK)
  rim(box,GOLD if on else Color(GOLD,.7 if hot else .3),1.7 if on else 1.)
  if on:draw_rect(Rect2(box.position.x,box.end.y-3.3,side,3.3),GOLD)
  tx(name_text,box.get_center().x,box.end.y-15,13,LIGHT if on else INK,title,true)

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
  draw_polygon(PackedVector2Array([c.position,Vector2(q.x,c.position.y),q,Vector2(c.position.x,q.y)]),PackedColorArray([Color("#cddfe933"),Color("#c1d7e696"),Color("#cddfe933"),Color("#d8e7f180")]))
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
 var d:Dictionary=wanted()
 var n:int=front_size if front>=0 else int(own_land.n)
 var remark:String=STORY[sheet_maps[front].id][0] if front>=0 else RELIEF_WORDS[RELIEF_KEYS.find(own_land.relief)]
 head(388.3,475,front_name(),remark,"%d × %d 米"%[n,n])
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
 else:tx("正在绘制地图…" if asked!="" else "这组选项生成不了地图，请换一个种子",CHART.get_center().x,CHART.get_center().y,16,LIGHT,title,true)
 var x:=388.3
 var cold:bool=(own_land.biome if front<0 else sheet_maps[front].map.biome)=="snow"
 for i in LEGEND.size():
  if not fixed and i in [0,5]:continue
  var row:Array=LEGEND[i]
  draw_rect(Rect2(x,745,9,9),row[row.size()-1] if cold else row[1])
  rim(Rect2(x,745,9,9),Color(1,1,1,.22))
  tx(row[0],x+14,749.5,12,DIM)
  x+=14+width_of(row[0],12)+15
 if not fixed or participants().size()>1:pick("recommend","推荐城址" if participants().size()==1 else "重置城址",Rect2(784.3,738,79,24))

func chart_panel()->void:
 watch_sketch()
 seat(0,0)
 backdrop()
 page()
 column("new")
 frame(Rect2(358.3,33.3,1200,833.4))
 sheet_title("战役出征","地图与难度")
 page_switch()
 format_row()
 map_list()
 chart_board()
 if lords_page:lords_columns()
 else:
  map_options()
  level_list()
  preset_grid()
 launch_bar()
 popup_values()

# The newest save's own words under the button, when the save screen keeps such notes.
func save_note()->String:
 var kept=game.get("slots")
 if not kept is Array:return ""
 var n:int=game.newest()
 var m=kept[n].get("meta") if n>=0 and kept[n]!=null else null
 return "第 %d 波 · %s"%[m.wave,m.grade] if m is Dictionary else ""

func launch_bar()->void:
 var foot:=Rect2(359.3,779,1198,86.7)
 draw_rect(foot,Color(0,0,0,.28))
 draw_rect(Rect2(foot.position,Vector2(foot.size.x,1)),LINE)
 var n:int=front_size if front>=0 else int(own_land.n)
 var mine:Vector2=home if participants().size()<2 or local_town()<0 else location(towns[local_town()].spot)
 var spot:=points().find_custom(func(v):return Vector2(v[0],v[1])==mine)
 var place:=("%s %s"%["ABCDEFGH"[spot],PLACES[spot]] if spot>=0 else "推荐城址" if mine==own_home() else "自选城址") if front>=0 else "%d · %s"%[n,RELIEF_WORDS[RELIEF_KEYS.find(own_land.relief)]]
 var changed:=changed_rules()
 var facts:=[["地图",front_name(),place],["难度",game.levels[game.level].name,"尸王与天父" if hell() and with_horde else ""],
  ["尸潮","无尽试炼","摧毁主巢获胜"] if with_horde and law("endless") else ["尸潮","%d 波"%law("waves"),"约 %d 分钟"%minutes()] if with_horde else ["尸潮","没有",""],["规则","定制 %d 项"%changed if changed else "标准",""]]
 if active_format()>0:facts.append(["胜利条件",["","守住至少一座城","摧毁所有对手","击败其他城主"][active_format()],FORMATS[active_format()]])
 if not account.is_empty() and (account.choice.trial>0 or account.choice.pure or account.choice.carry!=null):
  var pick_text:String="纯净开局" if account.choice.pure else ("携带传家宝" if account.choice.carry!=null else "传承天赋")
  facts.append(["传承",pick_text,"试炼 %d"%account.choice.trial if account.choice.trial>0 else ""])
 var record:=best_words()
 if record!="":facts.append(["最佳",record,""])
 var x:=388.3
 for i in facts.size():
  if i:
   rule(x,794,0,56)
   x+=18.3
  tx(facts[i][0],x,804,11,FAINT)
  tx(facts[i][1],x,822.5,14,INK,strong)
  if facts[i][2]!="":tx(facts[i][2],x,840,11,DIM)
  x+=maxf(28.,maxf(width_of(facts[i][1],14,strong),width_of(facts[i][2],11)))+18.3
 if game.saved:
  var box:=Rect2(1112,790.5,158.3,61.5)
  note("load",box)
  var hot:=box.has_point(pointer)
  plate(box,hot)
  var more:=save_note()
  tx("继续存档",box.get_center().x,820. if more=="" else 812.,17,LIGHT if hot else INK,title,true)
  if more!="":tx(more,box.get_center().x,834,11,DIM,body,true)
 var ok:=allowed_to_start()
 go("found","开始战役" if ok else "请调整部署",Rect2(1286.7,790.5,241,61.5),ok and settled(),31 if ok else 25)

# How well this map and difficulty went before.
func best_words()->String:
 var kept:int=scores().get(record_key(),-1)
 return "" if kept<0 else "%s · 评分 %d"%[grade_of(kept),kept]

var record_book=null

func grade_of(score:int)->String:
 return game.catalog.legacy.grades[clampi(score,0,100)]

func scores_path()->String:
 return game.slot.get_base_dir().path_join("qa-scores.json") if game.qa else "user://scores.json"

func scores()->Dictionary:
 if record_book==null:
  var data=JSON.parse_string(FileAccess.get_file_as_string(scores_path())) if FileAccess.file_exists(scores_path()) else null
  record_book={}
  if data is Dictionary:
   for k in data:
    if data[k] is float:record_book[k]=int(data[k])
 return record_book

func record_key()->String:
 return "%s|%s|%d"%[wanted_text() if wanted_text()!="" else sheet_maps[front].id,measure(game.levels[game.level].v),active_format()]

# True when the score beats the stored one.
func keep_record(score:int)->bool:
 var book:=scores()
 if score<=int(book.get(record_key(),-1)):return false
 book[record_key()]=score
 var file:=FileAccess.open(scores_path(),FileAccess.WRITE)
 if file:file.store_string(JSON.stringify(book))
 return true
