import {StructuralDependencyError} from '../../../../../packages/workspace-commands/src/index.js';
import {ProjectEditOutcomeError} from '../../project-service';

export function relationFailureMessage(error:unknown,editing:boolean):string {
  if (error instanceof ProjectEditOutcomeError) return error.message;
  const prefix = editing ? '关系修改未保存' : '关系未建立';
  if (error instanceof StructuralDependencyError) {
    console.warn('关系变更的结构依赖诊断', error.diagnostics);
    const target =
      error.impact === 'binding' ? '原来的参与者或显示' : error.impact === 'removal' ? '将要移除的显示或分支' : '本次修改的参与者或显示';
    return `${prefix}：项目中的附加数据可能仍关联${target}，请先检查相关数据。输入仍然保留。`;
  }
  return `${prefix}：${error instanceof Error ? error.message : String(error)}`;
}
export function editFailureMessage(error:unknown,fallback:string):string{return error instanceof ProjectEditOutcomeError?error.message:fallback;}
