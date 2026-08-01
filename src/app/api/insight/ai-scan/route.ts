import { NextResponse } from "next/server";
import { createTelemetryAdapter } from "@/lib/telemetry-ingestion";
import { AiFraudDetectionService } from "@/lib/ai-fraud";

export async function POST() {
  try {
    const adapter = createTelemetryAdapter('A'); // DummyDataGenerator
    const stream = await adapter.fetchStream();
    
    const aiService = new AiFraudDetectionService();
    await aiService.processTelemetry(stream);
    
    return NextResponse.json({ ok: true, processed: stream.length });
  } catch (error) {
    console.error("[API] /insight/ai-scan error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
