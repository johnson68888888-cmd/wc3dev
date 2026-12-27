//! Resolve implicit targets here, before a command enters the simulation's input stream.
use super::*;
use crate::orders::Order;
use serde_json::Value;
pub(crate) enum Action {
    Local(Arc<Selection>),
    World(Order),
}

fn parse<T: serde::de::DeserializeOwned>(r: &Rules, value: &Value) -> Result<T, &'static str> {
    T::deserialize(value).or_else(|_| r.keys.using(|| T::deserialize(value))).map_err(|_| "无效指令")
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
    match op {
        "home" | "hero" | "all" | "pick" | "select" | "idle" | "filter" | "drag" | "squad" => {
            let mut next = ui.as_ref().clone();
            next.apply(r, actors, sites, parse(r, &value)?)?;
            return Ok(Action::Local(Arc::new(next)));
        }
        "move"
            if value.get("units").is_none() && ui.site != 0 && value["kind"].as_str().unwrap_or("move") == "move" =>
        {
            value["op"] = "rally".into();
            value["site"] = ui.site.into()
        }
        "hold" | "stop" | "move" | "attack" if value.get("units").is_none() => {
            value["units"] = Value::Array(Vec::new());
            fill = true;
        }
        "upgrade" | "train" | "cancel" | "repair" | "remove" | "unload" if value.get("site").is_none() => {
            value["site"] = ui.site.into()
        }
        _ => {}
    }
    let mut cmd = parse(r, &value)?;
    match &mut cmd {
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
    Ok(Action::World(cmd))
}
impl Sim {
    pub fn accept(&mut self, r: &Rules, a: Action) -> Answer {
        match a {
            Action::Local(next) => self.ui = next,
            Action::World(cmd) => {
                let placed = matches!(cmd, Order::Build { .. } | Order::Rampart { .. });
                let removed = matches!(cmd,Order::Remove{site} if site==self.ui.site);
                self.submit(r, self.s.acting, cmd)?;
                if placed {
                    self.focus(self.s.sites.last().unwrap().id)
                }
                if removed {
                    self.focus(0)
                }
            }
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
            .map(|u| {
                self.capsule(
                    r,
                    u,
                    self.height(u.pos) + self.support(r, u),
                    self.s.controls(u.seat) || self.s.visible(u.pos),
                )
            })
            .collect::<Vec<_>>();
        let next = prepare(r, &self.ui, &actors, &pads(&self.s, r).collect::<Vec<_>>(), text)?;
        self.accept(r, next)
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
