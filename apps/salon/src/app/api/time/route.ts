import { NextResponse } from "next/server";
import { logger } from '@/lib/production-logger';


// Simple endpoint to return the current server time
// Used for checking client-server time synchronization
export async function GET() {
  try {
    const serverTime = new Date();
    
    return NextResponse.json({
      serverTime: serverTime.toISOString(),
      timestamp: serverTime.getTime()
    }, {
      headers: {
        // Prevent caching
        'Cache-Control': 'no-store, max-age=0, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      }
    });
  } catch (error) {
    logger.error("Error in time API:", error);
    return NextResponse.json(
      { error: "Failed to retrieve server time" },
      { status: 500 }
    );
  }
} 