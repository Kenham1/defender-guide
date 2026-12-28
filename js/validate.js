/*
  A small schema checker. It understands a subset of JSON Schema:
    type, enum, required, properties, additionalProperties, items, minItems,
    minLength, pattern, minimum, maximum, anyOf

  It returns a list of plain-English problems. An empty list means the data is fine.
  Any field whose name starts with "_" is ignored, so "_comment" fields are allowed anywhere.

  No browser or Node features are used here, so the app and tools/check.mjs share this file.
*/

function typeOf(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'list';
  if (typeof value === 'number') return Number.isInteger(value) ? 'whole number' : 'number';
  if (typeof value === 'string') return 'text';
  if (typeof value === 'boolean') return 'true/false';
  if (typeof value === 'object') return 'object';
  return typeof value;
}

const TYPE_WORDS = {
  string: 'text', number: 'number', integer: 'whole number', boolean: 'true/false',
  object: 'object', array: 'list', null: 'null'
};

function typeMatches(value, wanted) {
  const actual = typeOf(value);
  const word = TYPE_WORDS[wanted];
  if (actual === word) return true;
  return wanted === 'number' && actual === 'whole number';
}

/* Edit distance, used for "did you mean" hints and for fuzzy search. */
export function editDistance(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  let prev2 = null;
  for (let i = 1; i <= m; i += 1) {
    const row = [i];
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      // swapped neighbouring letters count as one mistake
      if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, prev2[j - 2] + 1);
      }
      row.push(best);
    }
    prev2 = prev;
    prev = row;
  }
  return prev[n];
}

function nearest(word, options) {
  let best = null;
  let bestDistance = 3;
  for (const option of options) {
    const d = editDistance(word.toLowerCase(), option.toLowerCase());
    if (d < bestDistance) { best = option; bestDistance = d; }
  }
  return best;
}

function at(path) {
  return path ? path : 'the file';
}

function check(value, schema, path, out) {
  if (schema.anyOf) {
    const ok = schema.anyOf.some((option) => {
      const trial = [];
      check(value, option, path, trial);
      return trial.length === 0;
    });
    if (!ok) out.push(`${at(path)}: ${schema.anyOfMessage || 'is not in any of the allowed forms'}`);
    return;
  }

  if (schema.type) {
    const wanted = [].concat(schema.type);
    if (!wanted.some((t) => typeMatches(value, t))) {
      out.push(`${at(path)}: must be ${wanted.map((t) => TYPE_WORDS[t]).join(' or ')}, but is ${typeOf(value)}`);
      return;
    }
  }

  if (schema.enum && !schema.enum.includes(value)) {
    const hint = typeof value === 'string' ? nearest(value, schema.enum.filter((e) => typeof e === 'string')) : null;
    out.push(`${at(path)}: "${value}" is not allowed. Use one of: ${schema.enum.join(', ')}${hint ? `. Did you mean "${hint}"?` : ''}`);
  }

  if (typeof value === 'string') {
    if (schema.minLength && value.trim().length < schema.minLength) {
      out.push(`${at(path)}: must not be empty`);
    }
    if (schema.pattern && !(new RegExp(schema.pattern)).test(value)) {
      out.push(`${at(path)}: "${value}" ${schema.patternMessage || 'is not in the expected form'}`);
    }
  }

  if (typeof value === 'number') {
    if (typeof schema.minimum === 'number' && value < schema.minimum) out.push(`${at(path)}: must be ${schema.minimum} or more`);
    if (typeof schema.maximum === 'number' && value > schema.maximum) out.push(`${at(path)}: must be ${schema.maximum} or less`);
  }

  if (Array.isArray(value)) {
    if (schema.minItems && value.length < schema.minItems) {
      out.push(`${at(path)}: needs at least ${schema.minItems} ${schema.minItems === 1 ? 'entry' : 'entries'}`);
    }
    if (schema.items) {
      value.forEach((item, i) => check(item, schema.items, `${path}[${i + 1}]`, out));
    }
    return;
  }

  if (value && typeof value === 'object') {
    const props = schema.properties || {};
    for (const key of schema.required || []) {
      if (!(key in value)) out.push(`${at(path)}: required field "${key}" is missing`);
    }
    for (const key of Object.keys(value)) {
      if (key.startsWith('_')) continue;
      const child = path ? `${path}.${key}` : key;
      if (props[key]) {
        check(value[key], props[key], child, out);
      } else if (schema.additionalProperties === false) {
        const hint = nearest(key, Object.keys(props));
        out.push(`${at(path)}: unknown field "${key}"${hint ? `. Did you mean "${hint}"?` : ''}`);
      } else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
        if (schema.propertyPattern && !(new RegExp(schema.propertyPattern)).test(key)) {
          out.push(`${at(path)}: "${key}" ${schema.propertyPatternMessage || 'is not a valid name'}`);
        }
        check(value[key], schema.additionalProperties, child, out);
      }
    }
    if (schema.oneRequired) {
      const present = schema.oneRequired.filter((key) => key in value);
      if (present.length !== 1) {
        out.push(`${at(path)}: must have exactly one of ${schema.oneRequired.map((k) => `"${k}"`).join(' or ')}${present.length ? ', but has both' : ''}`);
      }
    }
  }
}

export function validate(value, schema) {
  const out = [];
  check(value, schema, '', out);
  return out;
}
