import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { logger } from '@/lib/production-logger';


// GET /api/inventory/products - List all products
export async function GET(request: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user) {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        const searchParams = request.nextUrl.searchParams;
        const search = searchParams.get('search') || '';
        const categoryId = searchParams.get('categoryId');

        const where: any = {};

        if (search) {
            where.OR = [
                { name: { contains: search, mode: 'insensitive' } },
                { sku: { contains: search, mode: 'insensitive' } },
                { barcode: { contains: search, mode: 'insensitive' } },
            ];
        }

        if (categoryId && categoryId !== 'all') {
            where.categoryId = categoryId;
        }

        const products = await prisma.product.findMany({
            where,
            include: {
                category: true,
                supplier: true,
                inventoryItems: {
                    include: {
                        salon: true
                    }
                }
            },
            orderBy: {
                name: 'asc'
            }
        });

        return NextResponse.json(products);
    } catch (error) {
        logger.error("Error fetching products:", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

// POST /api/inventory/products - Create new product
export async function POST(request: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user) {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        const body = await request.json();
        const {
            name,
            sku,
            barcode,
            description,
            unit,
            costPrice,
            sellingPrice,
            minQuantity,
            categoryId,
            supplierId
        } = body;

        if (!name) {
            return new NextResponse("Name is required", { status: 400 });
        }

        const product = await prisma.product.create({
            data: {
                name,
                sku,
                barcode,
                description,
                unit: unit || 'pcs',
                costPrice: parseFloat(costPrice || 0),
                sellingPrice: parseFloat(sellingPrice || 0),
                minQuantity: parseInt(minQuantity || 0),
                categoryId,
                supplierId
            }
        });

        return NextResponse.json(product);
    } catch (error) {
        logger.error("Error creating product:", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}
