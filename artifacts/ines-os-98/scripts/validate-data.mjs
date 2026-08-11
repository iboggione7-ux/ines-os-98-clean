#!/usr/bin/env node
/**
 * Validate all data JSON files in src/data/ against their respective schemas.
 *
 * Schema routing (by filename):
 *   music-playlists.json  →  music-playlists.schema.json
 *   cat-gallery.json      →  cat-gallery.schema.json
 *   everything else       →  editorial.schema.json
 *
 * Schema files (*.schema.json) are never treated as data files.
 *
 * Run:  pnpm --filter @workspace/ines-os-98 validate
 *
 * Exit code 0 = all files valid.
 * Exit code 1 = one or more files have schema errors.
 */

import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = resolve(__dirname, '../src/data');

/* ── Schema routing ──────────────────────────────────────────────────── */

/** Maps data filename → schema filename for files with dedicated schemas. */
const DEDICATED_SCHEMAS = {
  'music-playlists.json': 'music-playlists.schema.json',
  'cat-gallery.json':     'cat-gallery.schema.json',
  'travel-photos.json':   'travel-photos.schema.json',
};

/** Load all schema files upfront so we only read each once. */
function loadSchemas() {
  const schemas = {};
  const schemaFiles = readdirSync(dataDir).filter(f => f.endsWith('.schema.json'));
  for (const sf of schemaFiles) {
    schemas[sf] = JSON.parse(readFileSync(join(dataDir, sf), 'utf8'));
  }
  return schemas;
}

const schemas = loadSchemas();

if (!schemas['editorial.schema.json']) {
  console.error('editorial.schema.json not found in', dataDir);
  process.exit(1);
}

function schemaFor(fileName) {
  const schemaFile = DEDICATED_SCHEMAS[fileName] ?? 'editorial.schema.json';
  if (!schemas[schemaFile]) {
    throw new Error(`Schema file "${schemaFile}" not found in ${dataDir}`);
  }
  return schemas[schemaFile];
}

/* ── Collect data files (skip all *.schema.json files) ───────────────── */

const files = readdirSync(dataDir)
  .filter(f => f.endsWith('.json') && !f.endsWith('.schema.json'))
  .map(f => join(dataDir, f));

if (files.length === 0) {
  console.error('No JSON data files found in', dataDir);
  process.exit(1);
}

/* ── Minimal validator (no extra runtime deps) ───────────────────────── */

/**
 * Validate a single value against a JSON Schema sub-node.
 * Returns an array of error message strings (empty = valid).
 *
 * Supports: type, required, additionalProperties, minLength, minItems,
 *           minProperties, properties, items, oneOf, anyOf, not,
 *           if/then, const, $ref, definitions (resolved from rootSchema).
 */
