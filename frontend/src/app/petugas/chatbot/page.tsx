"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ErrorBanner } from "@/components/SharedUI";
import { apiFetch } from "@/lib/api";
import type { Beneficiary, ChatMessage } from "@/lib/types";

const QUICK_PROMPTS = [
  "Jelaskan arti skor prioritas tinggi, sedang, dan rendah",
  "Bagaimana cara membaca grafik SHAP?",
  "Mengapa faktor penghasilan memengaruhi skor keluarga ini?",
  "Apakah keluarga ini layak atau tidak menerima bantuan?",
];

export default function PetugasChatbotPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<ChatMessage[]>("/chatbot/history")
      .then(setMessages)
      .catch(() => setMessages([]));
    apiFetch<Beneficiary[]>("/beneficiaries")
      .then((b) => {
        setBeneficiaries(b);
        if (b.length > 0) setSelectedId(b[0].id);
      })
      .catch(() => setBeneficiaries([]));
  }, []);

  const sendQuestion = async (text: string) => {
    const q = text.trim();
    if (!q) return;
    setSending(true);
    setError("");
    try {
      const res = await apiFetch<ChatMessage>("/chatbot", {
        method: "POST",
        body: JSON.stringify({
          question: q,
          beneficiary_id: selectedId || null,
        }),
      });
      setMessages((prev) => [...prev, res]);
      setInput("");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Layanan chatbot sedang mengalami gangguan. Silakan coba kembali."
      );
    } finally {
      setSending(false);
    }
  };

  const selectedBen = beneficiaries.find((b) => b.id === selectedId);

  return (
    <AppShell allowedRole="Petugas" breadcrumb="Asisten Chatbot AI">
      <div className="mb-space-md">
        <h1 className="font-headline-lg text-headline-lg text-on-surface">
          Asisten Chatbot BansosSmart AI
        </h1>
        <p className="font-body-sm text-on-surface-variant">
          Tanyakan panduan fitur sistem, istilah ML/XAI, atau penjelasan hasil analisis calon penerima.
        </p>
      </div>

      {error && <ErrorBanner message={error} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md">
        <div className="lg:col-span-8 bg-surface-container-lowest rounded-xl shadow-sm flex flex-col h-[70vh]">
          <div className="p-space-md border-b border-outline-variant/30 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-headline-sm text-primary">
              <span className="material-symbols-outlined">smart_toy</span>
              <span>Asisten Petugas (Bahasa Indonesia)</span>
            </div>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="h-9 px-3 rounded-lg bg-surface-container-low border border-outline-variant/60 font-body-sm"
            >
              <option value="">Konteks Umum Sistem</option>
              {beneficiaries.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.household_code} — {b.head_name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 p-space-md overflow-y-auto flex flex-col gap-3">
            {messages.length === 0 && (
              <div className="p-space-md rounded-xl bg-surface-container-low font-body-sm text-on-surface-variant">
                Halo! Silakan pilih pertanyaan cepat atau ketik pertanyaan Anda di bawah.
                <br />
                <em>
                  Catatan: Chatbot tidak dapat menentukan kelayakan final penerima bantuan.
                </em>
              </div>
            )}
            {messages.map((m) => (
              <div key={m.id} className="flex flex-col gap-2">
                <div className="self-end max-w-[85%] p-3 rounded-xl bg-primary-container text-on-primary font-body-sm">
                  {m.question}
                </div>
                <div
                  className={`self-start max-w-[85%] p-3 rounded-xl font-body-sm whitespace-pre-line ${
                    m.guardrail_triggered
                      ? "bg-amber-50 border border-amber-300 text-amber-950"
                      : "bg-surface-container-low text-on-surface"
                  }`}
                >
                  {m.answer}
                </div>
              </div>
            ))}
          </div>

          <div className="p-space-md border-t border-outline-variant/30">
            <div className="flex flex-wrap gap-1.5 mb-2">
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => sendQuestion(qp)}
                  className="px-2.5 py-1 rounded-full bg-surface-container hover:bg-surface-container-high text-primary font-label-sm text-left"
                >
                  {qp}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendQuestion(input);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ketik pertanyaan Anda..."
                className="flex-1 h-11 px-3 rounded-lg bg-surface-container-low border border-outline-variant font-body-md"
              />
              <button
                type="submit"
                disabled={sending}
                className="px-5 h-11 rounded-lg bg-primary-container text-on-primary font-label-md disabled:opacity-50"
              >
                {sending ? "..." : "Kirim"}
              </button>
            </form>
          </div>
        </div>

        <div className="lg:col-span-4 flex flex-col gap-space-md">
          <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm">
            <h2 className="font-headline-sm text-primary mb-2">
              Referensi Cepat ML &amp; XAI
            </h2>
            <ul className="flex flex-col gap-2 font-body-sm text-on-surface-variant">
              <li>
                <strong>Skor 70–100 (Tinggi):</strong> Disarankan untuk verifikasi lapangan lebih dulu.
              </li>
              <li>
                <strong>Skor 40–69 (Sedang):</strong> Evaluasi dan pengecekan lanjutan.
              </li>
              <li>
                <strong>SHAP (+):</strong> Faktor menaikkan prioritas verifikasi.
              </li>
              <li>
                <strong>SHAP (-):</strong> Faktor menurunkan prioritas verifikasi.
              </li>
            </ul>
          </div>

          {selectedBen?.latest_analysis && (
            <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm">
              <h3 className="font-headline-sm text-on-surface mb-1">
                Faktor Utama {selectedBen.household_code}
              </h3>
              <p className="font-body-sm text-outline mb-2">
                Skor: {selectedBen.latest_analysis.priority_score.toFixed(1)} (
                {selectedBen.latest_analysis.priority_category})
              </p>
              <div className="flex flex-col gap-1.5 font-body-sm">
                {selectedBen.latest_analysis.explanations.slice(0, 3).map((e) => (
                  <div
                    key={e.id}
                    className="p-2 rounded bg-surface-container-low flex justify-between"
                  >
                    <span>{e.feature_name}</span>
                    <strong
                      className={
                        e.contribution_value >= 0 ? "text-error" : "text-emerald-700"
                      }
                    >
                      {e.contribution_value >= 0 ? "+" : ""}
                      {e.contribution_value.toFixed(3)}
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
