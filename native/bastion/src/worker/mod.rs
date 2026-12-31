//! One owner of the world. No engine values cross these queues. Main thread API is send/try_recv only.
mod disk;
mod falls;
pub(crate) use disk::write as persist;
pub use falls::Falls;
mod frame;
mod news;
mod runner;
#[cfg(test)]
mod tests;
use crate::{
    Session,
    local::{self, Action, Selection},
    model::{P, Rules},
    probe::{Placement, Verdict},
};
pub use frame::Frame;
use std::{
    path::PathBuf,
    sync::{
        Arc,
        mpsc::{self, Receiver, Sender, TryRecvError},
    },
    thread::{Builder, JoinHandle},
};
#[derive(serde::Deserialize)]
#[serde(tag = "mode", rename_all = "snake_case")]
pub enum Launch {
    Battle { seed: u32, level: f32, mass: bool },
    Map(crate::seats::Lobby),
    Trial { hero: usize, opponent: u8 },
    Lab(crate::lab::Exhibit),
    Siege { style: u8, tier: usize },
    Load { path: PathBuf },
    Replay { path: PathBuf },
    Resume,
}
enum Task {
    Open(Launch),
    Command(Result<Action, &'static str>),
    Watch(crate::replay::viewer::Control),
    Save(PathBuf, String),
    Record(PathBuf),
    #[cfg(test)]
    Digest,
}
enum Input {
    Advance(u32),
    Order(u64, Task),
    Profile(bool),
    Adopt(Arc<Rules>),
    Style(crate::view::Style),
    Recycle(Box<Frame>),
    Shutdown,
    #[cfg(test)]
    Fault,
    #[cfg(test)]
    Processed(Sender<()>),
}
#[derive(serde::Serialize, Debug)]
pub struct Reply {
    pub id: u64,
    pub error: String,
    pub value: String,
}
enum Output {
    Ready(Box<Frame>),
    Failed,
    Costs(String),
}
pub struct Stream {
    tx: Sender<Input>,
    rx: Receiver<Output>,
    thread: JoinHandle<()>,
    rules: Arc<Rules>,
    data: PathBuf,
    next: u64,
    local_ack: u64,
    ui: Arc<Selection>,
    generation: u64,
    pub frame: Box<Frame>,
    pub radar: Vec<u8>,
    pub fog: Vec<u8>,
    pub map_changed: bool,
    pub cost: u64,
    pub steps: u32,
    pub pending: u32,
    pub replies: Vec<Reply>,
    news: String,
    pub costs: String,
    pub failed: bool,
    stopping: bool,
    stage: crate::effects::Stage,
}
impl Stream {
    pub fn start(s: Session) -> std::io::Result<Self> {
        let rules = s.rules.clone();
        let data = s.game.data.clone();
        let (tx, commands) = mpsc::channel();
        let (out, rx) = mpsc::channel();
        let thread = Builder::new().name("bastion-simulation".into()).stack_size(8 * 1024 * 1024).spawn(move || {
            let result = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| runner::run(s, commands, &out)));
            if result.is_err() {
                let _ = out.send(Output::Failed);
            }
        })?;
        Ok(Self {
            tx,
            rx,
            rules,
            data,
            thread,
            frame: Box::default(),
            radar: vec![],
            fog: vec![],
            replies: vec![],
            news: String::new(),
            cost: 0,
            steps: 0,
            pending: 0,
            next: 0,
            local_ack: 0,
            ui: Default::default(),
            generation: 0,
            map_changed: false,
            costs: String::new(),
            failed: false,
            stopping: false,
            stage: Default::default(),
        })
    }
    fn send(&mut self, request: Input) -> bool {
        if self.failed || self.stopping {
            return false;
        }
        if self.tx.send(request).is_err() {
            self.failed = true;
            return false;
        }
        true
    }
    fn order(&mut self, task: Task) -> u64 {
        self.next += 1;
        if self.send(Input::Order(self.next, task)) { self.next } else { 0 }
    }
    pub fn launch(&mut self, start: Launch) -> u64 {
        let id = self.order(Task::Open(start));
        self.generation = id;
        self.local_ack = 0;
        self.pending = 0;
        self.replies.clear();
        self.news.clear();
        id
    }
    pub fn watch(&mut self, text: &str) -> u64 {
        let Ok(command) = serde_json::from_str(text) else {
            return 0;
        };
        self.order(Task::Watch(command))
    }
    pub fn command(&mut self, text: String) -> u64 {
        let scene = &self.frame.view.survey;
        let request = local::prepare(&self.rules, &self.ui, &scene.actors, &scene.pads, &text);
        if let Ok(Action::Local(ui)) = &request {
            self.ui.clone_from(ui);
            self.local_ack = self.next + 1;
        }
        self.order(Task::Command(request))
    }
    pub fn save(&mut self, path: PathBuf, local: String) -> u64 {
        self.order(Task::Save(path, local))
    }
    pub fn record(&mut self, path: PathBuf) -> u64 {
        self.order(Task::Record(path))
    }
    pub fn request(&mut self, count: u32) -> u32 {
        let n = count.min(5u32.saturating_sub(self.pending));
        if n > 0 && self.send(Input::Advance(n)) {
            self.pending += n;
            n
        } else {
            0
        }
    }
    pub fn profile(&mut self, on: bool) {
        self.costs.clear();
        self.send(Input::Profile(on));
    }
    /// Both sides of the queue change rules before the next launch.
    pub fn adopt(&mut self, content: &crate::Catalog) {
        self.rules = content.rules.clone();
        self.send(Input::Adopt(content.rules.clone()));
    }
    pub fn style(&mut self, style: crate::view::Style) {
        self.send(Input::Style(style));
    }
    pub fn preview(&self, k: usize) -> Vec<u8> {
        let Some(board) = crate::world::Board::load(&self.data, &self.rules, k) else {
            return vec![];
        };
        board.thumbnail(self.rules.maps[k].map.biome == "snow")
    }
    pub fn chart(&self, k: usize, size: usize) -> Vec<u8> {
        crate::world::Board::load(&self.data, &self.rules, k).map_or_else(Vec::new, |b| b.painted(&self.rules, size))
    }
    pub fn check_site(&self, k: usize, x: f32, z: f32, vertical: bool) -> Result<(), &'static str> {
        self.frame.check(&self.rules, k, P(x, z), vertical)
    }
    pub fn plan(&self, k: usize, p: [f32; 2], q: [f32; 2], vertical: bool) -> Verdict {
        let survey = &self.frame.view.survey;
        let first = crate::seats::deputy::Plot { k: crate::kinds::Building::at(k), p: P(p[0], p[1]), vertical };
        survey.sketch.line(survey, &self.rules, first, P(q[0], q[1]), &self.fog)
    }
    pub fn judge(&self, k: usize, p: [f32; 2], q: [f32; 2], vertical: bool) -> Verdict {
        self.frame.view.survey.judge(&self.rules, crate::kinds::Building::at(k), P(p[0], p[1]), P(q[0], q[1]), vertical)
    }
    pub fn facing(&self, p: [f32; 2]) -> f32 {
        self.frame.view.survey.facing(P(p[0], p[1]))
    }
    pub fn grove(&self, p: [f32; 2]) -> (usize, i32) {
        self.frame.view.survey.grove(P(p[0], p[1]), &self.rules)
    }
    pub fn realm(&self) -> Vec<u8> {
        self.frame.view.survey.realm(&self.rules)
    }
    /// These three read the newest local selection, which may be ahead of the frame.
    pub fn rings(&self, hover: u32, out: &mut Vec<f32>) {
        let scene = &self.frame.view.survey;
        crate::overlay::rings(&self.rules, &scene.actors, &scene.pads, &self.ui, hover, out)
    }
    pub fn bars(&self, mode: i32, out: &mut Vec<f32>) {
        crate::overlay::bars(&self.frame.view.survey.actors, mode, out)
    }
    pub fn chosen(&self) -> Vec<i32> {
        self.ui.report(&self.frame.view.survey.actors)
    }
    pub fn poll(&mut self) -> bool {
        self.steps = 0;
        self.cost = 0;
        self.map_changed = false;
        let mut changed = false;
        // Only the newest transforms are displayed. Drain every acknowledgement and side channel in FIFO order.
        loop {
            let mut next = match self.rx.try_recv() {
                Ok(Output::Ready(v)) => v,
                Ok(Output::Costs(v)) => {
                    self.costs = v;
                    continue;
                }
                Err(TryRecvError::Empty) => break,
                Ok(Output::Failed) | Err(TryRecvError::Disconnected) => {
                    self.failed = !self.stopping;
                    break;
                }
            };
            if next.generation == self.generation {
                if next.replies.iter().any(|r| r.id == self.local_ack) {
                    self.local_ack = 0
                }
                self.replies.append(&mut next.replies);
                self.pending = self.pending.saturating_sub(next.credits);
                self.steps += next.actual;
                self.cost += next.cost;
                if next.update_map {
                    std::mem::swap(&mut self.radar, &mut next.radar);
                    self.map_changed = true;
                }
                if next.update_fog {
                    std::mem::swap(&mut self.fog, &mut next.fog)
                }
                if self.collect(&next.news) {
                    next.present(&self.rules, &mut self.stage, &self.fog);
                    if self.local_ack == 0 {
                        self.ui.clone_from(&next.ui)
                    }
                    std::mem::swap(&mut self.frame, &mut next);
                    changed = true;
                }
            }
            next.replies.clear();
            next.events.clear();
            self.send(Input::Recycle(next));
        }
        changed
    }
    pub fn stop(&mut self) {
        self.send(Input::Shutdown);
        self.stopping = true
    }
    pub fn stopped(&self) -> bool {
        self.thread.is_finished()
    }
}
impl Drop for Stream {
    fn drop(&mut self) {
        self.stop()
    }
}
