# One order switches the whole grade. The core reports the pilot and the exceptions separately.
extends "res://tactics/board.gd"
const DUTIES=["economy","city","recruit","hero","army"]
@onready var TITLES:=[tr("经济"),tr("建城"),tr("招兵"),tr("英雄"),tr("军事")]
@onready var TASKS:=[tr("建造民居、伐木场与仓库"),tr("修理建筑，布置塔、器械和城墙"),tr("招募、研究与专精"),tr("召唤、战斗、装备与补给"),tr("侦察、集结、占点与支援盟友")]
@onready var LEVELS:=[tr("关"),"L1","L2","L3","L4"]
@onready var LEVEL_NAMES:=[tr("关闭副官"),tr("L1　勤务官"),tr("L2　蓝图规划师"),tr("L3　城建副官"),tr("L4　全托管")]
@onready var LEVEL_HINTS:=[tr("自己管理城建和军队。英雄托管单独开启。"),tr("自动修理、原址重建，训练时人口将满就补造民居。"),
 tr("包含勤务官职责，按你绘制的蓝图依次施工。"),tr("自动发展经济、布防、研究和募兵。你指挥部队，英雄托管可单独开启。"),tr("城建、军队和英雄全部托管。全托管超过半局，不计成就和最佳成绩。")]
var deputy_open:=false
var drafting:=false

func deputy_live()->bool:
 return not (state.heavy or state.trial or state.war.mode!=0 or state.company.watch)

func set_deputy(level:int)->void:
 game.order({"op":"deputy","level":level,"on":true} if level else {"op":"deputy","on":false})
 if level<2 and drafting:game.controls.cancel()

# One groove with a cell per choice: [id, label, width, help]. Only the chosen one stands out.
func segments(x:float,rows:Array,chosen:int,font:Font=body)->float:
 var w:=0.
 for r in rows:w+=r[2]
 draw_rect(Rect2(x,6,w,26),Color(.03,.027,.024,.9))
 rim(Rect2(x-1,5,w+2,28),Color(GOLD,.28))
 for i in rows.size():
  var r:Array=rows[i]
  var box:=Rect2(x,6,r[2],26)
  note(r[0],box,[r[3]])
  var hot:=box.has_point(pointer)
  if i==chosen:plate(box,hot,true)
  elif hot:draw_rect(box,Color(1.,.9,.7,.08))
  if i>0:draw_rect(Rect2(x,7,1,24),Color(GOLD,.16))
  tx(r[1],box.get_center().x,19,12,LIGHT if i==chosen else (INK if hot else FAINT),font,true)
  x+=r[2]
 return x

# The strip ends at `right`.
func deputy_controls(right:=1277.)->void:
 if not deputy_live():return
 right_side()
 var name_w:=maxf(33.,width_of(tr("副官"),13,title)+7.)
 var x:=right-197.-name_w
 strip(x,right-x)
 tx(tr("副官"),x+9,18,13,WARM,title)
 x+=name_w-33.
 var level:=int(state.aide.level)
 segments(x+42,range(5).map(func(i):return ["aide%d"%i,LEVELS[i],30.,{"t":LEVEL_NAMES[i],"lines":[LEVEL_HINTS[i]]}]), \
  level,title)
 var more:=Rect2(x+199,7,23,24)
 note("deputy",more,[{"t":tr("副官设置"),"lines":[tr("规划城防、设置风格与资源保留、管理接管的单位")]}])
 plate(more,more.has_point(pointer),deputy_open)
 var c:=more.get_center()
 draw_polyline(PackedVector2Array([c+Vector2(-4,-2),c+Vector2(0,2.5),c+Vector2(4,-2)]),LIGHT if deputy_open else INK,
  1.4,true)
 if not deputy_open:return
 deputy_panel(right,level)

