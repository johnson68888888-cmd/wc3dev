//! Check relations that require more than one resolved row, including every inherited upgrade.
use super::*;
use crate::model::ticks;
impl Tables {
    pub(super) fn references(&self, r: &Rules) -> Result<(), String> {
        self.campaign_rules(r)?;
        self.city_rules(r)?;
        self.unit_refs(r)?;
        self.building_refs(r)
    }
    fn campaign_rules(&self, r: &Rules) -> Result<(), String> {
        if !r.unsealed.valid(r) {
            return Err(format!("{} 终章、波次或灾巢定义无效", self.get("rules", "core:unsealed")?.file));
        }
        if !r.legacy.valid(r) {
            return Err(format!("{} 传承或试炼参数无效", self.get("rules", "core:legacy")?.file));
        }
        if !r.dispatch.valid() {
            return Err(format!("{} 连杀、波次标题或夜间事件参数越界", self.get("rules", "core:dispatch")?.file));
        }
        if !r.frontier.boons.valid() {
            return Err(format!("{} 领地祝福数值无效", self.get("rules", "core:frontier")?.file));
        }
        for map in &r.maps {
            let l = &map.layer;
            if !l.valid_nights(r) {
                return Err(format!("{} 夜间事件或潮区无效", map.id));
            }
            if l.domains.iter().any(|d| {
                r.frontier.boons.reward(d).is_none()
                    || d.sites.iter().any(|&i| i >= l.sites.len())
                    || d.camps.iter().any(|&i| i >= l.camps.len())
            }) {
                return Err(format!("{} 领地或地标引用无效", map.id));
            }
        }
        if !r.colony.valid(r) {
            return Err(format!("{} 尸潮势力参数无效", self.get("rules", "core:colony")?.file));
        }
        let rows = [
            ("core:colony", r.colony.tables(r)),
            ("core:rites", r.rites.tables(r)),
            ("core:muster", r.muster.valid()),
            ("core:outworks", r.outworks.tables(r)),
        ];
        for (key, found) in rows {
            found.map_err(|why| {
                format!("{} 尸潮名单有误：{why}", self.get("rules", key).map_or(key, |row| &row.file))
            })?;
        }
        Ok(())
    }
    fn city_rules(&self, r: &Rules) -> Result<(), String> {
        if !(1..=crate::model::SIDE.pow(2)).contains(&r.build.wall_run)
            || !(0.1..=10000.).contains(&r.build.ignite_heat)
        {
            return Err(format!("{} 城墙连段或点燃热度越界", self.get("rules", "core:build")?.file));
        }
        if !(0.0..=1.).contains(&r.build.repair_min) || !(0.0..=1.).contains(&r.build.repair_cost) {
            return Err(format!("{} 修理比例无效", self.get("rules", "core:build")?.file));
        }
        if !(1..=60 * crate::model::HZ).contains(&r.ministry.think_ticks)
            || !(0.1..=120.).contains(&r.ministry.radius)
            || !(0.0..=10000.).contains(&r.ministry.amount)
            || !(0.0..=10.).contains(&r.ministry.hero_factor)
        {
            return Err(format!("{} 治疗参数越界", self.get("rules", "core:ministry")?.file));
        }
        if !r.deputy.valid() {
            return Err(format!("{} 副官选项或目标越界", self.get("rules", "core:deputy")?.file));
        }
        if !r.siege.valid() {
            return Err(format!("{} 攻城决策参数越界", self.get("rules", "core:siege")?.file));
        }
        for (key, period) in [("core:ministry", r.ministry.interval), ("core:burn", r.burn.tick)] {
            if ticks(period) == 0 {
                return Err(format!("{} 间隔不足一个模拟步", self.get("rules", key)?.file));
            }
        }
        if !(0.0..crate::world::ARENA as f32 * 0.5).contains(&r.distance) {
            return Err(format!("{} 开局站位超出地图", self.get("rules", "core:distance")?.file));
        }
        Ok(())
    }
    fn unit_refs(&self, r: &Rules) -> Result<(), String> {
        for (key, d) in r.keys.units.iter().zip(r.units.iter()) {
            let row = self.get("units", key)?;
            if d.spoils >= r.stores.source.len() {
                return Err(format!("{} 无效掉落来源", row.file));
            }
            if let Some(model) = row.data.get("model")
                && !self.listed("units").any(|(_, u)| u.data["art"] == *model)
            {
                return Err(format!("{} 未知模型引用 {model}", row.file));
            }
            if d.contract || key.starts_with("core:hire-") {
                let origin = r.maps.iter().any(|m| {
                    if d.unique {
                        m.layer.camps.iter().any(|c| c.id.as_ref() == Some(&d.origin))
                    } else {
                        m.layer.sites.iter().any(|v| v.skin == d.origin)
                    }
                });
                if !d.contract || !origin || !row.data["melee"].is_boolean() || !row.data["unique"].is_boolean() {
                    return Err(format!("{} 招募来源或契约字段无效 {}", row.file, d.origin));
                }
            }
        }
        Ok(())
    }
    fn building_refs(&self, r: &Rules) -> Result<(), String> {
        for (i, key) in r.keys.buildings.iter().enumerate() {
            let k = Building::at(i);
            let row = self.get("buildings", key)?;
            if let Some(topic) = crate::research::Knowledge::project(k) {
                let def = &r.studies.subjects[topic];
                if def.place != k || def.fees.len() != r.designs[k].len() {
                    return Err(format!("{} 建筑升级与研究等级不符", row.file));
                }
            }
            let extra = if k == Building::TOWER { r.studies.fx.merlon.posts } else { 0 };
            for d in std::iter::once(&r.buildings[k]).chain(&r.designs[k]) {
                if d.perches.len() < d.garrison.saturating_add(extra) {
                    return Err(format!("{} 驻军数量超过模型挂点", row.file));
                }
                self.train_list(r, row, k, d)?;
            }
        }
        Ok(())
    }
    fn train_list(&self, r: &Rules, row: &Row, k: Building, d: &Spec) -> Result<(), String> {
        for (i, &kind) in d.train.iter().enumerate() {
            let v = &r.units[kind];
            if crate::war::lord(kind)
                || kind == UnitKind::GHOUL
                || d.train[..i].contains(&kind)
                || matches!(k, Building::LODGE | Building::LORD_ALTAR)
                    && (!v.contract || v.unique != (k == Building::LORD_ALTAR))
            {
                let key = &r.keys.units[kind.index()];
                let unit = self.get("units", key)?;
                let file = if unit.data["trainAt"] == row.data["key"] { &unit.file } else { &row.file };
                return Err(format!("{file} 不能在此处招募 {key} 或重复配置"));
            }
        }
        Ok(())
    }
}
