import { screen } from "@testing-library/react-native";

/**
 * Everything the rendered screen says (Overload 2.0 A6, spec §7.3): the text
 * of every `Text` node, including text nested inside a row, a banner or a
 * list header, plus every spoken label and hint, one per line. A `Text`
 * node's own pieces are joined with nothing between them, as the lifter reads
 * them ("Up" + "grade" is "Upgrade"); separate nodes go on separate lines. The iPhone
 * word guards (`assertIphoneWords`) scan this, so a purchase word anywhere on
 * the screen fails, not only in the strings a test knows about.
 */
export function renderedText(): string {
  const out: string[] = [];
  const walk = (node: unknown): void => {
    if (node === null || node === undefined || typeof node === "boolean") {
      return;
    }
    if (typeof node === "string" || typeof node === "number") {
      out.push(String(node));
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    const n = node as {
      type?: unknown;
      props?: { accessibilityLabel?: unknown; accessibilityHint?: unknown };
      children?: unknown;
    };
    if (n.type === "Text") {
      out.push(textOf(n.children));
      spokenWithin(n);
      return;
    }
    for (const spoken of [
      n.props?.accessibilityLabel,
      n.props?.accessibilityHint,
    ]) {
      if (typeof spoken === "string" && spoken.length > 0) out.push(spoken);
    }
    walk(n.children);
  };
  /** A Text subtree's words, nested Text included, joined as one run. */
  const textOf = (node: unknown): string => {
    if (node === null || node === undefined || typeof node === "boolean") {
      return "";
    }
    if (typeof node === "string" || typeof node === "number") {
      return String(node);
    }
    if (Array.isArray(node)) return node.map(textOf).join("");
    return textOf((node as { children?: unknown }).children);
  };
  /** Spoken labels and hints on a Text node and anything inside it. */
  const spokenWithin = (node: unknown): void => {
    if (node === null || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach(spokenWithin);
      return;
    }
    const n = node as {
      props?: { accessibilityLabel?: unknown; accessibilityHint?: unknown };
      children?: unknown;
    };
    for (const spoken of [
      n.props?.accessibilityLabel,
      n.props?.accessibilityHint,
    ]) {
      if (typeof spoken === "string" && spoken.length > 0) out.push(spoken);
    }
    spokenWithin(n.children);
  };
  walk(screen.toJSON());
  return out.join("\n");
}
