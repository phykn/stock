import { Component } from "react";
import type { ReactNode } from "react";

interface Props {
  title: string;
  text: string;
  button: string;
  onClick: () => void;
}

/** A whole screen that says what went wrong and offers the one thing to do about it. */
export const Trouble = ({ title, text, button, onClick }: Props) => (
  <main className="wait">
    <h1>{title}</h1>
    <p>{text}</p>
    <button className="primary" onClick={onClick}>
      {button}
    </button>
  </main>
);

/** Catches a screen that cannot be drawn, which would leave the page blank. */
export class Catch extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError = () => ({ broken: true });

  override render() {
    if (!this.state.broken) return this.props.children;
    const restart = () => {
      location.hash = "#/";
      location.reload();
    };
    return <Trouble title="화면을 보여 주지 못했어요" text="적어 둔 내용은 그대로 있어요." button="처음 화면으로" onClick={restart} />;
  }
}
