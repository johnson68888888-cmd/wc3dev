//! Only this crate knows Godot's ABI and owns engine values.
use bastion_core::{Catalog, Session, worker::Stream};
use godot::prelude::*;
mod land;
mod upload;
struct Bastion;
#[gdextension]
unsafe impl ExtensionLibrary for Bastion {}
#[derive(GodotClass)]
#[class(base=RefCounted,init)]
pub struct BastionSim {
    content: Option<Catalog>,
    diagnosis: String,
    archive: bastion_core::Archive,
    core: Option<Session>,
    live: Option<Stream>,
    uploads: upload::Uploads,
    scratch: Vec<f32>,
    desk: land::Desk,
    ink: bastion_core::deeds::show::Ink,
    storm: bastion_core::deeds::show::storm::Storm,
    brawl: bastion_core::deeds::show::horde::Kit,
    homes: bastion_core::deeds::show::home::Air,
    blow: [f32; 3],
}
fn message(result: Result<(), &'static str>) -> GString {
    result.err().unwrap_or_default().into()
}
impl BastionSim {
    fn agent(&mut self) -> &mut Stream {
        self.live.as_mut().expect("start_stream before play")
    }
    fn core(&self) -> &Session {
        self.core.as_ref().expect("configure before use")
    }
    fn rows(&self, index: i32) -> &[f32] {
        match &self.live {
            Some(l) => l.frame.batch(index),
            None => self.core().batch(index),
        }
    }
    fn core_mut(&mut self) -> &mut Session {
        self.core.as_mut().expect("configure before use")
    }
}
#[godot_api]
impl BastionSim {
    #[func]
    fn legacy(&mut self, request: GString) -> GString {
        self.archive
            .interact(self.content.as_ref(), self.core.as_ref(), self.live.as_ref(), &request.to_string())
            .as_str()
            .into()
    }
    #[func]
    fn catalog(&mut self, folder: GString, mods: GString) -> GString {
        let root = std::path::PathBuf::from(folder.to_string());
        let mods = std::path::PathBuf::from(mods.to_string());
        match Catalog::load(&root, &mods) {
            Err(why) => {
                self.diagnosis = why;
                GString::new()
            }
            Ok(value) => {
                self.diagnosis = value.notices.join("\n");
                let data = value.screen.as_str().into();
                self.content = Some(value);
                data
            }
        }
    }
    /// Starts laying out a new battlefield. False when the options make no sense.
    #[func]
    fn sketch(&mut self, spec: GString) -> bool {
        let (Some(content), Ok(spec)) = (&self.content, serde_json::from_str(&spec.to_string())) else { return false };
        self.desk.start(content, spec);
        true
    }
    /// Empty while the work goes on, then the row of the map, or why there is none.
    #[func]
    fn sketched(&mut self) -> GString {
        let json = match self.desk.poll() {
            None => return GString::new(),
            Some(Ok(land)) => serde_json::json!({"row":land.row}),
            Some(Err(why)) => serde_json::json!({"error":why}),
        };
        json.to_string().as_str().into()
    }
    #[func]
    fn sketch_cells(&self) -> PackedByteArray {
        let Some(l) = &self.desk.land else { return PackedByteArray::new() };
        l.board.thumbnail(l.cold()).as_slice().into()
    }
    #[func]
    fn sketch_chart(&self, size: i32) -> PackedByteArray {
        let Some(l) = &self.desk.land else { return PackedByteArray::new() };
        l.picture(size.clamp(64, 2048) as usize).as_slice().into()
    }
    /// The painted chart of an authored battlefield.
    #[func]
    fn map_chart(&self, k: i32, size: i32) -> PackedByteArray {
        let size = size.clamp(64, 2048) as usize;
        let art = match &self.live {
            Some(l) => l.chart(k as usize, size),
            None => self.core().chart(k as usize, size),
        };
        art.as_slice().into()
    }
    /// How the ground of the match's new battlefield is laid out. Its layers follow with `soil_layer`.
    #[func]
    fn soil_plan(&mut self) -> GString {
        let Some(land) = self.content.as_ref().and_then(Catalog::land) else { return GString::new() };
        self.desk.plan(&land)
    }
    #[func]
    fn soil_layer(&mut self, kind: i32) -> PackedByteArray {
        self.desk.layer(kind)
    }
    /// Rebuilds the tables with a world preset and the player's own values. Empty when they are refused.
    /// The options may carry a `land`: the battlefield to lay out for this match.
    #[func]
    fn reshape(&mut self, folder: GString, mods: GString, preset: GString, options: GString) -> GString {
        let root = std::path::PathBuf::from(folder.to_string());
        let mods = std::path::PathBuf::from(mods.to_string());
        let made = serde_json::from_str::<serde_json::Value>(&options.to_string()).map_err(|e| e.to_string()).and_then(
            |mut options| {
                let spec = options.as_object_mut().and_then(|o| o.remove("land"));
                let options = serde_json::from_value(options).map_err(|e| e.to_string())?;
                let content = Catalog::configure(&root, &mods, &preset.to_string(), options)?;
                let Some(spec) = spec else { return Ok(content) };
                let spec = serde_json::from_value(spec).map_err(|e| e.to_string())?;
                let land = self.desk.fetch(&content, &spec)?;
                content.settle(land)
            },
        );
        match made {
            Err(why) => {
                self.diagnosis = why;
                GString::new()
            }
            Ok(value) => {
                if let Some(l) = &mut self.live {
                    l.adopt(&value)
                } else if let Some(s) = &mut self.core {
                    s.adopt(&value)
                }
                let data = value.screen.as_str().into();
                self.content = Some(value);
                data
            }
        }
    }
    #[func]
    fn style(&mut self, json: GString) {
        let Ok(style) = serde_json::from_str(&json.to_string()) else { return };
        if let Some(l) = &mut self.live {
            l.style(style)
        } else if let Some(s) = &mut self.core {
            s.style(style)
        }
    }
    #[func]
    fn problems(&self) -> GString {
        self.diagnosis.as_str().into()
    }
    #[func]
    fn picture(&self, key: GString) -> PackedByteArray {
        self.content.as_ref().unwrap().image(&key.to_string()).into()
    }
    #[func]
    fn configure(&mut self, trees: PackedFloat32Array, terrain: PackedFloat32Array, folder: GString) {
        self.core = Some(Session::new(
            self.content.as_ref().unwrap(),
            trees.as_slice(),
            terrain.as_slice(),
            folder.to_string().into(),
        ))
    }
    #[func]
    fn start_stream(&mut self) -> bool {
        if let Some(v) = &self.live {
            return !v.failed;
        }
        self.live = self.core.take().and_then(|s| Stream::start(s).ok());
        self.live.is_some()
    }
    #[func]
    fn launch(&mut self, json: GString) -> i64 {
        let Ok(start) = serde_json::from_str(&json.to_string()) else { return 0 };
        self.agent().launch(start) as i64
    }
    #[func]
    fn submit(&mut self, json: GString) -> i64 {
        self.agent().command(json.to_string()) as i64
    }
    #[func]
    fn store_game(&mut self, path: GString, local: GString) -> i64 {
        self.agent().save(path.to_string().into(), local.to_string()) as i64
    }
    #[func]
    fn replay_info(&self, path: GString) -> GString {
        bastion_core::replay_info(std::path::Path::new(&path.to_string())).as_str().into()
    }
    #[func]
    fn watch_replay(&mut self, command: GString) -> i64 {
        self.agent().watch(&command.to_string()) as i64
    }
    #[func]
    fn write_replay(&mut self, path: GString) -> i64 {
        self.agent().record(path.to_string().into()) as i64
    }
    #[func]
    fn schedule(&mut self, n: i32) -> i32 {
        self.agent().request(n.max(0) as u32) as i32
    }
    #[func]
    fn receive(&mut self) -> i32 {
        let l = self.agent();
        let changed = l.poll();
        if l.failed {
            return -1;
        }
        i32::from(changed) | (i32::from(!l.replies.is_empty()) << 1) | (i32::from(l.map_changed) << 2)
    }
    #[func]
    fn receipts(&mut self) -> GString {
        let l = self.agent();
        let json = serde_json::to_string(&l.replies).unwrap();
        l.replies.clear();
        json.as_str().into()
    }
    #[func]
    fn completed(&mut self) -> i32 {
        self.agent().steps as i32
    }
    #[func]
    fn elapsed_us(&mut self) -> i64 {
        self.agent().cost as i64
    }
    #[func]
    fn outstanding(&mut self) -> i32 {
        self.agent().pending as i32
    }
    #[func]
    fn shutdown(&mut self) {
        if let Some(l) = self.live.as_mut() {
            l.stop()
        }
    }
    #[func]
    fn stopped(&self) -> bool {
        self.live.as_ref().is_none_or(Stream::stopped)
    }
    #[func]
    fn begin(&mut self, seed: i64, level: f32, mass: bool) {
        self.core_mut().begin(seed as u32, level, mass)
    }
    #[func]
    fn commanders(&mut self) -> bool {
        self.core_mut().commanders().is_ok()
    }
    #[func]
    fn five(&mut self, formation: PackedFloat32Array, style: i32, tier: i32) -> bool {
        self.core_mut().five(formation.as_slice(), style as u8, tier as usize)
    }
    #[func]
    fn trial(&mut self, k: i32) {
        self.core_mut().trial(k as usize)
    }
    #[func]
    fn encounter(&mut self, k: i32, kind: i32) {
        self.core_mut().encounter(k as usize, kind as u8)
    }
    #[func]
    fn command(&mut self, text: GString) -> GString {
        message(self.core_mut().command(&text.to_string()))
    }
    #[func]
    fn check_site(&self, key: i32, x: f32, z: f32, vertical: bool) -> GString {
        if let Some(l) = &self.live {
            return message(l.check_site(key as usize, x, z, vertical));
        }
        message(self.core().check_site(key as usize, x, z, vertical))
    }
    /// The plan under the pointer: `plots` as `[x, z, allowed, turned]` rows, and why the first refused one is.
    #[func]
    fn judge(&self, k: i32, p: Vector2, q: Vector2, vertical: bool, plan: bool) -> VarDictionary {
        let (k, p, q) = (k as usize, p.to_array(), q.to_array());
        let out = match &self.live {
            Some(l) if plan => l.plan(k, p, q, vertical),
            None if plan => self.core().plan(k, p, q, vertical),
            Some(l) => l.judge(k, p, q, vertical),
            None => self.core().judge(k, p, q, vertical),
        };
        let rows = out.plots.iter().flat_map(|v| [v.0.0, v.0.1, f32::from(v.1), f32::from(v.2)]);
        let mut d = VarDictionary::new();
        d.set("plots", &rows.collect::<PackedFloat32Array>());
        d.set("reason", out.reason);
        d
    }
    /// Free trees a sawmill here would take, and the wood in them.
    #[func]
    fn grove(&self, p: Vector2) -> Vector2i {
        let (n, wood) = match &self.live {
            Some(l) => l.grove(p.to_array()),
            None => self.core().grove(p.to_array()),
        };
        Vector2i::new(n as i32, wood)
    }
    /// The ground the water of the neutral houses runs over.
    #[func]
    fn ink_land(&mut self, heights: PackedFloat32Array, side: i32) {
        let land = bastion_core::deeds::show::Land { heights: heights.to_vec(), side: side as usize };
        self.ink.land = std::sync::Arc::new(land);
        self.storm.heights = self.ink.land.clone();
        self.brawl.heights = self.ink.land.clone();
        self.homes.heights = self.ink.land.clone()
    }
    /// Where light clings to a body of the forge: the names of its points, then all of them for every pose.
    #[func]
    fn rig(&mut self, unit: i32, names: PackedStringArray, rows: PackedVector3Array) {
        let names = names.as_slice().iter().map(|n| n.to_string()).collect();
        let rows = rows.as_slice().iter().map(|p| p.to_array()).collect();
        self.storm.rigs.insert(unit as u16, bastion_core::deeds::show::storm::Rig { names, rows });
    }
    /// Places every stroke of the water at work `back` steps before the last one. False when there is nothing to draw.
    #[func]
    fn paint(&mut self, back: f32, dt: f32, focus: Vector2) -> bool {
        let Some(l) = &self.live else { return false };
        let scene = l.frame.scene();
        if scene.quiet() && !self.ink.field.alive {
            return false;
        }
        self.ink.begin(focus.x, focus.y, dt);
        self.content.as_ref().unwrap().draw(scene, back, &mut self.ink);
        self.ink.field.pack();
        true
    }
    /// Where light clings to a fighter of the horde camp.
    #[func]
    fn raid_rig(&mut self, unit: i32, names: PackedStringArray, rows: PackedVector3Array) {
        let names = names.as_slice().iter().map(|n| n.to_string()).collect();
        let rows = rows.as_slice().iter().map(|p| p.to_array()).collect();
        self.brawl.rigs.insert(unit as u16, bastion_core::deeds::show::storm::Rig { names, rows });
    }
    /// The blows of the horde camp as `eye` sees them. False when there is nothing to draw.
    #[func]
    fn raid(&mut self, back: f32, dt: f32, focus: Vector2, eye: Vector3) -> bool {
        let Some(l) = &self.live else { return false };
        let scene = l.frame.scene();
        if scene.camp.quiet() && !self.brawl.field.alive {
            return false;
        }
        self.brawl.begin(eye.to_array(), focus.x, focus.y, dt);
        self.content.as_ref().unwrap().raid(scene, back, &mut self.brawl);
        self.brawl.field.pack();
        true
    }
    #[func]
    fn raid_rows(&self, kind: i32) -> PackedFloat32Array {
        self.brawl.lists().nth(kind as usize).unwrap().as_flattened().into()
    }
    /// What stands about the lords of the camp, then about the calamities (deeds/show/dread.rs).
    #[func]
    fn dreads(&self, doom: bool) -> PackedFloat32Array {
        let list = if doom { &self.storm.works.dreads } else { &self.brawl.dreads };
        list.as_flattened().into()
    }
    /// Pieces torn out of the ground: by the camp, then by the calamities (deeds/show/sod.rs).
    #[func]
    fn sods(&self, doom: bool) -> PackedFloat32Array {
        let list = if doom { &self.storm.works.sods } else { &self.brawl.sods };
        list.as_flattened().into()
    }
    /// Place, colour, strength and reach of up to three lights.
    #[func]
    fn raid_lamps(&self) -> PackedFloat32Array {
        self.brawl.lamps.as_flattened().into()
    }
    /// Where the ground shakes hardest under their blows, and how hard.
    #[func]
    fn raid_jolt(&self) -> Vector3 {
        Vector3::from_array(self.brawl.shake)
    }
    #[func]
    fn raid_soil(&self) -> PackedByteArray {
        self.brawl.field.bytes.as_slice().into()
    }
    /// The number of a house whose air the library knows, or -1.
    #[func]
    fn home(name: GString) -> i32 {
        bastion_core::deeds::show::home::number(&name.to_string())
    }
    /// What lives about the houses in `rows` (deeds/show/home/mod.rs).
    #[func]
    fn homes(&mut self, rows: PackedFloat32Array, eye: Vector3, focus: Vector3) {
        self.homes.draw(rows.as_slice(), eye.to_array(), focus.to_array())
    }
    #[func]
    fn home_rows(&self, kind: i32) -> PackedFloat32Array {
        self.homes.list(kind as usize).into()
    }
    #[func]
    fn home_lamps(&self) -> PackedFloat32Array {
        self.homes.lamps().into()
    }
    /// The arcane court's houses in view: kind, place, way, size and how hard each works.
    #[func]
    fn houses(&mut self, rows: PackedFloat32Array) {
        self.storm.houses = bastion_core::deeds::show::arcane::halls::House::read(rows.as_slice())
    }
    /// The same for the machines of the sky forge, as `eye` sees them.
    #[func]
    fn blaze(&mut self, back: f32, dt: f32, focus: Vector2, eye: Vector3) -> bool {
        let Some(l) = &self.live else { return false };
        let scene = l.frame.scene();
        if scene.stage.quiet()
            && scene.court.quiet()
            && scene.doom.quiet()
            && self.storm.houses.is_empty()
            && !self.storm.field.alive
        {
            return false;
        }
        self.storm.begin(eye.to_array(), focus.x, focus.y, dt);
        self.blow = self.content.as_ref().unwrap().blaze(scene, back, dt, &mut self.storm);
        self.storm.field.pack();
        true
    }
    #[func]
    fn embers(&self, kind: i32) -> PackedFloat32Array {
        let s = &self.storm;
        let list = [
            &s.beams,
            &s.jets,
            &s.rings,
            &s.dusts,
            &s.smokes,
            &s.sparks,
            &s.ribbons,
            &s.walls[0],
            &s.walls[1],
            &s.gobs,
        ];
        let all = list
            .into_iter()
            .chain(&s.relics)
            .chain(s.loom.lists())
            .chain(&s.grand.lists)
            .chain(s.works.lists())
            .chain(&s.yard.fleet);
        all.into_iter().nth(kind as usize).unwrap().as_flattened().into()
    }
    /// The arcane court's towers in view, four numbers each (deeds/show/arcane/spires.rs).
    #[func]
    fn spires(&self) -> PackedFloat32Array {
        self.storm.court.dials.as_flattened().into()
    }
    /// Every machine building in view, part by part, and the bells of its shields (deeds/show/forge/yard.rs).
    #[func]
    fn dials(&self) -> PackedFloat32Array {
        self.storm.yard.dials.as_slice().into()
    }
    #[func]
    fn bubbles(&self) -> PackedFloat32Array {
        self.storm.yard.shields.as_flattened().into()
    }
    /// Way a tower of the court would face there.
    #[func]
    fn facing(&self, p: Vector2) -> f32 {
        match &self.live {
            Some(l) => l.facing(p.to_array()),
            None => self.core().facing(p.to_array()),
        }
    }
    /// Walls of light: 40 numbers each (deeds/show/arcane/walls.rs).
    #[func]
    fn wards(&self) -> PackedFloat32Array {
        self.storm.court.walls.as_flattened().into()
    }
    /// The star carved in the ground (8 numbers), two lions (12 each), the castle, the black sun and its shadow (8
    /// each), four bodies drawn one by one (20 each).
    #[func]
    fn grandeur(&self) -> PackedFloat32Array {
        self.storm.grand.dials().into()
    }
    /// Night, chasm, glass, pit: eight numbers each. Then the little sun.
    #[func]
    fn heavens(&self) -> PackedFloat32Array {
        let s = &self.storm;
        let q = s.sun;
        let sun = [q.p[0], q.p[1], q.p[2], q.r, q.heat, q.gone, q.yaw, q.turn, q.whirl];
        s.sheets.as_flattened().iter().chain(&sun).copied().collect::<Vec<_>>().into()
    }
    #[func]
    fn blaze_jolt(&self) -> Vector3 {
        Vector3::from_array(self.blow)
    }
    #[func]
    fn scorch_map(&self) -> PackedByteArray {
        self.storm.field.bytes.as_slice().into()
    }
    #[func]
    fn strokes(&self, kind: i32) -> PackedFloat32Array {
        let i = &self.ink;
        let list = [&i.gobs, &i.curtains, &i.mists, &i.drops, &i.halos, &i.threads, &i.stones, &i.spears, &i.streams];
        list[kind as usize].as_flattened().into()
    }
    #[func]
    fn stroke_zones(&self) -> PackedFloat32Array {
        self.ink.zones.as_flattened().into()
    }
    #[func]
    fn stroke_domes(&self) -> PackedFloat32Array {
        self.ink.domes.as_flattened().into()
    }
    #[func]
    fn stroke_dents(&self) -> PackedFloat32Array {
        self.ink.dents.as_flattened().into()
    }
    #[func]
    fn stroke_rift(&self) -> PackedFloat32Array {
        self.ink.rift.as_slice().into()
    }
    #[func]
    fn stroke_whale(&self) -> PackedFloat32Array {
        self.ink.whale.as_slice().into()
    }
    #[func]
    fn stroke_jolt(&self) -> Vector3 {
        Vector3::from_array(self.ink.jolt)
    }
    #[func]
    fn wet_map(&self) -> PackedByteArray {
        self.ink.field.bytes.as_slice().into()
    }
    #[func]
    fn realm(&self) -> PackedByteArray {
        match &self.live {
            Some(l) => l.realm(),
            None => self.core().realm(),
        }
        .into()
    }
    /// Rings under the selection and under the body `hover`. They follow a click at once, without the simulation.
    #[func]
    fn rings(&mut self, hover: i64) -> PackedFloat32Array {
        let out = &mut self.scratch;
        match &self.live {
            Some(l) => l.rings(hover as u32, out),
            None => self.core.as_ref().unwrap().rings(hover as u32, out),
        }
        out.as_slice().into()
    }
    #[func]
    fn bars(&mut self, mode: i32) -> PackedFloat32Array {
        let out = &mut self.scratch;
        match &self.live {
            Some(l) => l.bars(mode, out),
            None => self.core.as_ref().unwrap().bars(mode, out),
        }
        out.as_slice().into()
    }
    /// Where a fighter in sight stands. Somebody else may have struck it down already.
    #[func]
    fn whereabouts(&self, id: i64) -> Vector2 {
        let p = match &self.live {
            Some(l) => l.frame.whereabouts(id as u32),
            None => self.core().whereabouts(id as u32),
        };
        p.map_or(Vector2::INF, |p| Vector2::new(p[0], p[1]))
    }
    #[func]
    fn chosen(&self) -> PackedInt32Array {
        match &self.live {
            Some(l) => l.chosen(),
            None => self.core().chosen(),
        }
        .into()
    }
    #[func]
    fn profile(&mut self, capture: bool) {
        if let Some(l) = &mut self.live { l.profile(capture) } else { self.core_mut().profile(capture) }
    }
    #[func]
    fn costs(&self) -> GString {
        if let Some(l) = &self.live {
            return l.costs.as_str().into();
        }
        self.core().costs().as_str().into()
    }
    #[func]
    fn advance(&mut self, count: i32) -> i64 {
        self.core_mut().advance(count.max(0) as u32) as i64
    }
    #[func]
    fn cargo(&self) -> GString {
        if let Some(l) = &self.live {
            return l.frame.cargo.as_ref().into();
        }
        self.core().cargo().as_str().into()
    }
    #[func]
    fn academy(&self) -> GString {
        if let Some(l) = &self.live {
            return l.frame.academy.as_ref().into();
        }
        self.core().academy().as_str().into()
    }
    #[func]
    fn summary(&mut self) -> GString {
        if let Some(l) = &self.live {
            return l.frame.summary.as_str().into();
        }
        self.core_mut().summary().as_str().into()
    }
    #[func]
    fn hit_actor(&self, eye: Vector3, ray: Vector3, pad: f32, foes: bool) -> i64 {
        if let Some(l) = &self.live {
            return l.frame.hit_actor(eye.to_array(), ray.to_array(), pad, foes);
        }
        self.core().hit_actor(eye.to_array(), ray.to_array(), pad, foes)
    }
    #[func]
    fn active_batches(&mut self) -> PackedInt32Array {
        if let Some(l) = &self.live {
            return self.uploads.active(&l.frame);
        }
        self.core().active_batches().collect()
    }
    #[func]
    fn batch(&mut self, index: i32) -> PackedFloat32Array {
        let Some(l) = &self.live else { return self.core().batch(index).into() };
        self.uploads.batch(&l.frame, index)
    }
    #[func]
    fn nearby(&self, index: i32, focus: Vector2, reach: f32, eye: Vector3, band: Vector2) -> PackedFloat32Array {
        upload::Uploads::nearby(self.rows(index), focus, reach, eye, band)
    }
    #[func]
    fn heard(&self, kinds: i32, focus: Vector2, reach: f32) -> PackedFloat32Array {
        upload::Uploads::heard((0..kinds).map(|k| self.rows(k)), focus, reach)
    }
    #[func]
    fn treads(&self, kinds: i32, focus: Vector2, reach: f32, most: i32) -> PackedFloat32Array {
        upload::Uploads::treads((0..kinds).map(|k| self.rows(k)), focus, reach, most.max(1) as usize)
    }
    #[func]
    fn threat(&self, focus: Vector2, reach: f32, homes: PackedVector2Array, radius: f32) -> Vector2 {
        upload::Uploads::threat(self.rows(-3), focus, reach, homes.as_slice(), radius)
    }
    #[func]
    fn felled(&mut self) -> PackedInt32Array {
        if let Some(l) = &self.live {
            return self.uploads.felled(l.frame.felled());
        }
        self.core().felled().collect()
    }
    #[func]
    fn minimap(&mut self) -> PackedByteArray {
        if let Some(l) = &self.live {
            return upload::pixels(&mut self.uploads.radar, &l.radar);
        }
        self.core_mut().minimap().as_slice().into()
    }
    #[func]
    fn preview(&self, k: i32) -> PackedByteArray {
        if let Some(l) = &self.live {
            return l.preview(k as usize).as_slice().into();
        }
        self.core().preview(k as usize).as_slice().into()
    }
    #[func]
    fn council(&mut self, json: GString) -> GString {
        message(self.core_mut().council(&json.to_string()))
    }
    #[func]
    fn fog(&mut self) -> PackedByteArray {
        if let Some(l) = &self.live {
            return upload::pixels(&mut self.uploads.fog, &l.fog);
        }
        self.core().fog().into()
    }
    #[func]
    fn heights(&self) -> PackedFloat32Array {
        if let Some(l) = &self.live {
            return l.frame.heights().into();
        }
        self.core().heights().into()
    }
    #[func]
    fn trees(&self) -> PackedFloat32Array {
        if let Some(l) = &self.live {
            return l.frame.trees().into();
        }
        self.core().trees().into()
    }
    #[func]
    fn landscape(&self) -> PackedByteArray {
        if let Some(l) = &self.live {
            return l.frame.landscape().into();
        }
        self.core().landscape().into()
    }
    #[func]
    fn events(&mut self) -> GString {
        if let Some(l) = &mut self.live {
            return l.events().into();
        }
        self.core_mut().events().into()
    }
    #[func]
    fn snapshot(&self) -> GString {
        self.core().snapshot().as_str().into()
    }
    #[func]
    fn restore(&mut self, data: GString) -> bool {
        self.core_mut().restore(&data.to_string())
    }
}
