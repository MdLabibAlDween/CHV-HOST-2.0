import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { addLead } from "@/lib/content";
import { allow, clientIp } from "@/lib/rate-limit";

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  subject: z.string().trim().min(2).max(150),
  message: z.string().trim().min(5).max(5000),
  page: z.string().max(200).optional(),
  department: z.enum(["Sales", "Technical support", "Billing", "Migration"]).optional(),
  site: z.string().trim().max(200).optional().or(z.literal("")),
  website: z.string().max(0).optional(), // honeypot: must stay empty
});

export async function POST(req: NextRequest) {
  if (!allow(`contact:${clientIp(req.headers)}`, 5, 10 * 60_000)) {
    return NextResponse.json({ error: "Too many messages. Please try again later." }, { status: 429 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Please fill in every required field." }, { status: 400 });
  const { website: _hp, ...data } = parsed.data;
  void _hp;
  await addLead({ id: crypto.randomUUID(), at: new Date().toISOString(), ...data, phone: data.phone || undefined, site: data.site || undefined });
  return NextResponse.json({ ok: true });
}
