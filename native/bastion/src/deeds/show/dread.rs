//! What stands about a lord while he only stands there. Each row is one body: how far and how high it reaches, what it is
//! made of, how strong it burns and how it moves. The client draws all of it from the clock (client/deeds/dread).
use super::storm::P3;

/// Numbers of the client's tone.gdshaderinc.
#[derive(Clone, Copy)]
pub enum Dread {
    Ember,
    Soul,
    Blood,
    Plague,
    Grief,
    Maw,
    Grave,
    Night,
    Corona,
    Rose,
    Vein,
    Machine,
    Amber,
}
/// No more of them at once.
const ROOM: usize = 24;
pub type Row = [f32; 16];

/// `p` on the ground, `way` metres a second.
pub fn stand(list: &mut Vec<Row>, of: Dread, p: P3, [reach, high]: [f32; 2], power: f32, way: [f32; 2]) {
    if power > 0.03 && list.len() < ROOM {
        let [x, y, z] = p;
        list.push([reach, 0., 0., x, 0., high, 0., y, 0., 0., reach, z, of as i32 as f32, power, way[0], way[1]])
    }
}
