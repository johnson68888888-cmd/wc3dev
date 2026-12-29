//! Resolve implicit targets here, before a command enters the simulation's input stream.
use super::*;
use crate::orders::Order;
use serde_json::Value;
pub(crate) enum Action {
    Local(Arc<Selection>),
    World(Order),
    Group(Group),
}

fn parse<T: serde::de::DeserializeOwned>(r: &Rules, value: &Value) -> Result<T, &'static str> {
    T::deserialize(value).or_else(|_| r.keys.using(|| T::deserialize(value))).map_err(|_| "无效指令")
}

fn group_request(value: &Value, op: &str, rally: bool) -> bool {
    value.get("site").is_none()
        && (matches!(op, "train" | "rally" | "repair" | "remove" | "upgrade" | "undo" | "mend_all") || rally)
}
pub(crate) fn prepare(
    r: &Rules,
    ui: &Arc<Selection>,
    actors: &[Capsule],
    sites: &[Pad],
    text: &str,
) -> Result<Action, &'static str> {
    let mut value: Value = serde_json::from_str(text).map_err(|_| "无效指令")?;
    let op = value["op"].as_str().ok_or("无效指令")?;
    let mut fill = false;
    let rally = op == "move"
        && value.get("units").is_none()
        && ui.site != 0
        && value["kind"].as_str().unwrap_or("move") == "move";
    let group = group_request(&value, op, rally);
    match op {
        "clear" | "cycle" | "home" | "hero" | "all" | "pick" | "select" | "idle" | "ward" | "filter" | "drag"
        | "squad" => {
            let mut next = ui.as_ref().clone();
            next.apply(r, actors, sites, parse(r, &value)?)?;
            return Ok(Action::Local(Arc::new(next)));
        }
        "move" if rally => {
            value["op"] = "rally".into();
            value["site"] = ui.site.into()
        }
        "hold" | "stop" | "move" | "attack" if value.get("units").is_none() => {
            value["units"] = Value::Array(Vec::new());
            fill = true;
        }
        "undo" | "mend_all" => {
            let repair = op == "mend_all";
            value["op"] = if repair { "repair" } else { "cancel" }.into();
            value["site"] = 0.into();
            value["all"] = repair.into();
        }
        "upgrade" | "train" | "rally" | "cancel" | "repair" | "remove" | "unload" if value.get("site").is_none() => {
            value["site"] = ui.site.into()
        }
        _ => {}
    }
    let mut cmd = parse(r, &value)?;
    complete_order(r, ui, actors, sites, &mut cmd, fill);
    if group {
        return Group::capture(cmd, ui, sites).map(Action::Group);
    }
    Ok(Action::World(cmd))
}
fn complete_order(r: &Rules, ui: &Selection, actors: &[Capsule], sites: &[Pad], cmd: &mut Order, fill: bool) {
    match cmd {
        Order::Move { units, .. } | Order::Attack { units, .. } | Order::Hold { units } | Order::Stop { units }
            if fill =>
        {
            units.reserve(ui.picked.len());
            units.extend(actors.iter().filter(|u| u.ally && ui.picked.contains(&u.id)).map(|u| u.id));
        }
        Order::Study { site, key, .. } if site.is_none() => {
            if let Some(topic) = r.studies.subjects.get(*key)
                && sites.iter().any(|b| {
                    b.own
                        && b.id == ui.site
                        && b.k == topic.place
                        && b.ready
                        && (!b.busy || *key >= crate::research::PROJECT)
                })
            {
                *site = Some(ui.site)
            }
        }
        _ => {}
    }
}
impl Sim {
    pub(crate) fn accept(&mut self, r: &Rules, a: Action) -> Answer {
        match a {
            Action::Local(next) => self.ui = next,
            Action::World(cmd) => return self.place_order(r, cmd),
            Action::Group(group) => return group.apply(self, r),
        }
        Ok(())
    }
    pub(super) fn place_order(&mut self, r: &Rules, cmd: Order) -> Answer {
        let removed = if let Order::Remove { site } = cmd { site } else { 0 };
        self.settle();
        self.submit(r, self.s.acting, cmd)?;
        self.settle();
        if self.ui.wards.contains(&removed) {
            Arc::make_mut(&mut self.ui).drop_ward(removed)
        }
        Ok(())
    }
    /// Standalone tools and sync tests use the same local adapter as the threaded client.
    pub fn command(&mut self, r: &Rules, text: &str) -> Answer {
        let actors = self
            .s
            .units
            .iter()
            .filter(|u| u.alive())
            .map(|u| self.capsule(r, u, self.height(u.pos), self.s.player_visible(u)))
            .collect::<Vec<_>>();
        let next = prepare(r, &self.ui, &actors, &pads(self, r).collect::<Vec<_>>(), text)?;
        let placed = matches!(next, Action::World(Order::Build { .. } | Order::Rampart { .. }));
        self.accept(r, next)?;
        // A scripted city works on what it has just laid out. In the client a placement leaves the selection empty.
        if placed {
            self.focus(self.s.sites.last().unwrap().id)
        }
        Ok(())
    }
    #[cfg(test)]
    pub fn player(&mut self, r: &Rules, seat: SeatId, text: &str) -> Answer {
        if seat == self.s.acting {
            return self.command(r, text);
        }
        let value = serde_json::from_str(text).map_err(|_| "无效指令")?;
        self.submit(r, seat, parse(r, &value)?)
    }
}
