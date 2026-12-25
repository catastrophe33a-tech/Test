import { readdirSync, readFileSync } from 'node:fs';

const folder = new URL('../migrations/', import.meta.url);
/** The SQL of every migration, oldest first. */
export const migrations = readdirSync(folder).filter(name => name.endsWith('.sql')).sort().map(name => readFileSync(new URL(name, folder), 'utf8'));
