import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { logger } from '@/lib/production-logger';


// GET /api/inventory/suppliers - List all suppliers
export async function GET(request: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user) {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        const suppliers = await prisma.supplier.findMany({
            orderBy: {
                name: 'asc'
            },
            include: {
                _count: {
                    select: { products: true }
                }
            }
        });

        return NextResponse.json(suppliers);
    } catch (error) {
        logger.error("Error fetching suppliers:", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

// POST /api/inventory/suppliers - Create new supplier
export async function POST(request: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user) {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        const body = await request.json();
        const { name, contactName, phone, email, address } = body;

        if (!name) {
            return new NextResponse("Name is required", { status: 400 });
        }

        const supplier = await prisma.supplier.create({
            data: {
                name,
                contactName,
                phone,
                email,
                address
            }
        });

        return NextResponse.json(supplier);
    } catch (error) {
        logger.error("Error creating supplier:", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}
