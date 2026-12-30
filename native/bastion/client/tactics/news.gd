# Lay the changes of a step over the panel before it. src/worker/news.rs says how they are written.
extends RefCounted

# Only what changed is copied. The panel before stays as it was, so nobody may write into a row it shares with this one.
static func merged(old,news):
 if news is Array:return news[0]
 var out=old.duplicate()
 var rows:=out is Array
 for key in news:
  var at=int(key) if rows else key
  var part=news[key]
  out[at]=part[0] if part is Array else merged(out[at],part)
 return out
