# The option columns of the campaign page: the map, the difficulty and the rules, one row per choice.
extends "res://world/participants.gd"
const LEFT=890.
const SEG=954.7
const SEG_END=1260.
const RIGHT=1286.7
const RIGHT_END=1528.3
const FORECAST=["晴","雨","雪","雾"]
const WEATHER_KEYS=["clear","rain","snow","fog"]
const SEED_MAX=2147483647
const MAP_TIPS={"size":"地图边长（米）；超大、巨型地图提供更开阔的防线空间与更多野怪营地",
 "spawn":"开局自选：直接在左侧地图上点选城址；随机：避开中心与贴边；边角：易守难攻；中央：四面受敌",
 "trees":"决定全图森林覆盖率与营地周边可开采林地数量（实时刷新左侧地图预览）",
 "water":"湖泊和海边阻挡僵尸，水边可以建造渔港码头",
 "relief":"环谷高地：四块台地围着中央谷地；中央孤城：双层大主城，四面坡道；峡谷山脊：两翼阶梯夹着大关口。高处远程射得更远、更狠",
 "biome":"雪原地表覆霜，夜里未燃烧的僵尸走得更慢",
 "weather":"雨雾缩小视野，雨雪抑制火势、拖慢尸群。积雪只减慢未燃烧的僵尸",
 "fog":"开启后需士兵、箭塔或火盆照亮未知区域；关闭则全图常亮",
 "seed":"同样的种子和选项生成同一张图","start":"也可以直接点地图上的城址或任意平地",
 "columns":"一股按地形选择来袭方向；两股从南北两路错开十五秒来袭，兵力各占一半"}
const LEVEL_TIPS=["尸潮数量与休眠僵尸为标准 0.6 倍，适合轻松发育与熟悉机制","经典平衡尸潮规模（1×），推荐常规战役体验",
 "尸潮规模提升至 1.5 倍，需要及时升级城防与驻军协同","尸潮规模高达 2.2 倍，考验极限运营、防线布局与英雄清野",
 "尸潮规模 2.5 倍，共 12 波。第 2 波起，每波增加基础生命的 42%。第 9 波尸王、第 12 波哀恸天父，随后进入五灾齐世。"]
const PRESET_TIPS=["魔兽快节奏 · 9 波 · 2 分备战 · 无限木材","5 分备战 · 2× 领土 · 禁火蔓延 · 6 兵开局",
 "全图建造 · 8 兵 · 2× 营地/经验/掉率 · 无限木材","12 波高压 · 2 兵开局 · 有限林地 · 标准火势"]
# What a drawn map is about, then what is worth holding on it.
const STORY={"ring_fortress":["四角高地","四块台地围着中央谷地，每一处都能建城。","台地与谷地的金矿：占领后每 5 秒 +9 金","圣泉：占领后，泉边的部队持续回血"],
 "iron_canyon":["峡谷山脊","尸潮沿东西向的大峡谷进攻，两翼台地可以设伏。","谷底四处落石机关：占领后，僵尸扎堆经过时自动落石，重创并眩晕"],
 "harbor_bastion":["背海布防","东侧临海，海岸可以建造渔港码头。","沉船与宝库藏着金币和装备","海角灯塔：占领后照亮整片海岸"],
 "frost_citadel":["雪原高城","中央双层雪堡，四面坡道。积雪拖慢尸群。","营火：占领后，火边的部队持续回血","冰封宝库有营地看守，清掉营地后可开启"],
 "winter_gorge":["雪原长峡","狭长的雪原峡谷，三座首领营地各守一座宝库。","关隘哨塔：占领后自动射击来犯的僵尸"],
 "endless_plains":["湖畔平原","辽阔的湖畔平原，全部中立势力都在这里。","八座金矿，先到先得","击败世界首领可以开启王庭与宝库"],
 "small":["林间小图","面积最小的林地，来敌很快就到，适合速战。"],"medium":["湖区","湖泊把林地切成几块，水面能挡住尸群。"],
 "giant":["临海高地","广阔的临海高地，台地之间隔着长谷。","四座金矿分散在台地上"]}
