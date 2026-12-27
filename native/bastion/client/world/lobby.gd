# Match setup is local. Only active towns enter the core, which derives and validates the playable mode.
extends "res://skin.gd"
const FORMATS=["单人守城","合作守城","三方混战","混战加尸潮"]
const OBJECTIVES=["独守城池，击退全部尸潮","与两名电脑盟友共同守城","各自为战，摧毁对方的指挥中心","抵御尸群，同时击败其他城主"]
const FLAGS=[Color8(62,164,255),Color8(110,214,94),Color8(255,144,53),Color8(224,120,252),
 Color8(255,210,71),Color8(59,230,214),Color8(255,115,150),Color8(219,227,242)]
const BANNERS=["天蓝","青绿","橙黄","紫藤","金黄","碧水","桃红","银白"]
const PLACES=["松风","白石","暮枫","青崖","长亭","铁杉","星野","云岭"]
const CAPTAINS=["关闭","玩家","电脑"]
const HOUSES=["一队","二队","三队","四队","五队","六队","七队","八队"]
const SKILL=["新手","简单","普通","困难","老练"]
const FIELDS=["kind","team","flag","skill","spot"]
const LIMITS=[3,8,8,5,8]
const SIZES=[144,192,256,320,384,512]
const SCALE_WORDS=["小","中","大","超大","巨型","辽阔"]
const RELIEF_KEYS=["flat","highland","citadel","ridge"]
const RELIEF_WORDS=["平原","环谷高地","中央孤城","峡谷山脊"]
const WATER_KEYS=["none","lakes","sea"]
const WATER_WORDS=["无","湖泊","海"]
const TREE_KEYS=["sparse","normal","dense","lush"]
const TREE_WORDS=["稀疏","标准","茂密","密林"]
const BIOME_KEYS=["temperate","snow"]
const BIOME_WORDS=["温带","雪原"]
const SPAWN_KEYS=["pick","random","edge","center"]
const SPAWN_WORDS=["开局自选","随机","边角","中央"]
const PRESETS=["core:standard","core:builder","core:arcade","core:hardcore"]
const CUSTOM=9
const HELL=2.5
const FIRST_LAND={"seed":2026,"n":256,"spawn":"pick","trees":"normal","water":"lakes","relief":"highland","biome":"temperate"}
var sheet_maps:Array
# The picked campaign map, or -1 for a land of the player's own. Size and trees may differ from the drawn map.
var front:=0
var front_size:=256
var front_trees:="normal"
var own_land:Dictionary=FIRST_LAND.duplicate()
var own_sky:=0
var preset:="core:standard"
# Rules the player set by hand on top of the preset.
var rule_options:={}
# The land on show and the one being laid out, as the text the generator took.
var laid:=""
var asked:=""
var spoiled:=""
var land_row:={}
var preset_table:={}
var region:=0
var sky:=0
var fog_enabled:=true
var home:=Vector2.ZERO
var towns:Array=[]
var with_horde:=true
var split_columns:=false
var rival_columns:=false
var selected_town:=0
var editing:=-1
var row_open:=0
var sheet_open:=false

func points()->Array:
 return sheet_maps[region].starts

func location(i:int)->Vector2:
 var xy:Array=points()[i]
 return Vector2(xy[0],xy[1])

func participants()->Array:
 return towns.filter(func(t):return t.kind!=0)

func local_town()->int:
 return towns.find_custom(func(t):return t.kind==1)

func active_format()->int:
 var live:=participants()
 if not with_horde:return 2
 if live.size()<=1:return 0
 return 3 if live.any(func(t):return t.team!=live.front().team) else 1

func choose_format(index:int)->void:
 with_horde=index!=2
 split_columns=false
 rival_columns=false
 towns.clear()
 for i in points().size():
  var kind:=1 if i==0 else (2 if index!=0 and i<3 else 0)
  towns.append({"kind":kind,"flag":i,"team":i if index>=2 else 0,"skill":2,"spot":i})
 selected_town=0
 editing=-1
 default_home()

func default_home()->void:
 var pair:Array=sheet_maps[region].home
 home=Vector2(pair[0],pair[1])

