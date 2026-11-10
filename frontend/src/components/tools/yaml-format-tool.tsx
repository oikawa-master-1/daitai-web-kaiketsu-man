'use client';

import { FormatterPanel } from './formatter-panel';

const INDENT_OPTIONS = [
  { value: '2', label: 'スペース2文字' },
  { value: '4', label: 'スペース4文字' },
] as const;

export function YamlFormatTool() {
  return <FormatterPanel id="yaml-format" name="YAML整形・検証" sourceLabel="YAML"
    placeholder={'app:\n  name: example\n  enabled: true'}
    optionLabel="字下げ" options={INDENT_OPTIONS} initialOption="2" canValidate
    process={async (input, indent, validate) => {
      const { processYaml } = await import('@/lib/yaml-format');
      const { formatted, warnings } = processYaml(input, indent === '4' ? 4 : 2);
      return { result: validate ? undefined : formatted, warnings };
    }} />;
}
