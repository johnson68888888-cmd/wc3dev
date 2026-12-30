//! Check allowed overrides and bounds on game data.
use super::*;
fn fields(row: &Row, list: &str) -> Result<(), String> {
    for k in list.split_whitespace() {
        if row.data.get(k).is_none_or(Value::is_null) {
            return Err(format!("{} {} 缺少字段 {k}", row.file, row.data["key"]));
        }
    }
    Ok(())
}
const UNIT_FIELDS: &str = "name hp armor shield damage attack rate range splash gold wood seconds pop needs regen mana \
        manaRegen sight speed body stride scale bdmg crit mul evade min noise taunt shot arc high factor \
        yaw cap skill trainAt texture";
const BUILDING_FIELDS: &str = "name hp armor shield damage attack rate range splash gold wood seconds pop needs \
        zone income min train multi sight light flammable note shot arc high noise width depth saw texture";
const PRESET_FIELDS: &str = "name waves firstWave waveGap nightLen woodPerTree startGold startWood incomeMul terrMul \
        buildSpeed fireSpread startRangers campMul heroXpMul zombieHp lootRate horde allies endless \
        dayCycle trees";
pub fn patch(table: &str, row: &Row, base: Option<&Row>) -> Result<(), String> {
    let allowed = match table {
        "units" => UNIT_FIELDS,
        "buildings" => BUILDING_FIELDS,
        "presets" => PRESET_FIELDS,
        "waves" if row.data["key"] != "core:curve" => "number unit count spread",
        "waves" | "rules" => {
            let prior = base.ok_or_else(|| format!("{} 未知规则", row.file))?;
            if table == "rules"
                && !matches!(
                    row.data["key"].as_str(),
                    Some(
                        "core:income"
                            | "core:armor_k"
                            | "core:matrix"
                            | "core:soft"
                            | "core:distance"
                            | "core:ministry"
                            | "core:storage"
                            | "core:zombie"
                            | "core:flight"
                            | "core:burn"
                    )
                )
            {
                return Err(format!("{} 该规则不开放数值覆盖", row.file));
            }
            return numeric(&row.data, &prior.data, &row.file, true);
        }
        _ => return Err(format!("{} 不能修改 {table}", row.file)),
    };
    if matches!(table, "units" | "buildings") && base.is_none() {
        return Err(format!("{} 新行需用 extends 引用现有素材", row.file));
    }
    for k in row.data.as_object().unwrap().keys() {
        if k != "key" && !allowed.split_whitespace().any(|v| v == k) {
            return Err(format!("{} 未知或禁止字段 {k}", row.file));
        }
    }
    Ok(())
}
fn numeric(value: &Value, prior: &Value, file: &str, root: bool) -> Result<(), String> {
    if value.is_object() && prior.is_object() {
        for (k, v) in value.as_object().unwrap() {
            if root && k == "key" {
                continue;
            }
            let old = prior.get(k).ok_or_else(|| format!("{file} 未知规则 {k}"))?;
            numeric(v, old, file, false)?
        }
        return Ok(());
    }
    if prior.is_number() && value.as_f64().is_some_and(|v| (0.001..=32_000.).contains(&v)) {
        return Ok(());
    }
    Err(format!("{file} 规则只可覆盖现有数值，且须在有效范围内"))
}
fn bounded(row: &Row, fields: &str, min: f64, max: f64) -> Result<(), String> {
    for k in fields.split_whitespace() {
        if !row.data[k].as_f64().is_some_and(|n| (min..=max).contains(&n)) {
            return Err(format!("{} {} 的 {k} 应在 {min} 到 {max} 之间", row.file, row.data["key"]));
        }
    }
    Ok(())
}
pub fn spec(row: &Row, unit: bool, assets: &Assets) -> Result<(), String> {
    fields(
        row,
        "key name art icon hp armor shield damage attack rate range splash gold wood seconds pop needs \
        sight min shot arc high noise height",
    )?;
    let icon = &row.data["icon"];
    let (cols, rows) = (icon[1].as_u64().unwrap_or(0), icon[2].as_u64().unwrap_or(0));
    if !icon[0].as_str().is_some_and(source::id)
        || cols > 100
        || rows > 100
        || !icon[3].as_u64().is_some_and(|n| n < cols * rows)
    {
        return Err(format!("{} 无效头像", row.file));
    }
    // Veteran and building health are rounded to whole points. A smaller maximum also breaks healing.
    bounded(row, "hp", 1., 100_000_000.)?;
    bounded(row, "armor damage", 0., 1_000_000.)?;
    bounded(row, "gold wood", 0., 100_000.)?;
    bounded(row, "pop", 0., 1000.)?;
    bounded(row, "range sight splash", 0., 128.)?;
    if !row.data["art"].as_str().is_some_and(source::id)
        || row.data.get("model").is_some_and(|v| !v.as_str().is_some_and(source::id))
    {
        return Err(format!("{} 无效的模型标识", row.file));
    }
    bounded(row, "rate", 0.5 / crate::model::HZ as f64, 3600.)?;
    if row.data["min"].as_f64() > row.data["range"].as_f64() {
        return Err(format!("{} 最小攻击距离超过射程", row.file));
    }
    bounded(row, "range splash sight min shot high noise height seconds", 0., 4096.)?;
    bounded(row, "arc", -1., 1024.)?;
    if row.data["name"].as_str().is_none_or(|n| n.is_empty() || n.len() > 120) {
        return Err(format!("{} 无效名称", row.file));
    }
    if let Some(image) = row.data.get("texture")
        && !image.as_str().is_some_and(|k| assets.contains_key(k))
    {
        return Err(format!("{} 无效素材引用 {image}", row.file));
    }
    if unit { unit_fields(row) } else { building_fields(row) }
}
fn unit_fields(row: &Row) -> Result<(), String> {
    fields(
        row,
        "scalesWithWaves tone warm wild role regen mana manaRegen speed body stride idle scale bdmg crit \
        mul evade taunt factor yaw cap spoils gear skill siege veteran",
    )?;
    if !row.data["warm"].is_boolean()
        || !row.data["tone"].is_string()
        || !row.data["gear"].as_array().is_some_and(|v| v.iter().all(|k| k.as_str().is_some_and(source::id)))
    {
        return Err(format!("{} 兵种素材格式无效", row.file));
    }
    if row.data["skill"] == "core:acid" {
        bounded(row, "shot", 0.01, 4096.)?;
    }
    bounded(row, "body stride", 0.001, 100.)?;
    bounded(row, "idle", 1.5, 12.)?;
    bounded(row, "regen mana manaRegen speed bdmg mul taunt factor cap", 0., 1_000_000.)?;
    bounded(row, "crit evade", 0., 1.)?;
    bounded(row, "yaw", -100., 100.)?;
    bounded(row, "speed", 0., 100.)?;
    let scale = &row.data["scale"];
    if !scale.as_array().is_some_and(|v| {
        v.len() == 2
            && v[0].as_f64() <= v[1].as_f64()
            && v.iter().all(|n| n.as_f64().is_some_and(|n| n > 0. && n <= 100.))
    }) {
        return Err(format!("{} 无效模型比例", row.file));
    }
    if !matches!(
        row.data["skill"].as_str(),
        Some("core:none" | "core:fire" | "core:heal" | "core:arrow" | "core:snipe" | "core:shell" | "core:acid")
    ) {
        return Err(format!("{} 未注册的技能效果 {}", row.file, row.data["skill"]));
    }
    Ok(())
}
fn building_fields(row: &Row) -> Result<(), String> {
    fields(
        row,
        "menu help model level zone income train multi garrison light flammable note width depth saw \
        perches perchScale upgrades",
    )?;
    if row.data.get("material").is_some_and(|v| !matches!(v.as_str(), Some("wood" | "stone" | "flesh" | "metal"))) {
        return Err(format!("{} 未知建筑材质", row.file));
    }
    // The furnace extends two cells beyond the largest ordinary footprint.
    bounded(row, "width", 1., 24.)?;
    bounded(row, "depth", 1., if row.data["key"] == "core:calamityFurnace" { 26. } else { 24. })?;
    bounded(row, "multi", 0., 16.)?;
    if !row.data["income"]
        .as_array()
        .is_some_and(|a| a.len() == 2 && a.iter().all(|v| v.as_i64().is_some_and(|n| (0..=10000).contains(&n))))
    {
        return Err(format!("{} 无效资源产量", row.file));
    }
    if !row.data["train"].as_array().is_some_and(|v| v.len() <= 128) || !row.data["note"].is_string() {
        return Err(format!("{} 无效的建筑说明或招募列表", row.file));
    }
    bounded(row, "zone flammable multi", 0., 512.)?;
    let saw = &row.data["saw"];
    if !saw[2].as_f64().is_some_and(|v| (0.01..=10000.).contains(&v))
        || !saw[0].as_f64().is_some_and(|v| (0.0..=256.).contains(&v))
        || !saw[1].as_u64().is_some_and(|v| v <= 1024)
        || !saw[3].as_u64().is_some_and(|v| v <= 10000)
    {
        return Err(format!("{} 无效伐木比率", row.file));
    }
    Ok(())
}
pub fn curve(row: &Row) -> Result<(), String> {
    let v = &row.data;
    let factors: [f32; crate::seats::COMMANDERS] = super::build::parse(&v["cooperation"], row)?;
    let twin: [crate::seats::Course; 2] = super::build::parse(&v["twin"], row)?;
    if factors[0] != 1.
        || factors.iter().any(|c| !(1.0..=8.).contains(c))
        || factors.windows(2).any(|v| v[0] >= v[1])
        || twin.iter().any(|t| !t.valid())
    {
        return Err(format!("{} 无效合作倍率或双路尸潮参数", row.file));
    }
    for (group, k, max) in [
        ("size", "base", 32000.),
        ("size", "perWave", 32000.),
        ("size", "final", 32000.),
        ("spread", "base", 3000.),
        ("spread", "perWave", 3000.),
        ("spread", "final", 3000.),
    ] {
        if !v[group][k].as_f64().is_some_and(|n| (0.05..=max).contains(&n)) {
            return Err(format!("{} {group}.{k} 越界", row.file));
        }
    }
    if v["stage"]["min"].as_u64().unwrap_or(0) == 0
        || v["stage"]["max"].as_u64() > Some(1024)
        || v["stage"]["min"].as_u64() > v["stage"]["max"].as_u64()
    {
        return Err(format!("{} 无效的波次范围", row.file));
    }
    Ok(())
}
