import type {EditableField} from '../../FieldDefinitionEditor';

export const defaultRecordTypeFields = (): EditableField[] => [{key: 0, id: 'name', label: '名称', dataType: 'string', required: true}];
