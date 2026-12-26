// The first strike is always on the action's cue. Delayed fragments are the same impact breaking apart.
import type { Layers } from './cast-material.ts';

export const TIDE_LAYERS: Layers = {
  // The mountain. Cavities in a slab, falling stones, then gas escaping through a broken crust.
  'lord:heave': [
    ['crust', 0.83, 0],
    ['stonebed', 0.36, 0.65],
    ['gravel', 0.3, 0.86, 0.43],
  ],
  'lord:rift': ['palm', ['crust', 0.91, 0.75], ['boltcrack', 0.42, 0.61], ['dirt', 0.46, 0.7, 0.31]],
  'lord:call': [
    ['drake', 0.55, 0.8],
    ['rocket', 0.52, 0],
    ['firefall', 0.42, 0.81],
  ],
  'lord:plunge': [
    ['blastarm', 0.92, 0],
    ['aircut', 0.72, 1.3],
  ],
  'lord:stones': [
    ['comet', 0.92, 1.21],
    ['stonebed', 0.67, 0.72, 0.16],
    ['rock', 0.59, 1.24, 0.42],
    ['jet', 0.47, 0.89, 0.18],
  ],
  'lord:inhale': [
    ['jet', 0.82, 0],
    ['rasp', 0.38, 0.68],
    ['steam', 0.42, 1.01, 0.27],
  ],
  'lord:burst': ['crust', ['jet', 0.95, 0.74], ['blast', 0.62, 0.68], ['firefall', 0.68, 0.86, 0.35]],
  'lord:drop': [
    ['stonebed', 0.89, 1.05],
    ['gravel', 0.62, 0.79, 0.18],
    ['dirt', 0.4, 1.14, 0.66],
  ],
  // Sunken court. Surface slap, pressure below the surface, the air inside a bubble and foam falling back.
  'court:lance': ['whip', ['surge', 0.66, 1.83], ['spear3', 0.54, 1.18]],
  'court:draw': [
    ['deep', 0.87, 0],
    ['webdraw', 0.46, 0.94],
  ],
  'court:swirl': [
    ['tide', 0.81, 1.41],
    ['bubbles', 0.56, 0.95],
    ['suction', 0.38, 1.13, 0.27],
  ],
  'court:shut': [
    ['surge', 1, 0.76],
    ['punch', 0.54, 0.76],
    ['wet', 0.6, 0.75, 0.07],
    ['deep', 0.38, 0.75, 0.17],
  ],
  'court:swell': [
    ['foamwall', 1, 0],
    ['bubbles', 0.63, 0.93],
    ['deep', 0.32, 1.18],
  ],
  'court:walls': [
    ['surge', 1, 0.76],
    ['foamwall', 0.68, 1.23],
    ['palm', 0.5, 0.69],
    ['wet', 0.5, 0.83, 0.19],
  ],
  'court:veil': [
    ['bubbles', 0.61, 0.66],
    ['crystal', 0.54, 1.26],
    ['deep', 0.62, 0.83],
  ],
  'court:ebb': [
    ['foamwall', 0.73, 1.42],
    ['surge', 0.85, 1.13],
    ['suction', 0.4, 1.29, 0.41],
  ],
  'court:rise': [
    ['tide', 0.77, 1.24],
    ['deep', 0.7, 0],
    ['gale', 0.46, 0],
  ],
  'court:gulp': [
    ['suction', 0.67, 0.6],
    ['deep', 0.86, 0.69],
    ['bubbles', 0.52, 0.89],
    ['surge', 0.65, 0],
  ],
  'court:tail': [
    ['palm', 0.81, 0.58],
    ['surge', 1, 0.71],
    ['foamwall', 0.78, 1.15],
    ['comet', 0.43, 1.4],
    ['wet', 0.43, 0.69, 0.4],
  ],
  'court:hammer': [
    ['platehit', 0.68, 1.14],
    ['surge', 0.73, 1.71],
    ['stamp', 0.5, 1.21],
  ],
  'court:haul': [
    ['lift', 0.82, 0.73],
    ['deep', 0.57, 1.08],
    ['links', 0.44, 1.3, 0.28],
  ],
  'court:slam': [
    ['lockhit', 0.77, 0.71],
    ['palm', 0.69, 0.9],
    ['surge', 0.66, 0.96, 0.06],
  ],
  'court:pearl': [
    ['bubbles', 0.75, 1.79],
    ['crystal', 0.48, 1.82],
  ],
  'court:mend': [
    ['star', 0.55, 1.28],
    ['foamwall', 0.52, 1.38],
    ['crystal', 0.4, 1.56],
  ],
  'court:throw': [
    ['aircut', 0.97, 1.21],
    ['wet', 0.46, 2.1],
  ],
  'court:pierce': ['spear3', ['surge', 0.72, 1.62], ['iron3', 0.38, 1.28, 0.05]],
  'court:claw': [
    ['bite', 0.89, 1.66],
    ['shell', 0.64, 1.86],
  ],
  'court:shear': [
    ['claws2', 1, 1.22],
    ['wet', 0.55, 1.6],
    ['shell', 0.52, 1.25],
  ],
  'court:arc': [
    ['sabre', 0.86, 1.42],
    ['surge', 0.52, 1.69],
  ],
  'court:lay': ['cog', ['bubbles', 0.6, 1.21]],
  'court:mine': [
    ['blast', 0.83, 1.54],
    ['surge', 0.89, 1.75],
    ['palm', 0.35, 1.16],
  ],
  'court:jet': [
    ['wet', 0.77, 1.45],
    ['surge', 0.85, 2.07, 0.025],
    ['bubbles', 0.42, 1.62, 0.085],
  ],
  'court:spill': [
    ['foamwall', 0.83, 1.29],
    ['deep', 0.61, 0.84],
    ['surge', 0.73, 1.15, 0.09],
    ['bubbles', 0.51, 1.11, 0.31],
  ],
  'court:dent': [
    ['bubbles', 0.56, 1.79],
    ['wet', 0.78, 1.9],
    ['punch', 0.47, 1.16],
  ],
  'court:drag': [
    ['suction', 0.89, 1.4],
    ['tide', 0.57, 1.67],
    ['deep', 0.42, 1.61, 0.06],
  ],
};
