"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProductList } from "@/components/inventory/product-list";
import { AddTransactionModal } from "@/components/inventory/add-transaction-modal";
import { Package, AlertTriangle, TrendingUp, History } from "lucide-react";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSiteSettings } from "@/components/site-settings-provider";
import { getTenantConfig, isModuleEnabled } from "@/lib/tenant-config";

export default function InventoryPage() {
    const router = useRouter();
    const { settings } = useSiteSettings();
    const tenantConfig = getTenantConfig(settings);
    const inventoryEnabled = isModuleEnabled(tenantConfig, "inventory");

    useEffect(() => {
        if (!inventoryEnabled) {
            router.replace("/");
        }
    }, [inventoryEnabled, router]);

    if (!inventoryEnabled) {
        return null;
    }

    return (
        <div className="flex-1 space-y-4 p-8 pt-6">
            <div className="flex items-center justify-between space-y-2">
                <h2 className="text-3xl font-bold tracking-tight">Складской учет</h2>
                <div className="flex items-center space-x-2">
                    <AddTransactionModal />
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">
                            Всего товаров
                        </CardTitle>
                        <Package className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">--</div>
                        <p className="text-xs text-muted-foreground">
                            +2 с прошлого месяца
                        </p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">
                            Заканчиваются
                        </CardTitle>
                        <AlertTriangle className="h-4 w-4 text-destructive" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-destructive">--</div>
                        <p className="text-xs text-muted-foreground">
                            Требуют закупки
                        </p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">
                            Стоимость склада
                        </CardTitle>
                        <TrendingUp className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">-- ₽</div>
                        <p className="text-xs text-muted-foreground">
                            В закупочных ценах
                        </p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">
                            Движение за месяц
                        </CardTitle>
                        <History className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">--</div>
                        <p className="text-xs text-muted-foreground">
                            Операций
                        </p>
                    </CardContent>
                </Card>
            </div>

            <Tabs defaultValue="products" className="space-y-4">
                <TabsList>
                    <TabsTrigger value="products">Товары</TabsTrigger>
                    <TabsTrigger value="movements">Движение</TabsTrigger>
                    <TabsTrigger value="suppliers">Поставщики</TabsTrigger>
                </TabsList>
                <TabsContent value="products" className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Список товаров</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <ProductList />
                        </CardContent>
                    </Card>
                </TabsContent>
                <TabsContent value="movements" className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>История операций</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="flex h-[450px] items-center justify-center text-muted-foreground">
                                История операций будет доступна в следующем обновлении
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
                <TabsContent value="suppliers" className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Поставщики</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="flex h-[450px] items-center justify-center text-muted-foreground">
                                Управление поставщиками будет доступно в следующем обновлении
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}
