import { describe, expect, it } from 'vitest'
import { deriveKey, open, seal } from '../vault'

const salt = new Uint8Array(32).fill(7)

describe('coffre hors connexion — chiffrement', () => {
  it('chiffre puis déchiffre, et le texte clair n’apparaît pas', async () => {
    const k = await deriveKey('Mot2Passe!', salt, 1000)
    const data = new TextEncoder().encode('constat : extincteurs périmés')
    const s = await seal(k, data, 'q:1')
    expect(new TextDecoder().decode(new Uint8Array(s.ct))).not.toContain('extincteurs')
    expect(new TextDecoder().decode(await open(k, s, 'q:1'))).toBe('constat : extincteurs périmés')
  })
  it('refuse un mauvais mot de passe', async () => {
    const s = await seal(await deriveKey('bon', salt, 1000), new TextEncoder().encode('x'), 'a')
    await expect(open(await deriveKey('mauvais', salt, 1000), s, 'a')).rejects.toBeTruthy()
  })
  it('lie chaque entrée à son nom : un contenu déplacé est rejeté', async () => {
    const k = await deriveKey('pw', salt, 1000)
    const s = await seal(k, new TextEncoder().encode('x'), 'patches')
    await expect(open(k, s, 'q:autre')).rejects.toBeTruthy()
  })
  it('deux chiffrements du même contenu diffèrent (IV aléatoire)', async () => {
    const k = await deriveKey('pw', salt, 1000)
    const a = await seal(k, new TextEncoder().encode('x')), b = await seal(k, new TextEncoder().encode('x'))
    expect(Array.from(a.iv)).not.toEqual(Array.from(b.iv))
  })
})
