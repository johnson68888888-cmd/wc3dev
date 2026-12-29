//! The recording stores the initial match and accepted human orders. All non-human controllers run again.
mod catalog;
mod resume;
pub(crate) mod viewer;
use crate::audit::{Checkpoint, Probe, Report};
use crate::research::Answer;
use crate::{Session, game::Sim, model::*, orders::Stamped, persistence, seats::Mode};
pub use catalog::replay_info;
use serde::{Deserialize, Serialize};
use std::ops::RangeInclusive;

#[derive(Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case", deny_unknown_fields)]
enum Opening {
    Arena {
        mass: bool,
    },
    Expedition {
        #[serde(with = "crate::kinds::fixed::lands")]
        map: usize,
        fog: bool,
        sky: usize,
    },
    Trial {
        hero: UnitKind,
        opponent: crate::wild::Aspect,
    },
    Siege {
        style: u8,
        tier: usize,
    },
}
#[derive(Serialize, Deserialize)]
struct Recording {
    version: u8,
    sources: Vec<crate::kinds::Source>,
    preset: Option<crate::Preset>,
    mode: Mode,
    seed: u32,
    difficulty: f32,
    opening: Opening,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    land: Option<crate::Spec>,
    until: u32,
    orders: Vec<Stamped>,
    checks: Vec<Checkpoint>,
    tail: Checkpoint,
}
impl Sim {
    pub fn open_siege(&mut self, r: &Rules, style: u8, tier: usize) -> Answer {
        let bytes = std::fs::read(self.data.join("formation.bin")).map_err(|_| "阵型文件不存在")?;
        let units = bytes.as_chunks::<4>().0.iter().map(|v| f32::from_le_bytes(*v)).collect::<Vec<_>>();
        self.five(r, &units, style, tier).then_some(()).ok_or("无法读取围城阵型")
    }
    pub fn recording(&self) -> Result<String, &'static str> {
        self.export(None)
    }
    fn export(&self, land: Option<crate::Spec>) -> Result<String, &'static str> {
        let s = &self.s;
        let opening = if s.war.mode > 0 {
            Opening::Siege { style: s.war.mode, tier: s.war.tier }
        } else if s.trial {
            Opening::Trial { hero: s.seats[s.acting].hero.ok_or("演练英雄不存在")?, opponent: s.matchup }
        } else if let Some(t) = s.trip {
            Opening::Expedition { map: t.key, fog: t.fog, sky: t.sky }
        } else {
            Opening::Arena { mass: s.heavy }
        };
        let record = Recording {
            version: persistence::VERSION,
            sources: self.keys.sources.clone(),
            preset: self.keys.profile.clone(),
            mode: s.mode.clone(),
            seed: s.land.seed,
            difficulty: s.difficulty,
            opening,
            land,
            until: s.step,
            orders: self.history.orders.clone(),
            checks: self.history.checks.clone(),
            tail: Checkpoint::new(s),
        };
        self.keys.using(|| serde_json::to_string(&record)).map_err(|_| "无法生成回放")
    }
    pub fn replay(&mut self, r: &Rules, text: &str, after: impl FnMut(&Sim)) -> Result<(), String> {
        let (g, mismatch) = self.reconstruct(r, text, None, after)?;
        if let Some(why) = mismatch {
            return Err(why);
        }
        *self = g;
        Ok(())
    }
    pub(crate) fn reconstruct(
        &self,
        r: &Rules,
        text: &str,
        range: Option<RangeInclusive<u32>>,
        after: impl FnMut(&Sim),
    ) -> Result<(Self, Option<String>), String> {
        self.reconstruct_from(r, text, range, None, after)
    }
    fn reconstruct_from(
        &self,
        r: &Rules,
        text: &str,
        range: Option<RangeInclusive<u32>>,
        saved: Option<&str>,
        mut after: impl FnMut(&Sim),
    ) -> Result<(Self, Option<String>), String> {
        let (mut record, mut g) = Recording::prepare(self, r, text)?;
        if let Some(saved) = saved {
            record.resume(&mut g, r, saved)?;
        }
        g.probe = range.map(Probe::new);
        g.inspect_phase("opening");
        let mut orders = &mut record.orders[g.history.orders.len()..];
        while g.s.step <= record.until {
            let step = g.s.step + 1;
            let count = Self::play_orders(r, &mut g, orders)?;
            orders = &mut orders[count..];
            if g.s.step == record.until {
                break;
            }
            if g.s.end != 0 || g.history.clock.paused {
                return Err(format!("回放第 {step} 步无法继续"));
            }
            let i = g.history.checks.len();
            g.step(r);
            after(&g);
            if let Some(&actual) = g.history.checks.get(i) {
                let check = record.checks.get(i).ok_or_else(|| format!("回放缺少第 {step} 步哈希"))?;
                if let Err(why) = check.compare(actual) {
                    return Ok((g, Some(why)));
                }
            }
            g.s.events.rows.clear();
        }
        if !orders.is_empty() {
            return Err("回放含结束后的指令".into());
        }
        g.s.events.rows.clear();
        g.resume_marks(r);
        if record.checks.len() != g.history.checks.len() {
            return Err("回放检查点数量无效".into());
        }
        let mismatch = record.tail.compare(Checkpoint::new(&g.s)).err();
        Ok((g, mismatch))
    }
    fn play_orders(r: &Rules, g: &mut Sim, orders: &mut [Stamped]) -> Result<usize, String> {
        let step = g.s.step + 1;
        let n = orders.partition_point(|c| c.step <= step);
        let batch = &mut orders[..n];
        if !batch.is_empty() {
            g.playback(r, batch).map_err(|e| format!("回放第 {step} 步指令无效，{e}"))?;
        }
        Ok(n)
    }
}
impl Recording {
    fn prepare(source: &Sim, r: &Rules, text: &str) -> Result<(Self, Sim), String> {
        persistence::check_header(r, text).map_err(|e| e.replace("存档", "回放"))?;
        let mut record: Recording = r.keys.using(|| serde_json::from_str(text)).map_err(|_| "回放格式或引用无效")?;
        let mut g = Sim {
            terrain: source.terrain.clone(),
            forest: source.forest.clone(),
            data: source.data.clone(),
            ..Sim::default()
        };
        record.orders.sort_by_key(Stamped::key);
        record.open(&mut g, r)?;
        Ok((record, g))
    }
    fn open(&mut self, g: &mut Sim, r: &Rules) -> Answer {
        self.mode.validate()?;
        if self.until >= 100_000_000 || !(0.1..=crate::waves::HELL).contains(&self.difficulty) {
            return Err("回放参数无效");
        }
        let waves = !self.mode.waves.is_empty();
        match self.opening {
            Opening::Arena { mass } if !mass || waves => {
                g.begin_mode(r, self.mode.clone(), self.seed, self.difficulty, mass)
            }
            Opening::Expedition { map, fog, sky } => {
                let field = r.maps.get(map).ok_or("回放地图无效")?;
                if let Some(spec) = &self.land
                    && !field.made.as_ref().is_some_and(|v| v.spec == *spec)
                {
                    return Err("回放地图参数不符");
                }
                let trip = field.trip(map, fog, sky);
                g.begin_trip(r, self.mode.clone(), trip, self.difficulty, self.seed)?
            }
            Opening::Trial { hero, opponent } if is_hero(hero) && waves && self.mode == r.mode => {
                if opponent.active() {
                    if self.mode.guards.is_none() {
                        return Err("演练缺少野外席位");
                    }
                    g.encounter(r, hero, opponent)
                } else {
                    g.trial(r, hero)
                }
            }
            Opening::Siege { style, tier } if waves && self.mode == r.mode => g.open_siege(r, style, tier)?,
            _ => return Err("回放的模式和席位不匹配"),
        }
        if g.s.land.seed != self.seed || g.s.difficulty != self.difficulty {
            return Err("回放种子或难度不符");
        }
        Ok(())
    }
}
impl Session {
    /// Verify from the initial seed. The live match is never modified by diagnostics.
    pub fn audit(&self, text: &str, range: Option<RangeInclusive<u32>>) -> Result<Report, String> {
        let (g, mismatch) = self.game.reconstruct(&self.rules, text, range, |_| {})?;
        Ok(Report::from_game(&g, mismatch))
    }
    pub fn recording(&self) -> Result<String, &'static str> {
        let land = self.game.s.trip.and_then(|t| self.rules.maps[t.key].made.as_ref()).map(|v| v.spec.clone());
        self.game.export(land)
    }
    pub fn replay(&mut self, text: &str) -> Result<(), String> {
        self.game.replay(&self.rules, text, |_| {})?;
        self.reset_stage();
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{digest, tests::setup, traces::CASES};
    #[test]
    fn replay_all_openings_without_selection() {
        let (r, _) = setup();
        for scene in CASES {
            let mut g = scene.start(&r);
            for &(at, order) in scene.orders() {
                while g.s.step < at {
                    g.step(&r)
                }
                g.command(&r, order).unwrap()
            }
            for _ in 0..10 {
                g.step(&r)
            }
            let expected = digest::full(&g.s);
            let file = g.recording().unwrap();
            assert!(!file.contains("picked") && !file.contains("squad") && !file.contains("cues"));
            let mut data: serde_json::Value = serde_json::from_str(&file).unwrap();
            data["orders"].as_array_mut().unwrap().reverse();
            g.replay(&r, &data.to_string(), |_| {}).unwrap();
            assert_eq!(digest::full(&g.s), expected, "{scene:?}");
            assert_eq!(g.recording().unwrap(), file);
        }
    }
    #[test]
    fn paused_commands_use_the_next_input_boundary_and_no_fake_ticks() {
        let (r, mut g) = setup();
        for line in
            [r#"{"op":"pause","paused":true}"#, r#"{"op":"speed","index":4}"#, r#"{"op":"all"}"#, r#"{"op":"stop"}"#]
        {
            g.command(&r, line).unwrap();
            g.step(&r)
        }
        assert!(g.command(&r, r#"{"op":"speed","index":5}"#).is_err());
        assert!(g.command(&r, r#"{"op":"hold","units":[99999999]}"#).is_err());
        assert_eq!(g.s.step, 0);
        assert_eq!(g.history.orders.len(), 3);
        assert!(g.history.orders.iter().all(|c| c.step == 1));
        let paused = g.recording().unwrap();
        let mut other = Sim::default();
        other.replay(&r, &paused, |_| {}).unwrap();
        assert_eq!(g.history.clock, other.history.clock);
        assert!(other.history.clock.paused);
        assert_eq!(digest::full(&other.s), digest::full(&g.s));
        g.command(&r, r#"{"op":"pause","paused":false}"#).unwrap();
        g.step(&r);
        assert_eq!(g.s.step, 1);
        other.replay(&r, &g.recording().unwrap(), |_| {}).unwrap();
        assert_eq!(digest::full(&other.s), digest::full(&g.s));
        let mut invalid: serde_json::Value = serde_json::from_str(&paused).unwrap();
        invalid["until"] = 1.into();
        assert!(other.replay(&r, &invalid.to_string(), |_| {}).is_err());
        assert_eq!(digest::full(&other.s), digest::full(&g.s));
    }
}
