// Catalogue, rig family and dimensions handled by the offline native companion bake.
// Added brush lengths in rest space. Keep the socket tracks and their individual tips together.
export const brushes = [0.378, 0.241, 0.258, 0.334, 0.319, 0.199, 0.218, 0.338, 0.309];
export const forms = {
  ossuary: ['sovereign', 'man'],
  cleaver: ['sovereign', 'prop'],
  panther: ['hunt', 'beast'],
  fox: ['kitsune', 'beast'],
  serpent: ['coil', 'python'],
  charger: ['cavalry', 'beast'],
  rider: ['cavalry', 'man'],
  lance: ['cavalry', 'prop'],
  elephant: ['howdah', 'beast'],
  siegebow: ['howdah', 'prop'],
  swallow: ['swift', 'bird'],
  crane: ['beacon', 'bird'],
  lantern: ['beacon', 'prop'],
  kun: ['ark', 'bird'],
  rhino: ['bastion', 'beast'],
  vajra: ['avatar', 'man'],
  dragon: ['torrent', 'dragon'],
  tiger: ['incarnate', 'beast'],
  shell: ['rampart', 'prop'],
  thunderer: ['ordnance', 'prop'],
};
export const reuse = {
  ivory: 'siege/rib',
  cairn: 'dress/bones',
  armour: 'calamity/props/shedPlate/detail',
  bolt: 'missiles/siegeBolt/detail',
  collar: 'sky/props/cannonRing/detail',
};

export const shapes = {
  // height of load-bearing joint, rear and front Z, hip width, heel height, neck Z, stride, paw Z per side
  charger: [0.356, -0.175, 0.227, 0.077, 0.046, 0.244, 0.929, [-0.147, -0.244, 0.26, 0.22]],
  elephant: [0.226, -0.24, 0.114, 0.083, 0.045, 0.158, 0.364, [-0.23, -0.26, 0.11, 0.116]],
  rhino: [0.264, -0.23, 0.145, 0.103, 0.055, 0.214, 0.55, [-0.261, -0.299, 0.17, 0.132]],
  panther: [0.329, -0.016, 0.337, 0.087, 0.047, 0.348, 0.995, [0.016, -0.149, 0.399, 0.336]],
  tiger: [0.288, -0.157, 0.256, 0.106, 0.047, 0.277, 0.951, [-0.215, -0.25, 0.349, 0.36]],
  fox: [0.316, 0.038, 0.307, 0.091, 0.037, 0.281, 0.726, [0.021, -0.044, 0.357, 0.317]],
};
