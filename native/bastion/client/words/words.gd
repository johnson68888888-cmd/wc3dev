# Register English once per title session. Chinese uses the original labels and rows directly.
extends RefCounted

static var english:=false
static var lab:=false
static var table:Translation
static var patterns:={}
static var templates:Dictionary

static func changed(lang:String)->bool:
 return not lab and english!=(lang=="en")

static func open(lang:String)->void:
 lab=OS.get_cmdline_user_args().has("lab")
 english=lang=="en" and not lab
 patterns.clear()
 templates.clear()
 if table:
  TranslationServer.remove_translation(table)
  table=null
 TranslationServer.set_locale("en" if english else "zh")
 if not english:return
 table=Translation.new()
 table.locale="en"
 for file in DirAccess.get_files_at("res://words/en"):
  if not file.ends_with(".json"):continue
  var rows:Array=JSON.parse_string(FileAccess.get_file_as_string("res://words/en/"+file))
  for row in rows:
   var key:=joined(row[0])
   var text:=joined(row[1])
   table.add_message(key,text)
   if file=="diagnostics.json":templates[key]=text
 TranslationServer.add_translation(table)

# A few full skill descriptions span several lines on disk.
static func joined(value)->String:
 return "".join(value) if value is Array else value

static func catalog(data:Dictionary)->void:
 if not english:return
 for rows in [data.maps,data.levels]:
  for row in rows:row.source_name=row.name
 translate_rows(data)

static func translate_rows(data)->void:
 for k in data.size() if data is Array else data:
  if k is String and k=="source_name":continue
  var value=data[k]
  if value is Array or value is Dictionary:translate_rows(value)
  elif value is String and not value.is_empty():
   var label:=table.get_message(value)
   if not label.is_empty():data[k]=String(label)

# The simulation also sends formatted diagnostics. Compile these patterns only on the first such error.
static func message(s:String)->String:
 if not english or s.is_empty():return s
 var direct:=table.get_message(s)
 if not direct.is_empty():return String(direct)
 for i in s.length():
  if s.unicode_at(i)>=0x4e00 and s.unicode_at(i)<=0x9fff:return diagnostic(s)
 return s

static func diagnostic(s:String)->String:
 if s.contains("\n"):
  var lines:=s.split("\n")
  for i in lines.size():lines[i]=message(lines[i])
  return "\n".join(lines)
 if patterns.is_empty():
  for key:String in templates:
   var literal:=key.replace("\\E","\\E\\\\E\\Q")
   for i in 10:literal=literal.replace("{%d}"%i,"\\E(.+?)\\Q")
   patterns[key]=RegEx.create_from_string("^\\Q"+literal+"\\E$")
 for key in patterns:
  var hit:RegExMatch=patterns[key].search(s)
  if hit:
   var values:=Array(hit.strings.slice(1))
   for i in values.size():values[i]=message(values[i])
   return templates[key].format(values)
 return s
