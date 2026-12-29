# Transient notifications come through the existing event stream. The simulation owns streak time and strength.
extends "res://console/herald.gd"
var dispatches:=[]
var honours:=[]
var honour_at:=0

func reset_reports()->void:
 seen.clear()
 clear_events()
 dispatches.clear()
 honours.clear()
 honour_at=0
 chronicle_open=false

func read_reports()->void:
 for event in dispatches:
  match event.kind:
   "father","unsealed","lair","calamity","march","due","woken":chapter_news(event)
   "night":
    var rows:=night_rows()
    if event.row>=rows.size():continue
    var omen:Dictionary=rows[event.row]
    if event.dawn:say(omen.clear,"good")
    else:
     var extra:=tr("（{0} 只）").format([int(event.count)]) if event.count>0 else ""
     say(omen.title+" · "+omen.text+extra,"warn")
   "mutation":
    var d:Dictionary=rules.colony.mutations.rows[event.row]
    say(tr("尸潮变异 · {0}，{1}").format([d.name,d.tip]) if event.ready else tr("尸潮开始研究{0}").format([d.name]),"warn")
   "artifact":
    var name_text:String=rules.stores.artifacts[event.hero].name
    var where:=tr("已装备") if event.slot<6 else tr("已放入背包，装备后生效")
    say(tr("合成神器 · {0}，{1}").format([name_text,where]),"good")
    honours.append(["artifact",tr("英雄神器"),name_text,where])
   "domain":
    var domains:=realm_rows()
    if event.row>=domains.size():continue
    var d:Dictionary=domains[event.row]
    var name_text:String=domain_name(d)
    var reward:=boon_line(d.id,state.console.realms[event.row][5])
    scout(tr("拿下{0} · {1}，获得 {2} 金币").format([name_text,reward,int(event.gold)]),"good",Vector2(d.x,d.z))
    honours.append(["domain",tr("领地祝福"),name_text,reward])
   "streak":
    var level:Dictionary=rules.dispatch.streak.tiers[event.tier]
    var effect:=tr("全军伤害 +{0}%").format([roundi(level.dmgMul*100.)])
    say(tr("{0} 连杀 · {1}，{2}").format([int(event.kills),level.name,effect]),"good")
    if not honours.is_empty() and honours.back()[0]=="streak":
     honours.pop_back()
     if honours.is_empty():honour_at=0
    honours.append(["streak",tr("{0} 连杀").format([int(event.kills)]),level.name,effect])
   "growth","weapon":
    var blade:bool=event.kind=="weapon"
    var skill:String=rules.stores.awakening[event.hero].name if blade else rules.stores.growth.name
    var label:=tr("武器觉醒") if blade else tr("成长觉醒")
    var effect:=tr("武器强化 +{0}").format([int(rules.stores.upgrade.max)]) if blade else tr("成长满级 · {0} 层").format([
     int(rules.stores.growth.cap)])
    say(tr("{0} · {1}，{2}").format([label,skill,effect]),"good")
    honours.append([event.kind,label,skill,effect])
 if honours.size()>6:honours=honours.slice(-6)
 dispatches.clear()

func report_labels()->void:
 if not state.trial and not state.heavy and state.console.fronts!=null:
  middle()
  var brief:Dictionary=state.console.fronts
  var x:=638. if brief.rows.size()>1 else 716.
  var rows:=night_rows()
  for j in brief.omens:
   if j>=rows.size():continue
   var e:Dictionary=rows[j]
   var text_w:=width_of(e.title,14,title)
   var box:=Rect2(x-text_w-35.,49.,text_w+35.,25.)
   well(box)
   rim(box,Color(WARM,.56))
   jewel(box.position.x+12.,61.,4.,WARM)
   tx(e.title,box.position.x+23.,61.,14,TITLE,title)
   note("block",box,[{"t":tr("第 {0} 夜 · {1}").format([int(brief.dusk),e.title]),"lines":[e.text]}])
   x=box.position.x-6.
  var y:=52.
  for row in brief.rows:
   var words:=""
   if row.active:words=tr("{0}路来袭 · {1}").format([march_sides(row.roads),tr(row.title)])
   elif row.next!=null and row.next.warn:words=road_note(row.next)
   if words=="":continue
   var p:=960. if brief.rows.size()>1 else 883.
   var length:=width_of(words,13,title)+26.
   across(Rect2(p,y,length,24),Color("#160906f5"),Color("#16090646"))
   draw_rect(Rect2(p,y,2,24),EMBER if row.active else WARM)
   tx(words,p+10.,y+12.,13,LIGHT,title)
   y+=28.
 if state.status!=0 or chronicle_open or deputy_open:return
 var chain=state.console.streak
 if chain!=null:
  right_side()
  var right:=1154. if state.company.multiple else 1588.
  var box:=Rect2(right-178.,51,178,66)
  var name_text:=tr("连杀蓄势中")
  var ink:=TITLE
  if chain.tier!=null:
   name_text=tr("{0} · 伤害 +{1}%").format([rules.dispatch.streak.tiers[chain.tier].name,roundi((chain.power-1.)*100.)])
   ink=WARM
  well(box)
  rim(box,Color(ink,.52))
  var x:=box.get_center().x
  tx(tr("{0} 连杀").format([int(chain.count)]),x,70,24,ink,brush,true)
  tx(name_text,x,94,13,INK,title,true)
  bar(Rect2(box.position.x+8,106,162,4),chain.left/chain.span,ink)
  note("block",box,[{"t":tr("连杀狂热"),"sub":tr("还剩 {0} 秒").format(["%.1f"%(chain.left*.05)]),"lines":[tr("继续击杀可延长连杀时间")],
   "rows":rules.dispatch.streak.tiers.map(func(t):return [tr("{0} · {1} 杀").format([t.name,int(t.kills)]), \
    tr("伤害 +{0}%").format([roundi(t.dmgMul*100.)])])}])
 honour_banner()

