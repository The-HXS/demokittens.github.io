# Reina XR

Experimental WebXR workspace, isolated from visor360.

## First milestone
Preserve the existing 72 Hz baseline and active immersive XR session. Keep renderer, XR session, camera and telemetry in a stable shell. Load a versioned declarative scene manifest from the same origin, polling outside the render loop. Validate schema and allowed asset origins, stage changes, then swap scene objects atomically and dispose replaced resources. Retain the last known good scene on failure. Never evaluate downloaded JavaScript or put credentials in client files.

## Deployment
Use a branch-specific preview deployment; do not merge into main until tested. Hosting and preview URL are not yet verified. The existing Reina XR baseline source must be imported before implementing changes against it.

## Acceptance
Change a cube material while immersed without page reload or XR session restart; compare FPS and P95 before and after. Then add an in-world status/control panel and articulated stick avatar. Panoramic seam work is deferred.