func deputy_panel(right:float,level:int)->void:
 var a:Dictionary=state.aide
 var policy:Dictionary=rules.deputy
 var l:=minf(right+170.,1590.)-421.
 var box:=Rect2(l,48,421,401)
 frame(box)
 note("block",box)
 l+=15.
 tx(LEVEL_NAMES[level] if level>=0 else tr("自定职责"),l,71,16,TITLE,title)
 tx(tr("接管中  {0}").format([int(a.held.size())]),l+240.,71,12,WARM if not a.held.is_empty() else DIM)
 chip("hand_all",tr("全部交还"),Rect2(l+316,59,75,24),false,[tr("交还所有接管的单位和建筑")],not a.held.is_empty())
 rule(l,93,391)
 var styles:Array=policy.styles
 aide_row(tr("风格"),"style",l,115,styles.map(func(s):return s.name),styles.map(func(s):return s.id).find(a.style),
  tr("影响防线、兵种配比和首次召唤的英雄"))
 aide_row(tr("预留金木"),"keep",l,150,policy.keeps.map(func(v):return "%d / %d"%[v.gold,v.wood]),a.keep,
  tr("这笔金币和木材留给你使用"))
 aide_row(tr("英雄留金"),"reserve",l,185,policy.privateGold.map(func(n):return str(int(n))),
  policy.privateGold.find(a.reserve),
  tr("城建副官和全托管会预留这笔金币，与预留金木取较高值"))
 var times:Array=policy.delays.map(func(v):return tr("默认") if str(v)=="default" else (tr("手动") if str(v)=="never" \
  else tr("{0}秒").format([int(v)])))
 var idle:Dictionary=policy.idle
 aide_row(tr("空闲交还"),"delay",l,220,times,policy.delays.find(a.delay),
  tr("默认等待 {0} 秒，英雄 {1} 秒，建筑 {2} 秒。手动模式只在你交还时恢复托管。").format([int(idle.soldier),int(idle.hero),int(idle.building)]))
 rule(l,242,391)
 tx(tr("英雄"),l,264,12,TITLE,title)
 chip("duty3",tr("英雄托管  {0}").format([(tr("开") if a.pilot else tr("关"))]),Rect2(l+77,251,150,26),a.pilot,
  [{"t":tr("英雄托管"),"lines":[tr("自动战斗、加点、补给、拾取和复活。"),tr("全托管期间保持开启，退出后恢复上次设置。")]}],level!=4)
 chip("hand_choose",tr("代选英雄  {0}").format([(tr("开") if a.choose else tr("关"))]),Rect2(l+234,251,157,26),a.choose,
  [{"t":tr("代选英雄"),"lines":[tr("允许全托管时按风格选择并首次召唤英雄。")]}])
 tx(tr("蓝图  {0}").format([int(a.plans.size())]),l,299,12,TITLE,title)
 chip("plan_edit",tr("绘制"),Rect2(l+77,286,95,26),drafting,[tr("选择建筑绘制蓝图，右键抹去单段")],a.tier>=2)
 chip("plan_suggest",tr("建议防线"),Rect2(l+178,286,104,26),false,[tr("在已探索领地中推荐一段防线")],a.tier>=2 and not a.reviewing)
 chip("plan_adopt",tr("确认施工"),Rect2(l+288,286,103,26),a.reviewing,[tr("确认后按蓝图顺序施工")],a.reviewing and a.tier>=2)
 tx(plan_message(a),l,330,11,LIGHT if a.reviewing else DIM)
 rule(l,349,391)
 tx(tr("逐项委派"),l,369,12,TITLE,title)
 for i in DUTIES.size():
  chip("duty%d"%i,TITLES[i],Rect2(l+77.+i*63.4,357,58,25),state.deputy[i],
   [{"t":TITLES[i],"lines":[TASKS[i]]}],i!=3 or level!=4)
 tx(tr("按 {0} 接管或交还所选对象，直接下令也会接管。").format([game.hud.key_of("deputy")]),l,411,11,DIM)
 tx(tr("保留  {0} 金  {1} 木").format([int(a.gold),int(a.wood)]),l,431,11,WARM)

func aide_row(head:String,id:String,l:float,y:float,labels:Array,pick:int,hint:String)->void:
 tx(head,l,y,12,TITLE,title)
 var span:=320./labels.size()
 for i in labels.size():
  chip("pref_%s_%d"%[id,i],labels[i],Rect2(l+77+i*span,y-13,span-6,26),i==pick,[{"t":head,"lines":[hint]}])

