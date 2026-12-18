export const DEFAULT_BASE_URL: string;
export function validateCsp(csp: string): string[];
export function validateHeaders(headers: Headers): string[];
export function validateHtml(html: string): string[];
export function runChecks(options?: {
  base?: string;
  fetchImpl?: (url: string) => Promise<Response>;
  log?: (line: string) => void;
  errorLog?: (line: string) => void;
}): Promise<number>;
