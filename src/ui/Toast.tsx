import { useEffect, useState } from "react";

interface Message {
  text: string;
  undo?: () => void;
}

const SHOWN_MS = 5_000;
/** Taking something back needs time to read, decide and reach the button. */
const UNDO_MS = 15_000;

let tell: (message: Message) => void = () => {};

/** Says something briefly at the bottom of the screen, with a way back when `undo` is given. It then also takes back what the message it replaces offered to. */
export const say = (text: string, undo?: () => void) => tell(undo ? { text, undo } : { text });

export function Toast() {
  const [message, setMessage] = useState<Message | null>(null);
  useEffect(() => {
    tell = (next) =>
      setMessage((last) => {
        const [undo, earlier] = [next.undo, last?.undo];
        return undo && earlier ? { text: next.text, undo: () => (undo(), earlier()) } : next;
      });
  }, []);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), message.undo ? UNDO_MS : SHOWN_MS);
    return () => clearTimeout(timer);
  }, [message]);
  return (
    <div className="toast" role="status">
      {message && (
        <p>
          {message.text}
          {message.undo && (
            <button
              onClick={() => {
                message.undo?.();
                setMessage(null);
              }}
            >
              되돌리기
            </button>
          )}
        </p>
      )}
    </div>
  );
}
