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
        'aria-live'?: 'polite';
        role?: 'group' | 'radiogroup';
        style?: Record<`--${string}`, string>;
        tabIndex?: number;
        'aria-label'?: string;
      };
      button: {
        type: 'button';
        key?: number | string;
        className?: string;
        children?: string | Element;
        onClick?: () => void;
        tabIndex?: number;
        'aria-label'?: string;
        'aria-disabled'?: boolean;
        'aria-pressed'?: boolean;
        'aria-describedby'?: string;
        'aria-expanded'?: boolean;
        onKeyDown?: (
          event: Pick<
            KeyboardEvent,
            'key' | 'preventDefault' | 'stopPropagation'
          >,
        ) => void;
        disabled?: boolean;
      };
      details: {
        className?: string;
        ref?: RefObject<HTMLDetailsElement | null>;
        onBlur?: (event: {
          currentTarget: HTMLDetailsElement;
          relatedTarget: Node | null;
        }) => void;
        onKeyDown?: (
          event: Pick<
            KeyboardEvent,
            'key' | 'preventDefault' | 'stopPropagation'
          >,
        ) => void;
        children?: Element[];
      };
      summary: {
        className?: string;
        role?: 'button';
        ref?: RefObject<HTMLElement | null>;
        'aria-label'?: string;
        'aria-disabled'?: boolean;
        onClick?: (event: Pick<MouseEvent, 'preventDefault'>) => void;
        children?: string;
      };
      span: {
        id?: string;
        className?: string;
        role?: 'tooltip';
        children?: string;
      };
      svg: {
        viewBox: string;
        width: string;
        height: string;
        fill: string;
        stroke?: string;
        strokeWidth?: string;
        strokeLinecap?: string;
        strokeLinejoin?: string;
        'aria-hidden'?: string;
        children?: Element | Element[];
      };
      path: { d: string };
      label: {
        key?: string | number;
        className?: string;
        children?: (Element | string)[];
      };
      input: {
        className?: string;
        type: 'radio' | 'checkbox';
        name?: string;
        disabled?: boolean;
        checked: boolean;
        onChange: () => void;
      };
      dialog: {
        ref?: RefObject<HTMLDialogElement | null>;
        className?: string;
        'aria-label'?: string;
        onCancel?: () => void;
        children?: (Element | null)[];
      };
      h2: { children?: string };
      img: { src?: string; alt: string };
      select: {
        className?: string;
        'aria-label'?: string;
        value: string;
        disabled?: boolean;
        onChange: (event: { currentTarget: HTMLSelectElement }) => void;
        children?: (Element | Element[])[];
      };
      option: { key: string; value: string; children?: string };
      progress: { max: number; value: number; 'aria-label'?: string };
      p: {
        className?: string;
        children?: string;
        role?: 'alert' | 'status';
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
