// Расширяем типы для Framer Motion
import 'framer-motion';

declare module 'framer-motion' {
  // Расширяем тип Transition для поддержки строковых значений в ease и type
  export interface Transition {
    ease?: string | number[] | undefined;
    type?: string | undefined;
    staggerChildren?: number;
    when?: string;
  }

  // Расширяем тип Variant для поддержки строковых значений в transition
  export interface Variant {
    x?: number | string;
    y?: number | string;
    opacity?: number;
    scale?: number;
    transition?: {
      ease?: string | number[] | undefined;
      type?: string | undefined;
      damping?: number;
      stiffness?: number;
      duration?: number;
      delay?: number;
      staggerChildren?: number;
      when?: string;
      [key: string]: any;
    };
    [key: string]: any;
  }

  // Расширяем тип Variants для поддержки функций в качестве значений
  export interface Variants {
    [key: string]: Variant | ((custom: any) => Variant);
  }

  // Расширяем тип для TargetAndTransition
  export interface TargetAndTransition {
    [key: string]: any;
    transition?: Transition;
  }
} 