"use client";

import { useState } from "react";
import { format, addDays, isBefore, startOfDay, endOfDay } from "date-fns";
import { ru } from "date-fns/locale";
import { Calendar as CalendarIcon, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface ShiftGeneratorProps {
    onGenerate: (dates: string[]) => void;
}

export function ShiftGenerator({ onGenerate }: ShiftGeneratorProps) {
    const [open, setOpen] = useState(false);
    const [startDate, setStartDate] = useState<Date | undefined>(new Date());
    const [endDate, setEndDate] = useState<Date | undefined>(addDays(new Date(), 30));
    const [pattern, setPattern] = useState("2/2");

    const handleGenerate = () => {
        if (!startDate || !endDate) {
            toast.error("Выберите дату начала и окончания");
            return;
        }

        if (isBefore(endDate, startDate)) {
            toast.error("Дата окончания должна быть позже даты начала");
            return;
        }

        const workingDates: string[] = [];
        let currentDate = startOfDay(startDate);
        const end = endOfDay(endDate);

        const [workDays, restDays] = pattern.split("/").map(Number);

        // Custom logic for patterns
        if (pattern === "5/2") {
            // For 5/2 we usually align with Monday, but here we'll just start the cycle from startDate
            // If strict Monday alignment is needed, we'd calculate offset
        }

        let cycleDay = 0;
        const cycleLength = workDays + restDays;

        while (isBefore(currentDate, end) || currentDate.getTime() === end.getTime()) {
            // Determine if current day is a working day in the cycle
            if (cycleDay < workDays) {
                workingDates.push(format(currentDate, "yyyy-MM-dd"));
            }

            // Move to next day
            currentDate = addDays(currentDate, 1);

            // Advance cycle
            cycleDay = (cycleDay + 1) % cycleLength;
        }

        onGenerate(workingDates);
        setOpen(false);
        toast.success(`Сгенерирован график ${pattern} с ${format(startDate, "dd.MM")} по ${format(endDate, "dd.MM")}`);
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" className="gap-2">
                    <Wand2 className="h-4 w-4" />
                    <span>Генератор смен</span>
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>Генератор графика смен</DialogTitle>
                    <DialogDescription>
                        Автоматически заполнить расписание по выбранному шаблону.
                        Существующие настройки на эти дни будут перезаписаны.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                        <Label>Тип графика</Label>
                        <Select value={pattern} onValueChange={setPattern}>
                            <SelectTrigger>
                                <SelectValue placeholder="Выберите график" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="2/2">2 через 2</SelectItem>
                                <SelectItem value="3/3">3 через 3</SelectItem>
                                <SelectItem value="2/5">2 рабочих, 5 выходных</SelectItem>
                                <SelectItem value="5/2">5 рабочих, 2 выходных</SelectItem>
                                <SelectItem value="4/2">4 через 2</SelectItem>
                                <SelectItem value="1/1">1 через 1</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="grid gap-2">
                        <Label>Дата начала первой смены</Label>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button
                                    variant={"outline"}
                                    className={cn(
                                        "w-full justify-start text-left font-normal",
                                        !startDate && "text-muted-foreground"
                                    )}
                                >
                                    <CalendarIcon className="mr-2 h-4 w-4" />
                                    {startDate ? (
                                        format(startDate, "d MMMM yyyy", { locale: ru })
                                    ) : (
                                        <span>Выберите дату</span>
                                    )}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0">
                                <Calendar
                                    mode="single"
                                    selected={startDate}
                                    onSelect={setStartDate}
                                    initialFocus
                                />
                            </PopoverContent>
                        </Popover>
                    </div>

                    <div className="grid gap-2">
                        <Label>Дата окончания генерации</Label>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button
                                    variant={"outline"}
                                    className={cn(
                                        "w-full justify-start text-left font-normal",
                                        !endDate && "text-muted-foreground"
                                    )}
                                >
                                    <CalendarIcon className="mr-2 h-4 w-4" />
                                    {endDate ? (
                                        format(endDate, "d MMMM yyyy", { locale: ru })
                                    ) : (
                                        <span>Выберите дату</span>
                                    )}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0">
                                <Calendar
                                    mode="single"
                                    selected={endDate}
                                    onSelect={setEndDate}
                                    initialFocus
                                />
                            </PopoverContent>
                        </Popover>
                    </div>
                </div>
                <DialogFooter>
                    <Button onClick={handleGenerate}>Сгенерировать</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
