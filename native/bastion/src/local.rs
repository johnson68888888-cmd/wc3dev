//! Local-only input. A mouse press reads one immutable frame and never the simulation world.
//! The worker receives the same read-only selection for building the HUD and the local save section.
mod buildings;
pub(crate) mod picking;
pub(crate) mod plots;
mod prepare;
mod selection;
use crate::{game::Sim, model::*, probe::Capsule, research::Answer, tactics::Window};
use buildings::Group;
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
    /// Every selected building. `site` is the one whose card is open.
    #[serde(default)]
    pub wards: BTreeSet<u32>,
    /// The kind whose card a mixed company shows.
    #[serde(default)]
    pub lead: Option<UnitKind>,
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
    Ward {
        id: u32,
        mode: buildings::Pick,
    },
    Clear,
    /// The next kind of a mixed selection opens its card.
    Cycle {
        #[serde(default)]
        back: bool,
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
    pub own: bool,
    pub id: u32,
    k: Building,
    p: P,
    /// Ground height under its centre.
    y: f32,
    vertical: bool,
    enemy: bool,
    ready: bool,
    busy: bool,
}
pub fn pads<'a>(g: &'a Sim, r: &'a Rules) -> impl Iterator<Item = Pad> + 'a {
    let s = &g.s;
    s.sites.iter().filter(|b| b.hp > 0. && s.sees_site(r, b)).map(|b| Pad {
        own: b.seat == s.acting,
        id: b.id,
        k: b.k,
        p: b.p,
        y: g.height(b.p),
        enemy: s.enemy(b.seat),
        vertical: b.vertical,
        ready: b.ready(),
        busy: s.seats[b.seat].tech.busy(b.id) || !b.queue.is_empty(),
    })
}
impl Pad {
    pub fn dims(&self, r: &Rules) -> (i32, i32) {
        r.buildings[self.k].dims(self.vertical)
    }
    pub fn at(&self) -> P {
        self.p
    }
    pub fn footing(&self) -> f32 {
        self.y
    }
    pub fn hostile(&self) -> bool {
        self.enemy
    }
    fn inside(&self, w: &Window) -> bool {
        w.contains(Vec3::new(self.p.0, self.y + 1., self.p.1))
    }
}
impl Capsule {
    /// The point a selection box has to cover.
    fn chest(&self) -> Vec3 {
        Vec3::new(self.pos.0, self.base + 1., self.pos.1)
    }
}
impl Selection {
    pub fn valid(&self, s: &State) -> bool {
        self.site <= s.next_id
            && self.inspect <= s.next_id
            && self.picked.len() <= MAX_BODIES
            && self.squads.len() <= MAX_BODIES
            && self.wards.len() <= MAX_BODIES
            && self.picked.iter().chain(&self.wards).chain(self.squads.keys()).all(|i| *i > 0 && *i <= s.next_id)
            && self.squads.values().all(|m| *m <= 511)
    }
    fn focus(&mut self, id: u32) {
        self.begin(false);
        self.site = id;
        if id != 0 {
            self.wards.insert(id);
        }
    }
    /// A building left the field or the player's hands.
    fn drop_ward(&mut self, id: u32) {
        self.wards.remove(&id);
        if self.site == id {
            self.site = self.wards.first().copied().unwrap_or(0)
        }
    }
    fn apply(&mut self, r: &Rules, actors: &[Capsule], sites: &[Pad], g: Gesture) -> Answer {
        use Gesture::*;
        match g {
            Select { lo, hi, add } => self.select(r, actors, sites, lo, hi, add),
            Ward { id, mode } => self.ward(sites, id, mode)?,
            Filter { k } => {
                if k.index() >= r.units.len() {
                    return Err("无效兵种");
                }
                self.lead = None;
                self.picked =
                    actors.iter().filter(|u| u.ally && u.k == k && self.picked.contains(&u.id)).map(|u| u.id).collect();
            }
            Clear => self.begin(false),
            Cycle { back } => self.cycle(actors, sites, back),
            All | Hero => {
                self.focus(0);
                self.picked.extend(actors.iter().filter(|u| u.ally && (matches!(g, All) || is_hero(u.k))).map(|u| u.id))
            }
            Home => self.focus(sites.iter().find(|b| b.own && b.k == CC).ok_or("指挥中心已失守")?.id),
            Pick { id, add, window } => {
                if let Some(pad) = sites.iter().find(|b| b.id == id) {
                    self.pick_site(pad, sites, add, window);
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
            Drag { window, add } => self.sweep(actors, sites, window, add),
            Squad { number, store, add } => self.squad(actors, sites, number, store, add)?,
            Idle { all } => self.idle(actors, all)?,
        }
        Ok(())
    }
    /// `[fighters, building, inspected, buildings…]`, for a client that cannot wait for the next summary.
    pub fn report(&self, actors: &[Capsule]) -> Vec<i32> {
        let n = actors.iter().filter(|u| u.ally && self.picked.contains(&u.id)).count();
        let mut out = vec![n as i32, self.site as i32, self.inspect as i32];
        out.extend(self.wards.iter().map(|v| *v as i32));
        out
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
                Event::Removed(id) if self.ui.wards.contains(&id) || self.ui.squads.contains_key(&id) => {
                    let ui = Arc::make_mut(&mut self.ui);
                    ui.squads.remove(&id);
                    ui.drop_ward(id)
                }
                _ => {}
            }
        }
    }
}
