// One way to get any wrestler: sculpted, imported, or put together in the character builder.
import { Wrestler, preload as assets } from './wrestler.js';
import { build } from '../character/built.js';
export const make = (def) => (def.built ? build(def) : new Wrestler(def));
export const preload = (def) => { if (!def.built) assets(def); };
