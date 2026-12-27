// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TextCompare from "./TextCompare";
import { readFileText, ReadError, type FileText } from "./readText";
import { STRINGS } from "./textCompareStrings";

vi.mock("./readText", async (original) => ({ ...(await original<typeof import("./readText")>()), readFileText: vi.fn() }));

const user = () => userEvent.setup({ delay: null });
const click = (name: string | RegExp) => user().click(screen.getByRole("button", { name }));
const marked = (tag: "del" | "ins") => [...document.querySelectorAll(`.tds-card ${tag}`)].map((el) => el.textContent);
const file = (over: Partial<FileText>): FileText => ({ text: "", isPdf: false, emptyPages: 0, pages: 0, ...over });
const choose = async (label: RegExp) =>
  user().upload(screen.getByLabelText(label, { selector: "input" }), new File(["x"], "vertrag.pdf", { type: "application/pdf" }));

beforeEach(() => {
  window.matchMedia = vi.fn().mockReturnValue({ matches: true });
});
afterEach(cleanup);

describe("comparing", () => {
  it("shows the example's differences after a click on compare", async () => {
    render(<TextCompare />);
    await click("Beispiel laden");
    expect(marked("ins")).toEqual([]);
    await click("Vergleichen");
    expect(screen.getByText("Zeilen geändert: 2, hinzugefügt: 1, entfernt: 0.")).toBeTruthy();
    expect(marked("del")).toEqual(["März", "vier Wochen"]);
    expect(marked("ins")).toEqual(["April", "drei Monate", STRINGS.de.exampleNew.split("\n")[4]]);
  });

  it("finds the same differences in the English interface", async () => {
    render(<TextCompare lang="en" />);
    await click("Load example");
    await click("Compare");
    expect(screen.getByText("Lines changed: 2, added: 1, removed: 0.")).toBeTruthy();
  });

  it("asks for both versions instead of reporting everything as new", async () => {
    render(<TextCompare />);
    await user().type(screen.getByLabelText("Neue Fassung"), "abc");
    await click("Vergleichen");
    expect(screen.getByRole("alert").textContent).toBe(STRINGS.de.needBoth);
  });

  it("says that equal texts are equal", async () => {
    render(<TextCompare />);
    for (const label of ["Alte Fassung", "Neue Fassung"]) await user().type(screen.getByLabelText(label), "gleich");
    await click("Vergleichen");
    expect(screen.getByText(STRINGS.de.equal)).toBeTruthy();
  });

  it("withdraws the result when a text changes", async () => {
    render(<TextCompare />);
    await click("Beispiel laden");
    await click("Vergleichen");
    await user().type(screen.getByLabelText("Alte Fassung"), "x");
    expect(marked("ins")).toEqual([]);
  });
});

describe("files", () => {
  describe("read for real", () => {
    const pick = async (name: string, content: BlobPart) => {
      const real = await vi.importActual<typeof import("./readText")>("./readText");
      vi.mocked(readFileText).mockImplementation(real.readFileText);
      render(<TextCompare />);
      await user().upload(screen.getByLabelText(/Alte Fassung: Datei/, { selector: "input" }), new File([content], name));
    };

    it("explains the way for a Word document instead of rejecting it", async () => {
      await pick("brief.docx", new Uint8Array([0x50, 0x4b, 3, 4, 0, 0]));
      expect((await screen.findByRole("alert")).textContent).toBe(STRINGS.de.problems["not-text"]);
    });

    it("reads a text file whatever its extension", async () => {
      await pick("config.toml", "port = 80");
      await waitFor(() => expect(screen.getByLabelText<HTMLTextAreaElement>("Alte Fassung").value).toBe("port = 80"));
    });
  });

  it("compares a PDF as running text", async () => {
    vi.mocked(readFileText).mockResolvedValue(file({ text: "Frist\n14 Tage", isPdf: true, pages: 1 }));
    render(<TextCompare />);
    await choose(/Alte Fassung: Datei/);
    await waitFor(() => expect(screen.getByLabelText<HTMLTextAreaElement>("Alte Fassung").value).toBe("Frist\n14 Tage"));
    expect(screen.getByRole("button", { name: "Fließtext" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("drops the file name once the sides are swapped", async () => {
    vi.mocked(readFileText).mockResolvedValue(file({ text: "a", isPdf: true, pages: 1 }));
    render(<TextCompare />);
    await choose(/Alte Fassung: Datei/);
    expect(await screen.findByText("vertrag.pdf")).toBeTruthy();
    await click("Seiten tauschen");
    expect(screen.queryByText("vertrag.pdf")).toBeNull();
    expect(screen.getByLabelText<HTMLTextAreaElement>("Neue Fassung").value).toBe("a");
  });

  it("names a scanned PDF instead of comparing nothing", async () => {
    vi.mocked(readFileText).mockRejectedValue(new ReadError("no-text-layer"));
    render(<TextCompare />);
    await choose(/Alte Fassung: Datei/);
    expect((await screen.findByRole("alert")).textContent).toBe(STRINGS.de.problems["no-text-layer"]);
  });

  it("warns when single pages carry no text", async () => {
    vi.mocked(readFileText).mockResolvedValue(file({ text: "a", isPdf: true, emptyPages: 2, pages: 5 }));
    render(<TextCompare />);
    await choose(/Neue Fassung: Datei/);
    expect(await screen.findByText(STRINGS.de.emptyPages(2, 5))).toBeTruthy();
  });
});
