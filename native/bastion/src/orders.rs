//! All player decisions pass through the same validators. Rejections leave the command log untouched.
use crate::tactics::{Intent, Window};
use crate::{game::Sim, model::*};
use serde::Deserialize;
#[derive(Deserialize)]
#[serde(tag = "op", rename_all = "snake_case")]
enum Order {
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
    },
    Upgrade,
    Train {
        k: UnitKind,
    },
    Cancel,
    Remove,
    Repair,
    Hold,
    Stop,
    Select {
        lo: P,
        hi: P,
        add: bool,
    },
    Filter {
        k: UnitKind,
    },
    All,
    Hero,
    Home,
    Move {
        p: P,
        #[serde(default)]
        kind: Intent,
        #[serde(default)]
        queued: bool,
    },
    Attack {
        id: u32,
        #[serde(default)]
        queued: bool,
    },
    Pick {
        id: u32,
        #[serde(default)]
        add: bool,
        window: Option<Window>,
    },
    Drag {
        window: Window,
        add: bool,
    },
    Squad {
        number: u8,
        store: bool,
        #[serde(default)]
        add: bool,
    },
    Idle {
        all: bool,
    },
    Skip,
    Study {
        key: usize,
        pick: Option<u8>,
        site: Option<u32>,
    },
    Abandon {
        key: usize,
    },
    Unload {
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
    pub fn selected(&self) -> Option<usize> {
        self.s.sites.iter().position(|b| b.id == self.s.selected && b.hp > 0.)
    }
    pub fn affordable(&self, d: &Spec) -> ResultText {
        for k in &d.needs {
            if !self.s.sites.iter().any(|b| b.ready() && b.k == *k) {
                return Err(match *k {
                    Building::TOWER => "需要先建好箭塔",
                    Building::HERO_ALTAR => "需要先建好英雄祭坛",
                    _ => "需要先建好兵营",
                });
            }
        }
        match (self.s.gold < d.gold, self.s.wood < d.wood) {
            (true, _) => Err("金币不足"),
            (_, true) => Err("木材不足"),
            _ => Ok(()),
        }
    }
    fn train(&mut self, r: &Rules, k: UnitKind) -> ResultText {
        let i = self.selected().ok_or("请先选择建筑")?;
        let b = &self.s.sites[i];
        if !b.ready() || !r.buildings[b.k].train.contains(&k) {
            return Err("此处无法招募");
        }
        if self.s.tech.busy(b.id) {
            return Err("兵营正在研究");
        }
        if b.queue.len() >= r.build.queue {
            return Err("训练队列已满");
        }
        let d = &r.units[k];
        self.s.contract_order(r, k)?;
        self.affordable(d)?;
        if is_hero(k)
            && (self.s.hero.is_some_and(|key| key != k)
                || self.s.units.iter().any(|u| u.hero() && u.alive())
                || self.s.sites.iter().any(|s| s.queue.iter().any(|q| is_hero(*q))))
        {
            return Err("只能召唤一名英雄");
        }
        let (used, cap) = self.population(r);
        if used + d.pop > cap {
            return Err("人口不足，请建造民居");
        }
        let (gold, wood) = self.training_cost(r, k);
        if self.s.gold < gold || self.s.wood < wood {
            return Err("复活资源不足");
        }
        self.s.gold -= gold;
        self.s.wood -= wood;
        self.s.sites[i].queue.push(k);
        self.sound |= 1 << 7;
        Ok(())
    }
    pub fn focus(&mut self, id: u32) {
        self.s.tactics.inspect = 0;
        self.s.selected = id;
        for u in &mut self.s.units {
            u.selected = false
        }
    }
    fn select(&mut self, r: &Rules, a: P, b: P, add: bool) {
        let click = a.dist2(b) < 0.49;
        if !add {
            self.focus(0)
        }
        self.s.tactics.inspect = 0;
        self.s.selected = 0;
        let mut best = 1.7;
        let mut index = None;
        for (i, u) in self.s.units.iter_mut().enumerate() {
            if !u.ally() || !u.alive() {
                continue;
            }
            if click {
                if u.pos.dist2(a) < best {
                    best = u.pos.dist2(a);
                    index = Some(i)
                }
            } else if u.pos.0 >= a.0.min(b.0)
                && u.pos.0 <= a.0.max(b.0)
                && u.pos.1 >= a.1.min(b.1)
                && u.pos.1 <= a.1.max(b.1)
            {
                u.selected = true
            }
        }
        if let Some(i) = index {
            self.s.units[i].selected = !add || !self.s.units[i].selected;
            return;
        }
        if click {
            for site in &self.s.sites {
                let (w, h) = r.buildings[site.k].dims(site.vertical);
                if (site.p.0 - a.0).abs() <= w as f32 * 0.5 + 0.32 && (site.p.1 - a.1).abs() <= h as f32 * 0.5 + 0.32 {
                    self.focus(site.id);
                    return;
                }
            }
        }
    }
    fn execute(&mut self, r: &Rules, o: Order) -> ResultText {
        use Order::*;
        match o {
            Build { k, p, vertical } => return self.build(r, k, p, vertical),
            Rampart { k, p, q } => return self.rampart(r, k, p, q),
            Gear { cmd } => return self.gear(r, cmd),
            Buy { k } => return self.buy_supply(r, k),
            Sell { slot } => return self.sell_supply(r, slot),
            Use { slot } => return self.use_supply(r, slot),
            Rearrange { slot, to } => return self.s.kit.arrange(&r.stores, slot, to),
            Upgrade => return self.upgrade(r),
            Train { k } => return self.train(r, k),
            Study { key, pick, site } => return self.research(r, key, pick, site),
            Abandon { key } => return self.cancel_research(key),
            Unload { slot } => return self.unload(r, slot),
            Cancel => return self.cancel(r),
            Remove => return self.remove(r),
            Repair => return self.repair(r),
            Select { lo, hi, add } => self.select(r, lo, hi, add),
            Move { p, kind, queued } => return self.order_point(r, p, kind, queued),
            Attack { id, queued } => return self.concentrate(r, id, queued),
            Pick { id, add, window } => return self.identify(r, id, add, window),
            Drag { window, add } => self.pick_window(r, None, add, Some(window)),
            Squad { number, store, add } => return self.squad(number, store, add),
            Idle { all } => return self.idle(all),
            Hold | Stop => {
                for u in &mut self.s.units {
                    if u.selected {
                        if u.hero() {
                            self.s.kit.pending = 0
                        }
                        self.s.tactics.cancel(u.id);
                        u.stand(matches!(o, Hold))
                    }
                }
            }
            Learn { slot } => return self.learn(r, slot),
            Gift { tier, pick } => return self.gift(r, tier, pick),
            Toggle { slot } => return self.toggle(r, slot),
            Cast { slot, p } => return self.cast(r, slot, p),
            Filter { k } if k.index() < r.units.len() => {
                for u in &mut self.s.units {
                    u.selected &= u.k == k
                }
            }
            All | Hero => {
                self.s.tactics.inspect = 0;
                self.s.selected = 0;
                for u in &mut self.s.units {
                    u.selected = u.alive() && u.ally() && (matches!(o, All) || u.hero())
                }
            }
            Home => self.focus(self.s.sites[0].id),
            Skip if self.s.wave.number < r.waves && self.s.wave.remaining == 0 => self.s.wave.next = self.s.step + 1,
            _ => return Err("当前无法执行"),
        }
        Ok(())
    }
    pub fn command(&mut self, r: &Rules, text: &str) -> ResultText {
        if self.s.end != 0 {
            return Err("战役已经结束");
        }
        let cmd: Order = serde_json::from_str(text)
            .or_else(|_| r.keys.using(|| serde_json::from_str(text)))
            .map_err(|_| "无效指令")?;
        let key = match &cmd {
            Order::Build { k, .. } | Order::Rampart { k, .. } => Some(r.keys.buildings.get(k.index())),
            Order::Train { k } | Order::Filter { k } => Some(r.keys.units.get(k.index())),
            _ => None,
        };
        let logged = if let Some(id) = key {
            let mut record: serde_json::Value = serde_json::from_str(text).map_err(|_| "无效指令")?;
            record["k"] = serde_json::json!(id.ok_or("无效单位或建筑")?);
            record.to_string()
        } else {
            text.to_owned()
        };
        self.execute(r, cmd)?;
        self.s.log.push((self.s.step, logged));
        Ok(())
    }
}