var lords_page:=false
var typing:=false
var draft:=""
var past:=[]
var copied:=0

func seg(id:String,y:float,label:String,help:Array,words:Array,on:int,from:=SEG,to:=SEG_END,label_x:=LEFT)->void:
 option_name(label_x,y,label,help)
 var gap:=5.3
 var w:=(to-from-gap*(words.size()-1))/words.size()
 for i in words.size():pick(id+str(i),str(words[i]),Rect2(from+(w+gap)*i,y,w,32),i==on)

func option_name(x:float,y:float,label:String,help:Array)->void:
 var w:=width_of(label,12)
 var box:=Rect2(x,y+4,w,26)
 tx(label,x,y+16,12,Color("#e9d3a4") if box.has_point(pointer) else DIM)
 for i in int(w/4.):draw_rect(Rect2(x+i*4.,y+27,1.6,1),Color(GOLD,.5))
 note("block",box,help)

func link(id:String,x:float,s:String,help:=[])->void:
 var w:=width_of(s,12)
 var box:=Rect2(x-w-4,218,w+8,24)
 note(id,box,help)
 tx(s,x-w,230,12,LIGHT if box.has_point(pointer) else DIM)

func seed_row(y:float)->void:
 option_name(LEFT,y,"种子",explain("种子",MAP_TIPS.seed))
 var box:=Rect2(SEG,y,144,32)
 note("seed",box)
 well(box)
 if typing:
  rim(box,LIGHT)
 var words:=draft if typing else str(own_land.seed)
 tx(words,box.position.x+10,y+16,15,INK,numbers)
 if typing and Time.get_ticks_msec()%1000<560:draw_rect(Rect2(box.position.x+12+width_of(words,15,numbers),y+8,1.4,
  16),LIGHT)
 if typing:again()
 pick("roll",("随机"),Rect2(1104,y,47,32))
 pick("unroll","上一个",Rect2(1156.4,y,51,32),false,["上一个种子"]+(["还没有随机过"] if past.is_empty() else []),not past.is_empty())
 pick("copy","已复制" if Time.get_ticks_msec()<copied else "复制",Rect2(1212.7,y,47.3,32))

func map_options()->void:
 head(LEFT,370,"地图选项")
 link("standard_map",SEG_END,"恢复地图默认")
 var y:=259.5
 var step:=40.8
 if front<0:
  seed_row(y)
  y+=step
  var l:=own_land
  seg("size_",y,"大小",explain("大小",MAP_TIPS.size),SIZES,SIZES.find(int(l.n)))
  seg("relief_",y+step,"地势",explain("地势",MAP_TIPS.relief),RELIEF_WORDS,RELIEF_KEYS.find(l.relief))
  seg("water_",y+step*2,"水域",explain("水域",MAP_TIPS.water),WATER_WORDS,WATER_KEYS.find(l.water))
  seg("trees_",y+step*3,"森林",explain("森林",MAP_TIPS.trees),TREE_WORDS,TREE_KEYS.find(l.trees))
  seg("biome_",y+step*4,"环境",explain("环境",MAP_TIPS.biome),BIOME_WORDS,BIOME_KEYS.find(l.biome))
  seg("weather",y+step*5,"天气",explain("天气",MAP_TIPS.weather),FORECAST,sky)
  seg("spawn_",y+step*6,"出生",explain("出生",MAP_TIPS.spawn),SPAWN_WORDS,SPAWN_KEYS.find(l.spawn))
  y+=step*7
 else:
  if participants().size()==1:
   var names:=["推荐"]
   var on:=0 if home==own_home() else -1
   for i in points().size():
    names.append("ABCDEFGH"[i])
    if home==location(i):on=i+1
   seg("start_",y,"出生点",explain("出生点",MAP_TIPS.start),names,on)
   y+=step
  seg("size_",y,"大小",explain("大小",MAP_TIPS.size),SIZES,SIZES.find(front_size))
  seg("trees_",y+step,"森林",explain("森林",MAP_TIPS.trees),TREE_WORDS,TREE_KEYS.find(front_trees))
  seg("weather",y+step*2,"天气",explain("天气",MAP_TIPS.weather),FORECAST,sky)
  y+=step*3
 seg("fog_",y,"战争迷雾",explain("战争迷雾",MAP_TIPS.fog),["开","关"],0 if fog_enabled else 1)
 y+=step
 if with_horde:
  columns_row(y)
  y+=step*(2. if split_columns else 1.)
 if front>=0:
  y+=10.
  for words in tale():
   for k in range(1,99):
    var rows:=explain("",words,340.)
    if k>=rows.size():break
    if k==1:jewel(LEFT+5,y+4,2.6)
    tx(rows[k],LEFT+15,y+4,12,DIM)
    y+=19.
   y+=5.

