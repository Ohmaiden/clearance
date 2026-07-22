/**
 * Deterministic dataset generator.
 *
 * A fixed seed means every run of the app, every unit test and every end to end
 * test sees exactly the same 4,800 records in exactly the same order. Random
 * fixtures make flaky tests, so there is no `Math.random` anywhere in here.
 */

import type {
  ClearanceStatus,
  Dispute,
  DisputePriority,
  DisputeStage,
  EvidenceItem,
  RightType,
  RightsRecord,
  Split,
  Territory,
} from '@/domain/types';
import { RIGHT_TYPES, TERRITORIES } from '@/domain/types';

/** Mulberry32: small, fast, repeatable. Returns a float in [0, 1). */
function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ADJECTIVES = [
  'Neon',
  'Paper',
  'Slow',
  'Golden',
  'Quiet',
  'Broken',
  'Midnight',
  'Static',
  'Velvet',
  'Iron',
  'Hollow',
  'Bright',
  'Salt',
  'Amber',
  'Winter',
  'Concrete',
  'Marble',
  'Distant',
  'Copper',
  'Restless',
];

const NOUNS = [
  'Harbour',
  'Signal',
  'Cassette',
  'Machine',
  'Orbit',
  'Chorus',
  'Corridor',
  'Lantern',
  'Freeway',
  'Anthem',
  'Pilgrim',
  'Frequency',
  'Meridian',
  'Lullaby',
  'Interval',
  'Silhouette',
  'Terminal',
  'Reservoir',
  'Fracture',
  'Daybreak',
];

const ARTIST_FIRST = [
  'Ada',
  'Kofi',
  'Mira',
  'Tomas',
  'Ilse',
  'Renn',
  'Sable',
  'Otto',
  'Nkem',
  'Yuki',
  'Lior',
  'Priya',
  'Dara',
  'Bo',
  'Selin',
  'Jonas',
];

const ARTIST_LAST = [
  'Mbeki',
  'Vance',
  'Okafor',
  'Lindqvist',
  'Halvorsen',
  'Duarte',
  'Nakamura',
  'Ferreira',
  'Sandoval',
  'Whitlock',
  'Arslan',
  'Bergman',
  'Osei',
  'Ivanova',
  'Rahman',
  'Costa',
];

const BAND_SUFFIX = ['Collective', 'Quartet', 'Union', 'Society', 'Ensemble', 'Trio'];

const LABELS = [
  'Northline Records',
  'Fathom Audio',
  'Cassini Music Group',
  'Pale Fire Recordings',
  'Halyard Sound',
  'Bright Meridian',
  'Tenement Tapes',
  'Vantage Row',
  'Kestrel Music',
  'Anvil & Ash',
];

const PUBLISHERS = [
  'Redwing Publishing',
  'Silverbank Music',
  'Ostara Rights',
  'Calder Songs',
  'Northgate Publishing',
  'Blue Harbour Rights',
  'Lantern Songs',
  'Merrow Publishing',
];

const DISPUTE_REASONS = [
  'Writer share claimed by a second publisher',
  'Sample not cleared before release',
  'Conflicting registration filed with two societies',
  'Territory grant overlaps an existing exclusive',
  'Producer claims an unregistered master share',
  'Sync licence used beyond the agreed term',
  'Split sheet signed after distribution began',
  'Estate claims an unassigned writer share',
];

const EVIDENCE_LABELS: Array<[EvidenceItem['kind'], string]> = [
  ['CONTRACT', 'Signed split sheet'],
  ['CONTRACT', 'Master assignment deed'],
  ['REGISTRATION', 'Society registration extract'],
  ['REGISTRATION', 'ISWC filing confirmation'],
  ['CORRESPONDENCE', 'Email thread with claimant'],
  ['CORRESPONDENCE', 'Label legal response'],
  ['STATEMENT', 'Royalty statement, last four quarters'],
  ['STATEMENT', 'Producer declaration'],
];

const OPERATORS = [
  'H. Adeyemi',
  'L. Bergström',
  'C. Whitlock',
  'R. Osei',
  'M. Delacroix',
  'S. Kowalczyk',
];

function pick<T>(random: () => number, items: readonly T[]): T {
  return items[Math.floor(random() * items.length)];
}

function pickMany<T>(random: () => number, items: readonly T[], count: number): T[] {
  const pool = [...items];
  const chosen: T[] = [];
  for (let i = 0; i < count && pool.length > 0; i += 1) {
    const index = Math.floor(random() * pool.length);
    chosen.push(pool.splice(index, 1)[0]);
  }
  return chosen;
}

function pad(value: number, width: number): string {
  return String(value).padStart(width, '0');
}

function isoDate(random: () => number, startYear: number, endYear: number): string {
  const year = startYear + Math.floor(random() * (endYear - startYear + 1));
  const month = 1 + Math.floor(random() * 12);
  const day = 1 + Math.floor(random() * 28);
  return `${year}-${pad(month, 2)}-${pad(day, 2)}`;
}

