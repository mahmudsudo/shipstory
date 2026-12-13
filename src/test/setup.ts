import { cleanup } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'

// Vitest does not enable global hooks by default, so register cleanup explicitly.
afterEach(() => {
  cleanup()
})