# What a drawn map holds. At another size its landmarks move, so only its shape is still true.
func tale()->Array:
 var out:Array=STORY[sheet_maps[front].id].slice(1)
 return out.slice(0,1) if region==CUSTOM else out

func own_home()->Vector2:
 var pair:Array=sheet_maps[region].home
 return Vector2(pair[0],pair[1])

func columns_row(y:float)->void:
 option_name(LEFT,y,"来袭",explain("来袭",MAP_TIPS.columns))
 var w:=(SEG_END-SEG-5.3)*.5
 pick("single","一股",Rect2(SEG,y,w,32),not split_columns)
 pick("double","两股",Rect2(SEG+w+5.3,y,w,32),split_columns)
 if split_columns:
  pick("joint","两股同队",Rect2(SEG,y+40.8,w,32),not rival_columns)
  pick("rivals","互相敌对",Rect2(SEG+w+5.3,y+40.8,w,32),rival_columns,["互相敌对","两股尸潮相遇时也会互相攻击"])

func level_list()->void:
 head(RIGHT,241.7,"战役难度","","无尽 · 摧毁主巢" if with_horde and law("endless") else "第 9 波尸王 · 12 波天父" if hell()
  and with_horde else "共 %d 波"%law("waves") if with_horde else "没有尸潮")
 for i in game.levels.size():
  var box:=Rect2(RIGHT,259.5+44.2*i,241.7,36)
  var on:bool=game.level==i
  note("level"+str(i),box,explain(game.levels[i].name+"难度",LEVEL_TIPS[i],300.))
  var hot:=box.has_point(pointer)
  plate(box,hot,on)
  tx(game.levels[i].name,box.position.x+13,box.get_center().y,14,LIGHT if on else INK if hot else Color("#c4b8a2"),
   title)
  rtx("尸潮 ×%s"%measure(game.levels[i].v),box.end.x-13,box.get_center().y,12,LIGHT if on else DIM)

func preset_grid()->void:
 var y:=502.
 tx("规则预设",RIGHT,y,15,TITLE,title)
 if "page_rules" in pages:
  var s:="自定义 →" if rule_options.is_empty() else "已定制，查看 →"
  var w:=width_of(s,12)
  var box:=Rect2(RIGHT_END-w-4,y-12,w+8,24)
  note("page_rules",box)
  rtx(s,RIGHT_END,y+1,12,LIGHT if box.has_point(pointer) else DIM)
 rule(RIGHT,y+20,241.7)
 for i in 4:
  var row:=preset_row(PRESETS[i])
  pick("preset"+str(i),row.name,Rect2(RIGHT+(i%2)*123.5,y+30+35.8*floori(i/2.),118.2,30.5),
   preset==PRESETS[i] and rule_options.is_empty(),explain(row.name,PRESET_TIPS[i],300.))
 var team:=active_format()
 seg("ally",y+106,"盟友",explain("盟友","一名电脑城主在附近建城，与你共同防守",300.),["单独坚守","盟友协防"],0 if team==0 else 1 if team==1 else -1,
  RIGHT+42,RIGHT_END,RIGHT)

