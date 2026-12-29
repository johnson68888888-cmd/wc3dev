# The player's settings, the one key table and what each setting changes in the engine. Kept in one small file.
extends RefCounted
const Words=preload("res://words/words.gd")
const DEFAULTS={"lang":"zh","full":true,"gfx":"ultra","palette":"off","weather":1.,"shake":true,"uiScale":1.,
 "hpBars":"hurt","lootMin":0,"dmgText":true,"critText":true,"gearGlow":true,
 "sound":true,"volMaster":1.,"volFx":1.,"volAmbient":1.,"volMusic":1.,"camSpeed":1.,"camMax":130.,"camDefault":42.,
 "mouseSens":1.,"lockMouse":false,"pauseOnBlur":true,"salvage":-1}
# What each choice row offers. A stored value outside these falls back to the default.
const CHOICES={"lang":["zh","en"],"gfx":["auto","ultra","high","mid","low"],"palette":["off","redgreen",
 "blueyellow"],"weather":[0.,.35,.7,1.],
 "uiScale":[.8,1.,1.25,1.5],"hpBars":["hurt","always","hero"],"lootMin":[0.,1.,2.,3.,4.],"camSpeed":[.5,.75,1.,1.5,2.],
 "mouseSens":[.5,.75,1.,1.5,2.],"salvage":[-1.,0.,1.,2.]}
const CAM_LOW=14.
const CAM_HIGH=180.
const RANGES={"volMaster":[0.,1.],"volFx":[0.,1.],"volAmbient":[0.,1.],"volMusic":[0.,1.],"camMax":[CAM_LOW,CAM_HIGH],
 "camDefault":[CAM_LOW,CAM_HIGH]}
# Best first. Automatic walks down this list only while frames stay late.
const STEPS=[
 {"scale":1.,"msaa":Viewport.MSAA_4X,"shadow":8192,"soft":3,"ssao":true,"mist":true,"grass":1.},
 {"scale":1.,"msaa":Viewport.MSAA_2X,"shadow":4096,"soft":2,"ssao":true,"mist":true,"grass":1.},
 {"scale":.8,"msaa":Viewport.MSAA_2X,"shadow":4096,"soft":2,"ssao":true,"mist":true,"grass":.6},
 {"scale":.6,"msaa":Viewport.MSAA_DISABLED,"shadow":2048,"soft":1,"ssao":false,"mist":false,"grass":.3}]
const LEVEL={"ultra":0,"high":1,"mid":2,"low":3}
const BUSES={"volMaster":"Master","volFx":"Effects","volAmbient":"Nature","volMusic":"Music"}
# Friend, enemy, good, bad and the item grades, in the web client's colours. The game's own look keeps its colours.
const PALETTES={"off":{"friend":"#7be6ff","foe":"#ff472d","high":"#3bc970","ally":"#17a8ff","low":"#ff240a",
 "good":"#8fd47a","bad":"#ff5a4a"},
 "redgreen":{"friend":"#4da3ff","foe":"#ffc20a","high":"#3b9bff","ally":"#90ffe4","low":"#ffb000","good":"#4da3ff",
  "bad":"#ffb000",
  "grades":["#c9c3b4","#f2f2f2","#3b82ff","#ff6ec7","#ffb000","#d02a6e"]},
 "blueyellow":{"friend":"#56e2d4","foe":"#ff3b6b","high":"#33e0d0","ally":"#bab6ff","low":"#ff2a60","good":"#56e2d4",
  "bad":"#ff5a7a",
  "grades":["#c9c3b4","#8affc1","#ffffff","#ff5ad2","#ff6a2a","#c8ff3a"]}}

