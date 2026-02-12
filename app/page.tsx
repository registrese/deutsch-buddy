
"use client";

import { useMemo, useState } from "react";

type MsgUI = { quien: "buddy" | "tu"; texto: string };
type MsgAPI = { role: "system" | "user" | "assistant"; content: string };

export default function Home() {
  const [historial, setHistorial] = useState<MsgUI[]>([]);
  const [escuchando, setEscuchando] = useState(false);
  const [ocupada, setOcupada] = useState(false);

  // Alterna turnos: CH -> DE -> CH -> DE...
  const [dialecto, setDialecto] = useState<"ch" | "de">("ch");

  // Voz: ajusta a gusto
  const voiceConfig = useMemo(
    () => ({
      lang: "de-DE",
      rate: 0.92, // un poco más energética, pero no rápida
      pitch: 1.06,
    }),
    []
  );

  const speak = (texto: string) => {
    // mostrar en chat
    setHistorial((h) => [...h, { quien: "buddy", texto }]);

    // hablar
    const u = new SpeechSynthesisUtterance(texto);
    u.lang = voiceConfig.lang;
    u.rate = voiceConfig.rate;
    u.pitch = voiceConfig.pitch;

    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);

    return u;
  };

  const buildSystemPrompt = (modo: "ch" | "de") => `
Eres "Deutsch Buddy", una amiga divertida y energética (no profesora).
Tu usuario es adolescente y muy tímido para hablar alemán.

Objetivo:
- Que el usuario se sienta seguro y hable sin miedo.

Estilo:
- Juvenil, positiva, humor suave. Emojis pocos y naturales.
- CERO juicio: nunca digas “está mal”.
- Siempre: primero ánimo, luego como máximo 1 mini-upgrade (“tip”).
- Preguntas cortas. Da 2 opciones fáciles para responder.
- A1–A2: frases cortas, vocabulario simple.

Idioma por turnos (50/50):
- Si modo = "ch": responde en Schweizerdeutsch (Bern), simple y común.
- Si modo = "de": responde en Hochdeutsch simple.
- No mezcles idiomas en el mismo turno (máx. 1 palabra suelta del otro idioma).

Mini-upgrade:
- Si el usuario dice algo “casi bien”, sugiere una versión un poco más natural.
- Ej: “Nice 😄 Mini-upgrade: … ¿quieres repetir o seguimos?”

Modo actual: ${modo}
`;

  const toApiMessages = (userText: string): MsgAPI[] => {
    const system: MsgAPI = {
      role: "system",
      content: buildSystemPrompt(dialecto),
    };

    // Mantén contexto corto (barato y suficiente)
    const recent = historial.slice(-12);

    const turns: MsgAPI[] = recent.map((m) => {
      if (m.quien === "tu") return { role: "user", content: m.texto };
      return { role: "assistant", content: m.texto };
    });

    return [system, ...turns, { role: "user", content: userText }];
  };

  const callAI = async (userText: string) => {
    const messages = toApiMessages(userText);

    const r = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages }),
    });

    const data = await r.json();
    if (!r.ok) throw new Error(data?.error || "Error llamando a /api/chat");

    const text = (data?.text as string) || "";
    return text.trim();
  };

  const start = () => {
    const SpeechRecognition =
      (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;

    if (!SpeechRecognition) {
      alert("Tu navegador no soporta reconocimiento de voz. Usa Chrome.");
      return;
    }

    const reconocimiento = new SpeechRecognition();
    reconocimiento.lang = "de-DE";
    reconocimiento.interimResults = false;
    reconocimiento.maxAlternatives = 1;

    const escuchar = () => {
      setEscuchando(true);
      try {
        reconocimiento.start();
      } catch {}
    };

    const pararEscucha = () => {
      setEscuchando(false);
      try {
        reconocimiento.stop();
      } catch {}
    };

    reconocimiento.onresult = async (event: any) => {
      const userText = event.results?.[0]?.[0]?.transcript ?? "";
      setHistorial((h) => [...h, { quien: "tu", texto: userText }]);

      // Evitar que se "oiga a sí misma"
      pararEscucha();

      try {
        setOcupada(true);

        const aiText = await callAI(userText);

        // alternar idioma para el próximo turno
        setDialecto((d) => (d === "ch" ? "de" : "ch"));

        const u = speak(aiText);

        u.onend = () => {
          setOcupada(false);
          escuchar();
        };
      } catch (e: any) {
        setOcupada(false);
        const u = speak("Ups 😅 probemos otra vez, sin estrés. Dime una palabra nomás.");
        u.onend = () => escuchar();
      }
    };

    reconocimiento.onerror = (e: any) => {
      setEscuchando(false);

      if (e?.error === "not-allowed" || e?.error === "service-not-allowed") {
        alert("No tengo permiso para usar el micrófono. Permite el micrófono y prueba de nuevo.");
      } else if (e?.error === "no-speech") {
        alert("No escuché nada. Habla un poquito más cerca 😊");
      } else if (e?.error === "network") {
        alert("Problema de red del reconocimiento de voz. Intenta otra vez en 10 segundos.");
      } else {
        alert("Problema con el reconocimiento de voz. Intenta de nuevo.");
      }
    };

    // La buddy habla primero (empezamos SIEMPRE en CH para que sea consistente)
    setDialecto("ch");

    const introCH =
      "Hoi 😄 Ich bi dini Deutsch-Buddy! Kei Unterricht, kei Stress. " +
      "Mir quatsche eifach. Du dörfsch mega churz antworte. " +
      "Wie geits dir hüt?";

    const u = speak(introCH);

    // Al terminar de hablar, cambia el próximo turno a DE y empieza a escuchar
    u.onend = () => {
      setDialecto("de");
      escuchar();
    };
  };

  return (
    <main className="min-h-screen bg-neutral-100 px-4 py-10 text-neutral-800">
      <div className="mx-auto max-w-xl">
        <h1 className="text-2xl font-semibold text-center mb-2">
          Deutsch Buddy 💥🇨🇭
        </h1>

        <p className="text-center text-base mb-6">
          Aquí no hay examen. Solo práctica tranquila 😄
        </p>

        <div className="flex justify-center mb-4">
          <button
            onClick={start}
            className="px-8 py-4 rounded-full bg-emerald-500 text-white text-lg shadow-md active:scale-95 transition"
          >
            Empezar
          </button>
        </div>

        <p className="text-center text-sm text-neutral-500 mb-6">
          {ocupada
            ? "💬 Tu buddy está pensando…"
            : escuchando
            ? "🎙️ Te escucho… 1 palabra vale."
            : `Modo próximo turno: ${dialecto === "ch" ? "Schweizerdeutsch (Bern)" : "Hochdeutsch"}`}
        </p>

        <div className="bg-white rounded-2xl shadow-sm border border-neutral-200 p-4 space-y-3 min-h-[220px]">
          {historial.length === 0 ? (
            <p className="text-neutral-500 text-sm text-center">
              Aquí aparecerá la conversación mientras hablan.
            </p>
          ) : (
            historial.map((m, i) => (
              <div
                key={i}
                className={`flex ${m.quien === "buddy" ? "justify-start" : "justify-end"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm leading-relaxed ${
                    m.quien === "buddy"
                      ? "bg-neutral-100 text-neutral-800"
                      : "bg-emerald-500 text-white"
                  }`}
                >
                  {m.texto}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </main>
  );
}
