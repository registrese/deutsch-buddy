import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const apiKey = process.env.OPENAI_API_KEY;

    // 1) Si NO hay key, respondemos sin usar "data"
    if (!apiKey) {
      console.log("OPENAI_API_KEY missing (Vercel env not set)");
      return NextResponse.json(
        { error: "Falta OPENAI_API_KEY (revisa Variables de Entorno en Vercel)" },
        { status: 500 }
      );
    }

    const { messages } = await req.json();

    // 2) Llamada al API de OpenAI
    const resp = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.7,
        messages,
      }),
    });

    const data = await resp.json();

    // 3) Si OpenAI responde error, ahora sí existe "data"
    if (!resp.ok) {
      console.log("OpenAI ERROR:", data);
      return NextResponse.json(
        { error: data?.error?.message ?? "OpenAI error" },
        { status: resp.status }
      );
    }

    const text = data?.choices?.[0]?.message?.content ?? "";
    return NextResponse.json({ text });
  } catch (err: any) {
    console.log("API ERROR:", err?.message ?? err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}