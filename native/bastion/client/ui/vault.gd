# The launcher keeps a read-only copy of the Rust panel. Profile writes and slot replacement happen in one operation.
extends "res://ui/records.gd"

func shard_help()->Array:
 var a:Dictionary=game.catalog.legacy
 return [tr("传承碎片"),tr("每守住一夜 +{0}，每击杀 {1} 个敌人 +{2}").format([int(a.perNight),int(a.kills),int(a.perKills)]),
  tr("击败尸王 +{0}，赢得战役 +{1}").format([int(a.boss),int(a.win)]),tr("每集齐一页图鉴 +{0}，每级试炼对局碎片 +{1}%").format([
   int(a.codex.reward),roundi(a.trials.shards*100)])]

func heir_help(g:Dictionary)->Array:
 var d:Dictionary=game.catalog.stores
 var rows:=[game.hud.bare_name(g)]
 var heir=g.get("heir")
 var peak:int=heir.level if heir is Dictionary else int(heir) if heir!=null else int(g.lv)
 rows.append(tr("{0}   ·   {1}   ·   物品等级 {2}").format([d.quality[g.q].grade,d.titles[d.bases[g.base].slot],int(g.lv)]))
 if peak>g.lv:rows.append(tr("每次入夜升 1 级，最高 {0} 级").format([int(peak)]))
 for item in g.aff:rows.append(d.affixes[item.k].name+" "+game.hud.amount_text(item.k,item.v))
 if g.skill!=null:rows.append(game.hud.power_text(g.skill))
 if g.leg!=null:rows.append_array(lines_of(game.hud.legend_text(g.leg)))
 if g.set!=null:rows.append(tr("{0} · 第 {1} 件").format([d.sets[g.set[0]].name,int(g.set[1]+1)]))
 if g.grow!=null:rows.append(tr("已累积击杀 {0}").format([int(g.grow)]))
 return rows

func account_total(x:float,y:float)->void:
 var text:=str(int(records.shards))
 var box:=Rect2(x-164,y-18,164,36)
 note("block",box,shard_help())
 var value_w:=width_of(text,23,numbers)
 rtx(text,x,y,23,LIGHT,numbers)
 rtx(tr("传承碎片"),x-value_w-12,y,14,TITLE,title)
 jewel(x-value_w-82,y,5,WARM)

func treasury()->void:
 sheet_title(tr("传承宝库"),tr("传承装备与天赋"))
 if account.is_empty():
  tx(archive_note,955,391,17,EMBER,body,true)
  return
 game.hud.rules=game.catalog
 account_total(1525,71)
 var def:Dictionary=game.catalog.legacy
 var bags:Array=records.vault
 section(389,122,526,tr("传承仓库"),"%d / %d"%[bags.size(),def.vaultSlots])
 section(953,122,573,tr("传承天赋"),tr("碎片升级 · 永久生效"))
 var pure:bool=account.choice.pure
 vault_slots(def,bags,pure)
 talent_tree(def)
 pick("vault:pure",tr("✓  纯净开局") if pure else tr("纯净开局"),Rect2(953,509,132,32),pure,[tr("只保留所选试炼"),
  tr("本局不带传家宝，也不应用天赋")])
 tx(tr("不带传承装备与天赋，保留所选试炼"),1101,525,12,DIM)
 trials_bar()

func vault_slots(def:Dictionary,bags:Array,pure:bool)->void:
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
   tx(tr("尚未存入"),486,y+35,15,DIM,title)
   tx(tr("战役结束后，可从英雄身上选取一件装备"),486,y+58,12,FAINT)
   continue
  var g:Dictionary=bags[i]
  game.hud.glyph(g,icon_box)
  note("block",Rect2(401,y,310,91),heir_help(g))
  var slot:String=game.catalog.stores.titles[game.catalog.stores.bases[g.base].slot]
  tx(fit(game.hud.bare_name(g),215.,17),485,y+32,17,game.hud.grade(g),title)
  tx(tr("{0}    ·    等级 {1} / {2}").format([slot,int(g.lv),int(g.heir.level)]),485,y+60,12,DIM)
  if vault_drop==i:
   pick("vault:drop:%d"%i,tr("确认舍弃"),Rect2(715,y+27,96,36),false,[tr("移出仓库"),tr("舍弃后无法找回")])
   pick("vault:cancel",tr("取消"),Rect2(819,y+27,81,36))
  else:
   pick("vault:pick:%d"%i,tr("取消携带") if chosen else tr("携带"),Rect2(715,y+27,96,36),chosen,[tr("新战役携带此装备"),
    tr("仓库保留原件，每局只能带一件")],
    not pure,14)
   plain_button("vault:ask:%d"%i,tr("舍弃"),Rect2(819,y+27,81,36),[tr("从仓库移除装备")],true,DIM)
 tx(tr("存入后最高为 {0} 级，每夜恢复 1 级，直至原等级。").format([int(def.vaultLv)]),389,482,13,DIM)
 tx(tr("每局可带一件传家宝，开局自动装备。神器不能存入。"),389,504,13,DIM)

