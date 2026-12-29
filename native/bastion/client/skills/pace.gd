# Lends the library's casts to moves whose beats are set by the rules.
extends RefCounted
const Book=preload("res://skills/book.gd")

## The second of cast `key` that belongs to second `t` of a move. `beats` are the seconds of the move at which the
## cast's first contact and then its later ones fall due. Both run from 0; after the last beat they run side by side.
static func fit(key:String,t:float,beats:Array)->float:
 var row:Dictionary=Book.ROWS[key]
 var from:=0.
 var due:=0.
 for i in beats.size():
  var to:float=row.hit if i==0 else row.hit+row.after[i-1]
  if t<beats[i]:return remap(t,from,beats[i],due,to)
  from=beats[i]
  due=to
 return due+t-from
