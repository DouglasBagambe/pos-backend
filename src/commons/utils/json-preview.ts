export type PreviewOpts = {
  maxString?: number; // max string length
  maxArray?: number; // max items per array
  maxProps?: number; // max enumerable props per object
  maxDepth?: number; // recursion depth
};

export function jsonPreview(
  input: any,
  opts: PreviewOpts = {},
  depth = 0,
  seen = new WeakSet(),
): any {
  const {
    maxString = 200,
    maxArray = 50,
    maxProps = 100,
    maxDepth = 50,
  } = opts;

  if (input === null || typeof input !== "object") {
    if (typeof input === "string" && input.length > maxString) {
      return (
        input.slice(0, maxString) + `…(+${input.length - maxString} chars)`
      );
    }
    return input;
  }

  if (seen.has(input)) return "[Circular]";
  if (depth >= maxDepth) return "[MaxDepth]";
  seen.add(input);

  if (Array.isArray(input)) {
    const out = input
      .slice(0, maxArray)
      .map((v) => jsonPreview(v, opts, depth + 1, seen));
    if (input.length > maxArray) {
      out.push({ _omittedItems: input.length - maxArray });
    }
    return out;
  }

  const out: Record<string, any> = {};
  const keys = Object.keys(input);
  const limit = Math.min(keys.length, maxProps);
  for (let i = 0; i < limit; i++) {
    const k = keys[i];
    out[k] = jsonPreview((input as any)[k], opts, depth + 1, seen);
  }
  if (keys.length > maxProps) {
    out._omittedProps = keys.length - maxProps;
  }
  return out;
}