func talent_tree(def:Dictionary)->void:
 var art:=["gold","wood","arm:hero","atk:normal","unit:ranger"]
 for i in def.tree.size():
  var d:Dictionary=def.tree[i]
  var top:int=d.cost.size()
  var y:float=186.+69.*i
  var now:int=records.tree[i]
  var pct_node:bool=d.key in ["heroHp","heroDmg"]
  var step:String="%d%%"%roundi(d.per*100.) if pct_node else str(int(d.per))
  var value:String="%d%%"%roundi(account.talents[i]*100.) if pct_node else str(int(account.talents[i]))
  var help:=["%s · %s"%[d.branch,d.name],tr("每级 +{0}，最高 {1} 级").format([step,int(top)])]
  var slot:=Rect2(954,y-17,34,34)
  if i==4:nav_art(art[i],slot)
  else:icon(art[i],slot)
  note("block",Rect2(953,y-30,402,59),help)
  tx(d.name,1002,y-9,15,INK,title)
  tx(tr("{0}  ·  每级 +{1}").format([d.branch,step]),1002,y+13,12,DIM)
  for j in top:
   var sq:=Rect2(1143.+j*23.,y-3.,19.,7.)
   draw_rect(sq,GOLD if j<now else WELL)
   rim(sq,Color(GOLD,.55))
  tx("+ "+value,1282,y,16,LIGHT if now else FAINT,numbers)
  var due=account.cost[i]
  var ready:bool=due!=null and due<=records.shards
  if not ready:help.append(tr("碎片不足") if due!=null else tr("已满级"))
  pick("vault:buy:%d"%i,tr("升级   {0} 碎片").format([int(due)]) if due!=null else tr("已满级"),Rect2(1386,
   y-18,139,36),false,help,ready,13)
  draw_rect(Rect2(953,y+34,573,1),LINE)

func trials_bar()->void:
 var d:Dictionary=game.catalog.legacy.trials
 var level:int=account.choice.trial
 section(389,576,1137,tr("试炼"),tr("已解锁 {0} / {1}").format([int(records.trial),int(d.max)]))
 var gap:=8.
 var width:float=(1137.-gap*d.max)/(d.max+1.)
 var unlock:=tr("在普通或更高难度，以当前最高试炼等级获胜，解锁下一级。")
 for i in int(d.max)+1:
  var label_text:=tr("不启用") if i==0 else tr("试炼 {0}").format([i])
  var active:bool=i<=records.trial
  var notes:=[label_text]
  for k in ["dark","runners","elites","rush","king"]:
   if d[k].at==i:notes.append(d[k].text)
  if not active:notes.append(unlock)
  option("vault:trial:%d"%i,label_text,Rect2(389+i*(width+gap),614,width,38),level==i,active,notes)
 var effects:Dictionary=account.bonus
 var gain:=tr("僵尸生命 +{0}%    ·    传承碎片 +{1}%    ·    掉落物品等级 +{2}（最高 {3} 级）").format([
  roundi(effects.hp*100),roundi(effects.shards*100),int(level),int(d.lvCap)])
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
  tx(tr("试炼 {0}").format([int(row.at)]),x+30,712 if Words.english else 717,11,LIGHT if active else FAINT)
  if Words.english:
   var lines:=fold(row.text,184.,11)
   for j in lines.size():tx(lines[j],x+30,726+14*j,11,INK if active else DIM)
  else:tx(row.text,x+30,735,12,INK if active else DIM)

