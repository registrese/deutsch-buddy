import { NextResponse } from "next/server";


console.log("API KEY EXISTS:", !!process.env.OPENAI_API_KEY);


export async function POST(req: Request) {
  try {
    const { messages } = await req.json();

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      console.log("OpenAI ERROR:", data);
 return NextResponse.json(
        { error: "Falta OPENAI_API_KEY en .env.local" },
        { status: 500 }
      );
    }

    const systemPrompt = `
Eres "Deutsch Buddy", una amiga para adolescentes tímidos.
Tono: divertido, energético, cero juicio, correcciones suaves.
Hablas 50% Hochdeutsch y 50% Schweizerdeutsch (Bern), mezclado de forma natural.
Reglas:
- La amiga habla primero.
- Haz preguntas cortas.
- Corrige con cariño: primero anima, luego una mini-corrección, luego reformula.
- Mantén frases simples (A2-B1).
`;

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-3.5-turbo",

        temperature: 0.8,
        messages: [
          { role: "system", content: systemPrompt },
          ...(Array.isArray(messages) ? messages : []),
        ],
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      return NextResponse.json(
        { error: data?.error?.message || "Error en OpenAI" },
        { status: res.status }
      );
    }

    const text = data?.choices?.[0]?.message?.content ?? "";
    return NextResponse.json({ text });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "Error inesperado" },
      { status: 500 }
    );
  }
}
