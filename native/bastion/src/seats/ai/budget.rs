//! Rank the five lists together. Reserve the cost of a higher priority job before spending on a cheaper one.
use super::*;
pub(super) struct Bid {
    pub cmd: Order,
    pub domain: Domain,
    pub success: Success,
}
#[derive(Default)]
pub(super) enum Success {
    #[default]
    None,
    Scout(u32, u32, u32),
    Mission(Task, P, u32),
    Recall,
    Help,
}
impl Success {
    pub fn apply(self, m: &mut Plan, t: u32) {
        match self {
            Self::None => {}
            Self::Scout(id, wait, next) => {
                m.scout = id;
                m.patrol = next;
                m.scout_due = t + wait;
                m.missions[Task::Scout as usize] += 1
            }
            Self::Mission(task, p, wait) => {
                m.task = task;
                m.point = p;
                m.issued = t;
                m.army_due = t + wait;
                m.missions[task as usize] += 1;
                if task == Task::Regroup {
                    m.rally = t
                }
            }
            Self::Recall => m.hero_due = t + 4 * HZ,
            Self::Help => m.request_due = t + 20 * HZ,
        }
    }
}
enum Request {
    Plot(Building),
    Ready(Order),
}
struct Ask {
    domain: Domain,
    score: u16,
    action: Request,
    success: Success,
}
pub(super) struct Proposals {
    pub domain: Domain,
    list: Vec<Ask>,
}
impl Default for Proposals {
    fn default() -> Self {
        Self { domain: Domain::Economy, list: Vec::with_capacity(16) }
    }
}
impl Proposals {
    pub fn offer(&mut self, score: u16, cmd: Order) {
        self.with(score, cmd, Success::None)
    }
    pub fn with(&mut self, score: u16, cmd: Order, success: Success) {
        self.list.push(Ask { domain: self.domain, score, action: Request::Ready(cmd), success })
    }
    pub fn plot(&mut self, score: u16, k: Building) {
        self.list.push(Ask { domain: self.domain, score, action: Request::Plot(k), success: Success::None })
    }
    pub fn allocate(mut self, v: &View) -> Vec<Bid> {
        self.list.sort_by_key(|a| std::cmp::Reverse(a.score));
        let mut wallets = super::assistance::Purses::new(v);
        let mut out = vec![];
        let mut placed = false;
        let mut search = 0;
        let mut research = false;
        let mut assigned = std::collections::BTreeSet::new();
        let mut busy = Vec::new();
        let mut recruited = 0;
        let mut free = v.pop.1 - v.pop.0;
        for ask in self.list {
            let site =
                matches!(ask.action, Request::Plot(_) | Request::Ready(Order::Build { .. } | Order::Rampart { .. }));
            if site && (placed || search >= 3) {
                continue;
            }
            let Some((gold, wood)) = ask.action.cost(v) else { continue };
            let cmd = if let Request::Ready(o) = &ask.action { Some(o) } else { None };
            if cmd.is_some_and(|o| !v.g.deputy_accepts(o)) {
                continue;
            }
            let cash = wallets.payer(v, ask.domain, cmd, (gold, wood));
            let can_pay = gold <= cash.0 && wood <= cash.1;
            if !can_pay {
                if ask.score >= 65 {
                    cash.0 = (cash.0 - gold).max(0);
                    cash.1 = (cash.1 - wood).max(0);
                }
                continue;
            }
            let mut cmd = match ask.action {
                Request::Plot(k) => {
                    search += 1;
                    let Some(p) = city::lot(v, k) else { continue };
                    Order::Build { k, p, vertical: false }
                }
                Request::Ready(cmd) => cmd,
            };
            match &mut cmd {
                Order::Move { units, .. }
                | Order::Attack { units, .. }
                | Order::Hold { units }
                | Order::Stop { units } => {
                    units.retain(|id| assigned.insert(*id));
                    if units.is_empty() {
                        continue;
                    }
                }
                Order::Train { site, .. } | Order::Study { site: Some(site), .. } if busy.contains(site) => continue,
                _ => {}
            }
            if let Order::Study { site, .. } = cmd {
                if research {
                    continue;
                }
                research = true;
                busy.extend(site);
            }
            if let Order::Train { k, site } = cmd {
                if recruited >= 2 || v.r.units[k].pop > free {
                    continue;
                }
                free -= v.r.units[k].pop;
                recruited += 1;
                busy.push(site);
            }
            placed |= site;
            cash.0 -= gold;
            cash.1 -= wood;
            out.push(Bid { cmd, domain: ask.domain, success: ask.success });
            if out.len() >= v.pace.count + 2 {
                break;
            }
        }
        out
    }
}
impl Request {
    fn cost(&self, v: &View) -> Option<(i32, i32)> {
        let r = v.r;
        let building = |k: Building, n: i32| {
            let d = &r.buildings[k];
            d.needs.iter().all(|&b| v.ready(b).is_some()).then_some((n * d.gold, n * d.wood))
        };
        match self {
            Self::Plot(k) | Self::Ready(Order::Build { k, .. }) => building(*k, 1),
            Self::Ready(Order::Rampart { k, p, q, .. }) => {
                building(*k, 1 + math::round(math::sqrt(p.dist2(*q))) as i32)
            }
            Self::Ready(Order::Train { k, .. }) => Some(v.g.training_cost(r, *k)),
            Self::Ready(Order::Study { key, .. }) => v.owner.tech.price(r, *key).map(|(g, w, _)| (g, w)),
            Self::Ready(Order::Repair { site, .. }) => v.g.repair_quote(r, *site).ok(),
            Self::Ready(Order::Buy { k }) => Some((r.stores.items[*k].gold, 0)),
            Self::Ready(Order::Barter { wood }) => {
                let (_, payment) = Sim::barter_quote(r, v.income[if *wood { 2 } else { 3 }]);
                Some(if *wood { (payment, 0) } else { (0, payment) })
            }
            _ => Some((0, 0)),
        }
    }
}
