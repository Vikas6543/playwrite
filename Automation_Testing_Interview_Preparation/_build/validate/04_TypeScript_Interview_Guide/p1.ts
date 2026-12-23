let a: unknown = 'x';
a.toUpperCase();
const arr = ['a','b'];
const first: string = arr[0];
interface O { timeout?: number }
const o: O = { timeout: undefined };
class B { go() {} }
class C extends B { go() {} }
let n: never;
const t: [string, number] = ['a', 1, 2];
let lit: 'GET' | 'POST' = 'PUT';
function f(x: string | number) { return x.toFixed(); }
const ro: readonly string[] = ['a']; ro.push('b');
interface U { readonly id: number } const u: U = { id: 1 }; u.id = 2;
const obj: { name: string } = { name: 'a', age: 3 };
enum Color { Red } const cc: Color = 'Red';
type Role = 'admin' | 'user'; function g(r: Role): number { switch (r) { case 'admin': return 1; default: const ex: never = r; return ex; } }
let v: void = undefined; let s2: string = v;
const el = document;
function h(): string { }
let x1 = 5; x1 = 'a';
declare const pp: { a?: { b: string } }; pp.a.b;
class P { private secret = 1; #hard = 2 } new P().secret; 
abstract class AB { abstract open(): void } new AB();
const sat = { a: 1 } satisfies { a: string };
const dbl = 'x' as number;
export {};
