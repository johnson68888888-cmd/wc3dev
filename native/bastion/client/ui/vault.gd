# The launcher keeps a read-only copy of the Rust panel. Profile writes and slot replacement happen in one operation.
extends "res://ui/recordings.gd"
var records:={"codex":[],"ach":[],"paid":[],"shards":0,"tree":[],"vault":[],"trial":0}
var records_read:=false
var records_owner:=0
var account:={}
var archive_note:=""
var vault_drop:=-1
var deposit:=-1
var replacing:=-1
var paid_out:=false
var ledger_failure:=false

func records_path()->String:
 return game.slot.get_base_dir().path_join("qa-records.json") if game.qa else "user://records.json"

func archive_action(msg:Dictionary)->bool:
 if not game.sim:return false
 var answer=JSON.parse_string(game.sim.legacy(JSON.stringify(msg)))
 if not answer is Dictionary or answer.has("error"):
  archive_note=answer.get("error","传承档案无法读取") if answer is Dictionary else "传承档案无法读取"
  say(archive_note,"warn")
  return false
 var last:=records
 account=answer
 records=account.profile
 archive_note=""
 if msg.action in ["collect","settle"]:
  for a in game.catalog.legacy.achievements:
   if records.ach.has(a.id) and not last.ach.has(a.id):say("成就解锁 · "+a.name,"good")
  for page_key in records.paid:
   if not last.get("paid",[]).has(page_key):
    var name_text:String={"legend":"传奇","set":"套装","special":"特殊"}[page_key]
    say("集齐%s图鉴 · 传承碎片 +%d"%[name_text,game.catalog.legacy.codex.reward],"good")
 return true

func read_records()->void:
 if not game.sim:return
 var id:int=game.sim.get_instance_id()
 if records_read and records_owner==id:return
 records_read=true
 records_owner=id
 account={}
 archive_action({"action":"open","path":ProjectSettings.globalize_path(records_path())})

func begin_legacy()->String:
 read_records()
 deposit=-1
 replacing=-1
 paid_out=false
 ledger_failure=false
 if account.is_empty() or not archive_action({"action":"begin"}):return ""
 return "" if account.command==null else account.command

func export_records()->Dictionary:
 read_records()
 return records

func adopt_records(x)->bool:
 read_records()
 if not x is Dictionary:return false
 var fix:=RegEx.new()
 fix.compile("\\.0(?=[,}\\]])")
 return archive_action({"action":"import","data":fix.sub(JSON.stringify(x,"",false,true),"",true)})

func collect(_latest:Dictionary)->void:
 read_records()
 if not account.is_empty():archive_action({"action":"collect"})

func honour(_latest:Dictionary)->void:
 if paid_out:return
 read_records()
 paid_out=true
 if not account.is_empty():ledger_failure=not archive_action({"action":"settle"})

func shard_help()->Array:
 var a:Dictionary=game.catalog.legacy
 return ["传承碎片","每守住一夜 +%d，每击杀 %d 个敌人 +%d"%[a.perNight,a.kills,a.perKills],
  "击败尸王 +%d，赢得战役 +%d"%[a.boss,a.win],"每集齐一页图鉴 +%d，每级试炼对局碎片 +%d%%"%[a.codex.reward,roundi(a.trials.shards*100)]]

func heir_help(g:Dictionary)->Array:
 var d:Dictionary=game.catalog.stores
 var rows:=[game.hud.bare_name(g)]
 var heir=g.get("heir")
 var peak:int=heir.level if heir is Dictionary else int(heir) if heir!=null else int(g.lv)
 rows.append("%s   ·   %s   ·   物品等级 %d"%[d.quality[g.q].grade,d.titles[d.bases[g.base].slot],g.lv])
 if peak>g.lv:rows.append("每次入夜升 1 级，最高 %d 级"%peak)
 for item in g.aff:rows.append(d.affixes[item.k].name+" "+game.hud.amount_text(item.k,item.v))
 if g.skill!=null:rows.append(game.hud.power_text(g.skill))
 if g.leg!=null:rows.append_array(lines_of(game.hud.legend_text(g.leg)))
 if g.set!=null:rows.append(d.sets[g.set[0]].name+" · 第 %d 件"%int(g.set[1]+1))
 if g.grow!=null:rows.append("已累积击杀 %d"%g.grow)
 return rows

