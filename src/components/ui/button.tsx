import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { Spinner } from "@/components/Spinner";
import { cn } from "@/lib/utils";

// 어떤 크기든 누르는 곳은 44px 이상이고(min-h-11), 누르는 순간 반응한다(press).
// 글자를 크게 키우면 자르지 않고 줄을 바꾼다. 그래서 높이는 h-가 아니라 min-h-로 준다.
const buttonVariants = cva(
  "press relative inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl text-center text-sm leading-snug font-semibold disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary-fill text-on-fill hover:bg-primary-fill/90",
        destructive: "bg-destructive-fill text-on-fill hover:bg-destructive-fill/90",
        outline: "border border-input bg-card text-foreground hover:bg-muted",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost: "text-foreground hover:bg-muted",
        link: "text-primary underline underline-offset-4",
      },
      size: {
        default: "min-h-11 px-4 py-2",
        sm: "min-h-11 px-3 py-2",
        lg: "min-h-12 px-8 py-2.5",
        icon: "size-11",
        touch: "min-h-12 px-5 py-2.5 text-base font-bold [&_svg]:size-5",
        "touch-icon": "size-11 rounded-full [&_svg]:size-5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /** 보내는 중. 버튼이 잠기고, 크기는 그대로 둔 채 가운데에 회전 표시가 뜬다 */
  pending?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant, size, asChild = false, pending = false, disabled, children, ...props },
    ref,
  ) => {
    const classes = cn(buttonVariants({ variant, size, className }));
    if (asChild) {
      return (
        <Slot className={classes} ref={ref} {...props}>
          {children}
        </Slot>
      );
    }
    return (
      <button
        className={classes}
        ref={ref}
        disabled={disabled || pending}
        aria-busy={pending || undefined}
        {...props}
      >
        {pending ? (
          <>
            <span className="invisible contents">{children}</span>
            <span className="absolute inset-0 flex items-center justify-center">
              <Spinner />
            </span>
          </>
        ) : (
          children
        )}
      </button>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
