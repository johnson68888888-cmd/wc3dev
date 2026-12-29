//! Connect broad passages across the map by clearing trees.
use super::*;
/// The band the waves gather in, metres in from the border: far side, near side, and off the corners.
const BAND: [f64; 3] = [20., 3., 26.];
/// Steps one tree in the way is worth.
const TREE_COST: usize = 4;
struct Wide {
    /// The nine cells around hold neither water, cliff nor building.
    open: Vec<bool>,
    trees: Vec<u8>,
    broad: Vec<bool>,
}
impl Ground<'_> {
    fn in_band(&self, k: usize, c: usize) -> bool {
        let (x, z) = self.at(c);
        let (dx, dz) = (f64::from(DIRS[k].0), f64::from(DIRS[k].1));
        let along = x * dx + z * dz;
        along > self.half - BAND[0] && along < self.half - BAND[1] && (x * dz - z * dx).abs() < self.half - BAND[2]
    }
    fn survey(&self, w: &mut Wide) -> (Vec<i32>, Vec<usize>) {
        w.trees =
            (0..self.block.len())
                .map(|c| {
                    if w.open[c] {
                        self.around(c).chain([c]).filter(|&o| self.block[o] == TREE).count() as u8
                    } else {
                        0
                    }
                })
                .collect();
        let (id, size) = self.patches(|c| if w.open[c] && w.trees[c] == 0 { 0 } else { -1 });
        let home = id[self.home()];
        w.broad = id.iter().map(|&p| home >= 0 && p == home).collect();
        (id, size)
    }
    /// Marks the broad ground joined to the camp after felling what stands between it and the rest.
    pub(super) fn widen(&mut self, solid: &[bool]) -> Vec<bool> {
        let (n, nn) = (self.n, self.block.len());
        let hard: Vec<bool> = (0..nn).map(|c| solid[c] || matches!(self.block[c], WATER | CLIFF)).collect();
        let inner = |c: usize| (1..n - 1).contains(&(c % n)) && (1..n - 1).contains(&(c / n));
        let open = (0..nn).map(|c| inner(c) && !hard[c] && self.around(c).all(|o| !hard[o])).collect();
        let mut w = Wide { open, trees: vec![], broad: vec![] };
        let (id, size) = self.survey(&mut w);
        let group = self.exit_groups(&w, &id, &size);
        // Costs are whole numbers, so one stack per cost replaces a heap.
        let mut from = vec![usize::MAX; nn];
        let mut cost = vec![usize::MAX; nn];
        let mut stacks: Vec<Vec<usize>> = vec![(0..nn).filter(|&c| w.broad[c]).collect()];
        for &c in &stacks[0] {
            cost[c] = 0;
            from[c] = c
        }
        let mut met = vec![false; size.len() + 4];
        let mut cut = Vec::new();
        let mut now = 0;
        while now < stacks.len() {
            let Some(c) = stacks[now].pop() else {
                now += 1;
                continue;
            };
            if cost[c] < now {
                continue;
            }
            if let Some(g) = group[c]
                && !std::mem::replace(&mut met[g], true)
            {
                self.cut_path(c, &from, &mut cut);
            }
            for o in self.beside(c) {
                let next = now + 1 + TREE_COST * usize::from(w.trees[o]);
                if w.open[o] && next < cost[o] {
                    cost[o] = next;
                    from[o] = c;
                    if stacks.len() <= next {
                        stacks.resize(next + 1, vec![])
                    }
                    stacks[next].push(o)
                }
            }
        }
        self.fell(&cut);
        self.survey(&mut w);
        w.broad
    }
    fn cut_path(&self, c: usize, from: &[usize], cut: &mut Vec<usize>) {
        let mut at = c;
        loop {
            cut.extend(self.around(at).chain([at]).filter(|&o| self.block[o] == TREE));
            if from[at] == at {
                break;
            }
            at = from[at]
        }
    }
    fn exit_groups(&self, w: &Wide, id: &[i32], size: &[usize]) -> Vec<Option<usize>> {
        let nn = self.block.len();
        let mut group: Vec<Option<usize>> = (0..nn)
            .map(|c| usize::try_from(id[c]).ok().filter(|&p| !w.broad[c] && size[p] > woods::POCKET).map(|p| p + 4))
            .collect();
        for k in 0..4 {
            if !(0..nn).any(|c| w.broad[c] && self.in_band(k, c)) {
                for (c, g) in group.iter_mut().enumerate() {
                    if self.in_band(k, c) {
                        *g = Some(k)
                    }
                }
            }
        }
        group
    }
}
