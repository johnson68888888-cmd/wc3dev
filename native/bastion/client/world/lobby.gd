# Match setup is local. Only active towns enter the core, which derives and validates the playable mode.
extends "res://ui/codex.gd"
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
var sheet_maps:Array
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

func table_path()->String:
 return game.slot.get_base_dir().path_join("qa-council.json") if game.qa else "user://council.json"

func remember_table()->void:
 var file:=FileAccess.open(table_path(),FileAccess.WRITE)
 if file:
  file.store_string(JSON.stringify({"map":region,"sky":sky,"fog":fog_enabled,"level":game.level,
   "x":home.x,"z":home.y,"waves":with_horde,"split":split_columns,"rivals":rival_columns,"towns":towns}))
  file.close()

func valid_field(d:Dictionary,k:String,n:int)->bool:
 var v=d.get(k)
 return v is float and v>=0 and v<n and is_equal_approx(v,floorf(v))

func prepare_lobby(verify:=false)->void:
 if (game.qa and not verify) or not FileAccess.file_exists(table_path()):return
 var session=JSON.parse_string(FileAccess.get_file_as_string(table_path()))
 if not session is Dictionary:return
 if not valid_field(session,"map",sheet_maps.size()) or not valid_field(session,"sky",4):return
 if not valid_field(session,"level",game.levels.size()):return
 if not (session.get("fog") is bool and session.get("waves") is bool):return
 if not (session.get("x") is float and session.get("z") is float):return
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
