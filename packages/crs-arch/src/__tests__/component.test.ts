import { describe, it, expect, vi } from "vitest";
import { createComponent } from "../components/component";

describe("createComponent", () => {
  it("создаёт элемент нужного тега", () => {
    const el = createComponent({ tag: "section" });

    expect(el.tagName).toBe("SECTION");
  });

  it("по умолчанию создаёт div", () => {
    const el = createComponent({});

    expect(el.tagName).toBe("DIV");
  });

  it("устанавливает текстовое содержимое", () => {
    const el = createComponent({ content: "Привет" });

    expect(el.textContent).toBe("Привет");
  });

  it("применяет class и classes", () => {
    const el = createComponent({ class: " main ", classes: ["a", "b"] });

    expect(el.className).toContain("main");
    expect(el.classList.contains("a")).toBe(true);
    expect(el.classList.contains("b")).toBe(true);
  });

  it("не выводит classes как отдельный атрибут", () => {
    const el = createComponent({ classes: ["a", "b"] });

    expect(el.hasAttribute("classes")).toBe(false);
  });

  it("устанавливает атрибуты и обрабатывает булевы значения", () => {
    const el = createComponent({
      tag: "input",
      type: "text",
      required: true,
      disabled: false,
    } as any);

    expect(el.getAttribute("type")).toBe("text");
    expect(el.hasAttribute("required")).toBe(true);
    expect(el.hasAttribute("disabled")).toBe(false);
  });

  it("вешает обработчики событий", () => {
    const onClick = vi.fn();
    const el = createComponent({ events: { click: onClick } });

    el.click();

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("добавляет дочерние элементы после кадра рендера", async () => {
    const child = document.createElement("span");
    const el = createComponent({ children: [child] });

    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );

    expect(el.contains(child)).toBe(true);
  });
});
