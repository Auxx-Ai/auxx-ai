// packages/lib/src/workflow-engine/validation/form-field-names.ts

import { err, ok, type Result } from 'neverthrow'
import { BadRequestError } from '../../errors'
import { deriveFieldName } from '../catalog/nodes/form-input'
import { extractFormInputConfigs } from './form-input-validator'

/** Map each form field's name to its node id. Fails when a field has no usable name or shares one. */
export function getFormFieldNames(graph: unknown): Result<Map<string, string>, Error> {
  const names = new Map<string, string>()

  for (const config of extractFormInputConfigs(graph)) {
    const name = config.fieldName || deriveFieldName(config.label)
    if (!name) {
      return err(new BadRequestError(`"${config.label}" needs a field name`))
    }
    if (names.has(name)) {
      return err(new BadRequestError(`Two fields share the name "${name}"`))
    }
    names.set(name, config.nodeId)
  }

  return ok(names)
}

/** Re-key values sent by field name to the node ids the engine expects. Unknown names are refused. */
export function mapInputsByFieldName(
  graph: unknown,
  values: Record<string, unknown>
): Result<Record<string, unknown>, Error> {
  return getFormFieldNames(graph).andThen((names) => {
    const inputs: Record<string, unknown> = {}
    for (const [name, value] of Object.entries(values)) {
      const nodeId = names.get(name)
      if (!nodeId) return err(new BadRequestError(`Unknown field "${name}"`))
      inputs[nodeId] = value
    }
    return ok(inputs)
  })
}
