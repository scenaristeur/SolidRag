import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  addUrl,
  createSolidDataset,
  createThing,
  getStringNoLocale,
  getThing,
  getUrlAll,
  setStringNoLocale,
  setThing
} from '@inrupt/solid-client'
import {
  addFriendToProfile,
  addSkillToProfile,
  removeFriendFromProfile,
  removeSkillFromProfile,
  renameSkillInProfile
} from './profileEdit'

const mocks = vi.hoisted(() => ({
  getSolidDataset: vi.fn(),
  saveSolidDatasetAt: vi.fn(),
  isMockMode: vi.fn(),
  session: { fetch: vi.fn() }
}))

vi.mock('@inrupt/solid-client', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    getSolidDataset: mocks.getSolidDataset,
    saveSolidDatasetAt: mocks.saveSolidDatasetAt
  }
})

vi.mock('./solid', () => ({
  isMockMode: mocks.isMockMode,
  session: mocks.session,
  publicFetch: vi.fn()
}))

const PROFILE_URL = 'https://alice.example.com/profile/card'
const WEB_ID = `${PROFILE_URL}#me`
const BOB = 'https://bob.example.com/profile/card#me'
const CAROL = 'https://carol.example.com/profile/card#me'
const FOAF_NAME = 'http://xmlns.com/foaf/0.1/name'
const FOAF_KNOWS = 'http://xmlns.com/foaf/0.1/knows'
const SCHEMA_NAME = 'http://schema.org/name'
const SCHEMA_SKILLS = 'http://schema.org/skills'
const SOLID_PUBLIC_ID = 'http://www.w3.org/ns/solid/terms#publicId'

function makeProfileDataset ({ knows = [BOB], skills = [] } = {}) {
  let person = createThing({ url: WEB_ID })
  person = setStringNoLocale(person, FOAF_NAME, 'Alice')
  for (const friend of knows) {
    person = addUrl(person, FOAF_KNOWS, friend)
  }

  let dataset = setThing(createSolidDataset(), person)

  for (const skill of skills) {
    const skillUrl = `${PROFILE_URL}#skill-${skill.id}`
    let skillThing = createThing({ url: skillUrl })

    if (skill.publicId) {
      skillThing = addUrl(skillThing, SOLID_PUBLIC_ID, skill.publicId)
      const publicIdThing = setStringNoLocale(
        createThing({ url: skill.publicId }),
        SCHEMA_NAME,
        skill.name
      )
      dataset = setThing(dataset, publicIdThing)
    } else {
      skillThing = setStringNoLocale(skillThing, SCHEMA_NAME, skill.name)
    }

    dataset = setThing(dataset, skillThing)
    person = addUrl(person, SCHEMA_SKILLS, skillUrl)
  }

  return setThing(dataset, person)
}

function savedPerson () {
  const savedDataset = mocks.saveSolidDatasetAt.mock.calls[0][1]
  return {
    dataset: savedDataset,
    person: getThing(savedDataset, WEB_ID)
  }
}

