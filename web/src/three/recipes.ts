// How each thing in the shops is cut. Meshes and pictures come from the kit; the rest is worked out here.
import type { KindId } from "../rules/data";
import type { Layer, Recipe } from "./garment";

const long = (o: Partial<Layer>): Layer => ({ mesh: "outfit_male_casualsuit02", part: "top", map: "solid", dye: "pick", ...o });
const legs = (o: Partial<Layer>): Layer => ({ mesh: "outfit_female_sportsuit01", part: "bottom", map: "solid", dye: "pick", ...o });
const shoe = (n: string, o: Partial<Layer> = {}): Layer => ({ mesh: `shoes_shoes${n}`, high: -7.12, dye: "pick", map: "diffuse", ...o });
const sock = (color: string, high: number, o: Partial<Layer> = {}): Layer => ({ mesh: "body", low: -7.7, high, puff: 0.035, dye: color, look: "rib", ...o });

const vest: Layer[] = [{ mesh: "outfit_male_casualsuit06", part: "top", map: "solid", dye: "pick", hole: 1.36, neck: [5.75, 0.92, 1.15], over: 0.1 }];

/** Pieces of cloth. What sits on head, neck or shoulder is built in gear.ts. */
export const RECIPES: Partial<Record<KindId, Recipe>> = {
  tee: { thin: true, layers: [{ mesh: "outfit_male_casualsuit06", part: "top", map: "solid", dye: "pick", over: 0.12 }] },
  knit: { thin: true, layers: [long({ look: "knit", puff: 0.05, over: 0.12, stripes: [0.62, 0.34, "#ece6da"] })] },
  sweater: { thin: true, layers: [long({ look: "knit", puff: 0.1, over: 0.12 })] },
  shirt: { tuck: true, layers: [{ mesh: "outfit_male_casualsuit01", low: 1.22, dye: "pick", puff: 0.02 }, { mesh: "body", low: 0.3, high: 1.85, puff: 0.0, dye: "pick" }] },
  blouse: { thin: true, layers: [{ mesh: "outfit_female_elegantsuit01", part: "top", dye: "pick", over: 0.12 }] },
  tank: { thin: true, layers: vest },
  track: { layers: [long({ puff: 0.06, over: 0.12, zip: true, side: "#f2efe9", look: "silk" })] },
  raincoat: { layers: [{ mesh: "outfit_male_casualsuit05", part: [236], dye: "pick", map: "solid", look: "gloss", over: 0.08 }, { mesh: "outfit_male_casualsuit05", part: [1545, 0], dye: "#39424d", map: "solid" }] },
  jacket: { layers: [{ mesh: "outfit_male_casualsuit05", part: [236], dye: "pick", over: 0.08 }, { mesh: "outfit_male_casualsuit05", part: [1545, 0], dye: "own" }] },
  blazer: { layers: [{ mesh: "outfit_toigo_female_suit", part: [5381, 5243, 5312], dye: "pick", over: 0.05 }, { mesh: "outfit_toigo_female_suit", part: "top", but: [5381, 5243, 5312], dye: "own" }] },
  puffer: { layers: [long({ puff: 0.34, over: 0.12, zip: true, look: "quilt" })] },
  double: { layers: [{ mesh: "outfit_toigo_male_double-breasted_suit", part: [2367, 5201, 5297], dye: "pick", over: 0.05 }, { mesh: "outfit_toigo_male_double-breasted_suit", part: "top", but: [2367, 5201, 5297], dye: "own" }] },
  dinner: { layers: [{ mesh: "outfit_toigo_suit_with_dinner_jacket", part: [5294], dye: "pick", over: 0.05 }, { mesh: "outfit_toigo_suit_with_dinner_jacket", part: "top", but: [5294], dye: "own" }] },

  runshorts: { layers: [legs({ low: -1.7, puff: 0.05, side: "#f2efe9", look: "silk" })] },
  shorts: { layers: [{ mesh: "outfit_female_casualsuit02", part: "bottom", dye: "pick", look: "denim" }] },
  jeans: { wide: true, layers: [{ mesh: "outfit_male_casualsuit04", part: "bottom", dye: "pick", look: "denim" }] },
  leggings: { layers: [legs({ low: -7.0 })] },
  skirt: { waist: 1.85, layers: [{ mesh: "outfit_female_elegantsuit01", part: "bottom", dye: "pick" }] },
  joggers: { wide: true, layers: [legs({ low: -7.0, puff: 0.2, look: "plain", side: "#f2efe9" })] },
  tennis: { waist: 1.65, layers: [{ mesh: "outfit_toigo_bodice_dress_with_lace_ruffle_skirt", high: 1.7, map: "solid", dye: "pick" }, legs({ low: -0.9, puff: 0.01 })] },
  slim: { layers: [{ mesh: "outfit_female_casualsuit01", part: "bottom", dye: "pick", look: "denim" }] },
  trousers: { wide: true, layers: [{ mesh: "outfit_male_elegantsuit01", part: "bottom", dye: "pick" }] },
  maxi: { wide: true, waist: 2.1, layers: [{ mesh: "outfit_toigo_dress_with_tiered_skirt", part: "bottom", over: 0.3, dye: "pick" }] },

  sun: { layers: [{ mesh: "outfit_toigo_bodice_dress_with_lace_ruffle_skirt", dye: "pick" }] },
  tunic: { layers: [{ mesh: "outfit_wdg_mycenaean_tunic", dye: "pick" }] },
  dungarees: { layers: [{ mesh: "outfit_male_worksuit01", part: [1119, 3616, 3665, 3714, 1115], dye: "pick", look: "denim" }, { mesh: "outfit_male_worksuit01", part: [0], dye: "own" }] },
  flapper: { layers: [{ mesh: "outfit_aethelraed_flapper_dress", dye: "pick" }] },
  ruffle: { layers: [{ mesh: "outfit_toigo_strapless_ruffle_top_dress", dye: "pick" }] },
  leopard: { layers: [{ mesh: "outfit_toigo_cut_out_dress", dye: "pick" }] },
  tiered: { layers: [{ mesh: "outfit_toigo_dress_with_tiered_skirt", over: 0.3, dye: "pick" }] },
  halter: { layers: [{ mesh: "outfit_toigo_halter_dress_midi", over: 0.3, dye: "pick", look: "silk" }] },
  gown: { layers: [{ mesh: "outfit_toigo_halter_dress_with_fluted_skirt", over: 0.3, map: "solid", dye: "pick", look: "silk" }] },
  kimono: { layers: [{ mesh: "outfit_mindfront_kimono", over: 0.3, dye: "pick" }] },

  sneakers: { layers: [shoe("06", { paint: "trainer" }), sock("#ecebe7", -6.7)] },
  walkers: { layers: [shoe("02", { paint: "walker" }), sock("#55524e", -6.4)] },
  loafers: { bare: true, layers: [shoe("01", { paint: "derby", look: "leather" }), sock("#3a3733", -6.0)] },
  wellies: { layers: [shoe("04", { map: null, look: "gloss", puff: 0.05 }), { mesh: "body", low: -7.75, high: -4.6, puff: 0.2, dye: "pick", look: "gloss" }] },
  hightops: { layers: [shoe("06", { paint: "trainer" }), { mesh: "body", low: -7.6, high: -6.45, puff: 0.12, dye: "pick" }, sock("#ecebe7", -6.2)] },
  ankle: { layers: [shoe("04", { map: null, look: "leather" }), { mesh: "body", low: -7.6, high: -6.1, puff: 0.12, dye: "pick", look: "leather" }] },
  boots: { layers: [shoe("04", { map: null, look: "leather" }), { mesh: "body", low: -7.6, high: -4.3, puff: 0.12, dye: "pick", look: "leather" }] },
  patent: { bare: true, layers: [shoe("03", { paint: "patent", look: "gloss" }), sock("#26262b", -6.2)] },
};

/** Always there where nothing else is worn. */
export const UNDER = {
  top: { layers: vest } as Recipe,
  bottom: { layers: [legs({ low: -1.3, look: "rib", puff: 0.03 })] } as Recipe,
  color: "#8f8a86",
};
