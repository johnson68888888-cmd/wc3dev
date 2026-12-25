// plainNames: equal shaders become one text whatever numbers three gave their variables.
import { expect, test } from 'vitest';
import { plainNames } from './plain-names.ts';

test('numbers given by an unlike other stage do not tell equal shaders apart', () => {
  const code = (n: number) =>
    `struct objectStruct { nodeUniform${n} : f32, nodeUniform${n + 3} : vec3<f32> }; fn fn${n}() {} nodeUniform${n}`;
  expect(plainNames(code(7))).toBe(plainNames(code(12)));
  expect(plainNames('nodeVar3 nodeVarying3 nodeVar1 nodeVar3')).toBe('nodeVar0 nodeVarying0 nodeVar1 nodeVar0');
  expect(plainNames('NORMAL_nodeVar39 = nodeVar4')).toBe('NORMAL_nodeVar0 = nodeVar1');
  expect(plainNames('nodeUniform1.x + nodeUniform2.x')).not.toBe(plainNames('nodeUniform1.x + nodeUniform1.x'));
});
