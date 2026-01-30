"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { FormField, FormItem, FormControl, FormLabel, FormMessage } from "@/components/ui/form";
import { UseFormReturn } from "react-hook-form";

type DataConsentCheckboxProps = {
  form: UseFormReturn<unknown>;
  name: string;
  className?: string;
  labelClassName?: string;
  required?: boolean;
};

export function DataConsentCheckbox({ 
  form, 
  name, 
  className = "", 
  labelClassName = "",
  required = true 
}: DataConsentCheckboxProps) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className={`flex flex-row items-start space-x-3 space-y-0 rounded-md p-3 -ml-3 ${className}`}>
          <FormControl>
            <Checkbox
              checked={field.value}
              onCheckedChange={field.onChange}
              aria-required={required}
            />
          </FormControl>
          <FormLabel className={`font-normal text-sm leading-relaxed ${labelClassName}`}>
            Я согласен(на) на обработку моих персональных данных в соответствии с{" "}
            <Link 
              href="/privacy" 
              className="text-primary hover:underline" 
              target="_blank"
              onClick={(e) => e.stopPropagation()}
            >
              политикой конфиденциальности
            </Link>.
          </FormLabel>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

type SimpleDataConsentCheckboxProps = {
  id: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  className?: string;
  labelClassName?: string;
  required?: boolean;
  error?: string;
};

export function SimpleDataConsentCheckbox({
  id,
  checked,
  onCheckedChange,
  className = "",
  labelClassName = "",
  required = true,
  error
}: SimpleDataConsentCheckboxProps) {
  return (
    <div className={`flex flex-col space-y-2 ${className}`}>
      <div className="flex items-start space-x-3">
        <Checkbox
          id={id}
          checked={checked}
          onCheckedChange={onCheckedChange}
          aria-required={required}
        />
        <Label htmlFor={id} className={`font-normal text-sm leading-relaxed ${labelClassName}`}>
          Я согласен(на) на обработку моих персональных данных в соответствии с{" "}
          <Link 
            href="/privacy" 
            className="text-primary hover:underline" 
            target="_blank"
            onClick={(e) => e.stopPropagation()}
          >
            политикой конфиденциальности
          </Link>.
        </Label>
      </div>
      {error && <p className="text-sm font-medium text-destructive">{error}</p>}
    </div>
  );
} 