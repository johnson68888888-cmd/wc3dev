//! A rehearsal is sampled once per selection. Seeking never advances combat or calls back into Godot.
use bastion_core::companions::{Kind, exercise};
use godot::prelude::*;

const RATE: usize = 32000;
const STEREO: usize = 4;

#[derive(GodotClass)]
#[class(no_init)]
struct BastionCompanions;

#[godot_api]
impl BastionCompanions {
    #[func]
    fn rehearse(key: GString, mode: u8, focus: u32) -> GString {
        let Ok(kind) = serde_json::from_value::<Kind>(serde_json::Value::String(key.to_string())) else {
            return GString::new();
        };
        exercise::rehearse(kind, mode, focus)
            .and_then(|scene| serde_json::to_string(&scene).ok())
            .map_or_else(GString::new, |s| GString::from(s.as_str()))
    }

    /// Render once at selection time. Each cue carries its time, one of four sample banks, pan and gain.
    #[func]
    fn score(data: PackedByteArray, cues: PackedFloat32Array, seconds: i32) -> PackedByteArray {
        let out = mix(data.as_slice(), cues.as_slice(), seconds.clamp(0, 12) as usize);
        PackedByteArray::from(out.as_slice())
    }
}

fn mix(bank: &[u8], cues: &[f32], seconds: usize) -> Vec<u8> {
    let mut bus = vec![0_f32; seconds * RATE * 2];
    if bank.len() != RATE * STEREO * 4 {
        return Vec::new();
    }
    for event in cues.as_chunks::<4>().0 {
        let [time, take, pan, gain] = *event;
        if !event.iter().all(|x| x.is_finite()) || !(0.0..4.).contains(&take) || time < 0. || time >= seconds as f32 {
            continue;
        }
        let offset = (time * RATE as f32) as usize * 2;
        let source = take as usize * RATE * STEREO;
        let clip = &bank[source..source + RATE * STEREO];
        let balance = pan.clamp(-0.9, 0.9);
        let level = gain.clamp(0., 1.);
        let levels = [(1. - balance).sqrt() * level, (1. + balance).sqrt() * level];
        for (i, (sample, into)) in clip.as_chunks::<2>().0.iter().zip(bus[offset..].iter_mut()).enumerate() {
            *into += f32::from(i16::from_le_bytes(*sample)) * levels[i % 2];
        }
    }
    let peak = bus.iter().fold(30000_f32, |m, s| m.max(s.abs()));
    let volume = 30000. / peak;
    bus.into_iter().flat_map(|s| ((s * volume) as i16).to_le_bytes()).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn contact_delay_pan_and_saturation() {
        let mut source = vec![0; RATE * STEREO * 4];
        let start = 3 * RATE * STEREO;
        source[start..start + 4].copy_from_slice(&[0, 120, 0, 120]);
        let cues = [0.5, 3., 0.75, 1.].repeat(4);
        let samples = mix(&source, &cues, 1);
        let first = RATE * 2;
        assert_eq!(samples.len(), RATE * STEREO);
        assert!(samples[..first].iter().all(|x| *x == 0));
        let at = |i| i16::from_le_bytes([samples[first + i], samples[first + i + 1]]);
        assert!(at(2) > at(0) && (29999..=30000).contains(&at(2)));
        assert!(mix(&[], &cues, 1).is_empty());
    }
}
