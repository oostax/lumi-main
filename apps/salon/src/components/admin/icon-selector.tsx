import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { Check, ChevronsUpDown } from 'lucide-react';

// Import all icons
import {
  IconScissors, IconRazor, IconMassage, IconBath, IconFaceId, IconMoustache,
  IconBrush, IconWoman, IconEyeglass, IconFlower, IconDental, IconStethoscope,
  IconVaccine, IconPill, IconEmergencyBed, IconFlask, IconTools, IconBuildingStore,
  IconConfetti, IconHorseToy, IconCoffee, IconCake, IconGrill, IconPizza,
  IconSalad, IconDogBowl, IconCarCrash, IconDeviceMobile, IconRulerMeasure, IconVinyl
} from '@tabler/icons-react';

// Define icon component type
interface IconComponentProps {
  className?: string;
  strokeWidth?: number;
}

// Define icon type
type IconComponent = React.ComponentType<IconComponentProps>;

// Map of available icons
const icons: Record<string, IconComponent> = {
  scissors: IconScissors,
  razor: IconRazor,
  massage: IconMassage,
  spa: IconBath,
  face: IconFaceId,
  moustache: IconMoustache,
  nail: IconBrush,
  woman: IconWoman,
  eyeglass: IconEyeglass,
  flower: IconFlower,
  dental: IconDental,
  stethoscope: IconStethoscope,
  vaccine: IconVaccine,
  pill: IconPill,
  emergencyBed: IconEmergencyBed,
  flask: IconFlask,
  tools: IconTools,
  store: IconBuildingStore,
  confetti: IconConfetti,
  toy: IconHorseToy,
  coffee: IconCoffee,
  cake: IconCake,
  grill: IconGrill,
  pizza: IconPizza,
  salad: IconSalad,
  dogBowl: IconDogBowl,
  carWash: IconCarCrash,
  mobile: IconDeviceMobile,
  brush: IconRulerMeasure,
  vinyl: IconVinyl,
};

export type IconName = keyof typeof icons;
// Add alias for backward compatibility
export type IconByName = IconName;

// Export icon display component
export interface IconDisplayProps {
  name: IconName;
  className?: string;
  strokeWidth?: number;
}

export function IconDisplay({ name, className, strokeWidth }: IconDisplayProps) {
  const IconComponent = icons[name];
  
  if (!IconComponent) {
    console.warn(`Icon "${name}" not found`);
    return null;
  }
  
  return <IconComponent className={className} strokeWidth={strokeWidth} />;
}

interface IconSelectorProps {
  value?: IconName;
  onChange?: (value: IconName) => void;
  className?: string;
  isDisabled?: boolean;
}

// Get all available icon names
const iconNames = Object.keys(icons) as IconName[];

export function IconSelector({ 
  value, 
  onChange, 
  className, 
  isDisabled = false
}: IconSelectorProps) {
  const [open, setOpen] = React.useState(false);
  const [selectedIcon, setSelectedIcon] = React.useState<IconName | undefined>(value);
  
  // Handle icon selection
  const handleSelect = (currentValue: IconName) => {
    setSelectedIcon(currentValue);
    onChange?.(currentValue);
    setOpen(false);
  };
  
  // Update selectedIcon when value prop changes
  React.useEffect(() => {
    if (value) setSelectedIcon(value);
  }, [value]);
  
  return (
    <Popover open={open && !isDisabled} onOpenChange={isDisabled ? undefined : setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={isDisabled}
          className={cn(
            "w-full justify-between gap-2",
            !selectedIcon && "text-muted-foreground",
            className
          )}
        >
          {selectedIcon ? (
            <>
              <IconDisplay name={selectedIcon} className="h-5 w-5" />
              <span className="capitalize">{selectedIcon}</span>
            </>
          ) : (
            "Select icon..."
          )}
          <ChevronsUpDown className="ml-auto h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-full p-0">
        <Command>
          <CommandInput placeholder="Search icons..." />
          <CommandEmpty>No icons found.</CommandEmpty>
          <CommandGroup className="max-h-64 overflow-y-auto">
            <div className="grid grid-cols-3 gap-2 p-2">
              {iconNames.map((name) => (
                <CommandItem
                  key={name}
                  value={name}
                  onSelect={() => handleSelect(name)}
                  className="flex flex-col items-center justify-center p-1 h-20 w-full cursor-pointer"
                >
                  <div className="flex justify-center items-center h-10 w-10 rounded-md border border-muted hover:border-primary transition-colors">
                    <IconDisplay 
                      name={name} 
                      className="h-10 w-10 transform scale-125 text-primary"
                      strokeWidth={1.5}
                    />
                  </div>
                  <div className="mt-1 text-xs">{name}</div>
                  {selectedIcon === name && (
                    <div className="absolute top-0 right-1">
                      <Check className="h-4 w-4 text-primary" />
                    </div>
                  )}
                </CommandItem>
              ))}
            </div>
          </CommandGroup>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

interface IconPreviewProps {
  icon: IconName;
  label?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function IconPreview({ 
  icon, 
  label = false, 
  size = 'md' 
}: IconPreviewProps) {
  const sizes = {
    sm: "h-6 w-6",
    md: "h-10 w-10",
    lg: "h-16 w-16",
  };
  
  return (
    <div className="flex flex-col items-center justify-center">
      <div className={cn("flex items-center justify-center", size === 'lg' && "p-4")}>
        <IconDisplay 
          name={icon} 
          className="h-16 w-16 transform scale-150" 
          strokeWidth={2.5} 
        />
      </div>
      {label && (
        <div className="mt-2 text-sm text-center font-medium capitalize">
          {icon}
        </div>
      )}
    </div>
  );
} 