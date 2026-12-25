/* What each satellite is: category, operator and which 3D model stands for it.
   classify(row) works from the catalog name, CelesTrak group, owner code and orbit. */
const CATS = {
  starlink: { label: 'Starlink', color: '#7fc4ff' },
  broadband: { label: 'Other internet networks', color: '#2fd6b5' },
  comms: { label: 'TV, phone and relay', color: '#ff9447' },
  nav: { label: 'Navigation', color: '#ffd84a' },
  earth: { label: 'Earth imaging and weather', color: '#7be05c' },
  science: { label: 'Science', color: '#c99bff' },
  crew: { label: 'Space stations and visitors', color: '#ffffff' },
  military: { label: 'Military', color: '#ff5563' },
  other: { label: 'Small, test and unidentified', color: '#9aa6b2' }
};

const OWNERS = { US: 'United States', PRC: 'China', UK: 'United Kingdom', CIS: 'Russia', JPN: 'Japan', TBD: 'Not yet identified', IT: 'Italy', IND: 'India', SKOR: 'South Korea', GER: 'Germany', FR: 'France', ESA: 'European Space Agency', SPN: 'Spain', CA: 'Canada', TURK: 'Türkiye', SES: 'SES', ITSO: 'Intelsat', O3B: 'SES (O3b)', FIN: 'Finland', AUS: 'Australia', ARGN: 'Argentina', ROC: 'Taiwan', EUTE: 'Eutelsat', GLOB: 'Globalstar', GREC: 'Greece', UAE: 'United Arab Emirates', NOR: 'Norway', ISRA: 'Israel', SAUD: 'Saudi Arabia', POL: 'Poland', BRAZ: 'Brazil', IM: 'Inmarsat', ORB: 'Orbcomm', SING: 'Singapore', POR: 'Portugal', IRAN: 'Iran', LUXE: 'Luxembourg', EGYP: 'Egypt', BEL: 'Belgium', AB: 'Arabsat', INDO: 'Indonesia', NETH: 'Netherlands', EUME: 'EUMETSAT', SWTZ: 'Switzerland', MALA: 'Malaysia', PAKI: 'Pakistan', RWA: 'Rwanda', AC: 'AsiaSat', THAI: 'Thailand', ALG: 'Algeria', ISS: 'International Space Station partners', DEN: 'Denmark', SWED: 'Sweden', CZCH: 'Czechia', MEX: 'Mexico', VTNM: 'Vietnam', KAZ: 'Kazakhstan', NIG: 'Nigeria', SAFR: 'South Africa', ABS: 'ABS', NZ: 'New Zealand', NATO: 'NATO', UKR: 'Ukraine', LTU: 'Lithuania', HUN: 'Hungary', BUL: 'Bulgaria', AZER: 'Azerbaijan', QAT: 'Qatar', PERU: 'Peru', CHLE: 'Chile', COL: 'Colombia', RASC: 'RascomStar', FRIT: 'France and Italy', SGJP: 'Singapore and Japan', STCT: 'Singapore and Taiwan', CHBZ: 'China and Brazil', USBZ: 'United States and Brazil', TMMC: 'Turkmenistan and Monaco', MA: 'Morocco', EST: 'Estonia', SVN: 'Slovenia', KWT: 'Kuwait', BGD: 'Bangladesh', LAOS: 'Laos', BOL: 'Bolivia', BELA: 'Belarus', ANG: 'Angola', VENZ: 'Venezuela', RP: 'Philippines', ASRA: 'Austria' };

