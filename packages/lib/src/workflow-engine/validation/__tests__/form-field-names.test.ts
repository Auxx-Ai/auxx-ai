// packages/lib/src/workflow-engine/validation/__tests__/form-field-names.test.ts

import { describe, expect, it } from 'vitest'
import { deriveFieldName, validateFormInputData } from '../../catalog/nodes/form-input'
import { BaseType } from '../../core/types'
import { getFormFieldNames, mapInputsByFieldName } from '../form-field-names'

const field = (id: string, label: string, fieldName?: string) => ({
  id,
  data: { type: 'form-input', label, inputType: BaseType.STRING, fieldName },
})
const graph = (...nodes: unknown[]) => ({ nodes, edges: [] })

describe('deriveFieldName', () => {
  it.each([
    ['ZIP code', 'zip_code'],
    ['Straße & Größe', 'stra_e_gro_e'],
    ['  Email?  ', 'email'],
    ['2nd phone', 'nd_phone'],
    ['电话', ''],
  ])('%s → %s', (label, expected) => {
    expect(deriveFieldName(label)).toBe(expected)
  })

  it('always derives a name the validator accepts', () => {
    const fieldName = deriveFieldName(`${'long label '.repeat(20)}`)
    expect(fieldName.length).toBeLessThanOrEqual(64)
    const result = validateFormInputData({
      label: 'x',
      fieldName,
      inputType: BaseType.STRING,
    } as never)
    expect(result.isValid).toBe(true)
  })
})

describe('validateFormInputData — fieldName', () => {
  it.each(['Email', 'zip code', '1st', '__proto__'])('refuses %s', (fieldName) => {
    const result = validateFormInputData({
      label: 'x',
      fieldName,
      inputType: BaseType.STRING,
    } as never)
    expect(result.errors.map((e) => e.field)).toEqual(['fieldName'])
  })
})

describe('mapInputsByFieldName', () => {
  it('maps set and derived names to node ids', () => {
    const result = mapInputsByFieldName(
      graph(field('n1', 'Your email', 'email'), field('n2', 'ZIP code')),
      {
        email: 'a@b.co',
        zip_code: '90305',
      }
    )
    expect(result._unsafeUnwrap()).toEqual({ n1: 'a@b.co', n2: '90305' })
  })

  it('refuses a name the form does not have, including node ids', () => {
    const result = mapInputsByFieldName(graph(field('n1', 'Email')), { n1: 'a@b.co' })
    expect(result._unsafeUnwrapErr().message).toBe('Unknown field "n1"')
  })
})

describe('getFormFieldNames', () => {
  it('refuses two fields with the same name', () => {
    const result = getFormFieldNames(graph(field('n1', 'Email'), field('n2', 'Work', 'email')))
    expect(result._unsafeUnwrapErr().message).toBe('Two fields share the name "email"')
  })

  it('refuses a field without a usable name', () => {
    expect(getFormFieldNames(graph(field('n1', '电话'))).isErr()).toBe(true)
  })
})
