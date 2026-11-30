import { describe, expect, it } from 'vitest'
import { fmtFCFA, fmtPct } from '../format'

describe('format', () => {
  it('affiche « À compléter » pour une donnée absente mais pas pour zéro', () => {
    expect(fmtFCFA(null)).toBe('À compléter')
    expect(fmtFCFA(0)).not.toBe('À compléter')
  })
  it('formate un pourcentage à 2 décimales', () => {
    expect(fmtPct(-12.2)).toContain('12,20')
  })
})
