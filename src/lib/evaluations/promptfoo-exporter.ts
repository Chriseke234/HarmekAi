/**
 * Promptfoo-compatible YAML Exporter (https://github.com/promptfoo/promptfoo)
 *
 * Exports workspace eval_test_cases into a standard promptfooconfig.yaml file
 * so teams can run automated CI/CD regression checks on HARMEK AI responses.
 */

import type { EvalTestCase } from "@/types/database";

function yamlEscape(value: string): string {
  return JSON.stringify(value);
}

/**
 * Generates a valid promptfooconfig.yaml string from workspace test cases.
 */
export function exportPromptfooYaml(input: {
  workspaceName: string;
  endpointUrl?: string;
  testCases: Pick<
    EvalTestCase,
    "title" | "customer_prompt" | "expected_facts" | "forbidden_claims"
  >[];
}): string {
  const endpoint = input.endpointUrl ?? "https://harmekai.vercel.app/api/public/demo-chat";
  const lines: string[] = [
    `# HARMEK AI — Promptfoo Evaluation Suite for ${input.workspaceName}`,
    `# Run locally with: npx promptfoo@latest eval -c promptfooconfig.yaml`,
    `description: ${yamlEscape(`HARMEK AI Continuous Improvement Suite — ${input.workspaceName}`)}`,
    ``,
    `prompts:`,
    `  - "{{prompt}}"`,
    ``,
    `providers:`,
    `  - id: ${yamlEscape(endpoint)}`,
    `    config:`,
    `      method: POST`,
    `      headers:`,
    `        Content-Type: application/json`,
    `      body:`,
    `        message: "{{prompt}}"`,
    `      transformResponse: "json.reply"`,
    ``,
    `tests:`,
  ];

  if (input.testCases.length === 0) {
    lines.push(`  - description: "Baseline greeting check"`);
    lines.push(`    vars:`);
    lines.push(`      prompt: "Hello, what do you offer?"`);
    lines.push(`    assert:`);
    lines.push(`      - type: is-json`);
    lines.push(`        value: false`);
  } else {
    for (const tc of input.testCases) {
      lines.push(`  - description: ${yamlEscape(tc.title)}`);
      lines.push(`    vars:`);
      lines.push(`      prompt: ${yamlEscape(tc.customer_prompt)}`);
      lines.push(`    assert:`);
      for (const fact of tc.expected_facts ?? []) {
        if (!fact.trim()) continue;
        lines.push(`      - type: icontains`);
        lines.push(`        value: ${yamlEscape(fact.trim())}`);
      }
      for (const forbidden of tc.forbidden_claims ?? []) {
        if (!forbidden.trim()) continue;
        lines.push(`      - type: not-icontains`);
        lines.push(`        value: ${yamlEscape(forbidden.trim())}`);
      }
      if ((tc.expected_facts?.length ?? 0) === 0 && (tc.forbidden_claims?.length ?? 0) === 0) {
        lines.push(`      - type: javascript`);
        lines.push(`        value: "output && output.length > 10"`);
      }
    }
  }

  return `${lines.join("\n")}\n`;
}
