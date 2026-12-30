//! Wire keys are qualified by source. Reject another data set before decoding state with its registry.
use crate::{game::Sim, kinds::Source, model::*};
use serde::{Deserialize, Serialize};
pub(crate) const VERSION: u8 = 9;
#[derive(Serialize)]
struct Save<'a> {
    version: u8,
    sources: &'a [Source],
    preset: &'a Option<crate::Preset>,
    state: &'a State,
    local: &'a crate::local::Selection,
    history: &'a crate::orders::History,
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
    local: crate::local::Selection,
    history: crate::orders::History,
}
pub(crate) fn check_header(r: &Rules, data: &str) -> Result<(), &'static str> {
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
    Ok(())
}
#[test]
fn damaged_outcome_cannot_end_the_live_game() {
    let (rules, mut game) = crate::tests::setup();
    let original = game.save();
    let mut bad: serde_json::Value = serde_json::from_str(&original).unwrap();
    bad["state"]["end"] = 2.into();
    assert!(!game.restore(&rules, &bad.to_string()));
    assert_eq!(game.save(), original);
}

impl Sim {
    pub fn save(&self) -> String {
        self.keys.using(|| {
            serde_json::to_string(&Save {
                version: VERSION,
                sources: &self.keys.sources,
                preset: &self.keys.profile,
                state: &self.s,
                local: &self.ui,
                history: &self.history,
            })
            .unwrap()
        })
    }
    pub fn restore(&mut self, r: &Rules, data: &str) -> bool {
        self.load(r, data).is_ok()
    }
    pub fn load(&mut self, r: &Rules, data: &str) -> Result<(), &'static str> {
        check_header(r, data)?;
        let BodyData { state, local, history } =
            r.keys.using(|| serde_json::from_str(data)).map_err(|_| "存档中有无效的类型或引用")?;
        if !(-1..=1).contains(&state.end)
            || state.step >= 100_000_000
            || !local.valid(&state)
            || !history.valid(&state)
            || !self.install_save(r, state)
        {
            return Err("存档规则状态无效");
        }
        self.ui = local.into();
        self.history = history;
        self.resume_marks(r);
        self.keys.clone_from(&r.keys);
        Ok(())
    }
    fn install_save(&mut self, r: &Rules, mut s: State) -> bool {
        if s.mode.validate().is_err()
            || s.mode.seats.len() != s.seats.0.len()
            || s.units.iter().any(|u| !s.mode.valid_id(u.seat) || u.credit.is_some_and(|x| !s.mode.valid_id(x)))
            || s.sites.iter().any(|b| !s.mode.valid_id(b.seat) || b.crew.iter().any(|u| u.seat != b.seat))
            || s.shots.iter().any(|m| !s.mode.valid_id(m.seat))
            || s.trip.is_some_and(|t| !r.maps.get(t.key).is_some_and(|m| t.matches(m)))
        {
            return false;
        }
        s.teams = crate::seats::Teams::new(&s.mode);
        for i in 0..s.mode.seats.len() {
            let id = s.mode.seats[i].id;
            s.acting = id;
            if !Self::valid_owner(&s, r) {
                return false;
            }
            s.seats[id].tech.refresh(r);
            s.refresh_gear(r);
            s.seats[id].sheet = s.hero_sheet(r);
        }
        s.acting = s.mode.viewer();
        s.seats[s.acting].kit.trial_level = s.journey.tier;
        let Some(board) = self.saved_board(r, &s) else { return false };
        let forest = board.as_ref().map_or(&self.forest, |b| &b.trees);
        if !self.valid(r, &s, forest) || !s.restore_champions(r) {
            return false;
        }
        s.restore_strains();
        self.install(board);
        self.s = s;
        self.near.rebuild(&self.s.units);
        self.field.rebuild(&self.s, r);
        self.changed = false;
        true
    }
    fn valid_owner(s: &State, r: &Rules) -> bool {
        let id = s.acting;
        let a = &s.seats[id];
        (0..100_000_000).contains(&a.gold)
            && (0..100_000_000).contains(&a.wood)
            && (!s.mode.slot(id).base || a.eliminated || s.base(id).is_some() || s.end != 0)
            && crate::seats::members(a.grants).all(|seat| s.mode.valid_id(seat) && s.friendly(seat))
            && s.frontier_valid(r)
            && a.record.fallen.is_none_or(|t| t <= s.step && a.eliminated)
            && a.record.ruins <= s.next_id
            && a.ai.valid(s)
            && a.ai.control.as_ref().is_none_or(|d| d.valid(s, r))
            && a.colony.as_ref().is_none_or(|c| c.valid(s, r))
            && a.rended.iter().all(|(&id, &(until, amount))| {
                id > 0 && id <= s.next_id && until < 100_000_000 && (0.0..=r.colony.legion.max_sunder).contains(&amount)
            })
            && a.ping.is_none_or(|ping| ping.step <= s.step && s.inside(ping.p))
            && a.tech.valid(r, s)
            && a.eyes.valid(s, r)
            && a.leader.valid(r, a.hero, s.step)
            && a.kit.valid(r)
            && a.kit.valid_artifacts(a.hero)
            && (a.hero.is_some()
                || a.kit.slots[..6].iter().flatten().all(|g| s.acting == s.mode.viewer() && g.heir.is_some()))
            && (a.leader.id == 0
                || s.units.iter().any(|u| u.seat == id && u.id == a.leader.id && Some(u.k) == a.hero && u.alive()))
    }
    fn valid_body(r: &Rules, s: &State, u: &Body) -> bool {
        u.k.index() < r.units.len()
            && ((!u.heal_off && u.heal_ready.is_none())
                || (r.units[u.k].skill == crate::rules::Skill::Heal
                    && u.heal_ready.is_none_or(|t| t <= s.step + ticks(r.ministry.interval))))
            && u.max > 0.
            && u.totem.is_none_or(|p| p == r.colony.totem.2 && s.seats[u.seat].colony.is_some())
            && s.inside(u.pos)
            && s.inside(u.prev)
            && u.hit <= s.step
            && u.swing <= s.step
            && u.age <= ticks(if u.hero() { r.champion.body_t } else { r.zombie.corpse_t })
            && u.rank < 3
            && u.due < 100_000_000
            && u.phase >= 0.
            && u.phase <= 1.
            && u.goal.is_none_or(|p| s.inside(p))
    }
    fn valid_site(r: &Rules, s: &State, b: &Site) -> bool {
        s.inside(b.p)
            && b.k.index() < r.buildings.len()
            && (!b.deep || b.k == crate::research::FROST && b.winter == 0)
            && (b.winter == 0 || b.k == crate::research::FROST && b.winter > s.step)
            && b.repair.is_none_or(|left| left > 0. && left <= b.max_hp(r, &s.seats[b.seat].tech))
            && (r.colony.camp(b.k).is_none() || s.seats[b.seat].colony.as_ref().is_some_and(|c| c.full))
            && b.queue.len() <= r.build.queue
            && b.hit <= s.step
            && b.trained < 100_000_000
            && b.produced >= 0
            && b.produced < 100_000_000
            && b.rally.is_none_or(|p| s.inside(p))
            && b.rally_unit.is_none_or(|id| b.rally.is_some() && id > 0 && id <= s.next_id)
            && b.queue.iter().all(|k| r.buildings[b.k].train.contains(k))
            && b.trees.iter().all(|i| *i < s.trees.len())
    }
    fn valid(&self, r: &Rules, s: &State, forest: &[P]) -> bool {
        let mut ids = std::collections::HashSet::new();
        let mut id = |i| i > 0 && i <= s.next_id && ids.insert(i);
        s.next_id < u32::MAX - 100000
            && (!s.matchup.active() || s.trial && s.seats[s.acting].hero.is_some())
            && s.streams.valid()
            && s.journey.valid(r)
            && s.tactics.valid(r, s)
            && s.difficulty > 0.
            && s.difficulty <= crate::waves::HELL
            && s.war_valid(r)
            && s.valid_chapter(r)
            && s.environment_valid()
            && s.valid_perches(r)
            && s.valid_waves(r)
            && s.valid_vigil(r)
            && s.seats.0.iter().all(|a| a.streak.valid(r, s.step, a.kills))
            && s.trees.len() == forest.len()
            && s.trees.iter().zip(forest).all(|(t, p)| t.p == *p && t.stock <= r.preset.stock())
            && s.units.len() <= MAX_BODIES
            && s.units.iter().all(|u| id(u.id) && Self::valid_body(r, s, u))
            && s.sites.iter().all(|b| id(b.id) && Self::valid_site(r, s, b))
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
