# Detect battle events and record their messages in order.
extends "res://tactics/company.gd"

const HERALD_MS=5600
const RENAMED={"locate":"focus"}
# The key shown in tips and on the card.
func key_of(id:String)->String:
 return "Enter" if id=="messages" else key_text(RENAMED.get(id,id))

# [clock, words, tone, place, whether it belongs to scouting]
var chronicle:=[]
var chronicle_open:=false
var chronicle_page:=0
# Rings on the small map: [place, step].
var alarms:=[]
var seen:={}
var entered:={}
var herald:={}
var roving:=false
var rove_goal:=Vector2.ZERO
var rove_last:=Vector2.ZERO
var rove_at:=0

func say(words:String,tone:="",place=null)->void:
 words=Words.message(words)
 super(words,tone,place)
 if game.mode=="battle":record(words,tone,place)

func record(words:String,tone:String,place,scouting:=false)->void:
 var clock:String=clock_text(game.s.step) if not game.s.is_empty() else "0:00"
 if not chronicle.is_empty() and chronicle.back()[1]==words:chronicle.pop_back()
 chronicle.append([clock,words,tone,place,scouting])
 if chronicle.size()>100:chronicle.pop_front()

func scout(words:String,tone:String,place)->void:
 super.say(words,tone,place)
 record(words,tone,place,true)

func proclaim(kicker:String,head:String,kinds:Array,filler:="",won:=false)->void:
 herald={"kicker":kicker,"title":head,"kinds":kinds,"filler":filler,"won":won,"start":Time.get_ticks_msec()}

func alarm(p:Vector2,words:String)->void:
 for a in alarms:
  if state.step-a[1]<160 and p.distance_to(a[0])<22.:return
 alarms.append([p,state.step])
 if alarms.size()>6:alarms.pop_front()
 scout(words,"bad",p)

func snapshot()->Dictionary:
 var forts:={}
 for b in state.sites:
  if b.own:forts[b.id]=[b.k,b.hp,b.max,Vector2(b.x,b.z),b.repair]
 return {"step":state.step,"wave":state.wave,"next":state.next,"night":state.night,"forts":forts,"posts":state.outposts,
  "realms":state.console.realms,"king":state.console.king,"fronts":state.console.fronts,"deaths":state.deaths,
  "waking":state.war.actors.filter(func(a):return rules.war.forms[a.form].clips[a.clip].key in WAKES).map( \
   func(a):return a.id),
  "level":state.leader.level if state.leader!=null else 0,"alive":state.leader!=null and state.leader.id!=0}

func watch_events()->void:
 if not seen.is_empty() and seen.step==state.step:return
 var was:=seen
 seen=snapshot()
 # A new match, a loaded one or a rewind starts a new account.
 if was.is_empty() or state.step<was.step or state.step>was.step+400:
  clear_events()
  roving=false
  return
 tell_waves(was)
 tell_forts(was)
 tell_realms(was)
 tell_lords(was)
 var h=state.leader
 if h!=null and was.level>0:
  var who:String=rules.units[h.k].name
  if h.level>was.level:say(tr("{0}升到了 {1} 级").format([who,int(h.level)]),"good",Vector2(h.x,h.z))
  if was.alive and h.id==0:say(tr("{0}阵亡了，可在英雄祭坛复活").format([who]),"bad")

# The clips in which one of the five begins to become its second form.
const WAKES=["Shroud","Redden"]
func tell_lords(was:Dictionary)->void:
 for a in state.war.actors:
  if a.id not in seen.waking or a.id in was.waking:continue
  var first:String=rules.units[Ids.lords[a.form]].name
  var second:String=rules.units[Ids.lord_kind(5 if a.form==1 else 6)].name
  if state.war.mode!=0:say(tr("{0}觉醒为{1}！").format([first,second]),"bad",Vector2(a.p[0],a.p[1]))
  if game.world!=null and not game.world.muted:game.world.scape.cue("cue-wake",Vector3(game.world.focus.x,
   game.world.elevation(game.world.focus),game.world.focus.y),"room")

