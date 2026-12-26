// In sequence: the arm, nail gun, thrusters, armour vents, then the three beats and recoil.
import type { Layers } from './cast-material.ts';
export const ENGINE_LAYERS: Layers = {
  'calamity:prime': [
    ['rack', 0.8, 1.62],
    ['clack', 0.74, 1.14],
    ['aircut', 0.76, 0],
  ],
  'calamity:ratchet': [
    ['lever', 0.62, 1.56],
    ['clack', 0.89, 1.08, 0.12],
    ['spur', 0.57, 0],
  ],
  'calamity:exhaust': [
    ['turbine', 0.61, 0],
    ['jet', 0.74, 1.26],
    ['flap', 0.56, 1.13],
  ],
  'calamity:boiler': [
    ['cog', 0.68, 1.14],
    ['steam', 0.86, 0],
    ['rack', 0.53, 1.24],
  ],
  'calamity:brace': [
    ['lift', 0.71, 1.19],
    ['leather', 0.48, 1.13],
    ['flap', 0.5, 0.83],
  ],
  'calamity:prise': [
    ['bone', 0.64, 1.34],
    ['rack', 0.82, 0.88],
    ['steam', 0.62, 1.3],
  ],
  'calamity:piston': [
    ['platehit', 1, 0.85],
    ['windclose', 0.8, 0.8],
    ['cog', 0.78, 0.99, 0.051],
  ],
  'calamity:ripclaw': [
    ['claws2', 0.98, 0.72],
    ['tree', 0.72, 1.47],
    ['bone', 0.78, 1.07],
  ],
  'calamity:twin': [
    ['platehit', 0.89, 0.62],
    ['crust', 1, 0.86],
    ['bone', 0.7, 0.84],
    ['comet', 0.57, 1.89, 0.13],
  ],
  'calamity:spikes': [
    ['gun', 0.85, 1.13],
    ['spear3', 0.78, 1.41],
    ['clack', 0.87, 1.07, 0.054],
  ],
  'calamity:rivet': [
    ['boltcrack', 1, 0.89],
    ['platehit', 0.76, 0.87],
    ['skull', 0.57, 1.34],
  ],
  'calamity:cinch': [
    ['whip', 0.91, 0.83],
    ['swell', 0.76, 0.78],
    ['clack', 0.63, 0.83],
  ],
  'calamity:sprint': [
    ['jet', 0.94, 1.25],
    ['flap2', 0.73, 1.16],
    ['gale', 0.88, 0.96],
  ],
  'calamity:skid': [
    ['claws2', 0.92, 0.89],
    ['stonebed', 0.91, 1.33],
    ['grit', 0.55, 1.19],
  ],
  'calamity:shed': [
    ['punch', 0.92, 0.76],
    ['steam', 0.86, 1.1],
    ['platehit', 0.72, 1.21],
    ['gear', 0.51, 1.15, 0.093],
  ],
  'calamity:reseat': [
    ['clack', 1, 0.84],
    ['punch', 0.87, 0.73],
    ['links', 0.68, 0.87, 0.064],
    ['steam', 0.58, 1.18, 0.13],
  ],
  'calamity:heart': [
    ['heart', 1, 1.08],
    ['belly', 0.077, 1.03],
    ['clack', 0.065, 0.74, 0.055],
  ],
  'calamity:quakebeat': [
    ['beat', 1, 0.91],
    ['crust', 0.29, 1.4, 0.124],
    ['steam', 0.1, 1.29],
  ],
  'calamity:discharge': [
    ['pound', 1, 0.85],
    ['coilblast', 0.55, 0.91, 0.12],
    ['platehit', 0.21, 0.66, 0.13],
    ['blast', 0.34, 0.82, 0.15],
  ],
  'calamity:recoil': [
    ['comet', 0.95, 1.41],
    ['crust', 0.9, 0.93],
    ['rack', 0.67, 0.7, 0.13],
    ['dirt', 0.51, 0.74, 0.38],
  ],
};
