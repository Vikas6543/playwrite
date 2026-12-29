// Minimal type shim so snippets using @axe-core/playwright type-check (package not installed here).
declare module '@axe-core/playwright' {
  import type { Page } from '@playwright/test';
  interface AxeResults { violations: Array<{ id: string; impact?: string | null; description: string; nodes: Array<{ target: unknown[] }> }> }
  export default class AxeBuilder {
    constructor(options: { page: Page });
    withTags(tags: string[]): this;
    include(selector: string): this;
    exclude(selector: string): this;
    disableRules(rules: string[]): this;
    analyze(): Promise<AxeResults>;
  }
}
