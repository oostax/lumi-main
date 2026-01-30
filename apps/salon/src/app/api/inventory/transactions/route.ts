import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { InventoryTransactionType } from '@prisma/client';
import { logger } from '@/lib/production-logger';


// POST /api/inventory/transactions - Create stock movement
export async function POST(request: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user) {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        const body = await request.json();
        const {
            productId,
            salonId,
            type,
            quantity,
            costPrice,
            reason
        } = body;

        if (!productId || !salonId || !type || !quantity) {
            return new NextResponse("Missing required fields", { status: 400 });
        }

        // Start transaction
        const result = await prisma.$transaction(async (tx) => {
            // 1. Create transaction record
            const transaction = await tx.inventoryTransaction.create({
                data: {
                    productId,
                    salonId,
                    type: type as InventoryTransactionType,
                    quantity: parseInt(quantity),
                    costPrice: costPrice ? parseFloat(costPrice) : null,
                    reason,
                    performedBy: session.user.id
                }
            });

            // 2. Update inventory item
            // Check if item exists
            const existingItem = await tx.inventoryItem.findUnique({
                where: {
                    productId_salonId: {
                        productId,
                        salonId
                    }
                }
            });

            if (existingItem) {
                await tx.inventoryItem.update({
                    where: { id: existingItem.id },
                    data: {
                        quantity: {
                            increment: parseInt(quantity) // quantity can be negative for removals
                        }
                    }
                });
            } else {
                await tx.inventoryItem.create({
                    data: {
                        productId,
                        salonId,
                        quantity: parseInt(quantity)
                    }
                });
            }

            return transaction;
        });

        return NextResponse.json(result);
    } catch (error) {
        logger.error("Error creating transaction:", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}
