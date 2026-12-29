//! Selection gestures for buildings, squads and individual actors.
use super::*;
impl Selection {
    fn view_site(&mut self, pad: &Pad) {
        if pad.own {
            self.focus(pad.id)
        } else {
            self.focus(0);
            self.inspect = pad.id;
        }
    }
    /// A click on a building: alone, joined to the others with `add`, or every one of its kind in the window.
    pub(super) fn pick_site(&mut self, pad: &Pad, sites: &[Pad], add: bool, w: Option<Window>) {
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
    pub(super) fn sweep(&mut self, actors: &[Capsule], sites: &[Pad], w: Window, add: bool) {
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
    pub(super) fn cycle(&mut self, actors: &[Capsule], sites: &[Pad], back: bool) {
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
    pub(super) fn begin(&mut self, add: bool) {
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
    pub(super) fn window(&mut self, actors: &[Capsule], kind: Option<(u32, UnitKind)>, add: bool, w: Option<Window>) {
        self.begin(add);
        for u in actors.iter().filter(|u| u.ally) {
            let include = kind.is_some_and(|k| k.0 == u.id)
                || w.as_ref().is_some_and(|w| kind.is_none_or(|k| u.k == k.1) && w.contains(u.chest()));
            if include {
                self.toggle_pick(u.id, add && w.is_none())
            }
        }
    }
    pub(super) fn select(&mut self, r: &Rules, actors: &[Capsule], sites: &[Pad], a: P, b: P, add: bool) {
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
    pub(super) fn squad(&mut self, actors: &[Capsule], sites: &[Pad], number: u8, store: bool, add: bool) -> Answer {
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
    pub(super) fn idle(&mut self, actors: &[Capsule], all: bool) -> Answer {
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
