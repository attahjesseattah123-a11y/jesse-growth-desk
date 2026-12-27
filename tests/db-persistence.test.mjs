import test from 'node:test'
import assert from 'node:assert/strict'
import { loadStore, saveStore, persistWorkspaceIfLoaded, createInitialStore, safeImport, serializeStore, WorkspaceLoadError } from '../src/db.ts'

function installIndexedDB({ existing = true, main, readFailure = false, writeFailure = '' } = {}) {
  const previous = globalThis.indexedDB
  const stateStores = new Set(existing ? ['state'] : [])
  const metrics = { puts: 0, saved: undefined }
  const database = {
    objectStoreNames: { contains: name => stateStores.has(name) },
    createObjectStore(name) { stateStores.add(name); return {} },
    close() {},
    transaction() {
      const tx = { error: null, oncomplete: null, onerror: null, onabort: null }
      tx.objectStore = () => ({
        get() {
          const request = { result: undefined, error: null, onsuccess: null, onerror: null }
          queueMicrotask(() => {
            if (readFailure) {
              request.error = new Error('fixture read failed')
              request.onerror?.()
            } else {
              request.result = main
              request.onsuccess?.()
            }
          })
          return request
        },
        put(value, key) {
          metrics.puts += 1
          if (!writeFailure) metrics.saved = { value, key }
          queueMicrotask(() => {
            if (writeFailure === 'abort') {
              tx.error = new Error('fixture transaction aborted')
              tx.onabort?.()
            } else if (writeFailure === 'error') {
              tx.error = new Error('fixture transaction failed')
              tx.onerror?.()
            } else tx.oncomplete?.()
          })
        },
      })
      return tx
    },
  }
  globalThis.indexedDB = {
    open() {
      const request = { result: database, error: null, onupgradeneeded: null, onsuccess: null, onerror: null, onblocked: null }
      queueMicrotask(() => {
        if (!existing) request.onupgradeneeded?.({ oldVersion: 0 })
        request.onsuccess?.()
      })
      return request
    },
  }
  return { metrics, restore() { globalThis.indexedDB = previous } }
}

test('fresh IndexedDB initializes, but an existing database with no main record requires recovery', async () => {
  const fresh = installIndexedDB({ existing: false })
  try {
    const store = await loadStore()
    assert.deepEqual(store.products, [])
    assert.deepEqual(store.opportunities, [])
  } finally { fresh.restore() }

  const existing = installIndexedDB({ existing: true })
  try {
    await assert.rejects(loadStore(), error => error instanceof WorkspaceLoadError && error.code === 'missing-main')
    assert.equal(existing.metrics.puts, 0)
  } finally { existing.restore() }
})

test('existing workspaces with an own undefined foundationProfile load as profile-less', async () => {
  const legacyStore = createInitialStore()
  assert.equal(Object.hasOwn(legacyStore, 'foundationProfile'), true)
  assert.equal(legacyStore.foundationProfile, undefined)
  const fixture = installIndexedDB({ existing: true, main: legacyStore })
  try {
    const loaded = await loadStore()
    assert.equal(loaded.foundationProfile, undefined)
    assert.equal(fixture.metrics.puts, 0)
  } finally { fixture.restore() }
})

test('legacy backup import, serialization, persistence, and reload preserve workspace records', async () => {
  const backup = { products: [{ id: 'legacy-product', name: 'Saved product' }], prospects: [], drafts: [], sales: [], campaigns: [] }
  const imported = safeImport(backup)
  const serialized = JSON.stringify(JSON.parse(serializeStore(imported)))
  const persistedFixture = installIndexedDB({ existing: true, main: undefined })
  let saved
  try {
    await saveStore(JSON.parse(serialized))
    saved = persistedFixture.metrics.saved.value
    assert.equal(saved.products[0].id, 'legacy-product')
  } finally { persistedFixture.restore() }
  const reloadFixture = installIndexedDB({ existing: true, main: saved })
  try {
    const restored = await loadStore()
    assert.equal(restored.products[0].id, 'legacy-product')
    assert.equal(restored.foundationProfile, undefined)
    assert.equal(reloadFixture.metrics.puts, 0)
  } finally { reloadFixture.restore() }
})

test('invalid Foundation profile validation rejects without writing IndexedDB', async () => {
  const malformed = { ...createInitialStore(), foundationProfile: null }
  const fixture = installIndexedDB({ existing: true, main: malformed })
  try {
    await assert.rejects(loadStore(), error => error instanceof WorkspaceLoadError && error.code === 'invalid-workspace' && /foundationProfile must be an object/.test(error.message))
    assert.equal(fixture.metrics.puts, 0)
  } finally { fixture.restore() }
})

test('IndexedDB read failure rejects and loaded-workspace guard does not write an empty store', async () => {
  const fixture = installIndexedDB({ existing: true, main: createInitialStore(), readFailure: true })
  try {
    await assert.rejects(loadStore(), error => error instanceof WorkspaceLoadError && error.code === 'read-failed')
    let persisted = false
    assert.equal(persistWorkspaceIfLoaded(null, async () => { persisted = true }), undefined)
    await Promise.resolve()
    assert.equal(persisted, false)
    assert.equal(fixture.metrics.puts, 0)
  } finally { fixture.restore() }
})

test('failed IndexedDB writes and transaction aborts reject to the caller', async () => {
  for (const failure of ['error', 'abort']) {
    const fixture = installIndexedDB({ existing: true, main: createInitialStore(), writeFailure: failure })
    try {
      await assert.rejects(saveStore(createInitialStore()), failure === 'abort' ? /aborted/ : /could not save/i)
      assert.equal(fixture.metrics.puts, 1)
    } finally { fixture.restore() }
  }
})