func account_total(x:float,y:float)->void:
 var text:=str(int(records.shards))
 var box:=Rect2(x-164,y-18,164,36)
 note("block",box,shard_help())
 var value_w:=width_of(text,23,numbers)
 rtx(text,x,y,23,LIGHT,numbers)
 rtx("传承碎片",x-value_w-12,y,14,TITLE,title)
 jewel(x-value_w-82,y,5,WARM)

func treasury()->void:
 sheet_title("传承宝库","传承装备与天赋")
 if account.is_empty():
  tx(archive_note,955,391,17,EMBER,body,true)
  return
 game.hud.rules=game.catalog
 account_total(1525,71)
 var def:Dictionary=game.catalog.legacy
 var bags:Array=records.vault
 section(389,122,526,"传承仓库","%d / %d"%[bags.size(),def.vaultSlots])
 section(953,122,573,"传承天赋","碎片升级 · 永久生效")
 var pure:bool=account.choice.pure
 for i in int(def.vaultSlots):
  var y:=157.+101.*i
  var box:=Rect2(389,y,526,91)
  var chosen:bool=account.choice.carry==i and not pure
  draw_rect(box,WELL)
  if chosen:across(box,Color(GOLD,.24),Color(GOLD,.035))
  rim(box,GOLD if chosen else Color(GOLD,.25))
  var icon_box:=Rect2(404,y+14,63,63)
  sock(icon_box)
  if i>=bags.size():
   jewel(435.5,y+45,5,TRIM_DIM)
   tx("尚未存入",486,y+35,15,DIM,title)
   tx("战役结束后，可从英雄身上选取一件装备",486,y+58,12,FAINT)
   continue
  var g:Dictionary=bags[i]
  game.hud.glyph(g,icon_box)
  note("block",Rect2(401,y,310,91),heir_help(g))
  var slot:String=game.catalog.stores.titles[game.catalog.stores.bases[g.base].slot]
  tx(fit(game.hud.bare_name(g),215.,17),485,y+32,17,game.hud.grade(g),title)
  tx("%s    ·    等级 %d / %d"%[slot,g.lv,g.heir.level],485,y+60,12,DIM)
  if vault_drop==i:
   pick("vault:drop:%d"%i,"确认舍弃",Rect2(715,y+27,96,36),false,["移出仓库","舍弃后无法找回"])
   pick("vault:cancel","取消",Rect2(819,y+27,81,36))
  else:
   pick("vault:pick:%d"%i,"取消携带" if chosen else "携带",Rect2(715,y+27,96,36),chosen,["新战役携带此装备","仓库保留原件，每局只能带一件"],not pure,14)
   plain_button("vault:ask:%d"%i,"舍弃",Rect2(819,y+27,81,36),["从仓库移除装备"],true,DIM)
 tx("存入后最高为 %d 级，每夜恢复 1 级，直至原等级。"%def.vaultLv,389,482,13,DIM)
 tx("每局可带一件传家宝，开局自动装备。神器不能存入。",389,504,13,DIM)
 var art:=["gold","wood","arm:hero","atk:normal","unit:ranger"]
 for i in def.tree.size():
  var d:Dictionary=def.tree[i]
  var top:int=d.cost.size()
  var y:float=186.+69.*i
  var now:int=records.tree[i]
  var pct_node:bool=d.key in ["heroHp","heroDmg"]
  var step:String="%d%%"%roundi(d.per*100.) if pct_node else str(int(d.per))
  var value:String="%d%%"%roundi(account.talents[i]*100.) if pct_node else str(int(account.talents[i]))
  var help:=["%s · %s"%[d.branch,d.name],"每级 +%s，最高 %d 级"%[step,top]]
  var slot:=Rect2(954,y-17,34,34)
  if i==4:nav_art(art[i],slot)
  else:icon(art[i],slot)
  note("block",Rect2(953,y-30,402,59),help)
  tx(d.name,1002,y-9,15,INK,title)
  tx("%s  ·  每级 +%s"%[d.branch,step],1002,y+13,12,DIM)
  for j in top:
   var sq:=Rect2(1143.+j*23.,y-3.,19.,7.)
   draw_rect(sq,GOLD if j<now else WELL)
   rim(sq,Color(GOLD,.55))
  tx("+ "+value,1282,y,16,LIGHT if now else FAINT,numbers)
  var due=account.cost[i]
  var ready:bool=due!=null and due<=records.shards
  if not ready:help.append("碎片不足" if due!=null else "已满级")
  pick("vault:buy:%d"%i,"升级   %d 碎片"%due if due!=null else "已满级",Rect2(1386,y-18,139,36),false,help,ready,13)
  draw_rect(Rect2(953,y+34,573,1),LINE)
 pick("vault:pure","✓  纯净开局" if pure else "纯净开局",Rect2(953,509,132,32),pure,["只保留所选试炼","本局不带传家宝，也不应用天赋"])
 tx("不带传承装备与天赋，保留所选试炼",1101,525,12,DIM)
 trials_bar()