function validate(value, subSchema, path, rootSchema) {
  const errors = [];
  if (!subSchema || typeof subSchema !== 'object') return errors;

  // $ref resolution
  if (subSchema.$ref) {
    const refPath = subSchema.$ref.replace(/^#\//, '').split('/');
    let resolved = rootSchema;
    for (const segment of refPath) resolved = resolved[segment];
    return validate(value, resolved, path, rootSchema);
  }

  // type check
  if (subSchema.type) {
    const types = Array.isArray(subSchema.type) ? subSchema.type : [subSchema.type];
    const actualType = Array.isArray(value) ? 'array' : typeof value;
    const isInteger = Number.isInteger(value);
    const typeMatch = types.some(t => {
      if (t === 'array') return Array.isArray(value);
      if (t === 'integer') return typeof value === 'number' && isInteger;
      return actualType === t;
    });
    if (!typeMatch) {
      errors.push(`${path}: expected type ${types.join('|')}, got ${actualType}${actualType === 'number' ? ` (value ${value})` : ''}`);
      return errors; // no point continuing if wrong type
    }
  }

  // oneOf
  if (subSchema.oneOf) {
    const matching = subSchema.oneOf.filter(s => validate(value, s, path, rootSchema).length === 0);
    if (matching.length !== 1) {
      errors.push(`${path}: must match exactly one of the allowed types (got ${matching.length} matches)`);
    }
  }

  // anyOf
  if (subSchema.anyOf) {
    const matching = subSchema.anyOf.filter(s => validate(value, s, path, rootSchema).length === 0);
    if (matching.length === 0) {
      errors.push(`${path}: must match at least one of the allowed schemas`);
    }
  }

  // not
  if (subSchema.not) {
    const notErrors = validate(value, subSchema.not, path, rootSchema);
    if (notErrors.length === 0) {
      const msg = subSchema.errorMessage || `${path}: must NOT match the forbidden schema`;
      errors.push(msg.replace(/\$\{path\}/g, path));
    }
  }

  // if / then
  if (subSchema.if && subSchema.then) {
    const condErrors = validate(value, subSchema.if, path, rootSchema);
    if (condErrors.length === 0) {
      const thenErrors = validate(value, subSchema.then, path, rootSchema);
      errors.push(...thenErrors);
    }
  }

  // const
  if ('const' in subSchema) {
    if (value !== subSchema.const) {
      errors.push(`${path}: expected const ${JSON.stringify(subSchema.const)}, got ${JSON.stringify(value)}`);
    }
  }

  // string constraints
  if (typeof value === 'string') {
    if (subSchema.minLength !== undefined && value.length < subSchema.minLength) {
      errors.push(`${path}: string too short (min ${subSchema.minLength} chars, got ${value.length})`);
    }
  }

  // array constraints
  if (Array.isArray(value)) {
    if (subSchema.minItems !== undefined && value.length < subSchema.minItems) {
      errors.push(`${path}: array too short (min ${subSchema.minItems} items, got ${value.length})`);
    }
    if (subSchema.items) {
      value.forEach((item, i) => {
        errors.push(...validate(item, subSchema.items, `${path}[${i}]`, rootSchema));
      });
    }
  }

  // object constraints
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    // minProperties
    if (subSchema.minProperties !== undefined && Object.keys(value).length < subSchema.minProperties) {
      errors.push(`${path}: object has too few properties (min ${subSchema.minProperties}, got ${Object.keys(value).length})`);
    }

    // required
    if (subSchema.required) {
      for (const key of subSchema.required) {
        if (!(key in value)) {
          errors.push(`${path}: missing required property "${key}"`);
        }
      }
    }

    // additionalProperties (applies to named properties only, not additionalProperties schema)
    if (subSchema.additionalProperties === false && subSchema.properties) {
      const allowed = new Set(Object.keys(subSchema.properties));
      for (const key of Object.keys(value)) {
        if (!allowed.has(key)) {
          errors.push(`${path}: unexpected additional property "${key}"`);
        }
      }
    }

    // properties
    if (subSchema.properties) {
      for (const [key, propSchema] of Object.entries(subSchema.properties)) {
        if (key in value) {
          errors.push(...validate(value[key], propSchema, `${path}.${key}`, rootSchema));
        }
      }
    }

    // additionalProperties as a schema (validates values of keys not in properties)
    if (subSchema.additionalProperties && typeof subSchema.additionalProperties === 'object') {
      const knownKeys = new Set(Object.keys(subSchema.properties || {}));
      for (const [key, val] of Object.entries(value)) {
        if (!knownKeys.has(key)) {
          errors.push(...validate(val, subSchema.additionalProperties, `${path}["${key}"]`, rootSchema));
        }
      }
    }
  }

  return errors;
}

/**
 * Extra semantic checks for editorial data files.
 * Returns an array of error message strings.
 */
function editorialExtraChecks(data, filePath) {
  const errors = [];
  const name = filePath.split('/').pop();

  // Each credit with useProjectType:true must not have valueEs or valueEn
  if (Array.isArray(data.credits)) {
    data.credits.forEach((credit, i) => {
      if (credit.useProjectType === true) {
        if ('valueEs' in credit) {
          errors.push(
            `${name} credits[${i}]: has useProjectType:true but still has stale valueEs="${credit.valueEs}" — remove it`
          );
        }
        if ('valueEn' in credit) {
          errors.push(
            `${name} credits[${i}]: has useProjectType:true but still has stale valueEn="${credit.valueEn}" — remove it`
          );
        }
      }
      // A credit must have at least one of: value, valueEs/valueEn, or useProjectType
      const hasValue = 'value' in credit;
      const hasBilingual = 'valueEs' in credit || 'valueEn' in credit;
      const derivedFromType = credit.useProjectType === true;
      if (!hasValue && !hasBilingual && !derivedFromType) {
        errors.push(
          `${name} credits[${i}] ("${credit.labelEs}"): has no value, valueEs/valueEn, or useProjectType — one is required`
        );
      }
    });
  }

  return errors;
}

