/* Déclarations minimales (les paquets @types/react ne sont pas disponibles hors ligne).
   Dans un environnement avec accès réseau, installez @types/react et @types/react-dom
   puis supprimez ce fichier pour bénéficier du typage complet de React. */
declare module 'react' {
  export type ReactNode = any;
  export type SetState<T> = (v: T | ((prev: T) => T)) => void;
  export function useState<T>(init: T | (() => T)): [T, SetState<T>];
  export function useEffect(fn: () => void | (() => void), deps?: readonly any[]): void;
  export function useLayoutEffect(fn: () => void | (() => void), deps?: readonly any[]): void;
  export function useMemo<T>(fn: () => T, deps: readonly any[]): T;
  export function useCallback<T extends (...a: any[]) => any>(fn: T, deps: readonly any[]): T;
  export function useRef<T>(init: T): { current: T };
  export function useSyncExternalStore<T>(sub: (cb: () => void) => () => void, get: () => T): T;
  export function useReducer(r: (s: number) => number, init: number): [number, () => void];
  export const Fragment: any;
  export class Component<P = any, S = any> { props: P; state: S; setState(s: Partial<S>): void; constructor(p: P); }
  const React: any;
  export default React;
}
declare module 'react/jsx-runtime' { export const jsx: any; export const jsxs: any; export const Fragment: any; }
declare module 'react-dom/client' { export function createRoot(el: Element): { render(n: any): void }; }
declare module 'react-dom' { export function createPortal(node: any, el: Element): any; }
declare namespace JSX {
  type Element = any;
  interface IntrinsicElements { [k: string]: any }
  interface IntrinsicAttributes { key?: any }
  interface ElementChildrenAttribute { children: {} }
}
declare module '*.css';
