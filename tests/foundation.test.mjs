import test from 'node:test'
import assert from 'node:assert/strict'
import {
  FOUNDATION_ENTRY_KINDS,
  createFoundationEntryRecord,
  createFoundationProfile,
  updateFoundationEntryRecord,
  upsertFoundationProfileEntry,
  setFoundationEntryArchived,
  isFoundationEntryArchived,
  persistFoundationStore,
  safeImport,
  serializeStore,
} from '../src/db.ts'

const emptyWorkspace = overrides => safeImport({
  products: [], prospects: [], drafts: [], sales: [], campaigns: [],
  researchBatches: [], researchLeads: [], conversations: [], settings: { provider: 'ChatGPT' },
  ...overrides,
})
const entry = (id, additions = {}) => ({
  id, kind: 'demonstrated-skill', title: `Entry ${id}`, description: 'Saved description',
  examples: ['A saved example'], sourceUrls: ['https://example.test/source'],
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
  ...additions,
})

test('all Foundation entry categories are supported by the strict backup validator', () => {
  assert.deepEqual(FOUNDATION_ENTRY_KINDS, [
    'demonstrated-skill', 'demonstrated-experience', 'knowledge', 'practical-ability',
    'past-work', 'example', 'problem-understood', 'interest', 'development-goal',
    'constraint', 'preferred-working-method', 'available-resource',
  ])
  const imported = emptyWorkspace({ foundationProfile: { id: 'profile-1', entries: FOUNDATION_ENTRY_KINDS.map((kind, i) => entry(`entry-${i}`, { kind })) } })
  assert.deepEqual(imported.foundationProfile.entries.map(item => item.kind), FOUNDATION_ENTRY_KINDS)
})

test('new entries receive the supplied stable ID and timestamps; missing profiles initialize with a stable ID', () => {
  const created = createFoundationEntryRecord({ kind: 'available-resource', title: 'Laptop', description: 'Work device', examples: ['Laptop model'], sourceUrls: [] }, { id: 'entry-new', now: '2026-02-01T12:00:00.000Z' })
  assert.equal(created.id, 'entry-new')
  assert.equal(created.createdAt, '2026-02-01T12:00:00.000Z')
  assert.equal(created.updatedAt, created.createdAt)
  const profile = createFoundationProfile(created, { id: 'profile-new', now: created.createdAt })
  assert.equal(profile.id, 'profile-new')
  assert.deepEqual(profile.entries, [created])
  assert.equal(emptyWorkspace().foundationProfile, undefined)
  const initialized = upsertFoundationProfileEntry(undefined, created, { profileId: 'profile-created', now: created.createdAt })
  assert.equal(initialized.id, 'profile-created')
  const extended = upsertFoundationProfileEntry(initialized, entry('second'), { now: '2026-02-02T12:00:00.000Z' })
  assert.equal(extended.id, initialized.id)
  assert.equal(extended.entries.length, 2)
})

test('editing preserves IDs and creation date and changes only the selected entry', () => {
  const first = entry('first')
  const second = entry('second', { archived: true, customNote: 'Keep me' })
  const result = updateFoundationEntryRecord([first, second], 'first', {
    kind: 'demonstrated-experience', title: 'Updated title', description: 'Updated details', examples: ['New example'], sourceUrls: [],
  }, '2026-03-01T00:00:00.000Z')
  assert.equal(result[0].id, 'first')
  assert.equal(result[0].createdAt, first.createdAt)
  assert.equal(result[0].updatedAt, '2026-03-01T00:00:00.000Z')
  assert.equal(result[0].title, 'Updated title')
  assert.deepEqual(result[1], second)
  const savedProfile = { id: 'profile-stable', entries: [first, second], createdAt: '2025-01-01', updatedAt: '2026-01-01' }
  const nextProfile = upsertFoundationProfileEntry(savedProfile, { ...first, title: 'Profile edit' }, { now: '2026-03-02T00:00:00.000Z' })
  assert.equal(nextProfile.id, savedProfile.id)
  assert.deepEqual(nextProfile.entries[1], second)
  assert.equal(nextProfile.entries[0].createdAt, first.createdAt)
})

test('archiving and restoring preserve entry identity and content', () => {
  const original = entry('keep', { customNote: 'Unrelated metadata' })
  const archived = setFoundationEntryArchived([original], 'keep', true, '2026-04-01T00:00:00.000Z')[0]
  assert.equal(isFoundationEntryArchived(archived), true)
  assert.equal(archived.id, original.id)
  assert.equal(archived.title, original.title)
  assert.equal(archived.customNote, original.customNote)
  const restored = setFoundationEntryArchived([archived], 'keep', false, '2026-04-02T00:00:00.000Z')[0]
  assert.equal(isFoundationEntryArchived(restored), false)
  assert.equal(restored.id, original.id)
  assert.equal(restored.description, original.description)
  assert.equal(restored.customNote, original.customNote)
})

test('legacy entries without archived remain active and malformed archive values are rejected', () => {
  const legacy = entry('legacy')
  const imported = emptyWorkspace({ foundationProfile: { id: 'profile-1', entries: [legacy] } })
  assert.equal(Object.hasOwn(imported.foundationProfile.entries[0], 'archived'), false)
  assert.equal(isFoundationEntryArchived(imported.foundationProfile.entries[0]), false)
  assert.throws(() => emptyWorkspace({ foundationProfile: { id: 'profile-1', entries: [entry('bad', { archived: 'yes' })] } }), /foundationProfile\.entries\[0\]\.archived must be a boolean/)
  assert.throws(() => emptyWorkspace({ foundationProfile: { id: 'profile-1', entries: [entry('undefined', { archived: undefined })] } }), /foundationProfile\.entries\[0\]\.archived must be a boolean/)
})

test('backup export/import preserves Foundation entry IDs, fields, and archive state', () => {
  const workspace = emptyWorkspace({ foundationProfile: { id: 'profile-1', createdAt: '2026-01-01', updatedAt: '2026-02-01', entries: [entry('active'), entry('archived', { archived: true })] } })
  const restored = safeImport(JSON.parse(serializeStore(workspace)))
  assert.deepEqual(restored.foundationProfile, workspace.foundationProfile)
  assert.deepEqual(restored.foundationProfile.entries.map(item => item.id), ['active', 'archived'])
  assert.equal(restored.foundationProfile.entries[1].archived, true)
})

test('failed persistence rejects and cannot be mistaken for a confirmed save', async () => {
  const workspace = emptyWorkspace()
  let confirmed = false
  const pending = persistFoundationStore(workspace, async () => { throw new Error('controlled IndexedDB failure') })
    .then(() => { confirmed = true })
  await assert.rejects(pending, /controlled IndexedDB failure/)
  assert.equal(confirmed, false)
})