/* [name pattern, category, model, operator, plain description] — first match wins */
const FLEET = [
  [/^ISS \(/, 'crew', 'iss', 'NASA, Roscosmos, ESA, JAXA, CSA', 'The International Space Station, crewed since November 2000.'],
  [/^CSS \(/, 'crew', 'tiangong', 'China Manned Space Agency', 'Tiangong, China’s crewed space station.'],
  [/^CREW DRAGON|^DRAGON/, 'crew', 'dragon', 'SpaceX', 'Dragon capsule that carries crew or cargo to the space station.'],
  [/^SOYUZ-?MS/, 'crew', 'soyuz', 'Roscosmos', 'Russian crew ship for the International Space Station.'],
  [/^PROGRESS/, 'crew', 'soyuz', 'Roscosmos', 'Russian cargo ship, built on the Soyuz design.'],
  [/^SHENZHOU/, 'crew', 'shenzhou', 'China Manned Space Agency', 'Crew ship for the Tiangong space station.'],
  [/^TIANZHOU/, 'crew', 'tianzhou', 'China Manned Space Agency', 'Cargo ship for the Tiangong space station.'],
  [/^CYGNUS|^HTV/, 'crew', 'cygnus', null, 'Cargo ship for the International Space Station.'],
  [/^STARLINK-40\d{3}$/, 'starlink', 'st3', 'SpaceX', 'Starlink V3 internet satellite, launched on Starship from September 2026.'],
  [/^STARLINK-\d+ \[DTC\]/, 'starlink', 'stdtc', 'SpaceX', 'Starlink V2 Mini that also connects directly to ordinary phones.'],
  [/^STARLINK-3\d{4}$/, 'starlink', 'st2', 'SpaceX', 'Starlink V2 Mini internet satellite.'],
  [/^STARLINK-[3-9]\d{3}$|^STARLINK-2[1-9]\d\d$/, 'starlink', 'st1', 'SpaceX', 'Starlink V1.5 internet satellite with laser links.'],
  [/^STARLINK/, 'starlink', 'st1', 'SpaceX', 'First-generation Starlink internet satellite.'],
  [/^ONEWEB/, 'broadband', 'oneweb', 'Eutelsat OneWeb', 'Internet satellite in the OneWeb network.'],
  [/^KUIPER/, 'broadband', 'kuiper', 'Amazon Leo', 'Internet satellite in Amazon’s network, formerly Project Kuiper.'],
  [/^QIANFAN/, 'broadband', 'qianfan', 'Shanghai Spacecom (China)', 'Internet satellite in China’s Qianfan (Thousand Sails) network.'],
  [/^HULIANWANG/, 'broadband', 'guowang', 'China SatNet', 'Internet satellite in China’s Guowang network.'],
  [/^RASSVET/, 'broadband', 'flatgen', 'Bureau 1440 (Russia)', 'Internet satellite in Russia’s Rassvet network.'],
  [/^(SPACEMOBILE|BLUEWALKER)/, 'broadband', 'bluebird', 'AST SpaceMobile', 'Connects directly to ordinary phones with a very large flat antenna.'],
  [/^O3B MPOWER/, 'broadband', 'mpower', 'SES', 'Internet satellite in medium orbit, about 8,000 km up.'],
  [/^O3B/, 'broadband', 'smallbox', 'SES', 'Internet satellite in medium orbit, about 8,000 km up.'],
  [/^NAVSTAR/, 'nav', 'gps', 'US Space Force', 'GPS navigation satellite.'],
  [/^GSAT0\d+ \(GALILEO/, 'nav', 'galileo', 'European Union', 'Galileo navigation satellite.'],
  [/GLONASS/, 'nav', 'glonass', 'Russia', 'GLONASS navigation satellite.'],
  [/^BEIDOU/, 'nav', 'navbox', 'China', 'BeiDou navigation satellite.'],
  [/^(QZS|IRNSS|NVS-)/, 'nav', 'navbox', null, 'Regional navigation satellite.'],
  [/^(CENTISPACE|GEESAT|PULSAR|XONA)/, 'nav', 'smallwing', null, 'Low-orbit satellite for positioning and connected vehicles.'],
  [/^HST$/, 'science', 'hubble', 'NASA and ESA', 'The Hubble Space Telescope, launched in 1990.'],
  [/^CXO/, 'science', 'chandra', 'NASA', 'The Chandra X-ray Observatory.'],
  [/^FGRST/, 'science', 'fermi', 'NASA', 'The Fermi Gamma-ray Space Telescope.'],
  [/^THEMIS/, 'science', 'themis', 'NASA', 'Studies space weather and the aurora.'],
  [/^ICESAT-2/, 'science', 'icesat2', 'NASA', 'Measures ice sheets, sea ice and forests with a laser.'],
  [/^(LAGEOS|LARES|STARLETTE|STELLA|AJISAI|ETALON|LARETS|WESTPAC|CALSPHERE|RIGIDSPHERE|BLITS)/, 'science', 'sphere', null, 'Passive sphere used for laser ranging or radar calibration.'],
  [/^TDRS /, 'comms', 'tdrs', 'NASA', 'Relays data between the ground and spacecraft such as the space station.'],
  [/^(GOES 1[6-9]|EWS-G)/, 'earth', 'goes', 'NOAA', 'Weather satellite watching one side of Earth all the time.'],
  [/^LANDSAT/, 'earth', 'landsat', 'NASA and USGS', 'Photographs all of Earth’s land every 16 days.'],
  [/^AQUA$/, 'earth', 'aqua', 'NASA', 'Observes Earth’s water cycle.'],
  [/^AURA$/, 'earth', 'aura', 'NASA', 'Observes the ozone layer and air quality.'],
  [/^NOAA 2\d/, 'earth', 'npp', 'NOAA', 'Weather satellite in polar orbit.'],
  [/^GPM-CORE/, 'earth', 'gpm', 'NASA and JAXA', 'Measures rain and snow with radar.'],
  [/^CYG[FN]/, 'earth', 'cygnss', 'NASA', 'Measures wind speed inside hurricanes using GPS reflections.'],
  [/^SENTINEL-6/, 'earth', 's6', 'EU, ESA, NASA, NOAA', 'Measures sea level with a radar altimeter.'],
  [/^SENTINEL-1/, 'earth', 's1', 'European Union and ESA', 'Radar imaging satellite that sees through cloud and at night.'],
  [/^SENTINEL/, 'earth', 'eobig', 'European Union and ESA', 'Copernicus Earth observation satellite.'],
  [/^(FLOCK|DOVE)/, 'earth', 'dove', 'Planet', 'Shoebox-sized camera satellite photographing Earth every day.'],
  [/^(SKYSAT|PELICAN|TANAGER)/, 'earth', 'eosmall', 'Planet', 'High-resolution imaging satellite.'],
  [/^LEMUR/, 'earth', 'lemur', 'Spire', 'Small satellite tracking ships, aircraft and weather.'],
  [/^ICEYE/, 'earth', 'iceye', 'ICEYE and its customers', 'Radar imaging satellite that sees through cloud and at night.'],
  [/^(CAPELLA|UMBRA|QPS|STRIX)/, 'earth', 'sarmesh', null, 'Radar imaging satellite that sees through cloud and at night.'],
  [/^(YAOGAN|CHUTIAN)/, 'military', 'eobig', 'China', 'Officially “remote sensing”; widely assessed to be for military reconnaissance.'],
  [/^(USA \d|NROL|AEHF|SBIRS|WGS|MUOS|MILSTAR|UFO|DMSP|DSCS|GSSAP|NOSS|INTRUDER)/, 'military', 'geo', 'US military', 'US military satellite.'],
  [/^(PRAETORIAN|SDA|CHECKMATE)/, 'military', 'smallbox', 'US Space Development Agency', 'Part of the US military low-orbit network for communications and missile tracking.'],
  [/^COSMOS/, 'military', 'eobig', 'Russia', 'Cosmos is a general name Russia gives mostly to military satellites.'],
  [/^TJS/, 'military', 'geo', 'China', 'Officially “communications test”; purpose is not published.'],
  [/^IRIDIUM/, 'comms', 'iridium', 'Iridium', 'Satellite phone and data service covering the whole globe.'],
  [/^GLOBALSTAR/, 'comms', 'globalstar', 'Globalstar', 'Satellite phone and messaging service.'],
  [/^(ORBCOMM|GONETS|KINEIS|TIANQI|ASTROCAST|SATELIOT|CONNECTA|FOSSASAT|HEAD|APRIZESAT|TIANYI)/, 'comms', 'smallwing', null, 'Relays short messages from devices and sensors.'],
  [/^HAWK/, 'earth', 'smallwing', 'HawkEye 360', 'Locates radio signals on the ground, flying in groups of three.'],
  [/^(JILIN|GAOFEN|SUPERVIEW|NUSAT|GRUS|CARTOSAT|ZIYUAN|ZY-|PIESAT|TIANHUI|LEGION|WORLDVIEW|GLOBAL-|BLACKSKY|IRIDE|SPOT|PLEIADES|PNEO|CO3D|KOMPSAT|ARIRANG|RESURS|KANOPUS|NINGXIA|YUNYAO|TOMORROW|TIANMU|YUNHAI|FENGYUN|METOP|METEOSAT|MTG|METEOR|HAIYANG|HIMAWARI|ELEKTRO|INSAT|GHGSAT|WILDFIRE|FIRESAT|FORMOSAT|NEONSAT|SAOCOM|RCM|RADARSAT|TERRASAR|TANDEM|EOS-|OCEANSAT|OCO|SCD|HOTSAT|TAIJING)/, 'earth', 'eosmall', null, 'Earth observation or weather satellite.'],
  [/^(TRANSPORTER|BANDWAGON|\d{4}-\d{3})/, 'other', 'smallwing', null, 'In orbit and tracked, but not yet matched to a named satellite.'],
  [/ R\/B/, 'other', 'smallbox', null, 'Rocket stage left in orbit.']
];

const GROUPS = { stations: ['crew', 'cube3'], gnss: ['nav', 'navbox'], weather: ['earth', 'eosmall'], science: ['science', 'eosmall'], geodetic: ['science', 'sphere'], tdrss: ['earth', 'eobig'], resource: ['earth', 'eosmall'], military: ['military', 'eobig'], planet: ['earth', 'dove'], spire: ['earth', 'lemur'], cubesat: ['other', 'cube1'], geo: ['comms', 'geo'], radar: ['other', 'smallbox'], sarsat: ['comms', 'smallbox'], 'x-comm': ['comms', 'cube3'], 'other-comm': ['comms', 'smallbox'], engineering: ['other', 'smallbox'], education: ['other', 'cube1'] };
const GROUP_TEXT = { crew: 'Released from or attached to a space station.', nav: 'Carries a navigation or positioning signal.', earth: 'Observes Earth’s surface or weather.', science: 'Science mission.', military: 'Military satellite.', comms: 'Communications satellite.', other: 'Small, experimental or student satellite.' };

/* breakups whose pieces have public positions; the date is when they broke up */
const BREAKUPS = {
  'fengyun-1c-debris': ['2007-01-11', 'Chinese missile test, 2007', 'A piece of Fengyun-1C, an old weather satellite that China destroyed in a missile test.'],
  'cosmos-2251-debris': ['2009-02-10', '2009 satellite crash', 'A piece of Cosmos 2251, a dead Russian satellite that hit Iridium 33.'],
  'iridium-33-debris': ['2009-02-10', '2009 satellite crash', 'A piece of Iridium 33, a working phone satellite that was hit by Cosmos 2251.'],
  'cosmos-1408-debris': ['2021-11-15', 'Russian missile test, 2021', 'A piece of Cosmos 1408, a dead satellite that Russia destroyed in a missile test.']
};
const DEBRIS = { label: 'Debris', color: '#ff5fd2' };
function classify(r) {
  const b = BREAKUPS[r.GROUP]; if (b) return { cat: 'debris', model: 'debris', op: b[1], what: / DEB/.test(r.OBJECT_NAME) ? b[2] : b[2].replace('A piece of', 'The main tracked remains of') };
  const n = r.OBJECT_NAME, mm = +r.MEAN_MOTION, geo = mm > .9 && mm < 1.1;
  const f = FLEET.find(x => x[0].test(n));
  if (f) {
    let m = f[2];
    if ((m === 'geo' || m === 'eosmall' || m === 'eobig') && geo) m = 'geo'; else if (m === 'geo') m = 'eobig';
    return { cat: f[1], model: m, op: f[3] || OWNERS[r.OWNER] || r.OWNER || 'Unknown', what: f[4] };
  }
  const g = GROUPS[r.GROUP] || (geo ? GROUPS.geo : ['other', 'smallwing']);
  return { cat: g[0], model: geo ? 'geo' : g[1] === 'geo' ? 'smallbox' : g[1], op: OWNERS[r.OWNER] || r.OWNER || 'Unknown', what: geo && g[0] === 'comms' ? 'Communications satellite that stays over one spot on the equator.' : r.GROUP ? GROUP_TEXT[g[0]] : 'Small or experimental satellite; the public catalog does not state its purpose.' };
}
