import test from 'node:test'
import assert from 'node:assert/strict'
import { safeImport, serializeStore } from '../src/db.ts'

test('legacy JSON backups still import without the optional recommendation field', () => {
  const backup = {
    products: [{ id: 'product-1', name: 'Saved offering' }],
    prospects: [{ id: 'prospect-1', name: 'Saved prospect', company: 'Saved company', stage: 'Potential' }],
    campaigns: [{ id: 'campaign-1', name: 'Saved campaign', productId: 'product-1', countries: ['Nigeria'] }],
    drafts: [], sales: [], researchBatches: [], researchLeads: [], conversations: [], settings: { provider: 'ChatGPT' },
  }
  const imported = safeImport(backup)
  assert.equal(imported.products[0].name, 'Saved offering')
  assert.equal(imported.prospects[0].company, 'Saved company')
  assert.equal(imported.campaigns[0].countries[0], 'Nigeria')
  assert.equal(imported.prospects[0].offeringRecommendations, undefined)
  assert.deepEqual(imported.audienceFindings, [])
  assert.deepEqual(imported.opportunities, [])
  assert.deepEqual(imported.productCharters, [])
  assert.equal(imported.foundationProfile, undefined)
})

test('optional foundationProfile accepts absent and undefined values but rejects malformed values', () => {
  const base = { products: [], prospects: [], drafts: [], sales: [], campaigns: [] }
  assert.equal(safeImport(base).foundationProfile, undefined)
  const explicitUndefined = safeImport({ ...base, foundationProfile: undefined })
  assert.equal(explicitUndefined.foundationProfile, undefined)
  const valid = safeImport({ ...base, foundationProfile: { id: 'profile-1', entries: [] } })
  assert.equal(valid.foundationProfile.id, 'profile-1')
  for (const invalid of [null, 'profile', 12, [], {}, { id: 'profile-1', entries: 'not-a-list' }, { id: '', entries: [] }]) {
    assert.throws(() => safeImport({ ...base, foundationProfile: invalid }), /foundationProfile/)
  }
})

