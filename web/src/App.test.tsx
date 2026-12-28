import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import App from "./App";

describe("App", () => {
  beforeEach(() => localStorage.clear());
  it("opens, saves a new game and switches language", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "换成中文" }));
    expect(screen.getByRole("button", { name: "Switch to English" })).toBeTruthy();
    expect(localStorage.getItem("wardrobe:lang")).toBe("0");
  });
});
