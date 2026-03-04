declare module 'input' {
  export function text(prompt: string): Promise<string>;
  export function password(prompt: string): Promise<string>;
  export function confirm(prompt: string): Promise<boolean>;
  export function select<T>(prompt: string, options: T[]): Promise<T>;
}
