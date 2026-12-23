// Everything that is "content" lives here. Swap this file and the dataset to reuse the engine.
export const CONFIG = {
  title: 'Classic India',
  dataUrl: 'data/india.json',
  center: { lon: 82.5, lat: 21.5, kxLat: 22 }, // projection centre and the latitude used to squash longitude

  seaNames: [
    '',
    'Arabian Sea',
    'Bay of Bengal',
    'Andaman Sea',
    'Gulf of Mannar & Palk Strait',
    'Indian Ocean (south)',
    'No outlet (stays inland)',
    'Leaves this map (Pakistan, Tibet, Myanmar)',
  ],
  // postcards: composed views. lon/lat = where the camera looks, r = distance, phi = tilt from overhead, th = turn (0 = looking north)

  labels: [
    ['New Delhi', 77.21, 28.61, 1],
    ['Mumbai', 72.88, 19.08, 1],
    ['Kolkata', 88.36, 22.57, 1],
    ['Chennai', 80.27, 13.08, 1],
    ['Bengaluru', 77.59, 12.97, 1],
    ['Hyderabad', 78.47, 17.39, 2],
    ['Guwahati', 91.74, 26.14, 2],
    ['Leh', 77.58, 34.15, 2],
    ['Jaipur', 75.79, 26.91, 3],
    ['Ahmedabad', 72.57, 23.02, 3],
    ['Lucknow', 80.95, 26.85, 3],
    ['Bhopal', 77.41, 23.26, 3],
    ['Thiruvananthapuram', 76.94, 8.52, 3],
    ['Shillong', 91.89, 25.58, 3],
    ['Thar Desert', 71.4, 26.9, 2, 1],
    ['Deccan Plateau', 77.3, 16.4, 2, 1],
    ['Western Ghats', 75.2, 13.6, 2, 1],
    ['Ganga plain', 82.2, 26.2, 2, 1],
    ['Bay of Bengal', 87.5, 16.5, 1, 2],
    ['Arabian Sea', 67.8, 16.5, 1, 2],
    ['Lakshadweep', 72.6, 11.2, 2, 2],
    ['Andaman & Nicobar Islands', 92.9, 10.2, 2, 2],
  ],

  // Published town elevations (Wikipedia infoboxes, checked 14 Dec 2026). The map grid is an average over ~9 km, so the game uses these.
  // Shillong and Guwahati are left out: their published heights are ranges.
  quizCities: [
    ['Shimla', 77.17, 31.1, 2376],
    ['Darjeeling', 88.26, 27.04, 2045],
    ['Ooty', 76.7, 11.41, 2240],
    ['Munnar', 77.06, 10.09, 1532],
    ['Leh', 77.58, 34.15, 3500],
    ['Srinagar', 74.8, 34.08, 1585],
    ['Gangtok', 88.61, 27.33, 1650],
    ['Bengaluru', 77.59, 12.97, 920],
    ['Hyderabad', 78.47, 17.39, 536],
    ['Pune', 73.86, 18.52, 571],
    ['Bhopal', 77.41, 23.26, 519],
    ['Jaipur', 75.79, 26.91, 431],
    ['New Delhi', 77.21, 28.61, 230],
    ['Lucknow', 80.95, 26.85, 123],
    ['Patna', 85.14, 25.59, 53],
    ['Kolkata', 88.36, 22.57, 9],
    ['Chennai', 80.27, 13.08, 7],
    ['Mumbai', 72.88, 19.08, 14],
    ['Ahmedabad', 72.57, 23.02, 70],
    ['Nagpur', 79.09, 21.15, 310],
    ['Ranchi', 85.31, 23.34, 651],
    ['Dehradun', 78.03, 30.32, 450],
    ['Mount Abu', 72.71, 24.59, 1220],
    ['Kodaikanal', 77.49, 10.24, 2133],
    ['Bhubaneswar', 85.82, 20.3, 45],
    ['Jodhpur', 73.02, 26.24, 241],
    ['Thiruvananthapuram', 76.94, 8.52, 39],
    ['Indore', 75.86, 22.72, 550],
  ],

  // True summit heights, so the 9 km averages never stand in for a peak
  peaks: [
    ['Kangchenjunga', 88.1467, 27.7025, 8586],
    ['Nanda Devi', 79.9708, 30.3758, 7816],
    ['Anamudi', 77.0607, 10.1692, 2695],
    ['Doddabetta', 76.7367, 11.4024, 2637],
    ['Guru Shikhar', 72.7763, 24.6499, 1722],
    ['Dhupgarh', 78.3731, 22.4494, 1352],
  ],

  // Official share of India's area by basin (FAO river units as listed on Wikipedia's "List of major rivers of India"; Indus from the CWC–ISRO River Basin Atlas)
};
