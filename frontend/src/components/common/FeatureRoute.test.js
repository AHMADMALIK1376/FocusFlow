import React from "react";
import { render, screen } from "@testing-library/react";
import FeatureRoute from "./FeatureRoute";

jest.mock("react-router-dom", () => ({
  Navigate: ({ to }) => <p>redirected to {to}</p>,
}), { virtual: true });

const page = (feature) => render(
  <FeatureRoute feature={feature}><p>the real page</p></FeatureRoute>
);

test("a v1-disabled feature sends a direct visit back to the dashboard", () => {
  page("notes");
  expect(screen.getByText("redirected to /dashboard")).toBeInTheDocument();
  expect(screen.queryByText("the real page")).not.toBeInTheDocument();
});

test("every feature not in the disabled list renders the page normally", () => {
  page("habits");
  expect(screen.getByText("the real page")).toBeInTheDocument();
});
