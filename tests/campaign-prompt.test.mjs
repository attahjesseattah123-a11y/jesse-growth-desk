import test from 'node:test'
import assert from 'node:assert/strict'
import { buildWorkbenchPrompt } from '../src/aiPrompt.ts'

const commonOffering = { id: 'offering-a', name: 'Workshop A', description: 'A workshop description', audience: 'Independent studios', problem: 'Organising project work', characteristics: 'Small teams', url: 'https://example.test/workshop' }

test('research prompt follows the selected campaign product and country context', () => {
  const campaignA = { id: 'a', name: 'Nigeria campaign', productId: commonOffering.id, offeringIds: [commonOffering.id], countries: ['Nigeria'], prospectCategories: ['design studios'], targetAudience: 'Independent studios' }
  const campaignB = { ...campaignA, id: 'b', name: 'Ghana campaign', countries: ['Ghana'] }
  const a = buildWorkbenchPrompt({ task: 'Prospect research', campaign: campaignA, product: commonOffering, offerings: [commonOffering], dailyTarget: 10 })
  const b = buildWorkbenchPrompt({ task: 'Prospect research', campaign: campaignB, product: commonOffering, offerings: [commonOffering], dailyTarget: 10 })
  assert.match(a, /CAMPAIGN\nName: Nigeria campaign\nTarget countries: Nigeria/)
  assert.match(a, /Name: Workshop A/)
  assert.match(a, /up to 10 relevant prospects/)
  assert.match(b, /CAMPAIGN\nName: Ghana campaign\nTarget countries: Ghana/)
  assert.doesNotMatch(b, /Target countries: Nigeria/)
})
