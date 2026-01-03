"use client";

import { useState, useEffect } from "react";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Search, MoreHorizontal, Plus, AlertTriangle } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "sonner";
import { AddProductModal } from "@/components/inventory/add-product-modal";

interface Product {
    id: string;
    name: string;
    sku: string | null;
    unit: string;
    minQuantity: number;
    category: { name: string } | null;
    supplier: { name: string } | null;
    inventoryItems: {
        salonId: string;
        quantity: number;
        salon: { name: string };
    }[];
}

export function ProductList() {
    const [products, setProducts] = useState<Product[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [search, setSearch] = useState("");

    const loadProducts = async () => {
        setIsLoading(true);
        try {
            const params = new URLSearchParams();
            if (search) params.append("search", search);

            const response = await fetch(`/api/inventory/products?${params.toString()}`);
            if (response.ok) {
                const data = await response.json();
                setProducts(data);
            } else {
                toast.error("Не удалось загрузить товары");
            }
        } catch (error) {
            console.error("Error loading products:", error);
            toast.error("Ошибка загрузки товаров");
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        const debounce = setTimeout(() => {
            loadProducts();
        }, 500);
        return () => clearTimeout(debounce);
    }, [search]);

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <div className="relative w-full max-w-sm">
                    <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                        placeholder="Поиск товаров..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="pl-8"
                    />
                </div>
                <AddProductModal onSuccess={loadProducts} />
            </div>

            <div className="rounded-md border">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Название</TableHead>
                            <TableHead>Артикул</TableHead>
                            <TableHead>Категория</TableHead>
                            <TableHead>Поставщик</TableHead>
                            <TableHead>Остаток</TableHead>
                            <TableHead className="w-[50px]"></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoading ? (
                            <TableRow>
                                <TableCell colSpan={6} className="h-24 text-center">
                                    <div className="flex justify-center">
                                        <Spinner />
                                    </div>
                                </TableCell>
                            </TableRow>
                        ) : products.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={6} className="h-24 text-center">
                                    Товары не найдены
                                </TableCell>
                            </TableRow>
                        ) : (
                            products.map((product) => {
                                // Calculate total stock across all salons
                                const totalStock = product.inventoryItems.reduce((sum, item) => sum + item.quantity, 0);
                                const isLowStock = totalStock <= product.minQuantity;

                                return (
                                    <TableRow key={product.id}>
                                        <TableCell className="font-medium">
                                            <div className="flex flex-col">
                                                <span>{product.name}</span>
                                                {isLowStock && (
                                                    <span className="flex items-center text-xs text-destructive mt-1">
                                                        <AlertTriangle className="h-3 w-3 mr-1" /> Мало на складе
                                                    </span>
                                                )}
                                            </div>
                                        </TableCell>
                                        <TableCell>{product.sku || "-"}</TableCell>
                                        <TableCell>{product.category?.name || "-"}</TableCell>
                                        <TableCell>{product.supplier?.name || "-"}</TableCell>
                                        <TableCell>
                                            <Badge variant={isLowStock ? "destructive" : "secondary"}>
                                                {totalStock} {product.unit}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" className="h-8 w-8 p-0">
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                                    <DropdownMenuItem>Редактировать</DropdownMenuItem>
                                                    <DropdownMenuItem>История движения</DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}