const KEY_GROUPS=[["unit","单位与战斗"],["hero","英雄技能与物品"],["build","建筑与生产"],["sys","镜头与系统"]]
# Every key a player may change: action, group, name, default. Skills take their names from the heroes.
const KEYS=[["move","unit","移动",KEY_M],["assault","unit","攻击",KEY_A],["stop","unit","停止",KEY_S],["hold","unit","保持",
 KEY_H],
 ["patrol","unit","巡逻",KEY_P],["hero","unit","选中英雄",KEY_F1],["all","unit","全部士兵",KEY_F2],["idle","unit","闲置士兵",
  KEY_PERIOD],
 ["deputy","unit","副官接管",KEY_J],["sweep","unit","英雄拾取周围装备",KEY_I],
 ["skill0","hero","",KEY_Q],["skill1","hero","",KEY_W],["skill2","hero","",KEY_E],["skill3","hero","",
  KEY_D],["skill4","hero","",KEY_R],
 ["learn","hero","按住加技能点",KEY_O],["drink0","hero","消耗品 1",KEY_KP_7],["drink1","hero","消耗品 2",KEY_KP_8],["drink2",
  "hero","消耗品 3",KEY_KP_9],
 ["inventory","hero","装备与背包",KEY_F9],
 ["tab0","build","建造菜单",KEY_B],["repair","build","修理",KEY_T],["upgrade","build","升级",KEY_U],["remove","build","拆除",
  KEY_DELETE],
 ["train0","build","训练兵种 1",KEY_Z],["train1","build","训练兵种 2",KEY_X],["train2","build","训练兵种 3",KEY_G],["train3",
  "build","训练兵种 4",KEY_Y],
 ["academy","build","城防与科技",KEY_F3],
 ["camUp","sys","镜头上移",KEY_UP],["camDown","sys","镜头下移",KEY_DOWN],["camLeft","sys","镜头左移",KEY_LEFT],["camRight","sys",
  "镜头右移",KEY_RIGHT],
 ["turnLeft","sys","镜头左转",KEY_C],["turnRight","sys","镜头右转",KEY_V],["home","sys","回基地",KEY_SPACE],["focus","sys",
  "镜头聚焦选中",KEY_F],
 ["skip","sys","提前来袭",KEY_N],["pause","sys","暂停",KEY_QUOTELEFT],["faster","sys","加快速度",KEY_EQUAL],["slower","sys",
  "减慢速度",KEY_MINUS],
 ["save","sys","快速存档",KEY_K],["load","sys","快速读档",KEY_L],["north","sys","镜头复位",KEY_HOME],["bare","sys","隐藏界面",KEY_F10]]
const NAMES={KEY_UP:"↑",KEY_DOWN:"↓",KEY_LEFT:"←",KEY_RIGHT:"→",KEY_SPACE:"Space",KEY_QUOTELEFT:"~",KEY_EQUAL:"+",
 KEY_MINUS:"-",KEY_PERIOD:".",
 KEY_COMMA:",",KEY_SLASH:"/",KEY_SEMICOLON:";",KEY_APOSTROPHE:"'",KEY_BRACKETLEFT:"[",KEY_BRACKETRIGHT:"]", \
  KEY_BACKSLASH:"\\",KEY_DELETE:"Del",
 KEY_KP_ADD:"Num+",KEY_KP_SUBTRACT:"Num-",KEY_KP_MULTIPLY:"Num*",KEY_KP_DIVIDE:"Num/",KEY_KP_PERIOD:"Num.", \
  KEY_PAGEUP:"PgUp",KEY_PAGEDOWN:"PgDn"}
# Digits pick squads and buildings, F4 to F8 and F11 have fixed uses, the rest belong to the system.
const FIXED=[KEY_ESCAPE,KEY_ENTER,KEY_KP_ENTER,KEY_SHIFT,KEY_CTRL,KEY_ALT,KEY_META,KEY_CAPSLOCK,KEY_MENU,
 KEY_BACKSPACE,KEY_TAB,KEY_BRACKETLEFT,KEY_BRACKETRIGHT,KEY_BACKSLASH,KEY_SEMICOLON,KEY_APOSTROPHE,
 KEY_0,KEY_1,KEY_2,KEY_3,KEY_4,KEY_5,KEY_6,KEY_7,KEY_8,KEY_9,KEY_F4,KEY_F5,KEY_F6,KEY_F7,KEY_F8,KEY_F11,KEY_F12, \
  KEY_PRINT]

static var now:Dictionary=DEFAULTS.duplicate()
static var keys:Dictionary={}
# World rules of the next campaign: a preset and the player's own values on top of it.
static var rules:Dictionary={"preset":"core:standard","options":{}}
static var file:=""
static var host
static var step:=0
static var slow:=0.
static var quick:=0.

static func open(game,path:String)->void:
 host=game
 file=path
 now=DEFAULTS.duplicate()
 keys={}
 step=0
 rules={"preset":"core:standard","options":{}}
 if FileAccess.file_exists(path) and not read(load_json(path),false):
  host.hud.say.call_deferred(TranslationServer.translate("设置")+" · "+TranslationServer.translate("存档格式无效"),"warn")
 Words.open(now.lang)
 host.get_window().title=TranslationServer.translate("尸潮孤城")+" · Godot"
 for id in ["Effects","Units","Nature","Music"]:
  ensure_bus(id)
 # What fighters shout and swing belongs to the same slider as every other effect.
 AudioServer.set_bus_send(AudioServer.get_bus_index("Units"),"Effects")

