//! Named references for fixed effect slots. Menus and logs resolve the same IDs after a table reorder.
use super::*;
use serde_json::json;
fn list(field: &mut Value, keys: &[String], file: &str) -> Result<(), String> {
    let Some(rows) = field.as_array_mut() else { return Err(format!("{file} 需要列表")) };
    let mut ordered = vec![];
    for key in keys {
        let index = rows.iter().position(|v| v["key"] == *key).ok_or_else(|| format!("{file} 缺少 {key}"))?;
        let mut row = rows.swap_remove(index);
        row["key"] = json!(&key[5..]);
        ordered.push(row)
    }
    if !rows.is_empty() {
        return Err(format!("{file} 未注册或重复的行 {}", rows[0]["key"]));
    }
    *rows = ordered;
    Ok(())
}
fn field<'a>(v: &'a mut Value, key: &str, file: &str) -> Result<&'a mut Value, String> {
    v.get_mut(key).ok_or_else(|| format!("{file} 缺少 {key}"))
}
impl Tables {
    pub(super) fn roles(&self, root: &mut Value, keys: &Keys) -> Result<(), String> {
        let file = &self.get("rules", "core:studies")?.file;
        list(field(&mut root["studies"], "subjects", file)?, &keys.subjects, file)?;
        let file = &self.get("rules", "core:champion")?.file;
        let book = &mut root["champion"];
        list(field(book, "spells", file)?, &keys.spells, file)?;
        let mut heroes = vec![];
        for (i, k) in UnitKind::HEROES.into_iter().enumerate() {
            let row = self.get("units", &keys.units[k.index()])?;
            let mut hero = row.data["hero"].clone();
            let _: crate::hero::defs::Kind = build::parse(&hero, row)?;
            let links = field(&mut hero, "skills", &row.file)?
                .as_array_mut()
                .filter(|a| a.len() == 5)
                .ok_or_else(|| format!("{} 缺少技能", row.file))?;
            for (j, link) in links.iter_mut().enumerate() {
                let name = &keys.spells[5 * i + j];
                if *link != *name {
                    return Err(format!("{} 无效技能引用 {link}", row.file));
                }
                *link = json!(&name[5..]);
            }
            heroes.push(hero);
        }
        book["kinds"] = Value::Array(heroes);
        self.calamity_forms(root, keys)
    }
    fn calamity_forms(&self, root: &mut Value, keys: &Keys) -> Result<(), String> {
        let mut forms = vec![];
        let mut drills = vec![];
        for key in &keys.forms {
            let row = self.get("units", key)?;
            let u = &row.data;
            let mut d = u["lord"].clone();
            if !d.is_object() {
                return Err(format!("{} 缺少灾厄配置", row.file));
            }
            for (a, b) in [
                ("id", "art"),
                ("name", "name"),
                ("reach", "range"),
                ("speed", "speed"),
                ("stride", "stride"),
                ("hp", "hp"),
                ("damage", "damage"),
                ("body", "body"),
            ] {
                d[a] = u[b].clone()
            }
            d["scale"] = u["scale"][0].clone();
            d["tall"] = json!(u["height"].as_f64().unwrap() * d["scale"].as_f64().unwrap());
            let _: crate::war::defs::Form = build::parse(&d, row)?;
            forms.push(d);
            // A form that another one wakes into takes no place of its own in the line.
            if u["drill"].is_object() {
                let _: crate::war::defs::Start = build::parse(&u["drill"], row)?;
                drills.push(u["drill"].clone())
            }
        }
        let war = self.get("rules", "core:war")?;
        if !root["war"].is_object() {
            return Err(format!("{} 缺少五灾配置", war.file));
        }
        root["war"]["forms"] = Value::Array(forms);
        root["war"]["drill"] = Value::Array(drills);
        Ok(())
    }
}