func plan_message(a:Dictionary)->String:
 if a.tier<2:return tr("L2 起可规划蓝图，L3 起自主扩建。")
 if a.reviewing:return tr("防线待确认。可先绘制或抹去部分蓝图。")
 if a.level<2:return tr("蓝图已保留，开启 L2 以上副官后施工。")
 return tr("绘制不扣资源。副官会等到地块可用、物资充足再动工。")

# The console always leaves the top of the order grid free for selection-specific controls.
func personal_orders()->void:
 if not deputy_live():return
 var a:Dictionary=state.aide
 if drafting:
  frame(Rect2(932,575,611,42))
  tx(tr("蓝图  {0}").format([int(a.plans.size())]),946,596,13,TITLE,title)
  tx(tr("选建筑后拖动绘制，右键抹去，Esc 退出"),1033,596,12,INK)
  chip("plan_adopt",tr("确认施工"),Rect2(1354,583,92,26),a.reviewing,[],a.reviewing)
  chip("plan_end",tr("完成绘制"),Rect2(1452,583,81,26))
  return
 var n:int=a.units.size()+a.sites.size()
 if n==0 and a.medics.is_empty():return
 var x:=1542.
 if not a.medics.is_empty():
  x-=125.
  chip("hand_heal",tr("自动治疗  {0}").format([(tr("开") if a.healing else tr("关"))]),Rect2(x,587,125,28),a.healing,
   [{"t":tr("自动治疗"),"lines":[tr("控制选中的战地牧师和象牙女祭司。")]}])
  x-=7.
 if n>0:
  var left:=""
  if n==1 and a.manual==1:
   for row in a.held:
    if (a.units.has(row[0]) or a.sites.has(row[0])) and row[1]!=null:left=tr("  {0} 秒").format([int(row[1])])
  var help:=[{"t":tr("接管或交还"),"key":game.hud.key_of("deputy"),"lines":[tr("已接管 {0} / {1}").format([
   int(a.manual),int(n)]),tr("直接下令也会接管，空闲后按副官设置交还。")]}]
  if a.manual>0:
   x-=137.
   chip("hand_give",tr("交还副官{0}").format([left]),Rect2(x,587,137,28),true,help)
  if a.manual<n:
   x-=107.
   chip("hand_take",tr("亲自接管"),Rect2(x,587,102,28),false,help)

# Orders in the queue are not world objects. Draw their footprints only while planning or reviewing.
func plan_marks()->void:
 if not deputy_live():return
 var a:Dictionary=state.aide
 if not drafting and not deputy_open and not a.reviewing:return
 seat(0,0)
 var ink:=LIGHT if a.reviewing else UP
 var index:=0
 for plot in a.plans:
  index+=1
  var p:=Vector2(plot.p[0],plot.p[1])
  var center:Vector2=map_view.pixel(p,.2)
  if center.x< -60 or center.x>wide+60 or center.y< -40 or center.y>tall-222:continue
  var half:Vector2=game.hud.dims(rules.buildings[plot.k],plot.vertical)*.5
  var corners:=PackedVector2Array()
  for dir in [Vector2(-1,-1),Vector2(-1,1),Vector2(1,1),Vector2(1,-1)]:
   corners.append(map_view.pixel(p+dir*half,.12))
  draw_colored_polygon(corners,Color(ink,.22))
  corners.append(corners[0])
  draw_polyline(corners,Color(ink,.9),1.4,true)
  if half.x>=1.:
   var b:Dictionary=rules.buildings[plot.k]
   var label:="%d  %s"%[index,b.name]
   var w:=width_of(label,11,body)+12.
   var plate_box:=Rect2(center-Vector2(w*.5,10),Vector2(w,20))
   draw_rect(plate_box,Color.BLACK.lightened(.07))
   rim(plate_box,Color(ink,.8))
   tx(label,center.x,center.y,11,ink,body,true)
