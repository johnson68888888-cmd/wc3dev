//! Wire keys are qualified by source. Reject another data set before decoding state with its registry.
use crate::{game::Sim, kinds::Source, model::*};
use serde::{Deserialize, Serialize};
const VERSION: u8 = 5;
#[derive(Serialize)]
struct Save<'a> {
    version: u8,
    sources: &'a [Source],
    preset: &'a Option<crate::Preset>,
    state: &'a State,
}
#[derive(Deserialize)]
struct Header {
    version: u8,
    sources: Vec<Source>,
    preset: Option<crate::Preset>,
}
#[derive(Deserialize)]
struct BodyData {
    state: State,
}
impl Sim {
    pub fn save(&self) -> String {
        self.keys.using(|| {
            serde_json::to_string(&Save {
                version: VERSION,
                sources: &self.keys.sources,
                preset: &self.keys.profile,
                state: &self.s,
            })
            .unwrap()
        })
    }
    pub fn restore(&mut self, r: &Rules, data: &str) -> bool {
        self.load(r, data).is_ok()
    }
    pub fn load(&mut self, r: &Rules, data: &str) -> Result<(), &'static str> {
        let header: Header = serde_json::from_str(data).map_err(|_| "存档格式无效")?;
        if header.version != VERSION {
            return Err("存档版本不符，请重新开局");
        }
        if header.sources != r.keys.sources {
            return Err("存档的模组顺序、版本或数据校验值不符");
        }
        if header.preset != r.keys.profile {
            return Err("存档世界规则不符");
        }
        let BodyData { state } = r.keys.using(|| serde_json::from_str(data)).map_err(|_| "存档中有无效的类型或引用")?;
        if !self.install_save(r, state) {
            return Err("存档规则状态无效");
        }
        self.keys.clone_from(&r.keys);
        Ok(())
    }
    fn install_save(&mut self, r: &Rules, mut s: State) -> bool {
        let Some(board) = self.saved_board(r, &s) else { return false };
        let forest = board.as_ref().map_or(&self.forest, |b| &b.trees);
        if !self.valid(r, &s, forest) || !s.restore_champions(r) {
            return false;
        }
        self.install(board);
        self.s = s;
        self.s.tech.refresh(r);
        self.s.refresh_gear(r);
        self.sheet = self.s.hero_sheet(r);
        self.near.rebuild(&self.s.units);
        self.field.rebuild(&self.s, r);
        self.changed = false;
        self.sound = 0;
        self.flashes.clear();
        true
    }
    fn valid(&self, r: &Rules, s: &State, forest: &[P]) -> bool {
        let mut ids = std::collections::HashSet::new();
        let mut id = |i| i > 0 && i <= s.next_id && ids.insert(i);
        s.next_id < u32::MAX - 100000
            && (!s.matchup.active() || s.trial && s.hero.is_some())
            && s.step < 100_000_000
            && s.rng != 0
            && s.eyes.valid(s, r)
            && s.frontier_valid(r)
            && s.tactics.valid(r, s)
            && s.difficulty > 0.
            && s.difficulty <= 1.5
            && s.leader.valid(r, s.hero, s.step)
            && s.war_valid(r)
            && s.kit.valid(r)
            && (s.hero.is_some() || s.kit.slots[..6].iter().all(Option::is_none))
            && s.environment_valid()
            && s.wave.extra.len() < 10000
            && s.wave.extra.iter().all(|&(t, k)| t > s.step && matches!(k, SPITTER | ELITE | CHAMPION))
            && s.tech.valid(r, s)
            && s.valid_perches(r)
            && (s.leader.id == 0 || s.units.iter().any(|u| u.id == s.leader.id && Some(u.k) == s.hero && u.alive()))
            && s.cues.len() <= 160
            && s.cues.iter().all(|e| e.start <= s.step && e.life > 0 && e.life < 100_000)
            && (s.wave.number <= r.waves || r.preset.endless)
            && s.wave.direction < 4
            && s.trees.len() == forest.len()
            && s.trees.iter().zip(forest).all(|(t, p)| t.p == *p && t.stock <= r.preset.stock())
            && s.wave.remaining <= s.wave.count
            && s.wave.count <= MAX_BODIES as u32
            && s.wave.start <= s.step
            && s.wave.next < 100_000_000
            && s.gold < 100_000_000
            && s.wood < 100_000_000
            && s.gold >= 0
            && s.wood >= 0
            && s.sites.first().is_some_and(|b| b.k == CC)
            && s.units.len() <= MAX_BODIES
            && s.units.iter().all(|u| {
                id(u.id)
                    && u.k.index() < r.units.len()
                    && u.side == u8::from(hostile(r, u.k))
                    && u.max > 0.
                    && s.inside(u.pos)
                    && s.inside(u.prev)
                    && u.hit <= s.step
                    && u.swing <= s.step
                    && u.age <= ticks(if u.hero() { r.champion.body_t } else { r.zombie.corpse_t })
                    && u.rank < 3
                    && u.due < 100_000_000
                    && u.phase >= 0.
                    && u.phase <= 1.
                    && (!u.selected || u.ally())
                    && u.goal.is_none_or(|p| s.inside(p))
            })
            && s.sites.iter().all(|b| {
                id(b.id)
                    && s.inside(b.p)
                    && b.k.index() < r.buildings.len()
                    && (!b.deep || b.k == crate::research::FROST && b.winter == 0)
                    && (b.winter == 0 || b.k == crate::research::FROST && b.winter > s.step)
                    && b.queue.len() <= r.build.queue
                    && b.hit <= s.step
                    && b.trained < 100_000_000
                    && b.produced >= 0
                    && b.produced < 100_000_000
                    && b.rally.is_none_or(|p| s.inside(p))
                    && b.queue.iter().all(|k| r.buildings[b.k].train.contains(k))
                    && b.trees.iter().all(|i| *i < s.trees.len())
            })
            && s.shots.iter().all(|m| {
                m.attack.index() < r.matrix.len()
                    && (m.kind != Projectile::Acid || m.shooter != 0)
                    && m.fired <= s.step
                    && m.due > s.step
                    && s.inside(m.src)
                    && s.inside(m.dst)
            })
    }
}
