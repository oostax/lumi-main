import { Variants as FramerVariants } from 'framer-motion';

// Расширяем тип Variants из Framer Motion для поддержки строковых значений в ease и type
declare module 'framer-motion' {
  export interface Transition {
    ease?: string | number[] | undefined;
    type?: string | undefined;
  }

  export interface Variant {
    transition?: {
      ease?: string | number[] | undefined;
      type?: string | undefined;
      [key: string]: any;
    };
    [key: string]: any;
  }

  export interface Variants {
    [key: string]: Variant | ((custom: any) => Variant);
  }
} 