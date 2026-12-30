import type { CSSProperties } from "react";
import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

// sonner의 기본 모양이 클래스보다 나중에 붙어서, 색과 크기는 변수와 style로 준다.
const Toaster = (props: ToasterProps) => {
  return (
    <Sonner
      className="toaster"
      style={
        {
          "--normal-bg": "var(--card)",
          "--normal-text": "var(--foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "18px",
          fontFamily: "var(--font-app)",
        } as CSSProperties
      }
      toastOptions={{
        style: { fontSize: "clamp(13px, calc(15rem / var(--rem)), 30px)", lineHeight: 1.45 },
        actionButtonStyle: {
          minHeight: 44,
          padding: "0 16px",
          borderRadius: 14,
          fontSize: "inherit",
          fontWeight: 700,
          background: "var(--primary-fill)",
          color: "var(--on-fill)",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
