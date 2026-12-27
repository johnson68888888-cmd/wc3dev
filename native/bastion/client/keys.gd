# Which key does what, and how the mouse and the camera answer. Everything that reads a key asks this table.
# The settings page writes `keys` and `now`. Digits, Esc, Backspace, Tab, Enter, Alt, F4 to F8 and F11 are fixed.
extends RefCounted
# Action, group, name, key.
const KEYS=[["move","unit","移动",KEY_M],["assault","unit","攻击",KEY_A],["stop","unit","停止",KEY_S],["hold","unit","保持",KEY_H],
 ["patrol","unit","巡逻",KEY_P],["hero","unit","选中英雄",KEY_F1],["all","unit","全部士兵",KEY_F2],["idle","unit","闲置士兵",KEY_PERIOD],
 ["deputy","unit","副官接管",KEY_J],["sweep","unit","英雄拾取周围装备",KEY_I],
 ["skill0","hero","",KEY_Q],["skill1","hero","",KEY_W],["skill2","hero","",KEY_E],["skill3","hero","",KEY_D],["skill4","hero","",KEY_R],
 ["learn","hero","按住加技能点",KEY_O],["drink0","hero","消耗品 1",KEY_KP_7],["drink1","hero","消耗品 2",KEY_KP_8],["drink2","hero","消耗品 3",KEY_KP_9],
 ["inventory","hero","装备与背包",KEY_F9],
 ["tab0","build","建造菜单",KEY_B],["repair","build","修理",KEY_T],["upgrade","build","升级",KEY_U],["remove","build","拆除",KEY_DELETE],
 ["train0","build","训练兵种 1",KEY_Z],["train1","build","训练兵种 2",KEY_X],["train2","build","训练兵种 3",KEY_G],["train3","build","训练兵种 4",KEY_Y],
 ["academy","build","城防与科技",KEY_F3],
 ["camUp","sys","镜头上移",KEY_UP],["camDown","sys","镜头下移",KEY_DOWN],["camLeft","sys","镜头左移",KEY_LEFT],["camRight","sys","镜头右移",KEY_RIGHT],
 ["turnLeft","sys","镜头左转",KEY_C],["turnRight","sys","镜头右转",KEY_V],["home","sys","回基地",KEY_SPACE],["focus","sys","镜头聚焦选中",KEY_F],
 ["skip","sys","提前来袭",KEY_N],["pause","sys","暂停",KEY_QUOTELEFT],["faster","sys","加快速度",KEY_EQUAL],["slower","sys","减慢速度",KEY_MINUS],
 ["save","sys","快速存档",KEY_K],["load","sys","快速读档",KEY_L],["north","sys","镜头复位",KEY_HOME],["bare","sys","隐藏界面",KEY_F10]]
const ALSO={KEY_PAUSE:"pause",KEY_KP_ADD:"faster",KEY_KP_SUBTRACT:"slower"}
# A building may train more kinds than there are plain keys. The rest take Shift.
const MUSTER=[KEY_Y,KEY_G,KEY_Z,KEY_X,KEY_C,KEY_Q,KEY_W,KEY_E,KEY_R,KEY_D,KEY_A,KEY_V,KEY_B,KEY_N,KEY_F,KEY_T,KEY_U]
const DEFAULTS={"camSpeed":1.,"mouseSens":1.,"camMax":130.,"camDefault":42.,"lockMouse":false,"hpBars":"hurt"}
const BARS=["hurt","always","hero"]
const CAM_LOW=14.
const CAM_HIGH=180.
static var keys:={}
static var now:Dictionary=DEFAULTS.duplicate()

static func of(id:String):return now[id]

static func key(id:String)->int:
 if keys.has(id):return keys[id]
 for row in KEYS:
  if row[0]==id:return row[3]
 return 0

# The place on the board counts, whatever letters the system's layout puts there. Test scripts send only a name.
static func code_of(e:InputEventKey)->int:
 return e.physical_keycode if e.physical_keycode!=0 else e.keycode

static func action_of(e:InputEventKey)->String:
 var code:=code_of(e)
 for row in KEYS:
  if key(row[0])==code:return row[0]
 return ALSO.get(code,"")

static func held(id:String)->bool:
 return Input.is_physical_key_pressed(key(id))

# Which of the kinds a building trains this key asks for, or -1.
static func recruit(e:InputEventKey)->int:
 if e.shift_pressed:
  var i:=MUSTER.find(code_of(e))
  return i+4 if i>=0 else -1
 var id:=action_of(e)
 return int(id.right(1)) if id.begins_with("train") else -1
