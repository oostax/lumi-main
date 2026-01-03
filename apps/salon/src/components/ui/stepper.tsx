"use client"

import * as React from "react"
import { createContext, useContext } from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { CheckIcon } from "lucide-react"

/* ----------------- Types ----------------- */
type StepStatus = "complete" | "current" | "upcoming"
type Orientation = "horizontal" | "vertical"

interface StepperContextValue {
  orientation: Orientation
  value: number
  isClickable: boolean
  steps: number[]
  trackProgress: boolean
  onChange: (step: number) => void
  getStepStatus: (step: number) => StepStatus
}

/* ----------------- Context ----------------- */
const StepperContext = createContext<StepperContextValue | null>(null)
const StepperItemStepContext = createContext<number | null>(null)

function useStepper() {
  const context = useContext(StepperContext)
  if (!context) {
    throw new Error("useStepper must be used within a Stepper")
  }
  return context
}

/* ----------------- Components ----------------- */
interface StepperProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange'> {
  value?: number
  defaultValue?: number
  orientation?: Orientation
  isClickable?: boolean
  trackProgress?: boolean
  onChange?: (step: number) => void
}

export function Stepper({
  value: controlledValue,
  defaultValue = 1,
  orientation = "horizontal",
  isClickable = true,
  trackProgress = true,
  onChange,
  className,
  children,
  ...props
}: StepperProps) {
  const [internalValue, setInternalValue] = React.useState(defaultValue)
  const value = controlledValue !== undefined ? controlledValue : internalValue

  // Extract steps from children
  const childrenArray = React.Children.toArray(children)
  const steps = childrenArray
    .filter(
      (child) =>
        React.isValidElement(child) &&
        (child.type as any)?.displayName === "StepperItemComponent"
    )
    .map((child) => {
      if (React.isValidElement(child)) {
        const stepProp = (child as React.ReactElement<StepperItemProps>).props.step
        return typeof stepProp === "number" ? stepProp : null
      }
      return null
    })
    .filter((step): step is number => step !== null)

  // Get step status
  const getStepStatus = React.useCallback(
    (step: number): StepStatus => {
      if (step < value) return "complete"
      if (step === value) return "current"
      return "upcoming"
    },
    [value]
  )

  // Handle step change
  const handleStepChange = React.useCallback(
    (step: number) => {
      if (isClickable) {
        setInternalValue(step)
        onChange?.(step)
      }
    },
    [isClickable, onChange]
  )

  return (
    <StepperContext.Provider
      value={{
        orientation,
        value,
        isClickable,
        steps,
        trackProgress,
        onChange: handleStepChange,
        getStepStatus,
      }}
    >
      <div
        className={cn(
          "flex",
          orientation === "horizontal"
            ? "flex-row items-center"
            : "flex-col items-start",
          className
        )}
        {...props}
      >
        {children}
      </div>
    </StepperContext.Provider>
  )
}

/* ----------------- StepperItem ----------------- */
interface StepperItemProps extends React.HTMLAttributes<HTMLDivElement> {
  step: number
  completed?: boolean
}

function StepperItemComponent({
  step,
  completed,
  className,
  children,
  ...props
}: StepperItemProps) {
  const { orientation, getStepStatus } = useStepper()
  const status = completed ? "complete" : getStepStatus(step)

  return (
    <div
      className={cn(
        "flex",
        orientation === "horizontal" ? "flex-col" : "flex-row",
        className
      )}
      data-state={status}
      data-orientation={orientation}
      {...props}
    >
      {children}
    </div>
  )
}
StepperItemComponent.displayName = "StepperItemComponent"

export function StepperItem({
  step,
  ...props
}: StepperItemProps) {
  return (
    <StepperItemStepContext.Provider value={step}>
      <StepperItemComponent step={step} {...props} />
    </StepperItemStepContext.Provider>
  )
}
StepperItem.displayName = "StepperItem"

/* ----------------- StepperTrigger ----------------- */
interface StepperTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean
}

