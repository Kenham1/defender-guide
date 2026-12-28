/*
  The shape every content file must have. docs/CONTENT-FORMAT.md explains each field in plain English.
  If you add a field to a content file, add it here too, or the file will be rejected as a typo.
*/

const ID = {
  type: 'string',
  pattern: '^[a-z0-9]+(-[a-z0-9]+)*$',
  patternMessage: 'must be lower-case letters, numbers and hyphens only, like "lift-pump"'
};
const TEXT = { type: 'string', minLength: 1 };
const TEXT_LIST = { type: 'array', items: TEXT };
const ID_LIST = { type: 'array', items: ID };

/* A step is either plain text, or an object when it needs a CHECK AGAINST MANUAL flag. */
const STEP = {
  anyOf: [
    TEXT,
    {
      type: 'object',
      required: ['text'],
      additionalProperties: false,
      properties: { text: TEXT, checkManual: { type: 'boolean' } }
    }
  ],
  anyOfMessage: 'must be text, or { "text": "...", "checkManual": true }'
};
const STEPS = { type: 'array', minItems: 1, items: STEP };

const DIFFICULTY = { type: 'integer', minimum: 1, maximum: 5 };
const MINUTES = { type: 'integer', minimum: 1 };

export const EFFECTS = ['confirms', 'supports', 'weakens', 'rulesOut'];
export const FIT_WORDS = ['hallmark', 'often', 'sometimes'];
export const COMMONNESS = ['very common', 'common', 'occasional', 'rare'];
export const FIELD_FIX = ['yes', 'temporary', 'no'];
export const STATUS_WORDS = ['general knowledge - needs my review', 'reviewed'];
export const VALUE_KINDS = ['torque', 'clearance', 'preload', 'end-float', 'timing', 'capacity', 'pressure', 'part number', 'specification', 'other'];
export const SYSTEMS = ['engine', 'fuel', 'cooling', 'electrical', 'clutch', 'transmission', 'axles', 'brakes', 'steering and suspension'];

const EFFECT_MAP = {
  type: 'object',
  additionalProperties: { type: 'string', enum: EFFECTS },
  propertyPattern: ID.pattern,
  propertyPatternMessage: 'is not a valid cause id'
};

const BUSH = {
  type: 'object',
  required: ['achieves', 'steps', 'lastsFor', 'risks', 'maxSpeed', 'maxDistance'],
  additionalProperties: false,
  properties: {
    achieves: TEXT,
    steps: STEPS,
    lastsFor: TEXT,
    risks: { type: 'array', minItems: 1, items: TEXT },
    maxSpeed: TEXT,
    maxDistance: TEXT,
    difficulty: DIFFICULTY,
    minutes: MINUTES,
    tools: ID_LIST,
    parts: ID_LIST,
    also: TEXT_LIST
  }
};

const WORKSHOP = {
  type: 'object',
  required: ['summary', 'garage'],
  additionalProperties: false,
  properties: {
    summary: TEXT,
    steps: STEPS,
    parts: ID_LIST,
    tools: ID_LIST,
    specialTools: TEXT_LIST,
    also: TEXT_LIST,
    garage: TEXT,
    garageOnly: { type: 'boolean' },
    difficulty: DIFFICULTY,
    minutes: MINUTES
  }
};

const QUICK_TEST = {
  type: 'object',
  required: ['steps', 'pass', 'fail', 'ifPass', 'ifFail', 'difficulty', 'minutes'],
  additionalProperties: false,
  properties: {
    steps: STEPS,
    pass: TEXT,
    fail: TEXT,
    ifPass: { type: 'string', enum: ['rulesOut', 'weakens', 'nothing'] },
    ifFail: { type: 'string', enum: ['confirms', 'supports'] },
    difficulty: DIFFICULTY,
    minutes: MINUTES,
    tools: ID_LIST,
    also: TEXT_LIST
  }
};

