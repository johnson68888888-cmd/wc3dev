//! Capture selection on input. Resolve queues, damage and prices on the worker.
//! Only the accepted, explicit orders enter a replay, in the same order as payment.
use super::*;
use crate::orders::Order;

pub(crate) struct Group {
    template: Order,
    kind: Option<Building>,
    ids: Vec<u32>,
}

impl Group {
    pub(super) fn capture(mut template: Order, ui: &Selection, sites: &[Pad]) -> Result<Self, &'static str> {
        let mut all = false;
        if let Order::Repair { all: city, .. } = &mut template {
            if !*city && !ui.picked.is_empty() {
                return Err("请选择受损建筑");
            }
            *city |= ui.wards.is_empty() && ui.site == 0 && ui.inspect == 0;
            all = *city;
        }
        let mut kind = None;
        let mut single = false;
        if matches!(template, Order::Rally { .. } | Order::Train { .. } | Order::Upgrade { .. }) {
            let k = sites.iter().find(|b| b.own && b.id == ui.site).ok_or("请先选择建筑")?.k;
            kind = Some(k);
            // City-wide projects are shared. Only walls and frost towers upgrade in place.
            single = matches!(template, Order::Upgrade { .. })
                && !matches!(k, Building::WOOD | Building::STONE | Building::FROST);
        }
        let ids = sites
            .iter()
            .filter(|b| {
                b.own
                    && (all || ui.wards.contains(&b.id))
                    && (!single || b.id == ui.site)
                    && kind.is_none_or(|k| k == b.k)
            })
            .map(|b| b.id)
            .collect::<Vec<_>>();
        if ids.is_empty() {
            return Err("请先选择建筑");
        }
        Ok(Self { template, kind, ids })
    }
    pub(super) fn apply(mut self, g: &mut Sim, r: &Rules) -> Answer {
        if let Order::Repair { all, .. } = self.template {
            self.ids = g.repair_list(r, &self.ids, all);
            if self.ids.is_empty() {
                return Err("当前无需修理");
            }
        }
        if matches!(self.template, Order::Cancel { .. }) {
            let queued = self
                .ids
                .iter()
                .copied()
                .filter(|&id| g.site_index(id).is_some_and(|i| !g.s.sites[i].queue.is_empty()))
                .collect::<Vec<_>>();
            if queued.is_empty() { self.template = Order::Remove { site: 0 } } else { self.ids = queued }
        }
        let mut accepted = false;
        let mut first = None;
        for id in self.ids {
            // The previous upgrade may already have replaced or consumed this wall.
            if let Some(k) = self.kind
                && !g.site_index(id).is_some_and(|i| g.s.sites[i].k == k)
            {
                continue;
            }
            match &mut self.template {
                Order::Remove { site }
                | Order::Repair { site, .. }
                | Order::Upgrade { site }
                | Order::Cancel { site, .. }
                | Order::Rally { site, .. }
                | Order::Train { site, .. } => *site = id,
                _ => return Err("无效指令"),
            }
            match g.place_order(r, self.template.clone()) {
                Ok(()) => accepted = true,
                Err(why) => {
                    first.get_or_insert(why);
                }
            }
        }
        if !accepted {
            return Err(first.unwrap_or("目标建筑已失效"));
        }
        if matches!(self.template, Order::Remove { .. }) {
            Arc::make_mut(&mut g.ui).focus(0)
        }
        Ok(())
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "snake_case")]
pub(super) enum Pick {
    Focus,
    Only,
    One,
    Drop,
}
impl Selection {
    pub(super) fn ward(&mut self, sites: &[Pad], id: u32, mode: Pick) -> Answer {
        let target = sites.iter().find(|b| b.id == id && b.own && self.wards.contains(&id)).ok_or("请选择己方建筑")?;
        match mode {
            Pick::One => self.focus(id),
            Pick::Drop => self.drop_ward(id),
            Pick::Focus => self.site = id,
            Pick::Only => {
                self.wards = sites
                    .iter()
                    .filter(|b| b.k == target.k && b.own && self.wards.contains(&b.id))
                    .map(|b| b.id)
                    .collect();
                self.site = id;
            }
        }
        Ok(())
    }
}
