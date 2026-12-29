//! Move instances and lighting passed to Godot.
use super::*;
#[godot_api(secondary)]
impl BastionSim {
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
    /// The great moves that the skill library paints, 19 numbers each (deeds/show/arcane/lent.rs).
    #[func]
    fn lent(&self, back: f32) -> PackedFloat32Array {
        let Some(l) = &self.live else { return PackedFloat32Array::new() };
        self.content.as_ref().unwrap().lent(l.frame.scene(), back).as_flattened().into()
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
}