func move_table()->void:
 # Preserve edited teams on a map change. A smaller map keeps the human even if they were last.
 var n:=points().size()
 if towns.is_empty():
  choose_format(0)
  return
 if local_town()>=n:swap_town(0,local_town())
 if towns.size()>n:towns.resize(n)
 while towns.size()<n:
  var i:=towns.size()
  towns.append({"kind":0,"team":i if active_format()>1 else 0,"flag":i,"skill":2,"spot":i})
 for i in n:towns[i].spot=i
 selected_town=maxi(0,local_town())
 editing=-1
 default_home()

func swap_town(i:int,j:int)->void:
 var prev=towns[i]
 towns[i]=towns[j]
 towns[j]=prev

func deploy_at(i:int,j:int)->void:
 var taken:=towns.find_custom(func(t):return t.spot==j)
 if taken>=0:towns[taken].spot=towns[i].spot
 towns[i].spot=j
 if participants().size()==1:home=location(j)

func choose_value(j:int)->void:
 var i:=row_open
 var t:Dictionary=towns[i]
 if editing==0 and j==1:
  var old:=local_town()
  if old>=0 and old!=i:towns[old].kind=2 if t.kind==2 else 0
 if editing==4:deploy_at(i,j)
 else:t[FIELDS[editing]]=j
 selected_town=i if t.kind!=0 else maxi(0,local_town())
 editing=-1

func table_problem(i:int)->String:
 var t:Dictionary=towns[i]
 if local_town()<0 and i==0:return "请指定玩家"
 if t.kind==1 and i!=local_town():return "只留一名玩家"
 if t.kind==0:return ""
 for other in towns:
  if other.kind==0 or is_same(other,t):continue
  if other.flag==t.flag:return "旗色重复"
  if other.spot==t.spot:return "城址重复"
 if not with_horde and not towns.any(func(u):return u.kind!=0 and t.team!=u.team):return "需要对手"
 return ""

func allowed_to_start()->bool:
 for i in towns.size():
  if table_problem(i)!="":return false
 return true

func founding(level_value:float)->Dictionary:
 var team_list:=[]
 for t in participants():
  var c:Color=FLAGS[t.flag]
  team_list.append({"human":t.kind==1,"team":t.team+1,"color":[c.r8,c.g8,c.b8],"level":t.skill+1,"start":t.spot})
 return {"mode":"map","key":region,"p":[home.x,home.y],"level":level_value,"fog":fog_enabled,
  "sky":sky,"waves":with_horde,"split":split_columns,"rivals":rival_columns,"towns":team_list}

func preset_row(key:=preset)->Dictionary:
 if preset_table.is_empty():
  for text in FileAccess.get_file_as_string(root+"core/presets.jsonl").strip_edges().split("\n"):
   var row:Dictionary=JSON.parse_string(text)
   preset_table[row.key]=row
 return preset_table[key]

func hell()->bool:
 return game.levels[game.level].v>=HELL

func law(key:String):
 if key=="waves" and hell():return maxi(12,int(rule_options.get(key,0)))
 return rule_options.get(key,preset_row()[key])

func changed_rules()->int:
 var n:=0
 var plain:=preset_row("core:standard")
 for key in plain:
  if key in ["key","name","trees"] or key=="waves" and hell():continue
  if law(key)!=plain[key]:n+=1
 return n+int(front<0 and own_land.trees!="normal")

func minutes()->int:
 return roundi((law("firstWave")+(law("waves")-1)*law("waveGap")+90)/60.)

# The land the options ask for, or nothing when a drawn map serves as it is.
func wanted()->Dictionary:
 if front<0:return own_land
 var d:Dictionary=sheet_maps[front]
 if int(d.n)==front_size and d.map.trees==front_trees:return {}
 return {"seed":int(d.map.seed),"n":front_size,"spawn":"pick","trees":front_trees,"water":d.map.water,"relief":d.map.relief,"biome":d.map.biome}

func wanted_text()->String:
 var w:=wanted()
 return "" if w.is_empty() else JSON.stringify(w)

# Everything the next battle's rule tables depend on. Saves keep it, so a land can be laid out again.
func world_rules()->Dictionary:
 var out:=rule_options.duplicate()
 if hell():out.waves=law("waves")
 if region==CUSTOM:out.land=wanted()
 return {"preset":preset,"options":out}

