//! Hero panel values for the current seat.
use super::*;
use serde_json::{Value, json};
impl State {
    pub fn champion_info(&self, r: &Rules, sheet: &Sheet) -> Value {
        let Some(k) = self.seats[self.acting].hero else { return Value::Null };
        let h = &self.seats[self.acting].leader;
        let unit = self.champion_index().map(|i| self.units[i]);
        let left = h.cooldown.map(|t| t.saturating_sub(self.step));
        let share = self.cooldown_share(r);
        let total: [u32; 5] = std::array::from_fn(|j| {
            self.skill(r, (k.hero_slot()) * 5 + j).map_or(0, |v| {
                ticks(self.seats[self.acting].kit.mods.cooldown(r, (k.hero_slot()) * 5 + j, v.cd * sheet.cd) * share)
            })
        });
        let base = (k.hero_slot()) * 5;
        let radius: [f32; 5] = std::array::from_fn(|j| self.skill(r, base + j).map_or(0., |v| v.r));
        let key = h.cast.map(|c| c.skill);
        let point = h.cast.map(|c| c.target);
        json!({"k":k,
            "id":h.id,
            "level":h.level,
            "craft":self.craft_slot(r).err(),
            "xp":h.xp,
            "mp":h.mana,
            "hp":unit.map_or(0.,|u|u.hp),
   "x":h.p.0,
            "z":h.p.1,
            "prev":unit.map_or(h.p,|u|u.prev),
            "yaw":unit.map_or(0.,|u|u.yaw),
            "points":h.points(),
            "learned":h.skills,
            "cd":left,
            "auto":h.toggles,
   "radius":radius,
            "skill_bonus":&self.seats[self.acting].kit.mods.powers[base..base+5],
            "socket_bonus":&self.seats[self.acting].kit.mods.gems[base..base+5],
   "full":total,
            "gifts":h.picks,
            "stat":sheet.stats,
            "plain":self.plain_stats(r),
            "power":self.worth(r,sheet,&self.seats[self.acting].kit.mods,&self.seats[self.acting].kit.worn()),
            "attrs":sheet.attrs,
            "soul":h.souls,
            "cast":key,
   "target":point,
            "locked":h.busy(),
            "phase":[h.ward,h.wall,h.wind,h.storm],
            "turn":self.turning(r,self.acting),
            "amp":sheet.amp})
    }
}
