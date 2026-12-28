//! One gate for hotkeys, right-click autocast, AI orders and replay. Costs are paid only on acceptance.
use super::*;
use crate::math;
type Answer = Result<(), &'static str>;
impl Sim {
    fn own(&self, slot: usize) -> Result<usize, &'static str> {
        let k = self.s.seats[self.s.acting].hero.ok_or("请先召唤英雄")?;
        if slot >= 5 {
            return Err("无效技能");
        }
        Ok((k.hero_slot()) * 5 + slot)
    }
    pub fn learn(&mut self, r: &Rules, slot: usize) -> Answer {
        let key = self.own(slot)?;
        if slot == 4 {
            return Err("终极技能随等级自动领悟");
        }
        let h = &mut self.s.seats[self.s.acting].leader;
        let lv = h.skills[slot] as usize;
        let at = r.champion.spells[key].learn_at.get(lv).ok_or("技能已满级")?;
        if h.level < *at {
            return Err("英雄等级不足");
        }
        if h.points() == 0 {
            return Err("没有可用技能点");
        }
        h.skills[slot] += 1;
        self.recalculate(r, false);
        self.s.emit(Event::Commerce);
        Ok(())
    }
    pub fn gift(&mut self, r: &Rules, tier: usize, pick: usize) -> Answer {
        let k = self.s.seats[self.s.acting].hero.ok_or("请先召唤英雄")?;
        let ability = r.champion.kinds[k.hero_slot()].talents.get(tier).ok_or("无效天赋")?;
        let h = &mut self.s.seats[self.s.acting].leader;
        if pick > 1 {
            return Err("无效天赋");
        }
        if h.picks[tier].is_some() {
            return Err("此层天赋已经选定");
        }
        if h.level < ability.at {
            return Err("英雄等级不足");
        }
        h.picks[tier] = Some(pick);
        self.recalculate(r, false);
        self.s.emit(Event::Commerce);
        Ok(())
    }
    pub fn toggle(&mut self, r: &Rules, slot: usize) -> Answer {
        let key = self.own(slot)?;
        if r.champion.spells[key].passive {
            return Err("被动技能无需开启");
        }
        let h = &mut self.s.seats[self.s.acting].leader;
        if h.skills[slot] == 0 {
            return Err("请先学习技能");
        }
        h.toggles[slot] = !h.toggles[slot];
        Ok(())
    }
    pub fn cast(&mut self, r: &Rules, slot: usize, p: Option<P>) -> Answer {
        let key = self.own(slot)?;
        let i = self.s.champion_index().ok_or("英雄已阵亡")?;
        let t = self.s.step;
        let spell = &r.champion.spells[key];
        let n = self.s.width();
        let share = self.s.cooldown_share(r);
        let owner = &mut self.s.seats[self.s.acting];
        let h = &mut owner.leader;
        if h.busy() || h.storm > t || self.s.units[i].stun > t {
            return Err("英雄当前无法施法");
        }
        if self.s.band.hushed(self.s.units[i].id, t) {
            return Err("英雄被沉默");
        }
        if spell.passive {
            return Err("这是被动技能");
        }
        if h.skills[slot] == 0 {
            return Err("请先学习技能");
        }
        if h.cooldown[slot] > t {
            return Err("技能尚未冷却");
        }
        if h.mana < spell.mana {
            return Err("法力不足");
        }
        let lv = h.skills[slot] as usize - 1;
        let stats = owner.kit.mods.rank(key, spell.ranks[lv]);
        let origin = self.s.units[i].pos;
        let mut target = origin;
        if spell.point {
            target = p.filter(|p| p.in_grid(n)).ok_or("请选择战场内的目标")?;
            if matches!(key, FLARE | NOVA) && target.dist2(origin) > math::square(stats.range) {
                return Err("目标超出施法距离");
            }
            if matches!(key, PIERCE | DASH) && target.dist2(origin) < 0.001 {
                return Err("请选择施法方向");
            }
            self.s.units[i].yaw = origin.aim(target);
        }
        h.mana -= spell.mana;
        h.cooldown[slot] = t + ticks(owner.kit.mods.cooldown(r, key, stats.cd * owner.sheet.cd) * share);
        let release = t + ticks(spell.release).max(1);
        let end = if key == STORM { release + ticks(stats.dur) } else { (t + ticks(spell.dur)).max(release) };
        h.cast = Some(Cast { skill: key, start: t, release, end, lv, target, fired: false });
        self.s.action(Act::Focus(key), origin, target, 0., spell.release);
        Ok(())
    }
    pub(super) fn auto_cast(&mut self, r: &Rules) {
        let Some(k) = self.s.seats[self.s.acting].hero else { return };
        let h = &self.s.seats[self.s.acting].leader;
        let t = self.s.step;
        if h.id == 0 || h.busy() || h.storm > t {
            return;
        }
        for j in 0..5 {
            if !h.toggles[j] || h.cooldown[j] > t || h.skills[j] == 0 {
                continue;
            }
            let sp = &r.champion.spells[(k.hero_slot()) * 5 + j];
            if h.mana < sp.mana {
                continue;
            }
            let rule = &sp.auto;
            let mut n = 0;
            let mut target = None;
            let mut best = f32::INFINITY;
            let mut hurt = false;
            self.near.visit(h.p, rule.r, |i| {
                let u = &self.s.units[i];
                let d = h.p.dist2(u.pos);
                if u.alive() && d <= math::square(rule.r) {
                    if !self.s.teams.hostile(self.s.acting, u.seat) {
                        hurt |= u.hp < rule.hurt * u.max
                    } else if !u.asleep {
                        n += 1;
                        if d < best {
                            target = Some(u.pos);
                            best = d
                        }
                    }
                }
                true
            });
            if (n >= rule.n || hurt) && (!sp.point || target.is_some()) {
                let _ = self.auto_order(r, crate::orders::Order::Cast { slot: j, p: target });
                return;
            }
        }
    }
}