func trials_bar()->void:
 var d:Dictionary=game.catalog.legacy.trials
 var level:int=account.choice.trial
 section(389,576,1137,"试炼","已解锁 %d / %d"%[records.trial,d.max])
 var gap:=8.
 var width:float=(1137.-gap*d.max)/(d.max+1.)
 var unlock:="在普通或更高难度，以当前最高试炼等级获胜，解锁下一级。"
 for i in int(d.max)+1:
  var label_text:="不启用" if i==0 else "试炼 %d"%i
  var active:bool=i<=records.trial
  var notes:=[label_text]
  for k in ["dark","runners","elites","rush","king"]:
   if d[k].at==i:notes.append(d[k].text)
  if not active:notes.append(unlock)
  option("vault:trial:%d"%i,label_text,Rect2(389+i*(width+gap),614,width,38),level==i,active,notes)
 var effects:Dictionary=account.bonus
 var gain:="僵尸生命 +%d%%    ·    传承碎片 +%d%%    ·    掉落物品等级 +%d（最高 %d 级）"%[roundi(effects.hp*100),roundi(effects.shards*100),level,d.lvCap]
 tx(gain if level>0 else unlock,389,678,14,INK)
 var tags:=["dark","runners","elites","rush","king"]
 for i in tags.size():
  var active:bool=effects.rules[i]
  var row:Dictionary=d[tags[i]]
  var x:=389.+i*229.
  var box:=Rect2(x,703,218,46)
  draw_rect(box,Color(GOLD,.11) if active else Color(WELL,.65))
  rim(box,Color(GOLD,.5 if active else .18))
  jewel(x+17.,726,3.5,WARM if active else TRIM_DIM)
  tx("试炼 %d"%row.at,x+30,717,11,LIGHT if active else FAINT)
  tx(row.text,x+30,735,12,INK if active else DIM)

func menu_act(id:String)->bool:
 if id=="page_legacy":vault_drop=-1
 if not id.begins_with("vault:"):return super.menu_act(id)
 var pieces:=id.split(":")
 var k:=int(pieces[2]) if pieces.size()>2 else -1
 var confirmed:=vault_drop
 vault_drop=-1
 match pieces[1]:
  "ask":vault_drop=k
  "drop":
   if confirmed==k:archive_action({"action":"drop","slot":k})
  "pick":archive_action({"action":"pick","slot":null if account.choice.carry==k else k})
  "trial":archive_action({"action":"trial","tier":k})
  "buy":archive_action({"action":"buy","node":k})
  "pure":archive_action({"action":"pure","on":not account.choice.pure})
  "gear":
   deposit=k if deposit!=k else -1
   replacing=-1
  "old":replacing=k if replacing!=k else -1
  "store":
   if deposit>=0:archive_action({"action":"store","slot":deposit,"replace":replacing if replacing>=0 else null})
  "retry":
   paid_out=false
   honour(game.s)
 return true