function buildSplits(random: () => number, publisher: string, label: string): Split[] {
  const writerCount = 1 + Math.floor(random() * 3);
  const splits: Split[] = [];

  // Writers share half the pot, the publisher and label take the rest.
  let writerPool = 50;
  for (let i = 0; i < writerCount; i += 1) {
    const isLast = i === writerCount - 1;
    const share = isLast
      ? writerPool
      : Math.max(5, Math.round(writerPool / (writerCount - i) / 5) * 5);
    writerPool -= share;
    splits.push({
      party: `${pick(random, ARTIST_FIRST)} ${pick(random, ARTIST_LAST)}`,
      role: 'Writer',
      percent: share,
    });
  }

  const publisherShare = 20 + Math.floor(random() * 3) * 5;
  splits.push({ party: publisher, role: 'Publisher', percent: publisherShare });
  splits.push({ party: label, role: 'Label', percent: 50 - publisherShare });

  // One record in forty is deliberately unbalanced. Real catalogues contain bad
  // data and the console has to surface it rather than quietly round it away.
  if (random() < 0.025) {
    splits[0] = { ...splits[0], percent: splits[0].percent + 5 };
  }

  return splits.filter((split) => split.percent > 0);
}

export const DATASET_SIZE = 4800;
export const DEFAULT_SEED = 20260722;

export function generateRecords(
  count = DATASET_SIZE,
  seed = DEFAULT_SEED,
): RightsRecord[] {
  const random = createRandom(seed);
  const records: RightsRecord[] = [];

  for (let i = 0; i < count; i += 1) {
    const title = `${pick(random, ADJECTIVES)} ${pick(random, NOUNS)}`;
    const artist =
      random() < 0.75
        ? `${pick(random, ARTIST_FIRST)} ${pick(random, ARTIST_LAST)}`
        : `The ${pick(random, NOUNS)} ${pick(random, BAND_SUFFIX)}`;
    const label = pick(random, LABELS);
    const publisher = pick(random, PUBLISHERS);
    const rightType = pick(random, RIGHT_TYPES) as RightType;
    const status = weightedStatus(random);
    const effectiveFrom = isoDate(random, 2016, 2025);
    const openEnded = random() < 0.45;

    records.push({
      id: `RC-${pad(i + 1, 5)}`,
      isrc: `GB${String.fromCharCode(65 + Math.floor(random() * 26))}${String.fromCharCode(65 + Math.floor(random() * 26))}${pad(20 + Math.floor(random() * 10), 2)}${pad(Math.floor(random() * 100000), 5)}`,
      iswc: `T-${pad(Math.floor(random() * 1000000000), 9)}-${Math.floor(random() * 10)}`,
      title,
      artist,
      label,
      publisher,
      rightType,
      status,
      territories: pickMany(
        random,
        TERRITORIES,
        1 + Math.floor(random() * 5),
      ) as Territory[],
      splits: buildSplits(random, publisher, label),
      effectiveFrom,
      effectiveTo: openEnded ? null : isoDate(random, 2026, 2032),
      lastReviewedAt: isoDate(random, 2025, 2026),
      streams30d: Math.floor(random() ** 3 * 42_000_000) + 1200,
      disputeId: null,
    });
  }

  return records;
}

function weightedStatus(random: () => number): ClearanceStatus {
  const roll = random();
  if (roll < 0.54) return 'CLEARED';
  if (roll < 0.74) return 'PENDING';
  if (roll < 0.85) return 'RESTRICTED';
  if (roll < 0.93) return 'EXPIRED';
  return 'DISPUTED';
}

const PRIORITIES: DisputePriority[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const STAGE_SPREAD: DisputeStage[] = [
  'INTAKE',
  'INTAKE',
  'EVIDENCE',
  'EVIDENCE',
  'EVIDENCE',
  'REVIEW',
  'REVIEW',
  'RESOLUTION',
  'CLOSED',
];

/**
 * Build disputes attached to records already marked DISPUTED, and write the
 * dispute id back onto those records so the two collections stay consistent.
 */
export function generateDisputes(records: RightsRecord[], seed = DEFAULT_SEED + 7): Dispute[] {
  const random = createRandom(seed);
  const disputed = records.filter((record) => record.status === 'DISPUTED');
  const disputes: Dispute[] = [];

  disputed.forEach((record, index) => {
    const id = `DSP-${pad(index + 1, 4)}`;
    const stage = pick(random, STAGE_SPREAD);
    const openedAt = isoDate(random, 2025, 2026);
    const evidenceCount =
      stage === 'INTAKE' ? Math.floor(random() * 2) : 1 + Math.floor(random() * 4);

    const evidence: EvidenceItem[] = pickMany(
      random,
      EVIDENCE_LABELS,
      evidenceCount,
    ).map(([kind, label], i) => ({
      id: `${id}-EVI${i + 1}`,
      kind,
      label,
      addedBy: pick(random, OPERATORS),
      addedAt: openedAt,
    }));

    const timeline = [
      {
        id: `${id}-EV1`,
        at: openedAt,
        actor: 'Intake bot',
        summary: 'Dispute raised from an automated registration conflict check.',
      },
    ];

    const closed = stage === 'CLOSED';

    disputes.push({
      id,
      recordId: record.id,
      recordTitle: record.title,
      recordArtist: record.artist,
      claimant: pick(random, PUBLISHERS),
      respondent: record.label,
      reason: pick(random, DISPUTE_REASONS),
      priority: pick(random, PRIORITIES),
      stage,
      openedAt,
      withheldAmount: Math.floor(random() * 240_000) + 500,
      evidence,
      timeline,
      outcome: closed ? 'CLAIM_UPHELD' : null,
      rationale: closed
        ? 'Registration extract confirmed the claimant share. Splits amended and back royalties released.'
        : null,
    });

    record.disputeId = id;
  });

  return disputes;
}