func tell_waves(was:Dictionary)->void:
 var brief=state.console.fronts
 if brief==null or was.fronts==null or state.trial or state.heavy:return
 for i in mini(brief.rows.size(),was.fronts.rows.size()):
  var row:Dictionary=brief.rows[i]
  var before:Dictionary=was.fronts.rows[i]
  if row.wave>before.wave:
   var heading:=tr("最终尸潮") if row.last else tr("第 {0} 波").format([int(row.wave)])
   say(tr("{0} · {1}从{2}面来袭，{3} 只").format([heading,tr(row.title),march_sides(row.roads),int(row.size)]),
    "bad" if row.last else "warn")
  elif row.next!=null and row.next.warn and before.next!=null and not before.next.warn:
   say(tr("第 {0} 波 · {1}将在 {2} 秒后来袭，{3}").format([int(row.next.wave),tr(row.next.title),ceili(row.left*.05),
    road_note(row.next)]),"warn")
 if brief.dusk!=null and brief.dusk!=was.fronts.dusk:
  var warning=null
  for front in was.fronts.rows:
   if front.next!=null and front.next.wave==brief.dusk:
    warning=front.next
    break
  if warning!=null:
   var kinds:=[]
   for k in warning.kinds:kinds.append(rules.units[k[0]].name)
   var tag:=tr("最终尸潮") if warning.last else tr("第 {0} 波").format([int(warning.wave)])
   proclaim(tr("夜幕降临 · {0}").format([tag]),tr(warning.title),kinds,tr("混在尸群中") if not kinds.is_empty() else "")
   say(tr("最后的长夜降临了……") if warning.last else tr("夜幕降临，尸群更快更凶，视野缩小"),"warn")
 if was.night and not state.night:say(tr("天亮了，趁白天清剿野怪营地"),"good")
 if was.king==null and state.console.king!=null and state.console.king.k!=rules.unsealed.hell.father:say(tr("尸王出现了！"),
  "warn",Vector2(state.console.king.p[0],state.console.king.p[1]))

func tell_forts(was:Dictionary)->void:
 for id in was.forts:
  var b:Array=was.forts[id]
  if not seen.forts.has(id):
   # A building the player takes down goes at any health. One that falls was nearly gone.
   if b[1]<b[2]*.25 and id!=removing:scout(tr("{0}被摧毁").format([rules.buildings[b[0]].name]),"warn",b[3])
  elif seen.forts[id][1]<b[1]-1.:alarm(b[3],tr("{0}正在遭到攻击").format([rules.buildings[b[0]].name]))
var removing:=0

func tell_realms(was:Dictionary)->void:
 var rows:Array=map_view.field.monuments.rows if map_view.field.monuments else []
 for i in mini(rows.size(),mini(was.posts.size(),state.outposts.size())):
  var own:=int(state.outposts[i][0])
  var before:=int(was.posts[i][0])
  var p:=Vector2(rows[i].x,rows[i].z)
  if own==1 and before==0:scout(tr("打开了{0}").format([rows[i].name]) if rows[i].kind=="cache" \
   else tr("占领了{0}").format([rows[i].name]),"good",p)
  elif own==0 and before==1:scout(tr("{0}被夺走了").format([rows[i].name]),"warn",p)
 var realms:=realm_rows()
 for i in mini(realms.size(),was.realms.size()):
  var d:Dictionary=realms[i]
  var now:Array=state.console.realms[i]
  var name_text:String=REALMS[d.id][0]
  if now[2] and not entered.has(i):
   entered[i]=true
   scout(tr("进入{0}的外围，当地野怪守着这里").format([name_text]) if d.march else tr("进入{0}，{1}在领地最深处").format(REALMS[d.id]),
    "warn",Vector2(d.x,d.z))

func clear_events()->void:
 chronicle.clear()
 alarms.clear()
 entered.clear()
 herald.clear()
