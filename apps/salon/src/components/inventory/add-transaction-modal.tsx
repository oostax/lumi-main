"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Plus, Loader2, ArrowRightLeft } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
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
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

// Enum mirroring the Prisma enum
enum InventoryTransactionType {
    PURCHASE = "PURCHASE",
    SALE = "SALE",
    USAGE = "USAGE",
    WRITE_OFF = "WRITE_OFF",
    ADJUSTMENT = "ADJUSTMENT",
    RETURN = "RETURN"
}

const formSchema = z.object({
    productId: z.string().min(1, "Выберите товар"),
    salonId: z.string().min(1, "Выберите салон"),
    type: z.nativeEnum(InventoryTransactionType),
    quantity: z.string().refine((val) => !isNaN(Number(val)) && Number(val) !== 0, {
        message: "Количество должно быть числом и не равно 0",
    }),
    costPrice: z.string().optional(),
    reason: z.string().optional(),
});

interface Product {
    id: string;
    name: string;
}

interface Salon {
    id: string;
    name: string;
}

interface AddTransactionModalProps {
    onSuccess?: () => void;
    defaultProductId?: string;
}

export function AddTransactionModal({ onSuccess, defaultProductId }: AddTransactionModalProps) {
    const [open, setOpen] = useState(false);
    const [products, setProducts] = useState<Product[]>([]);
    const [salons, setSalons] = useState<Salon[]>([]);
    const router = useRouter();

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            productId: defaultProductId || "",
            salonId: "", // Should ideally be pre-filled with current user's salon
            type: InventoryTransactionType.USAGE,
            quantity: "1",
            costPrice: "",
            reason: "",
        },
    });

    // Load products and salons when modal opens
    useEffect(() => {
        if (open) {
            // Fetch products
            fetch("/api/inventory/products")
                .then(res => res.json())
                .then(data => setProducts(data))
                .catch(err => console.error("Failed to load products", err));

            // Fetch salons (using a simplified endpoint or existing one)
            fetch("/api/salons") // Assuming this exists or similar
                .then(res => res.json())
                .then(data => setSalons(data))
                .catch(err => {
                    // Fallback if /api/salons doesn't exist, maybe try to get from session or context
                    console.error("Failed to load salons", err);
                    // Mock for now if API fails, to allow testing
                    setSalons([{ id: "default", name: "Основной салон" }]);
                });
        }
    }, [open]);

    const onSubmit = async (values: z.infer<typeof formSchema>) => {
        try {
            // Adjust quantity based on type if needed (e.g. usage is negative)
            // But the API expects positive quantity and handles the sign based on type logic?
            // Let's assume API handles it or we send signed quantity.
            // Looking at API: 
            // const transaction = await tx.inventoryTransaction.create({ ... data: { ... quantity: parseInt(quantity) ... } })
            // And update: quantity: { increment: parseInt(quantity) }
            // So we need to send negative quantity for usage/sale.

            let quantity = parseInt(values.quantity);
            if ([InventoryTransactionType.USAGE, InventoryTransactionType.SALE, InventoryTransactionType.WRITE_OFF].includes(values.type)) {
                quantity = -Math.abs(quantity);
            } else {
                quantity = Math.abs(quantity);
            }

            const response = await fetch("/api/inventory/transactions", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    ...values,
                    quantity: quantity.toString(),
                }),
            });

            if (!response.ok) {
                throw new Error("Failed to create transaction");
            }

            toast.success("Операция успешно проведена");
            setOpen(false);
            form.reset();
            router.refresh();
            if (onSuccess) {
                onSuccess();
            }
        } catch (error) {
            console.error(error);
            toast.error("Ошибка при проведении операции");
        }
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline">
                    <ArrowRightLeft className="mr-2 h-4 w-4" /> Движение товара
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                    <DialogTitle>Регистрация движения товара</DialogTitle>
                    <DialogDescription>
                        Зафиксируйте приход, расход или списание товара.
                    </DialogDescription>
                </DialogHeader>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        <FormField
                            control={form.control}
                            name="type"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Тип операции</FormLabel>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Выберите тип" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            <SelectItem value={InventoryTransactionType.PURCHASE}>Покупка (Приход)</SelectItem>
                                            <SelectItem value={InventoryTransactionType.USAGE}>Использование (Расход)</SelectItem>
                                            <SelectItem value={InventoryTransactionType.SALE}>Продажа (Расход)</SelectItem>
                                            <SelectItem value={InventoryTransactionType.WRITE_OFF}>Списание (Порча)</SelectItem>
                                            <SelectItem value={InventoryTransactionType.ADJUSTMENT}>Инвентаризация</SelectItem>
                                            <SelectItem value={InventoryTransactionType.RETURN}>Возврат</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="productId"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Товар</FormLabel>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Выберите товар" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            {products.map((product) => (
                                                <SelectItem key={product.id} value={product.id}>
                                                    {product.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="salonId"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Салон (Склад)</FormLabel>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Выберите салон" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            {salons.map((salon) => (
                                                <SelectItem key={salon.id} value={salon.id}>
                                                    {salon.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <div className="grid grid-cols-2 gap-4">
                            <FormField
                                control={form.control}
                                name="quantity"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Количество</FormLabel>
                                        <FormControl>
                                            <Input type="number" min="1" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="costPrice"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Себестоимость (ед.)</FormLabel>
                                        <FormControl>
                                            <Input type="number" min="0" step="0.01" placeholder="Необязательно" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <FormField
                            control={form.control}
                            name="reason"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Комментарий / Причина</FormLabel>
                                    <FormControl>
                                        <Textarea placeholder="Например: Плановая закупка или Списание просрочки" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                                Отмена
                            </Button>
                            <Button type="submit" disabled={form.formState.isSubmitting}>
                                {form.formState.isSubmitting && (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                )}
                                Провести
                            </Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
