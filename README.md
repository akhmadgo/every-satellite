# Every satellite

A 3D globe that shows every working satellite, about 17,000 of them, where it is at any moment and what it looks like up close.

**[Open it in your browser](https://akhmadgo.github.io/every-satellite/)**. Nothing to install. Best in Chrome on a computer.

[![Watch the trailer, 72 seconds, with sound](docs/trailer.jpg)](https://akhmadgo.github.io/every-satellite/docs/trailer.mp4)

[![Earth surrounded by thousands of satellites](docs/earth.jpg)](https://akhmadgo.github.io/every-satellite/)

- **See them all:** each dot is a real satellite in its computed position, over an Earth with the right day and night.
- **Go up close:** click one to fly to it and see its shape, size, mass, operator, height and speed.
- **Move through time:** drag the time bar, pick a date, or speed time up.
- **Learn how it works:** ten short full-screen lessons: why satellites stay up, a launch from lift-off to letting go, the layers of the air, the three heights, tilted paths, how they get there, how they talk to the ground, how they come down and the 2009 crash.
- **See the debris:** switch on 2,684 real pieces from four breakups.
- **Turn the sound on:** the rocket's roar fades as it leaves the air, because space is silent. The soft background tone is made up. It is all generated in the browser, with no audio files.
- **Filter and search:** show only Starlink, navigation, weather, military and so on, or find one by name.

| | |
|---|---|
| ![The International Space Station above Earth](docs/station.jpg) <br> The International Space Station, from NASA's model | ![The Tiangong space station](docs/tiangong.jpg) <br> Tiangong, built to published size |
| ![The Hubble Space Telescope](docs/hubble.jpg) <br> Hubble | ![A Starlink satellite with two solar wings](docs/starlink.jpg) <br> A Starlink V2 Mini |
| ![Only the Starlink satellites](docs/starlinks.jpg) <br> All 11,161 Starlinks | ![Navigation satellites far from Earth](docs/navigation.jpg) <br> GPS and other navigation satellites, much higher up |
| ![A lesson showing the layers of the atmosphere](docs/lesson-air.jpg) <br> Lesson: the layers of the air, to true scale | ![A lesson with a cannonball in a stretched orbit](docs/lesson-orbit.jpg) <br> Lesson: how fast is fast enough to stay up? |
| ![A rocket climbing on its flame above a dark coast at dawn](docs/lesson-launch.jpg) <br> Lesson: lift-off | ![Two satellites breaking into thousands of pieces](docs/lesson-impact.jpg) <br> Lesson: the 2009 crash, slowed down 2,000 times |
| ![A rocket dropping its nose cover above the Earth](docs/lesson-nose.jpg) <br> Lesson: the nose opens above the air | ![A satellite unfolding next to an empty rocket stage](docs/lesson-release.jpg) <br> Lesson: letting go |
| ![Debris from the 2009 crash spread around the Earth](docs/lesson-crash.jpg) <br> Lesson: pieces of the 2009 crash, where they are today | ![Earth with satellites and debris](docs/debris.jpg) <br> The debris switch: pieces from four breakups in pink |

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or newer and a browser with WebGL. There is nothing to build.

```sh
git clone https://github.com/akhmadgo/every-satellite.git
cd every-satellite
npm start
```

Open http://127.0.0.1:8080. Opening `index.html` as a file does not work, because browsers block the data files.

It has been tested in Chrome on a Mac, including at phone size. Safari, Firefox and real phones are untested.

## Keeping the orbits fresh

The orbit data is a snapshot from December 25, 2026. Orbits drift, so positions get worse the further you move from that date, and after about two weeks they are unreliable. The page tells you how old the data is.

- **In the page:** choose **Load newer data** and give it a fresh file from CelesTrak.
- **In the repository:** run `npm run update-data`. Please run it at most once a day. CelesTrak is a free service and [blocks heavy use](https://celestrak.org/usage-policy.php).

## What is real and what is not

| Part | How accurate |
|---|---|
| Positions | Computed with SGP4, the standard method. They match the reference Python library to within 8 m. The orbit data itself is usually good to a few km near its date. |
| Shapes | Every satellite is labelled as one of four kinds: a NASA model, built to published size, an estimate, or a generic stand-in. About 3,500 are stand-ins. |
| Sizes and masses | Mostly from Wikipedia and operators' pages, linked in the page. Some that could not be confirmed say "unverified". |
| Direction a satellite points | Approximate. |
| Ships docked at space stations | Not shown attached. |
| Debris | Real positions, but only for four breakups: about a fifth of the 12,500 pieces tracked. What each piece looks like is imagined. |
| The 2009 crash | The approach uses both satellites' last published orbits. The pieces in the first hours are simulated; the ones shown today are real. |
| Clouds | A fixed picture, not today's weather. |
| Light in Earth's shadow | Brighter than in real life, so you can see the satellite. |

The lessons' figures come from [NASA on the layers of the air](https://science.nasa.gov/earth/earth-atmosphere/earths-atmosphere-a-multi-layered-cake/), [NASA on how long debris stays up](https://www.nasa.gov/odpo/faqs/) and [UT Austin's study of the Starlink signal](https://arxiv.org/abs/2210.11578). Orbits in the lessons are computed, not drawn by hand.

## Working on the code

| File | What it does |
|---|---|
| `app.js` | The globe, camera, time, search and panels |
| `lessons.js` | The Learn panel: each lesson's text, controls and drawings |
| `worker.js` | Computes all positions away from the page's main thread |
| `fleet.js` | Works out each satellite's type, operator and model from its name |
| `fx.js` | The rocket, launch pad, exhaust and smoke, and the two satellites of the 2009 crash with their break-up |
| `models.js` | The 3D models, with their sizes and sources |
| `data/`, `tex/`, `m/`, `lib/` | Orbits and stars, pictures, NASA models, libraries |

To improve how a satellite looks, find its entry in `SPEC` in `models.js`. Corrections with a source are welcome.

```sh
npm install           # only needed for the browser test and pictures
npm test              # positions against the reference library
npm run test:browser  # clicks through the page in Chrome
npm run shots         # retakes the pictures above
```

## Licence

The code is under the [MIT licence](LICENSE). The orbit data, pictures, star list and NASA models have their own terms, listed in [CREDITS.md](CREDITS.md). Built with Claude Code.
