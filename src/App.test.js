import { render, screen, fireEvent } from "@testing-library/react";
import App from "./App";
import { angklungAudio } from "./audio/angklungAudio";

beforeEach(() => {
  jest.spyOn(angklungAudio, "preload").mockResolvedValue(undefined);
  jest.spyOn(angklungAudio, "unlock").mockResolvedValue(undefined);
  jest.spyOn(angklungAudio, "startNote").mockImplementation(() => {});
  jest.spyOn(angklungAudio, "stopNote").mockImplementation(() => {});
  jest.spyOn(angklungAudio, "stopAll").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

test("renders Virtual Angklung heading and all 10 bamboo instruments", () => {
  render(<App />);
  expect(screen.getByText(/Virtual Angklung/i)).toBeInTheDocument();
  const buttons = screen.getAllByRole("button", { name: /^Angklung \d+/i });
  expect(buttons).toHaveLength(10);
});

test("plays multiple notes simultaneously with keyboard in hold mode", () => {
  render(<App />);

  fireEvent.keyDown(window, { key: "1" });
  fireEvent.keyDown(window, { key: "3" });
  fireEvent.keyDown(window, { key: "5" });

  expect(angklungAudio.startNote).toHaveBeenCalledWith("1");
  expect(angklungAudio.startNote).toHaveBeenCalledWith("3");
  expect(angklungAudio.startNote).toHaveBeenCalledWith("5");

  expect(
    screen.getByRole("button", { name: /^Angklung 1 /i })
  ).toHaveAttribute("aria-pressed", "true");
  expect(
    screen.getByRole("button", { name: /^Angklung 3 /i })
  ).toHaveAttribute("aria-pressed", "true");
  expect(
    screen.getByRole("button", { name: /^Angklung 5 /i })
  ).toHaveAttribute("aria-pressed", "true");

  // Releasing key 3 keeps 1 and 5 sounding together
  fireEvent.keyUp(window, { key: "3" });
  expect(angklungAudio.stopNote).toHaveBeenCalledWith("3");
  expect(
    screen.getByRole("button", { name: /^Angklung 1 /i })
  ).toHaveAttribute("aria-pressed", "true");
  expect(
    screen.getByRole("button", { name: /^Angklung 3 /i })
  ).toHaveAttribute("aria-pressed", "false");
  expect(
    screen.getByRole("button", { name: /^Angklung 5 /i })
  ).toHaveAttribute("aria-pressed", "true");

  // Space stops all active notes
  fireEvent.keyDown(window, { key: " " });
  expect(angklungAudio.stopAll).toHaveBeenCalled();
  expect(
    screen.getByRole("button", { name: /^Angklung 1 /i })
  ).toHaveAttribute("aria-pressed", "false");
});

test("ignores repeated keydown events and supports A-; alternate keys", () => {
  render(<App />);

  fireEvent.keyDown(window, { key: "a" });
  fireEvent.keyDown(window, { key: "a", repeat: true });
  fireEvent.keyDown(window, { key: "d" });

  expect(angklungAudio.startNote).toHaveBeenCalledTimes(2);
  expect(angklungAudio.startNote).toHaveBeenNthCalledWith(1, "1");
  expect(angklungAudio.startNote).toHaveBeenNthCalledWith(2, "3");

  fireEvent.keyUp(window, { key: "a" });
  expect(angklungAudio.stopNote).toHaveBeenCalledWith("1");
});

test("latch mode toggles notes on and off to layer chords together", () => {
  render(<App />);

  fireEvent.click(screen.getByRole("button", { name: "Latch" }));

  fireEvent.keyDown(window, { key: "1" });
  fireEvent.keyUp(window, { key: "1" });
  fireEvent.keyDown(window, { key: "5" });
  fireEvent.keyUp(window, { key: "5" });

  expect(
    screen.getByRole("button", { name: /^Angklung 1 /i })
  ).toHaveAttribute("aria-pressed", "true");
  expect(
    screen.getByRole("button", { name: /^Angklung 5 /i })
  ).toHaveAttribute("aria-pressed", "true");

  // Pressing 1 again turns it off while 5 keeps playing
  fireEvent.keyDown(window, { key: "1" });
  fireEvent.keyUp(window, { key: "1" });
  expect(
    screen.getByRole("button", { name: /^Angklung 1 /i })
  ).toHaveAttribute("aria-pressed", "false");
  expect(
    screen.getByRole("button", { name: /^Angklung 5 /i })
  ).toHaveAttribute("aria-pressed", "true");
});

test("switches keyboard label mode and triggers chord preset pads", () => {
  render(<App />);

  fireEvent.click(screen.getByRole("button", { name: "A–;" }));
  expect(
    screen.getByRole("button", { name: /Angklung 1 .* key A/i })
  ).toBeInTheDocument();

  const chordPad = screen.getByRole("button", { name: "I (1–3–5)" });
  fireEvent.pointerDown(chordPad, { button: 0 });
  expect(angklungAudio.startNote).toHaveBeenCalledWith("1");
  expect(angklungAudio.startNote).toHaveBeenCalledWith("3");
  expect(angklungAudio.startNote).toHaveBeenCalledWith("5");
  fireEvent.pointerUp(chordPad);
});

test("stops all notes when window blurs in hold mode", () => {
  render(<App />);

  fireEvent.keyDown(window, { key: "2" });
  expect(
    screen.getByRole("button", { name: /^Angklung 2 /i })
  ).toHaveAttribute("aria-pressed", "true");

  fireEvent.blur(window);
  expect(angklungAudio.stopAll).toHaveBeenCalled();
  expect(
    screen.getByRole("button", { name: /^Angklung 2 /i })
  ).toHaveAttribute("aria-pressed", "false");
});