# The table of lords takes the place of both columns. The remaining choices stay under it.
func lords_columns()->void:
 table_rows()
 var y:=640.
 if with_horde:columns_row(y)
 tx("点选城主，再点地图上的城址即可调换位置",RIGHT,y+16,12,FAINT)

func page_switch()->void:
 if active_format()==0:
  lords_page=false
  return
 for i in 2:pick("side"+str(i),["地图与规则","参战城主"][i],Rect2(858.3+92*i,56,88,32),int(lords_page)==i,[],true,13)

# Values of the option rows. Returns true when the click was one of them.
func option_act(id:String)->bool:
 var part:=id.get_slice("_",0)
 var i:=int(id.get_slice("_",1))
 if part in ["relief","water","biome","spawn"]:
  own_land[part]={"relief":RELIEF_KEYS,"water":WATER_KEYS,"biome":BIOME_KEYS,"spawn":SPAWN_KEYS}[part][i]
 elif part=="size":
  if front<0:own_land.n=SIZES[i]
  else:front_size=SIZES[i]
 elif part=="trees":
  if front<0:own_land.trees=TREE_KEYS[i]
  else:front_trees=TREE_KEYS[i]
 elif part=="start":home=own_home() if i==0 else location(i-1)
 elif part=="fog":fog_enabled=i==0
 elif part=="side1" or part=="side0":lords_page=part=="side1"
 elif id.begins_with("preset"):
  set_rules(PRESETS[int(id.right(1))],{})
  if front<0:own_land.trees=preset_row().trees
 elif id=="ally0":choose_format(0)
 elif id=="ally1":one_ally()
 elif id=="seed":
  typing=true
  draft=str(own_land.seed)
  return true
 elif id=="roll":
  past.append(own_land.seed)
  if past.size()>30:past.pop_front()
  own_land.seed=randi()%SEED_MAX
 elif id=="unroll":own_land.seed=past.pop_back()
 elif id=="copy":
  DisplayServer.clipboard_set(str(own_land.seed))
  copied=Time.get_ticks_msec()+1500
  get_tree().create_timer(1.55).timeout.connect(queue_redraw)
 else:return false
 return true

# One computer lord in the nearest town, on the player's team.
func one_ally()->void:
 var spots:=range(points().size())
 var here:=home
 spots.sort_custom(func(a,b):return location(a).distance_squared_to(here)<location(b).distance_squared_to(here))
 choose_format(1)
 deploy_at(0,spots[0])
 var base:=location(spots[0])
 spots.erase(spots[0])
 spots.sort_custom(func(a,b):return location(a).distance_squared_to(base)<location(b).distance_squared_to(base))
 for i in range(1,towns.size()):towns[i].kind=2 if i==1 else 0
 deploy_at(1,spots[0])
 lords_page=false

# Keys on the launcher: the seed field while it is open, else the number of a page. True when the key was used.
func typed(e:InputEventKey)->bool:
 var code:=e.keycode
 if not typing:
  var n:=code-KEY_1
  if code<KEY_1 or code>KEY_9 or n>=nav_rows().size() or e.ctrl_pressed or e.alt_pressed:return false
  game.controls.action(nav_rows()[n][0])
  return true
 if code in [KEY_ENTER,KEY_KP_ENTER,KEY_ESCAPE]:
  leave_seed()
  queue_redraw()
  return true
 if code==KEY_BACKSPACE:draft=draft.left(-1)
 elif e.ctrl_pressed and code==KEY_V:draft=digits(DisplayServer.clipboard_get())
 elif e.ctrl_pressed and code==KEY_C:DisplayServer.clipboard_set(draft)
 elif e.unicode>=48 and e.unicode<=57 and draft.length()<10:draft+=char(e.unicode)
 else:return true
 if draft!="":own_land.seed=mini(int(draft),SEED_MAX)
 game.hud.land_changed()
 queue_redraw()
 return true

func digits(s:String)->String:
 var out:=""
 for c in s:
  if c>="0" and c<="9" and out.length()<10:out+=c
 return out

func leave_seed()->void:
 typing=false
