# Fleet GMC Permanent Website

## Scope

Publish the existing Fleet GMC Arabic RTL fleet-management dashboard as a persistent managed website. Preserve its Google Apps Script authentication and data connection, dashboard modules, separate private-car and transportation violation workflows, reports, filters, CRUD permissions, and existing visual design.

## Implementation

- Use the existing TanStack Start/Vite application without replacing the dashboard UI.
- Serve `/fleet.html` as the authenticated dashboard entry point and keep `/` as the redirect entry point.
- Run the server-backed build in a Node container on port 3000 so `/api/fleet` can relay requests to Google Apps Script.
- Publish the route manifest and project logo metadata required by managed hosting.
- Use the project’s existing Google Apps Script deployment URL at runtime; no credentials are embedded in the website.
