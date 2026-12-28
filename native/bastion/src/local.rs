//! Local-only input. A mouse press reads one immutable frame and never the simulation world.
//! The worker receives the same read-only selection for building the HUD and the local save section.
mod buildings;
mod prepare;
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
    fn view_site(&mut self, pad: &Pad) {
        if pad.own {
            self.focus(pad.id)
        } else {
            self.focus(0);
            self.inspect = pad.id;
        }
    }
    /// A click on a building: alone, joined to the others with `add`, or every one of its kind in the window.
    fn pick_site(&mut self, pad: &Pad, sites: &[Pad], add: bool, w: Option<Window>) {
        if !pad.own {
            self.view_site(pad);
            return;
        }
        if !add || self.inspect != 0 || self.wards.is_empty() {
            self.begin(false)
        }
        if let Some(w) = w {
            let alike = sites.iter().filter(|b| b.own && b.k == pad.k && (b.id == pad.id || b.inside(&w)));
            self.wards.extend(alike.map(|b| b.id))
        } else if add && self.wards.contains(&pad.id) {
            self.drop_ward(pad.id);
            return;
        } else {
            self.wards.insert(pad.id);
        }
        self.site = pad.id
    }
    /// A box takes the player's fighters, or else the buildings, or else the strongest enemy in it.
    fn sweep(&mut self, actors: &[Capsule], sites: &[Pad], w: Window, add: bool) {
        let mut held = actors.iter().filter(|u| u.ally && w.contains(u.chest())).map(|u| u.id).peekable();
        if held.peek().is_some() {
            self.begin(add);
            self.picked.extend(held);
            return;
        }
        if add && !self.picked.is_empty() {
            return;
        }
        let mut towns = sites.iter().filter(|b| b.own && b.inside(&w)).map(|b| b.id).peekable();
        if let Some(&first) = towns.peek() {
            if !add || self.wards.is_empty() {
                self.begin(false)
            }
            self.wards.extend(towns);
            if self.site == 0 {
                self.site = first
            }
        } else if !add {
            let foe = actors.iter().filter(|u| u.hostile && u.visible && w.contains(u.chest()));
            let id = foe.max_by(|a, b| a.max.total_cmp(&b.max)).map_or(0, |u| u.id);
            self.begin(false);
            self.inspect = id
        }
    }
    fn cycle(&mut self, actors: &[Capsule], sites: &[Pad], back: bool) {
        fn next<K: Copy + PartialEq>(kinds: impl Iterator<Item = K>, now: Option<K>, back: bool) -> Option<K> {
            let mut list = vec![];
            for k in kinds {
                if !list.contains(&k) {
                    list.push(k)
                }
            }
            let at = list.iter().position(|k| Some(*k) == now).unwrap_or(0);
            (list.len() > 1).then(|| list[(at + if back { list.len() - 1 } else { 1 }) % list.len()])
        }
        if !self.wards.is_empty() {
            let own = || sites.iter().filter(|b| self.wards.contains(&b.id));
            let now = own().find(|b| b.id == self.site).map(|b| b.k);
            if let Some(k) = next(own().map(|b| b.k), now, back) {
                self.site = own().find(|b| b.k == k).map_or(0, |b| b.id)
            }
        } else {
            let own = || actors.iter().filter(|u| u.ally && self.picked.contains(&u.id)).map(|u| u.k);
            let now = self.lead.or_else(|| own().next());
            if let Some(k) = next(own(), now, back) {
                self.lead = Some(k)
            }
        }
    }
    fn begin(&mut self, add: bool) {
        if !add {
            self.picked.clear();
            self.lead = None
        }
        self.wards.clear();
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
                || w.as_ref().is_some_and(|w| kind.is_none_or(|k| u.k == k.1) && w.contains(u.chest()));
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
    fn squad(&mut self, actors: &[Capsule], sites: &[Pad], number: u8, store: bool, add: bool) -> Answer {
        if !(1..=9).contains(&number) {
            return Err("编队编号无效");
        }
        let bit = 1u16 << (number - 1);
        let own = |id: &u32| sites.iter().any(|b| b.own && b.id == *id);
        if store {
            if self.picked.is_empty() && self.wards.is_empty() {
                return Err("请先选中部队或建筑");
            }
            // Fighters and buildings never share a number: the other sort takes it over.
            let towns = !self.wards.is_empty();
            let mixed = self.squads.iter().any(|(id, m)| m & bit != 0 && own(id) != towns);
            if !add || mixed {
                self.squads.retain(|_, m| {
                    *m &= !bit;
                    *m != 0
                })
            }
            for u in actors.iter().filter(|u| u.ally && self.picked.contains(&u.id)) {
                *self.squads.entry(u.id).or_default() |= bit;
            }
            for id in &self.wards {
                *self.squads.entry(*id).or_default() |= bit;
            }
        } else if let Some(first) = self.squads.iter().find(|(id, m)| *m & bit != 0 && own(id)).map(|v| *v.0) {
            self.begin(false);
            self.site = first;
            self.wards.extend(self.squads.iter().filter(|(id, m)| *m & bit != 0 && own(id)).map(|v| *v.0))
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