const PLAIN={"preset":"core:standard","options":{}}
var adopted:Dictionary=PLAIN
# Rebuilds the rule tables when they differ from the last battle's.
func adopt_rules(next:Dictionary)->bool:
 if next.hash()==adopted.hash():return true
 var mods:=ProjectSettings.globalize_path("res://").path_join("../mods").simplify_path()
 var data:String=game.sim.reshape(game.folder,mods,next.preset,JSON.stringify(next.options))
 if data.is_empty():
  say(game.sim.problems().get_slice("\n",0))
  return false
 game.catalog=JSON.parse_string(data)
 Ids.load_rows(game.catalog)
 if game.world:game.world.rules=game.catalog
 sheet_maps=game.catalog.maps
 if sheet_maps.size()==CUSTOM and not land_row.is_empty():sheet_maps.append(land_row)
 adopted=next.duplicate(true)
 return true

func front_name()->String:
 return "自定义地图" if front<0 else sheet_maps[front].name

func table_path()->String:
 return game.slot.get_base_dir().path_join("qa-council.json") if game.qa else "user://council.json"

func remember_table()->void:
 var file:=FileAccess.open(table_path(),FileAccess.WRITE)
 if file:
  file.store_string(JSON.stringify({"map":region,"front":front,"size":front_size,"trees":front_trees,"land":own_land,"own_sky":own_sky,"preset":preset,"sky":sky,"fog":fog_enabled,"level":game.level,
   "x":home.x,"z":home.y,"waves":with_horde,"split":split_columns,"rivals":rival_columns,"towns":towns}))
  file.close()

func valid_field(d:Dictionary,k:String,n:int)->bool:
 var v=d.get(k)
 return v is float and v>=0 and v<n and is_equal_approx(v,floorf(v))

# The choices that hold for any map. False when the file was not written by this version.
func recall_choice(d:Dictionary)->bool:
 if not (d.get("front") is float and d.front>=-1. and d.front<CUSTOM and d.get("preset") in PRESETS):return false
 if not int(d.get("size",0)) in SIZES or not d.get("trees") in TREE_KEYS or not valid_field(d,"own_sky",4):return false
 var l=d.get("land")
 if not l is Dictionary or not l.get("seed") is float or l.seed<0. or l.seed>2147483647.:return false
 if not int(l.get("n",0)) in SIZES or not l.get("spawn") in SPAWN_KEYS or not l.get("trees") in TREE_KEYS:return false
 if not l.get("water") in WATER_KEYS or not l.get("relief") in RELIEF_KEYS or not l.get("biome") in BIOME_KEYS:return false
 front=int(d.front)
 front_size=int(d.size)
 front_trees=d.trees
 own_land={"seed":int(l.seed),"n":int(l.n),"spawn":l.spawn,"trees":l.trees,"water":l.water,"relief":l.relief,"biome":l.biome}
 own_sky=int(d.own_sky)
 preset=d.preset
 sky=int(d.sky)
 fog_enabled=d.fog
 game.level=int(d.level)
 return true

func prepare_lobby(verify:=false)->void:
 if (game.qa and not verify) or not FileAccess.file_exists(table_path()):return
 var session=JSON.parse_string(FileAccess.get_file_as_string(table_path()))
 if not session is Dictionary:return
 if not valid_field(session,"map",CUSTOM+1) or not valid_field(session,"sky",4):return
 if not valid_field(session,"level",game.levels.size()):return
 if not (session.get("fog") is bool and session.get("waves") is bool):return
 if not (session.get("x") is float and session.get("z") is float):return
 if not recall_choice(session):return
 # A land of the player's own is laid out again first. Its towns are then dealt anew.
 if int(session.map)==CUSTOM:return
 var n:int=sheet_maps[int(session.map)].starts.size()
 if not session.get("towns") is Array or session.towns.size()!=n:return
 for t in session.towns:
  if not t is Dictionary:return
  for j in FIELDS.size():
   if not valid_field(t,FIELDS[j],n if j==4 else LIMITS[j]):return
   t[FIELDS[j]]=int(t[FIELDS[j]])
 region=int(session.map)
 towns=session.towns
 with_horde=session.waves
 split_columns=with_horde and session.get("split",false)==true
 rival_columns=split_columns and session.get("rivals",false)==true
 sky=int(session.sky)
 game.level=int(session.level)
 fog_enabled=session.fog
 home=Vector2(session.x,session.z)
 selected_town=maxi(0,local_town())
 if not allowed_to_start():choose_format(0)