const completeWorkspace = () => ({
  products: [{ id: 'product-1', name: 'Planner', description: 'A planner', price: '10', url: '', audience: 'Studios', problem: 'Planning', characteristics: '', createdAt: '2026-01-01' }],
  prospects: [{ id: 'prospect-1', name: 'Ari', company: 'Studio', country: 'Nigeria', email: 'ari@example.test', emailSource: 'https://example.test/contact', evidence: 'Public service evidence', productId: 'product-1', stage: 'Qualified', notes: '', createdAt: '2026-01-02' }],
  drafts: [{ id: 'draft-1', prospectId: 'prospect-1', subject: 'Hello', message: 'Message', status: 'Sent', sentAt: '2026-01-03', response: '', followUpDue: '', followUpDone: false, createdAt: '2026-01-02', gmailMessageId: 'message-1', gmailThreadId: 'thread-1' }],
  sales: [{ id: 'sale-1', productId: 'product-1', prospectId: 'prospect-1', amount: '10', currency: 'USD', date: '2026-01-03', source: 'Selar', notes: '' }],
  campaigns: [{ id: 'campaign-1', name: 'Nigeria', productId: 'product-1', countries: ['Nigeria'], target: 10, createdAt: '2026-01-01' }],
  researchBatches: [], researchLeads: [], conversations: [], settings: { provider: 'ChatGPT' },
  foundationProfile: { id: 'foundation-1', entries: [
    ...['demonstrated-skill', 'demonstrated-experience', 'knowledge', 'practical-ability', 'past-work', 'example', 'problem-understood', 'interest', 'development-goal', 'constraint', 'preferred-working-method', 'available-resource'].map((kind, index) => ({ id: `entry-${index + 1}`, kind, title: kind, description: `${kind} details`, examples: [], sourceUrls: [], createdAt: '2026-01-01', updatedAt: '2026-01-01' })),
  ], createdAt: '2026-01-01', updatedAt: '2026-01-01' },
  audienceFindings: [{ id: 'finding-1', audience: 'Studios', problem: 'Planning', details: 'Publicly described', origin: 'public-evidence', sourceUrls: ['https://example.test'], observedAt: '2026-01-01', feedbackContext: '', uncertainty: 'May not be widespread', createdAt: '2026-01-01', updatedAt: '2026-01-01', evidenceRecords: [
    { id: 'evidence-public', origin: 'public-evidence', evidence: 'Public discussion mentions planning friction.', sourceUrls: ['https://example.test/discussion'], context: 'Forum post', observedAt: '2026-01-04', uncertainty: 'One public discussion', createdAt: '2026-01-04', updatedAt: '2026-01-04' },
    { id: 'evidence-customer', origin: 'customer-feedback', evidence: 'A studio owner described manual planning.', sourceUrls: [], context: 'Interview with one owner', observedAt: '2026-01-05', uncertainty: 'Single interview', createdAt: '2026-01-05', updatedAt: '2026-01-05' },
    { id: 'evidence-assumption', origin: 'user-assumption', evidence: 'Small studios may need a reusable plan.', sourceUrls: [], context: 'Jesse assumption', observedAt: '2026-01-06', uncertainty: 'Not yet tested' },
    { id: 'evidence-ai', origin: 'ai-suggestion', evidence: 'Explore a lightweight planning checklist.', sourceUrls: [], context: 'AI brainstorm', observedAt: '2026-01-07', uncertainty: 'Suggestion only' },
  ] }],
  opportunities: [{ id: 'opportunity-1', title: 'Planning tool', summary: '', foundationEntryIds: ['entry-1'], audienceFindingIds: ['finding-1'], relationshipExplanation: 'Relevant', evidenceNotes: [], uncertainty: 'Limited sample', unresolvedQuestions: ['Would they use it?'], validationNotes: '', status: 'Testing', createdAt: '2026-01-01', updatedAt: '2026-01-01' }],
  productCharters: [{ id: 'charter-1', title: 'Planning toolkit', opportunityId: 'opportunity-1', productId: 'product-1', format: { kind: 'toolkit', label: 'Toolkit' }, audience: 'Studios', problem: 'Planning', outcome: 'Clear plans', scope: 'Template', exclusions: '', prerequisites: [], deliverySteps: [], assumptions: [], risks: [], successMeasures: [], approvalStatus: 'Draft', outline: [], modules: [], developmentTasks: [{ id: 'task-1', title: 'Draft template', description: '', status: 'Not started', dueDate: '', order: 0 }], attachmentRefs: [{ id: 'ref-1', label: 'Notes', uri: 'file:///local/notes.md' }], createdAt: '2026-01-01', updatedAt: '2026-01-01' }],
})

test('complete workspace backup export/import preserves all collections and IDs', () => {
  const before = safeImport(completeWorkspace())
  const after = safeImport(JSON.parse(serializeStore(before)))
  for (const key of ['products', 'prospects', 'drafts', 'sales', 'campaigns', 'researchBatches', 'researchLeads', 'conversations', 'audienceFindings', 'opportunities', 'productCharters']) {
    assert.deepEqual(after[key], before[key], `${key} should round-trip unchanged`)
  }
  assert.deepEqual(after.foundationProfile, before.foundationProfile)
  assert.deepEqual(after.audienceFindings, before.audienceFindings)
  assert.equal(after.foundationProfile.entries.find(entry => entry.kind === 'available-resource').id, 'entry-12')
  assert.deepEqual(after.foundationProfile.entries.map(entry => entry.id), before.foundationProfile.entries.map(entry => entry.id))
})

test('foundation categories remain distinct and available resources are accepted', () => {
  const imported = safeImport(completeWorkspace())
  assert.deepEqual(imported.foundationProfile.entries.map(entry => entry.kind), ['demonstrated-skill', 'demonstrated-experience', 'knowledge', 'practical-ability', 'past-work', 'example', 'problem-understood', 'interest', 'development-goal', 'constraint', 'preferred-working-method', 'available-resource'])
})

