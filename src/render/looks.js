// Colour families for powers. add = glowing particle colour (HDR), css = light colour, haze = smoke colour or null, beam = [inner, outer, twist].
export const LOOKS = {
  gravity: { add: [1.6, 1.2, 5], css: '#a08cff', beam: ['#d9ccff', '#6a4dff', true] }, sun: { add: [6, 3.4, 1], css: '#ffb860', beam: ['#fff6d8', '#ff9a2a'] }, sonic: { add: [3.4, 2.6, 1.2], css: '#ffd890', beam: ['#fff', '#ffd890'] },
  dust: { add: [1.6, 1, 0.5], css: '#ffc890', haze: 1 }, lava: { add: [8, 2, 0.3], css: '#ff6a1c', haze: [0.1, 0.08, 0.08], beam: ['#ffe0a0', '#ff4a10'] }, jet: { add: [0.6, 2.2, 6], css: '#6ad0ff', beam: ['#fff', '#58c8ff'] }, cable: { add: [5, 3, 1.2], css: '#ffd9a0', beam: ['#e8d8c0', '#7a6a58'], thin: true },
  scrap: { add: [6, 3.4, 0.8], css: '#ffcf80' }, spark: { add: [7, 3.4, 0.8], css: '#ffb060' }, volt: { add: [1, 4.6, 6.5], css: '#7df3ff', beam: ['#ffffff', '#38c8ff'] }, glass: { add: [1.6, 5, 4], css: '#9affe6', beam: ['#ffffff', '#58ffd4'] },
  fire: { add: [8, 3, 0.6], css: '#ffa050', haze: [0.16, 0.15, 0.15] }, ash: { add: [4, 1, 0.2], css: '#ff7a30', haze: [0.09, 0.08, 0.08] }, acid: { add: [2, 4.6, 0.3], css: '#b8ff3a', haze: [0.34, 0.46, 0.1] }, thorn: { add: [4, 2.2, 0.4], css: '#ffb45a', haze: [0.2, 0.24, 0.1] },
  wind: { add: [1.4, 1.9, 2.4], css: '#cfeaff', haze: [0.6, 0.66, 0.7] }, lure: { add: [1, 5, 3.6], css: '#7dffd8', beam: ['#ffffff', '#3affc0', true] }, ink: { add: [0.4, 0.3, 1], css: '#5a5aa0', haze: [0.012, 0.012, 0.03] }, web: { add: [2.4, 2.4, 3], css: '#f0ecff', beam: ['#ffffff', '#c8c0e8'], thin: true },
  ice: { add: [2, 4, 6], css: '#c0f0ff', haze: [0.72, 0.86, 0.94], beam: ['#fff', '#9be8ff'] }, water: { add: [1, 2.6, 4], css: '#7fd8ff', haze: [0.36, 0.52, 0.58] },
};
