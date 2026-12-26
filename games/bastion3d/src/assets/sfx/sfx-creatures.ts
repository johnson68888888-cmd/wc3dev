// Wordless calls of 15 beasts and Horde monsters in sfx-atlas.mp3, two takes per click and order.
import type { SfxAtlas } from '@wc3dev/sfx';

export const SFX_CREATURES = {
  'ack:wolf:select': [
    [180.1619, 1.556],
    [181.8919, 2.0769],
  ],
  'ack:wolf:order': [
    [184.1429, 2.0532],
    [186.3701, 2.1016],
  ],
  'ack:bear:select': [
    [188.6457, 1.4807],
    [190.3004, 1.5235],
  ],
  'ack:bear:order': [
    [191.9979, 1.686],
    [193.8579, 1.646],
  ],
  'ack:crown-stag:select': [
    [195.7339, 1.9586],
    [197.8665, 2.1214],
  ],
  'ack:crown-stag:order': [
    [200.162, 2.2063],
    [202.5423, 2.2062],
  ],
  'ack:tomb-oak:select': [
    [204.9225, 1.9318],
    [207.0283, 1.9184],
  ],
  'ack:tomb-oak:order': [
    [209.1207, 2.056],
    [211.3507, 2.046],
  ],
  'ack:tusk-boar:select': [
    [213.5707, 1.2908],
    [215.0355, 1.4769],
  ],
  'ack:tusk-boar:order': [
    [216.6863, 1.6245],
    [218.4848, 1.586],
  ],
  'ack:web-spider:select': [
    [220.2448, 1.366],
    [221.7848, 1.4265],
  ],
  'ack:web-spider:order': [
    [223.3853, 1.4286],
    [224.9879, 1.566],
  ],
  'ack:iron-stag-beetle:select': [
    [226.7279, 1.366],
    [228.2679, 1.4063],
  ],
  'ack:iron-stag-beetle:order': [
    [229.8483, 1.5063],
    [231.5285, 1.5463],
  ],
  'ack:caravan-yak:select': [
    [233.2488, 1.5628],
    [234.9856, 1.6752],
  ],
  'ack:caravan-yak:order': [
    [236.8348, 1.6615],
    [238.6703, 1.7067],
  ],
  'ack:ram:select': [
    [240.628, 1.7255],
    [242.5276, 1.7622],
  ],
  'ack:ram:order': [
    [244.4637, 1.946],
    [246.5837, 1.9065],
  ],
  'ack:breaker:select': [
    [248.6642, 1.7172],
    [250.5554, 1.7981],
  ],
  'ack:breaker:order': [
    [252.5275, 1.946],
    [254.6475, 1.926],
  ],
  'ack:bloat:select': [
    [256.7475, 1.6637],
    [258.5852, 1.6005],
  ],
  'ack:bloat:order': [
    [260.3597, 1.7641],
    [262.2978, 1.7335],
  ],
  'ack:spitter:select': [
    [264.2053, 1.3751],
    [265.7543, 1.466],
  ],
  'ack:spitter:order': [
    [267.3943, 1.4147],
    [268.983, 1.566],
  ],
  'ack:runner:select': [
    [270.723, 1.366],
    [272.263, 1.386],
  ],
  'ack:runner:order': [
    [273.823, 1.486],
    [275.483, 1.486],
  ],
  'ack:fat:select': [
    [277.143, 1.6602],
    [278.9772, 1.7026],
  ],
  'ack:fat:order': [
    [280.8538, 1.786],
    [282.8138, 1.786],
  ],
  'ack:walker:select': [
    [284.7737, 1.486],
    [286.4338, 1.4572],
  ],
  'ack:walker:order': [
    [288.065, 1.526],
    [289.765, 1.546],
  ],
} as const satisfies SfxAtlas;
