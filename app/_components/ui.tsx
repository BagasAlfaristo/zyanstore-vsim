"use client";

import React from "react";

type ButtonVariant = "primary" | "outline";
type ButtonSize = "sm" | "md";

const baseBtn =
  "inline-flex items-center justify-center rounded-xl font-medium transition focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed";
const btnVariant: Record<ButtonVariant, string> = {
  primary: "bg-black text-white hover:bg-neutral-800",
  outline: "border border-neutral-300 text-black hover:bg-neutral-100",
};
const btnSize: Record<ButtonSize, string> = {
  sm: "px-3 py-2 text-sm",
  md: "px-4 py-2",
};

export function Button(
  props: React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: ButtonVariant;
    size?: ButtonSize;
  }
) {
  const { variant = "outline", size = "md", className = "", ...rest } = props;
  return (
    <button
      className={`${baseBtn} ${btnVariant[variant]} ${btnSize[size]} ${className}`}
      {...rest}
    />
  );
}

export function Input(
  props: React.InputHTMLAttributes<HTMLInputElement> & { className?: string }
) {
  const { className = "", ...rest } = props;
  return (
    <input
      className={`w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-black placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-black ${className}`}
      {...rest}
    />
  );
}

export function Card(
  props: React.HTMLAttributes<HTMLDivElement> & { className?: string }
) {
  const { className = "", ...rest } = props;
  return (
    <div
      className={`rounded-2xl border border-neutral-200 bg-white shadow-sm ${className}`}
      {...rest}
    />
  );
}

export function Badge(
  props: { children: React.ReactNode; className?: string } & React.HTMLAttributes<HTMLSpanElement>
) {
  const { children, className = "", ...rest } = props;
  return (
    <span
      className={`inline-flex items-center rounded-full border border-neutral-300 px-2 py-0.5 text-xs font-medium ${className}`}
      {...rest}
    >
      {children}
    </span>
  );
}

export function Page({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white text-black">
      <div className="mx-auto max-w-5xl px-4 py-8">{children}</div>
    </div>
  );
}

export function Header(
  props: {
    title: string;
    subtitle?: string;
    right?: React.ReactNode;
  }
) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{props.title}</h1>
        {props.subtitle ? (
          <p className="mt-1 text-sm text-neutral-600">{props.subtitle}</p>
        ) : null}
      </div>
      {props.right ? <div className="shrink-0">{props.right}</div> : null}
    </div>
  );
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <div className="text-sm font-medium text-neutral-700">{children}</div>;
}
