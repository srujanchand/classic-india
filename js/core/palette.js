// Every colour in the app, by meaning. css/app.css holds the same names for the interface.
//   Water is the only blue on the map. Terracotta means "this is selected". Each data topic has its own hue.
// The five-step ramps run light to dark in even steps, one hue each, and stay readable with red-green colour blindness.
export const MAP = {
  sea: '#bfe0ef',
  land: '#ffffff', // India
  neighbour: '#eaecef',
  water: '#2f78a8', // rivers, coasts, sea names
  ink: '#18181b',
  select: '#f0483e',
};
export const RAMPS = {
  money: ['#dcefd9', '#a9d3a5', '#6cb06c', '#33823f', '#12522a'], // income, growth, what the economy is made of
  people: ['#f0e0f1', '#d6b0da', '#b27bbb', '#85498f', '#552560'], // people, crowding, reading, women per 1,000 men
  homes: ['#fbe8c4', '#f2c679', '#dc9a35', '#a96a10', '#6b3f05'], // light, toilets, gas, water, phones
  reach: ['#d3eeea', '#97d2cb', '#52aca6', '#1f7d7a', '#0a4d4d'], // airports, ports, railways, people nearby
  land: ['#efe2d3', '#d6bb9c', '#b48f68', '#865f3c', '#54361d'], // height, area, flat and built-up land
  water: ['#e6eef6', '#b9cfe6', '#7fa6d1', '#3f74b3', '#1d4e89'], // coast and distance to the sea
  risk: ['#f6e7d4', '#ebc39c', '#d98f62', '#b4552f', '#7a2a17'], // nearness to a border, exposure
  neutral: ['#ebe8e3', '#cbc6bd', '#9f978b', '#6b6359', '#38322b'], // Compare: here the hues belong to the places
};
// Compare: which place is which (in this order), and the darker versions used for text
export const PLACES = ['#6a4fc9', '#d17d05', '#0a949c', '#8a3a2a'];
export const PLACES_TEXT = ['#4f38a3', '#8a5200', '#066b71', '#6e2c1f'];
// districts of one place, light to dark in that place's own colour, so several places can be read on one map
export const PLACE_RAMPS = [
  ['#e9e4fa', '#c3b7ee', '#957fdd', '#6a4fc9', '#3d2a86'],
  ['#fcebcf', '#f6cb8a', '#e9a340', '#c27204', '#7c4700'],
  ['#d3f0f0', '#96d6d8', '#48b0b6', '#0a858d', '#04505a'],
  ['#f6e0da', '#e2ab9d', '#c0705c', '#8a3a2a', '#541d13'],
];
// below ↔ above, grey in the middle
export const DIVERGING = ['#b4552f', '#ebc39c', '#e7e2d8', '#97d2cb', '#1f7d7a'];
// services, industry, farming (bars, always labelled)
export const SECTORS = ['#0a949c', '#d17d05', '#6a4fc9'];
const TOPIC = {
  money: ['epc', 'egr', 'esdp', 'eagri', 'eind', 'esvc'],
  people: ['lit', 'gap', 'sex', 'dens', 'density', 'pop', 'litF', 'litM'],
  homes: ['elec', 'toilet', 'lpg', 'tap', 'phone'],
  reach: ['reach', 'air', 'port', 'rail', 'road', 'big'],
  land: ['urban', 'flat', 'height', 'peak', 'area', 'slope', 'low', 'mean', 'low300'],
  water: ['coast', 'sea'],
  risk: ['abroad', 'border', 'nb'],
};
export const topicOf = k => Object.keys(TOPIC).find(t => TOPIC[t].includes(k)) || 'neutral';
export const rampFor = k => RAMPS[topicOf(k)];
