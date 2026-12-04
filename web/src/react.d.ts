// React 19 ships without declarations. These cover the APIs used by the scaffold.
declare module 'react' {
  import type { JSX } from 'react/jsx-runtime';

  export function createContext<T>(defaultValue: T): {
    Provider(props: { value: T; children?: JSX.Element }): JSX.Element;
  };

  export interface RefObject<T> {
    current: T;
  }

  export function useRef<T>(initialValue: T | null): RefObject<T | null>;
  export function useEffect(
    effect: () => void | (() => void),
    dependencies: readonly unknown[],
  ): void;
}

declare module 'react/jsx-runtime' {
  import type { RefObject } from 'react';

  export namespace JSX {
    interface Element {
      readonly type: unknown;
      readonly props: unknown;
      readonly key: string | null;
    }

    interface IntrinsicElements {
      main: { className?: string; children?: Element };
      canvas: {
        className?: string;
        ref?: RefObject<HTMLCanvasElement | null>;
        width?: number;
        height?: number;
        role?: 'img';
        'aria-label'?: string;
      };
    }
  }
}

declare module 'react-dom/client' {
  import type { JSX } from 'react/jsx-runtime';

  export function createRoot(container: Element): {
    render(element: JSX.Element): void;
  };
}
