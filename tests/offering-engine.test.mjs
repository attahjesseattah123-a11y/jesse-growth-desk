import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeSavedRecommendations, preparePersonalizedEmail, recommendOfferings } from '../src/offeringEngine.ts'

const offering = {
  id: 'offering-demo', name: 'Invoice Skills Workshop', offeringType: 'training-education',
  description: 'A practical bookkeeping workshop for freelance designers.',
  audience: 'Freelance designers', problem: 'Organising client invoices and payment records',
  characteristics: 'Independent creative professionals', featuresBenefits: 'Clear invoice tracking',
  archived: false,
}
const prospect = { id: 'prospect-demo', name: 'Sample Contact', company: 'Sample Studio', country: 'Nigeria', email: '', emailSource: '', evidence: 'Public profile describes freelance design work.', productId: '', stage: 'Potential', notes: '', createdAt: '' }
const research = [{ id: 'lead-demo', approvedProspectId: prospect.id, relevanceEvidence: 'Public service page describes freelance designers and client invoice administration.', relevanceSources: ['https://example.test/services'], recentActivityEvidence: 'A dated public article discusses the studio’s new client billing guide.', recentActivitySources: ['https://example.test/news'], website: 'https://example.test' }]

test('recommends an offering only when saved public evidence overlaps with it', () => {
  const result = recommendOfferings(prospect, [offering], research)
  assert.equal(result.length, 1)
  assert.deepEqual(result[0].sourceUrls, ['https://example.test/services'])
  assert.match(result[0].problemOrNeed, /does not establish/i)
  assert.match(result[0].uncertainties.join(' '), /purchase intention/i)
})

test('returns no recommendation without cited evidence or a meaningful match', () => {
  assert.deepEqual(recommendOfferings(prospect, [offering], []), [])
  assert.deepEqual(recommendOfferings(prospect, [{ ...offering, description: 'Mountain climbing equipment', audience: 'Rock climbers', problem: 'Climbing safety' }], research), [])
  const industryOnly = [{ ...research[0], relevanceEvidence: 'Public page describes freelance designers.' }]
  assert.deepEqual(recommendOfferings(prospect, [offering], industryOnly), [])
})

test('prepares an editable evidence-linked draft and refuses uncited evidence', () => {
  const recommendation = recommendOfferings(prospect, [offering], research)[0]
  const draft = preparePersonalizedEmail(prospect, offering, recommendation, research, [], 'Consultative')
  assert.match(draft.subject, /Invoice Skills Workshop/)
  assert.match(draft.message, /Public service page describes freelance designers/)
  assert.match(draft.message, /https:\/\/example\.test\/services/)
  assert.match(draft.message, /I don’t know whether that is a current priority/)
  assert.ok(draft.warning)
  assert.ok(preparePersonalizedEmail(prospect, offering, recommendation, [], [], 'Consultative').warning)
})

test('ignores malformed or non-web recommendation source links', () => {
  const unsafe = { offeringId: 'x', offeringName: 'Example', supportingEvidence: ['Evidence'], sourceUrls: ['javascript:alert(1)', 'https://example.test/source'], confidence: 'Strong' }
  assert.deepEqual(normalizeSavedRecommendations([unsafe])[0].sourceUrls, ['https://example.test/source'])
  assert.deepEqual(normalizeSavedRecommendations({ unexpected: true }), [])
})

test('follow-up writing uses the saved incoming message and conversation subject', () => {
  const recommendation = recommendOfferings(prospect, [offering], research)[0]
  const conversations = [{ prospectId: prospect.id, messages: [{ direction: 'incoming', subject: 'Billing guide', content: 'Could you share a short outline?', messageDate: '2026-01-02' }] }]
  const draft = preparePersonalizedEmail(prospect, offering, recommendation, research, conversations, 'Follow-up')
  assert.equal(draft.subject, 'Re: Billing guide')
  assert.match(draft.message, /You mentioned: “Could you share a short outline\?”/)
})
