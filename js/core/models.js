// What stands on each paper model: seasons, places, towns and summits. One entry per state; Uttarakhand is the first.
// Heights: published figures (state and national tourism sites, THDC for the dam). kind: temple, town, peak, park, flowers, dam, meet.
export const SEASONS = {
  spring: { name: 'Spring', month: 3, note: 'Buransh trees flower red across the hills, mostly from February to April.' },
  monsoon: { name: 'Monsoon', month: 8, note: 'Rain from about June to September. The hills turn deep green.' },
  autumn: { name: 'Autumn', month: 10, note: 'The rain has gone and the air is clear, so the high peaks stand out.' },
  winter: { name: 'Winter', month: 1, note: 'Snow comes far down the hills and the high temples close.' },
};
const DHAM = 'One of the four Char Dham temples. Open from about late April to early November; snow closes it in winter.';
export const MODELS = {
  uttarakhand: {
    state: 'Uttarakhand',
    data: 'data/uttarakhand.json',
    intro: 'From the plains at about 200 m to Nanda Devi at 7,816 m, built from sheets of paper.',
    places: [
      { k: 'dehradun', n: 'Dehradun', lo: 78.032, la: 30.317, kind: 'town', t: 'The largest city and winter capital, in a valley between the Shivalik hills and the Himalaya.' },
      { k: 'haridwar', n: 'Haridwar', lo: 78.164, la: 29.946, kind: 'town', t: 'The Ganga leaves the hills for the plains here. Most Char Dham journeys start from this town.' },
      { k: 'rishikesh', n: 'Rishikesh', lo: 78.268, la: 30.087, kind: 'town', t: 'A town on the Ganga known for yoga and river rafting.' },
      { k: 'devprayag', n: 'Devprayag', lo: 78.598, la: 30.146, kind: 'meet', t: 'The Alaknanda and the Bhagirathi meet here. From this point the river is called the Ganga.' },
      { k: 'tehri', n: 'Tehri Dam', lo: 78.48, la: 30.378, kind: 'dam', h: '260.5 m tall', t: 'The tallest dam in India, on the Bhagirathi river.' },
      { k: 'yamunotri', n: 'Yamunotri', lo: 78.46, la: 31.014, kind: 'temple', h: '3,293 m', t: DHAM },
      { k: 'gangotri', n: 'Gangotri', lo: 78.94, la: 30.995, kind: 'temple', h: 'About 3,100 m', t: DHAM },
      { k: 'kedarnath', n: 'Kedarnath', lo: 79.067, la: 30.735, kind: 'temple', h: '3,583 m', t: DHAM },
      { k: 'badrinath', n: 'Badrinath', lo: 79.494, la: 30.743, kind: 'temple', h: '3,133 m', t: DHAM },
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
    lake: [[78.47, 30.39], [78.42, 30.45], [78.38, 30.5]], // the water behind Tehri Dam
    meadow: [79.605, 30.728],
  },
};
