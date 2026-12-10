import { screen } from "@testing-library/react-native";

/**
 * Everything the rendered screen says (Overload 2.0 A6, spec §7.3): the text
 * of every `Text` node, including text nested inside a row, a banner or a
 * list header, plus every spoken label and hint, one per line. The iPhone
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
      props?: { accessibilityLabel?: unknown; accessibilityHint?: unknown };
      children?: unknown;
    };
    for (const spoken of [
      n.props?.accessibilityLabel,
      n.props?.accessibilityHint,
    ]) {
      if (typeof spoken === "string" && spoken.length > 0) out.push(spoken);
    }
    walk(n.children);
  };
  walk(screen.toJSON());
  return out.join("\n");
}
