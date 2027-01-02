import variant from "@jitl/quickjs-wasmfile-release-sync";
import {
  newQuickJSWASMModuleFromVariant,
  shouldInterruptAfterDeadline,
} from "quickjs-emscripten-core";

export async function compare({ before, after, check }) {
  const engine = await newQuickJSWASMModuleFromVariant(variant);
  function evaluate(code) {
    try {
      const value = engine.evalCode(
        '"use strict";\n' +
          code +
          "\n;(()=>{ const result = (\n" +
          check +
          '\n); return typeof result === "boolean" ? result : null; })()',
        {
          memoryLimitBytes: 8 * 1024 * 1024,
          shouldInterrupt: shouldInterruptAfterDeadline(Date.now() + 500),
        },
      );
      return typeof value === "boolean"
        ? value
          ? "Pass"
          : "Fail"
        : "Error: check must return true or false";
    } catch (error) {
      return (
        "Error: " + String(error?.message || "Execution failed").slice(0, 220)
      );
    }
  }
  return { before: evaluate(before), after: evaluate(after) };
}