static func number(v)->bool:
 return v is float and is_finite(v) or v is int

static func load_json(path:String):
 var doc:=JSON.new()
 return doc.data if doc.parse(FileAccess.get_file_as_string(path))==OK else null

# A stored value that no longer fits falls back on its own. An imported file must be right as a whole.
static func fits(id:String,v)->bool:
 if CHOICES.has(id):return CHOICES[id].has(v)
 if RANGES.has(id):return number(v) and v>=RANGES[id][0] and v<=RANGES[id][1]
 return v is bool

# The keys that differ from the table, or null when two actions would share one.
static func swaps_of(stored:Dictionary):
 var used:={}
 var swaps:={}
 for row in KEYS:
  var code=stored.get(row[0],row[3])
  if not number(code) or code<=0 or code!=int(code) or code>KEY_CODE_MASK:return null
  if used.has(int(code)) or int(code) in FIXED:return null
  used[int(code)]=true
  if int(code)!=row[3]:swaps[row[0]]=int(code)
 return swaps

static func read(data,whole:=true)->bool:
 if not data is Dictionary or not data.get("prefs") is Dictionary or not data.get("keys") is Dictionary:return false
 var next:=DEFAULTS.duplicate()
 for id in data.prefs:
  if DEFAULTS.has(id) and fits(id,data.prefs[id]):next[id]=data.prefs[id]
  elif whole:return false
 next.camDefault=minf(next.camDefault,next.camMax)
 var swaps=swaps_of(data.keys)
 var r=data.get("rules")
 var lawful:bool=r is Dictionary and r.get("preset") is String and r.get("options") is Dictionary
 if whole and (swaps==null or not lawful):return false
 now=next
 keys=swaps if swaps!=null else {}
 if lawful:rules=r
 return true

static func pack()->Dictionary:
 return {"prefs":now,"keys":keys,"rules":rules}

static func store()->bool:
 return host.hud.write_json(file,pack())

static func of(id:String):
 return now[id]

static func put(id:String,value)->void:
 now[id]=value
 if id=="camMax":now.camDefault=minf(now.camDefault,value)
 apply(id)
 if host.hud.sliding!=id:store()

static func apply_all()->void:
 for id in ["gfx","palette","weather","uiScale","volMaster","volFx","volAmbient","volMusic","sound"]:apply(id)

# Puts one setting in force on the running game.
static func apply(id:String)->void:
 match id:
  "gfx":
   if now.gfx!="auto":step=LEVEL[now.gfx]
   picture()
  "palette","hpBars":marks()
  "weather":
   if host.world and host.world.field:host.world.field.thin()
  "uiScale":scale()
  "sound":
   if host.world:
    host.world.muted=not now.sound
    if not now.sound:host.world.silence()
  "camMax","camDefault":
   if host.world and host.mode=="battle":host.world.reach_for=minf(now.camDefault if id=="camDefault"
    else host.world.zoom,now.camMax)
  "lootMin":host.hud.minimum=int(now.lootMin)
  "salvage":
   if host.mode=="battle" and host.s.status==0 and host.s.leader!=null:
    var q=null if now.salvage<0 else int(now.salvage)
    if host.s.items.auto!=q:host.order({"op":"gear","cmd":{"act":"auto","q":q}})
  _:
   if BUSES.has(id):AudioServer.set_bus_volume_linear(AudioServer.get_bus_index(BUSES[id]),now[id])

static func picture()->void:
 var q:Dictionary=STEPS[step]
 var view:Viewport=host.get_viewport()
 view.scaling_3d_mode=Viewport.SCALING_3D_MODE_BILINEAR if q.scale==1. else Viewport.SCALING_3D_MODE_FSR
 view.scaling_3d_scale=q.scale
 view.msaa_3d=q.msaa
 RenderingServer.directional_shadow_atlas_set_size(q.shadow,
  ProjectSettings.get_setting("rendering/lights_and_shadows/directional_shadow/16_bits",true))
 RenderingServer.directional_soft_shadow_filter_set_quality(q.soft)
 land()

