# Manage the legacy profile, rewards and archive notices.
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
  archive_note=Words.message(answer.get("error",tr("传承档案无法读取"))) if answer is Dictionary else tr("传承档案无法读取")
  say(archive_note,"warn")
  return false
 var last:=records
 account=answer
 records=account.profile
 archive_note=""
 if msg.action in ["collect","settle"]:
  for a in game.catalog.legacy.achievements:
   if records.ach.has(a.id) and not last.ach.has(a.id):say(tr("成就解锁 · {0}").format([a.name]),"good")
  for page_key in records.paid:
   if not last.get("paid",[]).has(page_key):
    var name_text:String={"legend":tr("传奇"),"set":tr("套装"),"special":tr("特殊")}[page_key]
    say(tr("集齐{0}图鉴 · 传承碎片 +{1}").format([name_text,int(game.catalog.legacy.codex.reward)]),"good")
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