const CAUSE = {
  type: 'object',
  required: ['id', 'title', 'commonness', 'fits', 'why', 'quickTest', 'fieldFix', 'workshop'],
  oneRequired: ['bush', 'noSafeBush'],
  additionalProperties: false,
  properties: {
    id: ID,
    title: TEXT,
    commonness: { type: 'string', enum: COMMONNESS },
    fits: {
      type: 'object',
      additionalProperties: { type: 'string', enum: FIT_WORDS },
      propertyPattern: ID.pattern,
      propertyPatternMessage: 'is not a valid symptom id'
    },
    keywords: TEXT_LIST,
    why: TEXT,
    quickTest: QUICK_TEST,
    fieldFix: { type: 'string', enum: FIELD_FIX },
    bush: BUSH,
    noSafeBush: TEXT,
    workshop: WORKSHOP,
    job: ID,
    seeFault: ID,
    checkManual: { type: 'boolean' },
    stop: TEXT
  }
};

const QUESTION = {
  type: 'object',
  required: ['id', 'text', 'yes', 'no'],
  additionalProperties: false,
  properties: {
    id: ID,
    text: TEXT,
    help: TEXT,
    yes: EFFECT_MAP,
    no: EFFECT_MAP
  }
};

/* A drawing shown with a step. "id" is the file name in content/diagrams/ without ".svg".
   "labels" is the numbered key: label 1 explains pin 1 in the drawing, and so on. */
const DIAGRAM_REF = {
  type: 'object',
  required: ['id', 'caption'],
  additionalProperties: false,
  properties: { id: ID, caption: TEXT, labels: TEXT_LIST }
};

/* One step of a guided job. Shown on its own screen. */
const JOB_STEP = {
  type: 'object',
  required: ['id', 'title', 'do', 'expect', 'mistake'],
  additionalProperties: false,
  properties: {
    id: ID,
    title: TEXT,
    do: { type: 'array', minItems: 1, items: TEXT },   // what to do: one short instruction per line
    expect: TEXT,                                       // what you should see or feel
    mistake: TEXT,                                      // what a mistake looks like
    warning: TEXT,                                      // shown in red above the step
    checkManual: { type: 'boolean' },                   // shows CHECK AGAINST MANUAL
    needs: ID_LIST,                                     // tools and parts used in this step
    diagram: DIAGRAM_REF,
    bushNote: TEXT,                                     // extra line shown in Bush mode
    skipIf: TEXT                                        // when the step does not apply, e.g. "no sedimenter is fitted"
  }
};

