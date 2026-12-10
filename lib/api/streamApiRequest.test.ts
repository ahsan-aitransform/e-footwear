import { describe, expect, it } from "vitest";
import { takeCompleteLines } from "./streamApiRequest";

describe("takeCompleteLines", () => {
  it("returns whole lines and keeps the unfinished last one", () => {
    expect(takeCompleteLines('{"a":1}\n{"b":2}\n{"c"')).toEqual({ lines: ['{"a":1}', '{"b":2}'], rest: '{"c"' });
  });

  it("skips empty lines and trims carriage returns", () => {
    expect(takeCompleteLines('{"a":1}\r\n\n\n')).toEqual({ lines: ['{"a":1}'], rest: "" });
  });
});
