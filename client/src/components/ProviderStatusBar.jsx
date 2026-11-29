import { AlertTriangle, CheckCircle2 } from 'lucide-react';

export default function ProviderStatusBar({ providers }) {
  if (!providers) return null;
  const items = [
    { name: 'STT', ...providers.stt },
    { name: 'Parser', ...providers.llm },
    { name: 'TTS', ...providers.tts },
  ];

  return (
    <div className="status-bar" aria-label="Voice and AI Provider Status">
      {items.map((item) => (
        <span
          key={item.name}
          className={`status-pill ${item.keyConfigured ? 'pill-cloud' : 'pill-fallback'}`}
          title={item.label}
        >
          {item.keyConfigured ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
          <strong>{item.name}:</strong> {item.label}
        </span>
      ))}
    </div>
  );
}

