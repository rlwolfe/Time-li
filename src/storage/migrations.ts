// Schema migrations. Each step upgrades the stored document by exactly one version, as a pure
// function. Add a step here whenever the shape of AppData changes, and bump CURRENT_SCHEMA_VERSION.

import { CURRENT_SCHEMA_VERSION } from "./defaults.ts";

type RawDocument = Record<string, unknown> & { schemaVersion: number };

/** migrations[n] upgrades version n to version n + 1. */
const migrations: Record<number, (doc: RawDocument) => RawDocument> = {
  1: (doc) => {
    const settings = doc.settings as Record<string, unknown>;
    return {
      ...doc,
      settings: {
        ...settings,
        tradition: settings.tradition === null ? "ashkenazi" : settings.tradition,
        vesetSelection: "trackAll",
      },
      pregnancies: [],
    };
  },
};

export class UnsupportedSchemaError extends Error {}

/**
 * Brings a parsed document up to the current version. Throws UnsupportedSchemaError when the
 * document has no usable version or comes from a newer app version than this one.
 */
export function migrate(doc: unknown): RawDocument {
  if (typeof doc !== "object" || doc === null) throw new UnsupportedSchemaError("Not an object");
  const version = (doc as { schemaVersion?: unknown }).schemaVersion;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
    throw new UnsupportedSchemaError("Missing schemaVersion");
  }
  if (version > CURRENT_SCHEMA_VERSION) {
    throw new UnsupportedSchemaError(`Stored data is from a newer app version (${version})`);
  }
  let current = doc as RawDocument;
  for (let v = version; v < CURRENT_SCHEMA_VERSION; v++) {
    const step = migrations[v];
    if (!step) throw new UnsupportedSchemaError(`No migration from version ${v}`);
    current = { ...step(current), schemaVersion: v + 1 };
  }
  return current;
}
