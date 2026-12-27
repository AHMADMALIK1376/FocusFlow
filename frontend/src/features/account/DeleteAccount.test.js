import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import DeleteAccount from "./DeleteAccount";
import { authAPI } from "../../services/api";

const mockLogout = jest.fn();
const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({ useNavigate: () => mockNavigate }), { virtual: true });
jest.mock("../../components/auth/UserContext", () => ({ useUser: () => ({ logout: mockLogout }) }));
jest.mock("../../services/api", () => ({ authAPI: { deleteAccount: jest.fn() } }));

const press = () => fireEvent.click(screen.getByRole("button", { name: /delete my account/i }));

test("the password is sent, then the person is signed out", async () => {
  authAPI.deleteAccount.mockResolvedValue({ success: true });
  render(<DeleteAccount />);
  fireEvent.change(screen.getByLabelText(/type your password/i), { target: { value: "secret 1" } });
  press();
  await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith("/login"));
  expect(authAPI.deleteAccount).toHaveBeenCalledWith({ password: "secret 1" });
  expect(mockLogout).toHaveBeenCalled();
});

test("a wrong password says so and keeps the person signed in", async () => {
  authAPI.deleteAccount.mockRejectedValue(Object.assign(new Error("That password is not right."), { code: "WRONG_PASSWORD" }));
  render(<DeleteAccount />);
  press();
  expect(await screen.findByRole("alert")).toHaveTextContent("That password is not right.");
  expect(mockLogout).not.toHaveBeenCalled();
});

test("a Google account is asked for its email instead", async () => {
  authAPI.deleteAccount.mockRejectedValueOnce(Object.assign(new Error("Type your email address to confirm."), { code: "CONFIRM_EMAIL" })).mockResolvedValueOnce({ success: true });
  render(<DeleteAccount />);
  press();
  fireEvent.change(await screen.findByLabelText(/type your email address/i), { target: { value: "sara@uni.edu" } });
  press();
  await waitFor(() => expect(mockLogout).toHaveBeenCalled());
  expect(authAPI.deleteAccount).toHaveBeenLastCalledWith({ confirmEmail: "sara@uni.edu" });
});
