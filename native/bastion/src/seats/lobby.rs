//! The lobby describes only selectable cities. Trusted mode data supplies races, costs and special controllers.
use super::*;
const DIRECTOR: u8 = 254;
const GUARD: u8 = 255;

#[derive(Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Town {
    pub human: bool,
    pub level: u8,
    pub team: u8,
    pub color: [u8; 3],
    pub start: usize,
}
#[derive(Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Lobby {
    pub key: usize,
    pub p: P,
    pub level: f32,
    pub sky: usize,
    pub fog: bool,
    pub waves: bool,
    pub split: bool,
    pub rivals: bool,
    pub towns: Vec<Town>,
}
impl Lobby {
    pub(crate) fn assemble(&self, r: &Rules) -> Result<Mode, &'static str> {
        let map = r.maps.get(self.key).ok_or("没有这张地图")?;
        let n = self.towns.len();
        if n == 0 || n > map.starts.len() {
            return Err("参战人数超出地图可用的城址");
        }
        let mut mode = r.mode.clone();
        let city = mode.slot(mode.viewer()).clone();
        let guard = mode.guards.map(|id| mode.slot(id).clone()).ok_or("缺少野外守军")?;
        let original = mode.waves.first().ok_or("缺少尸潮配置")?.to_owned();
        let source = mode.slot(original.seat).clone();
        let contest = self.contested()?;
        if n == 1 && !self.split && self.towns[0].team == city.team {
            let cfg = &mut mode.seats[city.id.index()];
            self.towns[0].apply(cfg, self.p);
            mode.validate()?;
            return Ok(mode);
        }
        self.assign(&mut mode, &city, &map.starts)?;
        mode.key = match (contest, self.waves) {
            (true, true) => "core:siege_skirmish",
            (true, false) => "core:skirmish",
            _ => "core:coalition",
        }
        .into();
        mode.victory = if contest { Victory::LastTeam } else { Victory::SurviveWaves };
        mode.treaties.clear();
        mode.waves.clear();
        if self.waves {
            let routes = if self.split { &r.wave.twin[..] } else { std::slice::from_ref(&original.approach) };
            for (i, &approach) in routes.iter().enumerate() {
                let seat = SeatId(mode.seats.len() as u8);
                let team = if self.rivals { DIRECTOR - i as u8 } else { DIRECTOR };
                let color = if i == 0 { source.color } else { [178, 120, 255] };
                mode.waves.push(Source { seat, approach });
                mode.seats.push(Slot { id: seat, team, color, ..source.clone() });
                if i == 0 || self.rivals {
                    mode.treaties.push(Treaty { a: team, b: GUARD, stance: Stance::Neutral, share_sight: false })
                }
            }
        }
        let id = SeatId(mode.seats.len() as u8);
        mode.guards = Some(id);
        mode.seats.push(Slot { id, team: GUARD, ..guard });
        mode.validate()?;
        Ok(mode)
    }
    fn contested(&self) -> Result<bool, &'static str> {
        if self.split && !self.waves || self.rivals && !self.split {
            return Err("请核对尸潮数量和阵营关系");
        }
        let contest = self.towns.iter().any(|t| t.team != self.towns[0].team);
        if !self.waves && !contest {
            return Err("混战至少需要两支不同的队伍");
        }
        Ok(contest)
    }
    fn assign(&self, mode: &mut Mode, city: &Slot, starts: &[P]) -> crate::research::Answer {
        let n = self.towns.len();
        mode.seats.clear();
        for (i, town) in self.towns.iter().enumerate() {
            let start = *starts.get(town.start).ok_or("请重新选择城址")?;
            if !(1..=8).contains(&town.team)
                || self.towns[..i].iter().any(|a| a.color == town.color || a.start == town.start)
            {
                return Err("请选择不同的旗色和城址，并核对队伍");
            }
            let mut cfg = city.clone();
            cfg.id = SeatId(i as u8);
            town.apply(&mut cfg, if n == 1 { self.p } else { start });
            mode.seats.push(cfg);
        }
        Ok(())
    }
    pub(crate) fn open(self, g: &mut crate::game::Sim, r: &Rules) -> crate::research::Answer {
        if self.towns.iter().filter(|t| t.human).count() != 1 {
            return Err("请选择一名玩家，其余城主可用电脑代管");
        }
        let mode = self.assemble(r)?;
        g.enter_map(r, mode, self.key, self.level, self.fog, self.sky)
    }
}
impl Town {
    fn apply(&self, cfg: &mut Slot, spawn: P) {
        cfg.controller = if self.human { Controller::Human } else { Controller::Ai };
        if !self.human {
            cfg.ai_level = self.level;
        }
        cfg.team = self.team;
        cfg.color = self.color;
        cfg.spawn = spawn;
    }
}
