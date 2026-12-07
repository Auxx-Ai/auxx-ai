DROP INDEX "CustomField_organizationId_idx";--> statement-breakpoint
DROP INDEX "EntityInstance_organizationId_idx";--> statement-breakpoint
DROP INDEX "EntityInstance_orgId_defId_idx";--> statement-breakpoint
DROP INDEX "FieldValue_organizationId_idx";--> statement-breakpoint
DROP INDEX "FieldValue_entityId_idx";--> statement-breakpoint
DROP INDEX "FieldValue_entityDefinitionId_idx";--> statement-breakpoint
DROP INDEX "FieldValue_entityId_fieldId_idx";--> statement-breakpoint
DROP INDEX "FieldValue_orgId_fieldId_relatedEntityId_idx";--> statement-breakpoint
DROP INDEX "RecordIdentity_entityInstanceId_idx";--> statement-breakpoint
DROP INDEX "EntityInstance_archivedAt_idx";--> statement-breakpoint
DROP INDEX "EntityInstance_org_secondaryDisplayValue_trgm_idx";--> statement-breakpoint
DROP INDEX "FieldValue_optionId_idx";--> statement-breakpoint
DROP INDEX "FieldValue_relatedEntityId_idx";--> statement-breakpoint
DROP INDEX "FieldValue_relatedEntityDefinitionId_idx";--> statement-breakpoint
ALTER TABLE "CustomField" ALTER COLUMN "updatedAt" SET DEFAULT now();--> statement-breakpoint
CREATE INDEX "CustomField_connectionId_idx" ON "CustomField" USING btree ("connectionId");--> statement-breakpoint
CREATE INDEX "CustomField_dataConnectorId_idx" ON "CustomField" USING btree ("dataConnectorId");--> statement-breakpoint
CREATE INDEX "EntityInstance_createdById_idx" ON "EntityInstance" USING btree ("createdById");--> statement-breakpoint
CREATE INDEX "FieldValue_orgId_fieldId_idx" ON "FieldValue" USING btree ("organizationId","fieldId");--> statement-breakpoint
CREATE INDEX "FieldValue_managedByConnectorId_idx" ON "FieldValue" USING btree ("managedByConnectorId");--> statement-breakpoint
CREATE INDEX "FieldValue_assetId_idx" ON "FieldValue" USING btree ("assetId");--> statement-breakpoint
CREATE INDEX "RecordIdentity_entityDefinitionId_idx" ON "RecordIdentity" USING btree ("entityDefinitionId");--> statement-breakpoint
CREATE INDEX "RecordIdentity_appInstallationId_idx" ON "RecordIdentity" USING btree ("appInstallationId");--> statement-breakpoint
CREATE INDEX "RecordIdentity_connectionId_idx" ON "RecordIdentity" USING btree ("connectionId");--> statement-breakpoint
CREATE INDEX "RecordIdentity_fieldId_idx" ON "RecordIdentity" USING btree ("fieldId");--> statement-breakpoint
CREATE INDEX "EntityInstance_archivedAt_idx" ON "EntityInstance" USING btree ("archivedAt") WHERE "archivedAt" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "EntityInstance_org_secondaryDisplayValue_trgm_idx" ON "EntityInstance" USING gin ("organizationId","secondaryDisplayValue" gin_trgm_ops) WHERE "secondaryDisplayValue" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "FieldValue_optionId_idx" ON "FieldValue" USING btree ("optionId") WHERE "optionId" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "FieldValue_relatedEntityId_idx" ON "FieldValue" USING btree ("relatedEntityId") WHERE "relatedEntityId" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "FieldValue_relatedEntityDefinitionId_idx" ON "FieldValue" USING btree ("relatedEntityDefinitionId") WHERE "relatedEntityDefinitionId" IS NOT NULL;