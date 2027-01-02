import { compare } from "./compare.js";
self.onmessage = async ({ data }) => {
  try {
    self.postMessage(await compare(data));
  } catch {
    self.postMessage({ error: "Could not load the JavaScript engine." });
  }
};
