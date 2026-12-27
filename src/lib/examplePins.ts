import type { Pin } from "../types";

type Example = Pick<Pin, "title" | "caption" | "category" | "credit"> & {
  id: string;
  image: string;
  game?: string;
};

// Pictures are plain URLs, not imports: the dev server serves an imported picture as a
// script, so an ad blocker that dislikes one filename would stop the whole app.
// All public domain or CC0. Sources are listed in src/assets/examples/README.md.
const EXAMPLES: Example[] = [
  {
    id: "tennis-for-two",
    title: "Tennis on an oscilloscope",
    caption: "One of the first video games, built in 1958 and played on an oscilloscope.",
    category: "games",
    game: "Tennis for Two",
    credit: "Brookhaven National Laboratory",
    image: new URL("../assets/examples/tennis-for-two.webp", import.meta.url).href,
  },
  {
    id: "great-wave",
    title: "The Great Wave off Kanagawa",
    caption: "Woodblock print from around 1831. Look for Mount Fuji, tiny, in the dip of the wave.",
    category: "art",
    credit: "Katsushika Hokusai",
    image: new URL("../assets/examples/great-wave.webp", import.meta.url).href,
  },
  {
    id: "pillars",
    title: "Pillars of Creation",
    caption: "Columns of gas and dust in the Eagle Nebula, seen in infrared by the Webb telescope.",
    category: "other",
    credit: "NASA, ESA, CSA, STScI",
    image: new URL("../assets/examples/pillars.webp", import.meta.url).href,
  },
  {
    id: "starry-night-rhone",
    title: "Starry Night Over the Rhône",
    caption: "Gaslights on the river at Arles, 1888. The more famous Starry Night came a year later.",
    category: "art",
    credit: "Vincent van Gogh",
    image: new URL("../assets/examples/starry-night-rhone.webp", import.meta.url).href,
  },
  {
    id: "ultima-ratio-regum",
    title: "A map on a scrap of paper",
    caption: "From a roguelike drawn entirely in text characters. Naming the game makes a pin searchable.",
    category: "games",
    game: "Ultima Ratio Regum",
    credit: "Doctor 17",
    image: new URL("../assets/examples/ultima-ratio-regum.webp", import.meta.url).href,
  },
  {
    id: "discomedusae",
    title: "Discomedusae",
    caption: "Jellyfish drawn for Art Forms in Nature, 1904. Half biology, half ornament.",
    category: "art",
    credit: "Ernst Haeckel",
    image: new URL("../assets/examples/discomedusae.webp", import.meta.url).href,
  },
  {
    id: "blue-marble",
    title: "The Blue Marble",
    caption: "The whole Earth, photographed on the way to the Moon in December 1972.",
    category: "other",
    credit: "NASA, Apollo 17 crew",
    image: new URL("../assets/examples/blue-marble.webp", import.meta.url).href,
  },
  {
    id: "sudden-shower",
    title: "Sudden Shower over Shin-Ohashi Bridge",
    caption: "Woodblock print, 1857. Van Gogh liked it enough to paint his own copy.",
    category: "art",
    credit: "Utagawa Hiroshige",
    image: new URL("../assets/examples/sudden-shower.webp", import.meta.url).href,
  },
];

const PINS: readonly Pin[] = EXAMPLES.map(({ id, image, game = "", ...text }) => ({
  ...text,
  id: `example-${id}`,
  game,
  madeByMe: false,
  source: "example",
  imageUrl: image,
  username: "",
  ownerId: "",
  createdAt: null,
  likes: 0,
}));

/** Enough examples to fill a quiet board. Each real pin replaces one. */
export const examplesFor = (realPinCount: number): readonly Pin[] =>
  PINS.slice(0, Math.max(0, PINS.length - realPinCount));
