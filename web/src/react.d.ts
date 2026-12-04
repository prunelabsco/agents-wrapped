// React 19 ships without declarations. These cover the APIs used by the scaffold.
declare module 'react' {
  import type { JSX } from 'react/jsx-runtime';

  interface Context<T> {
    Provider(props: { value: T; children?: JSX.Element }): JSX.Element;
  }

  export function createContext<T>(defaultValue: T): Context<T>;
  export function useContext<T>(context: Context<T>): T;

  export interface RefObject<T> {
    current: T;
  }

  export function useRef<T>(initialValue: T | null): RefObject<T | null>;
  export function useState<T>(
    initialValue: T,
  ): [T, (value: T | ((previous: T) => T)) => void];
  export function useEffectEvent<T extends (...args: never[]) => unknown>(
    callback: T,
  ): T;
  export function useId(): string;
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
      main: {
        className?: string;
        style?: Record<`--${string}`, string>;
        children?: Element;
      };
      div: {
        className?: string;
        ref?: RefObject<HTMLDivElement | null>;
        children?: Element | (Element | null | undefined)[];
        role?: 'group' | 'radiogroup';
        style?: Record<`--${string}`, string>;
        tabIndex?: number;
        'aria-label'?: string;
      };
      button: {
        type: 'button';
        key?: number;
        className?: string;
        children?: string;
        onClick?: () => void;
        tabIndex?: number;
        'aria-label'?: string;
        'aria-disabled'?: boolean;
        'aria-pressed'?: boolean;
        disabled?: boolean;
      };
      label: {
        key?: string | number;
        className?: string;
        children?: (Element | string)[];
      };
      input: {
        className?: string;
        type: 'radio';
        name: string;
        checked: boolean;
        onChange: () => void;
      };
      p: {
        className?: string;
        children?: string;
        role?: 'alert';
        'aria-live'?: 'polite';
        'aria-atomic'?: boolean;
      };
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
