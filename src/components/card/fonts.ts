import { Anton, Caprasimo, Italiana, Unbounded } from "next/font/google";

// Lettering for the cards (FACES in src/content/stamp-cards.ts). Not preloaded: the app's own words are in Geist.
const tall = Anton({ weight: "400", subsets: ["latin"], variable: "--font-tall", preload: false });
const chunky = Caprasimo({ weight: "400", subsets: ["latin"], variable: "--font-chunky", preload: false });
const fine = Italiana({ weight: "400", subsets: ["latin"], variable: "--font-fine", preload: false });
const wide = Unbounded({ weight: "600", subsets: ["latin"], variable: "--font-wide", preload: false });

/** Goes on an element around any stamp card. */
export const cardFonts = `${tall.variable} ${chunky.variable} ${fine.variable} ${wide.variable}`;
