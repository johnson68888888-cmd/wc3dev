# Wall placement and gate orientation.
extends "res://city/research.gd"
var vertical:=false
var laying:=false
var start_wall:=Vector2.ZERO

func rank_title(u:Dictionary)->String:
 var name:=""
 for row in rules.studies.ranks:
  if row.kills>u.score:break
  name=row.name
 return name

func dims(d:Dictionary,rot:bool)->Vector2:
 return Vector2(d.depth,d.width) if rot else Vector2(d.width,d.depth)
