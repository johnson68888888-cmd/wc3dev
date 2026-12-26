// Air, machinery and artillery at the mechanical court.
import type { Layers } from './cast-material.ts';

export const SKY_LAYERS: Layers = {
  // The two bodies of the winged emperor. The first opens turbines. The second bends the ground.
  'sky:cock': [
    ['cog', 0.65, 1.23],
    ['lever', 0.49, 1.15],
    ['clack', 0.75, 1, 0.44],
    ['spark', 0.49, 0],
  ],
  'sky:fulgur': ['spur', ['coilblast', 0.65, 0.95], ['thunder', 0.56, 0.75, 0.09]],
  'sky:spread': [
    ['flap', 0.87, 0.76],
    ['lift', 0.61, 1.05],
    ['gale', 0.65, 0],
  ],
  'sky:clap': [
    ['flap2', 0.94, 0.61],
    ['palm', 0.66, 0.58],
    ['windclose', 0.78, 0.68],
    ['clack', 0.45, 0.76, 0.31],
  ],
  'sky:inhale': [
    ['drake', 0.7, 0.86],
    ['bladeair', 0.64, 0],
    ['steam', 0.47, 0],
  ],
  'sky:breath': [
    ['jet', 0.93, 1.02],
    ['drake', 0.71, 0.8],
    ['arc', 0.6, 1.06, 0.09],
  ],
  'sky:geyser': [
    ['flame', 0.82, 1.28],
    ['steam', 0.65, 1.49],
    ['jet', 0.5, 1.47],
  ],
  'sky:rings': [
    ['turbine', 0.88, 1.15],
    ['spark', 0.57, 0],
    ['webdraw', 0.52, 0.91, 0.35],
  ],
  'sky:cannon': ['coilblast', ['blast', 0.91, 0.68], ['comet', 0.6, 1.12, 0.09], ['rack', 0.44, 0.62, 0.29]],
  'sky:stir': [
    ['gears', 0.7, 1.13],
    ['lever', 0.48, 0.72, 0.31],
    ['turbine', 0.55, 0],
  ],
  'sky:roar': [
    ['drake', 1, 0.73],
    ['beast', 0.54, 0.62, 0.05],
    ['gale', 0.44, 0.67],
  ],
  'sky:surge': [
    ['turbine', 0.68, 1.07],
    ['rack', 0.48, 0.96],
    ['comet', 0.6, 0],
  ],
  'sky:unveil': [
    ['crust', 0.89, 0.87],
    ['platehit', 0.73, 0.63],
    ['flap2', 0.55, 0.61, 0.18],
    ['drake', 0.6, 0.87, 0.09],
  ],
  'sky:swing': [
    ['windturn', 0.91, 0],
    ['clack', 0.6, 0.72],
    ['keyring', 0.4, 1.46],
  ],
  'sky:maul': [
    ['platehit', 0.96, 0.69],
    ['palm', 0.78, 0.74],
    ['stonebed', 0.61, 0.93, 0.032],
    ['links', 0.41, 0.68, 0.171],
  ],
  'sky:launch': [
    ['rocket', 1, 1.21],
    ['coilblast', 0.71, 1.37],
    ['lift', 0.46, 1],
  ],
  'sky:fall': [
    ['comet', 0.75, 0],
    ['jet', 0.61, 0],
    ['blastarm', 0.68, 1.02, 0.22],
  ],
  'sky:crater': [
    ['comet', 1, 0.89],
    ['platehit', 0.63, 0.53],
    ['crust', 0.79, 0.89, 0.16],
    ['firefall', 0.55, 0.81, 0.25],
  ],
  'sky:forge': [
    ['iron3', 0.69, 0.91],
    ['jet', 0.57, 0],
    ['sabre', 0.78, 0],
  ],
  'sky:cleft': [
    ['sabre', 0.79, 0.62],
    ['platehit', 0.89, 0.63],
    ['comet', 0.59, 1.3, 0.07],
    ['shatter', 0.55, 0.83, 0.28],
  ],
  'sky:uproot': [
    ['stonebed', 0.57, 0.84],
    ['root', 0.65, 1.02],
    ['crust', 0.94, 0],
    ['seal', 0.68, 0.97],
  ],
  'sky:slam': [
    ['palm', 0.72, 0.58],
    ['crust', 1, 0.72],
    ['rock', 0.73, 1.12, 0.11],
    ['tree', 0.61, 1.25, 0.16],
  ],
  'sky:starve': [
    ['void', 0.66, 0.58],
    ['turbine', 0.4, 0.79],
    ['suction', 0.63, 0.58, 1.38],
    ['comet', 0.83, 0],
  ],
  'sky:roll': [
    ['blastarm', 0.8, 0],
    ['collide', 0.7, 0],
    ['crust', 0.49, 1.56],
  ],
  'sky:supernova': [
    ['collide', 0.79, 0.62],
    ['comet', 1, 0.84],
    ['boltcrack', 0.47, 0.52],
    ['coilblast', 0.66, 0.75],
    ['rock', 0.56, 0.72, 0.36],
  ],
  // Defensive machinery, armaments and guards.
  'sky:shot': [
    ['gun', 1, 1.27],
    ['cog', 0.6, 1.2, 0.08],
  ],
  'sky:rounds': [
    ['gun', 0.75, 1.91],
    ['click', 0.71, 1.42, 0.082],
  ],
  'sky:rail': [
    ['coilblast', 0.85, 1.11],
    ['spur', 0.82, 1.31],
    ['clack', 0.55, 1.16, 0.18],
  ],
  'sky:bolt': [
    ['thunder', 0.87, 1.11],
    ['spark', 0.53, 1.19],
  ],
  'sky:chain': [
    ['spur', 1, 1.36],
    ['arc', 0.65, 1.44],
  ],
  'sky:coil': [
    ['spark', 0.79, 0.79],
    ['turbine', 0.54, 1.63],
  ],
  'sky:lance': [
    ['coilblast', 0.85, 1.19],
    ['arc', 0.6, 1.35],
    ['clack', 0.69, 1.29, 0.17],
  ],
  'sky:rocket': [
    ['rocket', 0.88, 1.67],
    ['firefall', 0.6, 1.64],
  ],
  'sky:blast': [
    ['blast', 0.83, 1.22],
    ['jet', 0.59, 1.48],
  ],
  'sky:lift': [
    ['gears', 0.84, 1.01],
    ['steam', 0.7, 1.08, 0.21],
  ],
  'sky:siege': [
    ['blast', 1, 0.81],
    ['rack', 0.61, 0.88, 0.051],
    ['stonebed', 0.67, 0.89, 0.24],
  ],
  'sky:gather': [
    ['turbine', 0.84, 0.94],
    ['seal', 0.55, 0.69, 0.24],
  ],
  'sky:doom': [
    ['coilblast', 0.79, 0.83],
    ['crust', 0.74, 0.72],
    ['comet', 0.64, 1.34],
  ],
  'sky:spark': [
    ['spark', 0.73, 1.89],
    ['clack', 0.49, 1.79],
  ],
  'sky:punch': ['punch', ['platehit', 0.57, 1.21]],
  'sky:quake': [
    ['crust', 0.84, 1.16],
    ['rock', 0.5, 1.54],
  ],
  'sky:rend': ['boltcrack', ['slice3', 0.71, 1.58]],
  'sky:gust': [
    ['windclose', 0.84, 0.96],
    ['aircut', 0.54, 1.01],
  ],
  'sky:mend': [
    ['gears', 0.53, 1.45],
    ['crystal', 0.69, 1.44],
  ],
  'sky:pulse': [
    ['spark', 0.73, 1.04],
    ['seal', 0.54, 1.59],
  ],
  'sky:leap': [
    ['windturn', 0.79, 1.9],
    ['flap2', 0.78, 1.32],
  ],
  'sky:pin': [
    ['clack', 0.87, 1.16],
    ['spear3', 0.58, 1.46],
  ],
  'sky:blade': ['slice2', ['keyring', 0.48, 1.16]],
  'sky:part': [
    ['sabre', 0.68, 0.78],
    ['clack', 0.65, 0.8, 0.21],
    ['coilblast', 0.57, 0.95],
  ],
  'sky:rift': [
    ['palm', 0.88, 0.91],
    ['crust', 0.69, 1.01],
    ['dirt', 0.47, 1.04, 0.14],
  ],
  'sky:flame': [
    ['flame', 0.9, 1.34],
    ['jet', 0.6, 1.59],
  ],
  'sky:bite': [
    ['bite', 0.83, 1.06],
    ['cog', 0.68, 1.32],
  ],
  'sky:crystal': [
    ['iceflake', 0.76, 0.98],
    ['crystal', 0.62, 0.83],
    ['shatter', 0.45, 0.85, 0.1],
  ],
  'sky:crush': [
    ['platehit', 0.82, 0.72],
    ['punch', 0.57, 0.8],
    ['gravel', 0.55, 0.77, 0.14],
  ],
  'sky:dig': [
    ['rack', 0.63, 0.8],
    ['gravel', 0.8, 1.05],
    ['steam', 0.51, 0.96, 0.18],
  ],
  'sky:shatter': [
    ['break', 1, 0.69],
    ['iceflake', 0.58, 0.9, 0.2],
  ],
  'sky:shield': ['punch', ['star', 0.48, 1.42], ['cog', 0.46, 0.92, 0.25]],
};
