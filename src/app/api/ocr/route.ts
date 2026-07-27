import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { generateObject } from "ai";
import { z } from "zod";
import { visionModel, visionModelPro } from "@/lib/ai";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Set GEMINI_PRO=1 (after enabling Google billing) to use Gemini 2.5 Pro for max accuracy.
const ocrModel = () => (process.env.GEMINI_PRO === "1" ? visionModelPro() : visionModel());

const ODO_PROMPT =
  "This is a close-up photo of a vehicle's ODOMETER or HOUR-METER (digital LCD or analog rolling digits). " +
  "In 'reasoning', briefly note what you see. Then read the MAIN distance/hours number only — ignore the trip meter, fuel gauge, RPM and warning lights. " +
  "Return it as a whole integer (no commas, no decimals). If unreadable, value = null.";

const PUMP_PROMPT =
  "This is a photo of a FUEL PUMP / diesel dispenser display showing up to THREE numbers, usually stacked:\n" +
  "• AMOUNT — total money in ₹ (often largest / top, labelled Amount / Sale / ₹ / Rupees).\n" +
  "• VOLUME — litres dispensed (labelled Volume / Litre / Ltr / L).\n" +
  "• RATE — price per litre in ₹ (labelled Rate / Price / Unit Price / ₹/L); in India this is almost always 80–115.\n" +
  "STEP 1 — in 'reasoning': list every number you can see and the label printed next to it.\n" +
  "STEP 2 — assign them: RATE is the small 80–115 number; VOLUME is the litres; AMOUNT is the biggest. They satisfy AMOUNT = VOLUME × RATE.\n" +
  "Read EXACT digits including decimals (e.g. 99.10, 45.67, 4525.50). If a value is not visible, set it null.";

const pumpSchema = z.object({
  reasoning: z.string().describe("what numbers/labels are visible"),
  amount: z.number().nullable(),
  volume: z.number().nullable(),
  rate: z.number().nullable(),
  confidence: z.enum(["high", "medium", "low"]),
});

function reconcile(o: { amount: number | null; volume: number | null; rate: number | null }) {
  let { amount, volume, rate } = o;
  if (rate != null && (rate < 60 || rate > 140)) rate = null; // implausible fuel price
  if (amount != null && rate && rate > 0) {
    const calc = amount / rate;
    if (volume == null || Math.abs(volume - calc) / calc > 0.05) volume = Math.round(calc * 100) / 100;
  } else if (amount != null && volume && volume > 0 && rate == null) {
    const r = Math.round((amount / volume) * 100) / 100;
    if (r >= 60 && r <= 140) rate = r;
  }
  return { amount, volume, rate };
}
const consistent = (o: { amount: number | null; volume: number | null; rate: number | null }) =>
  o.amount != null && o.volume != null && o.rate != null && Math.abs(o.amount - o.volume * o.rate) / o.amount <= 0.08;

export async function POST(req: Request) {
  if (!(await getSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const form = await req.formData();
    const file = form.get("image");
    const kind = String(form.get("kind") || "odometer");
    if (!file || typeof file === "string") return NextResponse.json({ error: "no image" });
    const bytes = new Uint8Array(await (file as File).arrayBuffer());

    if (kind === "pump") {
      const run = () => generateObject({ model: visionModel(), temperature: 0, schema: pumpSchema,
        messages: [{ role: "user", content: [{ type: "text", text: PUMP_PROMPT }, { type: "image", image: bytes }] }] });

      let best = reconcile((await run()).object);
      // auto-retry once if the first read looks shaky
      if (!consistent(best) || best.volume == null) {
        try {
          const second = reconcile((await run()).object);
          if (consistent(second) && !consistent(best)) best = second;
          else if (best.volume == null && second.volume != null) best = second;
        } catch { /* keep first */ }
      }
      return NextResponse.json({ litres: best.volume, rate: best.rate, amount: best.amount });
    }

    // odometer / hour-meter
    const odoSchema = z.object({ reasoning: z.string(), value: z.number().nullable(), confidence: z.enum(["high", "medium", "low"]) });
    const runOdo = () => generateObject({ model: visionModel(), temperature: 0, schema: odoSchema,
      messages: [{ role: "user", content: [{ type: "text", text: ODO_PROMPT }, { type: "image", image: bytes }] }] });
    let res = (await runOdo()).object;
    if (res.value == null || res.confidence === "low") {
      try { const r2 = (await runOdo()).object; if (r2.value != null) res = r2; } catch { /* keep */ }
    }
    return NextResponse.json({ value: res.value, confidence: res.confidence });
  } catch (e) {
    return NextResponse.json({ value: null, litres: null, rate: null, error: e instanceof Error ? e.message.slice(0, 200) : "ocr failed" });
  }
}
