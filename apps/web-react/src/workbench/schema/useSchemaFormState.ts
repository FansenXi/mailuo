import {useRef, useState} from 'react';
import type {Workspace} from '../../workspace';
import type {EditableField} from '../../FieldDefinitionEditor';
import {defaultRecordTypeFields} from './initial-fields';

export function useSchemaFormState() {
  const [typeTarget, setTypeTarget] = useState<'record' | 'relation'>('record');
  const [schemaTargetId, setSchemaTargetId] = useState(''),
    [newLabel, setNewLabel] = useState('');
  const [recordTypeFields, setRecordTypeFields] = useState<EditableField[]>(defaultRecordTypeFields);
  const [migrationDefaults, setMigrationDefaults] = useState<Record<string, string>>({});
  const [confirmSchemaDrop, setConfirmSchemaDrop] = useState(false);
  const [suppressSchemaReminder, setSuppressSchemaReminder] = useState(false);
  const schemaReview = useRef<{workspace: Workspace; key: string; typeId: string; draftRevision: number} | undefined>(undefined);

  return {
    typeTarget,
    setTypeTarget,
    schemaTargetId,
    setSchemaTargetId,
    newLabel,
    setNewLabel,
    recordTypeFields,
    setRecordTypeFields,
    migrationDefaults,
    setMigrationDefaults,
    confirmSchemaDrop,
    setConfirmSchemaDrop,
    suppressSchemaReminder,
    setSuppressSchemaReminder,
    schemaReview,
  };
}
