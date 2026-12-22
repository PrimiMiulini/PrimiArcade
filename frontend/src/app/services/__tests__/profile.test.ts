import { afterEach, describe, expect, it } from 'vitest'
import { account } from '../account'
import { playerLabel, profile } from '../profile'

describe('playerLabel', () => {
  afterEach(() => {
    account.token = null
    account.user = null
    profile.displayName = ''
  })

  it('is "Guest" until the player picks a name', () => {
    expect(playerLabel()).toBe('Guest')
    profile.displayName = 'Budi'
    expect(playerLabel()).toBe('Budi')
  })

  it('follows the signed-in account and goes back after signing out', () => {
    profile.displayName = 'Budi'
    account.token = 'tok'
    account.user = { id: 1, username: 'axel', displayName: 'axel' }
    expect(playerLabel()).toBe('axel')
    account.token = null
    account.user = null
    expect(playerLabel()).toBe('Budi')
  })
})