export function StepperTrigger({
  className,
  asChild = false,
  children,
  ...props
}: StepperTriggerProps) {
  const { orientation, isClickable } = useStepper()
  const Comp = asChild ? Slot : "button"

  return (
    <Comp
      className={cn(
        "flex items-center gap-2",
        orientation === "horizontal" && "flex-col",
        isClickable && "cursor-pointer",
        !isClickable && "cursor-default",
        className
      )}
      disabled={!isClickable}
      {...props}
    >
      {children}
    </Comp>
  )
}

/* ----------------- StepperIndicator ----------------- */
const stepperIndicatorVariants = cva(
  "flex items-center justify-center rounded-full border text-center font-medium",
  {
    variants: {
      variant: {
        default: "border-input bg-background",
        outline: "border-primary",
        ghost: "border-transparent bg-transparent",
      },
      size: {
        default: "h-8 w-8 text-sm",
        sm: "h-7 w-7 text-xs",
        lg: "h-10 w-10 text-base",
      },
      status: {
        complete: "border-primary bg-primary text-primary-foreground",
        current: "border-primary text-primary",
        upcoming: "border-input text-muted-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
      status: "upcoming",
    },
  }
)

interface StepperIndicatorProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof stepperIndicatorVariants> {
  asChild?: boolean
}

export function StepperIndicator({
  className,
  variant,
  size,
  status,
  asChild = false,
  children,
  ...props
}: StepperIndicatorProps) {
  const { getStepStatus } = useStepper()
  const step = React.useContext(StepperItemStepContext)
  const itemStatus = status || (step ? getStepStatus(step) : undefined)
  const Comp = asChild ? Slot : "div"

  return (
    <Comp
      className={cn(
        stepperIndicatorVariants({ variant, size, status: itemStatus }),
        className
      )}
      {...props}
    >
      {itemStatus === "complete" && !children ? (
        <CheckIcon className="h-4 w-4" />
      ) : (
        children
      )}
    </Comp>
  )
}

/* ----------------- StepperSeparator ----------------- */
interface StepperSeparatorProps extends React.HTMLAttributes<HTMLDivElement> {}

export function StepperSeparator({
  className,
  ...props
}: StepperSeparatorProps) {
  const { orientation, trackProgress } = useStepper()
  const step = React.useContext(StepperItemStepContext)
  const { getStepStatus } = useStepper()
  const status = step ? getStepStatus(step) : undefined

  return (
    <div
      className={cn(
        "flex-1",
        orientation === "horizontal"
          ? "h-[1px] min-w-[1rem]"
          : "w-[1px] min-h-[1rem]",
        trackProgress && status === "complete"
          ? "bg-primary"
          : "bg-border",
        className
      )}
      {...props}
    />
  )
}

/* ----------------- StepperTitle ----------------- */
interface StepperTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {}

export function StepperTitle({
  className,
  children,
  ...props
}: StepperTitleProps) {
  const step = React.useContext(StepperItemStepContext)
  const { getStepStatus } = useStepper()
  const status = step ? getStepStatus(step) : undefined

  return (
    <h3
      className={cn(
        "text-base font-medium",
        status === "complete" && "text-foreground",
        status === "current" && "text-foreground",
        status === "upcoming" && "text-muted-foreground",
        className
      )}
      {...props}
    >
      {children}
    </h3>
  )
}

/* ----------------- StepperDescription ----------------- */
interface StepperDescriptionProps
  extends React.HTMLAttributes<HTMLParagraphElement> {}

export function StepperDescription({
  className,
  children,
  ...props
}: StepperDescriptionProps) {
  const step = React.useContext(StepperItemStepContext)
  const { getStepStatus } = useStepper()
  const status = step ? getStepStatus(step) : undefined

  return (
    <p
      className={cn(
        "text-sm",
        status === "complete" && "text-muted-foreground",
        status === "current" && "text-muted-foreground",
        status === "upcoming" && "text-muted-foreground/70",
        className
      )}
      {...props}
    >
      {children}
    </p>
  )
} 