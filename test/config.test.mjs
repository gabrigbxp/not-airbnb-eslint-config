import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { ESLint } from 'eslint';
import config, { basic, style } from 'not-airbnb-eslint-config';
import allRules from 'not-airbnb-eslint-config/allrules';
import prettier from 'not-airbnb-eslint-config/prettier';

function createLinter(rules, cwd = process.cwd()) {
  return new ESLint({
    cwd,
    overrideConfigFile: true,
    overrideConfig: [...rules, { settings: { react: { version: '19.0' } } }],
  });
}

test('public exports keep style rules opt-in', async () => {
  assert.ok(basic.length > 0);
  assert.equal(prettier.semi, false);
  assert.ok(!config.includes(style));
  assert.ok(allRules.includes(style));
  for (const rules of [config, allRules]) {
    const resolved = await createLinter(rules).calculateConfigForFile('app.tsx');
    for (const name of ['import', 'react', 'jsx-a11y', 'react-hooks', '@typescript-eslint']) {
      assert.ok(resolved.plugins[name], name);
    }
  }
});

test('JavaScript and JSX lint without a TypeScript project', async () => {
  const eslint = createLinter(config);
  const [js] = await eslint.lintText('export default 42;', { filePath: 'answer.js' });
  assert.deepEqual(js.messages, []);
  const [jsx] = await eslint.lintText(`
    import missing from './missing';

    const Card = () => <img src={missing} src="icon.png" />;
    export default Card;
  `, { filePath: 'card.jsx' });
  const ids = jsx.messages.map(({ ruleId }) => ruleId);
  for (const id of ['import/no-unresolved', 'react/jsx-no-duplicate-props', 'jsx-a11y/alt-text']) {
    assert.ok(ids.includes(id), JSON.stringify(jsx.messages));
  }
});

test('typed linting resolves TypeScript imports and checks React hooks', async (t) => {
  const cwd = mkdtempSync(join(process.cwd(), 'lint-test-'));
  t.after(() => rmSync(cwd, { recursive: true }));
  writeFileSync(join(cwd, 'tsconfig.json'), JSON.stringify({
    compilerOptions: { jsx: 'react-jsx', strict: true },
    include: ['*.ts', '*.tsx'],
  }));
  writeFileSync(join(cwd, 'value.ts'), 'export default 42;');
  writeFileSync(join(cwd, 'app.tsx'), `
    import value from './value';

    const Card = ({ enabled }: { enabled: boolean }) => {
      const unused = value;
      if (enabled) useExample();
      return <div>{value}</div>;
    };
    export default Card;
  `);
  const [result] = await createLinter(config, cwd).lintFiles(['app.tsx']);
  const ids = result.messages.map(({ ruleId }) => ruleId);
  assert.equal(result.fatalErrorCount, 0, JSON.stringify(result.messages));
  assert.ok(!ids.includes('import/no-unresolved'), JSON.stringify(result.messages));
  assert.ok(ids.includes('@typescript-eslint/no-unused-vars'));
  assert.ok(ids.includes('react-hooks/rules-of-hooks'));
});