# One additional panel beside the existing results. Even with eight towns the two panels share the same top.
func legacy_result(x:float,y:float,h:float)->void:
 frame(Rect2(x,y,438,h))
 x+=25.
 tx("传承宝库",x,y+43,22,TITLE,title)
 if ledger_failure:
  tx(archive_note,x,y+95,13,EMBER)
  plain_button("vault:retry","重试保存",Rect2(x,y+134,148,35))
  return
 var earned:Dictionary=account.result
 var d:Dictionary=game.catalog.legacy
 account_total(x+388.,y+43.)
 rule(x,y+73,388)
 tx("+%d"%earned.shards,x,y+109,29,LIGHT,numbers)
 var gap:=width_of("+%d"%earned.shards,29,numbers)+13.
 tx("本局碎片",x+gap,y+110,14,TITLE,title)
 var facts:="守住 %d 夜    ·    击杀 %d"%[earned.nights,earned.kills]
 if earned.boss:facts+="    ·    击败尸王"
 if earned.trial:facts+="    ·    试炼 %d"%earned.trial
 tx(facts,x,y+143,13,INK)
 if earned.unlocked!=null:
  capsule(Rect2(x+264,y+95,123,25))
  tx("解锁试炼 %d"%earned.unlocked,x+325,y+107,13,WARM,title,true)
 var word:="全权托管超过半局，本局不计成就" if earned.delegated else "每局可存入一件装备，神器无法传承。"
 tx(word,x,y+168,12,DIM)
 rule(x,y+190,388)
 if earned.stored!=null:
  var g:Dictionary=records.vault[earned.stored]
  var pic:=Rect2(x+155.,y+242,78,78)
  sock(pic)
  game.hud.glyph(g,pic.grow(-2.))
  note("block",pic,heir_help(g))
  tx(game.hud.bare_name(g),x+194,y+357,21,game.hud.grade(g),title,true)
  tx("已存入传承仓库",x+194,y+390,15,LIGHT,title,true)
  tx("下一局开始前，在传承宝库中选择携带",x+194,y+427,13,DIM,body,true)
  return
 if earned.eligible.is_empty():
  tx("没有可传承的装备",x+194,y+314,19,TITLE,title,true)
  tx("英雄穿戴或背包里的装备都能存入",x+194,y+346,13,DIM,body,true)
  return
 tx("选择传承装备",x,y+216,15,TITLE,title)
 rtx("仓库 %d / %d"%[records.vault.size(),d.vaultSlots],x+388,y+217,12,DIM)
 for j in earned.eligible.size():
  var i:int=earned.eligible[j]
  var g:Dictionary=game.s.items.slots[i]
  var pic:=Rect2(x+(j%6)*65.5,y+239+58.*floori(j/6.),54,54)
  vault_piece("gear",pic,g,i,deposit)
 if deposit<0:
  tx("选中一件装备，查看确认后存入。",x,y+381,13,INK)
  tx("存入时最高 %d 级，开局携带后每夜恢复 1 级。"%d.vaultLv,x,y+410,12,DIM)
  return
 var chosen:Dictionary=game.s.items.slots[deposit]
 var name_text:String=game.hud.bare_name(chosen)
 var full:bool=records.vault.size()>=d.vaultSlots
 tx("存入  "+name_text,x,y+371,14,LIGHT,title)
 if full:
  for i in records.vault.size():vault_piece("old",Rect2(x+i*49.,y+395.,42.,42.),records.vault[i],i,replacing)
  var text:String="选择要替换的旧传家宝" if replacing<0 else "替换  "+game.hud.bare_name(records.vault[replacing])
  tx(fit(text,228.,13),x+157.,y+416.,13,INK)
 else:tx("存入时最高 %d 级，开局携带后每夜恢复 1 级。"%d.vaultLv,x,y+405,12,DIM)
 pick("vault:store","确认替换" if full else "确认存入",Rect2(x,y+448,388,37),true,[],not full or replacing>=0,15)

func vault_piece(verb:String,box:Rect2,g:Dictionary,i:int,chosen:int)->void:
 note("vault:%s:%d"%[verb,i],box,heir_help(g))
 sock(box,box.has_point(pointer))
 game.hud.glyph(g,box.grow(-2.))
 if i==chosen:
  rim(box.grow(1.5),LIGHT,2.)
  jewel(box.end.x-3,box.end.y-3,5,LIGHT)
