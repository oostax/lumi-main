// Отключаем проверку типов для Framer Motion
declare module 'framer-motion' {
  // Отключаем проверку типов для всех компонентов Framer Motion
  export const motion: any;
  export const AnimatePresence: any;
  export const useAnimation: any;
  export type Variants = any;
  export type Variant = any;
  export type Transition = any;
  export type TargetAndTransition = any;
  export type AnimationGeneratorType = any;
  export type Easing = any;
  export type ResolvedValues = any;
} 