func honour_banner()->void:
 seat(0,0)
 if honours.is_empty() or game.dialog:return
 var now:=Time.get_ticks_msec()
 if honour_at==0:honour_at=now
 var progress:float=(now-honour_at)/3100.
 if progress>=1.:
  honours.pop_front()
  honour_at=0
  again()
  return
 if game.qa:progress=.4
 var a:=clampf(minf(progress/.10,(1.-progress)/.22),0.,1.)
 var row:Array=honours.front()
 var x:=wide*.5
 var y:=tall*(.476 if not herald.is_empty() else .317)+10.*(1.-a)
 var ink:=Color("#ffd486",a) if row[0]!="streak" else Color("#ffae5b",a)
 var dark:=Color(.055,.025,.012,.85*a)
 for i in 2:
  across(Rect2(x+(i-1)*252.,y-54.,252.,113.),Color(dark,0.) if i==0 else dark,dark if i==0 else Color(dark,0.))
 var half:=width_of(row[1],14,title)*.5+13.
 across(Rect2(x-half-70.,y-35,70.,1),Color(ink,0.),ink)
 across(Rect2(x+half,y-35,70.,1),ink,Color(ink,0.))
 tx(row[1],x,y-35.,14,Color(INK,a),title,true)
 tx(row[2],x,y,43,ink,brush,true)
 tx(row[3],x,y+38.,15,Color(LIGHT,a),title,true)
 again()

func doom_name(form:int)->String:
 return rules.units[Ids.lord_kind(form)].name

func doom_names(bits:int)->Array:
 var words:=[]
 for i in rules.unsealed.seal.sites.size():
  if bits&(1<<i):words.append(doom_name(i))
 return words

func chapter_news(event:Dictionary)->void:
 var chapter:Dictionary=state.get("chapter",{})
 var rows:Array=chapter.get("rows",[])
 var names:Array=doom_names(event.get("bits",31))
 var i:=int(event.get("row",0))
 var a:Dictionary=rows[i] if i<rows.size() else {}
 var at:Variant=Vector2(a.at[0],a.at[1]) if a.get("at")!=null else null
 var den:String=rules.buildings[rules.unsealed.seal.sites[i].site].name
 match event.kind:
  "father":
   father_news(event,chapter,names)
  "unsealed":
   if not event.by_father:
    say(tr("苍翼龙皇陨落，五大灾厄的封印已断"),"bad")
    proclaim(tr("苍翼龙皇陨落"),tr("封印已断"),names)
  "lair":
   if event.up:
    if event.rebuilt:say(tr("尸潮重建了{0}").format([den]),"warn",at)
   elif event.gold>0:say(tr("{0}已毁，{1}的培育中断！+{2} 金币").format([den,doom_name(i),int(event.gold)]),"good")
   elif event.gold==0:say(tr("摧毁了{0}").format([den]),"good")
  "due":
   at=null
   var soon:bool=event.left==rules.unsealed.breed.told.back()
   for j in rows.size():
    if int(event.bits)&(1<<j) and rows[j].nest!=null:
     var p:=Vector2(rows[j].nest[0],rows[j].nest[1])
     if at==null:at=p
     alarms.append([p,state.step])
   say(tr("{0}将在 {1} 秒内出世").format([tr("、").join(names),int(event.left)]),"bad" if soon else "warn",at)
  "calamity":
   if event.born:
    say(tr("{0}冲出{1}！").format([doom_name(i),den]),"bad",at)
    proclaim(tr("灾厄出世"),doom_name(i),[])
   else:
    var bounty:=tr("  +{0} 金币").format([int(event.gold)]) if event.gold>0 else ""
    say(tr("{0}倒下了！{1}").format([doom_name(i),bounty]),"good")
    if chapter.get("active",0)>0:say(tr("其余灾厄陷入遗怒，暂避锋芒"),"warn")
  "woken":
   say(tr("{0}觉醒为{1}！").format([doom_name(i),doom_name(event.form)]),"bad",at)
   proclaim(tr("灾厄觉醒"),doom_name(event.form),[])
  "march":
   say(tr("{0} 位灾厄分路合围，直扑孤城！").format([names.size()]) if names.size()>1 else tr("灾厄离巢，直扑孤城！"),"bad")
   proclaim(tr("灾厄合围"),tr("灾厄攻城"),names)

func father_news(event:Dictionary,chapter:Dictionary,names:Array)->void:
 match int(event.stage):
  0:say(tr("哀恸天父出战！"),"bad")
  1:say(tr("哀恸天父陷入狂怒"),"bad")
  2:say(tr("哀恸天父跪下了。时间正在倒流……"),"warn")
  3:
   var words:=tr("天父逆转时间，被毁的巢穴重新立起") if chapter.get("restored",false) else tr("天父逆转时间，五大灾厄挣脱封印")
   say(words,"bad")
   proclaim(tr("哀恸天父逆转时间"),tr("封印已破") if state.endless else tr("五灾齐世"),names)
  4:say(tr("哀恸天父化为尘土"),"warn")