/**
 * Extra semantic checks for music playlist data.
 * Returns an array of error message strings.
 */
function musicExtraChecks(data, filePath) {
  const errors = [];
  const name = filePath.split('/').pop();

  for (const [playlistKey, tracks] of Object.entries(data)) {
    if (!Array.isArray(tracks)) continue;
    tracks.forEach((track, i) => {
      // art must be either an HTTPS URL or a /music/ public-folder path
      if (typeof track.art === 'string' && track.art.length > 0) {
        const isHttps = track.art.startsWith('https://');
        const isHttp  = track.art.startsWith('http://');
        const isLocal = track.art.startsWith('/');
        if (!isHttps && !isHttp && !isLocal) {
          errors.push(
            `${name} ${playlistKey}[${i}] ("${track.title}"): art must be an absolute URL or start with "/" — got "${track.art}"`
          );
        }
        if (isHttp && !isHttps) {
          errors.push(
            `${name} ${playlistKey}[${i}] ("${track.title}"): art URL uses plain http:// — use https:// instead`
          );
        }
      }
    });
  }

  return errors;
}

/**
 * Extra semantic checks for cat gallery seed data.
 * Returns an array of error message strings.
 */
function catExtraChecks(data, filePath) {
  const errors = [];
  const name = filePath.split('/').pop();

  if (!Array.isArray(data)) return errors;

  data.forEach((entry, i) => {
    // src must be a /cats/ public-folder path or a /objects/ storage path
    if (typeof entry.src === 'string' && entry.src.length > 0) {
      const isLocal = entry.src.startsWith('/');
      if (!isLocal) {
        errors.push(
          `${name}[${i}] ("${entry.caption}"): src must start with "/" (public-folder or /objects/ path) — got "${entry.src}"`
        );
      }
    }

    // If captionEn is present, warn if it equals caption (probably a copy-paste mistake)
    if (
      entry.captionEn !== undefined &&
      entry.captionEn !== null &&
      entry.captionEn === entry.caption
    ) {
      errors.push(
        `${name}[${i}]: captionEn is identical to caption ("${entry.caption}") — either translate it or remove captionEn`
      );
    }
  });

  return errors;
}

/* ── Run validation ──────────────────────────────────────────────────── */

let totalErrors = 0;
let fileCount = 0;

for (const filePath of files) {
  const fileName = filePath.split('/').pop();
  let data;
  try {
    data = JSON.parse(readFileSync(filePath, 'utf8'));
  } catch (err) {
    console.error(`✗ ${fileName}: JSON parse error — ${err.message}`);
    totalErrors++;
    continue;
  }

  let schema;
  try {
    schema = schemaFor(fileName);
  } catch (err) {
    console.error(`✗ ${fileName}: ${err.message}`);
    totalErrors++;
    continue;
  }

  const schemaErrors = validate(data, schema, fileName, schema);

  let semanticErrors = [];
  if (DEDICATED_SCHEMAS[fileName] === 'music-playlists.schema.json') {
    semanticErrors = musicExtraChecks(data, filePath);
  } else if (DEDICATED_SCHEMAS[fileName] === 'cat-gallery.schema.json') {
    semanticErrors = catExtraChecks(data, filePath);
  } else {
    semanticErrors = editorialExtraChecks(data, filePath);
  }

  const allErrors = [...schemaErrors, ...semanticErrors];

  if (allErrors.length > 0) {
    console.error(`\n✗ ${fileName} (${allErrors.length} error${allErrors.length > 1 ? 's' : ''}):`);
    allErrors.forEach(e => console.error(`    • ${e}`));
    totalErrors += allErrors.length;
  } else {
    console.log(`✓ ${fileName}`);
  }
  fileCount++;
}

console.log('');
if (totalErrors === 0) {
  console.log(`✓ All ${fileCount} file${fileCount !== 1 ? 's' : ''} passed validation.`);
  process.exit(0);
} else {
  console.error(`✗ ${totalErrors} error${totalErrors !== 1 ? 's' : ''} found across ${fileCount} file${fileCount !== 1 ? 's' : ''}.`);
  process.exit(1);
}