# A new map brings its own environment, grass and weather.
static func land()->void:
 if not host.world or not host.world.field:return
 var q:Dictionary=STEPS[step]
 var f=host.world.field
 f.env.ssao_enabled=q.ssao
 # Fog as weather is part of the map, so it stays at every level.
 f.env.volumetric_fog_enabled=q.mist or f.sky==3
 f.thin()

# How many game pixels a layout unit covers. Menus already fill the window, so there it only shrinks.
static func scale()->void:
 var k:float=now.uiScale if host.mode=="battle" else minf(now.uiScale,1.)
 var pane:Window=host.get_window()
 if not is_equal_approx(pane.content_scale_factor,k):pane.content_scale_factor=k

static func tint(role:String)->Color:
 return Color(PALETTES[now.palette][role])

static func grade(i:int,plain:Color)->Color:
 return plain if now.palette=="off" else Color(PALETTES[now.palette].grades[i])

static func marks()->void:
 if not host.sim or not host.world:return
 var p:Dictionary=PALETTES[now.palette]
 var bytes:=func(s:String)->Array:
  var c:=Color(s)
  return [c.r8,c.g8,c.b8]
 host.sim.style(JSON.stringify({"friend":bytes.call(p.friend),"foe":bytes.call(p.foe)}))
 host.world.signs.paint(now.palette,CHOICES.hpBars.find(now.hpBars))

# Automatic quality: two seconds of late frames go one step down, ten easy ones go back up.
static func watch(delta:float)->void:
 if now.gfx!="auto" or delta>.2:return
 slow=slow+delta if delta>1./50. else maxf(0.,slow-delta*2.)
 quick=quick+delta if delta<1./90. else 0.
 var to:=step
 if slow>2.:to=mini(step+1,STEPS.size()-1)
 elif quick>10.:to=maxi(step-1,0)
 if slow>2. or quick>10.:
  slow=0.
  quick=0.
 if to==step:return
 step=to
 picture()

static func row_of(id:String)->Array:
 for row in KEYS:
  if row[0]==id:return row
 return []

static func key(id:String)->int:
 return keys.get(id,row_of(id)[3])

static func name_of(code:int)->String:
 if Words.english and code in [KEY_UP,KEY_DOWN,KEY_LEFT,KEY_RIGHT]:return OS.get_keycode_string(code)
 if NAMES.has(code):return NAMES[code]
 if code>=KEY_KP_0 and code<=KEY_KP_9:return "Num%d"%(code-KEY_KP_0)
 return OS.get_keycode_string(code)

# What a button or a tooltip shows for an action.
static func label(id:String)->String:
 return name_of(key(id))

# The place on the board counts, whatever letters the system's layout puts there. Test scripts send only a name.
static func code_of(e:InputEventKey)->int:
 return e.physical_keycode if e.physical_keycode!=0 else e.keycode

static func action_of(e:InputEventKey)->String:
 var code:=code_of(e)
 for row in KEYS:
  if key(row[0])==code:return row[0]
 if code==KEY_KP_ADD:return "faster"
 return "slower" if code==KEY_KP_SUBTRACT else ""

static func held(id:String)->bool:
 return Input.is_physical_key_pressed(key(id))

# Returns "fixed" for a key that never changes hands, else the action that took the old key in exchange.
static func bind(id:String,code:int)->String:
 if code<=0 or code in FIXED:return "fixed"
 var old:=key(id)
 var other:=""
 for row in KEYS:
  if row[0]!=id and key(row[0])==code:other=row[0]
 give(id,code)
 if other!="":give(other,old)
 store()
 return other

static func give(id:String,code:int)->void:
 if row_of(id)[3]==code:keys.erase(id)
 else:keys[id]=code

# JSON reads every number as a fraction. The core wants whole ones where it counts things.
static func whole(v):
 if v is float and v==floorf(v):return int(v)
 if v is Array:return v.map(func(x):return whole(x))
 if v is Dictionary:
  var out:={}
  for k in v:out[k]=whole(v[k])
  return out
 return v

static func wire(options:Dictionary)->String:
 var out:={}
 for k in ["waves","firstWave","incomeMul","zombieHp","lootRate","horde","allies","endless","land"]:
  if options.has(k):out[k]=options[k]
 return JSON.stringify(whole(out))

static func ensure_bus(id:String)->void:
 if AudioServer.get_bus_index(id)<0:
  AudioServer.add_bus()
  AudioServer.set_bus_name(AudioServer.bus_count-1,id)
