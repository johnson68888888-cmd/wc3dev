//! Local-only input. A mouse press reads one immutable frame and never the simulation world.
//! The worker receives the same read-only selection for building the HUD and the local save section.
mod prepare;
use crate::{game::Sim, model::*, probe::Capsule, research::Answer, tactics::Window};
use glam::Vec3;
pub(crate) use prepare::{Action, prepare};
use serde::{Deserialize, Serialize};
use std::{
    collections::{BTreeMap, BTreeSet},
    sync::Arc,
};

#[derive(Default, Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Selection {
    pub site: u32,
    pub inspect: u32,
    pub picked: BTreeSet<u32>,
    pub squads: BTreeMap<u32, u16>,
}

#[derive(Deserialize)]
#[serde(tag = "op", rename_all = "snake_case")]
enum Gesture {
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
}

pub struct Pad {
    own: bool,
    id: u32,
    k: Building,
    p: P,
    vertical: bool,
    ready: bool,
    busy: bool,
}
pub fn pads<'a>(s: &'a State, r: &'a Rules) -> impl Iterator<Item = Pad> + 'a {
    s.sites.iter().filter(|b| b.hp > 0. && s.sees_site(r, b)).map(|b| Pad {
        own: b.seat == s.acting,
        id: b.id,
        k: b.k,
        p: b.p,
        vertical: b.vertical,
        ready: b.ready(),
        busy: s.seats[b.seat].tech.busy(b.id) || !b.queue.is_empty(),
    })
}
impl Selection {
    pub fn valid(&self, s: &State) -> bool {
        self.site <= s.next_id
            && self.inspect <= s.next_id
            && self.picked.len() <= MAX_BODIES
            && self.squads.len() <= MAX_BODIES
            && self.picked.iter().chain(self.squads.keys()).all(|i| *i > 0 && *i <= s.next_id)
            && self.squads.values().all(|m| *m <= 511)
    }
    fn focus(&mut self, id: u32) {
        self.site = id;
        self.inspect = 0;
        self.picked.clear()
    }
    fn apply(&mut self, r: &Rules, actors: &[Capsule], sites: &[Pad], g: Gesture) -> Answer {
        use Gesture::*;
        match g {
            Select { lo, hi, add } => self.select(r, actors, sites, lo, hi, add),
            Filter { k } => {
                if k.index() >= r.units.len() {
                    return Err("无效兵种");
                }
                self.picked =
                    actors.iter().filter(|u| u.ally && u.k == k && self.picked.contains(&u.id)).map(|u| u.id).collect();
            }
            All | Hero => {
                self.focus(0);
                self.picked.extend(actors.iter().filter(|u| u.ally && (matches!(g, All) || is_hero(u.k))).map(|u| u.id))
            }
            Home => self.focus(sites.iter().find(|b| b.own && b.k == CC).ok_or("指挥中心已失守")?.id),
            Pick { id, add, window } => {
                if let Some(pad) = sites.iter().find(|b| b.id == id) {
                    self.view_site(pad);
                    return Ok(());
                }
                let u = actors.iter().find(|u| u.id == id && (u.ally || u.visible)).ok_or("目标已离开视野")?;
                if u.ally {
                    self.window(actors, Some((id, u.k)), add, window)
                } else {
                    self.focus(0);
                    self.inspect = id
                }
            }
            Drag { window, add } => self.window(actors, None, add, Some(window)),
            Squad { number, store, add } => self.squad(actors, number, store, add)?,
            Idle { all } => self.idle(actors, all)?,
        }
        Ok(())
    }
    fn view_site(&mut self, pad: &Pad) {
        if pad.own {
            self.focus(pad.id)
        } else {
            self.focus(0);
            self.inspect = pad.id;
        }
    }
    fn begin(&mut self, add: bool) {
        if !add {
            self.picked.clear()
        }
        self.site = 0;
        self.inspect = 0;
    }
    fn toggle_pick(&mut self, id: u32, add: bool) {
        if !add || !self.picked.remove(&id) {
            self.picked.insert(id);
        }
    }
    fn window(&mut self, actors: &[Capsule], kind: Option<(u32, UnitKind)>, add: bool, w: Option<Window>) {
        self.begin(add);
        for u in actors.iter().filter(|u| u.ally) {
            let include = kind.is_some_and(|k| k.0 == u.id)
                || w.as_ref().is_some_and(|w| {
                    kind.is_none_or(|k| u.k == k.1)
                        && (w.contains(Vec3::new(u.pos.0, u.base + u.tall * 0.46, u.pos.1))
                            || w.contains(Vec3::new(u.pos.0, u.base + 0.07, u.pos.1)))
                });
            if include {
                self.toggle_pick(u.id, add && w.is_none())
            }
        }
    }
    fn select(&mut self, r: &Rules, actors: &[Capsule], sites: &[Pad], a: P, b: P, add: bool) {
        let click = a.dist2(b) < 0.49;
        self.begin(add);
        let (mut best, mut id) = (1.7, None);
        for u in actors.iter().filter(|u| u.ally) {
            if click {
                if u.pos.dist2(a) < best {
                    best = u.pos.dist2(a);
                    id = Some(u.id);
                }
            } else if u.pos.0 >= a.0.min(b.0)
                && u.pos.0 <= a.0.max(b.0)
                && u.pos.1 >= a.1.min(b.1)
                && u.pos.1 <= a.1.max(b.1)
            {
                self.picked.insert(u.id);
            }
        }
        if let Some(i) = id {
            self.toggle_pick(i, add);
            return;
        }
        if click {
            for site in sites {
                let (w, h) = r.buildings[site.k].dims(site.vertical);
                if (site.p.0 - a.0).abs() <= w as f32 * 0.5 + 0.32 && (site.p.1 - a.1).abs() <= h as f32 * 0.5 + 0.32 {
                    self.view_site(site);
                    return;
                }
            }
        }
    }
    fn squad(&mut self, actors: &[Capsule], number: u8, store: bool, add: bool) -> Answer {
        if !(1..=9).contains(&number) {
            return Err("编队编号无效");
        }
        let bit = 1u16 << (number - 1);
        if store {
            if !add {
                self.squads.retain(|_, m| {
                    *m &= !bit;
                    *m != 0
                })
            }
            for u in actors.iter().filter(|u| u.ally && self.picked.contains(&u.id)) {
                *self.squads.entry(u.id).or_default() |= bit;
            }
        } else {
            let mut members =
                actors.iter().filter(|u| u.ally && self.squads.get(&u.id).is_some_and(|m| m & bit != 0)).map(|u| u.id);
            let first = members.next().ok_or("此编队没有可用部队")?;
            // End the borrow before clearing a previous selection.
            let others = members.collect::<Vec<_>>();
            self.begin(add);
            self.picked.insert(first);
            self.picked.extend(others)
        }
        Ok(())
    }
    fn idle(&mut self, actors: &[Capsule], all: bool) -> Answer {
        let start = if all {
            0
        } else {
            actors.iter().position(|u| u.ally && self.picked.contains(&u.id)).map_or(0, |i| i + 1)
        };
        let mut choices = actors.iter().cycle().skip(start).take(actors.len()).filter(|u| u.idle);
        let first = choices.next().ok_or("没有闲置士兵")?;
        self.focus(0);
        self.picked.insert(first.id);
        if all {
            self.picked.extend(choices.map(|u| u.id))
        }
        Ok(())
    }
}
impl Sim {
    pub fn focus(&mut self, id: u32) {
        Arc::make_mut(&mut self.ui).focus(id)
    }
    pub fn marked(&self, u: &Body) -> bool {
        self.s.controls(u.seat) && self.ui.picked.contains(&u.id)
    }
}
impl Sim {
    /// Retire local references only when the frame is prepared. Rules never depend on the projection.
    pub fn retire_targets(&mut self) {
        for msg in &self.s.events.rows {
            match msg.event {
                Event::Death(id) | Event::Entered(id) => {
                    if self.ui.picked.contains(&id) || self.ui.inspect == id || self.ui.squads.contains_key(&id) {
                        let ui = Arc::make_mut(&mut self.ui);
                        ui.picked.remove(&id);
                        if ui.inspect == id {
                            ui.inspect = 0
                        }
                        if matches!(msg.event, Event::Death(_)) {
                            ui.squads.remove(&id);
                        }
                    }
                }
                Event::Removed(id) if self.ui.inspect == id => Arc::make_mut(&mut self.ui).inspect = 0,
                Event::Removed(id) if self.ui.site == id => Arc::make_mut(&mut self.ui).site = 0,
                _ => {}
            }
        }
    }
}
