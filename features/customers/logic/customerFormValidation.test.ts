import { describe, expect, it } from "vitest";
import { emptyCustomerForm, toSaveCustomerRequest, validateCustomerForm } from "./customerFormValidation";

const today = "2026-11-26";
const valid = { ...emptyCustomerForm, name: "Ali Khan", phone: "0300 1234567" };

describe("validateCustomerForm", () => {
  it("needs only a mobile number", () => {
    expect(validateCustomerForm(valid, today)).toEqual({});
    expect(validateCustomerForm({ ...valid, name: "" }, today)).toEqual({});
    expect(validateCustomerForm(emptyCustomerForm, today)).toEqual({ phone: "validation.phoneRequired" });
  });
  it("accepts a CNIC with or without dashes and refuses anything else", () => {
    expect(validateCustomerForm({ ...valid, cnic: "3520212345671" }, today).cnic).toBeUndefined();
    expect(validateCustomerForm({ ...valid, cnic: "35202-1234567-1" }, today).cnic).toBeUndefined();
    expect(validateCustomerForm({ ...valid, cnic: "35202-12345" }, today).cnic).toBe("validation.cnicFormat");
  });
});

describe("toSaveCustomerRequest", () => {
  it("makes a new customer regular and active, without an opening balance", () => {
    expect(toSaveCustomerRequest(valid)).not.toHaveProperty("openingBalance");
    const request = toSaveCustomerRequest(valid);
    expect(request).toMatchObject({ customerTypeCode: "REGULAR", statusCode: "ACTIVE", cnic: null, email: null, cityId: null });
  });
  it("keeps the status of an edited customer", () => {
    expect(toSaveCustomerRequest(valid, "INACTIVE").statusCode).toBe("INACTIVE");
  });
});