describe('édition du profil WebID', () => {
  beforeEach(() => {
    mocks.getSolidDataset.mockReset()
    mocks.saveSolidDatasetAt.mockReset()
    mocks.isMockMode.mockReset()
    mocks.isMockMode.mockReturnValue(false)
    mocks.session.fetch.mockReset()
  })

  it('ajoute un ami avec foaf:knows', async () => {
    const dataset = makeProfileDataset()
    mocks.getSolidDataset.mockResolvedValue(dataset)
    mocks.saveSolidDatasetAt.mockResolvedValue(dataset)

    await addFriendToProfile(WEB_ID, CAROL)

    const { person } = savedPerson()
    expect(getUrlAll(person, FOAF_KNOWS)).toContain(CAROL)
  })

  it('refuse un ami déjà déclaré', async () => {
    mocks.getSolidDataset.mockResolvedValue(makeProfileDataset())

    await expect(addFriendToProfile(WEB_ID, BOB))
      .rejects.toThrow(/déjà déclaré/)
    expect(mocks.saveSolidDatasetAt).not.toHaveBeenCalled()
  })

  it('refuse un WebID invalide', async () => {
    await expect(addFriendToProfile(WEB_ID, 'pas-un-webid'))
      .rejects.toThrow(/WebID invalide/)
  })

  it('retire un ami', async () => {
    const dataset = makeProfileDataset()
    mocks.getSolidDataset.mockResolvedValue(dataset)
    mocks.saveSolidDatasetAt.mockResolvedValue(dataset)

    await removeFriendFromProfile(WEB_ID, BOB)

    const { person } = savedPerson()
    expect(getUrlAll(person, FOAF_KNOWS)).not.toContain(BOB)
  })

  it('ajoute une compétence avec son nœud schema:name', async () => {
    const dataset = makeProfileDataset()
    mocks.getSolidDataset.mockResolvedValue(dataset)
    mocks.saveSolidDatasetAt.mockResolvedValue(dataset)

    await addSkillToProfile(WEB_ID, 'JavaScript')

    const { dataset: savedDataset, person } = savedPerson()
    const refs = getUrlAll(person, SCHEMA_SKILLS)
    expect(refs).toHaveLength(1)

    const skillThing = getThing(savedDataset, refs[0])
    const publicIds = getUrlAll(skillThing, SOLID_PUBLIC_ID)
    expect(publicIds).toHaveLength(1)
    expect(publicIds[0]).toMatch(/^skill:/)
    expect(getStringNoLocale(
      getThing(savedDataset, publicIds[0]),
      SCHEMA_NAME
    )).toBe('JavaScript')
  })

  it('refuse une compétence en double', async () => {
    mocks.getSolidDataset.mockResolvedValue(makeProfileDataset({
      skills: [{ id: 'js', name: 'JavaScript' }]
    }))

    await expect(addSkillToProfile(WEB_ID, 'javascript'))
      .rejects.toThrow(/existe déjà/)
    expect(mocks.saveSolidDatasetAt).not.toHaveBeenCalled()
  })

  it('retire une compétence et son nœud', async () => {
    const dataset = makeProfileDataset({
      skills: [
        { id: 'js', name: 'JavaScript' },
        { id: 'solid', name: 'Solid' }
      ]
    })
    mocks.getSolidDataset.mockResolvedValue(dataset)
    mocks.saveSolidDatasetAt.mockResolvedValue(dataset)

    await removeSkillFromProfile(WEB_ID, 'JavaScript')

    const { dataset: savedDataset, person } = savedPerson()
    const refs = getUrlAll(person, SCHEMA_SKILLS)
    expect(refs).toHaveLength(1)
    expect(refs[0]).toContain('skill-solid')
    expect(getThing(savedDataset, `${PROFILE_URL}#skill-js`)).toBeFalsy()
  })

  it('retire aussi le nœud publicId skill:...', async () => {
    const dataset = makeProfileDataset({
      skills: [{ id: 'js', name: 'JavaScript', publicId: 'skill:js' }]
    })
    mocks.getSolidDataset.mockResolvedValue(dataset)
    mocks.saveSolidDatasetAt.mockResolvedValue(dataset)

    await removeSkillFromProfile(WEB_ID, 'JavaScript')

    const { dataset: savedDataset, person } = savedPerson()
    expect(getUrlAll(person, SCHEMA_SKILLS)).toHaveLength(0)
    expect(getThing(savedDataset, 'skill:js')).toBeFalsy()
  })

  it('renomme une compétence existante', async () => {
    const dataset = makeProfileDataset({
      skills: [{ id: 'js', name: 'JavaScript', publicId: 'skill:js' }]
    })
    mocks.getSolidDataset.mockResolvedValue(dataset)
    mocks.saveSolidDatasetAt.mockResolvedValue(dataset)

    await renameSkillInProfile(WEB_ID, 'JavaScript', 'TypeScript')

    const { dataset: savedDataset } = savedPerson()
    expect(getStringNoLocale(
      getThing(savedDataset, 'skill:js'),
      SCHEMA_NAME
    )).toBe('TypeScript')
  })

  it('refuse de renommer vers une compétence déjà présente', async () => {
    mocks.getSolidDataset.mockResolvedValue(makeProfileDataset({
      skills: [
        { id: 'js', name: 'JavaScript' },
        { id: 'solid', name: 'Solid' }
      ]
    }))

    await expect(renameSkillInProfile(WEB_ID, 'JavaScript', 'Solid'))
      .rejects.toThrow(/existe déjà/)
    expect(mocks.saveSolidDatasetAt).not.toHaveBeenCalled()
  })

  it('réessaie après un conflit d’écriture', async () => {
    const dataset = makeProfileDataset()
    mocks.getSolidDataset.mockResolvedValue(dataset)
    mocks.saveSolidDatasetAt
      .mockRejectedValueOnce(Object.assign(new Error('Conflict'), {
        statusCode: 412
      }))
      .mockResolvedValueOnce(dataset)

    await addFriendToProfile(WEB_ID, CAROL)

    expect(mocks.saveSolidDatasetAt).toHaveBeenCalledTimes(2)
  })
})
