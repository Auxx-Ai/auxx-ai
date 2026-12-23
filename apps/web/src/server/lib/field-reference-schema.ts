// apps/web/src/server/lib/field-reference-schema.ts

import { resourceFieldIdSchema } from '@auxx/types/field'
import { z } from 'zod'

/** Schema for FieldReference - either ResourceFieldId or FieldPath */
export const fieldReferenceSchema = z.union([
  resourceFieldIdSchema, // Direct field: "contact:email"
  z.array(resourceFieldIdSchema).min(1), // Path: ["product:vendor", "vendor:name"]
])