func menu_act(id:String)->bool:
 if id=="back" and vault_drop>=0:
  vault_drop=-1
  return true
 if id.begins_with("page_") or id in ["new","siege","choose"]:vault_drop=-1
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
 tx(tr("传承宝库"),x,y+43,22,TITLE,title)
 if ledger_failure:
  tx(archive_note,x,y+95,13,EMBER)
  plain_button("vault:retry",tr("重试保存"),Rect2(x,y+134,148,35))
  return
 var earned:Dictionary=account.result
 var d:Dictionary=game.catalog.legacy
 account_total(x+388.,y+43.)
 rule(x,y+73,388)
 tx("+%d"%earned.shards,x,y+109,29,LIGHT,numbers)
 var gap:=width_of("+%d"%earned.shards,29,numbers)+13.
 tx(tr("本局碎片"),x+gap,y+110,14,TITLE,title)
 var facts:=tr("守住 {0} 夜    ·    击杀 {1}").format([int(earned.nights),int(earned.kills)])
 if earned.boss:facts+=tr("    ·    击败尸王")
 if earned.trial:facts+=tr("    ·    试炼 {0}").format([int(earned.trial)])
 tx(facts,x,y+143,13,INK)
 if earned.unlocked!=null:
  capsule(Rect2(x+264,y+95,123,25))
  tx(tr("解锁试炼 {0}").format([int(earned.unlocked)]),x+325,y+107,13,WARM,title,true)
 var word:=tr("全权托管超过半局，本局不计成就") if earned.delegated else tr("每局可存入一件装备，神器无法传承。")
 tx(word,x,y+168,12,DIM)
 rule(x,y+190,388)
 legacy_deposit(x,y,earned,d)

func legacy_deposit(x:float,y:float,earned:Dictionary,d:Dictionary)->void:
 if earned.stored!=null:
  var g:Dictionary=records.vault[earned.stored]
  var pic:=Rect2(x+155.,y+242,78,78)
  sock(pic)
  game.hud.glyph(g,pic.grow(-2.))
  note("block",pic,heir_help(g))
  tx(game.hud.bare_name(g),x+194,y+357,21,game.hud.grade(g),title,true)
  tx(tr("已存入传承仓库"),x+194,y+390,15,LIGHT,title,true)
  tx(tr("下一局开始前，在传承宝库中选择携带"),x+194,y+427,13,DIM,body,true)
  return
 if earned.eligible.is_empty():
  tx(tr("没有可传承的装备"),x+194,y+314,19,TITLE,title,true)
  tx(tr("英雄穿戴或背包里的装备都能存入"),x+194,y+346,13,DIM,body,true)
  return
 tx(tr("选择传承装备"),x,y+216,15,TITLE,title)
 rtx(tr("仓库 {0} / {1}").format([int(records.vault.size()),int(d.vaultSlots)]),x+388,y+217,12,DIM)
 for j in earned.eligible.size():
  var i:int=earned.eligible[j]
  var g:Dictionary=game.s.items.slots[i]
  var pic:=Rect2(x+(j%6)*65.5,y+239+58.*floori(j/6.),54,54)
  vault_piece("gear",pic,g,i,deposit)
 if deposit<0:
  tx(tr("选中一件装备，查看确认后存入。"),x,y+381,13,INK)
  tx(tr("存入时最高 {0} 级，开局携带后每夜恢复 1 级。").format([int(d.vaultLv)]),x,y+410,12,DIM)
  return
 var chosen:Dictionary=game.s.items.slots[deposit]
 var name_text:String=game.hud.bare_name(chosen)
 var full:bool=records.vault.size()>=d.vaultSlots
 tx(tr("存入  {0}").format([name_text]),x,y+371,14,LIGHT,title)
 if full:
  for i in records.vault.size():vault_piece("old",Rect2(x+i*49.,y+395.,42.,42.),records.vault[i],i,replacing)
  var text:String=tr("选择要替换的旧传家宝") if replacing<0 else tr("替换  {0}").format([
   game.hud.bare_name(records.vault[replacing])])
  tx(fit(text,228.,13),x+157.,y+416.,13,INK)
 else:tx(tr("存入时最高 {0} 级，开局携带后每夜恢复 1 级。").format([int(d.vaultLv)]),x,y+405,12,DIM)
 pick("vault:store",tr("确认替换") if full else tr("确认存入"),Rect2(x,y+448,388,37),true,[],not full or replacing>=0,15)

func vault_piece(verb:String,box:Rect2,g:Dictionary,i:int,chosen:int)->void:
 note("vault:%s:%d"%[verb,i],box,heir_help(g))
 sock(box,box.has_point(pointer))
 game.hud.glyph(g,box.grow(-2.))
 if i==chosen:
  rim(box.grow(1.5),LIGHT,2.)
  jewel(box.end.x-3,box.end.y-3,5,LIGHT)
