# FORM / STUDY — Project Guidelines

## Product vision

FORM / STUDY is a digital ceramics design studio for exploring, creating and customising ceramic vessels.

It should feel like a sophisticated creative tool for ceramic artists and students, not a generic web application.

## Design principles

- Minimal, editorial, Bauhaus-inspired design.
- Warm neutral backgrounds and carefully selected accent colours.
- Large, visually prominent 3D objects.
- Intuitive creative controls.
- Smooth, responsive interactions.
- Consistent typography, spacing and visual language.

## Development principles

- Inspect existing code before making changes.
- Preserve working functionality.
- Reuse existing components and architecture where appropriate.
- Avoid unnecessary dependencies.
- Keep geometry generation, materials, editor controls and application state separate.
- Keep code modular and understandable.
- Avoid introducing unnecessary backend infrastructure.

## 3D principles

- Ceramic vessels should be generated parametrically wherever possible.
- Geometry must respond reliably to user input.
- Distinguish between vessel geometry, surface finishes and material properties.
- Avoid hardcoded geometry for shapes that should be editable.
- Ensure geometry remains valid when dimensions change.
- Prioritise smooth surfaces and visually appealing lighting.

## User experience

- Every control should have a clear purpose.
- Provide sensible defaults and reset options.
- Preserve user work when navigating between application areas.
- Provide helpful empty states and error messages.
- Support desktop and mobile layouts.

## Agent workflow

- For substantial changes, inspect the codebase and produce an implementation plan before coding.
- Work on one well-defined feature at a time.
- Do not silently remove or replace existing functionality.
- Run the production build and relevant tests after changes.
- Report files changed, tests performed and known limitations.
- Do not mark a feature complete if it has not been tested.
