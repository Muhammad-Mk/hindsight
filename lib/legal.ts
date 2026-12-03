// Who runs the service, shown on the legal pages. Set these on the server.
export const LEGAL = {
  name: process.env.LEGAL_NAME || "Hindsight",
  email: process.env.CONTACT_EMAIL || "",
  jurisdiction: process.env.LEGAL_JURISDICTION || "Finland",
  updated: "3 December 2026",
};
