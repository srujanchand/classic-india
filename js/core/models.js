// What stands on each paper model: seasons, places, towns and summits. One entry per state; Uttarakhand is the first.
// Heights: published figures (state and national tourism sites, THDC for the dam). kind: see KIND in js/ui/model.js. art: a landmark from js/ui/landmarks.js.
// weather: rain, snow or none. tint: [colour, strength] over the land. patch: [colour, strength] of fields and tea. trees and flowers follow the season key.
import { MORE } from './models2.js';
export const SEASONS = {
  spring: { name: 'Spring', month: 3, tint: ['#c8dc92', 0.28], clouds: 3, note: 'Buransh trees flower red across the hills, mostly from February to April.' },
  monsoon: { name: 'Monsoon', month: 8, tint: ['#4f9a58', 0.36], clouds: 9, weather: 'rain', note: 'Rain from about June to September. The hills turn deep green.' },
  autumn: { name: 'Autumn', month: 10, tint: ['#d9a94e', 0.34], clouds: 3, note: 'The rain has gone and the air is clear, so the high peaks stand out.' },
  winter: { name: 'Winter', month: 1, tint: ['#c9c3a0', 0.42], clouds: 5, weather: 'snow', note: 'Snow comes far down the hills and the high temples close.' },
};
const DHAM = 'One of the four Char Dham temples. Open from about late April to early November; snow closes it in winter.';
const KERALA_SEASONS = {
  summer: { name: 'Summer', icon: 'sun', month: 4, tint: ['#d8d27a', 0.2], patch: ['#d9cf5e', 0.85, '#8fbe58'], clouds: 2, note: 'Hot and bright. Konna trees turn yellow in time for Vishu, the new year in April.' },
  monsoon: { name: 'Monsoon', month: 7, tint: ['#2f8a4e', 0.34], patch: ['#7fce52', 0.9, '#54ad4c'], clouds: 9, weather: 'rain', note: 'The south-west monsoon usually reaches India here first, around 1 June.' },
  onam: { name: 'Onam', see: 'at Onam', icon: 'bloom', month: 9, tint: ['#5aae58', 0.2], patch: ['#cbdc55', 0.9, '#86c653'], clouds: 4, note: 'Harvest festival in August or September, with flower carpets and snake boat races.' },
  winter: { name: 'Cool', see: 'in the cool season', icon: 'mist', month: 1, tint: ['#8fb87a', 0.2], patch: ['#b9d65a', 0.9, '#86bd55'], clouds: 3, note: 'December to February is mild and dry, with misty mornings in the tea hills.' },
};
const TELANGANA_SEASONS = {
  summer: { name: 'Summer', icon: 'sun', month: 5, tint: ['#eec27f', 0.3], patch: ['#efd592', 0.7, '#c98f62'], clouds: 1, note: 'April and May are very hot. The plateau turns dry and golden.' },
  monsoon: { name: 'Monsoon', month: 8, tint: ['#7fbe5e', 0.62], patch: ['#7cc452', 0.95, '#4a9f4a'], clouds: 9, weather: 'rain', note: 'Rain from about June to September fills the lakes and turns the fields green.' },
  autumn: { name: 'Autumn', icon: 'bloom', month: 10, tint: ['#cfe08c', 0.5], patch: ['#f0c93f', 0.95, '#93b84e'], clouds: 3, note: 'Bathukamma falls in September or October. Women stack tangedu and other flowers into tall towers.' },
  winter: { name: 'Cool', icon: 'mist', month: 12, tint: ['#d8c97e', 0.3], patch: ['#a8c25c', 0.9, '#e0c56e'], clouds: 2, note: 'November to February is mild and dry, the easiest time to visit.' },
};
export const MODELS = {
  uttarakhand: {
    state: 'Uttarakhand',
    start: { season: 'autumn', time: 570 },
    trees: [
      {
        g: 'pine',
        pick: (e, r) => e > 900 + r * 900,
        col: { spring: ['#3f7350', '#4a7f58', '#3a6b4b'], monsoon: ['#2f6b46', '#37754c', '#2b6242'], autumn: ['#3f7350', '#4a7f58', '#3a6b4b'], winter: ['#4c7059', '#547861', '#456853'] },
        bloom: { season: 'spring', from: 1400, share: 0.34, col: ['#d8433f', '#c93a3f', '#e25a4e'] },
      },
      {
        g: 'leaf',
        pick: () => true,
        col: { spring: ['#8fb95a', '#a3c768', '#7fae55'], monsoon: ['#4c9a4e', '#5aa656', '#3f8c49'], autumn: ['#d79a3c', '#c9823a', '#a9ab4c', '#8fa04a'], winter: ['#a29a72', '#8f9568', '#b0a47e'] },
      },
    ],
    dens: (e, patch) => (e < 330 ? 0.1 : e < 3000 ? 0.18 + 0.82 * patch : e < 3700 ? 0.4 * (1 - (e - 3000) / 700) : 0),
    blooms: [{ at: [79.605, 30.728], r: 2, n: 170, season: 'monsoon', col: ['#e8518d', '#f3b53b', '#8f5fd0', '#ffffff', '#ef6b4f', '#5b8fe0'] }],
    credit: 'Rivers and ice: Natural Earth, with three upper rivers drawn through the towns on their banks.',
    data: 'data/uttarakhand.json',
    intro: 'From the plains at about 200 m to Nanda Devi at 7,816 m, built from sheets of paper.',
    places: [
      { k: 'dehradun', n: 'Dehradun', lo: 78.032, la: 30.317, kind: 'town', t: 'The largest city and winter capital, in a valley between the Shivalik hills and the Himalaya.' },
      { k: 'haridwar', n: 'Haridwar', lo: 78.164, la: 29.946, kind: 'town', t: 'The Ganga leaves the hills for the plains here. Most Char Dham journeys start from this town.' },
      { k: 'rishikesh', n: 'Rishikesh', lo: 78.268, la: 30.087, kind: 'town', t: 'A town on the Ganga known for yoga and river rafting.' },
      { k: 'devprayag', n: 'Devprayag', lo: 78.598, la: 30.146, kind: 'meet', t: 'The Alaknanda and the Bhagirathi meet here. From this point the river is called the Ganga.' },
      { k: 'tehri', n: 'Tehri Dam', lo: 78.48, la: 30.378, kind: 'dam', h: '260.5 m tall', t: 'The tallest dam in India, on the Bhagirathi river.' },
      { k: 'yamunotri', n: 'Yamunotri', lo: 78.46, la: 31.014, kind: 'temple', art: 'shrine', h: '3,293 m', t: DHAM },
      { k: 'gangotri', n: 'Gangotri', lo: 78.94, la: 30.995, kind: 'temple', art: 'shrine', h: 'About 3,100 m', t: DHAM },
      { k: 'kedarnath', n: 'Kedarnath', lo: 79.067, la: 30.735, kind: 'temple', art: 'shrine', h: '3,583 m', t: DHAM },
      { k: 'badrinath', n: 'Badrinath', lo: 79.494, la: 30.743, kind: 'temple', art: 'shrine', h: '3,133 m', t: DHAM },
      { k: 'flowers', n: 'Valley of Flowers', lo: 79.605, la: 30.728, kind: 'flowers', best: 'monsoon', t: 'A high meadow that fills with wild flowers in the monsoon. It is a UNESCO World Heritage Site.' },
      { k: 'nandadevi', n: 'Nanda Devi', lo: 79.971, la: 30.376, kind: 'peak', h: '7,816 m', t: 'The highest mountain in Uttarakhand, and the second highest in India after Kangchenjunga.' },
      { k: 'nainital', n: 'Nainital', lo: 79.464, la: 29.38, kind: 'town', h: '2,084 m', t: 'A hill town built around a lake.' },
      { k: 'corbett', n: 'Corbett', lo: 78.775, la: 29.53, kind: 'park', t: 'India’s first national park, set up in 1936. It is known for its tigers.' },
    ],
    // name, lon, lat, how many paper houses
    towns: [
      ['Dehradun', 78.032, 30.317, 58], ['Haridwar', 78.15, 29.94, 34], ['Haldwani', 79.513, 29.218, 32], ['Roorkee', 77.888, 29.854, 24],
      ['Rudrapur', 79.4, 28.975, 24], ['Kashipur', 78.96, 29.21, 20], ['Rishikesh', 78.28, 30.1, 20], ['Pithoragarh', 80.218, 29.583, 12],
      ['Nainital', 79.45, 29.39, 12], ['Mussoorie', 78.064, 30.46, 12], ['Almora', 79.659, 29.597, 12], ['Pauri', 78.78, 30.15, 9],
      ['Srinagar', 78.79, 30.23, 9], ['Uttarkashi', 78.44, 30.73, 8], ['New Tehri', 78.43, 30.38, 8], ['Joshimath', 79.565, 30.555, 7],
      ['Gopeshwar', 79.32, 30.41, 7], ['Bageshwar', 79.77, 29.84, 7], ['Champawat', 80.09, 29.33, 7], ['Kotdwar', 78.52, 29.75, 14], ['Khatima', 79.97, 28.92, 12],
    ],
    // published summits, so the 9 km averages do not flatten them
    peaks: [
      [79.971, 30.376, 7816], [79.592, 30.92, 7756], [79.283, 30.75, 7138], [79.777, 30.313, 7120], [79.866, 30.515, 7066],
      [79.069, 30.795, 6940], [80.428, 30.212, 6904], [80.069, 30.281, 6861], [78.55, 31.0, 6316],
    ],
    waters: [[1.5, [[78.47, 30.39], [78.42, 30.45], [78.38, 30.5]]]], // the water behind Tehri Dam
  },
  kerala: {
    state: 'Kerala',
    start: { season: 'onam', time: 960 },
    intro: 'From the Arabian Sea to Anamudi at 2,695 m, the highest mountain in south India, built from sheets of paper.',
    sea: true,
    rise: 13,
    sheets: 20,
    power: 0.6,
    carve: 60,
    slope: 0.3,
    side: 0.36,
    art: 1.75,
    grow: 1.3,
    homes: 1900,
    roofs: ['#c96a4a', '#b9573f', '#d47c52', '#a94f38', '#c2603f'],
    // seen from the sea, with the Western Ghats behind; on a tall phone, from the south
    view: { wide: [-70, 40, 0.86, -7, 0], tall: [20, 56, 0.88, -4, 2] },
    ground: [[0, '#a9d07c'], [60, '#93c76d'], [300, '#6fb05d'], [900, '#569b57'], [1600, '#6da765'], [2300, '#a5ba80']],
    seasons: KERALA_SEASONS,
    trees: [
      { g: 'palm', pick: (e, r) => (e < 60 ? r < 0.92 : e < 260 ? r < 0.42 : false), col: { summer: ['#7fae48', '#93bb52', '#6f9f44'], monsoon: ['#3f9447', '#4fa04c', '#358540'], onam: ['#58a549', '#6bb152', '#4a9744'], winter: ['#63a04a', '#74ac50', '#558f45'] } },
      {
        g: 'leaf',
        pick: () => true,
        col: { summer: ['#5f9a4a', '#6fa650', '#4f8b46'], monsoon: ['#2c7a45', '#37884a', '#256b3d'], onam: ['#3a8a49', '#4a984e', '#2f7b43'], winter: ['#458a4c', '#559852', '#3b7d46'] },
        bloom: { season: 'summer', from: 0, share: 0.16, col: ['#f6c927', '#ffd84a', '#efb91c'] },
      },
    ],
    dens: (e, patch) => (e < 60 ? 0.62 + 0.3 * patch : e < 300 ? 0.4 + 0.5 * patch : e < 1500 ? 0.34 + 0.66 * patch : e < 2100 ? 0.3 * patch : 0.06),
    // Kuttanad and Palakkad paddy, and the tea around Munnar: lon, lat, radius in km
    fields: [[76.44, 9.36, 17], [76.62, 10.74, 19], [77.06, 10.07, 13, 'tea']],
    blooms: [
      { at: [76.21, 10.52], r: 1.5, n: 70, season: 'onam', ring: true, col: ['#f6b51e', '#ef6b2f', '#e8518d', '#ffffff', '#c93a3f'] },
      { at: [76.36, 9.98], r: 1.3, n: 60, season: 'onam', ring: true, col: ['#f6b51e', '#ef6b2f', '#ffffff', '#8f5fd0'] },
      { at: [76.96, 8.56], r: 1.3, n: 60, season: 'onam', ring: true, col: ['#ffd84a', '#e8518d', '#ffffff', '#ef6b2f'] },
    ],
    houseboats: [[76.4, 9.62, 0.4], [76.385, 9.74, 1.9], [76.37, 9.86, 1.2]],
    snakeboats: { season: 'onam', at: [[76.405, 9.55, 1.75], [76.39, 9.68, 1.65]] },
    sailboats: 7,
    elephants: [[77.17, 9.56], [76.4, 11.68], [76.98, 9.72]],
    credit: 'Rivers and backwaters are simplified lines, drawn through the places they pass.',
    rivers: [
      { n: 'Periyar', w: 1, p: [[77.26, 9.28], [77.17, 9.47], [77.03, 9.7], [76.97, 9.85], [76.8, 10.05], [76.62, 10.12], [76.5, 10.19], [76.36, 10.12], [76.22, 10.16], [76.16, 10.19]] },
      { n: 'Bharathappuzha', w: 1, p: [[76.85, 10.68], [76.65, 10.74], [76.45, 10.77], [76.27, 10.76], [76.1, 10.83], [75.98, 10.8], [75.9, 10.78]] },
      { n: 'Pamba', w: 0.85, p: [[77.1, 9.4], [76.95, 9.4], [76.77, 9.38], [76.62, 9.32], [76.48, 9.36], [76.42, 9.44]] },
      { n: 'Chaliyar', w: 0.8, p: [[76.35, 11.45], [76.23, 11.28], [76.05, 11.23], [75.9, 11.2], [75.81, 11.16]] },
      { n: 'Valapattanam', w: 0.75, p: [[75.8, 12.02], [75.6, 11.98], [75.42, 11.95], [75.3, 11.94]] },
      { n: 'Backwaters', w: 0.7, p: [[76.36, 9.5], [76.4, 9.36], [76.47, 9.2], [76.52, 9.08], [76.58, 8.97]] },
    ],
    // Vembanad, Ashtamudi and the Idukki reservoir: width, then points
    waters: [
      [2.5, [[76.37, 9.88], [76.38, 9.75], [76.4, 9.62], [76.41, 9.53]]],
      [1.9, [[76.58, 8.97], [76.62, 8.94]]],
      [1.1, [[76.97, 9.84], [77.0, 9.78], [76.98, 9.72]]],
    ],
    towns: [
      ['Thiruvananthapuram', 76.95, 8.51, 40], ['Kochi', 76.33, 10.0, 40], ['Kozhikode', 75.81, 11.26, 32], ['Thrissur', 76.23, 10.5, 22], ['Kollam', 76.63, 8.88, 18], ['Kannur', 75.39, 11.87, 18],
      ['Palakkad', 76.66, 10.79, 16], ['Kottayam', 76.54, 9.59, 14], ['Malappuram', 76.07, 11.05, 14], ['Alappuzha', 76.34, 9.47, 10], ['Kasaragod', 75.01, 12.5, 10], ['Kalpetta', 76.1, 11.62, 8], ['Munnar', 77.05, 10.1, 6],
      ['Thodupuzha', 76.72, 9.9, 7], ['Pathanamthitta', 76.8, 9.24, 7], ['Punalur', 76.94, 9.0, 7],
    ],
    peaks: [[77.061, 10.17, 2695], [77.208, 10.1, 2640], [77.246, 8.616, 1868], [76.087, 11.512, 2100], [75.92, 11.69, 2073], [76.53, 11.37, 2554]],
    places: [
      { k: 'anamudi', n: 'Anamudi', lo: 77.061, la: 10.17, kind: 'peak', h: '2,695 m', t: 'The highest mountain in south India. Nothing in the country south of the Himalaya is taller.' },
      { k: 'munnar', n: 'Munnar', lo: 77.05, la: 10.06, kind: 'hills', h: 'About 1,600 m', best: 'winter', t: 'A cool hill town wrapped in tea gardens.' },
      { k: 'backwaters', n: 'Alappuzha backwaters', lo: 76.39, la: 9.6, kind: 'water', best: 'onam', t: 'Houseboats drift on Vembanad, India’s longest lake. Snake boats race here, usually in August.' },
      { k: 'kochi', n: 'Fort Kochi', lo: 76.27, la: 9.99, kind: 'town', art: 'nets', t: 'An old trading port. Its big Chinese fishing nets still dip into the harbour.' },
      { k: 'periyar', n: 'Periyar', lo: 77.17, la: 9.5, kind: 'park', t: 'A tiger reserve around a lake, known for its wild elephants.' },
      { k: 'idukki', n: 'Idukki Dam', lo: 76.97, la: 9.86, kind: 'dam', art: 'archdam', h: '168.9 m tall', t: 'A curved dam set between two hills in the Periyar valley.' },
      { k: 'falls', n: 'Athirappilly Falls', lo: 76.57, la: 10.29, kind: 'falls', h: 'About 24 m', best: 'monsoon', t: 'The largest waterfall in Kerala, strongest during the monsoon.' },
      { k: 'padmanabha', n: 'Padmanabhaswamy Temple', lo: 76.95, la: 8.48, off: [-1.2, -1.6], kind: 'temple', art: 'gopuram', t: 'A great temple with a tall carved tower, in the old part of Thiruvananthapuram.' },
      { k: 'kovalam', n: 'Kovalam', lo: 77.0, la: 8.39, kind: 'beach', off: [1.6, 2.2], art: 'lighthouse', t: 'Curved beaches below a red and white lighthouse.' },
      { k: 'wayanad', n: 'Wayanad', lo: 76.2, la: 11.62, kind: 'hills', t: 'A high plateau of forests and spice farms, with the ancient rock carvings of Edakkal.' },
      { k: 'kozhikode', n: 'Kozhikode', lo: 75.79, la: 11.25, kind: 'town', t: 'A spice port for centuries. Vasco da Gama reached the coast near here in 1498.' },
      { k: 'bekal', n: 'Bekal Fort', lo: 75.05, la: 12.4, kind: 'fort', art: 'fort', t: 'The largest fort in Kerala, built beside the sea in the 17th century.' },
    ],
  },
  telangana: {
    state: 'Telangana',
    data: 'data/telangana.json',
    start: { season: 'autumn', time: 570 },
    intro: 'The Deccan plateau between the Godavari and the Krishna, up to Doli Gutta at 965 m, built from sheets of paper.',
    rise: 7.5,
    sheets: 15,
    power: 0.85,
    carve: 120,
    slope: 0.16,
    side: 0.5,
    art: 1.95,
    grow: 1.25,
    view: { wide: [-16, 44, 1.24, 0, 9], tall: [-16, 52, 1.1, 0, 0] },
    ground: [[60, '#cfd290'], [180, '#dccf8e'], [300, '#e6c583'], [430, '#e2b273'], [560, '#d49a66'], [700, '#b9835c'], [950, '#8f7a5a']],
    seasons: TELANGANA_SEASONS,
    trees: [
      { g: 'toddy', pick: (e, r, c) => r < (c.la > 18.7 || c.lo > 80.2 ? 0.08 : 0.42), col: { summer: ['#8d9a4c', '#9aa556', '#7f8c46'], monsoon: ['#4f8f42', '#5d9c49', '#437f3b'], autumn: ['#6f9a45', '#7fa64d', '#628b40'], winter: ['#7c944a', '#8a9f52', '#6f8644'] } },
      {
        g: 'leaf',
        pick: () => true,
        col: { summer: ['#a8975a', '#b7a466', '#958a52'], monsoon: ['#3f8a45', '#4c984c', '#357a3e'], autumn: ['#7f9a46', '#94a54c', '#6b8a42'], winter: ['#8c9150', '#a0a05a', '#7b8449'] },
        bloom: { season: 'summer', from: 0, share: 0.14, col: ['#ef6b2f', '#f07f3a', '#e2562a'] },
      },
    ],
    dens: (e, patch, c) => (c.la > 18.75 || c.lo > 80.15 || (c.la < 16.6 && c.lo > 78.5) ? 0.28 + 0.72 * patch : 0.1 + 0.3 * patch),
    fields: [[78.15, 18.75, 38], [79.1, 18.4, 34], [79.45, 17.0, 34], [80.1, 17.25, 28], [79.6, 18.0, 26], [77.9, 16.5, 24]],
    rocks: [[78.5, 17.5, 46], [79.1, 18.3, 34], [78.9, 17.4, 30], [77.95, 16.9, 26]],
    blooms: [
      { at: [78.62, 17.52], r: 2.6, n: 90, season: 'autumn', col: ['#ffcf1f', '#ffd94a', '#f6b51e', '#e8518d'] },
      { at: [79.72, 18.12], r: 2.4, n: 80, season: 'autumn', col: ['#ffcf1f', '#ffd94a', '#e8518d', '#ffffff'] },
      { at: [78.95, 18.62], r: 2, n: 60, season: 'autumn', col: ['#ffcf1f', '#f6b51e', '#ffd94a'] },
    ],
    towers: { season: 'autumn', at: [[79.5, 17.86], [78.72, 17.7], [79.0, 18.33], [78.2, 18.55]] }, // Bathukamma flower towers
    credit: 'Rivers and the Nagarjuna Sagar reservoir: Natural Earth. The Manjira and the Musi are drawn through the towns on their banks, and smaller lakes are placed by hand.',
    waters: [
      [2.2, [[78.2, 18.93], [78.33, 18.96]]],
      [1.6, [[77.94, 18.16], [77.99, 18.12]]],
      [1.6, [[77.88, 17.74], [77.96, 17.76]]],
      [1.5, [[78.42, 16.08], [78.62, 16.06]]],
      [1.1, [[79.94, 18.24], [79.96, 18.24]]],
    ],
    towns: [
      ['Hyderabad', 78.47, 17.42, 74], ['Warangal', 79.56, 17.98, 26], ['Karimnagar', 79.13, 18.44, 18], ['Nizamabad', 78.1, 18.67, 18], ['Khammam', 80.15, 17.25, 18], ['Ramagundam', 79.45, 18.76, 13], ['Mahabubnagar', 77.99, 16.74, 14],
      ['Nalgonda', 79.27, 17.05, 12], ['Adilabad', 78.53, 19.67, 10], ['Suryapet', 79.62, 17.14, 9], ['Siddipet', 78.85, 18.1, 9], ['Mancherial', 79.44, 18.88, 7], ['Kothagudem', 80.62, 17.55, 9], ['Gadwal', 77.8, 16.23, 6], ['Medak', 78.26, 18.05, 6], ['Bhadrachalam', 80.88, 17.67, 6], ['Vikarabad', 77.9, 17.33, 6],
    ],
    peaks: [[80.75, 18.34, 965]],
    places: [
      // off: moved a little on the model, so that landmarks close together can both be seen
      { k: 'charminar', n: 'Charminar', lo: 78.475, la: 17.362, off: [1.6, 0.9], kind: 'monument', art: 'charminar', h: 'Built in 1591', t: 'Four tall minarets in the heart of old Hyderabad, the capital and largest city.' },
      { k: 'golconda', n: 'Golconda Fort', lo: 78.401, la: 17.383, off: [-2.6, 0.2], kind: 'fort', art: 'fort', t: 'A hill fort of the Qutb Shahi kings, once famous for its diamond trade.' },
      { k: 'warangal', n: 'Warangal Fort', lo: 79.61, la: 17.956, off: [0.6, 1.4], kind: 'fort', art: 'arch', t: 'Four carved stone gateways still stand from the Kakatiya capital. One appears in the state emblem.' },
      { k: 'ramappa', n: 'Ramappa Temple', lo: 79.943, la: 18.259, kind: 'temple', art: 'kakatiya', h: 'Dated 1213', t: 'Telangana’s first UNESCO World Heritage Site, listed in 2021. It is known by the name of its sculptor.' },
      { k: 'bhadrachalam', n: 'Bhadrachalam', lo: 80.88, la: 17.67, kind: 'temple', art: 'gopuram', t: 'A temple to Lord Rama on the bank of the Godavari.' },
      { k: 'sagar', n: 'Nagarjuna Sagar', lo: 79.31, la: 16.575, kind: 'dam', art: 'dam', best: 'monsoon', t: 'A great dam across the Krishna, on the border with Andhra Pradesh.' },
      { k: 'medak', n: 'Medak Cathedral', lo: 78.26, la: 18.05, kind: 'church', art: 'church', t: 'The largest church in Telangana.' },
      { k: 'kuntala', n: 'Kuntala Falls', lo: 78.47, la: 19.17, kind: 'falls', h: 'About 45 m', best: 'monsoon', t: 'The highest waterfall in the state, in the forests of Adilabad.' },
      { k: 'amrabad', n: 'Amrabad', lo: 78.85, la: 16.35, kind: 'park', t: 'A tiger reserve in the forested hills above the Krishna.' },
      { k: 'doligutta', n: 'Doli Gutta', lo: 80.75, la: 18.34, kind: 'peak', h: '965 m', t: 'The highest point in Telangana, near the border with Chhattisgarh.' },
      { k: 'nizamabad', n: 'Nizamabad', lo: 78.1, la: 18.67, kind: 'town', t: 'A farming city near the Godavari, known for turmeric and rice.' },
    ],
  },
};
Object.assign(MODELS, MORE);
