# MyLIC — Phase 2, Milestone 1: Environment Setup

Phase 1 corrections are complete and approved. Start Milestone 1 now.

Use `docs/phase-1/` as the project's source of truth.

## 1. Inspect first
- Inspect the complete workspace.
- Read the approved technical architecture and roadmap.
- Check whether an Expo project or Git repository already exists.
- Do not overwrite existing files or the original `DESIGN.html`.
- Report any conflicts before making destructive changes.

## 2. Create the application
- React Native + Expo.
- JavaScript (not TypeScript) for the mobile application.
- Use a compatible Expo SDK.
- Set up a clean, maintainable folder structure.
- Configure NativeWind only if compatible with the selected Expo SDK.

## 3. Git setup
- Initialise Git if needed.
- Create a `.gitignore`.
- Ensure `.env`, credentials, build files and `node_modules` are excluded.
- Make an initial commit if Git identity is configured.

## 4. Supabase preparation
- Prepare the Supabase client configuration.
- Use environment variables for the project URL and publishable/anon key.
- Never put the service-role key in the mobile application.
- Do not create database tables yet.
- If Supabase credentials are not available, create a safe configuration placeholder and explain how I can provide them.

## 5. Android verification
- Start the Expo development server.
- Ensure the application launches in Expo Go.
- Display a basic MyLIC welcome screen with the existing navy/blue and gold visual identity.
- Verify that there are no critical startup or compilation errors.

## 6. Documentation
Create or update `docs/development/` with:
- `setup-guide.md`
- `environment-variables.md`
- `milestone-1-report.md`

## Strict boundaries
- Do not build the five complete screens yet.
- Do not implement authentication yet.
- Do not create database tables.
- Do not integrate Gemini or Razorpay.
- Do not start Milestone 2.
- Do not modify the original design reference.

## Completion report
Tell me:
1. Project structure created.
2. Packages and versions installed.
3. Commands executed.
4. Git status and commit details.
5. Supabase configuration status.
6. Whether Expo Go successfully launches on Android.
7. Any errors and how they were resolved.
8. Exact next step.

Stop after Milestone 1 and wait for my approval. Do not claim a test passed unless you actually performed it.