test('multiple audience evidence records retain their separate origins and details', () => {
  const finding = safeImport(completeWorkspace()).audienceFindings[0]
  assert.deepEqual(finding.evidenceRecords.map(record => record.origin), ['public-evidence', 'customer-feedback', 'user-assumption', 'ai-suggestion'])
  assert.deepEqual(finding.evidenceRecords.map(record => record.id), ['evidence-public', 'evidence-customer', 'evidence-assumption', 'evidence-ai'])
  assert.equal(finding.evidenceRecords[0].sourceUrls[0], 'https://example.test/discussion')
  assert.equal(finding.evidenceRecords[1].context, 'Interview with one owner')
  assert.equal(finding.evidenceRecords[2].observedAt, '2026-01-06')
  assert.equal(finding.evidenceRecords[3].uncertainty, 'Suggestion only')
})

test('legacy audience findings remain readable without changing their IDs or fields', () => {
  const legacy = { ...completeWorkspace().audienceFindings[0] }
  delete legacy.evidenceRecords
  const imported = safeImport({ ...completeWorkspace(), audienceFindings: [legacy] })
  assert.equal(imported.audienceFindings[0].id, 'finding-1')
  assert.equal(imported.audienceFindings[0].details, legacy.details)
  assert.equal(imported.audienceFindings[0].origin, legacy.origin)
  assert.equal(Object.hasOwn(imported.audienceFindings[0], 'evidenceRecords'), false)
})

test('malformed audience evidence records are rejected with their record path', () => {
  const base = completeWorkspace()
  const replaceRecords = evidenceRecords => ({ ...base, audienceFindings: [{ ...base.audienceFindings[0], evidenceRecords }] })
  assert.throws(() => safeImport(replaceRecords([{ origin: 'public-evidence', evidence: 'Missing ID' }])), /evidenceRecords\[0\]\.id is required/)
  assert.throws(() => safeImport(replaceRecords([{ id: 'e-1', origin: 'invented', evidence: 'Bad origin' }])), /evidenceRecords\[0\]\.origin.*invalid/)
  assert.throws(() => safeImport(replaceRecords([{ id: 'e-1', origin: 'public-evidence', evidence: 'Evidence', sourceUrls: 'not-a-list' }])), /evidenceRecords\[0\]\.sourceUrls.*list/)
  assert.throws(() => safeImport({ ...base, audienceFindings: [{ ...base.audienceFindings[0], evidenceRecords: {} }] }), /evidenceRecords must be a list/)
})

test('new optional collections are preserved and missing collections remain legacy-compatible', () => {
  const imported = safeImport(completeWorkspace())
  assert.equal(imported.foundationProfile.entries[0].id, 'entry-1')
  assert.equal(imported.audienceFindings[0].origin, 'public-evidence')
  assert.equal(imported.opportunities[0].status, 'Testing')
  assert.equal(imported.productCharters[0].developmentTasks[0].id, 'task-1')
  const legacy = completeWorkspace()
  delete legacy.foundationProfile
  delete legacy.audienceFindings
  delete legacy.opportunities
  delete legacy.productCharters
  const old = safeImport(legacy)
  assert.equal(old.foundationProfile, undefined)
  assert.deepEqual(old.audienceFindings, [])
  assert.deepEqual(old.opportunities, [])
  assert.deepEqual(old.productCharters, [])
})

test('malformed optional collections and new records are reported, not emptied', () => {
  const malformedCollection = { ...completeWorkspace(), opportunities: 'not-a-list' }
  assert.throws(() => safeImport(malformedCollection), /opportunities.*list/i)
  const missingId = { ...completeWorkspace(), audienceFindings: [{ origin: 'public-evidence' }] }
  assert.throws(() => safeImport(missingId), /audienceFindings\[0\]\.id is required/)
  const badOrigin = { ...completeWorkspace(), audienceFindings: [{ ...completeWorkspace().audienceFindings[0], origin: 'guess' }] }
  assert.throws(() => safeImport(badOrigin), /audienceFindings\[0\]\.origin.*invalid/i)
  const badStatus = { ...completeWorkspace(), opportunities: [{ ...completeWorkspace().opportunities[0], status: 'Validated automatically' }] }
  assert.throws(() => safeImport(badStatus), /opportunities\[0\]\.status.*invalid/i)
})
