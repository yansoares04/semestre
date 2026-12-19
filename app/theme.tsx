"use client";
import { Moon, Sun } from "lucide-react";
import { useEffect } from "react";

export default function Theme() {
  useEffect(() => {
    document.documentElement.classList.toggle(
      "dark",
      localStorage.theme === "dark",
    );
  }, []);
  return (
    <button
      className="theme rounded-full border p-2.5"
      aria-label="Alternar tema"
      onClick={() => {
        localStorage.theme = document.documentElement.classList.toggle("dark")
          ? "dark"
          : "light";
      }}
    >
      <Moon size={18} />
      <Sun size={18} />
    </button>
  );
}
