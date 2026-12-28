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
    id: "rousseau-tiger",
    title: "Tiger in a Tropical Storm",
    caption: "Painted in 1891 by a self-taught customs clerk who never saw a jungle.",
    category: "art",
    credit: "Henri Rousseau",
    image: new URL("../assets/examples/rousseau-tiger.webp", import.meta.url).href,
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
    id: "wright-first-flight",
    title: "The first flight",
    caption: "December 17, 1903, near Kitty Hawk. Twelve seconds in the air.",
    category: "other",
    credit: "John T. Daniels",
    image: new URL("../assets/examples/wright-first-flight.webp", import.meta.url).href,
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
    id: "aldrin-moon",
    title: "Buzz Aldrin on the Moon",
    caption: "July 1969. Neil Armstrong, who took the picture, is reflected in the visor.",
    category: "other",
    credit: "NASA, Neil Armstrong",
    image: new URL("../assets/examples/aldrin-moon.webp", import.meta.url).href,
  },
  {
    id: "audubon-flamingo",
    title: "American Flamingo",
    caption: "Plate 431 of The Birds of America, 1838. Bent double to fit on the page at life size.",
    category: "art",
    credit: "John James Audubon",
    image: new URL("../assets/examples/audubon-flamingo.webp", import.meta.url).href,
  },
  {
    id: "lil-dracula",
    title: "One very small vampire",
    caption: "Caught mid-jump. An early browser game by the maker of The Evolution of Trust.",
    category: "games",
    game: "Lil' Dracula",
    credit: "Nicky Case",
    image: new URL("../assets/examples/lil-dracula.webp", import.meta.url).href,
  },
  {
    id: "saturn-equinox",
    title: "Saturn at equinox",
    caption: "Taken by the Cassini spacecraft in 2009, with the rings lit almost edge-on.",
    category: "other",
    credit: "NASA, JPL, Space Science Institute",
    image: new URL("../assets/examples/saturn-equinox.webp", import.meta.url).href,
  },
  {
    id: "friedrich-wanderer",
    title: "Wanderer above the Sea of Fog",
    caption: "Oil on canvas, around 1818. The view he sees is stitched together from several real places.",
    category: "art",
    credit: "Caspar David Friedrich",
    image: new URL("../assets/examples/friedrich-wanderer.webp", import.meta.url).href,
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
    id: "discomedusae",
    title: "Discomedusae",
    caption: "Jellyfish drawn for Art Forms in Nature, 1904. Half biology, half ornament.",
    category: "art",
    credit: "Ernst Haeckel",
    image: new URL("../assets/examples/discomedusae.webp", import.meta.url).href,
  },
  {
    id: "adams-tetons",
    title: "The Tetons and the Snake River",
    caption: "Photographed in 1942 for the US National Park Service.",
    category: "art",
    credit: "Ansel Adams",
    image: new URL("../assets/examples/adams-tetons.webp", import.meta.url).href,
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