export const SCHEMAS = {
  'job/1': {
    type: 'object',
    required: ['schema', 'id', 'title', 'summary', 'system', 'minutes', 'difficulty', 'safety',
      'tools', 'parts', 'consumables', 'steps', 'worked', 'garage'],
    oneRequired: ['bush', 'noSafeBush'],
    additionalProperties: false,
    properties: {
      schema: { type: 'string', enum: ['job/1'] },
      id: ID,
      number: { type: 'integer', minimum: 1 },
      title: TEXT,
      summary: TEXT,
      system: { type: 'string', enum: SYSTEMS },
      vehicleNote: TEXT,
      manual: TEXT,                                     // likely section of the workshop manual
      minutes: MINUTES,
      difficulty: DIFFICULTY,
      safety: { type: 'array', minItems: 1, items: TEXT },
      tools: ID_LIST,
      parts: ID_LIST,
      consumables: ID_LIST,
      also: TEXT_LIST,                                  // needed, but not on the carried list
      specialTools: TEXT_LIST,
      before: TEXT_LIST,                                // things to do or know before step 1
      steps: { type: 'array', minItems: 1, items: JOB_STEP },
      worked: {
        type: 'object',
        required: ['checks'],
        additionalProperties: false,
        properties: {
          checks: { type: 'array', minItems: 1, items: TEXT },   // how do I know it worked
          ifNot: TEXT                                            // what to do if a check fails
        }
      },
      bush: BUSH,
      noSafeBush: TEXT,
      garage: TEXT
    }
  },

  'fault/1': {
    type: 'object',
    required: ['schema', 'id', 'title', 'summary', 'system', 'safety', 'causes', 'questions'],
    additionalProperties: false,
    properties: {
      schema: { type: 'string', enum: ['fault/1'] },
      id: ID,
      number: { type: 'integer', minimum: 1 },
      title: TEXT,
      summary: TEXT,
      system: { type: 'string', enum: SYSTEMS },
      vehicleNote: TEXT,
      keywords: TEXT_LIST,
      safety: { type: 'array', minItems: 1, items: TEXT },
      causes: { type: 'array', minItems: 1, items: CAUSE },
      questions: { type: 'array', items: QUESTION }
    }
  },

  'symptoms/1': {
    type: 'object',
    required: ['schema', 'groups', 'symptoms'],
    additionalProperties: false,
    properties: {
      schema: { type: 'string', enum: ['symptoms/1'] },
      groups: {
        type: 'array', minItems: 1,
        items: {
          type: 'object', required: ['id', 'label'], additionalProperties: false,
          properties: { id: ID, label: TEXT }
        }
      },
      symptoms: {
        type: 'array', minItems: 1,
        items: {
          type: 'object', required: ['id', 'label', 'group'], additionalProperties: false,
          properties: { id: ID, label: TEXT, group: ID, keywords: TEXT_LIST, stop: TEXT }
        }
      }
    }
  },

  'values/1': {
    type: 'object',
    required: ['schema', 'values'],
    additionalProperties: false,
    properties: {
      schema: { type: 'string', enum: ['values/1'] },
      values: {
        type: 'array',
        items: {
          type: 'object', required: ['id', 'label', 'kind', 'value', 'manual'], additionalProperties: false,
          properties: {
            id: ID,
            label: TEXT,
            kind: { type: 'string', enum: VALUE_KINDS },
            unit: { type: 'string' },
            // Never fill this in from memory. It stays null until you type the figure
            // into the Verified values screen from your paper manual.
            value: { type: 'null' },
            manual: TEXT,
            note: TEXT
          }
        }
      }
    }
  },

  'inventory/1': {
    type: 'object',
    required: ['schema', 'items'],
    additionalProperties: false,
    properties: {
      schema: { type: 'string', enum: ['inventory/1'] },
      source: TEXT,
      items: {
        type: 'array',
        items: {
          type: 'object', required: ['id', 'name', 'kind', 'carried'], additionalProperties: false,
          properties: {
            id: ID,
            name: TEXT,
            kind: { type: 'string', enum: ['tool', 'part', 'consumable'] },
            carried: { type: 'boolean' },
            qty: { type: 'number', minimum: 0 },
            partNumber: TEXT,
            note: TEXT
          }
        }
      }
    }
  },

  'status/1': {
    type: 'object',
    required: ['schema', 'entries'],
    additionalProperties: false,
    properties: {
      schema: { type: 'string', enum: ['status/1'] },
      entries: {
        type: 'array',
        items: {
          type: 'object', required: ['id', 'status'], additionalProperties: false,
          properties: {
            id: { type: 'string', pattern: '^(fault|job)/[a-z0-9]+(-[a-z0-9]+)*$', patternMessage: 'must look like "fault/lift-pump" or "job/engine-oil"' },
            status: { type: 'string', enum: STATUS_WORDS },
            reviewedOn: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', patternMessage: 'must be a date like 2027-01-31' },
            note: TEXT
          }
        }
      }
    }
  },

  'vehicle/1': {
    type: 'object',
    required: ['schema', 'summary', 'sections'],
    additionalProperties: false,
    properties: {
      schema: { type: 'string', enum: ['vehicle/1'] },
      summary: TEXT,
      sections: {
        type: 'array',
        items: {
          type: 'object', required: ['title', 'items'], additionalProperties: false,
          properties: {
            title: TEXT,
            items: {
              type: 'array',
              items: {
                type: 'object', required: ['label', 'value'], additionalProperties: false,
                properties: { label: TEXT, value: TEXT, note: TEXT }
              }
            }
          }
        }
      },
      open_items: {
        type: 'array',
        items: {
          type: 'object', required: ['text'], additionalProperties: false,
          properties: { text: TEXT, recorded: TEXT }
        }
      }
    }
  }
};

export const INDEX_SCHEMA = {
  type: 'object',
  required: ['files'],
  additionalProperties: false,
  properties: { files: { type: 'array', items: { type: 'string', pattern: '^content/.+\\.(json|svg)$', patternMessage: 'must be a path like content/faults/lift-pump.json or content/diagrams/fuel-filter.svg' } } }
};
