//! All player decisions pass through the same validators. Rejections leave the command log untouched.
mod control;
mod timeline;
use crate::tactics::Intent;
use crate::{game::Sim, model::*};
use serde::{Deserialize, Serialize};
pub(crate) use timeline::{History, Stamped};
#[derive(Clone, Deserialize, Serialize)]
#[serde(tag = "op", rename_all = "snake_case")]
pub(crate) enum Order {
    Legacy {
        start: Box<crate::legacy::Start>,
    },
    Infest {
        cmd: crate::waves::colony::Action,
    },
    Deputy {
        #[serde(flatten)]
        settings: crate::seats::deputy::Update,
    },
    HeroPilot {
        on: Option<bool>,
        choose: Option<bool>,
    },
    Blueprint {
        draft: crate::seats::deputy::Draft,
    },
    Control {
        #[serde(default)]
        units: Vec<u32>,
        #[serde(default)]
        sites: Vec<u32>,
        #[serde(default)]
        all: bool,
        ai: bool,
    },
    PriestHeal {
        units: Vec<u32>,
        on: bool,
    },
    Delegate {
        module: crate::seats::Domain,
        enabled: bool,
    },
    Signal {
        p: P,
        help: bool,
    },
    SendResources {
        to: SeatId,
        gold: i32,
        wood: i32,
    },
    Barter {
        wood: bool,
    },
    Authorize {
        seat: SeatId,
        enabled: bool,
    },
    Gear {
        cmd: crate::gear::Action,
    },
    Buy {
        k: usize,
    },
    Sell {
        slot: usize,
    },
    Use {
        slot: usize,
    },
    Rearrange {
        slot: usize,
        to: usize,
    },
    Build {
        k: Building,
        p: P,
        #[serde(default)]
        vertical: bool,
    },
    Rampart {
        k: Building,
        p: P,
        q: P,
        /// Build on past a spot that cannot take a piece, as a player's drag does.
        #[serde(default, skip_serializing_if = "std::ops::Not::not")]
        gaps: bool,
    },
    Upgrade {
        site: u32,
    },
    Train {
        k: UnitKind,
        site: u32,
    },
    Cancel {
        site: u32,
        #[serde(default)]
        slot: Option<usize>,
    },
    Remove {
        site: u32,
    },
    Repair {
        site: u32,
        #[serde(default, skip_serializing_if = "std::ops::Not::not")]
        all: bool,
    },
    /// Machine buildings off the grid or back on it.
    Power {
        sites: Vec<u32>,
        on: bool,
    },
    Overload {
        site: u32,
    },
    Hold {
        units: Vec<u32>,
    },
    Stop {
        units: Vec<u32>,
    },
    Move {
        units: Vec<u32>,
        p: P,
        #[serde(default)]
        kind: Intent,
        #[serde(default)]
        queued: bool,
    },
    Attack {
        units: Vec<u32>,
        id: u32,
        #[serde(default)]
        queued: bool,
    },
    Skip,
    Pause {
        paused: bool,
    },
    Speed {
        index: u8,
    },
    Rally {
        site: u32,
        p: P,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        unit: Option<u32>,
    },
    Study {
        #[serde(with = "crate::kinds::fixed::subjects")]
        key: usize,
        pick: Option<u8>,
        site: Option<u32>,
    },
    Abandon {
        #[serde(with = "crate::kinds::fixed::subjects")]
        key: usize,
    },
    Unload {
        site: u32,
        slot: Option<usize>,
    },
    Learn {
        slot: usize,
    },
    Gift {
        tier: usize,
        pick: usize,
    },
    Toggle {
        slot: usize,
    },
    Cast {
        slot: usize,
        #[serde(default)]
        p: Option<P>,
    },
}
type ResultText = Result<(), &'static str>;
impl Sim {
    pub fn site_index(&self, site: u32) -> Option<usize> {
        self.s.sites.iter().position(|b| b.seat == self.s.acting && b.id == site && b.hp > 0.)
    }
    pub fn affordable(&self, d: &Spec) -> ResultText {
        for k in &d.needs {
            if !self.s.sites.iter().any(|b| b.seat == self.s.acting && b.ready() && b.k == *k) {
                return Err(match *k {
                    Building::TOWER => "需要先建好箭塔",
                    Building::HERO_ALTAR => "需要先建好英雄祭坛",
                    _ => "需要先建好兵营",
                });
            }
        }
        match (self.s.seats[self.s.acting].gold < d.gold, self.s.seats[self.s.acting].wood < d.wood) {
            (true, _) => Err("金币不足"),
            (_, true) => Err("木材不足"),
            _ => Ok(()),
        }
    }
    fn train(&mut self, r: &Rules, k: UnitKind, site: u32) -> ResultText {
        let i = self.site_index(site).ok_or("请先选择建筑")?;
        self.recruit_check(r, k, &self.s.sites[i], self.population(r))?;
        let (gold, wood) = self.training_cost(r, k);
        self.s.seats[self.s.acting].gold -= gold;
        self.s.seats[self.s.acting].wood -= wood;
        self.s.sites[i].queue.push(k);
        self.s.emit(Event::Commerce);
        Ok(())
    }
    pub(crate) fn recruit_check(&self, r: &Rules, k: UnitKind, b: &Site, population: (i32, i32)) -> ResultText {
        if !b.ready() || !r.buildings[b.k].train.contains(&k) {
            return Err("此处无法招募");
        }
        if self.s.seats[self.s.acting].tech.busy(b.id) {
            return Err("兵营正在研究");
        }
        if b.queue.len() >= r.build.queue {
            return Err("训练队列已满");
        }
        let d = &r.units[k];
        self.s.contract_order(r, k)?;
        self.affordable(d)?;
        if is_hero(k)
            && (self.s.seats[self.s.acting].hero.is_some_and(|key| key != k)
                || self.s.units.iter().any(|u| u.seat == self.s.acting && u.hero() && u.alive())
                || self.s.sites.iter().any(|s| s.seat == self.s.acting && s.queue.iter().any(|q| is_hero(*q))))
        {
            return Err("只能召唤一名英雄");
        }
        let (used, cap) = population;
        if used + d.pop > cap {
            return Err("人口不足，请建造民居");
        }
        let (gold, wood) = self.training_cost(r, k);
        if self.s.seats[self.s.acting].gold < gold || self.s.seats[self.s.acting].wood < wood {
            return Err("复活资源不足");
        }
        Ok(())
    }
    fn execute(&mut self, r: &Rules, o: Order) -> ResultText {
        match o {
            Order::Pause { paused } => {
                self.history.clock.paused = paused;
                return Ok(());
            }
            Order::Speed { index } if index < 5 => {
                self.history.clock.speed = index;
                return Ok(());
            }
            Order::Speed { .. } => return Err("无效速度"),
            _ => {}
        }
        if self.s.end != 0 {
            return Err("战役已经结束");
        }
        if let Order::Infest { cmd } = o {
            return self.horde_action(r, cmd);
        }
        if self.s.seats[self.s.acting].eliminated || !self.s.teams.guided(self.s.acting) {
            return Err("此席位无法指挥");
        }
        use Order::*;
        match o {
            Legacy { start } => return self.inherit(r, *start),
            Deputy { settings } => return self.configure_deputy(r, settings),
            HeroPilot { on, choose } => return self.hero_pilot(on, choose),
            Blueprint { draft } => return self.blueprint(r, draft),
            Control { units, sites, all, ai } => return self.control_targets(units, sites, all, ai),
            PriestHeal { units, on } => return self.priest_heal(r, units, on),
            Delegate { module, enabled } => return self.delegate(r, module, enabled),
            Signal { p, help } => return self.signal(p, help),
            SendResources { to, gold, wood } => return self.transfer(r, to, gold, wood),
            Barter { wood } => return self.barter(r, wood),
            Authorize { seat, enabled } => return self.authorize(seat, enabled),
            Build { k, p, vertical } => return self.build(r, k, p, vertical),
            Rampart { k, p, q, gaps } => return self.rampart(r, k, p, q, gaps),
            Gear { cmd } => return self.gear(r, cmd),
            Buy { k } => return self.buy_supply(r, k),
            Sell { slot } => return self.sell_supply(r, slot),
            Use { slot } => return self.use_supply(r, slot),
            Rearrange { slot, to } => return self.s.seats[self.s.acting].kit.arrange(&r.stores, slot, to),
            Upgrade { site } => return self.upgrade(r, site),
            Train { k, site } => return self.train(r, k, site),
            Study { key, pick, site } => return self.research(r, key, pick, site),
            Abandon { key } => return self.cancel_research(key),
            Unload { site, slot } => return self.unload(r, site, slot),
            Cancel { site, slot } => return self.cancel(r, site, slot),
            Remove { site } => return self.remove(r, site),
            Repair { site, .. } => return self.repair(r, site),
            Power { sites, on } => {
                for site in sites {
                    self.switch(site, on)?
                }
            }
            Overload { site } => return self.overdrive(r, site),
            Rally { p, site, unit } => return self.rally(r, site, p, unit),
            Move { p, kind, queued, units } => return self.order_point(r, p, kind, queued, units),
            Attack { id, queued, units } => return self.concentrate(r, id, queued, units),
            Hold { units } => return self.stand_down(units, true),
            Stop { units } => return self.stand_down(units, false),
            Learn { slot } => return self.learn(r, slot),
            Gift { tier, pick } => return self.gift(r, tier, pick),
            Toggle { slot } => return self.toggle(r, slot),
            Cast { slot, p } => return self.cast(r, slot, p),
            Skip => self.expedite(r)?,
            Pause { .. } | Speed { .. } | Infest { .. } => unreachable!(),
        }
        Ok(())
    }
}
